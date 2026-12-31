import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export default function ThreadOfExistenceBg() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1. Scene, Camera & High-Quality Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, 0.25, 8.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    // Realistic Environment Reflections for Glass & Gold
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    // Master Group (positioned right on desktop to frame hero text cleanly)
    const masterGroup = new THREE.Group();
    scene.add(masterGroup);

    const updateLayout = () => {
      if (window.innerWidth >= 1024) {
        masterGroup.position.set(1.9, -0.05, 0);
        masterGroup.scale.setScalar(1.0);
      } else {
        masterGroup.position.set(0, -0.35, -1.0);
        masterGroup.scale.setScalar(0.72);
      }
    };
    updateLayout();

    // 2. Emerald Green & Champagne Gold Studio Lighting
    scene.add(new THREE.AmbientLight(0xdaf7ec, 0.45));

    const goldKey = new THREE.DirectionalLight(0xf6dfa9, 2.8);
    goldKey.position.set(5, 7, 5);
    scene.add(goldKey);

    const emeraldRim = new THREE.PointLight(0x10b981, 22, 24);
    emeraldRim.position.set(-5.5, -2.5, 4);
    scene.add(emeraldRim);

    const warmFill = new THREE.PointLight(0xd4a957, 16, 20);
    warmFill.position.set(3.5, -3.5, -3.5);
    scene.add(warmFill);

    const topGlow = new THREE.PointLight(0xeefcf6, 12, 18);
    topGlow.position.set(0, 6, -2);
    scene.add(topGlow);

    // 3. Realistic Materials
    const champagneGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe6c37b,
      metalness: 0.96,
      roughness: 0.18,
      emissive: 0x3b2a08,
      emissiveIntensity: 0.28,
    });

    const glowingThreadGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf7e1ad,
      metalness: 0.85,
      roughness: 0.12,
      emissive: 0xe8bc66,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.9,
    });

    const glowingThreadEmeraldMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      metalness: 0.35,
      roughness: 0.2,
      emissive: 0x059669,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.82,
    });

    const glassSphereMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f8f1,
      transparent: true,
      opacity: 0.18,
      metalness: 0.05,
      roughness: 0.04,
      transmission: 0.94,
      thickness: 0.85,
      ior: 1.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.6,
      depthWrite: false,
    });

    const humanGlowMat = new THREE.MeshPhysicalMaterial({
      color: 0xa7f3d0,
      emissive: 0x10b981,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.72,
      roughness: 0.2,
      metalness: 0.1,
      clearcoat: 0.8,
    });

    // 4. Outer Realistic Glass Sphere
    const sphereGeo = new THREE.SphereGeometry(2.35, 96, 96);
    const glassSphere = new THREE.Mesh(sphereGeo, glassSphereMat);
    masterGroup.add(glassSphere);

    // 5. Organic Recursive Golden Tree (Trunk, Branches, Twigs & Roots)
    const treeGroup = new THREE.Group();
    treeGroup.position.set(0, -1.18, 0);

    const createTaperedBranch = (start, end, rStart, rEnd, curveOffset = 0.12) => {
      const mid = new THREE.Vector3().lerpVectors(start, end, 0.5);
      mid.x += (Math.random() - 0.5) * curveOffset;
      mid.z += (Math.random() - 0.5) * curveOffset;

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const geo = new THREE.TubeGeometry(curve, 12, (rStart + rEnd) * 0.5, 10, false);
      const mesh = new THREE.Mesh(geo, champagneGoldMat);
      treeGroup.add(mesh);
    };

    const growBranch = (origin, direction, length, radius, depth) => {
      const end = origin.clone().addScaledVector(direction, length);
      createTaperedBranch(origin, end, radius, radius * 0.62, length * 0.22);

      if (depth <= 0) {
        // Golden leaf/bud spark at branch tip
        const bud = new THREE.Mesh(
          new THREE.SphereGeometry(0.028 + Math.random() * 0.02, 8, 8),
          glowingThreadGoldMat
        );
        bud.position.copy(end);
        treeGroup.add(bud);
        return;
      }

      const subCount = depth === 3 ? 3 : 2;
      for (let i = 0; i < subCount; i++) {
        const angleY = (i - (subCount - 1) / 2) * (0.75 + Math.random() * 0.35);
        const angleZ = (Math.random() - 0.5) * 0.9;
        const newDir = direction
          .clone()
          .applyAxisAngle(new THREE.Vector3(0, 0, 1), angleY)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), angleZ)
          .normalize();
        growBranch(end, newDir, length * (0.72 + Math.random() * 0.12), radius * 0.65, depth - 1);
      }
    };

    // Main trunk + canopy
    createTaperedBranch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.05, 0), 0.13, 0.09, 0.08);
    growBranch(new THREE.Vector3(0, 1.0, 0), new THREE.Vector3(-0.45, 0.88, 0.15).normalize(), 0.72, 0.068, 3);
    growBranch(new THREE.Vector3(0, 1.02, 0), new THREE.Vector3(0.48, 0.86, -0.15).normalize(), 0.74, 0.068, 3);
    growBranch(new THREE.Vector3(0, 1.05, 0), new THREE.Vector3(0.05, 0.98, 0.28).normalize(), 0.68, 0.06, 2);

    // Spreading organic roots
    const rootDirs = [
      new THREE.Vector3(-0.85, -0.25, 0.3),
      new THREE.Vector3(0.85, -0.22, -0.25),
      new THREE.Vector3(-0.45, -0.28, -0.65),
      new THREE.Vector3(0.5, -0.25, 0.65),
      new THREE.Vector3(0.05, -0.32, 0.85),
    ];
    rootDirs.forEach((d) => {
      growBranch(new THREE.Vector3(0, 0.08, 0), d.normalize(), 0.62, 0.062, 1);
    });

    masterGroup.add(treeGroup);

    // 6. Sculpted Luminous Human Silhouette (standing gently at the base)
    const humanGroup = new THREE.Group();
    humanGroup.position.set(0.0, -0.85, 0.42);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), humanGlowMat);
    head.scale.set(0.9, 1.15, 0.95);
    head.position.y = 0.78;
    humanGroup.add(head);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.44, 20), humanGlowMat);
    torso.scale.set(1.2, 1.0, 0.75);
    torso.position.y = 0.42;
    humanGroup.add(torso);

    // Arms slightly open
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.34, 12), humanGlowMat);
    leftArm.position.set(-0.18, 0.39, 0);
    leftArm.rotation.z = -0.38;
    humanGroup.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.34, 12), humanGlowMat);
    rightArm.position.set(0.18, 0.39, 0);
    rightArm.rotation.z = 0.38;
    humanGroup.add(rightArm);

    // Legs
    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.42, 12), humanGlowMat);
    leftLeg.position.set(-0.065, 0.03, 0);
    humanGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.42, 12), humanGlowMat);
    rightLeg.position.set(0.065, 0.03, 0);
    humanGroup.add(rightLeg);

    masterGroup.add(humanGroup);

    // 7. Flowing Golden & Emerald Orbiting Threads
    const threadsGroup = new THREE.Group();
    const threadConfigs = [
      { r: 2.05, tilt: 0.45, wave: 0.32, freq: 2, thick: 0.014, mat: glowingThreadGoldMat },
      { r: 2.55, tilt: -0.38, wave: 0.28, freq: 3, thick: 0.011, mat: glowingThreadGoldMat },
      { r: 1.75, tilt: 0.65, wave: 0.25, freq: 2, thick: 0.01, mat: glowingThreadEmeraldMat },
      { r: 2.25, tilt: -0.55, wave: 0.35, freq: 2, thick: 0.009, mat: glowingThreadEmeraldMat },
    ];

    threadConfigs.forEach((cfg) => {
      const pts = [];
      for (let t = 0; t <= Math.PI * 2; t += 0.08) {
        const x = Math.cos(t) * cfg.r;
        const y = Math.sin(t * cfg.freq) * cfg.wave + Math.sin(t) * cfg.tilt;
        const z = Math.sin(t) * cfg.r;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geo = new THREE.TubeGeometry(curve, 160, cfg.thick, 8, true);
      threadsGroup.add(new THREE.Mesh(geo, cfg.mat));
    });
    masterGroup.add(threadsGroup);

    // 8. Soft Bokeh Floating Particles (Canvas Radial Texture)
    const createBokehTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 244, 210, 1)');
      grad.addColorStop(0.35, 'rgba(230, 195, 123, 0.7)');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(canvas);
    };

    const particleCount = 220;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 1.2 + Math.random() * 3.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pPositions[i * 3 + 2] = r * Math.cos(phi);
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.14,
      map: createBokehTexture(),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    masterGroup.add(particles);

    // 9. Smooth Scroll & Resize
    let scrollY = window.scrollY;
    const onScroll = () => {
      scrollY = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      updateLayout();
    };
    window.addEventListener('resize', onResize);

    // 10. Animation Loop
    const clock = new THREE.Clock();
    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      treeGroup.rotation.y = Math.sin(t * 0.2) * 0.12;
      threadsGroup.rotation.y = t * 0.14;
      threadsGroup.rotation.z = Math.sin(t * 0.2) * 0.09;
      particles.rotation.y = -t * 0.04;
      humanGroup.position.y = -0.85 + Math.sin(t * 1.1) * 0.03;

      const scrollFactor = Math.min(scrollY / (document.body.scrollHeight || 1), 1);
      masterGroup.position.y = Math.sin(t * 0.7) * 0.07 - scrollFactor * 0.55;
      masterGroup.rotation.x = scrollFactor * 0.24;
      masterGroup.rotation.y = scrollFactor * 0.6;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      envTexture.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    />
  );
}