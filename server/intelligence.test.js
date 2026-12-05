import test from 'node:test';
import assert from 'node:assert/strict';
import {recommend,buildBundles,budgetPlan} from './intelligence.js';
const items=[
 {id:1,name:'Wireless Headphones',category:'Electronics',category_id:1,price:3000,original_price:4500,rating:4.8,stock:9,sales:10,description:'Tech headphones'},
 {id:2,name:'Portable Speaker',category:'Electronics',category_id:1,price:1500,original_price:2500,rating:4.7,stock:7,sales:9,description:'Music tech speaker'},
 {id:3,name:'Scented Candle',category:'Home Decoration',category_id:2,price:700,original_price:1200,rating:4.6,stock:5,sales:6,description:'Cozy gift'},
];
test('gift bundles stay within budget and use actual items',()=>{
 const r=buildBundles({recipient:'Friend',interests:'tech',budget:2000,vibe:'Thoughtful'},items);
 assert.ok(r.plans.length>0);
 for(const p of r.plans){
  assert.ok(p.total<=2000);
  assert.equal(p.total,p.products.reduce((s,x)=>s+x.price,0));
  assert.equal(p.remaining,2000-p.total);
 }
});
test('cart budget swaps are same category and do not mutate cart',()=>{
 const cart={items:[{product:items[0],quantity:1}],total:3000};
 const r=budgetPlan(cart,items,2000);
 assert.ok(r.suggestions.length);
 assert.equal(r.suggestions[0].new_product.id,2);
 assert.equal(r.suggestions[0].savings,1500);
 assert.equal(r.recommended_subtotal,1500);
 assert.equal(cart.items[0].product.id,1);
});
test('recommendations honor budget',()=>{
 const r=recommend({message:'tech under ₹2000'},items);
 assert.ok(r.products.every(p=>p.price<=2000));
});
