import { readFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';

// A real 1200 × 630 JPEG for WhatsApp, Facebook, iMessage and X.
// The source is the same branded crest used on /quiz; no external fonts or URLs.
const width = 1200, height = 630;
const background = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><radialGradient id="bg"><stop stop-color="#215940"/><stop offset="1" stop-color="#092b22"/></radialGradient><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff6c8"/><stop offset=".5" stop-color="#d2a854"/><stop offset="1" stop-color="#f7dea0"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<rect x="19" y="19" width="1162" height="592" rx="28" fill="none" stroke="#d7af65" stroke-width="6"/>
<rect x="34" y="34" width="1132" height="562" rx="21" fill="none" stroke="#f7dca1" stroke-width="1" opacity=".6"/>
<g opacity=".23" fill="#e7c77f"><path d="M90 96l6 15 15 6-15 6-6 15-6-15-15-6 15-6Z"/><path d="M1110 117l7 18 18 7-18 7-7 18-7-18-18-7 18-7Z"/><path d="M116 496l5 14 14 5-14 5-5 14-5-14-14-5 14-5Z"/><path d="M1080 496l5 14 14 5-14 5-5 14-5-14-14-5 14-5Z"/></g>
<rect x="80" y="477" width="1040" height="96" rx="19" fill="#8c2030" stroke="#ddb96e" stroke-width="3"/>
<text x="600" y="524" text-anchor="middle" fill="#fff6d9" font-family="Arial,Helvetica,sans-serif" font-size="38" font-weight="bold">MOVIES  ·  LOGOS  ·  BOOKS  ·  F1  ·  HANGMAN</text>
<text x="600" y="557" text-anchor="middle" fill="#ffdeb0" font-family="Arial,Helvetica,sans-serif" font-size="19" font-weight="bold" letter-spacing="3">FREE FAMILY GAMES  ·  PLAY ON YOUR TV</text>
</svg>`;
const crest = await readFile('public/images/santa-radio-family-quizzes.svg');
const resizedCrest = await sharp(crest).resize({width:1000,height:370,fit:'contain'}).png().toBuffer();
await mkdir('dist/images/share',{recursive:true});
await sharp(Buffer.from(background)).composite([{input:resizedCrest,left:100,top:55}]).jpeg({quality:89,mozjpeg:true}).toFile('dist/images/share/santa-radio-family-quizzes-v1.jpg');
console.log('Generated family quiz 1200×630 social sharing card.');
