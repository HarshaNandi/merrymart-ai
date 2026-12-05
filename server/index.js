import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {seedRows,photos,CATS} from './seed.js';
import {recommend,buildBundles,budgetPlan} from './intelligence.js';

const app=express(),PORT=Number(process.env.PORT||8000);
const SECRET=process.env.JWT_SECRET,URI=process.env.MONGODB_URI;
if(!SECRET||SECRET.length<24)throw Error('Set JWT_SECRET (24+ characters) in .env');
if(!URI)throw Error('Set MONGODB_URI in .env');
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'40kb'}));
app.use(cors({origin:(process.env.CORS_ORIGINS||'http://localhost:5173').split(',').map(x=>x.trim())}));
app.use('/api/auth',rateLimit({windowMs:900000,limit:30,standardHeaders:'draft-7',legacyHeaders:false}));
const {Schema,model}=mongoose;
const U=model('User',new Schema({name:String,email:{type:String,unique:true,lowercase:true,trim:true},passwordHash:String,is_admin:{type:Boolean,default:false}},{timestamps:true}));
const P=model('Product',new Schema({id:{type:Number,unique:true},name:String,description:String,category:String,category_id:Number,price:Number,original_price:Number,stock:Number,rating:Number,image:String,featured:Boolean,sales:Number},{timestamps:true}));
const cartSchema=new Schema({userId:Schema.Types.ObjectId,productId:Number,quantity:Number});
cartSchema.index({userId:1,productId:1},{unique:true});
const C=model('Cart',cartSchema);
const wishSchema=new Schema({userId:Schema.Types.ObjectId,productId:Number});
wishSchema.index({userId:1,productId:1},{unique:true});
const W=model('Wishlist',wishSchema);
const O=model('Order',new Schema({id:{type:Number,unique:true},userId:Schema.Types.ObjectId,total:Number,shipping_name:String,address:String,city:String,pincode:String,status:String,payment_method:String,payment_status:String,payment_ref:String,coupon:String,items:[{product_id:Number,name:String,price:Number,quantity:Number}]},{timestamps:true}));
const R=model('Review',new Schema({userId:Schema.Types.ObjectId,productId:Number,rating:Number,comment:String},{timestamps:true}));
const Counter=model('Counter',new Schema({key:{type:String,unique:true},seq:Number}));
const wrap=f=>(req,res,next)=>Promise.resolve(f(req,res,next)).catch(next);
const fail=(res,message,status=400)=>res.status(status).json({detail:message});
const numberId=x=>Number.isSafeInteger(Number(x))&&Number(x)>0?Number(x):null;
const cash=x=>Math.round(Number(x)*100)/100;
const resultProduct=p=>{const x=p.toObject?.()||p;return {id:x.id,name:x.name,description:x.description,category:x.category,category_id:x.category_id,price:x.price,original_price:x.original_price,discount:x.original_price?Math.round(100*(1-x.price/x.original_price)):0,stock:x.stock,rating:x.rating,image:x.image,featured:x.featured,sales:x.sales}};
const currentUser=u=>({id:String(u._id),name:u.name,email:u.email,is_admin:u.is_admin});
const auth=wrap(async(req,res,next)=>{
 try{const header=req.headers.authorization||'';if(!header.startsWith('Bearer '))return fail(res,'Please log in',401);
 const data=jwt.verify(header.slice(7),SECRET);req.user=await U.findById(data.sub);
 if(!req.user)return fail(res,'Session expired',401);next()}catch{return fail(res,'Invalid session',401)}
});
const admin=(req,res,next)=>req.user?.is_admin?next():fail(res,'Admin access required',403);
async function cartFor(userId){
 const entries=await C.find({userId}).lean(),products=await P.find({id:{$in:entries.map(i=>i.productId)}}).lean();
 const map=new Map(products.map(p=>[p.id,p]));
 const items=entries.filter(i=>map.has(i.productId)).map(i=>({product:resultProduct(map.get(i.productId)),quantity:i.quantity}));
 return {items,total:cash(items.reduce((s,i)=>s+i.product.price*i.quantity,0)),
 savings:cash(items.reduce((s,i)=>s+(i.product.original_price-i.product.price)*i.quantity,0))};
}
function quote(cart,code=''){
 const coupon=String(code||'').trim().toUpperCase();
 if(coupon&&coupon!=='MERRY10')throw Object.assign(Error('Invalid coupon'),{status:400});
 const discount=coupon?cash(cart.total*.1):0;
 return {subtotal:cart.total,original_total:cash(cart.total+cart.savings),product_savings:cart.savings,coupon_discount:discount,shipping:0,total:cash(cart.total-discount),coupon};
}
async function paymentDetails(o){
 const merchant=process.env.UPI_MERCHANT_VPA?.trim();
 const real=Boolean(merchant)&&o.payment_method==='qr';
 const text=real?'upi://pay?'+new URLSearchParams({pa:merchant,pn:process.env.UPI_MERCHANT_NAME||'MerryMart AI',am:Number(o.total).toFixed(2),cu:'INR',tn:'MerryMart Order '+o.id,tr:o.payment_ref}):
 'MERRY-MART-DEMO|NO_PAYMENT|ORDER='+o.id+'|AMOUNT='+o.total+'|REFERENCE='+o.payment_ref;
 return {order_id:o.id,amount:o.total,reference:o.payment_ref,method:o.payment_method,payment_status:o.payment_status,
 qr_mode:real?'upi_unverified':'demo',qr_data_uri:o.payment_method==='qr'?await QRCode.toDataURL(text,{margin:2,width:320}):null,
 upi_link:real?text:null,label:o.payment_method==='cod'?'Cash on delivery (demo)':real?'Unverified merchant UPI request':'DEMO QR — no money can be transferred',
 warning:real?'A QR scan is not proof of payment. Verify with a payment provider before dispatch.':'This is a demonstration. No money is collected.'};
}
async function seed(){
 const ops=seedRows.map(([name,cat,price,original_price,rating],i)=>({updateOne:{filter:{id:i+1},update:{$setOnInsert:{
 id:i+1,name,category:CATS[cat],category_id:cat+1,price,original_price,rating,stock:25+i,featured:i%3===0,sales:70-i,
 description:'A thoughtful Christmas gift: '+name.toLowerCase()+'.',
 image:'https://images.unsplash.com/photo-'+photos[i]+'?w=700&q=80'
 }},upsert:true}}));
 await P.bulkWrite(ops,{ordered:false});
}
app.get('/api/health',(_req,res)=>res.json({status:'ok',stack:'mern',database:'mongodb'}));
app.post('/api/auth/register',wrap(async(req,res)=>{
 const {name,email,password}=req.body||{};
 if(typeof name!=='string'||name.trim().length<2||typeof email!=='string'||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||typeof password!=='string'||password.length<8||password.length>72)return fail(res,'Valid name, email and password (8–72 characters) required');
 if(await U.exists({email:email.toLowerCase()}))return fail(res,'Email already registered',409);
 const u=await U.create({name:name.trim(),email:email.toLowerCase(),passwordHash:await bcrypt.hash(password,12)});
 res.status(201).json({token:jwt.sign({sub:String(u.id)},SECRET,{expiresIn:'7d'}),user:currentUser(u)});
}));
app.post('/api/auth/login',wrap(async(req,res)=>{
 const {email,password}=req.body||{};
 const u=typeof email==='string'?await U.findOne({email:email.toLowerCase()}):null;
 if(!u||typeof password!=='string'||!(await bcrypt.compare(password,u.passwordHash)))return fail(res,'Invalid credentials',401);
 res.json({token:jwt.sign({sub:String(u.id)},SECRET,{expiresIn:'7d'}),user:currentUser(u)});
}));
app.get('/api/me',auth,(req,res)=>res.json(currentUser(req.user)));
app.get('/api/categories',(_req,res)=>res.json(CATS.map((name,i)=>({id:i+1,name}))));
app.get('/api/products',wrap(async(req,res)=>{
 const {q='',category='',sort='featured',max_price}=req.query;const filter={};
 if(category)filter.category=String(category);
 if(q){const escaped=String(q).slice(0,100).replace(/[^a-zA-Z0-9\s-]/g,'');filter.$or=['name','description','category'].map(field=>({[field]:{$regex:escaped,$options:'i'}}))}
 if(max_price!==undefined&&max_price!==''){if(!Number.isFinite(Number(max_price)))return fail(res,'Invalid price');filter.price={$lte:Number(max_price)}}
 const list=await P.find(filter).lean();
 const sorters={price_asc:(a,b)=>a.price-b.price,price_desc:(a,b)=>b.price-a.price,rating:(a,b)=>b.rating-a.rating,popular:(a,b)=>b.sales-a.sales,discount:(a,b)=>(1-b.price/b.original_price)-(1-a.price/a.original_price),featured:(a,b)=>Number(b.featured)-Number(a.featured)};
 res.json(list.sort(sorters[sort]||sorters.featured).map(resultProduct));
}));
app.get('/api/products/:id',wrap(async(req,res)=>{const p=await P.findOne({id:numberId(req.params.id)});if(!p)return fail(res,'Product not found',404);res.json(resultProduct(p))}));
app.get('/api/cart',auth,wrap(async(req,res)=>res.json(await cartFor(req.user.id))));
app.put('/api/cart/:id',auth,wrap(async(req,res)=>{
 const id=numberId(req.params.id),quantity=req.body?.quantity;
 if(!id||!Number.isInteger(quantity)||quantity<0||quantity>99)return fail(res,'Invalid quantity');
 const product=await P.findOne({id});if(!product)return fail(res,'Product not found',404);
 if(quantity>product.stock)return fail(res,'Not enough stock',409);
 if(quantity===0)await C.deleteOne({userId:req.user.id,productId:id});
 else await C.updateOne({userId:req.user.id,productId:id},{$set:{quantity}},{upsert:true});
 res.json({ok:true});
}));
app.get('/api/wishlist',auth,wrap(async(req,res)=>res.json((await W.find({userId:req.user.id})).map(w=>w.productId))));
app.post('/api/wishlist/:id',auth,wrap(async(req,res)=>{
 const id=numberId(req.params.id);if(!await P.exists({id}))return fail(res,'Product not found',404);
 const found=await W.findOne({userId:req.user.id,productId:id});
 if(found){await found.deleteOne();return res.json({saved:false})}
 await W.create({userId:req.user.id,productId:id});res.json({saved:true});
}));
app.get('/api/products/:id/reviews',wrap(async(req,res)=>res.json((await R.find({productId:numberId(req.params.id)})).map(r=>({rating:r.rating,comment:r.comment})))));
app.post('/api/products/:id/reviews',auth,wrap(async(req,res)=>{
 const id=numberId(req.params.id),{rating,comment}=req.body||{};
 if(!await P.exists({id})||!Number.isInteger(rating)||rating<1||rating>5||typeof comment!=='string'||comment.length<3||comment.length>500)return fail(res,'Invalid review');
 await R.create({productId:id,userId:req.user.id,rating,comment});res.json({ok:true});
}));
app.post('/api/ai/recommend',wrap(async(req,res)=>{
 const products=await P.find({stock:{$gt:0}}).lean();
 res.json(recommend(req.body||{},products.map(resultProduct)));
}));
app.post('/api/ai/gift-plans',wrap(async(req,res)=>{
 const {budget,recipient,interests='',vibe='Thoughtful'}=req.body||{};
 if(typeof recipient!=='string'||recipient.length<2||!Number.isFinite(Number(budget))||budget<200||budget>200000)return fail(res,'Invalid gift plan preferences');
 res.json(buildBundles({budget:Number(budget),recipient,interests,vibe},(await P.find({stock:{$gt:0}})).map(resultProduct)));
}));
app.post('/api/ai/budget-guardian',auth,wrap(async(req,res)=>{
 const {budget,minimum_rating=3.5}=req.body||{};
 if(!Number.isFinite(Number(budget))||Number(budget)<=0||Number(budget)>1000000||Number(minimum_rating)<0||Number(minimum_rating)>5)return fail(res,'Invalid budget');
 res.json(budgetPlan(await cartFor(req.user.id),(await P.find({stock:{$gt:0}})).map(resultProduct),Number(budget),Number(minimum_rating)));
}));
app.post('/api/cart/swap',auth,wrap(async(req,res)=>{
 const oldId=numberId(req.body?.old_product_id),newId=numberId(req.body?.new_product_id);
 if(!oldId||!newId||oldId===newId)return fail(res,'Invalid swap');
 const item=await C.findOne({userId:req.user.id,productId:oldId});
 const [oldP,newP]=await Promise.all([P.findOne({id:oldId}),P.findOne({id:newId})]);
 if(!item||!oldP||!newP)return fail(res,'Cart item or product missing',404);
 if(newP.category_id!==oldP.category_id||newP.price>=oldP.price)return fail(res,'Only cheaper same-category swaps allowed');
 if(newP.stock<item.quantity)return fail(res,'Not enough stock',409);
 if(await C.exists({userId:req.user.id,productId:newId}))return fail(res,'Product already in cart',409);
 item.productId=newId;await item.save();
 res.json({ok:true,savings:cash((oldP.price-newP.price)*item.quantity),replacement:resultProduct(newP)});
}));
app.post('/api/checkout/quote',auth,wrap(async(req,res)=>{
 try{res.json(quote(await cartFor(req.user.id),req.body?.code))}catch(e){fail(res,e.message)}
}));
app.get('/api/checkout/ai-advice',auth,wrap(async(req,res)=>{
 const cart=await cartFor(req.user.id);
 const chosen=new Set(cart.items.map(i=>i.product.id));
 const products=await P.find({stock:{$gt:0}}).lean();
 const picks=products.filter(p=>!chosen.has(p.id)).sort((a,b)=>Math.abs(a.price-cart.total*.3)-Math.abs(b.price-cart.total*.3)).slice(0,3);
 res.json({headline:'MerryMart AI checkout companion',mode:'catalogue',
 tips:[\`Your product discounts save ₹\${cart.savings.toFixed(0)}.\`,'Use MERRY10 for another 10% off.','QR payments are not automatically verified.'],
 suggestions:picks.map(p=>({id:p.id,name:p.name,price:p.price,category:p.category,image:p.image}))});
}));
async function makeOrder(req,res,payload){
 const {name,address,city,pincode,coupon='',payment_method='cod'}=payload||{};
 if(typeof name!=='string'||name.length<2||typeof address!=='string'||address.length<8||typeof city!=='string'||city.length<2||!/^\d{6}$/.test(String(pincode))||!['cod','qr'].includes(payment_method))return fail(res,'Enter complete shipping details and a payment method');
 const cart=await cartFor(req.user.id);if(!cart.items.length)return fail(res,'Your cart is empty');
 let q;try{q=quote(cart,coupon)}catch(e){return fail(res,e.message)}
 const items=cart.items.map(x=>({product_id:x.product.id,name:x.product.name,price:x.product.price,quantity:x.quantity}));
 // MongoDB Atlas replica set supports multi-document transactions for stock, order, cart.
 const session=await mongoose.startSession();let order;
 try{
  await session.withTransaction(async()=>{
   for(const i of items){
    const result=await P.updateOne({id:i.product_id,stock:{$gte:i.quantity}},{$inc:{stock:-i.quantity,sales:i.quantity}},{session});
    if(!result.modifiedCount)throw Object.assign(Error('Insufficient stock: '+i.name),{status:409});
   }
   const counter=await Counter.findOneAndUpdate({key:'orders'},{$inc:{seq:1}},{upsert:true,new:true,session});
   [order]=await O.create([{id:counter.seq,userId:req.user.id,total:q.total,shipping_name:name,address,city,pincode,
    coupon:q.coupon,payment_method,payment_status:payment_method==='qr'?'pending':'cod_pending',
    payment_ref:'MM-'+counter.seq+'-'+String(req.user.id).slice(-6),status:payment_method==='qr'?'awaiting_payment':'confirmed',items}],{session});
   await C.deleteMany({userId:req.user.id},{session});
  });
 }catch(e){return fail(res,e.message,e.status||409)}finally{await session.endSession()}
 res.json(await paymentDetails(order));
}
app.post('/api/checkout/place',auth,wrap(async(req,res)=>makeOrder(req,res,req.body)));
app.post('/api/orders',auth,wrap(async(req,res)=>{
 const b=req.body||{};await makeOrder(req,res,{...b,payment_method:'cod'});
}));
app.get('/api/checkout/payment/:id',auth,wrap(async(req,res)=>{
 const o=await O.findOne({id:numberId(req.params.id)});
 if(!o||(String(o.userId)!==String(req.user.id)&&!req.user.is_admin))return fail(res,'Order not found',404);
 res.json(await paymentDetails(o));
}));
app.get('/api/orders',auth,wrap(async(req,res)=>res.json((await O.find({userId:req.user.id}).sort({id:-1})).map(o=>({
 id:o.id,total:o.total,status:o.status,date:o.createdAt?.toISOString(),items:o.items
})))));
app.get('/api/admin/stats',auth,admin,wrap(async(req,res)=>res.json({
 products:await P.countDocuments(),orders:await O.countDocuments(),customers:await U.countDocuments({is_admin:false}),
 revenue:cash((await O.aggregate([{$match:{status:{$ne:'awaiting_payment'}}},{$group:{_id:null,total:{$sum:'$total'}}}]))[0]?.total||0)
})));
function validProduct(x){return x&&typeof x.name==='string'&&x.name.length>=2&&CATS[Number(x.category_id)-1]&&Number(x.price)>0&&Number(x.original_price)>=Number(x.price)&&Number(x.stock)>=0&&Number(x.rating)>=0&&Number(x.rating)<=5}
const nextProductId=async()=>{const result=await P.findOne().sort({id:-1}).lean();return (result?.id||0)+1};
app.post('/api/admin/products',auth,admin,wrap(async(req,res)=>{
 const x=req.body;if(!validProduct(x))return fail(res,'Invalid product');
 const p=await P.create({...x,id:await nextProductId(),category:CATS[Number(x.category_id)-1]});res.status(201).json(resultProduct(p));
}));
app.put('/api/admin/products/:id',auth,admin,wrap(async(req,res)=>{
 const x=req.body;if(!validProduct(x))return fail(res,'Invalid product');
 const p=await P.findOneAndUpdate({id:numberId(req.params.id)},{$set:{name:x.name,description:x.description||'',category_id:Number(x.category_id),category:CATS[Number(x.category_id)-1],price:Number(x.price),original_price:Number(x.original_price),stock:Number(x.stock),rating:Number(x.rating),featured:!!x.featured,image:x.image||''}},{new:true});
 if(!p)return fail(res,'Product not found',404);res.json(resultProduct(p));
}));
app.delete('/api/admin/products/:id',auth,admin,wrap(async(req,res)=>{
 const id=numberId(req.params.id);
 if(await O.exists({'items.product_id':id}))return fail(res,'Product has order history; set its stock to zero instead',409);
 await Promise.all([P.deleteOne({id}),C.deleteMany({productId:id}),W.deleteMany({productId:id}),R.deleteMany({productId:id})]);
 res.json({ok:true});
}));
app.get('/api/admin/orders',auth,admin,wrap(async(req,res)=>res.json((await O.find().sort({id:-1})).map(o=>({id:o.id,total:o.total,status:o.status,customer:String(o.userId),date:o.createdAt?.toISOString()})))));
app.patch('/api/admin/orders/:id',auth,admin,wrap(async(req,res)=>{
 const status=req.body?.status;
 if(!['confirmed','packed','shipped','delivered','cancelled'].includes(status))return fail(res,'Invalid status');
 const o=await O.findOne({id:numberId(req.params.id)});if(!o)return fail(res,'Order missing',404);
 if(o.payment_method==='qr'&&o.payment_status!=='verified'&&status!=='cancelled')return fail(res,'Cannot dispatch unverified QR order',409);
 o.status=status;await o.save();res.json({ok:true});
}));
const current=path.dirname(fileURLToPath(import.meta.url)),dist=path.resolve(current,'../frontend/dist');
if(fs.existsSync(path.join(dist,'index.html'))){
 app.use(express.static(dist,{index:false}));
 app.get(/^(?!\/api(?:\/|$)).*/,(_req,res)=>res.sendFile(path.join(dist,'index.html')));
}
app.use((err,req,res,next)=>{console.error(err);res.status(err.status||500).json({detail:err.status?err.message:'Internal server error'})});
await mongoose.connect(URI,{serverSelectionTimeoutMS:12000});
console.log('MongoDB connected');
await seed();
app.listen(PORT,()=>console.log('MerryMart MERN listening on port '+PORT));
