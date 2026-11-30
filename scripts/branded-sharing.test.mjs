import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {staticPages} from '../src/seo/routes.js';
import {songs,mugs,songPath,mugPath,songMetadata,mugMetadata} from '../src/seo/catalogue.js';
const imageTag=(html,kind)=>[...html.matchAll(new RegExp(`<meta[^>]*(?:property|name)="${kind}:image"[^>]*content="([^"]+)"`,'g'))].map(m=>m[1]);
test('all main pages publish one accessible sharing image in initial HTML',async()=>{
 for(const path of staticPages){
  const html=await readFile(`dist${path==='/'?'':path}/index.html`,'utf8');const images=imageTag(html,'og');assert.equal(images.length,1,path);assert.deepEqual(imageTag(html,'twitter'),images,path);
  const url=new URL(images[0]);assert.equal(url.hostname,'www.santaradio.co.uk');const meta=await sharp(`public${url.pathname}`).metadata();assert.ok(meta.width>=600,path);
 }
 const tree=await readFile('dist/christmas-tree-competition/index.html','utf8');assert.match(imageTag(tree,'og')[0],/\/share\/tree-mendous-v1.jpg$/);
});
test('all song and celebrity links share their section logos while retaining original page photographs in schema',async()=>{
 for(const [rows,pathFor,metadata,card] of [[songs,songPath,songMetadata,'christmas-music'],[mugs,mugPath,mugMetadata,'celebrity-mugshots']]){
  for(const row of rows){const path=pathFor(row),html=await readFile(`dist${path}/index.html`,'utf8'),expected=`https://www.santaradio.co.uk/images/share/${card}-v1.jpg`;assert.deepEqual(imageTag(html,'og'),[expected],path);assert.deepEqual(imageTag(html,'twitter'),[expected],path);assert.notEqual(metadata(row).graph.find(n=>n['@type']==='ImageObject').contentUrl,expected,path);}
 }
});
