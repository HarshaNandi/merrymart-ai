const money=n=>Math.round((n+Number.EPSILON)*100)/100;
const keywords=x=>new Set(String(x||'').toLowerCase().match(/[a-z]{3,}/g)||[]);
const hints={gamer:['gaming','game','electronics','keyboard'],gaming:['gaming','game','electronics'],music:['speaker','headphones','electronics'],tech:['electronics','speaker','watch'],parent:['home','beauty','gifts'],mother:['beauty','home','christmas'],father:['electronics','wallet','accessories'],child:['toys','games','blocks'],kid:['toys','games','art'],partner:['fashion','accessories','pendant'],cozy:['scarf','candle','home'],artist:['art','creative','toys'],student:['electronics','accessories','stationery']};
function affinity(product,recipient){
 const wants=keywords([recipient.name,recipient.interests,recipient.relationship].join(' '));
 const corpus=(product.name+' '+product.category+' '+product.description).toLowerCase();
 let score=product.rating*3+(product.original_price>product.price?1:0);
 const matched=[];
 for(const word of wants){
  const terms=[word,...(hints[word]||[])];
  if(terms.some(t=>corpus.includes(t))){score+=7;matched.push(word)}
 }
 return {score,matched};
}
export function planForGroup(input,products){
 const budget=Number(input.budget),people=input.recipients;
 if(!Number.isFinite(budget)||budget<100||budget>1000000||!Array.isArray(people)||people.length<1||people.length>8)throw Error('Provide 1–8 people and a total budget of ₹100–₹10,00,000.');
 for(const p of people){
  if(!p||typeof p.name!=='string'||p.name.trim().length<1||p.name.length>50||typeof p.interests!=='string'||p.interests.length>120)throw Error('Each recipient needs a name and interests (up to 120 characters).');
 }
 const stock=products.filter(x=>x.stock>0&&x.price>0);
 if(!stock.length)throw Error('No gifts currently in stock.');
 // Global optimization: one gift/person; no duplicate products; budget must never exceed cap.
 // Beam search keeps the best 120 non-duplicate combinations at each recipient.
 let beam=[{items:[],used:[],total:0,score:0}];
 for(const person of people){
  const options=stock.map(product=>({...affinity(product,person),product})).sort((a,b)=>b.score-a.score||a.product.price-b.product.price).slice(0,40);
  const next=[];
  for(const state of beam){
   next.push({...state,items:[...state.items,{recipient:person.name,product:null,reason:'No gift fits the remaining budget.'}],score:state.score-30});
   for(const choice of options){
    if(state.used.includes(choice.product.id)||state.total+choice.product.price>budget)continue;
    next.push({items:[...state.items,{recipient:person.name,product:choice.product,reason:choice.matched.length?'Matched interests: '+choice.matched.join(', '):'Highly rated in-stock gift; no exact interest keyword match.'}],used:[...state.used,choice.product.id],total:money(state.total+choice.product.price),score:state.score+choice.score+15});
   }
  }
  next.sort((a,b)=>b.score-a.score||b.items.filter(x=>x.product).length-a.items.filter(x=>x.product).length||a.total-b.total);
  beam=next.slice(0,120);
 }
 const best=beam[0],fulfilled=best.items.filter(x=>x.product).length;
 return {budget,total:best.total,remaining:money(budget-best.total),fulfilled,requested:people.length,
  assignments:best.items.map(x=>({...x,product:x.product?{...x.product}:null})),
  summary:fulfilled===people.length?'All recipients have unique gifts within your budget.':fulfilled===0?'No gifts fit this shared budget.':'A partial plan is available; some recipients could not be matched within the budget.',
  method:'catalogue-based beam search',limitations:'Heuristic suggestions, not a trained AI model. Product suitability is inferred from names and categories only.'};
}
export function compareGifts(ids,products,budget){
 if(!Array.isArray(ids)||ids.length<2||ids.length>3||new Set(ids).size!==ids.length)throw Error('Choose two or three different products.');
 const chosen=ids.map(id=>products.find(p=>p.id===id));
 if(chosen.some(p=>!p))throw Error('One or more products no longer exist.');
 const b=Number(budget);
 const valid=Number.isFinite(b)&&b>0;
 const cheapest=Math.min(...chosen.map(p=>p.price)),bestRated=Math.max(...chosen.map(p=>p.rating));
 const rows=chosen.map(p=>({
  product:p,within_budget:valid?p.price<=b:null,savings:money(p.original_price-p.price),
  pros:[...(p.price===cheapest?['Lowest price among selected gifts']:[]),...(p.rating===bestRated?['Highest catalogue rating among selections']:[]),...(p.stock>0?['In stock']:[])],
  cautions:[...(p.stock<=0?['Currently out of stock']:[]),...(valid&&p.price>b?['Over your stated budget']:[])],
 }));
 const eligible=rows.filter(r=>r.product.stock>0&&(!valid||r.within_budget));
 eligible.sort((a,b)=>b.product.rating-a.product.rating||a.product.price-b.product.price);
 return {items:rows,top_pick:eligible[0]?.product.id||null,
  reason:eligible.length?'The leading choice is in stock, fits your stated budget (if provided), and has the strongest catalogue rating among eligible options.':'No selected product is both in stock and within your budget.',
  disclaimer:'Comparisons use listed price, stock and catalogue rating—not verified external product reviews or an LLM.',method:'explainable catalogue rules'};
}
