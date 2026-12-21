import { useState } from 'react';
import { CalendarDays, ImagePlus, RotateCcw } from 'lucide-react';
import { countdownDays, countdownLabel, originalCountdown } from '../lib/countdownArtwork.js';
import { useCountdownDay } from '../hooks/useCountdownDay.js';
import { useCatalogueArtwork, refreshArtwork } from '../hooks/useCatalogueArtwork.js';
import { prepareCatalogueArtwork } from '../lib/prepareCatalogueArtwork.js';
import './CountdownArtwork.css';

function Day({ day, path, today, ownerToken, confirmChange }) {
  const [preview,setPreview] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const label = day + ' December';
  async function choose(file) {
    if (!file) return;
    setBusy(true); setNotice(''); setError('');
    try { setPreview(await prepareCatalogueArtwork(file)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function save(reset) {
    if (reset && !await confirmChange('Restore the original Santa Radio artwork for ' + label + '?')) return;
    setBusy(true); setNotice(''); setError('');
    try {
      const response = await fetch('/api/catalogue-artwork', {
        method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer studio-owner.' + ownerToken},
        body: JSON.stringify({scope:'countdown', day, ...(reset ? {reset:true} : {jpeg:preview.split(',')[1]})}),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Could not save the image.');
      setPreview(''); setNotice(reset ? 'Original restored' : 'Saved for ' + label);
      refreshArtwork();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <fieldset disabled={busy} className="sleeps-card" aria-label={label}>
    <strong>{label}{today && <span>Today</span>}</strong>
    <a href={preview || path || originalCountdown(day)} target="_blank" rel="noopener noreferrer"
      aria-label={'Preview ' + label}><img src={preview || path || originalCountdown(day)} alt={countdownLabel(day)}/></a>
    <small>{countdownLabel(day)}</small>
    {preview ? <>
      <button type="button" onClick={()=>save(false)}>Save for {label}</button>
      <button type="button" onClick={()=>{setPreview('');setError('');}}>Cancel</button>
    </> : <>
      <label><ImagePlus size={16}/> Replace image
        <input type="file" accept="image/png,image/webp,image/jpeg" aria-label={'Replace image for ' + label}
          onChange={e=>{choose(e.target.files[0]); e.target.value='';}}/>
      </label>
      {path && <button type="button" onClick={()=>save(true)}><RotateCcw size={15}/> Restore original</button>}
    </>}
    <span role="status">{busy ? 'Working…' : notice}</span>
    {error && <span role="alert">{error}</span>}
  </fieldset>;
}

export default function CountdownArtwork({ownerToken,confirmChange}) {
  const today = useCountdownDay();
  const data = useCatalogueArtwork();
  return <section className="sleeps-editor">
    <h2><CalendarDays size={22}/> Countdown artwork</h2>
    <p>Every 18–25 December, listeners see these images when a song or artist has no artwork.
      The picture changes at midnight in their local time. The usual Santa returns on Boxing Day.</p>
    <p>Select a picture to enlarge it. Replacements are cropped square. Choose a JPG, PNG or WebP up to 20 MB.</p>
    {data.failed && <p role="alert">Could not load saved artwork. Showing originals.</p>}
    <div className="sleeps-grid">
      {countdownDays.map(day=><Day key={day} day={day} today={day===today} path={data.countdown?.[day]}
        ownerToken={ownerToken} confirmChange={confirmChange}/>)}
    </div>
  </section>;
}
