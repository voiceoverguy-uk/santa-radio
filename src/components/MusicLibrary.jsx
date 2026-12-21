import CountdownArtwork from './CountdownArtwork.jsx';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Music2, ExternalLink, Trash2, CircleCheck } from 'lucide-react';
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
const blank = () => ({artist:'',song:'',expiresOn:'',info:'',youtube:'',artistArtwork:true,
  dirty:false});
const slug = row => row.link ?? songSlug(row.artist + ' ' + row.song);
const readable = item => ({...item, youtube:item.youtube ? 'https://www.youtube.com/watch?v=' + youtubeId(item.youtube) : ''});

export default function MusicLibrary({ownerToken, anchor, confirmChange = message => window.confirm(message), linkVideos = false}) {
  const active = musicTools.find(tool => tool.id === anchor || tool.aliases.includes(anchor)) || musicTools[0];
  const artistField = useRef(null);
  const feedback = useRef(null);
  const [rows,setRows] = useState([]);
  const [row,setRow] = useState(blank);
  const [busy,setBusy] = useState('Loading songs…');
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [test,setTest] = useState('');
  const managed = useCatalogueArtwork();
  const recent = rows.filter(item => item.published).sort((a,b) => b.id - a.id).slice(0,3);
  const auth = {Authorization:'Bearer studio-owner.' + ownerToken};

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint,{headers:{Authorization:'Bearer studio-owner.'+ownerToken},cache:'no-store',signal:controller.signal})
      .then(async res => {
        if (!res.ok) throw Error('Could not load songs. Reload the dashboard and try again.');
        const data = await res.json();
        if (controller.signal.aborted) return;
        setRows(data.songs.map(readable));
        setRow(blank());
      }).catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(''); });
    return () => controller.abort();
  },[ownerToken]);
  useEffect(() => {
    if (notice) feedback.current?.scrollIntoView({block:'nearest'});
  },[notice]);
  const unsaved = row.dirty;
  useEffect(() => {
    if (!unsaved) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[unsaved]);

  async function select(entry) {
    if (busy) return false;
    if (entry && entry.id === row.id) return true;
    if (unsaved && !await confirmChange('Discard unsaved changes to this song?')) return false;
    setRow(entry || blank());
    setNotice(''); setError(''); setTest('');
    return true;
  }
  function update(fields) {
    setRow(old => ({...old,...fields,dirty:true}));
    setError(''); setNotice('');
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
    if (row.published && !published && !await confirmChange('Remove this page from the public catalogue and save it as a draft?')) return;
    setBusy('Saving…'); setError(''); setNotice('');
    try {
      const res = await fetch(endpoint,{method:'POST',headers:{...auth,'Content-Type':'application/json'},
        body:JSON.stringify({...row,link:slug(row),published,jpeg:row.jpeg?.split(',')[1]})});
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Could not save song.');
      const saved = readable(data.song);
      setRows(old => [saved,...old.filter(item => item.id !== saved.id)]);
      setRow(saved);
      setTest('');
      setNotice(published ? `Successfully published — ${saved.artist} — ${saved.song}` : 'Private draft saved.');
      refreshArtwork();
    } catch(err) { setError(err.message); }
    finally { setBusy(''); }
  }
  async function startAnother() {
    if (await select()) requestAnimationFrame(()=>artistField.current?.focus());
  }
  async function removeProfile() {
    if (busy || !row.id || unsaved) return;
    const label = row.artist + ' — ' + row.song;
    const status = row.published ? 'live page' : row.expired ? 'expired page' : 'draft';
    if (!await confirmChange(`Permanently delete the ${status} “${label}” (ID ${row.id})? Only this song profile will be deleted. This cannot be undone.`)) return;
    setBusy('Deleting…'); setError(''); setNotice('');
    try {
      const response = await fetch(endpoint, {method:'POST',headers:{...auth,'Content-Type':'application/json'},
        body:JSON.stringify({action:'deleteSong',id:row.id,revision:row.revision})});
      const data = await response.json();
      if (!response.ok || data.deletedId !== row.id) throw Error(data.error || 'Could not delete song.');
      setRows(old => old.filter(item => item.id !== row.id));
      setRow(blank()); setTest(''); setNotice('Deleted ' + label + '.');
      refreshArtwork();
    } catch(err) { setError(err.message); }
    finally { setBusy(''); }
  }
  const expected = row.artist.trim() + ' - ' + row.song.trim();
  const incoming = fileDetails(test || expected);
  const matches = matchLiveSong({artist:incoming.artist,title:incoming.song},[row],[]).song;
  const art = (row.jpeg || (!row.removeImage && row.image) ||
    managed.artists?.[row.artist.trim().toLowerCase()] || artistArtwork(row.artist));
  const video = youtubeId(row.youtube.trim());
  const link = '/christmas-artist/' + (row.id || 'ID') + '-' + slug(row);

  async function editEntry(entry) {
    if (await select(entry)) window.location.hash = 'edit-songs';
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
    <DashboardPane id="countdown-artwork" active={active.id === 'countdown-artwork'}>
      <CountdownArtwork ownerToken={ownerToken} confirmChange={confirmChange}/>
    </DashboardPane>
    <DashboardPane id="edit-songs" active={active.id === 'edit-songs'}>
    <section className="music-editor">
    <header><Music2 aria-hidden="true" /><h2>Add &amp; edit songs</h2></header>
    <p>Build a song page and match its artwork to the live radio feed.</p>
    <fieldset disabled={!!busy}>
      <div className="ml-toolbar">
        {rows.length > 0 && <select aria-label="Choose a song to edit" value={row.id ?? ''}
          onChange={e=>select(rows.find(item => String(item.id) === e.target.value))}>
          <option value="">Add a song</option>
          {['Drafts','Published','Expired'].map(label => {
            const group = rows.filter(item => (item.expired ? 'Expired' : item.published ? 'Published' : 'Drafts') === label);
            return group.length > 0 && <optgroup key={label} label={label}>
              {group.map(item => <option key={item.id} value={item.id}>{item.artist} — {item.song}</option>)}
            </optgroup>;
          })}
        </select>}
        {recent.length > 0 && <details className="ml-recent">
          <summary>Recently added</summary>
          {recent.map(item => <a key={item.id} href={songPath(item)} target="_blank" rel="noopener noreferrer">
            <span>{item.artist} — {item.song}</span><ExternalLink size={15} aria-hidden="true"/>
          </a>)}
        </details>}
      </div>
      <div key={row.id ?? 'new'}>
        <div className="ml-fields">
          {['artist','song'].map(k=><label key={k}>{k==='artist'?'Artist':'Song title'}
            <input ref={k==='artist'?artistField:undefined} value={row[k]} maxLength={k==='artist'?160:200} onChange={e=>update({[k]:e.target.value})}/></label>)}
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
            {row.expired && <p role="status">This page has expired. Change or clear the date to publish it again.</p>}
            <label>Expiry date (optional)
              <input type="date" value={row.expiresOn || ''} aria-describedby="expiry-help"
                onChange={e=>update({expiresOn:e.target.value})}/>
            </label>
            <small id="expiry-help">The song page stays visible through this date (UK time). Leave blank to keep it live indefinitely.</small>
            {row.expiresOn && <button type="button" onClick={()=>update({expiresOn:''})}>Clear expiry date</button>}
            <label>Artist background<textarea rows="6" maxLength="8000" value={row.info} onChange={e=>update({info:e.target.value})}/></label>
            <label>YouTube URL<input placeholder="https://www.youtube.com/watch?v=…" value={row.youtube} onChange={e=>update({youtube:e.target.value})}/></label>
            {row.youtube && !video && <small>Enter a YouTube video link or ID.</small>}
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
            <p>{row.info}</p>{video && (linkVideos
              ? <a href={`https://www.youtube.com/watch?v=${video}`} target="_blank" rel="noopener noreferrer">Open on YouTube <ExternalLink size={14}/></a>
              : <SongVideo song={{...row,youtube:video}} className="song-youtube-embed"/>)}
          </div><div><img src={art} alt="Song artwork"/></div></div>
        </details>
        <div className="ml-actions">
          <button type="button" className="ml-publish" onClick={()=>save(true)}>{row.published?'Update live page':'Publish song'}</button>
          <button type="button" onClick={()=>save(false)}>{row.published?'Unpublish to draft':'Save draft'}</button>
          {row.published && <a href={songPath(row)} target="_blank" rel="noreferrer">View live page <ExternalLink size={14}/></a>}
          {row.id && <button type="button" onClick={startAnother}>Add another song</button>}
          {!row.id && unsaved && <button type="button" onClick={()=>select()}>Discard</button>}
        </div>
        <div ref={feedback} role="status" className={notice && row.published ? 'ml-success' : undefined}>
          {notice && row.published && <CircleCheck size={20} aria-hidden="true"/>}{busy || notice}
        </div>
        {row.id && <div className="ml-danger">
          <button type="button" disabled={unsaved} onClick={removeProfile}><Trash2 size={16} aria-hidden="true"/> Delete song profile</button>
          {unsaved && <small>Save your changes before deleting this profile.</small>}
        </div>}
      </div>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    </section>
    </DashboardPane>
  </>;
}
