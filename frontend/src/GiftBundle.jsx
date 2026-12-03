import React, { useState } from 'react';
import { ArrowRight, Gift, ShoppingBag, Sparkles } from 'lucide-react';

const sample = 'Christmas gifts for my parents under ₹3,200. Dad loves tech, Mom likes candles. No skincare.';
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export default function GiftBundle({ result, busy, error, user, onBuild, onAdd, onSignIn, onView }) {
  const [prompt, setPrompt] = useState('');
  const [followUp, setFollowUp] = useState('');
  const hasItems = Boolean(result?.items.length);

  return (
    <section className="mx-auto max-w-5xl px-5 py-12 md:py-16" aria-labelledby="bundle-title">
      <div className="mb-8 rounded-3xl bg-pine px-6 py-9 text-white md:px-10">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-gold"><Sparkles size={16} /> MerryMart AI Gift Studio</p>
        <h1 id="bundle-title" className="text-4xl md:text-5xl">Build a gift bundle</h1>
        <p className="mt-3 max-w-xl text-white/80">Tell us who you’re shopping for, what they like, and your total budget. We’ll find gifts from the store and keep the total under your limit.</p>
      </div>

      <form className="card space-y-3 p-6" aria-busy={busy} onSubmit={e => { e.preventDefault(); if (prompt.trim()) onBuild(prompt.trim()); }}>
        <label className="block font-semibold" htmlFor="gift-brief">Who are you shopping for?</label>
        <textarea id="gift-brief" className="field" rows="3" required maxLength={500} placeholder={sample} value={prompt} onChange={e => setPrompt(e.target.value)} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-dark" disabled={busy || !prompt.trim()}><Gift size={16} /> {busy ? 'Finding gifts…' : 'Build my bundle'}</button>
          <button type="button" className="chip" disabled={busy} onClick={() => { setPrompt(sample); onBuild(sample); }}>Try the sample prompt</button>
        </div>
      </form>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-berry">{error}</p>}
      {result && (
        <div className="mt-6" aria-live="polite">
          <p className="mb-3 text-sm text-gray-600">{result.message}</p>
          {hasItems && <>
            <div className="grid gap-4 sm:grid-cols-2">
              {result.items.map(({ slot, recipient, reason, product }) =>
                <article key={slot} className="card p-4">
                  <p className="text-sm font-semibold text-berry">For {recipient}</p>
                  <div className="mt-3 flex gap-4">
                    {product.image && <img className="h-20 w-20 rounded-xl bg-gray-100 object-cover" src={product.image} alt="" loading="lazy" />}
                    <div>
                      <button type="button" className="text-left font-semibold hover:underline" onClick={() => onView(product)}>{product.name}</button>
                      <p className="text-sm">{reason}</p>
                      <p className="mt-2 font-semibold text-pine">{money.format(product.price)}</p>
                    </div>
                  </div>
                  <button type="button" className="chip mt-3" disabled={busy} onClick={() => onBuild(`Swap ${recipient}’s gift for something cheaper.`, true)} aria-label={`Find a cheaper gift for ${recipient}`}>Find cheaper</button>
                </article>
              )}
            </div>
            <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <p className="text-lg font-semibold">Bundle total: {money.format(result.total)}</p>
                <p className="text-sm text-gray-600">{money.format(result.remaining)} left from {money.format(result.plan.budget)}</p>
              </div>
              <button type="button" className="btn-dark" disabled={busy} onClick={user ? onAdd : onSignIn}><ShoppingBag size={16} /> {user ? 'Add bundle to bag' : 'Sign in to add bundle'}</button>
            </div>
            <form className="mt-5" onSubmit={e => { e.preventDefault(); if (followUp.trim()) onBuild(followUp.trim(), true); }}>
              <label htmlFor="gift-followup" className="mb-2 block font-semibold">Adjust a gift</label>
              <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                <input id="gift-followup" className="field" maxLength={500} value={followUp} onChange={e => setFollowUp(e.target.value)} placeholder="Swap Mom’s gift for something cheaper" required />
                <button type="submit" className="btn-dark shrink-0" disabled={busy || !followUp.trim()}>Apply <ArrowRight size={16} /></button>
              </div>
            </form>
          </>}
          <p className="mt-3 text-xs text-gray-500">{result.mode === 'llm' ? 'AI interpreted your request; prices and availability come from the catalogue.' : 'Catalogue demo mode. Gift matching works without an API key.'}</p>
        </div>
      )}
    </section>
  );
}
