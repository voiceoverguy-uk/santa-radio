import { voterIdentity } from './tree-voting.js';
import { normalizeVotingEmail } from './contender-consent.js';
export async function syncTreeSubscriber(rawEmail,voterKey,digest,fetcher=fetch,env=process.env) {
 const email=normalizeVotingEmail(rawEmail),identity=voterIdentity(rawEmail),list=Number(env.TREE_BREVO_LIST_ID);
 if(!email||!identity||digest(`tree-voter:${identity}`)!==voterKey||!Number.isSafeInteger(list)||list<1||!env.BREVO_API_KEY)return false;
 try {
  const response=await fetcher('https://api.brevo.com/v3/contacts',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({email,listIds:[list],updateEnabled:true})});
  return response.ok;
 }catch{return false;}
}
