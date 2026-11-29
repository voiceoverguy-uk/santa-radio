export async function prepareTreePhoto(file) {
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw new Error('Choose a JPEG, PNG or WebP photo under 20 MB.');
 const bitmap=await createImageBitmap(file);
 try {
  if(bitmap.width*bitmap.height>80000000)throw new Error('That photo is too large. Please choose a smaller version.');
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  const data=canvas.toDataURL('image/webp',0.8);
  if(!data.startsWith('data:image/webp;')||data.length>2800000)throw new Error('Please choose a smaller photo or use a browser that supports WebP.');
  return data;
 }finally{bitmap.close();}
}
export async function treeRequest(body,token) {
 const response=await fetch('/api/tree-contest'+(token?'?staff=1':''),{method:body?(token?'PATCH':'POST'):'GET',cache:'no-store',
  headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer studio-owner.${token}`}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});
 const data=await response.json();if(!response.ok)throw new Error(data.error||'Please try again later.');return data;
}
