import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {seedRows,photos,CATS} from './seed.js';
import {recommend,buildBundles,budgetPlan} from './intelligence.js';

const app=express();
const PORT=Number(process.env.PORT||8000);
const SECRET=process.env.JWT_SECRET||'merrymart-local-demo-only-not-for-production';
if(process.env.NODE_ENV==='production'&&!process.env.JWT_SECRET)throw Error('Set JWT_SECRET in production');
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'40kb'}));
app.use(cors({origin:(process.env.CORS_ORIGINS||'http://localhost:5173').split(',').map(x=>x.trim())}));
app.use('/api/auth',rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-7',legacyHeaders:false}));
const money=x=>Math.round((Number(x)+Number.EPSILON)*100)/100;
const numberId=x=>Number.isSafeInteger(Number(x))&&Number(x)>0?Number(x):null;
const fail=(res,detail,status=400)=>res.status(status).json({detail});
const wrap=f=>(req,res,next)=>Promise.resolve(f(req,res,next)).catch(next);
const products=seedRows.map(([name,cat,price,original_price,rating],i)=>({
 id:i+1,name,category:CATS[cat],category_id:cat+1,price,original_price,rating,stock:25+i,
 featured:i%3===0,sales:70-i,
 description:'A thoughtful Christmas gift: '+name.toLowerCase()+'.',
 image:'https://images.unsplash.com/photo-'+photos[i]+'?w=700&q=80'
}));
const users=new Map(),emails=new Map(),carts=new Map(),wishlists=new Map(),orders=[],reviews=[];
let orderSequence=0;
const outProduct=p=>({...p,discount:p.original_price?Math.round(100*(1-p.price/p.original_price)):0});
const findProduct=id=>products.find(p=>p.id===numberId(id));
const safeUser=u=>({id:u.id,name:u.name,email:u.email,is_admin:u.is_admin});
function getCart(userId){
 if(!carts.has(userId))carts.set(userId,new Map());
 const c=carts.get(userId);
 const items=[...c.entries()].map(([id,quantity])=>({product:findProduct(id),quantity})).filter(x=>x.product);
 return {items,total:money(items.reduce((s,x)=>s+x.product.price*x.quantity,0)),savings:money(items.reduce((s,x)=>s+(x.product.original_price-x.product.price)*x.quantity,0))};
}
function quote(cart,coupon=''){
 const code=String(coupon||'').trim().toUpperCase();
 if(code&&code!=='MERRY10')throw Object.assign(Error('Invalid coupon'),{status:400});
 const coupon_discount=code?money(cart.total*.1):0;
 return {subtotal:cart.total,original_total:money(cart.total+cart.savings),product_savings:cart.savings,coupon_discount,shipping:0,total:money(cart.total-coupon_discount),coupon:code};
}
const auth=(req,res,next)=>{
 try{
  const bearer=req.headers.authorization||'';
  if(!bearer.startsWith('Bearer '))return fail(res,'Please log in',401);
  const payload=jwt.verify(bearer.slice(7),SECRET);
  const user=users.get(payload.sub);
  if(!user)return fail(res,'Invalid or expired demo session',401);
  req.user=user;next();
 }catch{return fail(res,'Invalid or expired session',401)}
};
const admin=(req,res,next)=>req.user.is_admin?next():fail(res,'Admin access required',403);
app.get('/api/health',(_req,res)=>res.json({status:'ok',stack:'react-express',storage:'memory',database:'none'}));
app.get('/api/categories',(_req,res)=>res.json(CATS.map((name,i)=>({id:i+1,name}))));
app.get('/api/products',(req,res)=>{
 const {q='',category='',sort='featured',max_price}=req.query;
 let list=products.filter(p=>(!category||p.category===category)&&
  (!q||(p.name+' '+p.description+' '+p.category).toLowerCase().includes(String(q).toLowerCase())));
 if(max_price!==undefined&&max_price!=='')list=list.filter(p=>p.price<=Number(max_price));
 const sorts={price_asc:(a,b)=>a.price-b.price,price_desc:(a,b)=>b.price-a.price,
  rating:(a,b)=>b.rating-a.rating,popular:(a,b)=>b.sales-a.sales,discount:(a,b)=>((b.original_price-b.price)/b.original_price)-((a.original_price-a.price)/a.original_price),featured:(a,b)=>Number(b.featured)-Number(a.featured)};
 res.json([...list].sort(sorts[sort]||sorts.featured).map(outProduct));
});
app.get('/api/products/:id',(req,res)=>{const p=findProduct(req.params.id);return p?res.json(outProduct(p)):fail(res,'Product not found',404)});
app.post('/api/auth/register',wrap(async(req,res)=>{
 const {name,email,password}=req.body||{};
 if(typeof name!=='string'||name.trim().length<2||typeof email!=='string'||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||typeof password!=='string'||password.length<8||password.length>72)return fail(res,'Valid name, email and password of 8–72 characters required');
 const normalized=email.trim().toLowerCase();
 if(emails.has(normalized))return fail(res,'Email already registered',409);
 const u={id:randomUUID(),name:name.trim(),email:normalized,passwordHash:await bcrypt.hash(password,10),is_admin:false};
 users.set(u.id,u);emails.set(normalized,u.id);
 return res.status(201).json({token:jwt.sign({sub:u.id},SECRET,{expiresIn:'7d'}),user:safeUser(u)});
}));
app.post('/api/auth/login',wrap(async(req,res)=>{
 const u=users.get(emails.get(String(req.body?.email||'').trim().toLowerCase()));
 if(!u||typeof req.body?.password!=='string'||!(await bcrypt.compare(req.body.password,u.passwordHash)))return fail(res,'Invalid credentials (demo accounts reset when server restarts)',401);
 res.json({token:jwt.sign({sub:u.id},SECRET,{expiresIn:'7d'}),user:safeUser(u)});
}));
app.get('/api/me',auth,(req,res)=>res.json(safeUser(req.user)));
app.get('/api/cart',auth,(req,res)=>res.json(getCart(req.user.id)));
app.put('/api/cart/:id',auth,(req,res)=>{
 const p=findProduct(req.params.id),qty=req.body?.quantity;
 if(!p)return fail(res,'Product not found',404);
 if(!Number.isInteger(qty)||qty<0||qty>99)return fail(res,'Invalid quantity');
 if(qty>p.stock)return fail(res,'Not enough stock',409);
 const c=getCart(req.user.id);const map=carts.get(req.user.id);
 if(qty)map.set(p.id,qty);else map.delete(p.id);
 res.json({ok:true});
});
app.get('/api/wishlist',auth,(req,res)=>res.json([...(wishlists.get(req.user.id)||new Set())]));
app.post('/api/wishlist/:id',auth,(req,res)=>{
 const p=findProduct(req.params.id);if(!p)return fail(res,'Product not found',404);
 if(!wishlists.has(req.user.id))wishlists.set(req.user.id,new Set());
 const set=wishlists.get(req.user.id);
 if(set.has(p.id)){set.delete(p.id);return res.json({saved:false})}
 set.add(p.id);res.json({saved:true});
});
app.get('/api/products/:id/reviews',(req,res)=>res.json(reviews.filter(r=>r.product_id===numberId(req.params.id))));
app.post('/api/products/:id/reviews',auth,(req,res)=>{
 const {rating,comment}=req.body||{};
 if(!findProduct(req.params.id)||!Number.isInteger(rating)||rating<1||rating>5||typeof comment!=='string'||comment.length<3||comment.length>500)return fail(res,'Invalid review');
 reviews.push({product_id:numberId(req.params.id),user_id:req.user.id,rating,comment});res.json({ok:true});
});
app.post('/api/ai/recommend',(req,res)=>res.json(recommend(req.body||{},products.map(outProduct))));
app.post('/api/ai/gift-plans',(req,res)=>{
 const {budget,recipient,interests='',vibe='Thoughtful'}=req.body||{};
 if(typeof recipient!=='string'||recipient.length<2||!Number.isFinite(Number(budget))||Number(budget)<200||Number(budget)>200000)return fail(res,'Invalid gift plan preferences');
 res.json(buildBundles({budget:Number(budget),recipient,interests,vibe},products.map(outProduct)));
});
app.post('/api/ai/budget-guardian',auth,(req,res)=>{
 const {budget,minimum_rating=3.5}=req.body||{};
 if(!Number.isFinite(Number(budget))||Number(budget)<=0||Number(budget)>1000000||!Number.isFinite(Number(minimum_rating))||Number(minimum_rating)<0||Number(minimum_rating)>5)return fail(res,'Invalid budget');
 res.json(budgetPlan(getCart(req.user.id),products.map(outProduct),Number(budget),Number(minimum_rating)));
});
app.post('/api/cart/swap',auth,(req,res)=>{
 const oldP=findProduct(req.body?.old_product_id),newP=findProduct(req.body?.new_product_id),c=carts.get(req.user.id);
 if(!oldP||!newP||!c?.has(oldP.id))return fail(res,'Cart item or product missing',404);
 if(oldP.id===newP.id||oldP.category_id!==newP.category_id||newP.price>=oldP.price)return fail(res,'Only cheaper same-category swaps allowed');
 const qty=c.get(oldP.id);
 if(newP.stock<qty)return fail(res,'Replacement unavailable',409);
 if(c.has(newP.id))return fail(res,'Replacement already in your cart',409);
 c.delete(oldP.id);c.set(newP.id,qty);
 res.json({ok:true,replacement:outProduct(newP),savings:money((oldP.price-newP.price)*qty)});
});
app.post('/api/checkout/quote',auth,(req,res)=>{
 try{res.json(quote(getCart(req.user.id),req.body?.code))}catch(e){fail(res,e.message)}
});
app.get('/api/checkout/ai-advice',auth,(req,res)=>{
 const cart=getCart(req.user.id),ids=new Set(cart.items.map(i=>i.product.id));
 const suggestions=products.filter(p=>p.stock>0&&!ids.has(p.id)).sort((a,b)=>Math.abs(a.price-cart.total*.3)-Math.abs(b.price-cart.total*.3)).slice(0,3);
 res.json({headline:'MerryMart AI checkout companion',mode:'catalogue',
 tips:['Your current product discounts save ₹'+cart.savings.toFixed(0)+'.','Use MERRY10 for an extra 10% discount.','Payment is only a demo and is never verified.'],
 suggestions:suggestions.map(p=>({id:p.id,name:p.name,price:p.price,category:p.category,image:p.image}))});
});
async function paymentDetails(order){
 const qr=order.payment_method==='qr';
 const payload='MERRY-MART-DEMO|NO_PAYMENT|ORDER='+order.id+'|AMOUNT='+order.total+'|REFERENCE='+order.payment_ref;
 return {order_id:order.id,amount:order.total,reference:order.payment_ref,
 method:order.payment_method,payment_status:order.payment_status,
 qr_mode:'demo',qr_data_uri:qr?await QRCode.toDataURL(payload,{width:320,margin:2}):null,upi_link:null,
 label:qr?'DEMO QR — no payment possible':'Cash on delivery (demo)',
 warning:'Demo only: no real payment is collected or verified.'};
}
async function makeOrder(req,res,data){
 const {name,address,city,pincode,coupon='',payment_method='cod'}=data||{};
 if(typeof name!=='string'||name.trim().length<2||typeof address!=='string'||address.length<8||typeof city!=='string'||city.length<2||!/^\d{6}$/.test(String(pincode))||!['cod','qr'].includes(payment_method))return fail(res,'Enter valid shipping details and a payment method');
 const cart=getCart(req.user.id);if(!cart.items.length)return fail(res,'Your cart is empty');
 let totals;try{totals=quote(cart,coupon)}catch(e){return fail(res,e.message)}
 for(const i of cart.items)if(i.quantity>i.product.stock)return fail(res,'Not enough stock for '+i.product.name,409);
 const items=cart.items.map(i=>({product_id:i.product.id,name:i.product.name,price:i.product.price,quantity:i.quantity}));
 const id=++orderSequence;
 const order={id,user_id:req.user.id,shipping_name:name,address,city,pincode,
 total:totals.total,payment_method,payment_ref:'MM-DEMO-'+id,payment_status:payment_method==='qr'?'pending':'cod_pending',
 status:payment_method==='qr'?'awaiting_payment':'confirmed',coupon:totals.coupon,
 items,createdAt:new Date().toISOString()};
 for(const i of cart.items){i.product.stock-=i.quantity;i.product.sales+=i.quantity}
 orders.push(order);carts.set(req.user.id,new Map());
 return res.json(await paymentDetails(order));
}
app.post('/api/checkout/place',auth,wrap((req,res)=>makeOrder(req,res,req.body)));
app.post('/api/orders',auth,wrap((req,res)=>makeOrder(req,res,{...(req.body||{}),payment_method:'cod'})));
app.get('/api/orders',auth,(req,res)=>res.json(orders.filter(o=>o.user_id===req.user.id).reverse().map(o=>({id:o.id,total:o.total,status:o.status,date:o.createdAt,items:o.items}))));
app.get('/api/checkout/payment/:id',auth,wrap(async(req,res)=>{
 const o=orders.find(o=>o.id===numberId(req.params.id));
 if(!o||o.user_id!==req.user.id&&!req.user.is_admin)return fail(res,'Order not found',404);
 res.json(await paymentDetails(o));
}));
app.get('/api/admin/stats',auth,admin,(req,res)=>res.json({products:products.length,orders:orders.length,customers:users.size,revenue:money(orders.filter(o=>o.status!=='awaiting_payment').reduce((s,o)=>s+o.total,0))}));
app.get('/api/admin/orders',auth,admin,(req,res)=>res.json(orders.map(o=>({id:o.id,total:o.total,status:o.status,customer:o.user_id,date:o.createdAt})).reverse()));
function validProduct(p){return p&&typeof p.name==='string'&&p.name.length>=2&&CATS[Number(p.category_id)-1]&&Number(p.price)>0&&Number(p.original_price)>=Number(p.price)&&Number(p.stock)>=0&&Number(p.rating)>=0&&Number(p.rating)<=5}
app.post('/api/admin/products',auth,admin,(req,res)=>{
 const x=req.body;if(!validProduct(x))return fail(res,'Invalid product');
 const p={...x,id:Math.max(0,...products.map(p=>p.id))+1,category_id:Number(x.category_id),category:CATS[Number(x.category_id)-1],price:Number(x.price),original_price:Number(x.original_price),stock:Number(x.stock),rating:Number(x.rating),sales:0};
 products.push(p);res.status(201).json(outProduct(p));
});
app.put('/api/admin/products/:id',auth,admin,(req,res)=>{
 const p=findProduct(req.params.id),x=req.body;
 if(!p)return fail(res,'Product not found',404);
 if(!validProduct(x))return fail(res,'Invalid product');
 Object.assign(p,{...x,id:p.id,category_id:Number(x.category_id),category:CATS[Number(x.category_id)-1],price:Number(x.price),original_price:Number(x.original_price),stock:Number(x.stock),rating:Number(x.rating)});
 res.json(outProduct(p));
});
app.delete('/api/admin/products/:id',auth,admin,(req,res)=>{
 const p=findProduct(req.params.id);if(!p)return fail(res,'Product not found',404);
 if(orders.some(o=>o.items.some(i=>i.product_id===p.id)))return fail(res,'Product has order history; mark it out of stock',409);
 products.splice(products.indexOf(p),1);
 for(const c of carts.values())c.delete(p.id);
 for(const w of wishlists.values())w.delete(p.id);
 res.json({ok:true});
});
app.patch('/api/admin/orders/:id',auth,admin,(req,res)=>{
 const o=orders.find(o=>o.id===numberId(req.params.id)),status=req.body?.status;
 if(!o)return fail(res,'Order not found',404);
 if(!['confirmed','packed','shipped','delivered','cancelled'].includes(status))return fail(res,'Invalid status');
 if(o.payment_method==='qr'&&o.payment_status!=='verified'&&status!=='cancelled')return fail(res,'QR payments are not verified; order cannot be dispatched',409);
 o.status=status;res.json({ok:true});
});
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../frontend/dist');
if(fs.existsSync(path.join(dist,'index.html'))){
 app.use(express.static(dist,{index:false}));
 app.get(/^(?!\/api(?:\/|$)).*/,(_req,res)=>res.sendFile(path.join(dist,'index.html')));
}
app.use((err,_req,res,_next)=>{console.error(err);res.status(err.status||500).json({detail:err.status?err.message:'Internal server error'})});
app.listen(PORT,()=>console.log('MerryMart running at http://localhost:'+PORT+' (NO DATABASE; demo data resets on restart)'));
