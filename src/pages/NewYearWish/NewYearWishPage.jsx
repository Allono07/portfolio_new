import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { wishData } from './wishData.js';
import { applyWishMetadata } from './wishMetadata.js';
import useReducedMotion from '../../hooks/useReducedMotion.js';
import './newYearWish.css';

const PETAL_COLORS = ['#f4a7b9', '#f9cdd7', '#e9c496', '#f2849e', '#fde2e8'];
const SPARK_COLORS = ['#e11d48', '#f59e0b', '#fb7185', '#fde68a', '#fda4af'];

function RomanticAtmosphere({ paused, burstSignal }) {
  const canvasRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const stateRef = useRef({
    petals: [],
    sparks: [],
    lastBurstId: 0,
    pointerX: 0.5,
    pointerY: 0.35,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seedPetals = () => {
      const count = width < 640 ? 22 : 38;
      stateRef.current.petals = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 4 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 14,
        vy: 14 + Math.random() * 20,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.8 + Math.random() * 1.1,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.2,
        alpha: 0.25 + Math.random() * 0.45,
        color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
      }));
    };

    resize();
    seedPetals();

    const onResize = () => {
      resize();
      if (stateRef.current.petals.length === 0) seedPetals();
    };

    const onPointerMove = (event) => {
      stateRef.current.pointerX = event.clientX / Math.max(width, 1);
      stateRef.current.pointerY = event.clientY / Math.max(height, 1);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const drawBokeh = () => {
      const { pointerX, pointerY } = stateRef.current;
      const offsetX = (pointerX - 0.5) * 24;
      const offsetY = (pointerY - 0.5) * 18;
      const orbs = [
        { x: width * 0.22 + offsetX * 0.6, y: height * 0.2 + offsetY * 0.6, r: 180, color: 'rgba(244, 114, 146, 0.11)' },
        { x: width * 0.78 - offsetX * 0.8, y: height * 0.28 + offsetY * 0.4, r: 220, color: 'rgba(245, 194, 132, 0.12)' },
        { x: width * 0.5 + offsetX * 0.3, y: height * 0.75 - offsetY * 0.5, r: 240, color: 'rgba(225, 29, 72, 0.06)' },
      ];
      for (const orb of orbs) {
        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        grad.addColorStop(0, orb.color);
        grad.addColorStop(1, 'rgba(255, 249, 250, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const spawnBurst = (originX, originY, count) => {
      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
        const speed = 130 + Math.random() * 290;
        stateRef.current.sparks.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 3 + Math.random() * 5,
          life: 0,
          maxLife: 1.6 + Math.random() * 1.4,
          color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
          isHeart: Math.random() < 0.28,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 6,
        });
      }
    };

    const drawHeart = (x, y, size, rot, color, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      const s = size * 0.55;
      ctx.moveTo(0, s * 0.65);
      ctx.bezierCurveTo(-s * 1.6, -s * 0.4, -s * 0.8, -s * 1.7, 0, -s * 0.65);
      ctx.bezierCurveTo(s * 0.8, -s * 1.7, s * 1.6, -s * 0.4, 0, s * 0.65);
      ctx.fill();
      ctx.restore();
    };

    const frame = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      drawBokeh();

      const active = !paused && !reducedMotion;

      if (stateRef.current.lastBurstId !== burstSignal.id) {
        stateRef.current.lastBurstId = burstSignal.id;
        if (burstSignal.id > 0 && !reducedMotion) {
          const cx = burstSignal.x ?? width * 0.5;
          const cy = burstSignal.y ?? height * 0.42;
          spawnBurst(cx, cy, 48);
          if (burstSignal.grand) {
            spawnBurst(width * 0.28, height * 0.34, 28);
            spawnBurst(width * 0.72, height * 0.34, 28);
          }
        }
      }

      for (const petal of stateRef.current.petals) {
        if (active) {
          petal.swayPhase += petal.swaySpeed * dt;
          petal.x += (petal.vx + Math.sin(petal.swayPhase) * 16) * dt;
          petal.y += petal.vy * dt;
          petal.rot += petal.rotSpeed * dt;
          if (petal.y > height + 20) {
            petal.y = -20;
            petal.x = Math.random() * width;
          }
          if (petal.x < -20) petal.x = width + 20;
          if (petal.x > width + 20) petal.x = -20;
        }
        ctx.save();
        ctx.translate(petal.x, petal.y);
        ctx.rotate(petal.rot);
        ctx.globalAlpha = petal.alpha;
        ctx.fillStyle = petal.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, petal.r, petal.r * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const nextSparks = [];
      for (const spark of stateRef.current.sparks) {
        spark.life += dt;
        if (spark.life >= spark.maxLife) continue;
        spark.vy += 260 * dt;
        spark.vx *= Math.exp(-1.1 * dt);
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.rot += spark.rotSpeed * dt;
        const alpha = Math.max(0, 1 - spark.life / spark.maxLife);
        if (spark.isHeart) {
          drawHeart(spark.x, spark.y, spark.size * 1.4, spark.rot, spark.color, alpha);
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = spark.color;
          ctx.beginPath();
          ctx.arc(spark.x, spark.y, spark.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        nextSparks.push(spark);
      }
      stateRef.current.sparks = nextSparks;

      if (active || stateRef.current.sparks.length > 0) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    if (paused || reducedMotion) {
      ctx.clearRect(0, 0, width, height);
      drawBokeh();
      for (const petal of stateRef.current.petals) {
        ctx.save();
        ctx.translate(petal.x, petal.y);
        ctx.rotate(petal.rot);
        ctx.globalAlpha = petal.alpha * 0.7;
        ctx.fillStyle = petal.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, petal.r, petal.r * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      rafId = window.requestAnimationFrame(frame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [paused, reducedMotion, burstSignal]);

  return <canvas ref={canvasRef} className="nyw-canvas" aria-hidden="true" />;
}

function PhotoImage({ photo, index }) {
  if (photo.imageUrl) {
    return <img src={photo.imageUrl} alt={photo.alt} loading="lazy" />;
  }
  return (
    <div className="nyw-placeholder" role="img" aria-label={photo.alt}>
      <svg className="nyw-placeholder-art" viewBox="0 0 160 110" aria-hidden="true">
        <defs>
          <radialGradient id={`nyw-glow-${index}`} cx="50%" cy="42%" r="55%">
            <stop offset="0%" stopColor="#fde68a" stopOpacity="0.6" />
            <stop offset="55%" stopColor="#fda4af" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#fff1f4" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="160" height="110" fill={`url(#nyw-glow-${index})`} />
        <circle cx="80" cy="48" r="24" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
        <circle cx="80" cy="48" r="36" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 4" />
        <path
          d="M80 60 C68 50, 62 42, 68 35 C72 30, 78 32, 80 37 C82 32, 88 30, 92 35 C98 42, 92 50, 80 60 Z"
          fill="currentColor"
          fillOpacity="0.72"
        />
      </svg>
      <small>Add your photo</small>
    </div>
  );
}

function PhotoLightbox({ photos, index, onClose, onChange }) {
  const dialogRef = useRef(null);
  const open = index !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onChange(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onChange(-1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Fallback light-dismiss for browsers without `closedby="any"` (e.g., Safari)
    let cleanupOutside = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (event) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onPointerDown = (event) => {
        pressedOutside = outside(event);
      };
      const onPointerUp = (event) => {
        if (pressedOutside && outside(event)) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupOutside = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      cleanupOutside?.();
    };
  }, [open, onChange]);

  const photo = open ? photos[index] : null;

  return (
    <dialog
      ref={dialogRef}
      className="nyw-dialog"
      closedby="any"
      aria-labelledby="nyw-dialog-title"
      onClose={onClose}
    >
      {photo && (
        <div className="nyw-modal-card">
          <button
            type="button"
            className="nyw-close"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close memory"
            autoFocus
          >
            ×
          </button>
          <div className="nyw-modal-media">
            <PhotoImage photo={photo} index={index} />
          </div>
          <div className="nyw-modal-body">
            <p className="nyw-modal-meta">
              <span>Memory {String(index + 1).padStart(2, '0')} of {String(photos.length).padStart(2, '0')}</span>
              <span>·</span>
              <span>{photo.date}</span>
            </p>
            <h1 id="nyw-dialog-title">{photo.caption}</h1>
            <p>{photo.memoryNote}</p>
            <div className="nyw-modal-nav">
              <button type="button" onClick={() => onChange(-1)}>
                ← Previous
              </button>
              <button type="button" onClick={() => onChange(1)}>
                Next →
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

export default function NewYearWishPage() {
  const location = useLocation();
  const queryName = new URLSearchParams(location.search).get('name');
  const pathName = location.pathname.startsWith('/newyear=') ? location.pathname.slice('/newyear='.length) : '';
  const displayName = queryName || pathName || wishData.name;
  const reducedMotion = useReducedMotion();

  const [active, setActive] = useState(null);
  const [celebrating, setCelebrating] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sparksSent, setSparksSent] = useState(0);
  const [burstSignal, setBurstSignal] = useState({ id: 0, x: null, y: null, grand: false });

  useEffect(() => {
    applyWishMetadata({ name: displayName, year: wishData.year, romantic: true });
  }, [displayName]);

  useEffect(() => {
    if (!celebrating) return undefined;
    const timeout = window.setTimeout(() => setCelebrating(false), 3200);
    return () => window.clearTimeout(timeout);
  }, [celebrating]);

  const cycle = useCallback(
    (step) => {
      setActive((current) => {
        if (current === null) return 0;
        return (current + step + wishData.photos.length) % wishData.photos.length;
      });
    },
    []
  );

  const triggerCelebration = (event, grand = true) => {
    const rect = event?.currentTarget?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth * 0.5;
    const y = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.4;
    setCelebrating(true);
    setSparksSent((count) => count + 1);
    setBurstSignal((prev) => ({ id: prev.id + 1, x, y, grand }));
  };

  return (
    <main className={`nyw-page${celebrating ? ' is-celebrating' : ''}`}>
      <RomanticAtmosphere paused={paused} burstSignal={burstSignal} />

      <div className="nyw-wrap">
        <div className="nyw-topbar">
          <span className="nyw-year">Keepsake Edition · {wishData.year}</span>
          {!reducedMotion && (
            <button
              type="button"
              className="nyw-ambience-toggle"
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? 'Play petals' : 'Pause petals'}
            </button>
          )}
        </div>

        <header className="nyw-hero">
          <div className="nyw-crest" aria-hidden="true">
            <svg viewBox="0 0 88 88" className="nyw-crest-svg">
              <circle cx="44" cy="44" r="40" className="nyw-crest-ring" />
              <circle cx="44" cy="44" r="32" className="nyw-crest-ring-inner" />
              <path
                className="nyw-crest-heart"
                d="M44 58 C31 48, 25 40, 31 32.5 C35 27.5, 41.5 29.5, 44 35 C46.5 29.5, 53 27.5, 57 32.5 C63 40, 57 48, 44 58 Z"
              />
            </svg>
          </div>

          <p className="nyw-eyebrow">A New Year note</p>
          <h1>
            Happy New Year,
            <br />
            <em>{displayName}</em>
          </h1>
          <p className="nyw-subtitle">{wishData.subtitle}</p>

          <div className="nyw-hero-actions">
            <button
              type="button"
              className="nyw-button"
              onClick={(event) => triggerCelebration(event, true)}
            >
              Celebrate {wishData.year} <span aria-hidden="true">♡</span>
            </button>
            <a className="nyw-secondary-link" href="#nyw-letter">
              Read your letter <span aria-hidden="true">↓</span>
            </a>
          </div>

          <div className="nyw-status-line" aria-live="polite">
            {celebrating
              ? `Sending warm wishes into ${wishData.year}…`
              : sparksSent > 0
                ? `${sparksSent} ${sparksSent === 1 ? 'spark' : 'sparks'} sent for ${wishData.year}`
                : ''}
          </div>
        </header>

        <section className="nyw-memories" aria-labelledby="nyw-memories-title">
          <div className="nyw-section-title">
            <p className="nyw-eyebrow">Little pieces of us</p>
            <h2 id="nyw-memories-title">Memories I’m taking with me</h2>
          </div>

          <div className="nyw-grid">
            {wishData.photos.map((photo, index) => (
              <button
                type="button"
                className="nyw-tile"
                key={photo.id}
                onClick={() => setActive(index)}
                aria-label={`View memory ${index + 1}: ${photo.caption}`}
              >
                <span className="nyw-tile-frame">
                  <PhotoImage photo={photo} index={index} />
                  <span className="nyw-tile-index" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </span>
                <span className="nyw-tile-caption">
                  <strong>{photo.caption}</strong>
                  <small>{photo.date}</small>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section id="nyw-letter" className="nyw-letter" aria-labelledby="nyw-letter-title">
          <div className="nyw-wax-seal" aria-hidden="true">
            <span>{wishData.year}</span>
          </div>
          <p className="nyw-eyebrow">For the year ahead</p>
          <h2 id="nyw-letter-title">{wishData.headline}</h2>
          <div className="nyw-letter-copy">
            {wishData.letter.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <p className="nyw-signature">
            {wishData.signature} <span aria-hidden="true">♥</span>
          </p>
          <div className="nyw-letter-footer">
            <button
              type="button"
              className="nyw-spark-btn"
              onClick={(event) => triggerCelebration(event, false)}
            >
              Send a spark <span aria-hidden="true">✦</span>
            </button>
          </div>
        </section>

        <footer className="nyw-footer">
          Made with love, for you <span aria-hidden="true">♡</span>
        </footer>
      </div>

      <PhotoLightbox
        photos={wishData.photos}
        index={active}
        onClose={() => setActive(null)}
        onChange={cycle}
      />
    </main>
  );
}
