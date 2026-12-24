import { useEffect, useState } from 'react';
import { discountPrice, ukTime } from '../lib/studioDiscounts.js';
import './StudioDiscounts.css';

const empty = {title:'',code:'',percent:10,starts:'',ends:''};
export default function StudioDiscounts({ownerToken}) {
  const [offers,setOffers] = useState(null);
  const [form,setForm] = useState(empty);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  async function request(body) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/message-statistics?view=studio-discounts',{
        method:body?'PATCH':'GET',cache:'no-store',
        headers:{Authorization:'Bearer studio-owner.'+ownerToken,'Content-Type':'application/json'},
        body:JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Unable to load discounts.');
      setOffers(data.offers);
      if (body?.action === 'schedule') {
        setForm(empty);
        setNotice(body.code+' scheduled for both messages.');
      } else if (body) setNotice('Offer cancelled.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { request(); },[ownerToken]);
  function field(name) {
    return {required:true,value:form[name],onChange:e=>setForm({...form,[name]:name==='code'?e.target.value.toUpperCase():e.target.value})};
  }
  return <section className="studio-discounts">
    <header><p>MESSAGE MAKER · UK TIME</p><h2>Studio Discounts</h2></header>
    <p>One offer at a time for Kids’ and Dad’s messages. New and returning customers enter the code at checkout.</p>
    <div className="discount-head"><h3>Offer schedule</h3><button disabled={busy} onClick={()=>request()}>Refresh</button></div>
    {!offers && busy && <p>Loading offers…</p>}
    {offers?.length === 0 && <p>No offers scheduled.</p>}
    {offers?.map(o=><article key={o.id} className="discount-card">
      <div><span className="discount-status" data-state={o.status}>{o.status}</span> <strong>{o.title}</strong>
        <div><b>{o.code}</b> · {o.percent}% off · {discountPrice(o.percent)} each</div>
        <small>{ukTime(o.starts)} → {ukTime(o.ends)}</small>
        {o.status==='Retrying' && <p role="alert">Stripe activation failed. The banner stays hidden while we retry each minute.</p>}
      </div>
      {o.status==='Scheduled' && <button disabled={busy} onClick={()=>{
        if (window.confirm('Cancel '+o.code+' for both messages?')) request({action:'cancel',id:o.id});
      }}>Cancel offer</button>}
    </article>)}
    <form onSubmit={e=>{e.preventDefault();request({...form,percent:Number(form.percent),action:'schedule'});}}>
      <h3>Schedule a discount</h3>
      <div className="discount-fields">
        <label>Banner title<input {...field('title')} maxLength={40} placeholder="Christmas Eve" /></label>
        <label>Discount code<input {...field('code')} pattern="[A-Z0-9]{3,30}" maxLength={30} placeholder="NICELIST10" /></label>
        <label>Starts · UK time<input type="datetime-local" {...field('starts')} /></label>
        <label>Ends · UK time<input type="datetime-local" {...field('ends')} /></label>
        <label>Percentage off<input type="number" min="1" max="90" {...field('percent')} /></label>
        <div className="discount-preview">£5 → {form.percent>=1 && form.percent<=90 ? discountPrice(form.percent) : '—'}</div>
      </div>
      <p>Stripe activates the code at the start. The tap-to-copy banner appears automatically. To include a full day, end at 00:00 the following day.</p>
      <button disabled={busy || !offers}>Schedule for both messages</button>
    </form>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
