import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Realistic 3D Indian Traditional Brass Diya (Oil Lamp)
 * Sculpted antique brass bowl, lotus-petal pedestal, glowing oil,
 * flickering 3D flame, and subtle sacred mandala halo.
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
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 7.6);
    camera.lookAt(0, 0.1, 0);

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

    // Warm studio lighting for realistic brushed brass
    scene.add(new THREE.AmbientLight(0xfff1d6, 0.65));

    const keyLight = new THREE.DirectionalLight(0xffe6b3, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const emeraldRim = new THREE.DirectionalLight(0x1b9e77, 1.25);
    emeraldRim.position.set(-5, 2, -4);
    scene.add(emeraldRim);

    const flameLight = new THREE.PointLight(0xff9e2c, 3.2, 12);
    flameLight.position.set(2.2, 1.15, 0.6);
    scene.add(flameLight);

    const stage = new THREE.Group();
    scene.add(stage);

    const updateLayout = (w) => {
      if (w >= 960) {
        stage.position.set(2.2, -0.35, 0);
        stage.scale.setScalar(1.05);
      } else if (w >= 760) {
        stage.position.set(1.5, -0.3, -0.3);
        stage.scale.setScalar(0.88);
      } else {
        stage.position.set(0, 0.85, -0.7);
        stage.scale.setScalar(0.72);
      }
    };
    updateLayout(width);

    const disposables = [];
    const track = (x) => {
      disposables.push(x);
      return x;
    };

    const brassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4a243,
        emissive: 0x3a2404,
        emissiveIntensity: 0.25,
        metalness: 0.86,
        roughness: 0.24,
      })
    );

    const darkBrassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x9c6e1e,
        metalness: 0.88,
        roughness: 0.34,
      })
    );

    const oilMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb87314,
        emissive: 0x6b3a05,
        emissiveIntensity: 0.4,
        metalness: 0.2,
        roughness: 0.08,
      })
    );

    // 1. Sculpted Brass Pedestal & Bowl (LatheGeometry)
    const lathePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.05, 0.0),
      new THREE.Vector2(1.02, 0.09),
      new THREE.Vector2(0.72, 0.18),
      new THREE.Vector2(0.32, 0.32),
      new THREE.Vector2(0.26, 0.56),
      new THREE.Vector2(0.45, 0.68),
      new THREE.Vector2(1.18, 0.88),
      new THREE.Vector2(1.36, 1.12),
      new THREE.Vector2(1.26, 1.16),
      new THREE.Vector2(1.04, 0.96),
      new THREE.Vector2(0.0, 0.84),
    ];
    const diyaGeo = track(new THREE.LatheGeometry(lathePts, 64));
    const diyaMesh = new THREE.Mesh(diyaGeo, brassMat);
    stage.add(diyaMesh);

    // Subtle brass rim ring
    const rimRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.31, 0.035, 14, 64)),
      darkBrassMat
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 1.13;
    stage.add(rimRing);

    // 2. Sculpted Brass Lotus Petals around the pedestal
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.24, 0.22, 0.16, 0.54);
    petalShape.quadraticCurveTo(0, 0.72, 0, 0.76);
    petalShape.quadraticCurveTo(0, 0.72, -0.16, 0.54);
    petalShape.quadraticCurveTo(-0.24, 0.22, 0, 0);
    const petalGeo = track(
      new THREE.ExtrudeGeometry(petalShape, {
        depth: 0.035,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2,
      })
    );

    const petalCount = 12;
    for (let i = 0; i < petalCount; i += 1) {
      const angle = (i / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? brassMat : darkBrassMat);
      petal.position.set(Math.cos(angle) * 0.76, 0.14, Math.sin(angle) * 0.76);
      petal.rotation.y = -angle + Math.PI / 2;
      petal.rotation.x = -0.82;
      stage.add(petal);
    }

    // 3. Glowing Golden Oil Pool inside the Diya
    const oilPool = new THREE.Mesh(
      track(new THREE.CircleGeometry(1.06, 48)),
      oilMat
    );
    oilPool.rotation.x = -Math.PI / 2;
    oilPool.position.y = 0.96;
    stage.add(oilPool);

    // Cotton Wick
    const wick = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.035, 0.05, 0.26, 12)),
      track(new THREE.MeshStandardMaterial({ color: 0xf5ecd7, roughness: 0.9 }))
    );
    wick.position.set(0.32, 1.06, 0.18);
    wick.rotation.z = -0.25;
    stage.add(wick);

    // 4. Realistic 3D Flickering Flame (Outer Saffron + Inner White-Gold Core)
    const flameGroup = new THREE.Group();
    flameGroup.position.set(0.36, 1.18, 0.18);
    stage.add(flameGroup);

    const outerFlameGeo = track(new THREE.SphereGeometry(0.16, 24, 24));
    outerFlameGeo.scale(0.82, 2.15, 0.82);
    const outerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xff8c1a,
        transparent: true,
        opacity: 0.86,
      })
    );
    const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
    outerFlame.position.y = 0.22;
    flameGroup.add(outerFlame);

    const innerFlameGeo = track(new THREE.SphereGeometry(0.085, 20, 20));
    innerFlameGeo.scale(0.75, 1.9, 0.75);
    const innerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.96,
      })
    );
    const innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
    innerFlame.position.y = 0.16;
    flameGroup.add(innerFlame);

    // 5. Sacred Mandala Halo Ring behind the Diya
    const mandalaRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.05, 0.015, 12, 120)),
      track(new THREE.MeshBasicMaterial({ color: 0xd4a017, transparent: true, opacity: 0.35 }))
    );
    mandalaRing.position.set(0, 1.1, -0.8);
    stage.add(mandalaRing);

    // 6. Rising Warm Golden Embers
    const emberCount = 80;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i += 1) {
      emberPos[i * 3] = (Math.random() - 0.5) * 2.4;
      emberPos[i * 3 + 1] = 0.8 + Math.random() * 2.8;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
    }
    const emberGeo = track(new THREE.BufferGeometry());
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = track(
      new THREE.PointsMaterial({
        color: 0xf7d070,
        size: 0.055,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    const embers = new THREE.Points(emberGeo, emberMat);
    stage.add(embers);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e) => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      pointer.tx = (e.clientX / w - 0.5) * 2;
      pointer.ty = (e.clientY / h - 0.5) * 2;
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

      // Gentle brass diya rotation & pointer parallax
      stage.rotation.y = Math.sin(t * 0.35) * 0.25 + pointer.x * 0.32;
      stage.rotation.x = pointer.y * 0.1;

      // Natural flame flicker
      const flicker = 1 + Math.sin(t * 11) * 0.06 + Math.cos(t * 17) * 0.04;
      flameGroup.scale.set(1 / Math.sqrt(flicker), flicker, 1 / Math.sqrt(flicker));
      flameGroup.rotation.z = Math.sin(t * 7) * 0.05;
      flameLight.intensity = 2.9 + Math.sin(t * 12) * 0.45;

      mandalaRing.rotation.z = t * 0.12;
      embers.rotation.y = t * 0.08;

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
      disposables.forEach((d) => d?.dispose?.());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="gl thread-hero" aria-hidden="true" style={{ zIndex: 1, pointerEvents: 'none' }} />;
}
