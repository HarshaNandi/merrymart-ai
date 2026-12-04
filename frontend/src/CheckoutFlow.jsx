import React,{useState,useEffect} from 'react';
import {CreditCard,Truck,ShieldCheck,ScanLine,Sparkles,Tag,CheckCircle2,Package,Copy,Gift,ArrowRight,AlertCircle} from 'lucide-react';
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const API=import.meta.env.VITE_API_URL||'http://localhost:8000';
const input='w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-[#123e32]';
export default function CheckoutFlow({cart,onOrder,onBack,onAdd}){
 const[method,M]=useState('qr'),[code,C]=useState(''),[quote,Q]=useState(null),[advice,A]=useState(null),[payment,P]=useState(null),[error,E]=useState(''),[busy,B]=useState(false),[couponMessage,CM]=useState('');
 const request=async(path,options={})=>{
   let response;
   try{response=await fetch(API+path,{...options,headers:{'Content-Type':'application/json','Authorization':'Bearer '+localStorage.getItem('merry_token'),...options.headers}})}
   catch{throw Error('Cannot reach backend. Check port 8000.')}
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:'Checkout request failed');
   return data;
 };
 useEffect(()=>{let active=true;
   request('/api/checkout/quote',{method:'POST',body:JSON.stringify({code:''})}).then(x=>{if(active)Q(x)}).catch(e=>{if(active)E(e.message)});
   request('/api/checkout/ai-advice').then(x=>{if(active)A(x)}).catch(()=>{});
   return()=>{active=false};
 },[cart.total]);
 const apply=async()=>{B(true);E('');try{const data=await request('/api/checkout/quote',{method:'POST',body:JSON.stringify({code})});Q(data);CM(data.coupon?'Coupon applied!':'Coupon cleared.')}catch(e){E(e.message);CM('')}finally{B(false)}};
 const place=async e=>{e.preventDefault();if(busy)return;B(true);E('');
  try{const x=Object.fromEntries(new FormData(e.currentTarget));const res=await request('/api/checkout/place',{method:'POST',body:JSON.stringify({...x,coupon:quote?.coupon||'',payment_method:method})});P(res);onOrder(res)}
  catch(e){E(e.message)}finally{B(false)}
 };
 if(payment)return <section className="mx-auto max-w-3xl px-5 py-16"><div className="rounded-3xl border bg-white p-7 text-center shadow-sm md:p-12">
  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#ebf5ef]"><CheckCircle2 size={34} color="#123e32"/></div>
  <h1 className="text-4xl text-[#123e32]">Order #{payment.order_id} created</h1>
  <p className="mt-3 text-lg font-bold">Total {money(payment.amount)}</p>
  <p className="mt-2 text-sm text-gray-500">Reference: {payment.reference}</p>
  {payment.method==='qr'?<div className="mt-8">
   <p className="mb-3 text-lg font-semibold text-[#123e32]"><ScanLine size={20} className="mr-2 inline"/>Payment QR</p>
   <div className="mx-auto w-fit rounded-2xl border-4 border-[#e5ece7] bg-white p-4"><img className="h-60 w-60" src={payment.qr_data_uri} alt="QR code for payment request"/></div>
   <p className="mt-4 font-semibold">{payment.label}</p>
   {payment.upi_link&&<a className="mt-3 inline-block rounded-full bg-[#123e32] px-5 py-3 font-semibold text-white" href={payment.upi_link}>Open UPI App</a>}
   <div className="mx-auto mt-5 max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-4 text-left text-sm text-amber-900"><AlertCircle size={18} className="mr-2 inline"/>{payment.warning}<p className="mt-2 font-semibold">Payment status: {payment.payment_status}. The order is not marked paid.</p></div>
  </div>:<p className="mx-auto mt-6 max-w-lg rounded-xl bg-[#f0f6f2] p-4 text-sm text-[#123e32]">Cash-on-delivery demo selected. Your order is confirmed, with payment to be collected later.</p>}
  <button onClick={onBack} className="mt-7 rounded-full border border-[#123e32] px-6 py-3 font-semibold text-[#123e32]">Continue shopping</button>
  </div></section>;
 return <section className="mx-auto max-w-7xl px-5 py-12">
  <div className="mb-7"><p className="text-xs font-bold uppercase tracking-widest text-[#a63340]">Secure shopping experience</p><h1 className="mt-2 text-4xl text-[#123e32] md:text-5xl">Checkout, made smarter</h1><p className="mt-3 text-gray-500">Shipping information, AI tips, savings and your QR payment option.</p></div>
  <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_390px]">
   <div className="space-y-6">
    <div className="rounded-3xl border bg-white p-6">
     <div className="mb-4 flex items-center gap-3"><Sparkles size={22} color="#ac333b"/><h2 className="text-2xl text-[#123e32]">Your AI checkout companion</h2></div>
     <p className="mb-3 text-sm text-gray-600">{advice?.headline||'Review your purchase with a little Christmas magic.'}</p>
     <div className="space-y-2">{(advice?.tips||['Your shopping bag is ready for checkout.']).map((tip,i)=><div className="flex gap-2 text-sm text-[#345449]" key={i}><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-green-700"/>{tip}</div>)}</div>
     {!!advice?.suggestions?.length&&<div className="mt-5"><h3 className="mb-3 text-sm font-semibold">You might also love</h3><div className="grid gap-2 md:grid-cols-3">{advice.suggestions.map(p=><div key={p.id} className="flex flex-col rounded-xl border p-3"><img src={p.image} alt={p.name} className="mb-3 h-24 w-full rounded-lg object-cover"/><div className="flex-1 text-xs font-semibold">{p.name}</div><p className="my-2 text-sm font-bold text-[#ac333b]">{money(p.price)}</p><button onClick={()=>onAdd(p)} className="rounded-full bg-[#eef4ef] px-3 py-2 text-xs font-semibold text-[#123e32]">Add to bag +</button></div>)}</div></div>}
    </div>
    <form id="checkout-form" onSubmit={place} className="rounded-3xl border bg-white p-6">
     <div className="mb-5 flex items-center gap-3"><Truck color="#123e32"/><h2 className="text-2xl text-[#123e32]">Delivery information</h2></div>
     <div className="grid gap-4 md:grid-cols-2"><label className="text-sm">Full name<input name="name" className={input+' mt-2'} minLength={2} maxLength={100} required placeholder="Your full name"/></label><label className="text-sm">City<input name="city" className={input+' mt-2'} required minLength={2} placeholder="Your city"/></label><label className="text-sm md:col-span-2">Full shipping address<textarea name="address" className={input+' mt-2'} required minLength={8} rows={3} placeholder="House number, street, locality"/></label><label className="text-sm">6-digit PIN code<input name="pincode" className={input+' mt-2'} required pattern="[0-9]{6}" maxLength={6} inputMode="numeric" placeholder="700001"/></label></div>
     <h2 className="mb-4 mt-8 flex items-center gap-3 text-2xl text-[#123e32]"><CreditCard/> Choose payment method</h2>
     <div className="grid gap-3 md:grid-cols-2">
      <label className={'flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 '+(method==='qr'?'border-[#123e32] bg-[#f3f8f4]':'border-gray-200')}><input type="radio" className="mt-1" name="payment_ui" checked={method==='qr'} onChange={()=>M('qr')}/><span><b className="flex items-center gap-1 text-sm"><ScanLine size={17}/> QR Payment</b><small className="mt-1 block text-gray-600">QR generated after order creation. Pending verification.</small></span></label>
      <label className={'flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 '+(method==='cod'?'border-[#123e32] bg-[#f3f8f4]':'border-gray-200')}><input type="radio" className="mt-1" name="payment_ui" checked={method==='cod'} onChange={()=>M('cod')}/><span><b className="flex items-center gap-1 text-sm"><Truck size={17}/> Cash on Delivery</b><small className="mt-1 block text-gray-600">Demonstration checkout, no payment captured.</small></span></label>
     </div>
     <div className="mt-6 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><ShieldCheck size={17} className="shrink-0"/>QR codes do not verify transfers. Never enter card details here. A real payment gateway with verified webhooks is required to accept live payments safely.</div>
    </form>
   </div>
   <aside className="sticky top-24 rounded-3xl border bg-white p-6 shadow-sm"><h2 className="mb-5 text-2xl text-[#123e32]">Your order</h2>
    <div className="max-h-64 space-y-3 overflow-y-auto">{cart.items.map(x=><div key={x.product.id} className="flex gap-3"><img className="h-16 w-16 rounded-lg object-cover" src={x.product.image}/><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{x.product.name}</p><p className="text-xs text-gray-500">Qty {x.quantity}</p></div><span className="text-sm font-bold">{money(x.product.price*x.quantity)}</span></div>)}</div>
    <div className="mt-5 flex gap-2"><input className={input+' min-w-0 flex-1'} placeholder="Promo code" value={code} onChange={e=>{C(e.target.value.toUpperCase());CM('')}}/><button type="button" disabled={busy} className="rounded-xl bg-[#123e32] px-4 font-semibold text-white" onClick={apply}>Apply</button></div>
    {couponMessage&&<p className="mt-2 text-xs text-green-700">{couponMessage}</p>}
    <div className="mt-6 space-y-3 border-t pt-5 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(quote?.subtotal??cart.total)}</span></div><div className="flex justify-between text-green-700"><span>Product savings</span><span>-{money(quote?.product_savings??cart.savings)}</span></div><div className="flex justify-between text-green-700"><span>Coupon discount</span><span>-{money(quote?.coupon_discount??0)}</span></div><div className="flex justify-between"><span>Shipping</span><span className="text-green-700">Free</span></div><div className="flex justify-between border-t pt-4 text-lg font-bold text-[#123e32]"><span>To pay</span><span>{money(quote?.total??cart.total)}</span></div></div>
    {error&&<div role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <button form="checkout-form" type="submit" disabled={busy||!cart.items.length} className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#123e32] px-5 py-4 font-semibold text-white disabled:opacity-50">{busy?'Processing...':method==='qr'?'Generate payment QR':'Place demo COD order'}<ArrowRight size={17}/></button>
    <p className="mt-3 text-center text-xs text-gray-500">Final totals are calculated by the backend.</p>
   </aside>
  </div>
 </section>
}
