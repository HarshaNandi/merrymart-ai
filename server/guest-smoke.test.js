import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

test('no-login AI, guest cart, and checkout endpoints work together',async()=>{
 const port=22000+(process.pid%20000);
 const child=spawn(process.execPath,['server/index.js'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),NODE_ENV:'test',JWT_SECRET:'merrymart-test-secret-which-is-long-enough'},stdio:['ignore','pipe','pipe']});
 let output='';
 child.stdout.on('data',buf=>output+=buf.toString());
 child.stderr.on('data',buf=>output+=buf.toString());
 const base='http://127.0.0.1:'+port;
 async function request(path,{method='GET',body,cookie}={}){
  const response=await fetch(base+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});
  const data=await response.json();
  return {response,data};
 }
 try{
  let started=false;
  for(let attempt=0;attempt<40;attempt++){
   if(child.exitCode!==null)throw Error('Backend exited early: '+output);
   try{const check=await request('/api/health');if(check.response.ok){started=true;break}}catch{}
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(started,'Backend health failed: '+output);
  const products=await request('/api/products');
  assert.equal(products.response.status,200);
  assert.ok(products.data.length>=40);

  const ai=await request('/api/ai/recommend',{method:'POST',body:{message:'gift for gamer under ₹2000'}});
  assert.equal(ai.response.status,200);
  assert.ok(ai.data.products.length>0);
  assert.ok(ai.data.products.every(p=>p.price<=2000));

  const gifts=await request('/api/ai/gift-plans',{method:'POST',body:{recipient:'Friend',budget:2000,interests:'music',vibe:'Fun'}});
  assert.equal(gifts.response.status,200);
  assert.ok(gifts.data.plans.length>0);
  assert.ok(gifts.data.plans.every(p=>p.total<=2000));

  const group=await request('/api/ai/group-planner',{method:'POST',body:{budget:4000,recipients:[{name:'Mom',interests:'home cozy gifts'},{name:'Friend',interests:'music and gadgets'}]}});
  assert.equal(group.response.status,200);
  assert.equal(group.data.assignments.length,2);
  assert.ok(group.data.total<=4000);
  const groupIds=group.data.assignments.filter(x=>x.product).map(x=>x.product.id);
  assert.equal(new Set(groupIds).size,groupIds.length);

  const compare=await request('/api/ai/compare',{method:'POST',body:{product_ids:[1,2],budget:3500}});
  assert.equal(compare.response.status,200);
  assert.equal(compare.data.items.length,2);

  const initial=await request('/api/cart');
  const cookie=initial.response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie,'Guest cookie missing');
  assert.deepEqual(initial.data.items,[]);

  const item=products.data.find(p=>p.stock>0);
  const added=await request('/api/cart/'+item.id,{method:'PUT',cookie,body:{quantity:1}});
  assert.equal(added.response.status,200);
  const cart=await request('/api/cart',{cookie});
  assert.equal(cart.data.items.length,1);
  assert.equal(cart.data.items[0].product.id,item.id);

  const budget=await request('/api/ai/budget-guardian',{method:'POST',cookie,body:{budget:1000,minimum_rating:3.5}});
  assert.equal(budget.response.status,200);
  assert.equal(budget.data.subtotal,item.price);

  const checkout=await request('/api/checkout/quote',{method:'POST',cookie,body:{code:'MERRY10'}});
  assert.equal(checkout.response.status,200);
  assert.equal(checkout.data.total,Math.round(item.price*.9*100)/100);

  const otherGuest=await request('/api/cart');
  assert.deepEqual(otherGuest.data.items,[],'Different guest sessions must not share carts');

  const removedLogin=await fetch(base+'/api/auth/login',{method:'POST'});
  assert.equal(removedLogin.status,404);
 }finally{child.kill('SIGTERM')}
});
