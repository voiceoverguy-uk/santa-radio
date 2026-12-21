import { useEffect, useState } from 'react';
import { fallbackArtwork } from '../data/artistArtwork.js';
import { songArtworkCandidates } from '../data/songArtwork.js';
import { useCatalogueArtwork } from '../hooks/useCatalogueArtwork.js';
import { countdownCandidates, countdownLabel } from '../lib/countdownArtwork.js';
import { useCountdownDay } from '../hooks/useCountdownDay.js';
import { artworkAlt } from '../seo/catalogue.js';

const fallbackAlt = 'Santa Radio branded artwork: Santa with music notes';

export default function SongArtwork({ song, alt, onError, ...imageProps }) {
  const artworkSong = song || { artist: '' };
  const managed = useCatalogueArtwork();
  const day = useCountdownDay();
  const paths = songArtworkCandidates(artworkSong, undefined, managed);
  const candidates = countdownCandidates(paths, fallbackArtwork, day, managed.countdown);
  const signature = [
    artworkSong.id ?? '',
    artworkSong.song ?? '',
    artworkSong.artist ?? '',
    candidates.join('\u0000'),
  ].join('\u0001');
  const [position, setPosition] = useState({ signature, index: 0 });
  const index = position.signature === signature ? position.index : 0;
  const src = candidates[index] || fallbackArtwork;
  const defaultAlt = src.startsWith('/artist-artwork/upload-')
    ? `Artwork for ${artworkSong.song ? artworkSong.song + ' by ' : ''}${artworkSong.artist}`
    : artworkAlt(artworkSong);

  useEffect(() => {
    setPosition({ signature, index: 0 });
  }, [signature]);

  return (
    <img
      {...imageProps}
      src={src}
      alt={day && !paths.includes(src) ? countdownLabel(day) : src === fallbackArtwork ? fallbackAlt : index === 0 || src.startsWith('/artist-artwork/upload-')
        ? (alt || defaultAlt) : artworkAlt({ artist: artworkSong.artist })}
      onError={event => {
        onError?.(event);
        setPosition(current => {
          if (current.signature !== signature || index >= candidates.length - 1) return current;
          return { signature, index: index + 1 };
        });
      }}
    />
  );
}
