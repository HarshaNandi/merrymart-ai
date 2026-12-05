import test from 'node:test';
import assert from 'node:assert/strict';
import {planForGroup,compareGifts} from './gift-lab.js';
import {seedRows,CATS} from './seed.js';
const products=seedRows.map(([name,c,price,original_price,rating],i)=>({
 id:i+1,name,description:'Gift '+name,category:CATS[c],category_id:c+1,
 price,original_price,rating,stock:25,sales:10
}));
test('group planner never exceeds shared budget or duplicates product IDs',()=>{
 const plan=planForGroup({budget:4500,recipients:[
  {name:'Mom',interests:'home candles'},
  {name:'Dad',interests:'tech electronics'},
  {name:'Friend',interests:'music'}]},products);
 const ids=plan.assignments.filter(x=>x.product).map(x=>x.product.id);
 assert.equal(plan.assignments.length,3);
 assert.equal(ids.length,new Set(ids).size);
 assert.ok(plan.total<=4500);
 assert.equal(plan.total,plan.assignments.reduce((t,x)=>t+(x.product?.price||0),0));
 assert.equal(plan.remaining,4500-plan.total);
});
test('group planner handles too-small budgets without inventing gifts',()=>{
 const plan=planForGroup({budget:100,recipients:[{name:'One',interests:'candle'},{name:'Two',interests:'music'}]},products);
 assert.equal(plan.fulfilled,0);
 assert.equal(plan.total,0);
 assert.equal(plan.assignments.length,2);
});
test('group planner rejects invalid recipients',()=>{
 assert.throws(()=>planForGroup({budget:3000,recipients:[]},products));
 assert.throws(()=>planForGroup({budget:3000,recipients:[{name:'',interests:'music'}]},products));
});
test('comparison favors eligible in-stock, within-budget item',()=>{
 const result=compareGifts([1,3,4],products,2000);
 assert.equal(result.items.length,3);
 assert.ok(result.top_pick!==null);
 assert.ok(result.items.find(x=>x.product.id===result.top_pick).product.price<=2000);
 assert.ok(result.items.every(x=>x.savings===x.product.original_price-x.product.price));
});
test('comparison rejects duplicates and unknown IDs',()=>{
 assert.throws(()=>compareGifts([1,1],products,10000));
 assert.throws(()=>compareGifts([1,9999],products,10000));
});
