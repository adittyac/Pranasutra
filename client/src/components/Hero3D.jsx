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
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 120);
    camera.position.set(0, 3.8, 9.6);
    camera.lookAt(0, 0, 0);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    host.appendChild(renderer.domElement);

    const universe = new THREE.Group();
    scene.add(universe);

    const updateLayout = (w) => {
      if (w >= 900) {
        universe.position.set(1.6, 0, -0.5);
        universe.scale.setScalar(1.12);
      } else {
        universe.position.set(0, 0.6, -1.0);
        universe.scale.setScalar(0.85);
      }
    };
    updateLayout(width);

    // 1. Spiral Galaxy (3,200 stars with radial color gradient)
    const starCount = 3200;
    const arms = 4;
    const maxRadius = 7.4;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    const colorCore = new THREE.Color(0xd4a017);   // Saffron Gold core
    const colorMid = new THREE.Color(0x1b9e77);    // Emerald mid-arms
    const colorOuter = new THREE.Color(0x0b4f6c);  // Deep Teal outer rim
    const tmpColor = new THREE.Color();

    for (let i = 0; i < starCount; i += 1) {
      const i3 = i * 3;
      const r = Math.pow(Math.random(), 1.35) * maxRadius;
      const armAngle = ((i % arms) / arms) * Math.PI * 2;
      const spinAngle = r * 0.85;

      const spread = 0.22 + (r / maxRadius) * 0.68;
      const rx = (Math.random() - 0.5) * spread * 2.1;
      const ry = (Math.random() - 0.5) * spread * 0.62;
      const rz = (Math.random() - 0.5) * spread * 2.1;

      positions[i3] = Math.cos(armAngle + spinAngle) * r + rx;
      positions[i3 + 1] = ry;
      positions[i3 + 2] = Math.sin(armAngle + spinAngle) * r + rz;

      const t = r / maxRadius;
      if (t < 0.38) tmpColor.copy(colorCore).lerp(colorMid, t / 0.38);
      else tmpColor.copy(colorMid).lerp(colorOuter, (t - 0.38) / 0.62);

      colors[i3] = tmpColor.r;
      colors[i3 + 1] = tmpColor.g;
      colors[i3 + 2] = tmpColor.b;
    }

    const galaxyGeo = new THREE.BufferGeometry();
    galaxyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    galaxyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const galaxyMat = new THREE.PointsMaterial({
      size: 0.068,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const galaxy = new THREE.Points(galaxyGeo, galaxyMat);
    galaxy.rotation.x = 0.26;
    universe.add(galaxy);

    // 2. Surrounding deep-space starfield shell (slower parallax rotation)
    const bgCount = 900;
    const bgPos = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i += 1) {
      const phi = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const rad = 8.5 + Math.random() * 14;
      bgPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      bgPos[i * 3 + 1] = rad * Math.cos(phi) * 0.68;
      bgPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
    const bgMat = new THREE.PointsMaterial({
      color: 0x0b4f6c,
      size: 0.045,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const bgStars = new THREE.Points(bgGeo, bgMat);
    scene.add(bgStars);

    // 3. Delicate orbital filament rings around the galactic core
    const ring1Geo = new THREE.TorusGeometry(2.3, 0.01, 10, 128);
    const ring1Mat = new THREE.MeshBasicMaterial({ color: 0xd4a017, transparent: true, opacity: 0.32 });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI * 0.42;
    universe.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(3.8, 0.008, 10, 128);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0x1b9e77, transparent: true, opacity: 0.22 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.set(Math.PI * 0.56, 0.25, 0);
    universe.add(ring2);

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
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      galaxy.rotation.y = t * 0.09 + pointer.x * 0.32;
      galaxy.rotation.x = 0.26 + pointer.y * 0.18;
      bgStars.rotation.y = t * 0.025 + pointer.x * 0.1;
      ring1.rotation.z = t * 0.12;
      ring2.rotation.z = -t * 0.08;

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
      galaxyGeo.dispose();
      galaxyMat.dispose();
      bgGeo.dispose();
      bgMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="gl" aria-hidden="true" />;
}
