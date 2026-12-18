import ContenderReminderControls from './ContenderReminderControls.jsx';

import { formatUkDate } from '../lib/ukDates.js';
import { WinnerBadge, useWinners } from './ContenderWinner.jsx';
import { Fragment, useCallback, useState } from 'react';
import { uploadPresigned } from '@vercel/blob/client';

const formats = {mp3:'audio/mpeg',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
function fileExtension(kind, file) {
  const ext = file?.name.match(/\.([^.]+)$/)?.[1].toLowerCase().replace(/^jpeg$/, 'jpg');
  const audio = kind === 'audio';
  if (!file?.size || file.size > (audio ? 40 : 10) * 1024 * 1024 ||
      !(audio ? ext === 'mp3' : ['jpg', 'png', 'webp'].includes(ext))) {
    throw new Error(audio ? 'Choose an MP3 up to 40 MB.' : 'Choose a JPG, PNG or WebP up to 10 MB.');
  }
  return ext;
}

function Downloads({row, request}) {
  const [pending,setPending] = useState('');
  const [error,setError] = useState('');
  async function save(kind) {
    setPending(kind);
    setError('');
    try {
      const {url} = await request({action:'download',competition:row.competition,id:row.id,kind});
      const response = await fetch(url,{credentials:'omit',cache:'no-store'});
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const ext = new URL(url,location.href).pathname.split('.').pop().toLowerCase();
      if (!blob.size || !Object.hasOwn(formats,ext) || blob.type.includes('html')) throw new Error();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = (row.artist + ' - ' + row.title).replace(/[\\/:*?"<>|]/g,'-').slice(0,100) + '.' + ext;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href),60000);
    } catch {
      setError('Download failed. Please try again.');
    } finally { setPending(''); }
  }
  return <div style={{display:'flex',flexWrap:'wrap',gap:'0.6rem'}}>
    {['audio','artwork'].map(kind => <button type="button" key={kind} disabled={!!pending}
      onClick={() => save(kind)}>{pending === kind ? 'Downloading…' : kind === 'audio' ? 'Download song' : 'Download artwork'}</button>)}
    {error && <span role="alert">{error}</span>}
  </div>;
}

function ReviewLink({id}) {
  return <a href={`/christmas-contenders#${id}`} target="_blank" rel="noreferrer">Check artwork and listen to the song ↗</a>;
}
function ReplacementForm({entry, kind, busy, replace}) {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('');
  const audio = kind === 'audio';
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await replace(entry, kind, file, setStatus);
      form.reset();
      setFile(null);
    } catch (error) {
      setStatus(error.message);
    }
  }
  return <form onSubmit={submit}>
    <label>{audio ? 'Replacement MP3 (up to 40 MB)' : 'Replacement artwork (JPG, PNG or WebP, up to 10 MB)'}
      <input type="file" accept={audio ? '.mp3' : '.jpg,.jpeg,.png,.webp'} disabled={busy} required
        onChange={event => { setFile(event.target.files[0]); setStatus(''); }}/>
    </label>
    <button type="submit" disabled={busy || !file}>{audio ? 'Replace MP3' : 'Replace artwork'}</button>
    <p role="status">{status}</p>
  </form>;
}

function Contact({entry,run,busy,replace,request}) {
  const [name,setName]=useState(entry.name), [email,setEmail]=useState(entry.email);
  const [artist,setArtist]=useState(entry.artist), [title,setTitle]=useState(entry.title);
  const songChanged=artist.trim()!==entry.artist || title.trim()!==entry.title;
  const dirty=name!==entry.name || email!==entry.email;
  return <>
    <form onSubmit={event=>{
      event.preventDefault();
      run({action:'edit-song',id:entry.id,artist:artist.trim(),title:title.trim(),previousArtist:entry.artist,previousTitle:entry.title},'Artist name and song title saved.');
    }}>
      <label>Public artist name<input required maxLength={120} value={artist} onChange={event=>setArtist(event.target.value)}/></label>
      <label>Song title<input required maxLength={160} value={title} onChange={event=>setTitle(event.target.value)}/></label>
      <button disabled={busy || !songChanged || !artist.trim() || !title.trim()}>Save song details</button>
    </form>
    <form onSubmit={e=>{e.preventDefault();run({action:'contact',id:entry.id,name,email},'Contact saved.');}}>
      <label>Contact name<input value={name} maxLength={120} onChange={e=>setName(e.target.value)}/></label>
      <label>Contact email<input type="email" value={email} maxLength={254} onChange={e=>setEmail(e.target.value)}/></label>
      <button disabled={busy || !dirty}>Save contact</button>
      {entry.state!=='sent' && <button type="button" disabled={busy || dirty || songChanged || !entry.email || entry.state!=='ready'}
        onClick={()=>run({action:'invite',id:entry.id,email:entry.email},'Brevo accepted the welcome email.')}>Send welcome email</button>}
      {entry.state==='sent' && <span> Welcome email sent {formatUkDate(entry.sentAt)}</span>}
      {entry.state==='sending' && <span> Delivery pending confirmation. Check Brevo’s transactional log.</span>}
    </form>
    {entry.state==='sent' && <ContenderReminderControls entry={entry} busy={busy} dirty={dirty || songChanged} request={request} run={run}/>}
    <ReplacementForm entry={entry} kind="audio" busy={busy} replace={replace}/>
    <ReplacementForm entry={entry} kind="artwork" busy={busy} replace={replace}/>
    <ReviewLink id={entry.id}/>
  </>;
}
export default function ContenderManager({competition,archive=[],votes,ownerToken,onPublish}) {
  const [openPanel, setOpenPanel] = useState(null);
  const [entries,setEntries]=useState(null), [busy,setBusy]=useState(false), [notice,setNotice]=useState('');
  const [files,setFiles]=useState({}), [job,setJob]=useState(null);
  const [published,setPublished]=useState(null);
  const request = useCallback(async body => {
    const response=await fetch('/api/message-statistics?view=contenders',{method:body?'PATCH':'GET',cache:'no-store',
      headers:{Authorization:`Bearer studio-owner.${ownerToken}`,'Content-Type':'application/json'},body:body && JSON.stringify({competition,...body})});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error || 'Unable to update contenders.');
    return result;
  }, [ownerToken,competition]);
  const winners = useWinners(request, votes, competition);
  async function refresh(){setEntries((await request()).entries);}
  async function run(body,message) {
    setBusy(true);setNotice('');
    try {
      if (body?.action === 'invite') {
        const entry = entries.find(item => item.id === body.id);
        const rendererUrl = '/contenders/render-picture.js';
        const { votingPicture } = await import(/* @vite-ignore */ rendererUrl);
        const picture = await votingPicture(entry);
        const key = 'poster-' + crypto.randomUUID();
        await uploadFile(key, 'png', picture, () => {});
        body = { ...body, poster: key };
      }
      if(body) await request(body); await refresh();setNotice(message);if(body)onPublish(); return true; }
    catch(error){setNotice(error.message);if(body) await refresh().catch(()=>{});return false;}
    finally{setBusy(false);}
  }
  async function uploadFile(id,ext,file,progress) {
          await uploadPresigned(`christmas-contenders/${id}.${ext}`,file,{
            access:'private',contentType:formats[ext],
            handleUploadUrl:'/api/message-statistics?view=contender-upload',
            headers:{Authorization:`Bearer studio-owner.${ownerToken}`},
            onUploadProgress:({percentage})=>progress(`Uploading ${file.name} — ${Math.round(percentage)}%`)
          });
  }
  async function replace(entry,kind,file,progress) {
    const ext = fileExtension(kind, file);
    const label = kind === 'audio' ? 'MP3' : 'artwork';
    setBusy(true);
    try {
      const key='song-'+crypto.randomUUID();
      progress(`Uploading replacement ${label}…`);
      await uploadFile(key,ext,file,progress);
      const result=await request({action:`replace-${kind}`,id:entry.id,key,ext,previous:entry[kind]});
      setEntries(rows=>rows.map(row=>row.id===entry.id?{...row,[kind]:result[kind]}:row));
      progress(`Replacement ${label} published.`);
    } finally {setBusy(false);}
  }
  async function publish(event) {
    event.preventDefault();
    setPublished(null);
    const form=event.currentTarget, fields=Object.fromEntries(new FormData(form));
    setBusy(true);
    const upload=job || {id:'song-'+crypto.randomUUID(),done:{}};
    setJob(upload);
    try {
      for(const key of ['audio','artwork']) {
        const file=files[key], ext=fileExtension(key,file);
        if(upload.done[key]!==file) {
          setNotice(`Uploading ${file.name}…`);
          await uploadFile(upload.id,ext,file,setNotice);
          upload.done[key]=file;
        }
        if(key==='artwork') upload.ext=ext;
      }
      setNotice('Publishing your song…');
      await request({...fields,action:'publish',id:upload.id,ext:upload.ext});
      form.reset();setFiles({});setJob(null);setNotice('');setPublished({id:upload.id,title:fields.title});await refresh();onPublish();
    }catch(error){setNotice(error.message);}
    finally{setBusy(false);}
  }
  const entriesById = new Map(entries?.map(entry => [entry.id, entry]));
  function togglePanel(panel) {
    setNotice('');
    if (openPanel === panel) { setOpenPanel(null); return; }
    setOpenPanel(panel);
    if (panel !== 'add') run(null, '');
  }
  return <div className="contender-manager">
    {competition==='christmas-contenders-2027'&&<details><summary>2026 results archive · {archive.length} songs</summary>
      {archive.map(row=><div key={row.id}><p>{row.artist} — {row.title} · {row.votes} votes</p><Downloads row={row} request={request}/></div>)}
    </details>}
    {winners.summary}
    <div className="santa-dashboard__table"><table aria-label="Christmas Contenders standings">
      <thead><tr>{['Artist', 'Invited', 'Song', 'Confirmed votes', 'Winner'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{votes.map(row => {
        const editable = row.competition === competition && Boolean(row.id);
        const panel = 'contender-edit-' + row.id;
        const expanded = editable && openPanel === panel;
        const entry = editable ? entriesById.get(row.id) : null;
        const state = entry?.state ?? row.invitation_state;
        return <Fragment key={JSON.stringify([row.competition, row.id, row.id ? null : [row.artist, row.title]])}>
          <tr>
            <td>{editable ? <button type="button" className="contender-artist-toggle" aria-expanded={expanded}
              aria-controls={panel} aria-label={`Edit ${row.artist} — ${row.title}`} disabled={busy} onClick={() => togglePanel(panel)}>
              <span aria-hidden="true">{expanded ? '▾' : '▸'}</span> {row.artist}
            </button> : row.artist}
              {editable && winners.ids.has(row.id) && <><WinnerBadge/>{winners.emailStatus(row.id)}</>}
            </td>
            <td>{state === 'sent' ? <span role="img" aria-label="Invited" style={{color:'#94ebae'}}>✓</span> : state === 'sending' ? 'Pending' : '—'}</td>
            <td>{row.title}{editable && <Downloads row={row} request={request}/>}</td><td>{row.votes}</td>
            <td>{editable && <input type="checkbox" className="contender-winner-choice"
              aria-label={`Winner: ${row.artist} — ${row.title}`} checked={winners.ids.has(row.id)}
              disabled={winners.disabled || busy} onChange={event=>winners.change(row,event.target.checked)} />}</td>
          </tr>
          {editable && <tr id={panel} hidden={!expanded}><td colSpan={5}>
            {expanded && <p role="status">{notice || (!entries && busy ? 'Loading artist details…' : '')}</p>}
            {expanded && !entry && !busy && <>
              {!notice && <p>Artist details are unavailable.</p>}
              <button type="button" onClick={() => run(null, '')}>Try again</button>
            </>}
            {entry && <Contact key={JSON.stringify([entry.name, entry.email, entry.artist, entry.title])} entry={entry} run={run} busy={busy} replace={replace} request={request}/>}
          </td></tr>}
        </Fragment>;
      })}
      {!votes.length && <tr><td colSpan={5}>No activity recorded yet.</td></tr>}</tbody>
    </table></div>
    <button type="button" id="contender-tab-songs" aria-controls="contender-panel-songs" aria-expanded={openPanel === 'add'}
      disabled={busy} onClick={() => togglePanel('add')}>
      <span aria-hidden="true">{openPanel === 'add' ? '▾' : '▸'}</span> Add new songs
    </button>
    <div role="region" id="contender-panel-songs" aria-labelledby="contender-tab-songs" hidden={openPanel !== 'add'}><form onSubmit={publish}><fieldset disabled={busy}>
      {[['artist','Artist',120],['title','Song title',160],['name','Private contact name',120],['email','Private contact email',254]].map(([key,label,max])=><label key={key}>{label}
        <input name={key} type={key==='email'?'email':'text'} maxLength={max} required={key==='artist'||key==='title'}/></label>)}
      {['audio','artwork'].map(key=><label key={key} className="contender-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy){setFiles({...files,[key]:e.dataTransfer.files[0]});setJob(null);}}}>
        {key==='audio'?'Drop or choose MP3 (40 MB max)':'Drop or choose artwork (JPG, PNG or WebP, 10 MB max)'}
        <input type="file" accept={key==='audio'?'.mp3':'.jpeg,.jpg,.png,.webp'} onChange={e=>{setFiles({...files,[key]:e.target.files[0]});setJob(null);}}/>
        {files[key]?.name}</label>)}
      <button>{busy ? 'Please wait…' : 'Publish song'}</button><p role="status" aria-live="polite">{notice}</p>{published && <div role="status"><strong>✓ “{published.title}” is published.</strong><p>No email has been sent. Check the artwork and recording, then choose Send welcome email when you’re ready.</p><ReviewLink id={published.id}/></div>}</fieldset></form></div>
  </div>;
}
