import {databasePool} from './name-request-store.js';
export const DEFAULT_VIDEO_ID='UGCYFxkfBHc';
const fail=message=>Object.assign(new Error(message),{status:400});
export function parseYouTubeURL(value) {
 let url;try {url=new URL(value);}catch {throw fail('Enter a valid YouTube HTTPS URL.');}
 if(url.protocol!=='https:'||url.username||url.password||url.port||!['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(url.hostname))throw fail('Use a YouTube HTTPS URL.');
 const parts=url.pathname.split('/').filter(Boolean);
 const id=url.hostname==='youtu.be'&&parts.length===1?parts[0]:url.pathname==='/watch'?url.searchParams.get('v'):parts.length===2&&['live','embed','shorts'].includes(parts[0])?parts[1]:null;
 if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))throw fail('The YouTube link must identify a video or live stream.');
 return id;
}
export async function streamSettings(scope='broadcast',db=databasePool()) {
 const {rows}=await db.query('SELECT video_id AS "videoId",display_name AS "displayName",revision FROM santa_stream_settings WHERE scope=$1',[scope]);
 if(!rows[0])throw Object.assign(new Error('Stream settings are not ready.'),{status:503});
 return {version:1,scope,...rows[0],url:`https://www.youtube.com/watch?v=${rows[0].videoId}`};
}
export async function broadcastSettings(db=databasePool()) {
 const {videoId,url,revision}=await streamSettings('broadcast',db);
 return {version:1,videoId,url,revision};
}
export async function saveStreamSettings(body,db=databasePool()) {
 if(!['broadcast','playout'].includes(body?.scope)||!Number.isInteger(body.revision)||body.revision<0)throw fail('Reload the settings before saving.');
 const id=parseYouTubeURL(body.url);
 let name=null;
 if(body.scope==='playout') {
  name=typeof body.displayName==='string'?body.displayName.trim():'';
  if(!name||name.length>60||/[\x00-\x1f\x7f]/.test(name))throw fail('Enter a display name of 1–60 characters.');
 }
 const result=await db.query('UPDATE santa_stream_settings SET video_id=$1,display_name=COALESCE($2,display_name),revision=revision+1,updated_at=now() WHERE scope=$3 AND revision=$4 RETURNING scope',[id,name,body.scope,body.revision]);
 if(!result.rowCount)throw Object.assign(new Error('These settings changed in another window. Close and reopen settings before saving.'),{status:409});
 return streamSettings(body.scope,db);
}
export async function broadcastVideoID(db=databasePool()) {return (await broadcastSettings(db)).videoId;}
