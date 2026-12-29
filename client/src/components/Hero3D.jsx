import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Hero3D() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || 560;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 2.2, 8.8);
    camera.lookAt(0, -0.2, 0);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    host.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    const updateLayout = (w) => {
      if (w >= 900) {
        group.position.set(2.1, -0.35, 0);
        group.rotation.set(0.22, -0.24, -0.05);
        group.scale.setScalar(1.0);
      } else if (w >= 640) {
        group.position.set(1.1, -0.2, 0);
        group.rotation.set(0.22, -0.18, -0.03);
        group.scale.setScalar(0.84);
      } else {
        group.position.set(0, 1.35, 0);
        group.rotation.set(0.28, 0, 0);
        group.scale.setScalar(0.68);
      }
    };
    updateLayout(width);

    // Interactive 3D harmonic wave field (silk-like glowing lines)
    const lineCount = 24;
    const segments = 110;
    const spanX = 11.5;
    const spanZ = 5.4;
    const colors = [0x0b4f6c, 0x157a6e, 0x1b9e77, 0xd4a017];
    const lines = [];

    for (let i = 0; i < lineCount; i += 1) {
      const ratio = i / (lineCount - 1);
      const z = (ratio - 0.5) * spanZ;
      const positions = new Float32Array((segments + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      // Subtle saffron accent on select center lines, teal/emerald elsewhere
      const isGold = i === Math.floor(lineCount * 0.45) || i === Math.floor(lineCount * 0.58);
      const color = isGold ? 0xd4a017 : colors[i % 3];
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: isGold ? 0.72 : 0.22 + (1 - Math.abs(ratio - 0.5) * 1.8) * 0.42,
      });

      const line = new THREE.Line(geo, mat);
      group.add(line);
      lines.push({ line, positions, z, ratio, phase: i * 0.28 });
    }

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e) => {
      const rect = host.getBoundingClientRect();
      const cx = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const cy = (e.clientY - rect.top) / Math.max(rect.height, 1);
      pointer.tx = (cx - 0.5) * 2;
      pointer.ty = (cy - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      updateLayout(w);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const drawFrame = (t) => {
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      const cursorWorldX = pointer.x * 4.5;
      const cursorWorldZ = pointer.y * 2.2;

      for (const l of lines) {
        const arr = l.positions;
        const edgeFade = Math.sin(l.ratio * Math.PI);
        for (let s = 0; s <= segments; s += 1) {
          const u = s / segments;
          const x = (u - 0.5) * spanX;
          const dx = x - cursorWorldX;
          const dz = l.z - cursorWorldZ;
          const dist = Math.sqrt(dx * dx + dz * dz);
          // Smooth interactive ripple pushed by cursor
          const ripple = Math.exp(-dist * dist * 0.28) * Math.sin(dist * 2.6 - t * 3.0) * 0.85;
          const wave1 = Math.sin(x * 0.65 + t * 0.9 + l.phase) * 0.52;
          const wave2 = Math.cos(l.z * 0.95 - t * 0.65 + x * 0.28) * 0.34;
          const envelope = Math.sin(u * Math.PI);
          const y = (wave1 + wave2 + ripple) * (0.35 + 0.65 * envelope) * (0.45 + 0.55 * edgeFade);

          const idx = s * 3;
          arr[idx] = x;
          arr[idx + 1] = y;
          arr[idx + 2] = l.z;
        }
        l.line.geometry.attributes.position.needsUpdate = true;
      }

      group.rotation.y = -0.22 + pointer.x * 0.14;
      group.rotation.x = 0.22 + pointer.y * 0.1;

      renderer.render(scene, camera);
    };

    const animate = () => {
      drawFrame(clock.getElapsedTime());
      if (!reduceMotion) rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      lines.forEach((l) => {
        l.line.geometry.dispose();
        l.line.material.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="gl" aria-hidden="true" />;
}
