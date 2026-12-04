import React,{useState} from 'react';
import {Sparkles,Gift,Heart,ArrowRight,CheckCircle,Wallet,Package,Copy,ChevronRight,BrainCircuit} from 'lucide-react';

const INR=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
const field='w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-white/50 outline-none focus:border-[#f4c981]';
export default function GiftStudio({onAdd,onOpen}){
 const[recipient,R]=useState('My mother'),[budget,B]=useState(3000),[interests,I]=useState('Cozy home, relaxing evenings'),[vibe,V]=useState('Thoughtful'),[result,S]=useState(null),[busy,L]=useState(false),[error,E]=useState(''),[added,A]=useState({});
 const query=async(e)=>{
   e.preventDefault();L(true);E('');S(null);A({});
   try{
     const res=await fetch((import.meta.env.VITE_API_URL||'http://localhost:8000')+'/api/ai/gift-plans',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({recipient,budget:Number(budget),interests,vibe,occasion:'Christmas'})
     });
     const data=await res.json();
     if(!res.ok)throw Error(data.detail||'Unable to build your gift plan');
     S(data);
   }catch(err){E(err.message||'Unable to connect to the backend')}finally{L(false)}
 };
 const bundles=result?.plans||[];
 return <div className="min-h-screen bg-[#f9f6ef]">
 <section className="relative overflow-hidden bg-[#123e32] text-white">
   <div className="pointer-events-none absolute -right-24 -top-40 h-96 w-96 rounded-full border-[80px] border-white/5"/>
   <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-[1fr_420px] md:py-24">
     <div className="flex flex-col justify-center">
       <div className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-[#e4bd7a]/50 bg-[#e4bd7a]/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.2em] text-[#e4bd7a]"><Sparkles size={15}/> Meet your personal gift concierge</div>
       <h1 className="max-w-2xl text-5xl leading-[1.1] md:text-7xl">The magic of <em className="text-[#e4bd7a]">thoughtful</em> gifting.</h1>
       <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">Tell us who you're shopping for. Our AI Gift Studio creates real, shoppable Christmas gift bundles, within your budget.</p>
       <div className="mt-9 flex flex-wrap gap-5 text-sm text-white/70">
         <span className="flex items-center gap-2"><Wallet className="text-[#e4bd7a]" size={18}/> Budget-aware</span>
         <span className="flex items-center gap-2"><Package className="text-[#e4bd7a]" size={18}/> Real inventory</span>
         <span className="flex items-center gap-2"><BrainCircuit className="text-[#e4bd7a]" size={18}/> Explainable picks</span>
       </div>
     </div>
     <form onSubmit={query} className="rounded-3xl border border-white/20 bg-white/10 p-6 shadow-2xl backdrop-blur-xl md:p-8">
       <div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-[#e4bd7a]/20 p-3"><Gift className="text-[#e4bd7a]"/></span><div><h2 className="font-semibold">Create your gift story</h2><p className="text-xs text-white/60">Personalized in a few clicks</p></div></div>
       <label className="mb-4 block text-sm">Who is the gift for?<input className={field+' mt-2'} value={recipient} minLength={2} maxLength={60} onChange={e=>R(e.target.value)} required placeholder="e.g. My brother"/></label>
       <label className="mb-4 block text-sm">Their interests<textarea className={field+' mt-2'} rows={2} maxLength={180} value={interests} onChange={e=>I(e.target.value)} placeholder="e.g. gaming, music, coffee" /></label>
       <label className="mb-4 block text-sm">Gift personality<select className={field+' mt-2'} value={vibe} onChange={e=>V(e.target.value)}>{['Thoughtful','Cozy','Playful','Premium','Practical','Festive','Creative'].map(x=><option key={x} className="bg-[#123e32]">{x}</option>)}</select></label>
       <div className="mb-2 flex justify-between text-sm"><label htmlFor="giftbudget">Your total budget</label><strong className="text-[#e4bd7a]">{INR(budget)}</strong></div>
       <input id="giftbudget" type="range" className="w-full accent-[#e4bd7a]" min="500" max="15000" step="500" value={budget} onChange={e=>B(e.target.value)}/>
       <div className="mb-6 flex justify-between text-xs text-white/50"><span>₹500</span><span>₹15,000</span></div>
       <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#e4bd7a] px-5 py-4 font-bold text-[#123e32] transition hover:bg-[#f9ddaa] disabled:opacity-50"><Sparkles size={18}/>{busy?'Designing your gift bundles...':'Find my perfect gifts'}<ArrowRight size={18}/></button>
       {error&&<p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-sm text-red-800">{error}</p>}
     </form>
   </div>
 </section>
 {result&&<section className="mx-auto max-w-7xl px-5 py-14">
   <div className="mb-9"><p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-[#a63340]">Your personalized gift edit</p><h2 className="text-4xl text-[#123e32] md:text-5xl">Made for {recipient}</h2><p className="mt-3 text-gray-600">{result.reply}</p></div>
   {bundles.length===0?<div className="rounded-2xl bg-white p-10 text-center text-gray-500">No available products fit this budget. Try a higher amount or different interests.</div>:
   <div className="grid gap-6 lg:grid-cols-3">{bundles.map((bundle,index)=><article key={index} className="overflow-hidden rounded-3xl border border-[#e6e4da] bg-white shadow-sm">
     <div className="flex items-center justify-between bg-[#123e32] px-5 py-4 text-white"><div><div className="text-xs uppercase tracking-widest text-[#e4bd7a]">Curated bundle {index+1}</div><h3 className="mt-1 text-2xl">{bundle.title}</h3></div><span className="rounded-full bg-white/15 px-3 py-1 text-xs">{bundle.items_count} gifts</span></div>
     <div className="space-y-4 p-5">{bundle.products.map(p=><div key={p.id} className="flex gap-3"><button onClick={()=>onOpen(p)} className="shrink-0"><img className="h-20 w-20 rounded-xl bg-gray-100 object-cover" src={p.image} alt={p.name} loading="lazy"/></button><div className="min-w-0 flex-1"><button onClick={()=>onOpen(p)} className="text-left text-sm font-semibold text-[#123e32] hover:underline">{p.name}</button><p className="text-sm font-bold text-[#a63340]">{INR(p.price)}</p><button disabled={!!added[p.id]} onClick={async()=>{await onAdd(p);A(x=>({...x,[p.id]:true}))}} className="mt-1 text-xs font-semibold text-[#123e32] underline">{added[p.id]?'Added to cart ✓':'Add to cart +'}</button></div></div>)}
       <p className="border-t pt-4 text-sm leading-relaxed text-gray-600">{bundle.why}</p>
       <div className="rounded-2xl bg-[#f9f6ef] p-4"><div className="flex justify-between font-semibold"><span>Bundle total</span><span className="text-xl text-[#123e32]">{INR(bundle.total)}</span></div><div className="mt-2 flex justify-between text-xs text-gray-600"><span>Saved vs original prices</span><span className="font-bold text-green-700">{INR(bundle.savings)}</span></div><div className="mt-1 flex justify-between text-xs text-gray-600"><span>Budget remaining</span><span>{INR(bundle.remaining)}</span></div></div>
       <button className="flex w-full items-center justify-center gap-2 rounded-full border border-[#123e32] px-4 py-3 font-semibold text-[#123e32] hover:bg-[#f1f5f2]" onClick={async()=>{for(const p of bundle.products){if(!added[p.id]){await onAdd(p);A(x=>({...x,[p.id]:true}))}}}}>Add bundle to bag <ChevronRight size={18}/></button>
     </div>
   </article>)}</div>}
   {bundles.length>0&&<div className="mt-8 flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-[#e6e4da] bg-white p-7"><div><div className="mb-2 flex items-center gap-2 font-semibold text-[#a63340]"><Heart size={18}/> Personalized gift-card message</div><p className="max-w-3xl font-serif text-xl italic text-[#123e32]">“{result.note}”</p><p className="mt-3 text-xs text-gray-400">{result.mode==='llm-enhanced'?'AI-written note':'Template note • Works without an AI key'}</p></div><button onClick={()=>navigator.clipboard?.writeText(result.note)} className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><Copy size={15}/> Copy note</button></div>}
 </section>}
 {!result&&<section className="mx-auto max-w-6xl px-5 py-16 text-center"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a63340]">What makes it smart</p><h2 className="my-5 text-4xl text-[#123e32]">Gifts with a reason.</h2><div className="mt-9 grid gap-5 md:grid-cols-3">{[['01','Understand','Tell us about your person and their interests.'],['02','Curate','We combine matching in-stock items under your limit.'],['03','Delight','Get an explainable bundle and a personalized note.']].map(([n,t,d])=><div key={n} className="rounded-2xl border bg-white p-8 text-left"><div className="mb-6 text-3xl text-[#a63340]">{n}</div><h3 className="mb-2 text-2xl">{t}</h3><p className="text-gray-500">{d}</p></div>)}</div></section>}
 </div>
}
