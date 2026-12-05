import React,{useMemo,useState} from 'react';
import {Sparkles,Users,Scale,Plus,Trash2,ArrowRight,CheckCircle,AlertCircle,ShoppingBag,Gift,ShieldCheck} from 'lucide-react';
const apiRoot=import.meta.env.VITE_API_URL||'';
const rupee=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
async function request(endpoint,payload){
 let res;try{res=await fetch(apiRoot+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})}
 catch{throw Error('Backend unavailable. Start the app with npm run dev.')}
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(data.detail||'Unable to calculate recommendations');
 return data;
}
const initial=[{name:'Mom',interests:'cozy home gifts'},{name:'Friend',interests:'music and tech'}];
export default function GiftLab({products=[],onAdd,onOpen}){
 const [tab,setTab]=useState('group'),[budget,B]=useState('4000'),[people,People]=useState(initial),[plan,Plan]=useState(null),
 [comparison,Compare]=useState(null),[ids,Ids]=useState([]),[search,Search]=useState(''),[error,E]=useState(''),[busy,L]=useState(false);
 const options=useMemo(()=>products.filter(p=>(p.name+' '+p.category).toLowerCase().includes(search.toLowerCase())).slice(0,18),[products,search]);
 async function submit(){
  E('');L(true);
  try{
   if(tab==='group'){Plan(await request('/api/ai/group-planner',{budget:Number(budget),recipients:people}))}
   else{Compare(await request('/api/ai/compare',{product_ids:ids,budget:Number(budget)}))}
  }catch(e){E(e.message)}finally{L(false)}
 }
 function modify(i,key,value){People(old=>old.map((person,j)=>j===i?{...person,[key]:value}:person));Plan(null)}
 const button='rounded-full bg-[#123e32] px-5 py-3 font-semibold text-white disabled:opacity-50';
 return <section className="min-h-screen bg-[#f9f6ef] pb-20">
  <div className="bg-[#123e32] px-5 py-14 text-white"><div className="mx-auto max-w-6xl">
    <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[.2em] text-[#e9c47d]"><Sparkles size={18}/> New AI Gift Lab</p>
    <h1 className="mt-4 text-4xl md:text-6xl">Less guesswork. Better gifts.</h1>
    <p className="mt-4 max-w-2xl text-white/75">Plan unique gifts for everyone under one shared budget, or compare products using actual prices, ratings and stock. No login needed.</p>
  </div></div>
  <div className="mx-auto max-w-6xl px-5 pt-8">
   <div className="mb-7 flex flex-wrap gap-3">
    <button type="button" onClick={()=>{setTab('group');E('')}} className={'flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold '+(tab==='group'?'bg-[#b33443] text-white':'bg-white text-[#123e32] border')}><Users size={18}/> Group Gift Planner</button>
    <button type="button" onClick={()=>{setTab('compare');E('')}} className={'flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold '+(tab==='compare'?'bg-[#b33443] text-white':'bg-white text-[#123e32] border')}><Scale size={18}/> Compare Gifts</button>
   </div>
   <div className="grid gap-6 lg:grid-cols-[350px_1fr]">
    <aside className="h-fit rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
     <label className="block text-sm font-semibold text-[#123e32]">Total spending budget (₹)
      <input type="number" min="100" step="100" value={budget} onChange={e=>{B(e.target.value);Plan(null);Compare(null)}} className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"/>
     </label>
     {tab==='group'?<div className="mt-6">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-semibold text-[#123e32]">Who are you shopping for?</h2><span className="text-xs text-gray-500">{people.length}/8</span></div>
      <div className="space-y-4">{people.map((p,i)=><div key={i} className="rounded-2xl bg-[#f5f5ee] p-4">
       <div className="mb-2 flex items-center justify-between"><b className="text-sm">Recipient {i+1}</b><button type="button" aria-label={'Remove recipient '+(i+1)} onClick={()=>{People(x=>x.filter((_,j)=>j!==i));Plan(null)}} disabled={people.length===1} className="text-[#b33443] disabled:opacity-30"><Trash2 size={16}/></button></div>
       <input aria-label="Recipient name" className="mb-2 w-full rounded-xl border px-3 py-2 text-sm" placeholder="Name (e.g. Dad)" maxLength={50} value={p.name} onChange={e=>modify(i,'name',e.target.value)}/>
       <input aria-label="Recipient interests" className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Interests (e.g. gaming, art)" maxLength={120} value={p.interests} onChange={e=>modify(i,'interests',e.target.value)}/>
      </div>)}</div>
      <button type="button" disabled={people.length>=8} onClick={()=>{People(x=>[...x,{name:'',interests:''}]);Plan(null)}} className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#123e32] disabled:opacity-50"><Plus size={17}/> Add recipient</button>
     </div>:<div className="mt-6">
      <h2 className="mb-2 text-xl font-semibold text-[#123e32]">Choose 2 or 3 gifts</h2>
      <input value={search} onChange={e=>Search(e.target.value)} placeholder="Search products..." className="mb-3 w-full rounded-xl border px-4 py-3 text-sm"/>
      <p className="mb-3 text-xs text-gray-500">{ids.length}/3 selected</p>
      <div className="max-h-[320px] space-y-2 overflow-y-auto">
       {options.map(p=><label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-xl border p-2 text-sm">
        <input type="checkbox" checked={ids.includes(p.id)} disabled={!ids.includes(p.id)&&ids.length>=3} onChange={e=>{Ids(x=>e.target.checked?[...x,p.id]:x.filter(id=>id!==p.id));Compare(null)}}/>
        <img src={p.image} className="h-10 w-10 rounded-lg object-cover" alt=""/>
        <span className="flex-1">{p.name}<span className="block text-xs text-gray-500">{rupee(p.price)}</span></span>
       </label>)}
      </div>
     </div>}
     <button type="button" onClick={submit} disabled={busy||Number(budget)<100||(tab==='group'?!people.length||people.some(p=>!p.name.trim()):ids.length<2)} className={'mt-6 flex w-full items-center justify-center gap-2 '+button}>
      <Sparkles size={17}/>{busy?'Finding best matches...':tab==='group'?'Build gift plan':'Compare selected gifts'}
     </button>
     {error&&<p role="alert" className="mt-4 flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={18}/>{error}</p>}
    </aside>
    <div className="min-h-[350px] rounded-3xl border border-gray-200 bg-white p-5 shadow-sm md:p-7">
     {tab==='group'?(plan?<div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
       {[['Planned spend',plan.total],['Remaining',plan.remaining],['Budget',plan.budget]].map(([k,v])=><div key={k} className="rounded-xl bg-[#f2f5f0] p-4"><div className="text-xs text-gray-500">{k}</div><b className="text-2xl text-[#123e32]">{rupee(v)}</b></div>)}
      </div>
      <h2 className="text-2xl font-semibold text-[#123e32]">{plan.fulfilled} of {plan.requested} people matched</h2>
      <p className="mb-5 mt-2 text-sm text-gray-600">{plan.summary}</p>
      <div className="space-y-4">{plan.assignments.map((item,i)=><div key={i} className="rounded-2xl border border-gray-200 p-4">
       <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold text-[#123e32]"><Gift size={20}/>{item.recipient}</h3>
       {item.product?<div className="flex flex-wrap items-center gap-4"><button type="button" onClick={()=>onOpen(item.product)}><img src={item.product.image} className="h-20 w-20 rounded-xl object-cover" alt={item.product.name}/></button><div className="min-w-[150px] flex-1"><button type="button" onClick={()=>onOpen(item.product)} className="text-left font-semibold">{item.product.name}</button><p className="font-bold text-[#b33443]">{rupee(item.product.price)} · {item.product.rating}★</p><p className="mt-1 text-xs text-gray-500">{item.reason}</p></div><button type="button" onClick={()=>onAdd(item.product)} className={button}><ShoppingBag size={16} className="mr-1 inline"/>Add to bag</button></div>:<p className="text-sm text-amber-800">{item.reason}</p>}
      </div>)}</div>
     </div>:<div className="flex h-full flex-col items-center justify-center py-14 text-center"><Users size={44} className="text-[#b33443]"/><h2 className="mt-4 text-2xl font-semibold text-[#123e32]">One budget. Everyone covered.</h2><p className="mt-3 max-w-md text-sm text-gray-500">List who you are shopping for and their interests. The planner finds unique in-stock gifts and stays within your shared limit.</p></div>)
     :(comparison?<div>
      <h2 className="text-2xl font-semibold text-[#123e32]">Gift comparison</h2><p className="mb-5 mt-2 text-sm text-gray-600">{comparison.reason}</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{comparison.items.map(item=><div key={item.product.id} className="rounded-2xl border p-4">
       {comparison.top_pick===item.product.id&&<div className="mb-3 flex items-center gap-1 text-xs font-semibold text-green-800"><CheckCircle size={15}/> Leading eligible choice</div>}
       <img src={item.product.image} className="h-32 w-full rounded-xl object-cover" alt={item.product.name}/>
       <button type="button" onClick={()=>onOpen(item.product)} className="mt-3 text-left font-semibold text-[#123e32]">{item.product.name}</button>
       <p className="mt-2 text-xl font-bold text-[#b33443]">{rupee(item.product.price)} <span className="text-xs font-normal text-gray-500">Save {rupee(item.savings)}</span></p>
       <p className="mb-3 text-xs text-gray-500">{item.product.rating}★ rating · {item.product.stock>0?'In stock':'Out of stock'}</p>
       {item.pros.map(t=><p key={t} className="mb-1 flex gap-1 text-xs text-green-800"><CheckCircle size={13}/>{t}</p>)}
       {item.cautions.map(t=><p key={t} className="mb-1 flex gap-1 text-xs text-amber-800"><AlertCircle size={13}/>{t}</p>)}
       <button type="button" disabled={!item.product.stock} onClick={()=>onAdd(item.product)} className={'mt-3 w-full '+button}>Add to bag <ArrowRight size={15} className="inline"/></button>
      </div>)}</div>
      <p className="mt-5 flex items-start gap-2 text-xs text-gray-500"><ShieldCheck size={17}/>{comparison.disclaimer}</p>
     </div>:<div className="flex h-full flex-col items-center justify-center py-14 text-center"><Scale size={44} className="text-[#b33443]"/><h2 className="mt-4 text-2xl font-semibold text-[#123e32]">Compare before you buy.</h2><p className="mt-3 max-w-md text-sm text-gray-500">Select two or three products to see price, savings, rating, availability and budget fit side by side.</p></div>)}
    </div>
   </div>
   <p className="mt-5 text-center text-xs text-gray-500">These are catalogue-grounded planning tools, not claims of human-level AI. No account, API key or database required.</p>
  </div>
 </section>;
}
