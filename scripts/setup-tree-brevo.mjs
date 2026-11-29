import { pathToFileURL } from 'node:url';
import { databasePool } from '../server/contenders-database.js';
import { COMPETITION } from '../src/lib/treeContest.js';
const NAME='Tree-mendous Effort!';
export async function ensureTreeBrevoList({fetcher=fetch,pool=databasePool(),key=process.env.BREVO_API_KEY}={}) {
 if(!key)throw new Error('Tree list setup: the existing Brevo connection is unavailable.');
 async function api(path,body) {
  const response=await fetcher('https://api.brevo.com/v3'+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(12000),headers:{'api-key':key,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(!response.ok)throw new Error(`Tree list setup: Brevo returned HTTP ${response.status}.`);
  return response.json();
 }
 const account=await api('/account');
 if(account.email?.toLowerCase()!=='santa@santaradio.co.uk'||account.organization_id!=='6831e32b06b5622c3d0624c9')throw new Error('Tree list setup: connection does not match the confirmed Santa Radio account.');
 const client=await pool.connect();
 try {
  await client.query('BEGIN');
  const config=(await client.query('SELECT settings FROM tree_contest_settings WHERE competition=$1 FOR UPDATE',[COMPETITION])).rows[0]?.settings;
  if(!config)throw new Error('Tree list setup: competition migration is missing.');
  let list;
  if(config.brevoListId) {
   list=await api('/contacts/lists/'+config.brevoListId);
   if(list.name!==NAME||list.folderId!==1)throw new Error('Tree list setup: saved list does not match the expected competition list.');
  } else {
   const found=[];
   for(let offset=0;offset<1000;offset+=50) {
    const page=await api(`/contacts/lists?limit=50&offset=${offset}`);
    if(!Array.isArray(page.lists))throw new Error('Tree list setup: invalid list response.');
    found.push(...page.lists.filter(l=>l.name===NAME));
    if(offset+page.lists.length>=page.count||page.lists.length<50)break;
    if(offset===950)throw new Error('Tree list setup: list inventory exceeded the safe limit.');
   }
   if(found.length>1)throw new Error('Tree list setup: more than one matching list exists.');
   list=found[0];
   if(list&&list.folderId!==1)throw new Error('Tree list setup: matching list is in a different folder.');
   if(!list)list=await api('/contacts/lists',{name:NAME,folderId:1});
   if(!Number.isSafeInteger(list.id)||list.id<1)throw new Error('Tree list setup: Brevo did not return a valid list ID.');
   await client.query("UPDATE tree_contest_settings SET settings=jsonb_set(settings,'{brevoListId}',to_jsonb($2::integer)) WHERE competition=$1",[COMPETITION,list.id]);
  }
  await client.query('COMMIT');return list.id;
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 if(process.env.TREE_SETUP_BREVO==='true'&&process.env.VERCEL_ENV==='production') {
  try {console.log(`Tree-mendous Effort! Brevo list ready: ${await ensureTreeBrevoList()}`);}
  catch(error){console.error(error.message);process.exitCode=1;}
  finally{await databasePool().end();}
 }else console.log('Tree Brevo setup skipped (explicit production setup flag is off).');
}
