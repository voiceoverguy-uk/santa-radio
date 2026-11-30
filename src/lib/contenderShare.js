export function contenderShareUrl(entry) {
  const id = encodeURIComponent(entry.id);
  const anchor = encodeURIComponent(entry.anchor || entry.id);
  return `https://www.santaradio.co.uk/christmas-contenders${entry.mode === 'demo' ? '' : `?song=${id}`}#${anchor}`;
}
export function contenderShareMetadata(entry, image=entry.artwork) {
  const url=new URL(contenderShareUrl(entry));url.hash='';
  return {url:url.toString(),title:`${entry.artist} — ${entry.title} | Christmas Contenders`,
    description:`Listen to “${entry.title}” by ${entry.artist} and vote for their song on Santa Radio’s Christmas Contenders. Share it and help them earn a place on our Christmas playlist.`,
    image:new URL(image || '/contenders/christmas-contenders-logo.webp','https://www.santaradio.co.uk').toString(),
    imageAlt:`${entry.artist} — ${entry.title}`,type:'website',graph:[]};
}
