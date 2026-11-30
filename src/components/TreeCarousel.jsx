import { useEffect, useRef, useState } from 'react';
import TreePhotoViewer from './TreePhotoViewer.jsx';
export default function TreeCarousel({entries,onChoose}) {
 const track=useRef(null);
 const [enlarged,setEnlarged]=useState(null);
 const firstEntryId=entries[0]?.id;
 useEffect(()=>{track.current?.scrollTo({left:0,behavior:'instant'});},[firstEntryId]);
 function move(direction){track.current?.scrollBy({left:direction*track.current.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 return <section aria-label="Christmas tree photo carousel" className="tree-gallery">
 <div className="tree-gallery-heading"><div><h2>Browse the boughs</h2></div>
 </div>
 <div className="tree-carousel-shell"><button type="button" className="tree-carousel-nav" aria-label="Previous trees" onClick={()=>move(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><div className="tree-carousel" ref={track} tabIndex={0} aria-label="Tree photos, scroll horizontally">{entries.map(e=><article className="tree-card" key={e.id}>
 <button type="button" className="tree-photo-button" aria-label={`Enlarge ${e.artist}’s tree: ${e.title}`} onClick={()=>setEnlarged(e)}><img src={e.artwork} alt={`${e.title}, ${e.example?'an example Christmas tree for':'a Christmas tree shared by'} ${e.artist}`} loading="lazy" width="480" height="600"/><span className="tree-photo-hint" aria-hidden="true">View full photo ↗</span></button>
 <div>{e.example&&<span className="tree-example-label">Example tree · AI-created</span>}<h3>{e.title}</h3><p>{e.artist}{e.location&&` · ${e.location}`}</p>{onChoose&&!e.example&&<button type="button" onClick={()=>onChoose(e)}>Vote for this tree</button>}</div>
 </article>)}</div><button type="button" className="tree-carousel-nav" aria-label="Next trees" onClick={()=>move(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div>
 <TreePhotoViewer entries={entries} onNavigate={setEnlarged} entry={enlarged} onClose={()=>setEnlarged(null)}/></section>;
}
