import {selectGraphic} from '../../public/overlay-graphics-library.js';
import {normalizePlayoutSettings} from '../../public/overlay-playout-settings.js';
import {useEffect,useState} from 'react';
import PlayoutImageEditor from './PlayoutImageEditor.jsx';
import PlayoutBannerMotion from './PlayoutBannerMotion.jsx';
import {readRehearsalImage} from '../../public/overlay-playout-media.js';
export default function PlayoutGraphicsEditor({config,onChange,onPlay,ownerToken,previewActive=false,actions}){
 const [url,setUrl]=useState(''),[warning,setWarning]=useState(''),[dimensions,setDimensions]=useState(null);
 const nativeFit=dimensions?Math.min(1,1920/dimensions.width,1080/dimensions.height):1;
 const baseWidth=dimensions?Math.min(960,540*dimensions.width/dimensions.height):960;
 const maxPercent=dimensions?Math.max(1,Math.floor(dimensions.width*nativeFit/baseWidth*100)):200;
 useEffect(()=>{if(dimensions&&(config.scale??1)>maxPercent/100)onChange({...config,scale:maxPercent/100});},[dimensions,maxPercent,config.scale]);
 const change=(key,value)=>onChange({...config,[key]:value});
 useEffect(()=>{let alive=true,url;setUrl('');setWarning('');setDimensions(null);if(config.artwork)readRehearsalImage(config.artwork.assetId).then(file=>{if(!alive||!file)return;url=URL.createObjectURL(file);setUrl(url);}).catch(()=>setWarning('Could not load the saved image.'));return()=>{alive=false;if(url)URL.revokeObjectURL(url);};},[config.artwork?.assetId]);
 function inspect(e){try{const img=e.currentTarget;setDimensions({width:img.naturalWidth,height:img.naturalHeight});const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let transparent=false;for(let i=3;i<pixels.length;i+=4)if(pixels[i]<255){transparent=true;break;}setWarning(transparent?'':'This image has no transparent pixels. Its background will cover the stream. You can still use it.');}catch{setWarning('Transparency could not be checked.');}}
 return <>
 <label>Graphic name<input aria-label="Graphic name" maxLength={60} disabled={!config.artwork} value={config.name||''} placeholder="Name this graphic before scheduling" onChange={e=>change('name',e.target.value)}/></label>
 {url&&<div className="pc-graphic-art" aria-label="Custom graphic preview"><div style={{position:'relative',display:'inline-block',maxWidth:'100%'}}><img src={url} onLoad={inspect} alt={config.artwork.name} style={{display:'block',maxWidth:'100%',maxHeight:280,transform:`scale(${config.flipX?-1:1},${config.flipY?-1:1})`}}/>{config.headline&&<strong style={{position:'absolute',left:`${config.headlineX??50}%`,top:`${config.headlineY??50}%`,transform:'translate(-50%,-50%)',color:config.headlineColor||'#ffffff',fontSize:Math.max(12,(config.headlineSize??48)/3),textShadow:'0 1px 3px #000',maxWidth:'90%',overflowWrap:'anywhere'}}>{config.headline}</strong>}</div></div>}
 {warning&&<p role="status" className="pc-graphic-warning">{warning}</p>}
 <label title={dimensions?`${dimensions.width} × ${dimensions.height} pixels · maximum ${maxPercent}% at native resolution`:undefined}>Image size · {Math.round((config.scale??1)*100)}%<input aria-label="Custom graphic size" type="range" min={Math.min(10,maxPercent)} max={maxPercent} disabled={!dimensions} value={Math.min(maxPercent,Math.round((config.scale??1)*100))} onChange={e=>change('scale',Number(e.target.value)/100)}/></label>

 <div className="pc-frequency">{[['x','X · pixels from left',1920,480],['y','Y · pixels from top',1080,270]].map(([key,label,max,value])=><label key={key}>{label}<input type="number" min="0" max={max} value={config[key]??value} onChange={e=>onChange({...config,position:'custom',[key]:Math.max(0,Math.min(max,Number(e.target.value)))})}/></label>)}</div>
 <div className="pc-source-actions"><button onClick={()=>onChange({...config,position:'center',x:480,y:270,scale:Math.min(1,maxPercent/100)})}>Reset position & size</button><button aria-pressed={!!config.flipX} onClick={()=>change('flipX',!config.flipX)}>Flip horizontally</button><button aria-pressed={!!config.flipY} onClick={()=>change('flipY',!config.flipY)}>Flip vertically</button></div>
 <details className="pc-headline-disclosure"><summary>Headline Overlay <small>Optional</small></summary><div className="pc-headline-options"><label>Headline text<input aria-label="Graphic headline" maxLength={120} value={config.headline||''} onChange={e=>change('headline',e.target.value)}/></label>
 <div className="pc-frequency"><label>Headline size<input type="number" min="12" max="160" value={config.headlineSize??48} onChange={e=>change('headlineSize',Math.max(12,Math.min(160,Number(e.target.value))))}/></label><label className="pc-colour-picker" title="Headline colour"><span aria-hidden="true">🎨</span><input aria-label="Headline colour" type="color" value={config.headlineColor||'#ffffff'} onChange={e=>change('headlineColor',e.target.value)}/></label></div>
 <div className="pc-frequency">{[['headlineX','Headline horizontal'],['headlineY','Headline vertical']].map(([key,label])=><label key={key}>{label} · {config[key]??50}%<input type="range" min="0" max="100" value={config[key]??50} onChange={e=>change(key,Number(e.target.value))}/></label>)}</div></div></details>
 {config.onScreenEffect?.startsWith('travel-')?<p className="pc-help">Travel controls the entrance and exit, overriding the separate image animations. Your saved in/out choices return when you choose another effect.</p>:<PlayoutBannerMotion title="Image animations" banner={{...config,visible:previewActive}} onChange={change} onPlay={onPlay}/>}
 {actions}
 <PlayoutImageEditor graphic graphicEntries={config.entries} ownerToken={ownerToken} picture={config.artwork} onChange={artwork=>onChange({...config,artwork})} onPrepare={asset=>onChange(selectGraphic(config,asset,normalizePlayoutSettings().graphics))}/>
 </>;
}
