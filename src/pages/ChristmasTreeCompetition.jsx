import { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import TreeCarousel from '../components/TreeCarousel.jsx';
import { prepareTreePhoto, treeRequest } from '../lib/treePhoto.js';
import { TREE_PERMISSION } from '../lib/treeContest.js';
import './ChristmasTreeCompetition.css';
const EXAMPLE_TREES=[
 {id:'example-davis',artist:'Davis Family',title:'A Very Merry Sparkle',artwork:'/images/tree-mendous/lounge-tree-red-gold.webp',example:true},
 {id:'example-freckle',artist:'Freckle Family',title:'All That Glitters',artwork:'/images/tree-mendous/lounge-tree-silver-gold.webp',example:true},
 {id:'example-wilks',artist:'Wilks Family',title:'A for Effort!',artwork:'/images/tree-mendous/lounge-tree-scruffy.webp',example:true},
];
const date=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
export default function ChristmasTreeCompetition() {
 const [data,setData]=useState(null),[error,setError]=useState(''),[selected,setSelected]=useState(null);
 const entryPanel=useRef(null),successPanel=useRef(null);
 const [entryComplete,setEntryComplete]=useState(false);
 useEffect(()=>{if(entryComplete)successPanel.current?.focus();},[entryComplete]);
 const [entryId,setEntryId]=useState(null),[entryCode,setEntryCode]=useState('');
 const [photo,setPhoto]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [email,setEmail]=useState(''),[verification,setVerification]=useState(null),[code,setCode]=useState(''),[voteNotice,setVoteNotice]=useState('');
 const [voting,setVoting]=useState(false),[optIn,setOptIn]=useState(false);const ballot=useRef(null),photoVersion=useRef(0);
 useEffect(()=>{let active=true;treeRequest().then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 async function choosePhoto(file){const version=++photoVersion.current;setPhoto('');setBusy(true);setNotice('Optimising your photo…');try{const next=await prepareTreePhoto(file);if(version===photoVersion.current){setPhoto(next);setNotice('Photo ready — resized and optimised as WebP.');}}catch(e){if(version===photoVersion.current)setNotice(e.message);}finally{if(version===photoVersion.current)setBusy(false);}}
 async function submit(event){event.preventDefault();const form=event.currentTarget,fields=new FormData(form);setBusy(true);setNotice('Sending your tree to our elves…');try{const result=await treeRequest({action:'submit',name:fields.get('name'),location:fields.get('location'),title:fields.get('title'),email:fields.get('email'),permission:fields.get('permission')==='on',website:fields.get('website'),photo});setNotice(result.message);setEntryId(result.id);setPhoto('');form.reset();}catch(e){setNotice(e.message);}finally{setBusy(false);}}
 async function verifyEntry(event){event.preventDefault();setBusy(true);try{const result=await treeRequest({action:'verify-entry',id:entryId,code:entryCode});setNotice('');setEntryComplete(true);setEntryId(null);setEntryCode('');}catch(e){setNotice(e.message);}finally{setBusy(false);}}
 function choose(entry){setSelected(entry);setVerification(null);setCode('');setVoteNotice('');requestAnimationFrame(()=>ballot.current?.focus());}
 async function vote(event){event.preventDefault();setVoting(true);setVoteNotice('');try{const result=await treeRequest(verification?{action:'confirm-code',verificationId:verification,code,email,marketingOptIn:optIn}:{action:'request-code',entryId:selected.id,email});if(result.verificationId){setVerification(result.verificationId);setVoteNotice('Check your inbox for your six-digit code.');}else{setVoteNotice(result.state==='success'?'Tree cheers! Your vote has been counted.':'You have already voted in this competition.');if(result.subscribed===false)setVoteNotice(current=>current+' Your newsletter signup could not be completed; your vote is unaffected.');setVerification(null);setSelected(null);}}catch(e){setVoteNotice(e.message);}finally{setVoting(false);}}
 const winner=data?.entries.find(e=>e.id===data.settings.winnerId);
 return <main className="tree-page"><Helmet><title>Christmas Tree Competition | Tree-mendous Effort! | Santa Radio</title><meta name="description" content="Enter Santa Radio’s Christmas tree competition. Share your tree photo, browse the gallery and vote for your favourite. The winner stars on our homepage and gets a Christmas Eve mention."/><link rel="canonical" href="https://www.santaradio.co.uk/christmas-tree-competition"/></Helmet>
 <header className="tree-hero"><p className="tree-eyebrow">SANTA RADIO’S CHRISTMAS TREE COMPETITION</p><h1 className="tree-logo-heading"><img className="tree-logo" src="/images/tree-mendous/tree-mendous-effort-logo.webp" alt="Tree-mendous Effort!" width="1536" height="1024" fetchPriority="high"/></h1><p className="tree-lead">Vote for your favourite Christmas tree</p><p>Big or small. Perfectly coordinated or lovingly chaotic.<br/>Show us the tree that makes your Christmas.</p><div className="tree-actions"><a href="#enter-tree" onClick={()=>{if(entryPanel.current)entryPanel.current.open=true;}}>Enter your tree</a><a href="#tree-gallery">Explore the trees</a></div><p className="tree-prize">Your tree on our homepage. Your name on Santa Radio this Christmas Eve.</p></header>
 {error&&<p role="alert">{error}</p>}{!data&&!error&&<p role="status">Gathering the greenery…</p>}
 {winner&&<section className="tree-winner"><h2>Our Tree-mendous winner!</h2><img src={winner.artwork} alt={winner.title}/><h3>{winner.title} · {winner.artist}{winner.location&&` · ${winner.location}`}</h3><p>Tree cheers for our Christmas Eve winner!</p></section>}
 <div id="tree-gallery"><TreeCarousel entries={[...(data?.entries||[]),...EXAMPLE_TREES]} onChoose={data?.status==='open'?choose:null}/></div>
 {data&&<p className="tree-dates">Voting {data.status==='open'?'is open':'is currently closed'}. Closes {date(data.settings.closesAt)} (UK time). One confirmed vote per email address.</p>}
 <section ref={ballot} tabIndex={-1} className="tree-ballot" aria-label="Vote for your favourite tree">
 {selected&&<form onSubmit={vote}><h2>A vote for {selected.title}</h2><p>Shared by {selected.artist}. We’ll email a code to confirm your vote.</p><fieldset disabled={voting}>
 <label>Your email<input type="email" required autoComplete="email" maxLength={254} value={email} disabled={!!verification} onChange={e=>setEmail(e.target.value)}/></label>
 {verification&&<label>Six-digit email code<input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/></label>}
 {data.newsletterEnabled&&<label className="tree-check"><input type="checkbox" checked={optIn} onChange={e=>setOptIn(e.target.checked)}/> Email me Santa Radio news. Optional; unsubscribe at any time.</label>}
 <button>{voting?'One moment…':verification?'Confirm my vote':'Email my voting code'}</button>{verification&&<button type="button" onClick={()=>{setVerification(null);setCode('');}}>Request a new code</button>}</fieldset><p>Your email stays private. Voting does not subscribe you to marketing.</p></form>}
 <p role="status">{voteNotice}</p></section>
 <details id="enter-tree" className="tree-entry" ref={entryPanel}><summary><span><strong>Enter your tree</strong><span>Branch out — share your festive masterpiece.</span></span><span className="tree-entry-toggle" aria-hidden="true">＋</span></summary><div className="tree-entry-body">{!entryComplete&&<p className="tree-entry-intro"><strong>Trees only, please — no people.</strong> Check reflections too. Verify your email, then our elves approve your photo.</p>}

 {entryComplete?<div className="tree-entry-success" role="status" tabIndex={-1} ref={successPanel}><span aria-hidden="true" className="tree-success-tick">✓</span><h3>Tree cheers! Your entry is confirmed.</h3><p><strong>Your tree is in the approval queue.</strong> Our elves will review your photo before it appears in the gallery.</p><p>You’re all done — thanks for sharing your Christmas sparkle!</p></div>:!entryId&&data?.settings.submissionsOpen&&Date.now()<Date.parse(data.settings.submissionCutoff)?<form onSubmit={submit}><fieldset disabled={busy}><div className="tree-form-fields">
 <label>First name or family name<input name="name" required maxLength={80} placeholder="e.g. Sarah or The Harris family"/></label>
 <label>Town/city and country (optional)<input name="location" maxLength={100} placeholder="e.g. Nottingham, UK"/><small>No street address or postcode.</small></label>
 <label>Give your tree a title<input name="title" required maxLength={100} placeholder="e.g. A Very Merry Sparkle"/></label>
 <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email"/><small>Private — for verification and winner contact.</small></label></div>
 <label>Your tree photo<input type="file" accept="image/jpeg,image/png,image/webp" required onChange={e=>choosePhoto(e.target.files[0])}/><small>JPEG, PNG or WebP, up to 20 MB. We resize and optimise it automatically.</small></label>
 {photo&&<img className="tree-preview" src={photo} alt="Your tree photo preview"/>}
 <label className="tree-check"><input name="permission" type="checkbox" required/>{TREE_PERMISSION}</label>
 <label className="tree-honey" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
 <button disabled={!photo}>{busy?'Preparing your tree…':'Send my tree for approval'}</button><p className="tree-form-footnote"><Link to="/privacy-policy">Privacy policy</Link>{data&&<> · Entries close {date(data.settings.submissionCutoff)} (UK time).</>}</p></fieldset></form>:entryId?null:<p>Tree entries are currently closed. You can still enjoy the approved photos above.</p>}
 {entryId&&<form onSubmit={verifyEntry}><h3>Check your email to finish entering</h3><label>Six-digit verification code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={entryCode} onChange={e=>setEntryCode(e.target.value)}/></label><div className="tree-verify-actions"><button disabled={busy}>Verify email and submit tree</button><button type="button" disabled={busy} onClick={()=>{setEntryId(null);setEntryCode('');}}>Start again</button></div><p className="tree-verification-help">Codes expire after 15 minutes. Your photo stays private until verified and approved.</p></form>}<p role="status" className="tree-entry-notice">{notice}</p></div></details>
 <aside className="tree-treat"><h2>Tree-t yourself to a Santa message</h2><p>Keep the festive magic growing with a message from Santa.</p><Link to="/free-santa-message">Make your Santa message →</Link></aside>
 </main>;
}
