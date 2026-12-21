import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {validateSong} from '../server/music-library.js';
import {fileDetails, youtubeId} from '../src/lib/musicEntry.js';
import {parseEntries} from '../server/radio-metadata.js';
import {matchLiveSong} from '../src/data/matchLiveSong.js';
import {createCatalogueArtwork} from '../server/catalogue-artwork.js';
import {readArtworkOverrides,mergeArtworkFeed} from '../server/catalogue-artwork-store.js';
import {songArtworkCandidates} from '../src/data/songArtwork.js';

test('filename, playout and stored credits agree without uploading audio',()=>{
  for(const line of ["The Hawkstone Farmers Choir - Let’s Raise a Glass", 'Lana Del Rey - Calico Christmas',
    'Olivia Rodrigo - Take me home 4 christmas','A-B – A Song - Live']) {
    const details=validateSong(fileDetails(line+'.mp3'));
    const [track]=parseEntries(line);
    assert.equal(track.artist,details.artist);
    assert.equal(track.title,details.song);
    assert.equal(matchLiveSong(track,[details]).song,details);
  }
  const song=validateSong(fileDetails("The Hawkstone Farmers Choir - Let's Raise a Glass"));
  assert.equal(song.link,'the-hawkstone-farmers-choir-lets-raise-a-glass');
  assert.equal(matchLiveSong({artist:song.artist,title:'Let’s Raise A Glass'},[song]).song,song);
  assert.equal(matchLiveSong({artist:'Other',title:song.song},[song]).song,undefined);
});

test('accepts YouTube links, rejects invalid links, unsafe slugs and duplicates',()=>{
  const video='dQw4w9WgXcQ';
  for(const url of ['https://youtu.be/','https://www.youtube.com/watch?v=','https://youtube.com/shorts/']) assert.equal(youtubeId(url+video),video);
  const song={artist:'Test artist',song:'Winter'};
  assert.equal('lyrics' in validateSong({...song,lyrics:'Legacy text'}),false);
  assert.throws(()=>validateSong({...song,youtube:'https://example.org/'+video}));
  assert.throws(()=>validateSong({...song,link:'../../another-page'}));
  assert.throws(()=>validateSong({artist:'Bing Crosby',song:'White Christmas'}));
});

test('new songs and artwork travel together to Music and app clients',async()=>{
  const image='/artist-artwork/upload-'+'a'.repeat(64)+'.webp';
  const song={artist:'Test Artist',song:'Winter',id:10000,image,artistArtwork:true};
  const changes=await readArtworkOverrides({query:async()=>({rows:[]})},async()=>[song]);
  assert.equal(songArtworkCandidates(song,{},changes)[0],image);
  const feed=mergeArtworkFeed({recordings:{},artists:{}},changes);
  assert.equal(feed.recordings[10000].image.path,image);
  assert.equal(feed.artists['test artist'].path,image);
  assert.equal(feed.recordings[10000].title,'Winter');
});

test('dashboard library requires the owner and same-origin writes',async t=>{
  const app=createCatalogueArtwork({owner:req=>req.headers.authorization==='Bearer test',
    library:async()=>[{id:10000,published:false}],removeSong:async ({id})=>id,storeSong:async body=>validateSong(body)});
  const server=createServer(app);
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const url=origin+'/?library=1';
  const headers={authorization:'Bearer test',origin,'content-type':'application/json'};
  assert.equal((await fetch(url)).status,401);
  assert.equal((await (await fetch(url,{headers})).json()).songs[0].published,false);
  const body=JSON.stringify({artist:'Test Artist',song:'Test Song'});
  assert.equal((await fetch(url,{method:'POST',headers:{...headers,origin:'https://example.org'},body})).status,403);
  assert.equal((await fetch(url,{method:'POST',headers,body})).status,200);
  const remove = {method:'POST',body:JSON.stringify({action:'deleteSong',id:10000,revision:2})};
  assert.equal((await fetch(url,{...remove,headers:{origin}})).status,401);
  assert.equal((await fetch(url,{...remove,headers:{...headers,origin:'https://example.net'}})).status,403);
  assert.deepEqual(await (await fetch(url,{...remove,headers})).json(),{deletedId:10000});
});

test('seasonal song pages expire after the final UK day and remain editable',async()=>{
  const { publishedSongs, libraryList } = await import('../server/music-library.js');
  const song = { artist:'Test artist', song:'Winter', expiresOn:'2027-01-31' };
  for (const expiresOn of ['2027-02-29','2027-13-01','31/01/2027']) {
    assert.throws(()=>validateSong({...song,expiresOn}), /expiry/);
  }
  const rows = [{id:10000,published:true,details:validateSong(song)},
    {id:10001,published:true,details:{artist:'Older',song:'Permanent'}}];
  const pool = {query:async()=>({rows})};
  const after = new Date('2027-02-01T00:00:00Z');
  assert.equal((await publishedSongs(pool,new Date(+after-1))).length,2);
  assert.deepEqual((await publishedSongs(pool,after)).map(r=>r.id),[10001]);
  const [hidden] = await libraryList(pool,after);
  assert.equal(hidden.expired,true);
  assert.equal(hidden.published,false);
  rows[0].details.expiresOn='2027-07-31';
  assert.equal((await publishedSongs(pool,new Date('2027-07-31T23:00:00Z'))).length,1);
  rows[0].details.expiresOn='';
  assert.equal((await publishedSongs(pool,after)).length,2);
});

test('deletion requires a saved ID and the exact revision, and never deletes shared images',async()=>{
  const {deleteSong}=await import('../server/music-library.js');
  const pool={query:async(sql,[id,revision])=>{
    assert.match(sql,/^DELETE FROM santa_music_songs WHERE id=\$1 AND revision=\$2 RETURNING id$/);
    const rows=id===10001 && revision===3 ? [{id}] : [];
    return {rows,rowCount:rows.length};
  }};
  await assert.rejects(deleteSong({id:4,revision:1},pool),{status:400});
  await assert.rejects(deleteSong({id:10001},pool),{status:400});
  await assert.rejects(deleteSong({id:10001,revision:2},pool),{status:409});
  assert.equal(await deleteSong({id:10001,revision:3},pool),10001);
});
