import { useEffect, useRef, useState } from 'react';
export default function TreeCarousel({entries,onChoose}) {
 const track=useRef(null),viewer=useRef(null);
 const [enlarged,setEnlarged]=useState(null);
 useEffect(()=>{
  if(!enlarged)return;
  const dialog=viewer.current,previousOverflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow='hidden';
  return()=>{dialog.close();document.body.style.overflow=previousOverflow;};
 },[enlarged]);
 function move(direction){track.current?.scrollBy({left:direction*track.current.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 return <section aria-label="Christmas tree photo carousel" className="tree-gallery">
 <div className="tree-gallery-heading"><div><h2>Browse the boughs</h2></div>
 </div>
 <div className="tree-carousel-shell"><button type="button" className="tree-carousel-nav" aria-label="Previous trees" onClick={()=>move(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><div className="tree-carousel" ref={track} tabIndex={0} aria-label="Tree photos, scroll horizontally">{entries.map(e=><article className="tree-card" key={e.id}>
 <button type="button" className="tree-photo-button" aria-label={`Enlarge ${e.artist}’s tree: ${e.title}`} onClick={()=>setEnlarged(e)}><img src={e.artwork} alt={`${e.title}, ${e.example?'an example Christmas tree for':'a Christmas tree shared by'} ${e.artist}`} loading="lazy" width="480" height="600"/><span className="tree-photo-hint" aria-hidden="true">View full photo ↗</span></button>
 <div>{e.example&&<span className="tree-example-label">Example tree · AI-created</span>}<h3>{e.title}</h3><p>{e.artist}{e.location&&` · ${e.location}`}</p>{onChoose&&!e.example&&<button type="button" onClick={()=>onChoose(e)}>Vote for this tree</button>}</div>
 </article>)}</div><button type="button" className="tree-carousel-nav" aria-label="Next trees" onClick={()=>move(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div>
 <dialog ref={viewer} className="tree-photo-dialog" aria-label={enlarged?`${enlarged.title} — ${enlarged.artist}`:'Enlarged tree photo'} onCancel={()=>setEnlarged(null)} onClose={()=>setEnlarged(null)} onClick={event=>{if(event.target===event.currentTarget)setEnlarged(null);}}>
 {enlarged&&<div className="tree-photo-viewer"><button type="button" className="tree-photo-close" autoFocus onClick={()=>setEnlarged(null)} aria-label="Close enlarged photo">Close ×</button><img src={enlarged.artwork} alt={`${enlarged.title}, ${enlarged.artist}’s Christmas tree`}/><p><strong>{enlarged.title}</strong> · {enlarged.artist}{enlarged.example&&<span> · AI-created example</span>}</p></div>}
 </dialog></section>;
}
