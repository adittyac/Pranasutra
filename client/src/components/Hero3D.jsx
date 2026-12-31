import { useEffect, useRef, useState } from 'react';

const SCENES = [
  {
    src: '/hero-diya.jpg',
    alt: 'Traditional Indian brass diya lamp glowing warmly with jasmine flowers',
  },
  {
    src: '/hero-lotus.jpg',
    alt: 'Sacred blooming lotus flower on calm emerald water at sunrise',
  },
];

/**
 * Photorealistic 3D-parallax Indian traditional wellness showcase
 * that smoothly transitions over time.
 */
export default function Hero3D() {
  const [index, setIndex] = useState(0);
  const frameRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % SCENES.length);
    }, 6500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return undefined;

    const onMove = (e) => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      const rx = ((e.clientY / h) - 0.5) * -8;
      const ry = ((e.clientX / w) - 0.5) * 10;
      el.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <div className="gl thread-hero" aria-hidden="true" style={{ zIndex: 1, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '5vw', overflow: 'hidden' }}>
      {/* Intricate Indian Mandala Art */}
      <svg
        viewBox="0 0 400 400"
        style={{
          position: 'absolute',
          right: '2vw',
          width: 'min(620px, 60vw)',
          height: 'min(620px, 60vw)',
          opacity: 0.24,
          animation: 'mandalaSpin 90s linear infinite',
          pointerEvents: 'none',
        }}
      >
        <g fill="none" stroke="#C1A477" strokeWidth="1.2">
          <circle cx="200" cy="200" r="190" strokeDasharray="4 4" />
          <circle cx="200" cy="200" r="172" />
          <circle cx="200" cy="200" r="145" stroke="#1B9E77" />
          <circle cx="200" cy="200" r="112" />
          <circle cx="200" cy="200" r="78" stroke="#1B9E77" />
          <circle cx="200" cy="200" r="44" />
          {Array.from({ length: 16 }).map((_, i) => (
            <g key={i} transform={`rotate(${i * 22.5} 200 200)`}>
              <path d="M200 10 Q218 48 200 86 Q182 48 200 10 Z" stroke="#C1A477" />
              <path d="M200 55 Q214 95 200 130 Q186 95 200 55 Z" stroke="#1B9E77" />
              <circle cx="200" cy="24" r="3" fill="#C1A477" />
            </g>
          ))}
          {Array.from({ length: 8 }).map((_, i) => (
            <rect key={i} x="115" y="115" width="170" height="170" transform={`rotate(${i * 45} 200 200)`} stroke="#C1A477" strokeOpacity="0.65" />
          ))}
        </g>
      </svg>
      <div
        ref={frameRef}
        style={{
          position: 'relative',
          width: 'min(480px, 44vw)',
          minWidth: 280,
          aspectRatio: '4 / 3',
          borderRadius: 16,
          overflow: 'hidden',
          border: '1.5px solid rgba(193, 164, 119, 0.55)',
          boxShadow: '0 24px 60px rgba(11, 79, 108, 0.22)',
          transition: 'transform 0.25s ease-out',
        }}
      >
        {SCENES.map((scene, i) => (
          <img
            key={scene.src}
            src={scene.src}
            alt={scene.alt}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: i === index ? 1 : 0,
              transform: i === index ? 'scale(1.04)' : 'scale(1.0)',
              transition: 'opacity 1.2s ease, transform 6.5s ease',
            }}
          />
        ))}
      </div>
    </div>
  );
}
