export function imageUse(scene,id,collection='images',status){
 if(!scene)return '';
 if(collection==='countdown-backgrounds')return scene.layers?.countdown&&scene.countdown?.background?.assetId===id?'the Christmas countdown background':'';
 if(scene.layers?.graphics&&scene.playout?.graphics?.entries?.some(e=>e.artwork?.assetId===id&&e.scheduled))return 'a scheduled Custom Graphic';
 if(scene.layers?.graphics&&scene.playout?.graphics?.artwork?.assetId===id)return 'Custom Graphics';
 if(scene.layers?.sleigh&&scene.playout?.sleigh?.artwork?.assetId===id)return 'the sleigh flyover';
 if(scene.layers?.subscribe&&scene.playout?.subscribe?.artwork?.assetId===id)return 'the subscribe banner';
 if(scene.picture?.visible&&scene.picture.assetId===id)return 'the full-screen image';
 const ads=scene.playout?.adverts,ad=ads?.custom?.find(a=>a.assetId===id);
 if(!scene.layers?.adverts||!ad)return '';
 if(status?.active&&status.itemId===ad.id)return 'the advert currently on screen';
 if(status?.queued&&status.itemId===ad.id)return 'a queued advert';
 if(ads.intervalSeconds>0&&ads.enabledIds?.includes(ad.id))return 'the advert rotation';
 if(ads.selectedId===ad.id&&(!status||ads.intervalSeconds>0))return 'the selected advert';
 return '';
}
export function removeImageReferences(scene,id,collection='images'){
 if(!scene)return scene;
 const next=structuredClone(scene);
 if(collection==='countdown-backgrounds'){if(next.countdown?.background?.assetId===id)next.countdown.background=null;return next;}
 if(next.playout?.graphics?.entries)next.playout.graphics.entries=next.playout.graphics.entries.filter(e=>e.artwork?.assetId!==id);
 if(next.playout?.graphics?.artwork?.assetId===id){next.playout.graphics.artwork=null;next.playout.graphics.trigger='';next.playout.graphics.startMode='scheduled';if(next.layers&&!next.playout.graphics.entries?.length)next.layers.graphics=false;}
 if(next.playout?.sleigh?.artwork?.assetId===id)next.playout.sleigh.artwork=null;
 if(next.playout?.subscribe?.artwork?.assetId===id)next.playout.subscribe.artwork=null;
 if(next.picture?.assetId===id)next.picture=null;
 const ads=next.playout?.adverts,removed=ads?.custom?.filter(a=>a.assetId===id)||[];
 if(removed.length){const ids=new Set(removed.map(a=>a.id));ads.custom=ads.custom.filter(a=>!ids.has(a.id));ads.enabledIds=ads.enabledIds.filter(id=>!ids.has(id));if(ids.has(ads.selectedId)){ads.selectedId='builtin-0';if(next.layers)next.layers.adverts=false;}}
 return next;
}
export function removeImageFromState(state,id,collection){if(!state)return state;return {...state,scene:removeImageReferences(state.scene,id,collection),queue:(state.queue||[]).map(c=>({...c,scene:removeImageReferences(c.scene,id,collection)}))};}
