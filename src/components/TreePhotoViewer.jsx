import { useEffect, useRef } from 'react';
export default function TreePhotoViewer({entry,onClose}) {
 const viewer=useRef(null);
 useEffect(()=>{
  if(!entry)return;
  const dialog=viewer.current,previousOverflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow='hidden';
  return()=>{dialog.close();document.body.style.overflow=previousOverflow;};
 },[entry]);
 return ( <dialog ref={viewer} className="tree-photo-dialog" aria-label={entry?`${entry.title} — ${entry.artist}`:'Enlarged tree photo'} onCancel={()=>onClose()} onClose={()=>onClose()} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
 {entry&&<div className="tree-photo-viewer"><button type="button" className="tree-photo-close" autoFocus onClick={()=>onClose()} aria-label="Close enlarged photo">Close ×</button><img src={entry.artwork} alt={`${entry.title}, ${entry.artist}’s Christmas tree`}/><p><strong>{entry.title}</strong> · {entry.artist}{entry.example&&<span> · AI-created example</span>}</p></div>}
 </dialog>);
}
