import rawSongs from '../data/songs.json' with { type: 'json' };
import rawMugs from '../data/mugshots.json' with { type: 'json' };
import { buildCatalogue } from '../data/mugshot-catalogue.js';
import { artistArtwork, fallbackArtwork } from '../data/artistArtwork.js';
import { songArtwork } from '../data/songArtwork.js';
import { TRACKER_IMAGE, TRACKER_TITLE, TRACKER_DESCRIPTION } from '../tracker/lib/trackerBrand.js';

export const ORIGIN = 'https://www.santaradio.co.uk';
export const absolute = path => new URL(path, ORIGIN).href;
export const mugPhotoTermsPath = '/photo-usage-and-licensing';
export const mugPhotoLicense = absolute(mugPhotoTermsPath);
export const brandImage = '/images/santa-radio-logo.png';
export const shareImage = '/images/santa-radio-share-hero-v3.jpg';
export const shareImageAlt = 'Santa Radio — Christmas Music 24 hours a day. Listen Live. Santa wearing headphones against the snowy North Pole hero scene beneath the northern lights.';
export const sectionShareCards = {
  message: {
    image: '/images/free-santa-message-share-v1.jpg',
    imageAlt: 'Santa Radio — A free message from Santa? Download now. Santa wearing headphones and speaking into a microphone against the North Pole scene.',
    imageWidth: 1200, imageHeight: 630, imageType: 'image/jpeg',
  },
  mugs: {
    image: '/images/share/celebrity-mugshots-v1.jpg',
    imageAlt: 'Santa Radio Celebrity Mugshots logo — Famous faces. Festive mugs.',
    imageWidth: 1200, imageHeight: 630, imageType: 'image/jpeg',
  },
  music: {
    image: '/images/share/christmas-music-v1.jpg',
    imageAlt: 'Santa Radio The Music logo — Your favourite Christmas music. Explore songs and artists.',
    imageWidth: 1200, imageHeight: 630, imageType: 'image/jpeg',
  },
  apps: {
    image: '/images/share/santa-radio-apps-v1.jpg',
    imageAlt: 'Santa Radio The Apps logo — Take Christmas everywhere. Discover the free apps.',
    imageWidth: 1200, imageHeight: 630, imageType: 'image/jpeg',
  },
  tracker: {
    image: TRACKER_IMAGE,
    imageAlt: 'Santa Radio — Santa Tracker. Track Santa. The real Santa Radio Tracker map screen against the North Pole scene.',
    imageWidth: 1200, imageHeight: 630, imageType: 'image/jpeg',
  },
};
export const songPath = song => `/christmas-artist/${song.id}-${song.link}`;
export const mugPath = mug => `/mugshots/${mug.song}`;
// Confirmed identical artist, title, lyrics and video. Keep every historical URL.
export const duplicateRecordings = new Map([[233, 99], [345, 204]]);
export const songs = rawSongs.filter(s => !duplicateRecordings.has(s.id));
export const compareSongs = (a, b) =>
  a.artist.localeCompare(b.artist, 'en-GB', { sensitivity: 'base', numeric: true }) ||
  a.song.localeCompare(b.song, 'en-GB', { sensitivity: 'base', numeric: true });
export const songsByArtistAZ = [...songs].sort(compareSongs);
export function songNeighbours(song, order = songsByArtistAZ) {
  const index = order.findIndex(candidate => candidate.id === song?.id);
  return {
    previous: index > 0 ? order[index - 1] : null,
    next: index >= 0 && index < order.length - 1 ? order[index + 1] : null,
  };
}
export const { catalogue: mugs, aliases: mugAliases } = buildCatalogue(rawMugs);
export const songRedirects = new Map();
for (const song of rawSongs) {
  const target = rawSongs.find(s => s.id === duplicateRecordings.get(song.id)) || song;
  if (target !== song) songRedirects.set(songPath(song), songPath(target));
  for (const alias of song.aliases || []) {
    const path = `/christmas-artist/${alias}`;
    if (path !== songPath(target)) songRedirects.set(path, songPath(target));
  }
}
const groups = new Set(`Wham!|Waitresses|Train|Slade|Scouting For Girls|The Ronettes|Queen|Pogues|N Sync|Mud|Mel & Kim|The Jackson 5|Hanson|Freiheit|East 17|The Darkness|Coldplay|Backstreet Boys|ABBA|Band Aid|The Beach Boys|Boyz II Men|The Carpenters|Elmo & Patsy|Extreme|Girls Aloud|Glee Cast|Hot Chocolate|Relient K|Run-DMC|S Club 7|Spice Girls|The Wombles|Tom Petty & Heartbreakers|Squeeze|Shane MacGowan & Popes|The Band|Mitch Miller and The Gang|Bob B Soxx & Blue Jeans|Showaddywaddy|State of the Heart|The Mills Brothers|Saint Etienne|Gladys Knight & The Pips|Snap!|The Moonglows|The Seekers|The Flying Pickets|The Cadillacs|The Crystals|Bjorn Again|The Pointer Sisters|The Supremes|The Fireside Singers|Eurythmics|The Magnets|Frankie Goes to Hollywood|Boney M|Eternal|Hall & Oates|Il Divo|Pet Shop Boys|SWV|The Weather Girls|3T|The Futureheads|Goodies|Nat King Cole Trio|The Osmonds|Bananarama|Big Big Train|Def Leppard|Pentatonix|The Monkees|Jonas Brothers|Blossoms|Goo Goo Dolls|Little Mix|Bastille|Bon Jovi|A1|Showaddywaddy Band|Laurel and Hardy`.split('|'));
const characters = new Set(['Elsa and Anna', 'David Brent', 'Bo Selecta', 'Geraldine McQueen', 'Rizzo Gonzo', 'Miss Piggy', 'Father Christmas', 'Santa', 'UEFA Trophy', 'Paddington Bear']);
const soloPeople = new Set(`Shakin Stevens|Paul McCartney|Nat King Cole|Michael Buble|Mariah Carey|Lisa Hugo|Kylie Minogue|Kelly Clarkson|Jona Lewie|Jon Bon Jovi|Johnny Mathis|John Lennon|Greg Lake|Frank Sinatra|Elton John|Dido|Dean Martin|Darlene Love|Cliff Richard|Chris Rea|Chris De Burgh|Bruce Springsteen|Brenda Lee|Bing Crosby|Ariana Grande|Andy Williams|Aled Jones|Barbra Streisand|Bobby Vee|Craig Charles|Paul Potts|Dion|Luther Vandross|Sammy Davis Jr.|Elvis Presley|Stevie Nicks|Robbie Williams|Bob Rivers|Inna|John Denver|Johnny Cash|Jonathan Antoine|Alexander O' Neal|Carly Rae Jepsen|Charles Jenkins|Cruz Beckham|Matt Terry|Levi Roots|Sia|Engelbert Humperdinck|Gwen Stefani|Sabrina Claudio|Chris Kamara|Gary Barlow|Leona Lewis|George Ezra|Kevin Bacon|Lindsey Lohan|Cher|Sam Ryder|Freya Skye|Ed Sheeran`.split('|'));
for (const name of ['Wilson Phillips', 'Scottish Quest All Stars', 'Johnny Hates Jazz', 'Damage', 'Mungo Jerry', 'Right Said Fred', 'The Sherlocks', 'Chas & Dave']) groups.add(name);
for (const name of ['Wizzard', 'Darts', 'Barenaked Ladies', 'Paul McCartney & Wings']) groups.add(name);
soloPeople.add('Taylor Swift');
soloPeople.add('Eric Clapton');
const comedyGroups = new Set(['Laurel and Hardy', 'Chuckle Brothers', 'The Krankies']);
groups.delete('Laurel and Hardy');
const collaborations = {
  'Frank Sinatra & Cyndi Lauper': ['Frank Sinatra', 'Cyndi Lauper'],
  'Frank Sinatra and Dean Martin': ['Frank Sinatra', 'Dean Martin'],
  'Bonnie Raitt & Charles Brown': ['Bonnie Raitt', 'Charles Brown'],
  'Ronnie Spector & Darlene Love': ['Ronnie Spector', 'Darlene Love'],
  'Graham Parker & Nona Hendryx': ['Graham Parker', 'Nona Hendryx'],
  'Bing Crosby & Rosemary Clooney': ['Bing Crosby', 'Rosemary Clooney'],
  'Kelly Clarkson and Brett Eldredge': ['Kelly Clarkson', 'Brett Eldredge'],
  'Kelly Clarkson & Ariana Grande': ['Kelly Clarkson', 'Ariana Grande'],
  'Ed Sheeran & Elton John': ['Ed Sheeran', 'Elton John'],
  'Ella Fitzgerald & Louis Armstrong': ['Ella Fitzgerald', 'Louis Armstrong'],
  'Barenaked Ladies & Sarah McLachlan': ['Barenaked Ladies', 'Sarah McLachlan'],
};
const entityId = name => `${ORIGIN}/#performer-${encodeURIComponent(name.toLowerCase())}`;
// Music-only evidence decisions: docs/editorial/music-credit-verification.md.
// Do not change photo-subject classification or rewrite supplied catalogue credits.
const verifiedMusicCredits = {
  'Tom Jones & Cerys Matthews': [['Person', 'Tom Jones'], ['Person', 'Cerys Matthews']],
  'Madison Fayre': [['MusicGroup', 'Madison Fayre']],
  'X-mas Donkey & The Glittering Balls': [['MusicGroup', 'X-mas Donkey & The Glittering Balls']],
  'Paul Burling & Joseph Bell': [['Person', 'Paul Burling'], ['Person', 'Joseph Bell']],
  'Peter Lemongello': [['Person', 'Peter Lemongello']],
  'Kate Grom': [['Person', 'Kate Grom']],
  'Nicholas Wells': [['Person', 'Nicholas Wells']],
  'Kate Neve': [['Person', 'Kate Neve']],
  'Trent Cokley': [['Person', 'Trent Cokley']],
};
export function identity(name, biography = '', role = '') {
  if (name === 'Steve Bracknall') return null;
  if (characters.has(name) || /waxwork|fictional character|impersonat|trophy/i.test(role)) return null;
  if (comedyGroups.has(name)) return { '@type': 'PerformingGroup', '@id': entityId(name), name };
  if (groups.has(name)) return { '@type': 'MusicGroup', '@id': entityId(name), name };
  if (soloPeople.has(name)) return { '@type': 'Person', '@id': entityId(name), name };
  if (/&| and |^Lee-and|^Raven,/i.test(name)) return null;
  // Only classify from explicit existing biographical/role evidence.
  if (/^[^.!?]{0,100}\b(?:is|was|are|were)\s+(?:an?\s+)?(?:(?:British|American|English|Scottish|Irish|Swedish|German|Australian|vocal|pop|rock|folk|musical|soul|instrumental)\s+){0,4}(?:band|group|orchestra|ensemble|duo|trio)\b/i.test(biography))
    return { '@type': 'MusicGroup', '@id': entityId(name), name };
  if (/\b(singer|songwriter|actor|actress|presenter|comedian|musician|footballer|dancer|athlete|journalist|chef|politician|author|broadcaster|producer|artist|performer|DJ|cricketer|host|manager)\b/i.test(role) ||
      /^[^.!?]{0,120}\b(?:is|was)\b[^.!?]{0,65}\b(?:singer|songwriter|actor|actress|musician|composer|rapper|performer|pianist)\b/i.test(biography))
    return { '@type': 'Person', '@id': entityId(name), name };
  return null;
}
export function performers(song) {
  if (verifiedMusicCredits[song.artist]) return verifiedMusicCredits[song.artist].map(([type, name]) => ({ '@type': type, '@id': entityId(name), name }));
  if (collaborations[song.artist]) return collaborations[song.artist].map(name => ({ '@type': groups.has(name) ? 'MusicGroup' : 'Person', '@id': entityId(name), name }));
  const entity = identity(song.artist, song.info);
  return entity ? [entity] : [];
}
export function artworkAlt(song) {
  if (songArtwork(song) === fallbackArtwork) return 'Santa Radio branded artwork: Santa with music notes';
  if (songArtwork(song) !== artistArtwork(song.artist)) return `Illustrated artwork for ${song.song} by ${song.artist}`;
  if (song.artist === 'Frankie Goes to Hollywood') return 'Illustration of Holly Johnson, singer with Frankie Goes to Hollywood';
  return `${song.artist} illustrated artwork`;
}
export const songDescription = song => `Explore “${song.song}” by ${song.artist} on Santa Radio. Discover the artist’s story${song.youtube ? ' and watch the video' : ''}.`;
export function performanceKind(song) {
  if (characters.has(song.artist)) return 'Character performance';
  if (verifiedMusicCredits[song.artist]) {
    const credits = verifiedMusicCredits[song.artist];
    return credits.length > 1 ? 'Collaboration' : credits[0][0] === 'MusicGroup' ? 'Music group' : 'Individual performer';
  }
  if (collaborations[song.artist]) return 'Collaboration';
  const entity = identity(song.artist, song.info);
  return entity?.['@type'] === 'MusicGroup' ? 'Music group' : entity?.['@type'] === 'Person' ? 'Individual performer' : 'Catalogue performer credit';
}
export const mugDescription = mug => mug.kind === 'feature' ? 'Meet the Legendary Mug and discover its travels around the country with Ecurb the Elf, collecting genuine celebrity photographs for Santa Radio.' : `${mug.artist}${mug.link ? ` (${mug.link})` : ''}, pictured with a Santa Radio mug. View the photograph${mug.credit ? `, credited to ${mug.credit}` : ''}, and biography.`;
export function mugImageAlt(mug) {
  if (mug.kind === 'feature') return 'The Santa Radio Legendary Mug on a festive plinth with Christmas lights';
  if (mug.artist === 'Steve Bracknall') return 'Chris McClure as Steve Bracknall with a Santa Radio mug';
  return `${mug.artist} with a Santa Radio mug`;
}
export const identityGraph = [
  { '@type': 'Organization', '@id': `${ORIGIN}/#organization`, name: 'Santa Radio', url: `${ORIGIN}/`, logo: { '@type': 'ImageObject', url: absolute(brandImage), width: 827, height: 190 } },
  { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, name: 'Santa Radio', url: `${ORIGIN}/`, inLanguage: 'en-GB', publisher: { '@id': `${ORIGIN}/#organization` } },
];
export function pageMetadata({ path, title, description, image = shareImage, imageAlt = image === shareImage ? shareImageAlt : 'Santa Radio', imageWidth = image === shareImage ? 1200 : undefined, imageHeight = image === shareImage ? 630 : undefined, imageType = image === shareImage ? 'image/jpeg' : undefined, imageLicense, socialCard, crumbs = [], nodes = [], collection = false, noindex = false }) {
  const url = absolute(path);
  const dimensions = imageWidth && imageHeight ? { width: imageWidth, height: imageHeight } : {};
  return { path, title, description, image: absolute(image), imageAlt, imageWidth, imageHeight, imageType, url, noindex, ...(socialCard?{...socialCard,image:absolute(socialCard.image)}:{}), graph: [
    ...identityGraph,
    { '@type': collection ? 'CollectionPage' : 'WebPage', '@id': `${url}#webpage`, url, name: title, description, inLanguage: 'en-GB', isPartOf: { '@id': `${ORIGIN}/#website` }, publisher: { '@id': `${ORIGIN}/#organization` }, primaryImageOfPage: { '@id': `${url}#image` }, ...(nodes[0] ? { mainEntity: { '@id': nodes[0]['@id'] } } : {}) },
    { '@type': 'ImageObject', '@id': `${url}#image`, contentUrl: absolute(image), url: absolute(image), caption: imageAlt, description: imageAlt, ...(imageType ? { encodingFormat: imageType } : {}), ...dimensions, ...(imageLicense ? { license: imageLicense } : {}) },
    ...(crumbs.length ? [{ '@type': 'BreadcrumbList', '@id': `${url}#breadcrumbs`, itemListElement: crumbs.map(([name, link], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(link) })) }] : []),
    ...nodes,
  ] };
}
export function homeMetadata() {
  return pageMetadata({
    path: '/',
    title: 'Santa Radio | Christmas Radio & Online Christmas Music',
    description: 'Listen to Santa Radio—100% Christmas music, hosted by Santa, 24/7. Enjoy festive favourites and create free personalised Santa messages for your little ones.',
  });
}

export const messageBreadcrumbs = [['Home', '/'], ['Santa Message', '/free-santa-message']];

export function messageMetadata() {
  return pageMetadata({
    path: '/free-santa-message',
    title: 'Free Personalised Santa Message (MP4 Video & MP3) | Santa Radio',
    description: 'Create a free personalised message from Santa with your child’s name. Choose a recorded name, preview your personalised Christmas video and download the MP4 or audio-only MP3.',
    ...sectionShareCards.message,
    crumbs: messageBreadcrumbs,
  });
}

export const appsBreadcrumbs = [['Home', '/'], ['Apps', '/apps']];

export function appsMetadata(apps) {
  const url = absolute('/apps');
  return pageMetadata({
    path: '/apps',
    title: 'Christmas Apps — App Store Downloads | Santa Radio',
    description: 'Discover Santa Radio’s Christmas apps: festive radio, Santa messages, games and a year-round Santa Tracker. Find downloads for your supported devices.',
    ...sectionShareCards.apps,
    collection: true,
    crumbs: appsBreadcrumbs,
    // Third-party store ratings are not eligible first-party reviews.
    // Retain catalogue-only markup without app offers or aggregate ratings.
    nodes: [{
      '@type': 'ItemList',
      '@id': `${url}#list`,
      name: 'Santa Radio Christmas apps',
      numberOfItems: apps.length,
      itemListElement: apps.map((app, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: app.title,
        url: `${url}#${app.id}`,
        description: (app.subtitle || app.alt).replace(/\s+/g, ' ').trim(),
        image: absolute(app.image),
      })),
    }],
  });
}
export function songMetadata(song) {
  const path = songPath(song), url = absolute(path), artist = performers(song);
  return pageMetadata({ path, title: `${song.song} — ${song.artist} | Santa Radio`, description: songDescription(song), image: songArtwork(song), imageAlt: artworkAlt(song), socialCard: sectionShareCards.music,
    crumbs: [['Home', '/'], ['Christmas Music', '/christmas-music'], [`${song.song} — ${song.artist}`, path]],
    nodes: [{ '@type': 'MusicRecording', '@id': `${url}#recording`, name: song.song, url, description: songDescription(song), creditText: `Catalogue performer credit: ${song.artist}`, ...(artist.length ? { byArtist: artist } : {}), image: { '@id': `${url}#image` } }] });
}
export function mugMetadata(mug) {
  const path = mugPath(mug), url = absolute(path);
  const entities = mug.kind === 'feature' ? [] : mug.artist === 'Matt Edmondson & Mollie King'
    ? ['Matt Edmondson', 'Mollie King'].map(name => ({ '@type': 'Person', '@id': entityId(name), name }))
    : mug.artist === 'Steve Bracknall'
      ? [{ '@type': 'Character', '@id': `${ORIGIN}/#character-steve-bracknall`, name: mug.artist, description: mug.info }]
      : [identity(mug.artist, mug.info, mug.link)].filter(Boolean);
  const subject = entities.length === 1 ? entities[0] : entities;
  return pageMetadata({ path, title: `${mug.artist} — Mug Photo | Santa Radio`, description: mugDescription(mug), image: mug.image, imageAlt: mugImageAlt(mug), imageLicense: mugPhotoLicense, socialCard: sectionShareCards.mugs,
    crumbs: [['Home', '/'], ['Mug Shots', '/mugshots/all'], [mug.artist, path]],
    nodes: [
      { '@type': 'ImageObject', '@id': `${url}#photograph`, contentUrl: absolute(mug.image), license: mugPhotoLicense, caption: mugImageAlt(mug), ...(mug.credit ? { creditText: `Photo credit: ${mug.credit}` } : {}), ...(entities.length ? { about: subject } : {}) },
      ...entities,
    ] });
}
export function collectionMetadata(kind) {
  const music = kind === 'music', rows = music ? songs : [...mugs].sort((a, b) => a.artist.localeCompare(b.artist, 'en-GB'));
  const path = music ? '/christmas-music' : '/mugshots/all';
  return pageMetadata({ path, title: music ? 'Christmas Songs & Artists — Santa Radio' : 'Celebrity Mug Photos — Santa Radio',
    description: music ? `Find Christmas songs and artists in Santa Radio’s catalogue of ${songs.length} recordings. Explore festive favourites, music videos and artist stories.` : `Who’s holding a Santa Radio mug? Browse ${mugs.length} celebrity mug photos, from singers and actors to TV favourites, with biographies and photo credits.`,
    ...(music ? sectionShareCards.music : sectionShareCards.mugs),
    collection: true, crumbs: [['Home', '/'], [music ? 'Christmas Music' : 'Mug Shots', path]],
    nodes: [{ '@type': 'ItemList', '@id': `${absolute(path)}#list`, numberOfItems: rows.length, itemListElement: rows.map((row, i) => ({ '@type': 'ListItem', position: i + 1, name: music ? `${row.song} — ${row.artist}` : row.artist, url: absolute(music ? songPath(row) : mugPath(row)) })) }] });
}
export const trackerQuestions = [
  ['Can I track Santa all year round?', 'Yes. Santa Radio’s free Santa Tracker is open all year. Follow Santa’s holiday adventures, route-research trips and North Pole preparations, then join his estimated Christmas Eve journey around the world.'],
  ['How do I use the Santa Tracker map?', 'Open the map on your phone, tablet or computer to see Santa’s current seasonal adventure. Explore the Christmas Eve route and its stops, check the countdown to departure, and listen to Santa Radio while you follow along.'],
  ['Is the Santa Tracker free?', 'Yes. You can use the web tracker without paying or creating an account. Santa Radio’s Christmas music is also free to listen to.'],
  ['When does the Santa Tracker start?', 'The estimated route has 290 stops in 2026 and expands to 350 stops for Christmas 2027. Deliveries begin in Kiritimati at 10:00 UTC on 24 December and finish in Honolulu, Hawaii, at 11:20 UTC on 25 December. This is Santa Radio’s itinerary using real coordinates and time zones, not verified live tracking. The countdown is to Santa’s departure, not Christmas midnight or his arrival at your home.'],
  ['Where is Santa now?', 'The updating map follows Santa’s seasonal travels separately from the estimated Christmas Eve delivery route. Santa is on holiday from 2 January through 9 November. From 10 November through 22 December he makes quick route-research trips, returning to the North Pole between trips to prepare for Christmas Eve. Final preparations start on 23 December.'],
  ['Is this real GPS tracking?', 'No. This is an independent festive experience created by Santa Radio, not GPS tracking or an official location feed. Santa does not allow real time tracking. The route, arrival times, gifts, distance and speed are playful estimates.'],
  ['Whose local time is displayed?', 'The route clock belongs to the displayed stop’s representative location, not the visitor’s time zone. Broad regions can contain several time zones. Holiday postcard clocks are approximate.'],
  ['What happens after Christmas Day?', 'After deliveries finish at 11:20 UTC on Christmas Day, Santa rests at his North Pole grotto. From 6pm on 31 December until 3am on 1 January, he celebrates New Year’s Eve on a party tour of cities around the world. He then returns to his North Pole grotto for the rest of New Year’s Day. Holiday travels resume on 2 January.'],
  ['Can I listen while tracking Santa?', 'Yes. Use the Santa Radio player while exploring the map, or browse our Christmas music catalogue.'],
];
export function trackerMetadata() {
  return pageMetadata({ path: '/santa-tracker', title: TRACKER_TITLE,
    description: TRACKER_DESCRIPTION,
    ...sectionShareCards.tracker,
    crumbs: [['Home', '/'], ['Santa Tracker', '/santa-tracker']] });
}
