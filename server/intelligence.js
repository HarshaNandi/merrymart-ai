const cash=x=>Math.round((Number(x)+Number.EPSILON)*100)/100;
const terms=s=>new Set(String(s||'').toLowerCase().match(/[a-z]{3,}/g)||[]);
const expanded=s=>{
 const words=terms(s),text=String(s||'').toLowerCase();
 const map={tech:['electronics','speaker','headphones','watch'],gamer:['games','electronics','keyboard'],parent:['home','candle','hamper'],mother:['beauty','home','candle'],father:['wallet','watch','electronics'],kid:['toys','game','blocks'],child:['toys','games'],partner:['pendant','fashion','gifts'],cozy:['sweater','scarf','candle'],festive:['lights','wreath','christmas'],friend:['accessories','speaker','gifts']};
 for(const[k,v]of Object.entries(map))if(text.includes(k))v.forEach(w=>words.add(w));
 return words;
};
function score(p,text){const ws=expanded(text),corpus=(p.name+' '+p.category+' '+p.description).toLowerCase();return [...ws].reduce((s,w)=>s+(corpus.includes(w)?4:0),0)+p.rating+p.sales/50;}
export function recommend(request,products){
 const text=[request.message,request.recipient,request.interests,request.category].filter(Boolean).join(' ');
 let budget=Number(request.budget)||null;
 if(!budget){const m=text.match(/(?:under|below|within|upto|up to|budget of|₹|rs\.?)[\s₹rs.]*([\d,]+)/i);if(m)budget=Number(m[1].replaceAll(',',''));}
 const results=products.filter(p=>p.stock>0&&(!budget||p.price<=budget)).sort((a,b)=>score(b,text)-score(a,text)).slice(0,6);
 return {reply:results.length?'Here are handpicked in-stock gifts from our catalogue.':'No matching gifts fit the budget. Try a higher amount.',products:results,mode:'catalogue'};
}
export function buildBundles(request,products){
 const budget=Number(request.budget),phrase=[request.recipient,request.interests,request.vibe].join(' ');
 const eligible=products.filter(p=>p.stock>0&&p.price<=budget).sort((a,b)=>score(b,phrase)-score(a,phrase)).slice(0,16);
 const choices=[];
 for(let i=0;i<eligible.length;i++)for(let j=i;j<eligible.length;j++)for(let k=j;k<eligible.length;k++){
  if((i===j&&j!==k)||(j===k&&i!==j))continue;
  const picked=i===j?[eligible[i]]:j===k?[eligible[i],eligible[j]]:[eligible[i],eligible[j],eligible[k]];
  const total=cash(picked.reduce((s,p)=>s+p.price,0));if(total>budget)continue;
  const diversity=new Set(picked.map(p=>p.category)).size;
  const value=picked.reduce((s,p)=>s+score(p,phrase),0)+diversity*3+10*total/budget;
  choices.push({products:picked,total,value});
 }
 choices.sort((a,b)=>b.value-a.value);
 const plans=[],seen=new Set();
 for(const c of choices){
  const ids=c.products.map(p=>p.id).join(',');
  if(seen.has(ids)||plans.some(x=>x.products.length===c.products.length&&x.products.every((p,i)=>p.id===c.products[i].id)))continue;
  seen.add(ids);
  plans.push({title:['Best Match','Most Memorable','Smart Value'][plans.length],products:c.products,total:c.total,
   remaining:cash(budget-c.total),savings:cash(c.products.reduce((s,p)=>s+p.original_price-p.price,0)),
   why:'Selected from in-stock gifts based on your recipient, interests, gift style and total budget.',
   items_count:c.products.length});
  if(plans.length===3)break;
 }
 return {plans,reply:plans.length?'Here are personalized bundles within your budget.':'No matching bundle fits this budget.',
 note:'Merry Christmas! I picked these gifts with you in mind. Wishing you a wonderful holiday season!',
 mode:'catalogue'};
}
export function budgetPlan(cart,products,budget,minRating=3.5){
 const suggestions=[],ids=new Set(cart.items.map(i=>i.product.id));
 const subtotal=cart.total;
 for(const item of cart.items){
  const p=item.product,candidates=products.filter(x=>x.id!==p.id&&!ids.has(x.id)&&x.category_id===p.category_id&&x.price<p.price&&x.stock>=item.quantity&&x.rating>=minRating);
  candidates.sort((a,b)=>b.rating-a.rating||(p.price-b.price)-(p.price-a.price));
  const alt=candidates[0];if(!alt)continue;
  ids.add(alt.id);
  suggestions.push({old_product:p,new_product:alt,quantity:item.quantity,savings:cash((p.price-alt.price)*item.quantity),
   reason:'Cheaper in-stock item in the same category with '+alt.rating+'★ rating.',same_category:true});
 }
 suggestions.sort((a,b)=>b.savings-a.savings);
 let running=subtotal;
 for(const item of suggestions){running=cash(running-item.savings);item.estimated_total_after_this_swap=running;}
 const saved=cash(subtotal-running);
 return {budget,subtotal,over_budget:cash(Math.max(0,subtotal-budget)),recommended_subtotal:running,potential_savings:saved,
 goal_met:running<=budget,suggestions,method:'catalogue-rules',
 reason:subtotal<=budget?'You are within budget. Alternatives are optional.':running<=budget?'These swaps may bring your cart within budget.':'These swaps reduce the total, but may not fully meet your budget.'};
}
