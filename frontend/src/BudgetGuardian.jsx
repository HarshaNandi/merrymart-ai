import React,{useEffect,useState} from 'react';
import {Sparkles,ShieldCheck,ArrowRight,RefreshCw,Wallet,CheckCircle,AlertTriangle,ArrowDownRight} from 'lucide-react';
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
const ROOT=import.meta.env.VITE_API_URL||'http://localhost:8000';
async function call(path,method='POST',data){
 const token=localStorage.getItem('merry_token');
 let response;
 try{response=await fetch(ROOT+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(data?{body:JSON.stringify(data)}:{})})}
 catch{throw Error('Cannot reach the MerryMart backend')}
 const payload=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(payload.detail||'Request failed');
 return payload;
}
export default function BudgetGuardian({cart,onChanged}){
 const [budget,B]=useState(Math.max(500,Math.round((cart.total||2000)*0.75/100)*100));
 const [report,R]=useState(null),[error,E]=useState(''),[busy,L]=useState(false),[swapping,S]=useState(0);
 const [minRating,MR]=useState(3.5);
 async function analyze(){
  if(!cart.items.length)return;
  L(true);E('');
  try{R(await call('/api/ai/budget-guardian','POST',{budget:Number(budget),minimum_rating:Number(minRating)}))}
  catch(e){E(e.message)}finally{L(false)}
 }
 useEffect(()=>{R(null)},[cart.total,cart.items.length]);
 async function apply(suggestion){
  S(suggestion.old_product.id);E('');
  try{
   await call('/api/cart/swap','POST',{old_product_id:suggestion.old_product.id,new_product_id:suggestion.new_product.id});
   await onChanged();
   R(null);
  }catch(e){E(e.message)}finally{S(0)}
 }
 return <section className="mt-8 overflow-hidden rounded-3xl border border-[#dde9df] bg-white shadow-sm">
  <div className="bg-[#123e32] px-6 py-6 text-white">
   <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-[#e8c588]"><Sparkles size={16}/> NEW · AI Budget Guardian</p>
   <h2 className="text-3xl">Gift more. Spend smarter.</h2>
   <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">Set your total spending limit and discover real, cheaper in-stock products in the same categories. Nothing in your cart changes without your approval.</p>
  </div>
  <div className="p-5 md:p-6">
   <div className="flex flex-col gap-4 md:flex-row md:items-end">
    <label className="flex-1 text-sm font-semibold text-[#123e32]">My shopping budget (₹)
      <input type="number" min="1" max="1000000" step="100" className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#123e32]" value={budget} onChange={e=>B(e.target.value)}/>
    </label>
    <label className="flex-1 text-sm font-semibold text-[#123e32]">Minimum alternative rating
      <select value={minRating} onChange={e=>MR(e.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3">
       <option value="3.5">3.5★ or higher</option><option value="4.0">4.0★ or higher</option><option value="4.5">4.5★ or higher</option><option value="4.8">4.8★ or higher</option>
      </select>
    </label>
    <button type="button" disabled={busy||!cart.items.length||Number(budget)<=0} onClick={analyze} className="flex items-center justify-center gap-2 rounded-full bg-[#b33343] px-6 py-3.5 font-semibold text-white transition hover:bg-[#8f2332] disabled:opacity-50"><Sparkles size={17}/>{busy?'Finding alternatives...':'Analyze my cart'}</button>
   </div>
   {error&&<div role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
   {report&&<div className="mt-6">
    <div className="grid gap-3 sm:grid-cols-3">
      {[['Current total',money(report.subtotal)],['Potential savings',money(report.potential_savings)],['After suggested swaps',money(report.recommended_subtotal)]].map(([label,value])=><div key={label} className="rounded-2xl bg-[#f5f5ef] p-4"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-2xl font-bold text-[#123e32]">{value}</p></div>)}
    </div>
    <div className={'mt-4 flex items-start gap-3 rounded-xl p-4 text-sm '+(report.goal_met?'bg-[#edf7ef] text-green-900':'bg-amber-50 text-amber-900')}>
      {report.goal_met?<CheckCircle className="mt-0.5 shrink-0" size={20}/>:<AlertTriangle className="mt-0.5 shrink-0" size={20}/>}
      <div><b>{report.goal_met?'Budget-friendly path found':'Budget alert'}</b><p className="mt-1">{report.reason}</p></div>
    </div>
    {!!report.suggestions.length&&<div className="mt-6"><h3 className="mb-3 text-xl font-semibold text-[#123e32]">Smarter product swaps</h3>
      <div className="space-y-3">{report.suggestions.map(s=><div key={s.old_product.id} className="rounded-2xl border border-gray-200 p-4">
       <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img src={s.old_product.image} className="h-16 w-16 shrink-0 rounded-lg object-cover" alt={s.old_product.name} loading="lazy"/>
          <div><p className="text-xs text-gray-500">Currently in cart ×{s.quantity}</p><p className="text-sm font-semibold">{s.old_product.name}</p><p className="text-sm text-gray-500">{money(s.old_product.price)} each</p></div>
        </div>
        <ArrowDownRight className="hidden shrink-0 text-[#b33343] sm:block"/>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img src={s.new_product.image} className="h-16 w-16 shrink-0 rounded-lg object-cover" alt={s.new_product.name} loading="lazy"/>
          <div><p className="text-xs font-semibold text-green-800">Recommended alternative</p><p className="text-sm font-semibold">{s.new_product.name}</p><p className="text-sm text-gray-500">{money(s.new_product.price)} each · {s.new_product.rating}★</p></div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end"><b className="text-green-800">Save {money(s.savings)}</b>
          <button type="button" disabled={swapping!==0} onClick={()=>apply(s)} className="rounded-full bg-[#123e32] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{swapping===s.old_product.id?'Swapping...':'Approve swap'}</button></div>
       </div>
       <p className="mt-3 border-t pt-3 text-xs text-gray-500">{s.reason}. Prices and stock are rechecked before a swap.</p>
      </div>)}</div>
    </div>}
    <p className="mt-5 flex items-center gap-2 text-xs text-gray-500"><ShieldCheck size={16}/> Suggestions use your live cart and catalogue, not fabricated prices. Estimated savings exclude optional coupon discounts.</p>
   </div>}
  </div>
 </section>
}
