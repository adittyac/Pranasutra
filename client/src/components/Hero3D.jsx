import { useEffect, useRef } from 'react';

export default function Hero3D() {
  const imgRef = useRef(null);

  useEffect(() => {
    const el = imgRef.current;
    if (!el) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const onMove = (e) => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      pointer.tx = (e.clientX / w - 0.5) * 2;
      pointer.ty = (e.clientY / h - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let rafId = 0;
    let start = performance.now();

    const tick = (now) => {
      const t = (now - start) / 1000;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      const angle = reduceMotion ? 0 : t * 2.1; // slow cosmic rotation
      const scale = 1.28 + (reduceMotion ? 0 : Math.sin(t * 0.25) * 0.04);
      const shiftX = -pointer.x * 18;
      const shiftY = -pointer.y * 12;

      el.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${angle.toFixed(2)}deg)`;
      if (!reduceMotion) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div className="gl universe-hero" aria-hidden="true">
      <img
        ref={imgRef}
        src="/universe-hero.jpg"
        alt=""
        className="universe-hero-img"
      />
      <div className="universe-hero-scrim" />
    </div>
  );
}
