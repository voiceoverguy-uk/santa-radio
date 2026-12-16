import {advancePresetCalendar} from '../src/lib/playoutCalendarRuntime.js';
import {normalizePlayoutSettings} from '../public/overlay-playout-settings.js';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {databasePool} from './name-request-store.js';
import {defaultScene,effectivePlayout,changePlayout} from '../src/lib/overlayPlayout.js';
import {imageUse,removeImageFromState} from '../public/overlay-media-references.js';
import {advanceRuntime} from './overlay-runtime.js';
export async function playoutReport({db=databasePool(),owner=false,body,now=Date.now()}={}){
 const client=await db.connect();try{await client.query('BEGIN');const {rows}=await client.query('SELECT revision,state FROM santa_overlay_playout WHERE id=1 FOR UPDATE');
 const row=rows[0]||{revision:0,state:{scene:defaultScene(),queue:[],startedAt:null}};
 if(body){if(body.revision!==row.revision){const e=Error('Another controller changed the output. Refresh and try again.');e.status=409;throw e;}
 const state=changePlayout(row.state,body,now);state.managed=true;
 const pictures=[state.scene,...state.queue.map(c=>c.scene),...(state.presets||[]).flatMap(p=>[p.scene,...p.queue.map(c=>c.scene)])].flatMap(s=>[s.picture,s.countdown?.background,s.playout?.graphics?.artwork,...(s.playout?.graphics?.entries||[]).map(e=>e.artwork),s.playout?.subscribe?.artwork,s.playout?.sleigh?.artwork,...(s.playout?.adverts?.custom||[])]).filter(p=>p?.assetId);
 for(const p of pictures){if(!(await client.query('SELECT id FROM santa_overlay_images WHERE id=$1',[p.assetId])).rowCount)throw Error('Upload this image to the live library before taking it to air.');}
 row.state=state;row.revision++;
 }
 // Adopt the existing Program scene without importing obsolete dashboard timers.
 if(!row.state.managed){
  row.state.scene.playout=normalizePlayoutSettings(row.state.scene.playout);
  // Adopting a default scene must not fire its IN layers as manual pushes.
  for(const config of Object.values(row.state.scene.playout)){config.startMode='scheduled';config.trigger='';}
 }
 row.state.managed=true;
 const calendarState=advancePresetCalendar(row.state,now);
 if(calendarState!==row.state){row.state=calendarState;row.revision++;}
 const runtime=advanceRuntime(row.state,now);
 if(rows.length)await client.query('UPDATE santa_overlay_playout SET state=$1,revision=$2 WHERE id=1',[JSON.stringify(row.state),row.revision]);else if(body)throw Error('Playout database setup is required.');
 await client.query('COMMIT');return {...(owner?row:{}),...effectivePlayout(row.state,now),...runtime,managed:!!row.state.managed,serverTime:new Date(now).toISOString()};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
export const playoutAction=(body,db=databasePool())=>playoutReport({db,owner:true,body});
export async function uploadPlayoutImage(body,db=databasePool()){
 if(typeof body?.image!=='string'||body.image.length>4200000||typeof body.name!=='string'||body.name.length>150)throw Error('Choose an image under 3 MB.');
 const bytes=Buffer.from(body.image,'base64');if(bytes.length>3*1024*1024)throw Error('Choose an image under 3 MB.');
 const meta=await sharp(bytes,{limitInputPixels:40000000}).metadata();if(!['png','jpeg','webp'].includes(meta.format))throw Error('Choose a PNG, JPEG or WebP image.');
 const collection=body.collection==='countdown-backgrounds'?'countdown-backgrounds':'images',id=randomUUID();
 const client=await db.connect();try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(782341)');
 if(collection==='countdown-backgrounds'){const count=await client.query('SELECT count(*) AS total FROM santa_overlay_images WHERE collection=$1',[collection]);if(Number(count.rows[0].total)>=10)throw Error('Delete a background to store more. The gallery holds 10 designs.');}
 await client.query('INSERT INTO santa_overlay_images(id,name,content_type,bytes,collection) VALUES($1,$2,$3,$4,$5)',[id,body.name,`image/${meta.format}`,bytes,collection]);await client.query('COMMIT');return {assetId:id,name:body.name,visible:true,fit:'contain',width:meta.width,height:meta.height};
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
export async function playoutImage(id,db=databasePool()){if(!/^[a-f0-9-]{36}$/.test(id||''))return null;return (await db.query('SELECT content_type,bytes FROM santa_overlay_images WHERE id=$1',[id])).rows[0]||null;}
export async function listPlayoutImages(db=databasePool(),collection='images'){
 const {rows}=await db.query('SELECT id,name,created_at FROM santa_overlay_images WHERE collection=$1 ORDER BY created_at DESC',[collection==='countdown-backgrounds'?collection:'images']);
 return {images:rows.map(row=>({assetId:row.id,name:row.name,createdAt:row.created_at,fit:'contain',visible:true}))};
}
export async function deletePlayoutImage(id,db=databasePool()){
 if(!/^[a-f0-9-]{36}$/.test(id||''))throw Error('Choose an image to delete.');
 const client=await db.connect();try{await client.query('BEGIN');const {rows}=await client.query('SELECT state FROM santa_overlay_playout WHERE id=1 FOR UPDATE');const state=rows[0]?.state;
 const asset=await client.query('SELECT collection FROM santa_overlay_images WHERE id=$1',[id]);const collection=asset.rows[0]?.collection||'images';
 if(state&&(JSON.stringify([state.presets||[],state.calendarRun?.previous]).includes(id)||imageUse(state.scene,id,collection,state.scene?.layers?advanceRuntime(structuredClone(state)).status.adverts:undefined)||(state.queue||[]).some(c=>imageUse(c.scene,id,collection)))){const error=Error('Remove this image from Program, saved cues and presets before deleting it.');error.status=409;throw error;}
 if(state)await client.query('UPDATE santa_overlay_playout SET state=$1,revision=revision+1 WHERE id=1',[JSON.stringify(removeImageFromState(state,id,collection))]);
 await client.query('DELETE FROM santa_overlay_images WHERE id=$1',[id]);await client.query('COMMIT');return {ok:true};
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
