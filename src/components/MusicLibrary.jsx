import { useEffect, useState } from 'react';
import { ImagePlus, Music2, Plus, Upload, ExternalLink } from 'lucide-react';
import { fileDetails, songSlug, youtubeId } from '../lib/musicEntry.js';
import { prepareCatalogueArtwork } from '../lib/prepareCatalogueArtwork.js';
import { matchLiveSong } from '../data/matchLiveSong.js';
import { artistArtwork } from '../data/artistArtwork.js';
import { songPath } from '../seo/catalogue.js';
import { useCatalogueArtwork, refreshArtwork } from '../hooks/useCatalogueArtwork.js';
import SongVideo from './SongVideo.jsx';
import { DashboardPane, musicTools } from './DashboardSections.jsx';
import ArtistBackgroundEditor from './ArtistBackgroundEditor.jsx';
import CatalogueArtworkManager from './CatalogueArtworkManager.jsx';
import './MusicLibrary.css';

const endpoint = '/api/catalogue-artwork?library=1';
const blank = () => ({artist:'',song:'',lyrics:'',info:'',youtube:'',artistArtwork:true,
  localKey:crypto.randomUUID(),dirty:true});
const key = row => row.localKey || row.id;
const slug = row => row.link ?? songSlug(row.artist + ' ' + row.song);
const readable = item => ({...item, youtube:item.youtube ? 'https://www.youtube.com/watch?v=' + youtubeId(item.youtube) : ''});

export default function MusicLibrary({ownerToken, anchor}) {
  const active = musicTools.find(tool => tool.id === anchor || tool.aliases.includes(anchor)) || musicTools[0];
  const [rows,setRows] = useState([]);
  const [selected,setSelected] = useState(null);
  const [busy,setBusy] = useState('Loading songs…');
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [batch,setBatch] = useState('');
  const [test,setTest] = useState('');
  const [dragging,setDragging] = useState(false);
  const managed = useCatalogueArtwork();
  const row = rows.find(entry => key(entry) === selected);
  const auth = {Authorization:'Bearer studio-owner.' + ownerToken};

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint,{headers:{Authorization:'Bearer studio-owner.'+ownerToken},cache:'no-store',signal:controller.signal})
      .then(async res => {
        if (!res.ok) throw Error('Could not load songs. Reload the dashboard and try again.');
        const data = await res.json();
        if (controller.signal.aborted) return;
        setRows(data.songs.map(readable));
        setSelected(data.songs[0]?.id);
      }).catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(''); });
    return () => controller.abort();
  },[ownerToken]);
  const unsaved = rows.some(entry => entry.dirty);
  useEffect(() => {
    if (!unsaved) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[unsaved]);

  function select(id) {
    setSelected(id); setNotice(''); setError(''); setTest('');
  }
  function update(fields) {
    setRows(old => old.map(entry => key(entry) === selected ? {...entry,...fields,dirty:true} : entry));
    setError(''); setNotice('');
  }
  function add(names) {
    const entries = names.map(name => ({...blank(),...fileDetails(name)}));
    if (!entries.length) return;
    setRows(old => [...entries,...old]); select(key(entries[0])); setBatch('');
  }
  function files(items) {
    if (busy) return;
    const names = Array.from(items).filter(f => /\.(mp3|wav)$/i.test(f.name)).map(f => f.name);
    if (!names.length) return setError('Choose MP3 or WAV filenames, or paste one song per line.');
    add(names);
  }
  async function picture(file) {
    if (!file || busy) return;
    setBusy('Preparing artwork…');
    try { update({jpeg:await prepareCatalogueArtwork(file),removeImage:false}); }
    catch(err) { setError(err.message); }
    finally { setBusy(''); }
  }
  async function save(published) {
    if (busy) return;
    if (row.published && !published && !window.confirm('Remove this page from the public catalogue and save it as a draft?')) return;
    setBusy('Saving…'); setError(''); setNotice('');
    try {
      const res = await fetch(endpoint,{method:'POST',headers:{...auth,'Content-Type':'application/json'},
        body:JSON.stringify({...row,link:slug(row),published,jpeg:row.jpeg?.split(',')[1]})});
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Could not save song.');
      const saved = readable(data.song);
      setRows(old => old.map(item => key(item) === selected ? saved : item));
      setSelected(saved.id);
      setNotice(published ? 'Published to Music. App artwork updates on the next catalogue refresh.' : 'Private draft saved.');
      refreshArtwork();
    } catch(err) { setError(err.message); }
    finally { setBusy(''); }
  }
  const expected = row && row.artist.trim() + ' - ' + row.song.trim();
  const incoming = fileDetails(test || expected || '');
  const matches = row && matchLiveSong({artist:incoming.artist,title:incoming.song},[row],[]).song;
  const art = row && (row.jpeg || (!row.removeImage && row.image) ||
    managed.artists?.[row.artist.trim().toLowerCase()] || artistArtwork(row.artist));
  const video = row && youtubeId(row.youtube.trim());
  const link = row && '/christmas-artist/' + (row.id || 'ID') + '-' + slug(row);

  function editEntry(entry) {
    select(key(entry));
    window.location.hash = 'edit-songs';
  }
  const library = { entries:rows, editEntry, pending:!!busy };
  return <>
    <nav className="ml-tools dashboard-sections__shortcuts" aria-label="Music and artist tools">
      {musicTools.map(({id, label, icon:Icon}) => <a key={id} href={'#'+id}
        aria-current={active.id === id ? 'page' : undefined}><Icon size={17} aria-hidden="true"/>{label}</a>)}
    </nav>
    <DashboardPane id="artwork" active={active.id === 'artwork'}>
      <CatalogueArtworkManager ownerToken={ownerToken} library={library}/>
    </DashboardPane>
    <DashboardPane id="artist-backgrounds" active={active.id === 'artist-backgrounds'}>
      <ArtistBackgroundEditor ownerToken={ownerToken} library={library}/>
    </DashboardPane>
    <DashboardPane id="edit-songs" active={active.id === 'edit-songs'}>
    <section className="music-editor">
    <header><Music2 aria-hidden="true" /><h2>Add &amp; edit songs</h2></header>
    <p>Build a song page and match its artwork to the live radio feed.</p>
    <fieldset disabled={!!busy}>
      <div className="ml-actions">
        <button type="button" onClick={()=>add([''])}><Plus size={17}/> Add a song</button>
        <details><summary>Paste a list</summary>
          <textarea aria-label="Paste song list" rows="4" placeholder="One Artist - Title per line" value={batch} onChange={e=>setBatch(e.target.value)}/>
          <button type="button" disabled={!batch.trim()} onClick={()=>add(batch.split(/\r?\n/).map(s=>s.trim()).filter(Boolean))}>Add to editor</button>
        </details>
      </div>
      <div className={'ml-import' + (dragging ? ' is-over' : '')}
        onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)}
        onDrop={e=>{e.preventDefault();setDragging(false);files(e.dataTransfer.files);}}>
        <Upload aria-hidden="true"/><strong>Drop filenames here to fill in artist and title</strong>
        <small>Optional · MP3 or WAV · Audio stays on your computer.</small>
        <label className="ml-file">Choose song files<input type="file" multiple accept=".mp3,.wav"
          onChange={e=>{files(e.target.files);e.target.value='';}}/></label>
      </div>
      {rows.length > 0 && <nav className="ml-list" aria-label="New songs">{rows.map(item=>
        <button type="button" key={key(item)} aria-pressed={key(item)===selected} onClick={()=>select(key(item))}>
          <small>{item.dirty ? 'Unsaved' : item.published ? 'Published' : 'Draft'}</small>
          <strong>{item.song || 'Untitled song'}</strong><span>{item.artist || 'Add artist'}</span>
        </button>)}</nav>}
      {row && <div key={selected}>
        <div className="ml-fields">
          {['artist','song'].map(k=><label key={k}>{k==='artist'?'Artist':'Song title'}
            <input value={row[k]} maxLength={k==='artist'?160:200} onChange={e=>update({[k]:e.target.value})}/></label>)}
        </div>
        <div className="ml-match"><small>Expected Nowplaying.txt</small>
          <strong>{expected}</strong>
          <details><summary>Check a live feed line</summary>
            <input aria-label="Nowplaying.txt line" placeholder={expected} value={test} onChange={e=>setTest(e.target.value)}/>
            <span role="status">{matches?'Match found':'No match. Check the artist and title above.'}</span>
          </details>
        </div>
        <label>Suggested URL ending<input disabled={row.published} value={slug(row)}
          onChange={e=>update({link:e.target.value})} maxLength="120"/></label>
        {!row.published && <button type="button" onClick={()=>update({link:undefined})}>Suggest from artist and title</button>}
        <small className="ml-url">www.santaradio.co.uk{link} {!row.id && '· ID assigned when saved'}</small>
        <div className="ml-body">
          <div>
            <label>Artist background<textarea rows="6" maxLength="8000" value={row.info} onChange={e=>update({info:e.target.value})}/></label>
            <label>YouTube URL<input placeholder="https://www.youtube.com/watch?v=…" value={row.youtube} onChange={e=>update({youtube:e.target.value})}/></label>
            {row.youtube && !video && <small>Enter a YouTube video link or ID.</small>}
            <label>Lyrics<textarea rows="8" maxLength="40000" placeholder="Keep the original line breaks" value={row.lyrics} onChange={e=>update({lyrics:e.target.value})}/></label>
          </div>
          <div className="ml-art">
            <strong>Artist artwork</strong>
            <label className="ml-picture" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();picture(e.dataTransfer.files[0]);}}>
              <img src={art} alt="Artwork preview"/><span><ImagePlus size={18}/> Drop or choose artwork</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{picture(e.target.files[0]);e.target.value='';}}/>
            </label>
            <small>JPG, PNG or WebP up to 20 MB. Cropped to a square.</small>
            {(row.jpeg || (row.image && !row.removeImage)) && <>
              <label className="ml-check"><input type="checkbox" checked={row.artistArtwork} onChange={e=>update({artistArtwork:e.target.checked})}/> Also use as artist default</label>
              <button type="button" onClick={()=>update({jpeg:null,removeImage:true})}>Remove artwork</button>
            </>}
          </div>
        </div>
        <details className="ml-preview"><summary>Preview song page</summary>
          <div className="ml-body"><div><small>{row.artist}</small><h3>{row.song}</h3>
            <p>{row.info}</p>{video && <SongVideo song={{...row,youtube:video}} className="song-youtube-embed"/>}
          </div><div><img src={art} alt="Song artwork"/>{row.lyrics && <details><summary>Show lyrics</summary><p>{row.lyrics}</p></details>}</div></div>
        </details>
        <div className="ml-actions">
          <button type="button" className="ml-publish" onClick={()=>save(true)}>{row.published?'Update live page':'Publish song'}</button>
          <button type="button" onClick={()=>save(false)}>{row.published?'Unpublish to draft':'Save draft'}</button>
          {row.published && <a href={songPath(row)} target="_blank" rel="noreferrer">View page <ExternalLink size={14}/></a>}
          {!row.id && <button type="button" onClick={()=>{const rest=rows.filter(item=>key(item)!==selected);setRows(rest);select(rest.length?key(rest[0]):null);}}>Discard</button>}
        </div>
      </div>}
    </fieldset>
    <div aria-live="polite">{busy || notice}</div>
    {error && <p role="alert">{error}</p>}
    </section>
    </DashboardPane>
  </>;
}
