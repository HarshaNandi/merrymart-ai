import React from 'react';
import {ArrowRight,Sparkles,Gift,Stars,ShoppingBag,Heart,ShieldCheck,PartyPopper,Clock3,Headphones,Gamepad2,Home,Watch,Flower2,Snowflake} from 'lucide-react';
const categorySymbols=[Headphones,Watch,Home,Gamepad2,Flower2,Gift,Heart,Snowflake];
export default function HomeLanding({products,categories,countdown,onShop,onFinder,onGiftLab,onGiftStudio,ProductGrid}){
 const heroImg='https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=1200&q=85';
 return <div className="home-scene">
  <section className="holiday-hero relative overflow-hidden" style={{background:"radial-gradient(ellipse at 82% 18%, #ab4f54 0%, transparent 44%), linear-gradient(125deg, #681c2c 0%, #922c3f 54%, #5b1b2a 100%)"}}>
   <div className="hero-grain" aria-hidden="true"/>
   <div className="sparkle-field" aria-hidden="true"><span>✦</span><span>✳</span><span>✧</span><span>✦</span><span>✳</span></div>
   <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-16 pt-16 lg:grid-cols-[1.05fr_.95fr] lg:pb-24 lg:pt-24">
    <div className="hero-copy relative z-10">
     <div className="eyebrow-pill"><span className="pulse-dot"/> THE CHRISTMAS COLLECTION · 2026 <span>✦</span></div>
     <h1 className="hero-heading mt-7">Christmas,<br/><em>beautifully</em><br/>gifted<span className="text-[#ebbc77]">.</span></h1>
     <p className="mt-7 max-w-xl text-[16px] leading-relaxed text-white/75 md:text-lg">The most wonderful time to find something unforgettable. Discover curated gifts, clever savings and holiday magic made for everyone on your list.</p>
     <div className="mt-9 flex flex-wrap gap-3">
      <button className="btn-hero-primary" onClick={onShop}>Explore the collection <ArrowRight size={18}/></button>
      <button className="btn-hero-secondary" onClick={onFinder}><Sparkles size={17}/> Find my perfect gift</button>
     </div>
     <div className="mt-11 flex flex-wrap items-center gap-5 border-t border-white/15 pt-6 text-sm text-white/65">
      <div className="flex items-center gap-2"><span className="feature-icon"><Gift size={16}/></span> 40 festive finds</div>
      <div className="flex items-center gap-2"><span className="feature-icon"><Sparkles size={16}/></span> Smart gift planning</div>
      <div className="flex items-center gap-2"><span className="feature-icon"><ShieldCheck size={16}/></span> No signup needed</div>
     </div>
    </div>
    <div className="hero-art relative">
     <div className="hero-orbit" aria-hidden="true"/>
     <div className="hero-image-wrap" style={{borderColor:"rgba(232,201,154,.68)"}}><img src={heroImg} alt="Beautifully wrapped holiday presents" className="h-full w-full object-cover" fetchPriority="high"/></div>
     <div className="floating-stamp"><Sparkles size={16}/><span>THE GIFT<br/>OF JOY</span></div>
     <div className="floating-caption"><span className="block text-xs font-bold uppercase tracking-[.21em] text-[#b48b55]">Curated for you</span><b className="text-xl text-[#173d31]">A little more magic</b><span className="mt-1 block text-xs text-[#728076]">Gifts that feel personal.</span></div>
    </div>
   </div>
   <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 border-t border-white/15 px-5 py-5 text-xs uppercase tracking-[.18em] text-[#d7b683] md:flex-row md:items-center">
    <span className="flex items-center gap-2"><Clock3 size={16}/> Countdown to Christmas</span>
    <span className="font-mono text-sm font-bold tracking-[.2em] text-white md:text-base">{countdown}<span className="ml-3 text-xs font-normal text-[#e5cb9a]">D : H : M : S</span></span>
    <span>Make every moment memorable ✳</span>
   </div>
  </section>

  <section className="marquee-ribbon" aria-label="Festive shopping highlights">
   <div className="ribbon-track" aria-hidden="true">{Array.from({length:2},(_,i)=><div key={i} className="flex shrink-0 items-center gap-12 px-6">{['THOUGHTFUL GIFTS','CURATED WITH JOY','DISCOVER THE MAGIC','SMARTER HOLIDAY SHOPPING'].map(word=><span className="flex items-center gap-12 font-semibold uppercase tracking-[.23em]" key={word}><span className="text-xl">✳</span>{word}</span>)}</div>)}</div>
  </section>

  <section className="mx-auto max-w-7xl px-5 pb-10 pt-20">
   <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
    <div><p className="section-kicker">✦ THE MERRYMART SELECTION</p><h2 className="section-title mt-3">Gifts worth <em>giving.</em></h2><p className="mt-3 text-sm text-[#718079]">Thoughtful picks for everyone on your list.</p></div>
    <button className="view-all" onClick={onShop}>Shop the collection <ArrowRight size={17}/></button>
   </div>
   <ProductGrid items={products.slice(0,8)}/>
  </section>

  <section className="mx-auto max-w-7xl px-5 py-16">
   <div className="ai-feature-grid">
    <div className="ai-feature-featured">
     <span className="ai-tag"><Sparkles size={15}/> YOUR PERSONAL GIFT CONCIERGE</span>
     <h2 className="mt-7 text-4xl leading-tight md:text-5xl">No idea what<br/>to gift? <em>We do.</em></h2>
     <p className="mt-5 max-w-md text-base leading-relaxed text-white/75">Tell us who it's for, what they love and your budget. Our catalogue-powered assistants take care of the inspiration.</p>
     <button onClick={onFinder} className="mt-7 flex items-center gap-2 rounded-full bg-white px-6 py-3 font-bold text-[#153e32] hover:bg-[#f8e8ce]">Find their gift <ArrowRight size={16}/></button>
     <div className="ai-feature-decoration" aria-hidden="true">✳</div>
    </div>
    <div className="flex flex-col gap-5">
     <button onClick={onGiftStudio} className="ai-mini-card group text-left">
      <span className="mini-icon"><Gift size={23}/></span><span><span className="mb-1 block text-xs font-bold uppercase tracking-widest text-[#ab744d]">Discover a curated bundle</span><b className="block text-2xl text-[#193d31]">AI Gift Studio</b><span className="mt-2 block text-sm text-[#66786d]">Build a personalized gift set.</span></span><ArrowRight className="mini-arrow" size={22}/>
     </button>
     <button onClick={onGiftLab} className="ai-mini-card group text-left">
      <span className="mini-icon"><Stars size={23}/></span><span><span className="mb-1 block text-xs font-bold uppercase tracking-widest text-[#ab744d]">One list. One smart budget.</span><b className="block text-2xl text-[#193d31]">AI Gift Lab</b><span className="mt-2 block text-sm text-[#66786d]">Plan for everyone or compare gifts.</span></span><ArrowRight className="mini-arrow" size={22}/>
     </button>
    </div>
   </div>
  </section>

  <section className="category-section py-20">
   <div className="mx-auto max-w-7xl px-5">
    <div className="mb-9 text-center"><p className="section-kicker">✦ FIND YOUR FESTIVE THING</p><h2 className="section-title mt-3">Shop a little <em>joy.</em></h2><p className="mt-3 text-sm text-[#758279]">Every gift begins with a little inspiration.</p></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
     {categories.map((c,i)=>{const Icon=categorySymbols[i%categorySymbols.length];return <button key={c.id} onClick={()=>onShop(c.name)} className="category-tile group">
      <span className="category-visual"><Icon size={27} strokeWidth={1.6}/></span>
      <span className="mt-5 block text-lg font-semibold text-[#234436]">{c.name}</span>
      <span className="mt-2 flex items-center gap-1 text-xs font-semibold text-[#a57949]">Explore gifts <ArrowRight size={14} className="transition-transform group-hover:translate-x-1"/></span>
     </button>})}
    </div>
   </div>
  </section>

  <section className="mx-auto max-w-7xl px-5 py-20">
   <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
    <div><p className="section-kicker">✦ ON EVERYONE'S WISHLIST</p><h2 className="section-title mt-3">Currently <em>crushing.</em></h2></div>
    <button className="view-all" onClick={onShop}>Browse all gifts <ArrowRight size={17}/></button>
   </div>
   <ProductGrid items={[...products].sort((a,b)=>b.sales-a.sales).slice(0,4)}/>
  </section>
  <section className="closing-cta mx-5 mb-20 rounded-[32px] px-5 py-16 text-center md:mx-auto md:max-w-7xl">
   <span className="text-3xl">✳</span><h2 className="mt-5 text-4xl md:text-5xl">A little magic goes <em>a long way.</em></h2>
   <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/70">Ready to delight someone? Make gifting feel easy, personal and joyful.</p>
   <button onClick={onGiftLab} className="btn-hero-primary mx-auto mt-8">Try the Gift Lab <ArrowRight size={17}/></button>
  </section>
 </div>
}
