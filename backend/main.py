import os, re, json, random
from datetime import datetime, timedelta, timezone
from typing import Optional
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, Header, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import create_engine, Column, Integer, String, Float, ForeignKey, DateTime, UniqueConstraint, Boolean, func
from sqlalchemy.orm import declarative_base, relationship, sessionmaker, Session
from jose import jwt, JWTError
from passlib.context import CryptContext
from dotenv import load_dotenv
import httpx
load_dotenv()
DATABASE_URL=os.getenv('DATABASE_URL','sqlite:///./merrymart.db')
engine=create_engine(DATABASE_URL,connect_args={'check_same_thread':False} if DATABASE_URL.startswith('sqlite') else {})
SessionLocal=sessionmaker(bind=engine,autoflush=False)
Base=declarative_base()
SECRET=os.getenv('JWT_SECRET','development-only-change-me')
ALGORITHM='HS256'
pwd=CryptContext(schemes=['bcrypt'],deprecated='auto')
class User(Base):
 __tablename__='users'
 id=Column(Integer,primary_key=True); name=Column(String(100),nullable=False); email=Column(String(255),unique=True,nullable=False,index=True); password_hash=Column(String(255),nullable=False); is_admin=Column(Boolean,default=False); created_at=Column(DateTime,default=datetime.utcnow)
class Category(Base):
 __tablename__='categories'
 id=Column(Integer,primary_key=True); name=Column(String(100),unique=True,nullable=False)
class Product(Base):
 __tablename__='products'
 id=Column(Integer,primary_key=True); name=Column(String(160),nullable=False); description=Column(String(1000),default=''); category_id=Column(Integer,ForeignKey('categories.id'),nullable=False); price=Column(Float,nullable=False); original_price=Column(Float,nullable=False); stock=Column(Integer,default=20); rating=Column(Float,default=4.5); image=Column(String(1000),default=''); featured=Column(Boolean,default=False); sales=Column(Integer,default=0)
 category=relationship('Category')
class CartItem(Base):
 __tablename__='cart_items'; __table_args__=(UniqueConstraint('user_id','product_id'),)
 id=Column(Integer,primary_key=True); user_id=Column(Integer,ForeignKey('users.id'),nullable=False); product_id=Column(Integer,ForeignKey('products.id'),nullable=False); quantity=Column(Integer,nullable=False,default=1); product=relationship('Product')
class Wishlist(Base):
 __tablename__='wishlists'; __table_args__=(UniqueConstraint('user_id','product_id'),)
 id=Column(Integer,primary_key=True); user_id=Column(Integer,ForeignKey('users.id'),nullable=False); product_id=Column(Integer,ForeignKey('products.id'),nullable=False)
class Order(Base):
 __tablename__='orders'
 id=Column(Integer,primary_key=True); user_id=Column(Integer,ForeignKey('users.id'),nullable=False); total=Column(Float,nullable=False); shipping_name=Column(String(100)); address=Column(String(400)); city=Column(String(100)); pincode=Column(String(10)); status=Column(String(30),default='confirmed'); created_at=Column(DateTime,default=datetime.utcnow)
 items=relationship('OrderItem',cascade='all, delete-orphan')
class OrderItem(Base):
 __tablename__='order_items'
 id=Column(Integer,primary_key=True); order_id=Column(Integer,ForeignKey('orders.id')); product_id=Column(Integer,ForeignKey('products.id')); name=Column(String(160)); price=Column(Float); quantity=Column(Integer)
class Review(Base):
 __tablename__='reviews'
 id=Column(Integer,primary_key=True); product_id=Column(Integer,ForeignKey('products.id')); user_id=Column(Integer,ForeignKey('users.id')); rating=Column(Integer); comment=Column(String(500))
class Discount(Base):
 __tablename__='discounts'
 id=Column(Integer,primary_key=True); code=Column(String(30),unique=True); percentage=Column(Integer); active=Column(Boolean,default=True)
CAT=['Electronics','Fashion & Clothing','Home Decoration','Toys & Games','Beauty & Personal Care','Christmas Gifts','Accessories']
SEED=[
('Wireless Noise-Cancelling Headphones',0,3499,5999,4.8,'premium wireless headphones',1),('Smart Fitness Watch',0,2299,3999,4.7,'black smart watch',1),('Portable Bluetooth Speaker',0,1799,2999,4.6,'portable bluetooth speaker',0),('Mini Projector',0,4899,6999,4.8,'mini projector',1),
('Cozy Winter Knit Sweater',1,1299,2499,4.7,'cream knit sweater',1),('Classic Winter Scarf',1,699,1299,4.6,'winter scarf',0),('Festive Velvet Jacket',1,2499,4499,4.8,'red velvet jacket',0),
('Golden Star Fairy Lights',2,599,1199,4.9,'warm fairy string lights',1),('Nordic Christmas Wreath',2,899,1699,4.7,'christmas wreath',0),('Ceramic Scented Candle Set',2,799,1499,4.8,'ceramic candle set',1),
('Creative Building Blocks Set',3,1499,2799,4.9,'colorful building blocks',1),('Family Board Game Bundle',3,999,1899,4.6,'board game',0),
('Luxury Skincare Gift Box',4,1899,3299,4.8,'skincare gift box',1),('Rose Gold Makeup Brush Kit',4,899,1599,4.7,'makeup brushes',0),
('Christmas Surprise Hamper',5,2199,3999,4.9,'christmas gift hamper',1),('Personalized Photo Frame',5,749,1399,4.7,'wooden photo frame',0),('Hot Chocolate Gift Set',5,1099,1999,4.8,'hot chocolate gift set',1),
('Minimal Leather Wallet',6,999,1899,4.7,'brown leather wallet',0),('Everyday Canvas Tote',6,649,1299,4.6,'canvas tote bag',0),('Elegant Silver Pendant',6,1499,2699,4.8,'silver necklace pendant',1)]
def seed(db):
 if db.query(Category).count():return
 cats=[Category(name=n) for n in CAT];db.add_all(cats);db.flush()
 for i,(name,c,price,orig,rating,img,featured) in enumerate(SEED):
  db.add(Product(name=name,description=f'A thoughtfully selected {name.lower()} for memorable holiday gifting. Premium quality, festive value and ready to delight.',category_id=cats[c].id,price=price,original_price=orig,rating=rating,image=f'https://images.unsplash.com/photo-{["1505740420928-5e560c06d30e","1523275335684-37898b6baf30","1608043152269-423dbba4e7e1","1492691527719-9d1e07e534b4","1434389677669-e08b4cac3105","1523381210434-271e8be1f52b","1591047139829-d91aecb6caea","1512389142860-9c449e58a543","1544273677-6bcbce3e5c06","1603006905003-be475563bc59","1587654780291-39c9404d746b","1610890716171-6b1bb98ffd09","1556228578-0d85b1a4d571","1522335789203-aabd1fc54bc9","1513201099705-a9746e1e201f","1513519245088-0e12902e5a38","1542990253-0b8be8d38f0f","1627123424574-724758594e93","1544816155-12df9643f363","1617038220319-276d3cfab638"][i]}?w=700&q=80',featured=bool(featured),stock=25+i,sales=70-i*3))
 db.add(Discount(code='MERRY10',percentage=10));db.commit()
@asynccontextmanager
async def lifespan(app):
 Base.metadata.create_all(engine)
 with SessionLocal() as db:
  seed(db)
  seed_bonus_products(db)
 yield
app=FastAPI(title='MerryMart AI API',lifespan=lifespan)
app.add_middleware(CORSMiddleware,allow_origins=os.getenv('CORS_ORIGINS','http://localhost:5173').split(','),allow_credentials=True,allow_methods=['*'],allow_headers=['*'])
def db_session():
 db=SessionLocal()
 try:yield db
 finally:db.close()
def product_out(p):return dict(id=p.id,name=p.name,description=p.description,category=p.category.name,category_id=p.category_id,price=p.price,original_price=p.original_price,discount=round((1-p.price/p.original_price)*100) if p.original_price else 0,stock=p.stock,rating=p.rating,image=p.image,featured=p.featured,sales=p.sales)
def auth(authorization:Optional[str]=Header(None),db:Session=Depends(db_session)):
 try:
  if not authorization or not authorization.startswith('Bearer '):raise ValueError()
  payload=jwt.decode(authorization[7:],SECRET,algorithms=[ALGORITHM]);user=db.get(User,int(payload['sub']))
  if not user:raise ValueError()
  return user
 except (JWTError,ValueError,KeyError):raise HTTPException(401,'Please log in')
def admin(user:User=Depends(auth)):
 if not user.is_admin:raise HTTPException(403,'Admin access required')
 return user
class Credentials(BaseModel):
 email:EmailStr; password:str=Field(min_length=8,max_length=72)
class Register(Credentials):name:str=Field(min_length=2,max_length=100)
def token(user):return jwt.encode({'sub':str(user.id),'exp':datetime.now(timezone.utc)+timedelta(days=7)},SECRET,algorithm=ALGORITHM)
def user_out(u):return {'id':u.id,'name':u.name,'email':u.email,'is_admin':u.is_admin}
@app.post('/api/auth/register')
def register(data:Register,db:Session=Depends(db_session)):
 if db.query(User).filter(func.lower(User.email)==data.email.lower()).first():raise HTTPException(409,'Email already registered')
 u=User(name=data.name,email=data.email.lower(),password_hash=pwd.hash(data.password));db.add(u);db.commit();db.refresh(u);return {'token':token(u),'user':user_out(u)}
@app.post('/api/auth/login')
def login(data:Credentials,db:Session=Depends(db_session)):
 u=db.query(User).filter(User.email==data.email.lower()).first()
 if not u or not pwd.verify(data.password,u.password_hash):raise HTTPException(401,'Invalid email or password')
 return {'token':token(u),'user':user_out(u)}
@app.get('/api/me')
def me(u:User=Depends(auth)):return user_out(u)
@app.get('/api/categories')
def categories(db:Session=Depends(db_session)):return [{'id':c.id,'name':c.name} for c in db.query(Category).all()]
@app.get('/api/products')
def products(q:str='',category:str='',sort:str='featured',max_price:Optional[float]=None,db:Session=Depends(db_session)):
 query=db.query(Product).join(Category)
 if q:query=query.filter((Product.name.ilike(f'%{q}%'))|(Product.description.ilike(f'%{q}%'))|(Category.name.ilike(f'%{q}%')))
 if category:query=query.filter(Category.name==category)
 if max_price is not None:query=query.filter(Product.price<=max_price)
 sorters={'price_asc':Product.price.asc(),'price_desc':Product.price.desc(),'rating':Product.rating.desc(),'popular':Product.sales.desc(),'discount':((Product.original_price-Product.price)/Product.original_price).desc(),'featured':Product.featured.desc()}
 return [product_out(p) for p in query.order_by(sorters.get(sort,Product.featured.desc()),Product.id).all()]
@app.get('/api/products/{pid}')
def product(pid:int,db:Session=Depends(db_session)):
 p=db.get(Product,pid)
 if not p:raise HTTPException(404,'Product not found')
 return product_out(p)
class Quantity(BaseModel):quantity:int=Field(ge=0,le=99)
@app.get('/api/cart')
def cart(u:User=Depends(auth),db:Session=Depends(db_session)):
 items=db.query(CartItem).filter_by(user_id=u.id).all();return {'items':[{'product':product_out(i.product),'quantity':i.quantity} for i in items],'total':round(sum(i.product.price*i.quantity for i in items),2),'savings':round(sum((i.product.original_price-i.product.price)*i.quantity for i in items),2)}
@app.put('/api/cart/{pid}')
def set_cart(pid:int,data:Quantity,u:User=Depends(auth),db:Session=Depends(db_session)):
 p=db.get(Product,pid)
 if not p:raise HTTPException(404,'Product not found')
 if data.quantity>p.stock:raise HTTPException(400,'Not enough stock')
 i=db.query(CartItem).filter_by(user_id=u.id,product_id=pid).first()
 if data.quantity==0:
  if i:db.delete(i)
 elif i:i.quantity=data.quantity
 else:db.add(CartItem(user_id=u.id,product_id=pid,quantity=data.quantity))
 db.commit();return {'ok':True}
@app.get('/api/wishlist')
def wishlist(u:User=Depends(auth),db:Session=Depends(db_session)):return [w.product_id for w in db.query(Wishlist).filter_by(user_id=u.id).all()]
@app.post('/api/wishlist/{pid}')
def toggle_wishlist(pid:int,u:User=Depends(auth),db:Session=Depends(db_session)):
 if not db.get(Product,pid):raise HTTPException(404,'Product not found')
 w=db.query(Wishlist).filter_by(user_id=u.id,product_id=pid).first()
 if w:db.delete(w);saved=False
 else:db.add(Wishlist(user_id=u.id,product_id=pid));saved=True
 db.commit();return {'saved':saved}
class Shipping(BaseModel):name:str=Field(min_length=2,max_length=100);address:str=Field(min_length=8,max_length=400);city:str=Field(min_length=2,max_length=100);pincode:str=Field(pattern=r'^\d{6}$');coupon:Optional[str]=None
@app.post('/api/orders')
def checkout(data:Shipping,u:User=Depends(auth),db:Session=Depends(db_session)):
 items=db.query(CartItem).filter_by(user_id=u.id).all()
 if not items:raise HTTPException(400,'Your cart is empty')
 for i in items:
  if i.quantity>i.product.stock:raise HTTPException(400,f'Insufficient stock for {i.product.name}')
 subtotal=sum(i.quantity*i.product.price for i in items);discount=0
 if data.coupon:
  d=db.query(Discount).filter_by(code=data.coupon.upper(),active=True).first()
  if not d:raise HTTPException(400,'Invalid coupon')
  discount=round(subtotal*d.percentage/100,2)
 o=Order(user_id=u.id,total=round(subtotal-discount,2),shipping_name=data.name,address=data.address,city=data.city,pincode=data.pincode)
 db.add(o);db.flush()
 for i in items:
  db.add(OrderItem(order_id=o.id,product_id=i.product_id,name=i.product.name,price=i.product.price,quantity=i.quantity));i.product.stock-=i.quantity;i.product.sales+=i.quantity;db.delete(i)
 db.commit();return {'order_id':o.id,'total':o.total,'status':o.status,'payment':'Cash on delivery (demo)'}
@app.get('/api/orders')
def orders(u:User=Depends(auth),db:Session=Depends(db_session)):
 return [{'id':o.id,'total':o.total,'status':o.status,'date':o.created_at.isoformat(),'items':[{'name':i.name,'price':i.price,'quantity':i.quantity} for i in o.items]} for o in db.query(Order).filter_by(user_id=u.id).order_by(Order.id.desc()).all()]
class ReviewIn(BaseModel):rating:int=Field(ge=1,le=5);comment:str=Field(min_length=3,max_length=500)
@app.get('/api/products/{pid}/reviews')
def reviews(pid:int,db:Session=Depends(db_session)):return [{'rating':r.rating,'comment':r.comment} for r in db.query(Review).filter_by(product_id=pid).all()]
@app.post('/api/products/{pid}/reviews')
def review(pid:int,data:ReviewIn,u:User=Depends(auth),db:Session=Depends(db_session)):
 if not db.get(Product,pid):raise HTTPException(404,'Product not found')
 db.add(Review(product_id=pid,user_id=u.id,**data.model_dump()));db.commit();return {'ok':True}
class RecommendIn(BaseModel):message:str=Field(min_length=1,max_length=500);recipient:str='';interests:str='';category:str='';budget:Optional[float]=None;occasion:str='Christmas'
def recommend_logic(data,db):
 text=' '.join([data.message,data.recipient,data.interests,data.category]).lower();budget=data.budget
 if budget is None:
  m=re.search(r'(?:under|below|within|upto|up to|less than|budget of|₹|rs\.?)[\s₹rs.]*([\d,]+)',text)
  if m:budget=float(m.group(1).replace(',',''))
 words={'tech':['electronics','headphones','watch','speaker','projector'],'parent':['home','candle','hamper','skincare','frame'],'child':['toys','game','blocks'],'partner':['pendant','fashion','gift','beauty'],'friend':['gift','accessories','speaker','wallet'],'decor':['decoration','lights','wreath'],'beauty':['beauty','skincare','makeup']}
 terms=set(re.findall(r'[a-z]{3,}',text))
 for k,v in words.items():
  if k in text:terms.update(v)
 ps=db.query(Product).join(Category).filter(Product.stock>0).all()
 if budget is not None:ps=[p for p in ps if p.price<=budget]
 def score(p):
  corpus=(p.name+' '+p.category.name+' '+p.description).lower();return sum(4 for t in terms if t in corpus)+sum(2 for t in terms if any(t in word for word in corpus.split()))+p.rating+p.sales/100
 ps=sorted(ps,key=score,reverse=True)[:6]
 return {'reply':('Here are my top picks based on your preferences and budget.' if ps else 'I couldn’t find a match within that budget. Try increasing your budget or changing the category.'),'products':[product_out(p) for p in ps],'mode':'catalogue'}
@app.post('/api/ai/recommend')
async def ai_recommend(data:RecommendIn,db:Session=Depends(db_session)):
 result=recommend_logic(data,db);key=os.getenv('OPENAI_API_KEY')
 if key and result['products']:
  try:
   async with httpx.AsyncClient(timeout=12) as client:
    response=await client.post('https://api.openai.com/v1/chat/completions',headers={'Authorization':f'Bearer {key}'},json={'model':os.getenv('OPENAI_MODEL','gpt-4o-mini'),'temperature':0.5,'max_tokens':180,'messages':[{'role':'system','content':'You are MerryMart AI. Briefly recommend ONLY products from the supplied catalogue in a warm useful way. Never invent products, prices, or stock.'},{'role':'user','content':json.dumps({'request':data.model_dump(),'catalogue':result['products']})}]});response.raise_for_status();result['reply']=response.json()['choices'][0]['message']['content'];result['mode']='llm'
  except Exception:pass
 return result
@app.get('/api/admin/stats')
def stats(u:User=Depends(admin),db:Session=Depends(db_session)):return {'products':db.query(Product).count(),'orders':db.query(Order).count(),'customers':db.query(User).filter_by(is_admin=False).count(),'revenue':round(db.query(func.coalesce(func.sum(Order.total),0)).scalar(),2)}
class ProductIn(BaseModel):name:str=Field(min_length=2);description:str='';category_id:int;price:float=Field(gt=0);original_price:float=Field(gt=0);stock:int=Field(ge=0);rating:float=Field(ge=0,le=5,default=4.5);image:str='';featured:bool=False
@app.post('/api/admin/products')
def add_product(data:ProductIn,u:User=Depends(admin),db:Session=Depends(db_session)):
 if not db.get(Category,data.category_id):raise HTTPException(400,'Invalid category')
 if data.price>data.original_price:raise HTTPException(400,'Sale price exceeds original')
 p=Product(**data.model_dump());db.add(p);db.commit();db.refresh(p);return product_out(p)
@app.put('/api/admin/products/{pid}')
def edit_product(pid:int,data:ProductIn,u:User=Depends(admin),db:Session=Depends(db_session)):
 p=db.get(Product,pid)
 if not p:raise HTTPException(404,'Product not found')
 if not db.get(Category,data.category_id) or data.price>data.original_price:raise HTTPException(400,'Invalid category or price')
 for k,v in data.model_dump().items():setattr(p,k,v)
 db.commit();return product_out(p)
@app.delete('/api/admin/products/{pid}')
def delete_product(pid:int,u:User=Depends(admin),db:Session=Depends(db_session)):
 p=db.get(Product,pid)
 if not p:raise HTTPException(404,'Product not found')
 if db.query(OrderItem).filter_by(product_id=pid).first():raise HTTPException(409,'Product has order history; set stock to zero instead')
 db.query(CartItem).filter_by(product_id=pid).delete();db.query(Wishlist).filter_by(product_id=pid).delete();db.query(Review).filter_by(product_id=pid).delete();db.delete(p);db.commit();return {'ok':True}
@app.get('/api/admin/orders')
def admin_orders(u:User=Depends(admin),db:Session=Depends(db_session)):return [{'id':o.id,'total':o.total,'status':o.status,'customer':o.user_id,'date':o.created_at.isoformat()} for o in db.query(Order).order_by(Order.id.desc()).all()]
class StatusIn(BaseModel):status:str
@app.patch('/api/admin/orders/{oid}')
def order_status(oid:int,data:StatusIn,u:User=Depends(admin),db:Session=Depends(db_session)):
 o=db.get(Order,oid)
 if not o:raise HTTPException(404,'Order not found')
 if data.status not in ('confirmed','packed','shipped','delivered','cancelled'):raise HTTPException(400,'Invalid status')
 if o.status=='awaiting_payment' and data.status!='cancelled':
  raise HTTPException(409,'QR order payment is unverified. Fulfillment is blocked until a verified payment gateway is integrated.')
 o.status=data.status;db.commit();return {'ok':True}
@app.get('/api/health')
def health():return {'status':'ok'}


# --- Gift Concierge: grounded multi-product gift planning ---
from itertools import combinations
class GiftPlanRequest(BaseModel):
 recipient:str=Field(min_length=2,max_length=60)
 budget:int=Field(ge=200,le=200000)
 interests:str=Field(default='',max_length=180)
 vibe:str=Field(default='Thoughtful',max_length=40)
 occasion:str=Field(default='Christmas',max_length=70)
 include_note:bool=True

def build_gift_plans(request:GiftPlanRequest,db:Session):
    available=db.query(Product).join(Category).filter(Product.stock>0,Product.price<=request.budget).all()
    phrase=f'{request.recipient} {request.interests} {request.vibe}'.lower()
    terms=set(re.findall(r'[a-z]{3,}',phrase))
    mappings={
      'tech':('electronics','headphones','watch','speaker','projector'),
      'gamer':('games','toys','speaker','projector'),
      'child':('toys','blocks','game','chocolate'),
      'kid':('toys','blocks','game','chocolate'),
      'mother':('beauty','home','skincare','candle','hamper'),
      'mom':('beauty','home','skincare','candle','hamper'),
      'father':('electronics','wallet','speaker','watch'),
      'dad':('electronics','wallet','speaker','watch'),
      'parent':('home','candle','skincare','hamper','frame'),
      'partner':('pendant','fashion','jacket','candle'),
      'friend':('accessories','gift','speaker','wallet'),
      'cozy':('sweater','scarf','candle','chocolate','home'),
      'creative':('blocks','frame','games','decoration'),
      'style':('fashion','accessories','jacket','pendant','wallet'),
      'self':('beauty','skincare','makeup','candle'),
      'festive':('christmas','gifts','lights','wreath','hamper'),
    }
    for word,additions in mappings.items():
        if word in phrase:terms.update(additions)
    def fit(p):
        corpus=(p.name+' '+p.category.name+' '+p.description).lower()
        matching=[t for t in terms if t in corpus]
        return len(matching)*3 + p.rating*2 + p.sales/30
    ranked=sorted(available,key=fit,reverse=True)[:18]
    candidates=[]
    for size in range(1,min(3,len(ranked))+1):
        for combo in combinations(ranked,size):
            cost=sum(p.price for p in combo)
            if cost>request.budget:continue
            categories={p.category.name for p in combo}
            value=sum(fit(p) for p in combo)
            variety=(len(categories)-1)*3
            utilization=cost/request.budget
            rating=sum(p.rating for p in combo)/len(combo)
            score=value+variety+utilization*9+rating+size*2
            candidates.append((score,cost,combo))
    candidates.sort(key=lambda x:(-x[0],-x[1]))
    chosen=[]
    for score,cost,combo in candidates:
        ids={p.id for p in combo}
        if any(ids=={p.id for p in existing[2]} or len(ids.intersection({p.id for p in existing[2]}))>=min(len(ids),len(existing[2])) for existing in chosen):
            continue
        chosen.append((score,cost,combo))
        if len(chosen)==3:break
    if not chosen:return {'plans':[],'reply':'No in-stock gifts match this budget. Try a higher budget.','note':'','mode':'catalogue'}
    labels=['Best Match','Most Memorable','Smart Value']
    plans=[]
    for idx,(_,cost,combo) in enumerate(chosen):
        names=', '.join(p.name for p in combo)
        plans.append({
            'title':labels[idx], 'products':[product_out(p) for p in combo],
            'total':round(cost,2),'remaining':round(request.budget-cost,2),
            'savings':round(sum(p.original_price-p.price for p in combo),2),
            'why':f'Great for {request.recipient}: {names}. Selected from in-stock products for your {request.vibe.lower()} gifting style and within your budget.',
            'items_count':len(combo),
        })
    note=f'Merry Christmas! I chose this with you in mind. Hope it brings a little extra joy to your holidays. ❤️'
    mode='catalogue'
    key=os.getenv('OPENAI_API_KEY')
    if key and request.include_note:
        try:
            # The model only writes the note; prices and product picks remain database-controlled.
            prompt={'recipient':request.recipient,'vibe':request.vibe,'interests':request.interests,'occasion':request.occasion,
                    'selected_products':[p.name for p in chosen[0][2]]}
            with httpx.Client(timeout=10) as client:
                response=client.post('https://api.openai.com/v1/chat/completions',
                    headers={'Authorization':f'Bearer {key}'},
                    json={'model':os.getenv('OPENAI_MODEL','gpt-4o-mini'),'temperature':0.7,'max_tokens':110,
                          'messages':[{'role':'system','content':'Write a warm gift-card note of 1-3 sentences using only the given context. No prices, no claims of purchases, no invented details. Return only the note.'},
                                      {'role':'user','content':json.dumps(prompt)}]})
                response.raise_for_status()
                note=response.json()['choices'][0]['message']['content'].strip()[:500]
                mode='llm-enhanced'
        except Exception:
            pass
    return {'plans':plans,'reply':f'Found {len(plans)} gift bundles for {request.recipient} under ₹{request.budget:,}. All prices and availability come from the live catalogue.',
            'note':note,'mode':mode}

@app.post('/api/ai/gift-plans')
def gift_plans(request:GiftPlanRequest,db:Session=Depends(db_session)):
    return build_gift_plans(request,db)


# Extra seed items for the shopping showcase (idempotent for existing installations).
BONUS_PRODUCTS = [
 ('RGB Gaming Keyboard',0,1899,2999,4.7, '1527814050087-3793815479db'),
 ('Wireless Gaming Mouse',0,1199,1999,4.6, '1527814050087-3793815479db'),
 ('USB-C Power Bank 20000mAh',0,1699,2799,4.7, '1609091839311-d5365f9ff1c5'),
 ('Instant Photo Camera',0,4499,6999,4.8, '1526170375885-4d8ecf77b99f'),
 ('Oversized Winter Hoodie',1,1399,2499,4.6, '1556821840-3a63f95609a7'),
 ('Christmas Pajama Set',1,1199,2199,4.8, '1503342217505-b0a15ec3261c'),
 ('Designer Crossbody Bag',1,1899,3499,4.7, '1548036328-c9fa89d128fa'),
 ('Festive Table Runner',2,749,1499,4.7, '1494438639946-1ebd1d20bf85'),
 ('Mini Desk Plant Set',2,649,1299,4.8, '1416879595882-3373a0480b5b'),
 ('Galaxy Night Light',2,1099,1999,4.8, '1507473885765-e6ed057f782c'),
 ('STEM Robot Builder Kit',3,2799,4299,4.8, '1581092160562-40aa08e78837'),
 ('Strategy Card Game',3,599,999,4.6, '1610890716171-6b1bb98ffd09'),
 ('Kids Art Supply Set',3,999,1899,4.7, '1513364776144-60967b0f800f'),
 ('Bath & Body Relaxation Kit',4,1299,2299,4.7, '1556228578-0d85b1a4d571'),
 ('Hydrating Face Mask Collection',4,699,1199,4.6, '1570172619644-dfd03ed5d881'),
 ('Chocolate Assortment Gift Box',5,899,1599,4.9, '1548907040-4d42b64e12f3'),
 ('Personalized Christmas Mug',5,549,999,4.7, '1514228742587-6b1558fcca3d'),
 ('Festive Knit Beanie',6,499,899,4.6, '1521369909029-2afed882baee'),
 ('Classic Sunglasses',6,1199,2199,4.7, '1511499767150-a48a237f0083'),
 ('Travel Organizer Pouch',6,799,1399,4.6, '1553062407-98eeb64c6a62'),
]
def seed_bonus_products(db):
    categories={c.name:c.id for c in db.query(Category).all()}
    existing={name for (name,) in db.query(Product.name).all()}
    for name,cat,price,original,rating,photo in BONUS_PRODUCTS:
        if name in existing or CAT[cat] not in categories:
            continue
        db.add(Product(name=name,
            description=f'{name} — a handpicked seasonal favourite, ready to make Christmas gifting memorable.',
            category_id=categories[CAT[cat]],price=price,original_price=original,
            rating=rating,stock=24,featured=(cat in (0,2,5)),sales=15,
            image=f'https://images.unsplash.com/photo-{photo}?w=700&q=80'))
    db.commit()

from shopping import router as shopping_router
app.include_router(shopping_router)

from budget_guardian import router as guardian_router
app.include_router(guardian_router)
