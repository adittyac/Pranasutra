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
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 8.2);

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

    // Position right on desktop so left-aligned hero text stays super legible
    const updateLayout = (w) => {
      if (w >= 900) {
        group.position.set(2.35, -0.1, 0);
        group.scale.setScalar(1.0);
      } else if (w >= 640) {
        group.position.set(1.4, -0.1, 0);
        group.scale.setScalar(0.82);
      } else {
        group.position.set(0, 1.35, 0);
        group.scale.setScalar(0.68);
      }
    };
    updateLayout(width);

    const palette = [0x0b4f6c, 0x1b9e77, 0xd4a017, 0x157a6e, 0x26b287];

    // 1. Flowing 3D "Thread of Life" ribbon lines
    const ribbonCount = 14;
    const segments = 96;
    const ribbons = [];
    for (let r = 0; r < ribbonCount; r += 1) {
      const positions = new Float32Array((segments + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: palette[r % palette.length],
        transparent: true,
        opacity: r % 3 === 2 ? 0.62 : 0.44,
      });
      const line = new THREE.Line(geo, mat);
      group.add(line);
      ribbons.push({
        line,
        positions,
        phase: (r / ribbonCount) * Math.PI * 2,
        radius: 1.55 + (r % 4) * 0.32,
        freq: 2 + (r % 3) * 0.5,
        tilt: (r - ribbonCount / 2) * 0.08,
      });
    }

    // 2. Interactive floating nodes & dynamic connecting lines
    const nodeCount = 46;
    const nodeData = Array.from({ length: nodeCount }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / nodeCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = 1.6 + (i % 5) * 0.34;
      return {
        bx: rad * Math.sin(phi) * Math.cos(theta),
        by: rad * Math.cos(phi) * 0.86,
        bz: rad * Math.sin(phi) * Math.sin(theta),
        x: 0,
        y: 0,
        z: 0,
        speed: 0.45 + (i % 7) * 0.08,
        offset: i * 0.71,
      };
    });

    const nodePositions = new Float32Array(nodeCount * 3);
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
    const nodeMat = new THREE.PointsMaterial({
      color: 0x0b4f6c,
      size: 0.11,
      transparent: true,
      opacity: 0.85,
    });
    const points = new THREE.Points(nodeGeo, nodeMat);
    group.add(points);

    // Pre-allocate line segments buffer for dynamic nearest-neighbor links
    const maxLinks = nodeCount * 6;
    const linkPositions = new Float32Array(maxLinks * 6);
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPositions, 3));
    const linkMat = new THREE.LineBasicMaterial({
      color: 0x1b9e77,
      transparent: true,
      opacity: 0.28,
    });
    const linksMesh = new THREE.LineSegments(linkGeo, linkMat);
    group.add(linksMesh);

    // Core saffron accent ring
    const ringGeo = new THREE.TorusGeometry(1.15, 0.012, 12, 120);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd4a017, transparent: true, opacity: 0.45 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.36;
    group.add(ring);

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
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      group.rotation.y = t * 0.14 + pointer.x * 0.45;
      group.rotation.x = Math.sin(t * 0.22) * 0.12 + pointer.y * 0.28;
      ring.rotation.z = -t * 0.18;

      // Update flowing thread ribbons
      for (const rib of ribbons) {
        const arr = rib.positions;
        for (let i = 0; i <= segments; i += 1) {
          const u = (i / segments) * Math.PI * 2;
          const wave = Math.sin(u * rib.freq + t * 0.9 + rib.phase) * 0.28;
          const breathe = 1 + Math.sin(t * 0.7 + rib.phase) * 0.08 + pointer.x * 0.04;
          const rad = (rib.radius + wave) * breathe;
          const idx = i * 3;
          arr[idx] = Math.cos(u) * rad;
          arr[idx + 1] = Math.sin(u * 2 + rib.phase) * 0.72 + Math.sin(t * 0.6 + u) * 0.14 + rib.tilt * 2.2;
          arr[idx + 2] = Math.sin(u) * rad;
        }
        rib.line.geometry.attributes.position.needsUpdate = true;
      }

      // Update interactive nodes
      for (let i = 0; i < nodeCount; i += 1) {
        const n = nodeData[i];
        n.x = n.bx + Math.sin(t * n.speed + n.offset) * 0.18 + pointer.x * 0.15;
        n.y = n.by + Math.cos(t * n.speed * 0.8 + n.offset) * 0.18 - pointer.y * 0.15;
        n.z = n.bz + Math.sin(t * n.speed * 0.6 + n.offset * 1.3) * 0.18;
        const idx = i * 3;
        nodePositions[idx] = n.x;
        nodePositions[idx + 1] = n.y;
        nodePositions[idx + 2] = n.z;
      }
      nodeGeo.attributes.position.needsUpdate = true;

      // Connect nearby nodes with delicate lines
      let ptr = 0;
      const threshold = 1.48;
      for (let i = 0; i < nodeCount && ptr < linkPositions.length; i += 1) {
        const a = nodeData[i];
        for (let j = i + 1; j < nodeCount && ptr < linkPositions.length; j += 1) {
          const b = nodeData[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dz = a.z - b.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq < threshold * threshold) {
            linkPositions[ptr++] = a.x;
            linkPositions[ptr++] = a.y;
            linkPositions[ptr++] = a.z;
            linkPositions[ptr++] = b.x;
            linkPositions[ptr++] = b.y;
            linkPositions[ptr++] = b.z;
          }
        }
      }
      linkGeo.setDrawRange(0, ptr / 3);
      linkGeo.attributes.position.needsUpdate = true;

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
      ribbons.forEach((r) => {
        r.line.geometry.dispose();
        r.line.material.dispose();
      });
      nodeGeo.dispose();
      nodeMat.dispose();
      linkGeo.dispose();
      linkMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="gl" aria-hidden="true" />;
}
