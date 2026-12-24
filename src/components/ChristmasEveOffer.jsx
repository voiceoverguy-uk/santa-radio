import { eveHeaders } from '../lib/eveCheckout.js';
import { useEffect, useState } from 'react';

import { discountPrice, ukTime } from '../lib/studioDiscounts.js';

export default function ChristmasEveOffer() {
  const [offer, setOffer] = useState(null);
  const code = offer?.code;
  const [copyState, setCopyState] = useState('idle');
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState('copied');
    } catch {
      setCopyState('manual');
    }
  }
  useEffect(() => {
    if (copyState !== 'copied') return;
    const reset = setTimeout(() => setCopyState('idle'), 3000);
    return () => clearTimeout(reset);
  }, [copyState]);

  useEffect(() => {
    let timer, expiry, version = 0;
    async function refresh() {
      const request = ++version;
      clearTimeout(timer);
      const result = await fetch('/api/studio-eve', {cache:'no-store'})
        .then(r => r.ok ? r.json() : null).catch(() => null);
      if (version !== request) return;
      const now = Date.now();
      if (result?.active && result.code && result.end > now) {
        clearTimeout(expiry);
        setOffer(result);
        expiry = setTimeout(() => { setOffer(null); refresh(); }, Math.min(result.end-now,2147483647));
      } else {
        if (result) setOffer(null);
        const delay = !result || result.next && result.next <= now ? 15000 : 60000;
        timer = setTimeout(refresh, Math.min(delay, result?.next > now ? result.next-now : delay));
      }
    }
    refresh();
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      version++;
      clearTimeout(expiry);
      clearTimeout(timer);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  if (!offer) return null;
  const auto = code === 'NICELIST10' && eveHeaders()['X-Santa-Offer'];
  return <aside style={{gridColumn:'1 / -1', background:'linear-gradient(110deg,#76112a,#ae1931,#76112a)', color:'#fffaf0', border:'2px solid #eec679', borderRadius:14, padding:'12px 14px', margin:'8px 0 14px', textAlign:'center', font:'600 15px/1.5 system-ui'}}>
    <div style={{color:'#ffe3a0',fontSize:18}}>❄ {offer.title} · {offer.percent}% off ❄</div>
    {!auto && <button type="button" onClick={copyCode} aria-label={`Copy ${code} to clipboard`}
      style={{display:'inline-flex',alignItems:'center',justifyContent:'center',flexWrap:'wrap',gap:10,
        minHeight:44,maxWidth:'100%',margin:'6px auto',padding:'6px 14px',border:0,borderRadius:9,
        background:'#fff4d6',color:'#781329',cursor:'pointer',font:'700 16px system-ui'}}>
      <span style={{letterSpacing:1}}>{code}</span>
      <span role="status" style={{fontSize:13}}>{copyState === 'copied' ? '✓ Copied!' : 'Tap to copy'}</span>
    </button>}
    {copyState === 'manual' && <div role="status">Select and copy the code manually
      <input readOnly aria-label="Discount code" value={code} onFocus={event => event.target.select()}
        style={{display:'block',margin:'4px auto',width:'12ch',textAlign:'center',fontSize:16,userSelect:'text'}} />
    </div>}
    <div>{auto ? 'NICELIST10 will be applied automatically at checkout. Pay ' : 'Use at checkout to pay '}{discountPrice(offer.percent)} instead of £5.</div>
    <div style={{fontSize:13}}>Ends {ukTime(offer.end)} UK time.</div>
  </aside>;
}
