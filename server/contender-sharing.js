import { season } from './contender-schedule.js';
import { databasePool } from './contenders-database.js';
import { contenderShareMetadata } from '../src/lib/contenderShare.js';
import display from '../src/lib/contender-display.json' with {type:'json'};
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function contenderShareEntry(id,pool=databasePool()) {
  if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id || ''))return null;
  const {competitionId} = await season(pool);
  return (await pool.query(`SELECT id,artist,title,artwork FROM christmas_contenders_entries WHERE competition=$1 AND id=$2 AND mode='live' AND approved`,[competitionId,id])).rows[0] || null;
}
export function contenderShareHtml(html,entry) {
  const m=contenderShareMetadata(entry,display.artwork[entry.artwork] || entry.artwork);
  // Replace the generic social tags, including its image dimensions/type.
  const clean=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'')
    .replace(/<meta\b[^>]*(?:name|property)=["'](?:description|og:(?:title|description|url|type|image(?::[^"']*)?)|twitter:(?:title|description|image(?::[^"']*)?))["'][^>]*>/gi,'')
    .replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'');
  const tags=`<title>${escape(m.title)}</title><link rel="canonical" href="${escape(m.url)}"><meta name="description" content="${escape(m.description)}">`+
    Object.entries({'og:title':m.title,'og:description':m.description,'og:url':m.url,'og:type':m.type,'og:image':m.image,'og:image:alt':m.imageAlt}).map(([name,value])=>`<meta property="${name}" content="${escape(value)}">`).join('')+
    Object.entries({'twitter:title':m.title,'twitter:description':m.description,'twitter:image':m.image,'twitter:image:alt':m.imageAlt}).map(([name,value])=>`<meta name="${name}" content="${escape(value)}">`).join('');
  return clean.replace('</head>',tags.replace(/<(title|link|meta)\b/g, '<$1 data-rh="true"')+'</head>');
}
