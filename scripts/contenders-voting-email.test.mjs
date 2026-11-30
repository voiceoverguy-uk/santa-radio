import test from 'node:test';
import assert from 'node:assert/strict';
import {votingCodeEmail} from '../server/contenders-voting-email.js';
import {sendVotingCode} from '../server/contenders-live.js';
test('branded code email has matching accessible text and HTML with no dynamic markup',()=>{
 const email=votingCodeEmail('001234');assert.match(email.text,/001234/);assert.match(email.html,/>001234</);assert.match(email.html,/alt="Santa Radio"/);assert.match(email.html,/40px/);assert.match(email.text,/15 minutes/);assert.throws(()=>votingCodeEmail('<img>'));
});
test('sender supplies HTML and plain text to the email provider',async()=>{
 let body;
 await sendVotingCode({email:'test@example.com',code:'001234',id:'test-only'},async(_url,options)=>{body=JSON.parse(options.body);return{ok:true,json:async()=>({id:'test'})}}, {CONTENDERS_LIVE_ENABLED:'true',RESEND_API_KEY:'test-only',STUDIO_EMAIL_SENDER_APPROVED:'true',STUDIO_EMAIL_FROM:'santa@santaradio.co.uk'});
 assert.match(body.html,/001234/);assert.match(body.text,/001234/);assert.equal(body.to[0],'test@example.com');
});

test('chosen song appears in both formats and is escaped in HTML', () => {
  const result = votingCodeEmail('123456', { artist: 'A & B', title: '<Christmas>' });
  assert.match(result.text, /A & B — <Christmas>/);
  assert.match(result.html, /A &amp; B — &lt;Christmas&gt;/);
  assert.ok(!result.html.includes('<Christmas>'));
});
const ready={CONTENDERS_LIVE_ENABLED:'true',BREVO_API_KEY:'mock-brevo',RESEND_API_KEY:'mock-resend',STUDIO_EMAIL_SENDER_APPROVED:'true',STUDIO_EMAIL_FROM:'santa@santaradio.co.uk'};
const vote={email:'test@example.com',code:'001234',id:'test-only',artist:'Test Artist',title:'Test Song'};
test('existing Brevo service takes priority and receives the same verification code',async()=>{
 let calls=0;
 await sendVotingCode(vote,async(url,options)=>{calls++;assert.equal(url,'https://api.brevo.com/v3/smtp/email');assert.equal(options.headers['api-key'],'mock-brevo');const body=JSON.parse(options.body);assert.equal(body.to[0].email,vote.email);assert.match(body.htmlContent,/001234/);assert.match(body.textContent,/Test Artist — Test Song/);return {ok:true,json:async()=>({messageId:'mock-accepted'})};},ready);
 assert.equal(calls,1);
});
test('quota, malformed replies and uncertain delivery fail safely without fallback or retries',async()=>{
 for(const outcome of [async()=>({ok:false,status:429}),async()=>({ok:true,json:async()=>({})}),async()=>{throw Error('PRIVATE PROVIDER DATA');}]){
  let calls=0;await assert.rejects(sendVotingCode(vote,async()=>{calls++;return outcome();},ready),error=>error.status===503&&error.code==='CONTENDERS_EMAIL_UNAVAILABLE'&&!error.message.includes('PRIVATE'));assert.equal(calls,1);
 }
});
