import base64
from fastapi import HTTPException
from main import Base,engine,SessionLocal,seed,seed_bonus_products,User,Product,CartItem
from shopping import calculate,qr_data_uri,CheckoutInput

def test_catalogue_and_checkout_math():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
        seed_bonus_products(db)
        assert db.query(Product).count()>=40
        u=db.query(User).filter_by(email='shoptest@example.invalid').first()
        if not u:
            u=User(name='Shop Tester',email='shoptest@example.invalid',password_hash='test-only-hash')
            db.add(u);db.flush()
        p=db.query(Product).filter_by(name='Wireless Noise-Cancelling Headphones').first()
        item=db.query(CartItem).filter_by(user_id=u.id,product_id=p.id).first()
        if not item:db.add(CartItem(user_id=u.id,product_id=p.id,quantity=1))
        else:item.quantity=1
        db.commit()
        q=calculate(db,u.id,'MERRY10')
        assert q['subtotal']==p.price
        assert q['coupon_discount']==round(q['subtotal']*0.1,2)
        assert q['total']==round(q['subtotal']-q['coupon_discount'],2)
        assert q['original_total']>=q['subtotal']

def test_invalid_discount_rejected():
    with SessionLocal() as db:
        u=db.query(User).filter_by(email='shoptest@example.invalid').first()
        if u:
            try:calculate(db,u.id,'NOTREAL')
            except HTTPException as e:assert e.status_code==400
            else:assert False,'Unknown coupon must fail'

def test_demo_qr_encoded_as_png():
    image=qr_data_uri('MERRY-MART-DEMO|NO_PAYMENT')
    assert image.startswith('data:image/png;base64,')
    assert base64.b64decode(image.split(',',1)[1]).startswith(b'\\x89PNG'.decode('unicode_escape').encode('latin1'))

def test_shipping_validation():
    checkout=CheckoutInput(name='Demo User',address='24 Main Street',city='Kolkata',pincode='700001',payment_method='qr')
    assert checkout.payment_method=='qr'
