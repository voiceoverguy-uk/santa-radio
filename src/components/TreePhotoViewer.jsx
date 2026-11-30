import { useEffect, useRef } from 'react';
export default function TreePhotoViewer({entry,onClose,entries=[],onNavigate}) {
 const viewer=useRef(null),isOpen=!!entry;
 const index=entries.findIndex(e=>e.id===entry?.id),canNavigate=entries.length>1&&index>=0&&!!onNavigate;
 function move(direction){if(canNavigate)onNavigate(entries[(index+direction+entries.length)%entries.length]);}
 useEffect(()=>{
  if(!isOpen)return;
  const dialog=viewer.current,previousOverflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow='hidden';
  return()=>{dialog.close();document.body.style.overflow=previousOverflow;};
 },[isOpen]);
 return ( <dialog ref={viewer} className="tree-photo-dialog" onKeyDown={event=>{if(canNavigate&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}}} aria-label={entry?`${entry.title} — ${entry.artist}`:'Enlarged tree photo'} onCancel={()=>onClose()} onClose={()=>onClose()} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
 {entry&&<div className="tree-photo-viewer"><button type="button" className="tree-photo-close" autoFocus onClick={()=>onClose()} aria-label="Close enlarged photo">Close ×</button><div className="tree-photo-stage">{canNavigate&&<button type="button" className="tree-viewer-nav tree-viewer-prev" aria-label="Previous photo" onClick={()=>move(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>}{entry.artwork?<img src={entry.artwork} alt={`${entry.title}, ${entry.artist}’s Christmas tree`}/>:<p role="status">Loading private photo…</p>}{canNavigate&&<button type="button" className="tree-viewer-nav tree-viewer-next" aria-label="Next photo" onClick={()=>move(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>}</div><p><strong>{entry.title}</strong> · {entry.artist}{entry.example&&<span> · AI-created example</span>}</p></div>}
 </dialog>);
}
