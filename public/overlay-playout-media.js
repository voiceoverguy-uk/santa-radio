import {imageUse,removeImageReferences,removeImageFromState} from './overlay-media-references.js';
let sharedToken=null,sharedReads=false;
export function configureSharedMedia(token=null,readOnly=false){sharedToken=token;sharedReads=!!token||readOnly;}
export function sharedMediaEnabled(){return sharedReads;}
async function sharedRequest(body,collection='images'){
 const response=await fetch('/api/message-statistics?view=overlay-playout-media&collection='+encodeURIComponent(collection),{method:body?'PATCH':'GET',headers:{Authorization:`Bearer studio-owner.${sharedToken}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify({...body,collection})}:{}),cache:'no-store'});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Shared image library unavailable.');return result;
}
let programStatus={};
export function setRehearsalProgramStatus(status){programStatus=status||{};}
// Rehearsal images never leave this browser origin.
function database(){return new Promise((resolve,reject)=>{const request=indexedDB.open('santa-playout-media',2);request.onupgradeneeded=()=>{for(const name of ['images','countdown-backgrounds'])if(!request.result.objectStoreNames.contains(name))request.result.createObjectStore(name);};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Local image storage is unavailable.'));});}
export async function saveRehearsalImage(file,{collection='images'}={}){
 if(sharedToken){if(file.size>3*1024*1024)throw Error('Choose an image under 3 MB for the shared library.');const image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});return sharedRequest({name:file.name,image},collection);}
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP image.');
 if(file.size>15*1024*1024)throw Error('Choose an image under 15 MB.');
 let width,height;const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();width=img.naturalWidth;height=img.naturalHeight;if(!width||width*height>40000000)throw Error('Use an image up to 40 megapixels.');}catch{throw Error('This image could not be read. Choose a PNG, JPEG or WebP under 40 megapixels.');}finally{URL.revokeObjectURL(url);}
 const db=await database(),id=crypto.randomUUID();try{await new Promise((resolve,reject)=>{const tx=db.transaction(collection,'readwrite'),store=tx.objectStore(collection);if(collection==='countdown-backgrounds'){const count=store.count();count.onsuccess=()=>{if(count.result>=10){reject(Error('Delete a background to store more. The gallery holds 10 designs.'));tx.abort();}else store.put(file,id);};}else store.put(file,id);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(Error('Could not save this image.'));});return {assetId:id,name:file.name.slice(0,150),fit:'contain',visible:true,width,height};}finally{db.close();}
}
export async function readRehearsalImage(id,collection='images'){if(sharedReads){const response=await fetch('/api/message-statistics?view=overlay-image&id='+encodeURIComponent(id));if(!response.ok)throw Error('Shared image unavailable.');return response.blob();}const db=await database();try{return await new Promise((resolve,reject)=>{const req=db.transaction(collection).objectStore(collection).get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(Error('Could not load the local image.'));});}finally{db.close();}}
export async function listRehearsalImages(collection='images'){if(sharedToken)return sharedRequest(null,collection);const db=await database();try{return await new Promise((resolve,reject)=>{const request=db.transaction(collection).objectStore(collection).openCursor(),images=[];request.onsuccess=()=>{const cursor=request.result;if(!cursor){resolve({images});return;}images.push({assetId:cursor.key,name:cursor.value.name,visible:true,fit:'contain'});cursor.continue();};request.onerror=()=>reject(Error('Could not load uploaded images.'));});}finally{db.close();}}
export async function deleteRehearsalImage(id,collection='images'){
 if(sharedToken){await sharedRequest({action:'delete',assetId:id},collection);window.dispatchEvent(new CustomEvent('playout-media-deleted',{detail:{id,collection}}));return;}
 function check(){const state=JSON.parse(sessionStorage.getItem('santa-playout-test')||'null');const use=imageUse(state?.scene,id,collection,programStatus.adverts);
 if(use)throw Error(`Not deleted: used by ${use} in local Program. Switch that graphic off or choose another image, then Take live (LOCAL) before retrying.`);
 const cues=state?.queue?.filter(cue=>imageUse(cue.scene,id,collection))||[];
 if(cues.length)throw Error(`Not deleted: used by saved cue${cues.length>1?'s':''} “${cues.map(c=>c.name).join('”, “')}”. Remove those cues first, then retry.`);
 }
 check();const db=await database();try{check();await new Promise((resolve,reject)=>{const tx=db.transaction(collection,'readwrite');tx.objectStore(collection).delete(id);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(Error('Could not delete this image. Please try again.'));});
 const state=JSON.parse(sessionStorage.getItem('santa-playout-test')||'null'),draft=JSON.parse(sessionStorage.getItem('santa-playout-draft')||'null');
 if(state)sessionStorage.setItem('santa-playout-test',JSON.stringify(removeImageFromState(state,id,collection)));
 if(draft)sessionStorage.setItem('santa-playout-draft',JSON.stringify(removeImageReferences(draft,id,collection)));
 window.dispatchEvent(new CustomEvent('playout-media-deleted',{detail:{id,collection}}));
 }finally{db.close();}
}
