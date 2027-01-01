import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { wishData } from './wishData.js';
import './newYearWish.css';

function PhotoLightbox({ photos, index, onClose, onChange }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') onChange(1);
      if (event.key === 'ArrowLeft') onChange(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onChange]);
  const photo = photos[index];
  return <div className="nyw-modal" role="dialog" aria-modal="true" aria-label="Photo memory" onClick={onClose}>
    <div className="nyw-modal-card" onClick={(event) => event.stopPropagation()}>
      <button className="nyw-close" onClick={onClose} aria-label="Close photo">×</button>
      <PhotoImage photo={photo} />
      <h2>{photo.caption}</h2><p>{photo.memoryNote}</p><small>{photo.date}</small>
      <div className="nyw-modal-nav"><button onClick={() => onChange(-1)}>← Previous</button><button onClick={() => onChange(1)}>Next →</button></div>
    </div>
  </div>;
}

function PhotoImage({ photo }) {
  return photo.imageUrl ? <img src={photo.imageUrl} alt={photo.alt} /> : <div className="nyw-placeholder" role="img" aria-label={photo.alt}><span>♡</span><small>Add your photo</small></div>;
}

export default function NewYearWishPage() {
  const location = useLocation();
  const queryName = new URLSearchParams(location.search).get('name');
  const pathName = location.pathname.startsWith('/newyear=') ? location.pathname.slice('/newyear='.length) : '';
  const displayName = queryName || pathName || wishData.name;
  const [active, setActive] = useState(null);
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!celebrating) return undefined;
    const timeout = window.setTimeout(() => setCelebrating(false), 3500);
    return () => window.clearTimeout(timeout);
  }, [celebrating]);
  const cycle = (step) => setActive((current) => (current + step + wishData.photos.length) % wishData.photos.length);
  return <main className={`nyw-page${celebrating ? ' is-celebrating' : ''}`}>
    <div className="nyw-wrap">
      <header className="nyw-hero"><div className="nyw-year">A little note for {wishData.year}</div><span className="nyw-heart" aria-hidden="true">♥</span><p className="nyw-eyebrow">A little New Year note</p><h1>Happy New Year,<br /><em>{displayName}</em></h1><p className="nyw-subtitle">{wishData.subtitle}</p><button className="nyw-button" onClick={() => setCelebrating(true)}>Celebrate <span aria-hidden="true">♡</span></button></header>
      <section className="nyw-memories"><div className="nyw-section-title"><p className="nyw-eyebrow">Little pieces of us</p><h2>Memories I’m taking with me</h2></div><div className="nyw-grid">{wishData.photos.map((photo, index) => <button className="nyw-tile" key={photo.id} onClick={() => setActive(index)} aria-label={`View memory: ${photo.caption}`}><PhotoImage photo={photo} /><span className="nyw-tile-caption"><strong>{photo.caption}</strong><small>{photo.date}</small></span></button>)}</div></section>
      <section className="nyw-letter"><span className="nyw-letter-mark" aria-hidden="true">“</span><p className="nyw-eyebrow">For the year ahead</p><h2>{wishData.headline}</h2>{wishData.letter.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}<p className="nyw-signature">{wishData.signature} <span>♥</span></p></section>
      <footer className="nyw-footer">Made with love, for you <span>♡</span></footer>
    </div>
    {celebrating && <div className="nyw-confetti" aria-hidden="true">♥　♡　♥　♡　♥　♡</div>}
    {active !== null && <PhotoLightbox photos={wishData.photos} index={active} onClose={() => setActive(null)} onChange={cycle} />}
  </main>;
}
