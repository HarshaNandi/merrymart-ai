"""Budget Guardian regression tests. Run: cd backend && pytest -q"""
import pytest
from fastapi import HTTPException
from main import Base,engine,SessionLocal,seed,seed_bonus_products,User,Product,CartItem
from budget_guardian import GuardianRequest,SwapRequest,analyze_budget,swap_cart_product

def user_and_cart(db):
    Base.metadata.create_all(engine)
    seed(db)
    seed_bonus_products(db)
    user=db.query(User).filter_by(email='budget-test@example.invalid').first()
    if not user:
        user=User(name='Budget Tester',email='budget-test@example.invalid',password_hash='test')
        db.add(user)
        db.flush()
    db.query(CartItem).filter_by(user_id=user.id).delete()
    first=db.query(Product).filter_by(name='Wireless Noise-Cancelling Headphones').one()
    db.add(CartItem(user_id=user.id,product_id=first.id,quantity=1))
    db.commit()
    return user,first

def test_budget_guardian_never_invents_prices_or_exceeds_stock():
    with SessionLocal() as db:
        user,first=user_and_cart(db)
        result=analyze_budget(db,user.id,GuardianRequest(budget=2000))
        assert result['subtotal']==first.price
        assert result['over_budget']==round(first.price-2000,2)
        assert result['method']=='catalogue-rules'
        for suggestion in result['suggestions']:
            old=suggestion['old_product']
            new=suggestion['new_product']
            assert old['category_id']==new['category_id']
            assert new['stock']>=suggestion['quantity']
            assert suggestion['savings']==round((old['price']-new['price'])*suggestion['quantity'],2)
        assert result['recommended_subtotal']==round(result['subtotal']-result['potential_savings'],2)

def test_swap_rejects_unrelated_category():
    with SessionLocal() as db:
        user,first=user_and_cart(db)
        different=db.query(Product).filter(Product.category_id!=first.category_id,Product.price<first.price).first()
        assert different is not None
        with pytest.raises(HTTPException) as ex:
            swap_cart_product(SwapRequest(old_product_id=first.id,new_product_id=different.id),user,db)
        assert ex.value.status_code==400

def test_approved_swap_preserves_quantity_and_saves_money():
    with SessionLocal() as db:
        user,first=user_and_cart(db)
        result=analyze_budget(db,user.id,GuardianRequest(budget=2500))
        assert result['suggestions']
        proposal=result['suggestions'][0]
        new_id=proposal['new_product']['id']
        before=first.price
        response=swap_cart_product(SwapRequest(old_product_id=first.id,new_product_id=new_id),user,db)
        assert response['ok']
        assert response['savings']>0
        rows=db.query(CartItem).filter_by(user_id=user.id).all()
        assert len(rows)==1
        assert rows[0].product_id==new_id
        assert rows[0].quantity==1
        assert rows[0].product.price<before
