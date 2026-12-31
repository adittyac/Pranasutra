import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Unique 3D Hero Centerpiece: "Prāṇasūtra Vital Helix"
 * Intertwined champagne-gold & emerald-green double-helix ribbons
 * connected by luminous golden rungs inside a rotating crystal lattice.
 */
export default function Hero3D() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || 560;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 8.8);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    host.appendChild(renderer.domElement);

    // Studio lighting: Champagne gold key + Emerald rim
    scene.add(new THREE.AmbientLight(0xd6f5e8, 0.75));
    const goldKey = new THREE.DirectionalLight(0xf6dfa9, 2.2);
    goldKey.position.set(5, 6, 6);
    scene.add(goldKey);

    const emeraldRim = new THREE.DirectionalLight(0x1b9e77, 1.9);
    emeraldRim.position.set(-6, -2, 4);
    scene.add(emeraldRim);

    const coreGlow = new THREE.PointLight(0xe5c16c, 2.4, 14);
    coreGlow.position.set(1.5, 0.5, 2.5);
    scene.add(coreGlow);

    const stage = new THREE.Group();
    scene.add(stage);

    const updateLayout = (w) => {
      if (w >= 960) {
        stage.position.set(2.35, -0.05, 0);
        stage.scale.setScalar(1.0);
      } else if (w >= 760) {
        stage.position.set(1.65, -0.05, -0.3);
        stage.scale.setScalar(0.85);
      } else {
        stage.position.set(0, 1.15, -0.8);
        stage.scale.setScalar(0.68);
      }
    };
    updateLayout(width);

    const disposables = [];
    const track = (x) => {
      disposables.push(x);
      return x;
    };

    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6c37b,
        emissive: 0x6b4e0d,
        emissiveIntensity: 0.45,
        metalness: 0.88,
        roughness: 0.18,
      })
    );
    const emeraldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b9e77,
        emissive: 0x0b4f3a,
        emissiveIntensity: 0.55,
        metalness: 0.45,
        roughness: 0.25,
      })
    );
    const rungMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf7e1ad,
        transparent: true,
        opacity: 0.78,
      })
    );

    // 1. Intertwined Double-Helix ("The Thread of Life")
    const helixGroup = new THREE.Group();
    helixGroup.rotation.z = -0.24;
    stage.add(helixGroup);

    const turns = 2.4;
    const steps = 110;
    const heightSpan = 4.2;
    const helixRadius = 0.92;
    const strandA = [];
    const strandB = [];

    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const angle = u * Math.PI * 2 * turns;
      const y = (u - 0.5) * heightSpan;
      strandA.push(new THREE.Vector3(Math.cos(angle) * helixRadius, y, Math.sin(angle) * helixRadius));
      strandB.push(new THREE.Vector3(Math.cos(angle + Math.PI) * helixRadius, y, Math.sin(angle + Math.PI) * helixRadius));
    }

    const curveA = new THREE.CatmullRomCurve3(strandA);
    const curveB = new THREE.CatmullRomCurve3(strandB);
    helixGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(curveA, 120, 0.055, 12, false)), goldMat));
    helixGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(curveB, 120, 0.055, 12, false)), emeraldMat));

    // Glowing golden connecting rungs & nodes
    const rungCount = 16;
    const nodeGeo = track(new THREE.SphereGeometry(0.065, 14, 14));
    for (let r = 1; r < rungCount; r += 1) {
      const u = r / rungCount;
      const pA = curveA.getPointAt(u);
      const pB = curveB.getPointAt(u);
      const rungCurve = new THREE.LineCurve3(pA, pB);
      helixGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(rungCurve, 4, 0.016, 6, false)), rungMat));

      const nA = new THREE.Mesh(nodeGeo, goldMat);
      nA.position.copy(pA);
      helixGroup.add(nA);

      const nB = new THREE.Mesh(nodeGeo, emeraldMat);
      nB.position.copy(pB);
      helixGroup.add(nB);
    }

    // 2. Outer Faceted Crystal Lattice
    const latticeGeo = track(new THREE.IcosahedronGeometry(2.25, 1));
    const latticeMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xc1a477,
        wireframe: true,
        transparent: true,
        opacity: 0.18,
      })
    );
    const lattice = new THREE.Mesh(latticeGeo, latticeMat);
    stage.add(lattice);

    // 3. Three Counter-Rotating Orbital Rings
    const rings = [];
    const ringDefs = [
      { r: 2.05, tube: 0.012, color: 0xe6c37b, op: 0.55, rx: 1.1, ry: 0.3 },
      { r: 2.45, tube: 0.01, color: 0x1b9e77, op: 0.45, rx: -0.9, ry: 0.6 },
      { r: 2.8, tube: 0.008, color: 0x0b4f6c, op: 0.35, rx: 0.4, ry: -0.8 },
    ];
    ringDefs.forEach((cfg) => {
      const mesh = new THREE.Mesh(
        track(new THREE.TorusGeometry(cfg.r, cfg.tube, 12, 128)),
        track(new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: cfg.op }))
      );
      mesh.rotation.set(cfg.rx, cfg.ry, 0);
      stage.add(mesh);
      rings.push(mesh);
    });

    // 4. Floating Golden & Emerald Particles
    const pCount = 260;
    const pPos = new Float32Array(pCount * 3);
    const pCol = new Float32Array(pCount * 3);
    const cGold = new THREE.Color(0xf5dc93);
    const cEmerald = new THREE.Color(0x34d399);
    for (let i = 0; i < pCount; i += 1) {
      const rad = 1.4 + Math.random() * 4.2;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 5.6;
      pPos[i * 3] = Math.cos(theta) * rad;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = Math.sin(theta) * rad * 0.75;
      const c = i % 2 === 0 ? cGold : cEmerald;
      pCol[i * 3] = c.r;
      pCol[i * 3 + 1] = c.g;
      pCol[i * 3 + 2] = c.b;
    }
    const pGeo = track(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const pMat = track(
      new THREE.PointsMaterial({
        size: 0.065,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    const particles = new THREE.Points(pGeo, pMat);
    stage.add(particles);

    // Interactive pointer & scroll parallax
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let scrollTarget = 0;
    let scrollCur = 0;

    const onPointerMove = (e) => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      pointer.tx = (e.clientX / w - 0.5) * 2;
      pointer.ty = (e.clientY / h - 0.5) * 2;
    };
    const onScroll = () => {
      scrollTarget = Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1.5);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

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
      scrollCur += (scrollTarget - scrollCur) * 0.06;

      helixGroup.rotation.y = t * 0.35 + pointer.x * 0.4;
      lattice.rotation.y = -t * 0.08 - pointer.x * 0.15;
      lattice.rotation.x = t * 0.05 + pointer.y * 0.12;

      rings[0].rotation.z = t * 0.18;
      rings[1].rotation.z = -t * 0.14;
      rings[2].rotation.z = t * 0.1;

      particles.rotation.y = -t * 0.06;
      stage.position.y = (window.innerWidth < 760 ? 1.15 : -0.05) + Math.sin(t * 0.9) * 0.1 - scrollCur * 0.5;
      stage.rotation.x = pointer.y * 0.16 + scrollCur * 0.2;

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
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      disposables.forEach((d) => d?.dispose?.());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="gl thread-hero" aria-hidden="true" style={{ zIndex: 1, pointerEvents: 'none' }} />;
}
