"""Budget Guardian: explainable cart savings and guarded product substitutions.

This is catalogue-based recommendation logic, not a claim of LLM reasoning.
The server remains authoritative for quantities, prices and available stock.
"""
from collections import Counter
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from main import CartItem, Product, auth, db_session, product_out

router = APIRouter(prefix="/api", tags=["budget-guardian"])

class GuardianRequest(BaseModel):
    budget: float = Field(gt=0, le=1000000)
    minimum_rating: float = Field(default=3.5, ge=0, le=5)
    allow_other_categories: bool = False

class SwapRequest(BaseModel):
    old_product_id: int = Field(gt=0)
    new_product_id: int = Field(gt=0)

def _cart(db, uid):
    return db.query(CartItem).filter_by(user_id=uid).order_by(CartItem.id).all()

def analyze_budget(db, uid, payload:GuardianRequest):
    items=_cart(db,uid)
    if not items:
        return dict(budget=payload.budget,subtotal=0,over_budget=0,
                    recommended_subtotal=0,potential_savings=0,goal_met=True,
                    suggestions=[],reason="Add products to your cart to get personalized savings.",
                    method="catalogue-rules")
    subtotal=round(sum(item.product.price*item.quantity for item in items),2)
    deficit=max(0,round(subtotal-payload.budget,2))
    selected_ids={item.product_id for item in items}
    in_stock=[p for p in db.query(Product).filter(Product.stock>0,Product.rating>=payload.minimum_rating).all()
              if p.id not in selected_ids]
    # Candidates are not personalized by private attributes: the product category,
    # rating, availability, budget, and title overlap explain the recommendation.
    all_candidates=[]
    for item in items:
        original=item.product
        original_words=set(original.name.lower().split())
        options=[]
        for candidate in in_stock:
            if candidate.price>=original.price or candidate.stock<item.quantity:
                continue
            same_category=(candidate.category_id==original.category_id)
            if not same_category and not payload.allow_other_categories:
                continue
            savings=round((original.price-candidate.price)*item.quantity,2)
            overlap=len(original_words & set(candidate.name.lower().split()))
            # Same-category alternatives strongly outrank arbitrary cheap items.
            relevance=(100 if same_category else 0)+overlap*20+candidate.rating*5
            options.append((relevance,candidate.rating,savings,candidate))
        options.sort(key=lambda entry:(-entry[0],-entry[1],-entry[2],entry[3].id))
        if options:
            relevance,_,savings,candidate=options[0]
            all_candidates.append(dict(
                old_product=product_out(original),new_product=product_out(candidate),
                quantity=item.quantity,savings=savings,
                reason=(f"Same-category alternative with {candidate.rating:.1f}★ rating"
                        if original.category_id==candidate.category_id
                        else f"Different-category budget alternative with {candidate.rating:.1f}★ rating"),
                same_category=original.category_id==candidate.category_id))
    # Biggest savings first, but show only nonconflicting changes. No cart mutation.
    all_candidates.sort(key=lambda entry:(-entry["savings"],-entry["new_product"]["rating"]))
    used_replacements=set()
    suggestions=[]
    for item in all_candidates:
        new_id=item["new_product"]["id"]
        if new_id in used_replacements:
            continue
        used_replacements.add(new_id)
        suggestions.append(item)
    running=subtotal
    for suggestion in suggestions:
        running=round(running-suggestion["savings"],2)
        suggestion["estimated_total_after_this_swap"]=running
    potential=round(subtotal-running,2)
    goal_met=running<=payload.budget
    if deficit==0:
        reason=f"Your cart is within budget. These swaps are optional and could save up to ₹{potential:,.0f}."
    elif goal_met:
        reason=f"Your cart is ₹{deficit:,.0f} over budget. The suggested swaps could bring it within budget."
    elif not suggestions:
        reason="No eligible cheaper replacements are currently in stock. Consider removing an item or increasing your budget."
    else:
        reason="These alternatives reduce your total, but may not fully meet your budget. Removing an item could help."
    return dict(budget=payload.budget,subtotal=subtotal,over_budget=deficit,
                recommended_subtotal=round(running,2),
                potential_savings=potential,goal_met=goal_met,
                suggestions=suggestions,reason=reason,method="catalogue-rules")

@router.post("/ai/budget-guardian")
def budget_guardian(data:GuardianRequest,user=Depends(auth),db:Session=Depends(db_session)):
    return analyze_budget(db,user.id,data)

@router.post("/cart/swap")
def swap_cart_product(data:SwapRequest,user=Depends(auth),db:Session=Depends(db_session)):
    if data.old_product_id==data.new_product_id:
        raise HTTPException(400,"Choose a different product")
    old_item=db.query(CartItem).filter_by(user_id=user.id,product_id=data.old_product_id).first()
    if not old_item:
        raise HTTPException(404,"This product is not in your cart")
    replacement=db.get(Product,data.new_product_id)
    if not replacement or replacement.stock<old_item.quantity:
        raise HTTPException(409,"Replacement is unavailable in your required quantity")
    if replacement.price>=old_item.product.price:
        raise HTTPException(400,"Replacement must be cheaper than your current product")
    # Keep the substitution within the same category to prevent accidentally
    # replacing a gift with an unrelated item via direct API requests.
    if replacement.category_id!=old_item.product.category_id:
        raise HTTPException(400,"Cart swaps must be within the same product category")
    if db.query(CartItem).filter_by(user_id=user.id,product_id=data.new_product_id).first():
        raise HTTPException(409,"Replacement is already in your cart")
    savings=round((old_item.product.price-replacement.price)*old_item.quantity,2)
    old_item.product_id=replacement.id
    db.commit()
    return {"ok":True,"savings":savings,"replacement":product_out(replacement)}
