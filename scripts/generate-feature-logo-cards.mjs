import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
const cards=[
 {key:'contact',logo:'public/images/santa-radio-logo.png',line:'Get in touch with Santa Radio',footer:'General enquiries and Christmas song submissions.'},
 {key:'platforms',logo:'public/images/santa-radio-logo.png',line:'Christmas music, wherever you listen',footer:'Find your favourite way to hear Santa Radio.'},
 {key:'santa-text',logo:'public/images/santa-radio-logo.png',line:'Santa Text secret code words',footer:'A little extra magic in Santa’s messages.'},
 {key:'tree-mendous',logo:'public/images/tree-mendous/tree-mendous-effort-logo.webp',line:'Show your tree. Vote for your favourite.',footer:'Christmas Eve glory awaits.'},
 {key:'my-elf-name',logo:'public/images/my-elf-name-crest.webp',line:'Discover your Christmas elf name',footer:'Three little clues. One very elfy alter ego.'},
 {key:'christmas-music',logo:'public/images/santa-radio-music-logo-v1.webp',line:'Your favourite Christmas music',footer:'Explore the songs, artists and lyrics.'},
 {key:'santa-radio-apps',logo:'public/images/santa-radio-apps-logo-v1.webp',line:'Take Christmas everywhere',footer:'Discover the free Santa Radio apps.'},
 {key:'celebrity-mugshots',logo:'public/images/santa-radio-mugshots-logo-v1.webp',line:'Famous faces. Festive mugs.',footer:'Browse the Santa Radio Mugshots collection.'},
];
await mkdir('public/images/share',{recursive:true});
for(const card of cards){
 const logo=await sharp(card.logo).resize({width:900,height:435,fit:'inside'}).png().toBuffer();const meta=await sharp(logo).metadata();
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><radialGradient id="bg"><stop stop-color="#28563c"/><stop offset="1" stop-color="#071f18"/></radialGradient></defs><rect width="1200" height="630" fill="url(#bg)"/><rect x="18" y="18" width="1164" height="594" rx="26" fill="none" stroke="#c9ac65" stroke-width="2"/><text x="600" y="518" text-anchor="middle" fill="#fff8e8" font-family="Arial,Helvetica,sans-serif" font-size="38" font-weight="700">${card.line}</text><text x="600" y="562" text-anchor="middle" fill="#e3c786" font-family="Arial,Helvetica,sans-serif" font-size="25">${card.footer}</text></svg>`;
 await sharp(Buffer.from(svg)).composite([{input:logo,left:Math.round((1200-meta.width)/2),top:Math.round(38+(435-meta.height)/2)}]).jpeg({quality:87,mozjpeg:true}).toFile(`public/images/share/${card.key}-v1.jpg`);
 console.log(card.key);
}
