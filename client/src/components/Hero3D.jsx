import { useEffect, useRef } from 'react';
import * as T from 'three';

/* Realistic Botanical 3D Violet Lotuses:
   Main full-bloom violet lotus flanked by two companion violet lotus blooms/buds
   resting on deep emerald-teal lily pads, positioned cleanly behind hero content. */
function makePetalGeometry(length, maxWidth, cupDepth, curlOut) {
  const geo = new T.PlaneGeometry(1, 1, 18, 26);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5;
    const nx = (u - 0.5) * 2;
    const profile = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.88);
    const x = nx * maxWidth * 0.5 * profile;
    const y = v * length - 0.08 * curlOut * Math.pow(v, 3);
    const zBowl = -cupDepth * (1 - nx * nx) * Math.sin(v * Math.PI);
    const zArch = curlOut * Math.pow(v, 2.15) - 0.16 * Math.sin(v * Math.PI);
    pos.setXYZ(i, x, y, zBowl + zArch);
  }
  geo.computeVertexNormals();
  return geo;
}

function makePetalTexture(baseHex, midHex, tipHex, veinColor = 'rgba(255,255,255,0.22)') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.54, midHex);
  grad.addColorStop(1, tipHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.lineWidth = 1.15;
  for (let i = -14; i <= 14; i++) {
    ctx.strokeStyle = i % 2 === 0 ? veinColor : 'rgba(59, 25, 96, 0.12)';
    ctx.beginPath();
    ctx.moveTo(256 + i * 4, 512);
    ctx.quadraticCurveTo(256 + i * 14, 240, 256 + i * 16, 8);
    ctx.stroke();
  }

  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function buildLotusBloom({
  innerMat,
  midMat,
  outerMat,
  leafMat,
  openFactor = 1,
  includePad = true,
}) {
  const group = new T.Group();
  const layers = [];

  if (includePad) {
    const leafShape = new T.Shape();
    const leafR = 3.1;
    leafShape.moveTo(0, 0);
    for (let i = 0; i <= 56; i++) {
      const a = 0.16 + (i / 56) * (Math.PI * 2 - 0.32);
      const wave = 1 + 0.02 * Math.sin(a * 9);
      leafShape.lineTo(Math.cos(a) * leafR * wave, Math.sin(a) * leafR * wave);
    }
    leafShape.closePath();
    const leafGeo = new T.ExtrudeGeometry(leafShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    leafGeo.rotateX(-Math.PI / 2);
    const pad = new T.Mesh(leafGeo, leafMat);
    pad.position.y = -0.32;
    group.add(pad);
  }

  // Receptacle (Padmakosha)
  const pod = new T.Mesh(
    new T.CylinderGeometry(0.5, 0.18, 0.62, 28),
    new T.MeshPhysicalMaterial({ color: 0x1b9e77, roughness: 0.48, clearcoat: 0.15 })
  );
  pod.position.y = 0.3;
  group.add(pod);

  const cap = new T.Mesh(
    new T.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.35),
    new T.MeshPhysicalMaterial({ color: 0xd4a017, roughness: 0.52 })
  );
  cap.scale.y = 0.28;
  cap.position.y = 0.58;
  group.add(cap);

  // Saffron-gold stamens
  const filGeo = new T.CylinderGeometry(0.011, 0.015, 0.55, 6);
  const filMat = new T.MeshStandardMaterial({ color: 0xf8e6b0, roughness: 0.4 });
  const antGeo = new T.SphereGeometry(0.034, 8, 8);
  const antMat = new T.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.32 });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 0.51 + (i % 2) * 0.06;
    const st = new T.Group();
    const fil = new T.Mesh(filGeo, filMat);
    fil.position.y = 0.27;
    const ant = new T.Mesh(antGeo, antMat);
    ant.scale.set(0.8, 1.5, 0.8);
    ant.position.y = 0.55;
    st.add(fil, ant);
    st.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
    st.rotation.y = -a;
    st.rotation.z = -0.32 - (i % 2) * 0.1;
    group.add(st);
  }

  const addLayer = (count, len, width, cup, curl, tilt, radius, yOff, phaseOffset, mat) => {
    const pGeo = makePetalGeometry(len, width, cup, curl);
    for (let i = 0; i < count; i++) {
      const holder = new T.Group();
      holder.rotation.y = ((i + phaseOffset) / count) * Math.PI * 2;
      const petal = new T.Mesh(pGeo, mat);
      petal.position.set(0, yOff, radius);
      const t = tilt * openFactor;
      petal.rotation.x = t;
      holder.add(petal);
      group.add(holder);
      layers.push({ petal, baseTilt: t });
    }
  };

  addLayer(6, 1.55, 0.86, 0.22, 0.14, 0.36, 0.35, 0.06, 0, innerMat);
  addLayer(8, 1.95, 1.08, 0.26, 0.32, 0.68, 0.45, 0.02, 0.5, midMat);
  addLayer(10, 2.25, 1.22, 0.28, 0.5, 1.04, 0.55, -0.04, 0.25, outerMat);
  addLayer(5, 1.8, 0.9, 0.14, 0.65, 1.3, 0.56, -0.1, 0.1, leafMat);

  return { group, layers };
}

export default function Hero3D() {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(36, 1, 0.1, 80);
    cam.position.set(0, 3.2, 9.6);
    cam.lookAt(0, 0.35, 0);

    scene.add(new T.HemisphereLight(0xfaf9f6, 0xd6f5e8, 1.05));
    const sun = new T.DirectionalLight(0xfff6e5, 1.35);
    sun.position.set(5, 9, 6);
    scene.add(sun);
    const rim = new T.DirectionalLight(0xe9d5ff, 0.8);
    rim.position.set(-6, 4, -5);
    scene.add(rim);

    // Rich botanical violet petal textures and natural matte sage-emerald lily pad
    const innerTex = makePetalTexture('#6d28d9', '#a78bfa', '#f5f3ff');
    const midTex = makePetalTexture('#5b21b6', '#8b5cf6', '#ede9fe');
    const outerTex = makePetalTexture('#4c1d95', '#7c3aed', '#ddd6fe');
    const leafTex = makePetalTexture('#144734', '#1d6349', '#2b8260', 'rgba(214,245,232,0.16)');

    const innerMat = new T.MeshPhysicalMaterial({ map: innerTex, roughness: 0.4, clearcoat: 0.15, side: T.DoubleSide });
    const midMat = new T.MeshPhysicalMaterial({ map: midTex, roughness: 0.42, clearcoat: 0.15, side: T.DoubleSide });
    const outerMat = new T.MeshPhysicalMaterial({ map: outerTex, roughness: 0.45, clearcoat: 0.12, side: T.DoubleSide });
    const leafMat = new T.MeshStandardMaterial({ map: leafTex, roughness: 0.72, metalness: 0.02 });

    const cluster = new T.Group();
    scene.add(cluster);

    const mainBloom = buildLotusBloom({ innerMat, midMat, outerMat, leafMat, openFactor: 1, includePad: true });
    cluster.add(mainBloom.group);

    // Companion violet lotus 2 (semi-open bloom slightly behind & left)
    const sideBloomA = buildLotusBloom({ innerMat, midMat, outerMat, leafMat, openFactor: 0.72, includePad: true });
    sideBloomA.group.scale.setScalar(0.54);
    sideBloomA.group.position.set(-2.45, -0.18, -1.55);
    sideBloomA.group.rotation.set(0.08, 0.8, 0.06);
    cluster.add(sideBloomA.group);

    // Companion violet lotus 3 (budding bloom behind & right)
    const sideBloomB = buildLotusBloom({ innerMat, midMat, outerMat, leafMat, openFactor: 0.5, includePad: false });
    sideBloomB.group.scale.setScalar(0.46);
    sideBloomB.group.position.set(2.35, -0.05, -1.4);
    sideBloomB.group.rotation.set(-0.06, -0.6, -0.08);
    cluster.add(sideBloomB.group);

    const allLayers = [...mainBloom.layers, ...sideBloomA.layers, ...sideBloomB.layers];

    let drag = false, px = 0, py = 0, yaw = 0.22, pitch = 0.05, vy = 0, vp = 0;
    const onDown = (e) => { drag = true; px = e.clientX; py = e.clientY; };
    const onMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX; py = e.clientY;
      vy = dx * 0.008; vp = dy * 0.005;
      yaw += vy;
      pitch = Math.max(-0.32, Math.min(0.42, pitch + vp));
    };
    const onUp = () => { drag = false; };

    cv.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);

    let vis = true, raf = 0;
    const io = new IntersectionObserver((es) => { vis = es[0].isIntersecting; });
    io.observe(cv);

    const size = () => {
      const w = cv.clientWidth, hh = cv.clientHeight;
      if (!w || !hh) return;
      renderer.setSize(w, hh, false);
      cam.aspect = w / hh;
      cam.updateProjectionMatrix();
      const wide = w > 880;
      cluster.position.set(wide ? 2.25 : 0, wide ? -0.35 : 0.75, -0.3);
      cluster.scale.setScalar(wide ? 0.74 : 0.54);
    };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    size();

    const frame = (t) => {
      if (!drag && !reduce) yaw += 0.0018 + vy;
      if (!drag) {
        pitch = Math.max(-0.32, Math.min(0.42, pitch + vp));
        vy *= 0.92;
        vp *= 0.92;
      }
      cluster.rotation.y = yaw;
      cluster.rotation.x = pitch;

      if (!reduce) {
        const sway = Math.sin(t * 0.85) * 0.022;
        allLayers.forEach((l) => {
          l.petal.rotation.x = l.baseTilt + sway;
        });
      }
      renderer.render(scene, cam);
    };

    if (reduce) {
      frame(0);
    } else {
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (vis) frame(performance.now() / 1000);
      };
      loop();
    }

    return () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      io.disconnect();
      ro.disconnect();
      innerTex.dispose();
      midTex.dispose();
      outerTex.dispose();
      leafTex.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={ref} className="gl" aria-label="Interactive 3D violet lotuses" />;
}
