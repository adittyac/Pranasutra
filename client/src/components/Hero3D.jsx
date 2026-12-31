import { useEffect, useRef, useState } from 'react';

const SCENES = [
  {
    src: 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1200&q=85',
    alt: 'Traditional Indian brass diya lamp glowing warmly',
  },
  {
    src: 'https://images.unsplash.com/photo-1545389336-cf090694435e?auto=format&fit=crop&w=1200&q=85',
    alt: 'Serene Indian yoga and meditation at sunrise',
  },
  {
    src: 'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?auto=format&fit=crop&w=1200&q=85',
    alt: 'Sacred blooming lotus flower in calm water',
  },
  {
    src: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=85',
    alt: 'Traditional Ayurvedic herbs and natural healing',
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
    <div className="gl thread-hero" aria-hidden="true" style={{ zIndex: 1, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '5vw' }}>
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
