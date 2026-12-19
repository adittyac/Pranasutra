import { useEffect, useRef } from 'react';
import * as T from 'three';

/* Sculpted 3D Pranasutra Emblem with botanical cupped lotus petals,
   human figure, medical cross, golden thread, and circular halo. */
function makeCuppedPetal(length, width, cup) {
  const geo = new T.PlaneGeometry(1, 1, 14, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5;
    const nx = (u - 0.5) * 2;
    const profile = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.9);
    const x = nx * width * 0.5 * profile;
    const y = v * length;
    const z = -cup * (1 - nx * nx) * Math.sin(v * Math.PI) + 0.14 * Math.pow(v, 2);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export default function LogoEmblem3D({ activePart = null }) {
  const cvRef = useRef(null);
  const partRef = useRef(activePart);
  partRef.current = activePart;

  useEffect(() => {
    const cv = cvRef.current;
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
    const cam = new T.PerspectiveCamera(40, 1, 0.1, 80);
    cam.position.set(0, 0.15, 8.6);

    scene.add(new T.HemisphereLight(0xfaf9f6, 0xd6f5e8, 1.0));
    const dir = new T.DirectionalLight(0xfff7e6, 1.35);
    dir.position.set(4, 6, 8);
    scene.add(dir);
    const fill = new T.DirectionalLight(0xd6f5e8, 0.6);
    fill.position.set(-5, 2, -4);
    scene.add(fill);

    const root = new T.Group();
    scene.add(root);

    const mats = {
      lotusA: new T.MeshPhysicalMaterial({ color: 0x0b4f6c, emissive: 0x042533, emissiveIntensity: 0.15, roughness: 0.34, clearcoat: 0.4, side: T.DoubleSide }),
      lotusB: new T.MeshPhysicalMaterial({ color: 0x1b9e77, emissive: 0x094533, emissiveIntensity: 0.18, roughness: 0.34, clearcoat: 0.4, side: T.DoubleSide }),
      human: new T.MeshPhysicalMaterial({ color: 0x0b4f6c, emissive: 0x073447, emissiveIntensity: 0.2, roughness: 0.3, clearcoat: 0.5 }),
      cross: new T.MeshPhysicalMaterial({ color: 0x0b4f6c, emissive: 0x042533, emissiveIntensity: 0.18, roughness: 0.28, clearcoat: 0.55 }),
      thread: new T.MeshPhysicalMaterial({ color: 0xd4a017, emissive: 0x705107, emissiveIntensity: 0.3, metalness: 0.72, roughness: 0.22, clearcoat: 0.65 }),
      halo: new T.MeshPhysicalMaterial({ color: 0x1b9e77, emissive: 0x094533, emissiveIntensity: 0.15, roughness: 0.32 }),
      star: new T.MeshPhysicalMaterial({ color: 0xd4a017, emissive: 0x705107, emissiveIntensity: 0.35, metalness: 0.78, roughness: 0.2 }),
    };

    // 1. Botanical Cupped Lotus Petals
    const lotusGroup = new T.Group();
    const petalGeo = makeCuppedPetal(1.72, 0.92, 0.2);
    [-0.95, -0.48, 0.48, 0.95].forEach((ang, i) => {
      const m = new T.Mesh(petalGeo, i === 0 || i === 3 ? mats.lotusB : mats.lotusA);
      m.position.set(0, -1.75, i === 0 || i === 3 ? -0.1 : 0.04);
      m.rotation.z = ang;
      m.rotation.x = i === 0 || i === 3 ? -0.15 : 0.08;
      lotusGroup.add(m);
    });
    root.add(lotusGroup);

    // 2. Human Figure
    const humanGroup = new T.Group();
    const leftArm = new T.CatmullRomCurve3([new T.Vector3(0, -1.55, 0.06), new T.Vector3(0, -0.95, 0.08), new T.Vector3(-0.56, -0.35, 0.08)]);
    const rightArm = new T.CatmullRomCurve3([new T.Vector3(0, -1.55, 0.06), new T.Vector3(0, -0.95, 0.08), new T.Vector3(0.56, -0.35, 0.08)]);
    humanGroup.add(new T.Mesh(new T.TubeGeometry(leftArm, 28, 0.095, 12, false), mats.human));
    humanGroup.add(new T.Mesh(new T.TubeGeometry(rightArm, 28, 0.095, 12, false), mats.human));
    const head = new T.Mesh(new T.SphereGeometry(0.19, 24, 24), mats.human);
    head.position.set(0, -0.45, 0.08);
    humanGroup.add(head);
    root.add(humanGroup);

    // 3. Medical Cross
    const crossGroup = new T.Group();
    const r = 0.12, arm = 0.36, span = 0.86;
    const cs = new T.Shape();
    cs.moveTo(-arm + r, span);
    cs.lineTo(arm - r, span);
    cs.quadraticCurveTo(arm, span, arm, span - r);
    cs.lineTo(arm, arm);
    cs.lineTo(span - r, arm);
    cs.quadraticCurveTo(span, arm, span, arm - r);
    cs.lineTo(span, -arm + r);
    cs.quadraticCurveTo(span, -arm, span - r, -arm);
    cs.lineTo(arm, -arm);
    cs.lineTo(arm, -span + r);
    cs.quadraticCurveTo(arm, -span, arm - r, -span);
    cs.lineTo(-arm + r, -span);
    cs.quadraticCurveTo(-arm, -span, -arm, -span + r);
    cs.lineTo(-arm, -arm);
    cs.lineTo(-span + r, -arm);
    cs.quadraticCurveTo(-span, -arm, -span, -arm + r);
    cs.lineTo(-span, arm - r);
    cs.quadraticCurveTo(-span, arm, -span + r, arm);
    cs.lineTo(-arm, arm);
    cs.lineTo(-arm, span - r);
    cs.quadraticCurveTo(-arm, span, -arm + r, span);

    const crossMesh = new T.Mesh(
      new T.ExtrudeGeometry(cs, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4 }),
      mats.cross
    );
    crossMesh.position.set(0, 1.05, -0.11);
    crossGroup.add(crossMesh);
    root.add(crossGroup);

    // 4. Golden Thread
    const threadGroup = new T.Group();
    const threadCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.55, -1.9, 0.22),
      new T.Vector3(0.05, -1.72, 0.28),
      new T.Vector3(0.68, -0.95, 0.3),
      new T.Vector3(0.45, -0.25, 0.28),
      new T.Vector3(-0.62, 0.35, 0.28),
      new T.Vector3(-0.55, 0.98, 0.3),
      new T.Vector3(0.32, 1.48, 0.28),
      new T.Vector3(0.56, 2.02, 0.12),
    ]);
    threadGroup.add(new T.Mesh(new T.TubeGeometry(threadCurve, 100, 0.078, 12, false), mats.thread));
    root.add(threadGroup);

    // 5. Circular Halo & Top Star
    const haloGroup = new T.Group();
    const arc = new T.Mesh(new T.TorusGeometry(2.35, 0.055, 16, 96, Math.PI * 1.45), mats.halo);
    arc.position.set(0, 0.25, -0.05);
    arc.rotation.z = -Math.PI * 0.225;
    haloGroup.add(arc);

    const starShape = new T.Shape();
    starShape.moveTo(0, 0.32);
    starShape.quadraticCurveTo(0.05, 0.05, 0.26, 0);
    starShape.quadraticCurveTo(0.05, -0.05, 0, -0.32);
    starShape.quadraticCurveTo(-0.05, -0.05, -0.26, 0);
    starShape.quadraticCurveTo(-0.05, 0.05, 0, 0.32);
    const starMesh = new T.Mesh(
      new T.ExtrudeGeometry(starShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }),
      mats.star
    );
    starMesh.position.set(0, 2.6, -0.04);
    haloGroup.add(starMesh);
    root.add(haloGroup);

    const groups = { lotus: lotusGroup, human: humanGroup, cross: crossGroup, thread: threadGroup, halo: haloGroup };

    let drag = false, px = 0, py = 0, yaw = 0.2, pitch = 0.05, vy = 0, vp = 0;
    const down = (e) => { drag = true; px = e.clientX; py = e.clientY; };
    const move = (e) => {
      if (!drag) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX; py = e.clientY;
      vy = dx * 0.009; vp = dy * 0.007;
      yaw += vy;
      pitch = Math.max(-0.65, Math.min(0.65, pitch + vp));
    };
    const up = () => { drag = false; };
    cv.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);

    let vis = true, raf = 0;
    const io = new IntersectionObserver((es) => { vis = es[0].isIntersecting; });
    io.observe(cv);

    const resize = () => {
      const w = cv.clientWidth, hh = cv.clientHeight;
      if (!w || !hh) return;
      renderer.setSize(w, hh, false);
      cam.aspect = w / hh;
      cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();

    const frame = (t) => {
      const sel = partRef.current;
      if (!drag && !reduce) yaw = sel ? Math.sin(t * 0.65) * 0.26 : yaw + 0.0025 + vy;
      if (!drag) {
        pitch = Math.max(-0.65, Math.min(0.65, pitch + vp));
        vy *= 0.92; vp *= 0.92;
      }
      root.rotation.y += (yaw - root.rotation.y) * 0.08;
      root.rotation.x += (pitch - root.rotation.x) * 0.08;

      Object.entries(groups).forEach(([k, grp]) => {
        const targetS = sel === k ? 1.06 : !sel ? 1 : 0.96;
        const s = grp.scale.x + (targetS - grp.scale.x) * 0.12;
        grp.scale.setScalar(s);
      });

      mats.lotusA.emissiveIntensity = sel === 'lotus' ? 0.65 : sel ? 0.06 : 0.16;
      mats.lotusB.emissiveIntensity = sel === 'lotus' ? 0.65 : sel ? 0.06 : 0.18;
      mats.human.emissiveIntensity = sel === 'human' ? 0.7 : sel ? 0.08 : 0.2;
      mats.cross.emissiveIntensity = sel === 'cross' ? 0.7 : sel ? 0.08 : 0.18;
      mats.thread.emissiveIntensity = sel === 'thread' ? 0.85 : sel ? 0.14 : 0.3;
      mats.halo.emissiveIntensity = sel === 'halo' ? 0.65 : sel ? 0.06 : 0.15;
      mats.star.emissiveIntensity = sel === 'halo' ? 0.85 : sel ? 0.15 : 0.35;

      renderer.render(scene, cam);
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (vis) frame(performance.now() / 1000);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      io.disconnect();
      ro.disconnect();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={cvRef} className="emblem3d-cv" aria-label="Interactive 3D Prāṇasūtra emblem" />;
}
