import { liveVotingConfigured } from './tree-voting.js';
export async function sendTreeEntryCode({email,code,id},fetcher=fetch) {
 if(!liveVotingConfigured())throw Object.assign(new Error('Tree email verification is temporarily unavailable.'),{status:503});
 const response=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
 headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`tree-entry:${id}`},
 body:JSON.stringify({from:'Santa Radio <santa@santaradio.co.uk>',to:[email],subject:'Confirm your Tree-mendous Effort! entry',
 text:`Tree cheers for sharing your Christmas tree! Your confirmation code is ${code}. Enter it on the Santa Radio tree competition page within 15 minutes. Once confirmed, our elves will review your photo before publishing it. This does not subscribe you to marketing. If you did not enter a tree, ignore this email.

https://www.santaradio.co.uk/christmas-tree-competition`})});
 if(!response.ok||typeof(await response.json()).id!=='string')throw Object.assign(new Error('We couldn’t send your verification code. Please try again later.'),{status:503});
}
