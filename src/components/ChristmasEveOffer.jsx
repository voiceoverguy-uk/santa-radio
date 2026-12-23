import { useEffect, useState } from 'react';

const code = 'NICELIST10';
const start = Date.parse('2026-12-24T00:00:00Z');
const end = Date.parse('2026-12-25T00:00:00Z');

export default function ChristmasEveOffer() {
  const [active, setActive] = useState(false);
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
    let timer, disposed = false;
    async function refresh() {
      clearTimeout(timer);
      const now = Date.now();
      if (now >= end) return setActive(false);
      if (now < start) {
        if (start - now < 2147483647) timer = setTimeout(refresh, start - now);
        return;
      }
      const result = await fetch('/api/studio-eve').then(r => r.json()).catch(() => null);
      if (disposed) return;
      clearTimeout(timer);
      const remaining = end - Date.now();
      const enabled = result?.active === true && remaining > 0;
      setActive(enabled);
      if (remaining > 0) timer = setTimeout(refresh, enabled ? remaining : Math.min(15000, remaining));
    }
    refresh();
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      disposed = true;
      clearTimeout(timer);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  if (!active) return null;
  return <aside style={{gridColumn:'1 / -1', background:'linear-gradient(110deg,#76112a,#ae1931,#76112a)', color:'#fffaf0', border:'2px solid #eec679', borderRadius:14, padding:'12px 14px', margin:'8px 0 14px', textAlign:'center', font:'600 15px/1.5 system-ui'}}>
    <div style={{color:'#ffe3a0',fontSize:18}}>❄ Christmas Eve · 10% off ❄</div>
    <button type="button" onClick={copyCode} aria-label={`Copy ${code} to clipboard`}
      style={{display:'inline-flex',alignItems:'center',justifyContent:'center',flexWrap:'wrap',gap:10,
        minHeight:44,maxWidth:'100%',margin:'6px auto',padding:'6px 14px',border:0,borderRadius:9,
        background:'#fff4d6',color:'#781329',cursor:'pointer',font:'700 16px system-ui'}}>
      <span style={{letterSpacing:1}}>{code}</span>
      <span role="status" style={{fontSize:13}}>{copyState === 'copied' ? '✓ Copied!' : 'Tap to copy'}</span>
    </button>
    {copyState === 'manual' && <div role="status">Select and copy the code manually
      <input readOnly aria-label="Discount code" value={code} onFocus={event => event.target.select()}
        style={{display:'block',margin:'4px auto',width:'12ch',textAlign:'center',fontSize:16,userSelect:'text'}} />
    </div>}
    <div>Use at checkout to pay £4.50 instead of £5.</div>
    <div style={{fontSize:13}}>Ends at midnight UK time on 24 December.</div>
  </aside>;
}
