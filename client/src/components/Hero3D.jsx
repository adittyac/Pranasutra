import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * "The Thread of Existence" — 3D animated hero background layer.
 * Transparent floating glass sphere containing a sculpted golden tree,
 * an abstract human silhouette, and flowing golden threads illuminated
 * by emerald green and champagne gold lighting.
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
    camera.position.set(0, 0.35, 8.6);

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

    // Emerald green & champagne gold lighting rig
    scene.add(new THREE.AmbientLight(0xd6f5e8, 0.65));

    const keyLight = new THREE.DirectionalLight(0xf7e7b4, 2.2); // Champagne gold key
    keyLight.position.set(5, 6, 6);
    scene.add(keyLight);

    const emeraldRim = new THREE.DirectionalLight(0x1b9e77, 1.9); // Emerald rim
    emeraldRim.position.set(-6, 3, -4);
    scene.add(emeraldRim);

    const coreLight = new THREE.PointLight(0xe6c675, 2.6, 12, 1.5); // Warm gold glow inside sphere
    coreLight.position.set(0, 0.25, 0.4);
    scene.add(coreLight);

    const emeraldUnder = new THREE.PointLight(0x10b981, 1.6, 10, 1.5);
    emeraldUnder.position.set(0, -2.2, 1.5);
    scene.add(emeraldUnder);

    // Root group positioned gracefully behind the existing hero layout
    const stage = new THREE.Group();
    scene.add(stage);

    const updateLayout = (w) => {
      if (w >= 980) {
        stage.position.set(2.35, -0.05, 0);
        stage.scale.setScalar(1.0);
      } else if (w >= 760) {
        stage.position.set(1.75, -0.05, -0.4);
        stage.scale.setScalar(0.86);
      } else {
        stage.position.set(0, 1.15, -0.8);
        stage.scale.setScalar(0.68);
      }
    };
    updateLayout(width);

    const disposables = [];
    const track = (obj) => {
      disposables.push(obj);
      return obj;
    };

    // Shared materials
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe2c16b,
        emissive: 0x6b4e0d,
        emissiveIntensity: 0.35,
        metalness: 0.85,
        roughness: 0.26,
      })
    );

    const champagneMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf4e3b2,
        emissive: 0x8a6d24,
        emissiveIntensity: 0.42,
        metalness: 0.78,
        roughness: 0.2,
      })
    );

    const emeraldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b9e77,
        emissive: 0x0b4f3a,
        emissiveIntensity: 0.45,
        metalness: 0.4,
        roughness: 0.35,
      })
    );

    // 1. Floating transparent glass sphere
    const sphereGeo = track(new THREE.SphereGeometry(2.15, 48, 48));
    const sphereMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xd6f5e8,
        transparent: true,
        opacity: 0.13,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const glassSphere = new THREE.Mesh(sphereGeo, sphereMat);
    stage.add(glassSphere);

    // Subtle glass rim halo ring
    const haloGeo = track(new THREE.TorusGeometry(2.18, 0.014, 16, 128));
    const haloMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe6c675,
        transparent: true,
        opacity: 0.42,
      })
    );
    const haloRing = new THREE.Mesh(haloGeo, haloMat);
    haloRing.rotation.x = Math.PI * 0.46;
    stage.add(haloRing);

    const innerGroup = new THREE.Group();
    stage.add(innerGroup);

    // 2. Sculpted Golden Tree (trunk + curved branches)
    const addBranch = (pts, radius) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const geo = track(new THREE.TubeGeometry(curve, 22, radius, 8, false));
      innerGroup.add(new THREE.Mesh(geo, goldMat));
    };

    // Main trunk rising from the lower curve of the sphere
    addBranch(
      [
        [0, -1.55, 0],
        [-0.06, -0.95, 0.04],
        [0.04, -0.35, -0.02],
        [0, 0.25, 0],
      ],
      0.085
    );

    // Roots gently cradling the base of the sphere
    const rootDefs = [
      [[0, -1.45, 0], [-0.45, -1.62, 0.2], [-0.9, -1.58, 0.35]],
      [[0, -1.45, 0], [0.45, -1.62, -0.18], [0.92, -1.56, -0.3]],
      [[0, -1.45, 0], [-0.25, -1.64, -0.42], [-0.55, -1.6, -0.78]],
      [[0, -1.45, 0], [0.28, -1.64, 0.44], [0.62, -1.58, 0.8]],
    ];
    rootDefs.forEach((pts) => addBranch(pts, 0.032));

    // Graceful canopy branches
    const branchDefs = [
      [[0, -0.05, 0], [-0.45, 0.42, 0.22], [-0.92, 0.88, 0.38]],
      [[0, -0.02, 0], [0.48, 0.48, -0.18], [0.98, 0.92, -0.32]],
      [[0, 0.05, 0], [-0.22, 0.62, -0.36], [-0.48, 1.15, -0.62]],
      [[0, 0.08, 0], [0.24, 0.68, 0.34], [0.56, 1.18, 0.56]],
      [[0, 0.2, 0], [-0.08, 0.82, 0.06], [0.05, 1.32, -0.05]],
      [[-0.45, 0.42, 0.22], [-0.72, 0.56, -0.18], [-1.05, 0.72, -0.42]],
      [[0.48, 0.48, -0.18], [0.76, 0.6, 0.22], [1.08, 0.76, 0.46]],
      [[-0.22, 0.62, -0.36], [-0.62, 0.96, -0.15]],
      [[0.24, 0.68, 0.34], [0.68, 1.0, 0.14]],
    ];
    branchDefs.forEach((pts, idx) => addBranch(pts, idx < 5 ? 0.042 : 0.026));

    // Canopy emerald & champagne gold leaf-glow nodes
    const canopyCount = 240;
    const canopyPos = new Float32Array(canopyCount * 3);
    const canopyCol = new Float32Array(canopyCount * 3);
    const cGold = new THREE.Color(0xf5dc93);
    const cEmerald = new THREE.Color(0x34d399);
    for (let i = 0; i < canopyCount; i += 1) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const rad = 0.55 + Math.random() * 0.88;
      canopyPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta) * 1.15;
      canopyPos[i * 3 + 1] = 0.78 + rad * Math.cos(phi) * 0.58;
      canopyPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta) * 1.05;
      const c = i % 3 === 0 ? cEmerald : cGold;
      canopyCol[i * 3] = c.r;
      canopyCol[i * 3 + 1] = c.g;
      canopyCol[i * 3 + 2] = c.b;
    }
    const canopyGeo = track(new THREE.BufferGeometry());
    canopyGeo.setAttribute('position', new THREE.BufferAttribute(canopyPos, 3));
    canopyGeo.setAttribute('color', new THREE.BufferAttribute(canopyCol, 3));
    const canopyMat = track(
      new THREE.PointsMaterial({
        size: 0.068,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    innerGroup.add(new THREE.Points(canopyGeo, canopyMat));

    // 3. Abstract Human Silhouette nestled peacefully near the tree trunk
    const figure = new THREE.Group();
    figure.position.set(0.36, -1.06, 0.42);
    figure.rotation.y = -0.35;

    const headGeo = track(new THREE.SphereGeometry(0.115, 24, 24));
    const head = new THREE.Mesh(headGeo, champagneMat);
    head.position.set(0, 0.48, 0);
    figure.add(head);

    const torsoGeo = track(new THREE.CylinderGeometry(0.085, 0.21, 0.62, 20));
    const torso = new THREE.Mesh(torsoGeo, emeraldMat);
    torso.position.set(0, 0.08, 0);
    figure.add(torso);

    // Graceful sweeping arms reaching toward the golden tree
    const armLeft = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, 0.3, 0),
      new THREE.Vector3(-0.24, 0.4, 0.08),
      new THREE.Vector3(-0.36, 0.56, -0.05),
    ]);
    const armLeftGeo = track(new THREE.TubeGeometry(armLeft, 16, 0.028, 8, false));
    figure.add(new THREE.Mesh(armLeftGeo, champagneMat));

    const armRight = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.07, 0.3, 0),
      new THREE.Vector3(0.22, 0.36, 0.1),
      new THREE.Vector3(0.32, 0.48, 0.22),
    ]);
    const armRightGeo = track(new THREE.TubeGeometry(armRight, 16, 0.028, 8, false));
    figure.add(new THREE.Mesh(armRightGeo, champagneMat));

    innerGroup.add(figure);

    // 4. Flowing Golden Threads weaving inside and around the sphere
    const threadGroup = new THREE.Group();
    stage.add(threadGroup);

    const threadCount = 6;
    for (let t = 0; t < threadCount; t += 1) {
      const pts = [];
      const phase = (t / threadCount) * Math.PI * 2;
      const radBase = t < 3 ? 1.55 + t * 0.14 : 2.38 + (t - 3) * 0.22;
      const segs = 90;
      for (let i = 0; i <= segs; i += 1) {
        const u = (i / segs) * Math.PI * 2;
        const r = radBase + Math.sin(u * 3 + phase) * 0.16;
        const x = Math.cos(u + phase * 0.5) * r;
        const y = Math.sin(u * 2 + phase) * (t < 3 ? 0.82 : 0.64);
        const z = Math.sin(u + phase * 0.5) * r;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geo = track(new THREE.TubeGeometry(curve, 120, t < 3 ? 0.011 : 0.009, 6, true));
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: t % 2 === 0 ? 0xf3dc9b : 0x34d399,
          transparent: true,
          opacity: t < 3 ? 0.72 : 0.45,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(0.28 * (t - 2.5), phase * 0.3, 0.18 * (t % 3));
      threadGroup.add(mesh);
    }

    // 5. Floating ambient golden & emerald dust particles
    const dustCount = 260;
    const dustPos = new Float32Array(dustCount * 3);
    const dustCol = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      const rad = 2.6 + Math.random() * 5.2;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 6.5;
      dustPos[i * 3] = Math.cos(theta) * rad;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = Math.sin(theta) * rad * 0.7;
      const c = i % 3 === 0 ? cEmerald : cGold;
      dustCol[i * 3] = c.r;
      dustCol[i * 3 + 1] = c.g;
      dustCol[i * 3 + 2] = c.b;
    }
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    const dustMat = track(
      new THREE.PointsMaterial({
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      })
    );
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Subtle pointer & scroll parallax state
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
      pointer.x += (pointer.tx - pointer.x) * 0.045;
      pointer.y += (pointer.ty - pointer.y) * 0.045;
      scrollCur += (scrollTarget - scrollCur) * 0.06;

      // Subtle floating, rotation & scroll-based movement
      innerGroup.rotation.y = t * 0.14 + pointer.x * 0.25 + scrollCur * 0.6;
      threadGroup.rotation.y = -t * 0.12 - pointer.x * 0.18;
      threadGroup.rotation.x = Math.sin(t * 0.28) * 0.1 + scrollCur * 0.25;
      haloRing.rotation.z = t * 0.16;

      stage.position.y = (window.innerWidth < 760 ? 1.15 : -0.05) + Math.sin(t * 0.85) * 0.12 - scrollCur * 0.65;
      stage.rotation.x = pointer.y * 0.14;
      dust.rotation.y = t * 0.03 + pointer.x * 0.08;
      dust.position.y = -scrollCur * 0.5;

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

  return <div ref={hostRef} className="gl thread-hero" aria-hidden="true" />;
}
