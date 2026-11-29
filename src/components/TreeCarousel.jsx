import { useRef } from 'react';
export default function TreeCarousel({entries,onChoose}) {
 const track=useRef(null);
 function move(direction){track.current?.scrollBy({left:direction*track.current.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 return <section aria-label="Christmas tree photo carousel" className="tree-gallery">
 <div className="tree-gallery-heading"><div><h2>Have a little browse among the boughs</h2><p>No vote needed. Swipe, scroll or use the arrows to enjoy everyone’s trees.</p></div>
 <div><button type="button" aria-label="Previous trees" onClick={()=>move(-1)}>←</button><button type="button" aria-label="Next trees" onClick={()=>move(1)}>→</button></div></div>
 <div className="tree-carousel" ref={track} tabIndex={0} aria-label="Tree photos, scroll horizontally">{entries.map(e=><article className="tree-card" key={e.id}>
 <img src={e.artwork} alt={`${e.title}, a Christmas tree shared by ${e.artist}`} loading="lazy" width="480" height="600"/>
 <div><h3>{e.title}</h3><p>{e.artist}{e.location&&` · ${e.location}`}</p>{onChoose&&<button type="button" onClick={()=>onChoose(e)}>Vote for this tree</button>}</div>
 </article>)}</div></section>;
}
