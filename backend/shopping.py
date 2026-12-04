"""MerryMart AI checkout: server-calculated totals, gift-oriented advice and safe QR display.

QR is not a payment confirmation. A UPI deeplink is only emitted when the operator
configures a legitimate merchant UPI ID. Orders remain awaiting verification.
"""
import base64
import io
import os
from datetime import datetime
from urllib.parse import urlencode
import qrcode
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Session
from main import Base, engine, db_session, auth, Product, CartItem, Order, OrderItem, Discount

router = APIRouter(prefix="/api", tags=["checkout"])
class PaymentRecord(Base):
    __tablename__ = "payment_records"
    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("orders.id"), unique=True, nullable=False)
    method = Column(String(32), nullable=False)
    status = Column(String(32), nullable=False, default="pending")
    reference = Column(String(80), unique=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class CheckoutInput(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    address: str = Field(min_length=8, max_length=400)
    city: str = Field(min_length=2, max_length=100)
    pincode: str = Field(pattern=r"^\d{6}$")
    coupon: str = Field(default="", max_length=30)
    payment_method: str = Field(pattern=r"^(cod|qr)$")

class CouponInput(BaseModel):
    code: str = Field(default="", max_length=30)

def get_cart(db, uid):
    items = db.query(CartItem).filter_by(user_id=uid).order_by(CartItem.id).all()
    subtotal = round(sum(i.product.price * i.quantity for i in items), 2)
    original = round(sum(i.product.original_price * i.quantity for i in items), 2)
    return items, subtotal, original

def calculate(db, user_id, code=""):
    items, subtotal, original = get_cart(db, user_id)
    coupon = code.strip().upper()
    discount = 0.0
    if coupon:
        d = db.query(Discount).filter_by(code=coupon, active=True).first()
        if not d:
            raise HTTPException(400, "Invalid or expired coupon")
        discount = round(subtotal * d.percentage / 100, 2)
    return {
        "items": [{"id": i.product_id, "quantity": i.quantity, "price": i.product.price, "name": i.product.name} for i in items],
        "subtotal": subtotal,
        "original_total": original,
        "product_savings": round(original-subtotal,2),
        "coupon_discount": discount,
        "shipping": 0,
        "total": round(subtotal-discount,2),
        "coupon": coupon,
    }

@router.post("/checkout/quote")
def checkout_quote(data: CouponInput, u=Depends(auth), db: Session=Depends(db_session)):
    return calculate(db, u.id, data.code)

@router.get("/checkout/ai-advice")
def ai_checkout_advice(u=Depends(auth), db: Session=Depends(db_session)):
    items, subtotal, original = get_cart(db, u.id)
    if not items:
        return {"headline":"Your gift journey starts here","tips":["Explore Christmas gifts, then add your favourites to your bag."],"suggestions":[]}
    existing = {i.product_id for i in items}
    available = db.query(Product).filter(Product.stock>0).all()
    best = sorted(
        [p for p in available if p.id not in existing],
        key=lambda p: (abs(p.price-max(500,subtotal*0.3)), -p.rating, -p.sales)
    )[:3]
    tips = [
        f"You have {sum(i.quantity for i in items)} item(s) in your bag. Your product discounts save ₹{round(original-subtotal):,}.",
        "Try MERRY10 for an additional 10% off the discounted subtotal.",
        "The QR screen will never automatically confirm payment; an actual transfer needs independent merchant verification.",
    ]
    return {
        "headline":"MerryMart AI checkout companion",
        "tips":tips,
        "suggestions":[{"id":p.id,"name":p.name,"price":p.price,"category":p.category.name,"image":p.image} for p in best],
        "mode":"catalogue",
    }

def qr_data_uri(payload):
    image = qrcode.make(payload, box_size=7, border=3)
    output = io.BytesIO()
    image.save(output, format="PNG")
    return "data:image/png;base64,"+base64.b64encode(output.getvalue()).decode("ascii")

def payment_info(order, payment):
    merchant_vpa=os.getenv("UPI_MERCHANT_VPA", "").strip()
    live_upi = bool(merchant_vpa) and payment.method=="qr"
    if live_upi:
        # This is a real UPI payment intent. Merely scanning is NOT proof of payment.
        payload = "upi://pay?" + urlencode({
            "pa":merchant_vpa,
            "pn":os.getenv("UPI_MERCHANT_NAME", "MerryMart AI"),
            "am":f"{order.total:.2f}","cu":"INR",
            "tn":f"MerryMart order {order.id}",
            "tr":payment.reference,
        })
        label="UPI payment request — payment verification required"
    else:
        payload=f"MERRY-MART-DEMO|ORDER={order.id}|AMOUNT_INR={order.total:.2f}|REF={payment.reference}|NO_PAYMENT"
        label="DEMO QR — not a real payment request"
    return {
        "order_id":order.id,"amount":order.total,"reference":payment.reference,
        "method":payment.method,"payment_status":payment.status,
        "qr_mode":"upi_unverified" if live_upi else "demo",
        "qr_data_uri":qr_data_uri(payload) if payment.method=="qr" else None,
        "upi_link":payload if live_upi else None,
        "label":label if payment.method=="qr" else "Cash on delivery (demo)",
        "warning":"Scanning a QR does not confirm payment. Do not dispatch UPI orders without independent merchant verification." if live_upi else "This is a demonstration. No money is collected.",
    }

@router.post("/checkout/place")
def place_order(data: CheckoutInput, u=Depends(auth), db:Session=Depends(db_session)):
    quote = calculate(db, u.id, data.coupon)
    items = db.query(CartItem).filter_by(user_id=u.id).all()
    if not items:
        raise HTTPException(400,"Your cart is empty")
    for i in items:
        if i.quantity<=0 or i.quantity>i.product.stock:
            raise HTTPException(409,f"Insufficient stock for {i.product.name}")
    order = Order(user_id=u.id,total=quote["total"],shipping_name=data.name,
                  address=data.address,city=data.city,pincode=data.pincode,
                  status="awaiting_payment" if data.payment_method=="qr" else "confirmed")
    try:
        db.add(order);db.flush()
        for i in items:
            db.add(OrderItem(order_id=order.id,product_id=i.product_id,name=i.product.name,
                             price=i.product.price,quantity=i.quantity))
            i.product.stock-=i.quantity
            i.product.sales+=i.quantity
            db.delete(i)
        record=PaymentRecord(order_id=order.id,method=data.payment_method,
                             status="pending" if data.payment_method=="qr" else "cod_pending",
                             reference=f"MM-{order.id:07d}-{u.id:05d}")
        db.add(record);db.commit()
        return payment_info(order,record)
    except Exception:
        db.rollback()
        raise

@router.get("/checkout/payment/{order_id}")
def payment_details(order_id:int,u=Depends(auth),db:Session=Depends(db_session)):
    order=db.get(Order,order_id)
    if not order or (order.user_id!=u.id and not u.is_admin):
        raise HTTPException(404,"Order not found")
    payment=db.query(PaymentRecord).filter_by(order_id=order.id).first()
    if not payment:
        raise HTTPException(404,"Payment request not found for this order")
    return payment_info(order,payment)
