import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Hero3D() {
  const hostRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    const imgEl = imgRef.current;
    if (!host || !imgEl) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || 560;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 150);
    camera.position.z = 12;

    let renderer = null;
    let stars = null;
    let starGeo = null;
    let starMat = null;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      host.appendChild(renderer.domElement);

      const count = 1200;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const palette = [
        new THREE.Color(0xffffff),
        new THREE.Color(0xdbeafe),
        new THREE.Color(0xf5d0fe),
        new THREE.Color(0xfef08a),
        new THREE.Color(0x99f6e4),
      ];

      for (let i = 0; i < count; i += 1) {
        const i3 = i * 3;
        const r = 10 + Math.random() * 48;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = r * Math.cos(phi) * 0.72;
        positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        const c = palette[i % palette.length];
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
      }

      starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      starMat = new THREE.PointsMaterial({
        size: 0.14,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });

      stars = new THREE.Points(starGeo, starMat);
      scene.add(stars);
    } catch {
      renderer = null;
    }

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      pointer.tx = (e.clientX / w - 0.5) * 2;
      pointer.ty = (e.clientY / h - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const onResize = () => {
      if (!renderer) return;
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const start = performance.now();

    const tick = (now) => {
      const t = (now - start) / 1000;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      const angle = reduceMotion ? 0 : t * 2.1;
      const scale = 1.28 + (reduceMotion ? 0 : Math.sin(t * 0.25) * 0.04);
      imgEl.style.transform = `translate3d(${(-pointer.x * 18).toFixed(1)}px, ${(-pointer.y * 12).toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${angle.toFixed(2)}deg)`;

      if (renderer && stars) {
        stars.rotation.y = (reduceMotion ? 0 : t * 0.06) + pointer.x * 0.28;
        stars.rotation.x = (reduceMotion ? 0 : t * 0.02) + pointer.y * 0.18;
        renderer.render(scene, camera);
      }

      if (!reduceMotion) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      if (starGeo) starGeo.dispose();
      if (starMat) starMat.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="gl universe-hero" aria-hidden="true">
      <img ref={imgRef} src="/universe-hero.jpg" alt="" className="universe-hero-img" />
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
      <div className="universe-hero-scrim" />
    </div>
  );
}
