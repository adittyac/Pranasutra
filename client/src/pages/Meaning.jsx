import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';

const LogoEmblem3D = lazy(() => import('../components/LogoEmblem3D.jsx'));

const webgl = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch {
    return false;
  }
};

const LOGO_ELEMENTS = [
  {
    id: 'lotus',
    num: '1',
    title: '1. The Lotus – Healing and Renewal',
    copy: 'The lotus represents purity, growth, hope and the ability to rise above challenges. It reflects our belief that every individual deserves an opportunity to live a healthier life.',
    accent: '#1B9E77',
  },
  {
    id: 'human',
    num: '2',
    title: '2. The Human Figure – Life and Humanity',
    copy: 'The human figure represents every individual at the centre of our healthcare ecosystem. It reminds us that healthcare is ultimately about people, their wellbeing and their lives.',
    accent: '#0B4F6C',
  },
  {
    id: 'cross',
    num: '3',
    title: '3. The Medical Cross – Healthcare and Protection',
    copy: 'The medical cross symbolises medical assistance, professional care and our commitment to supporting people through their healthcare journey.',
    accent: '#0B4F6C',
  },
  {
    id: 'thread',
    num: '4',
    title: '4. The Golden Thread – Connection',
    copy: 'The flowing golden thread is the heart of our identity. It represents the connection between patients, doctors, health camps and medical services. It symbolises the idea that no one should feel disconnected from healthcare.',
    accent: '#D4A017',
  },
  {
    id: 'halo',
    num: '5',
    title: '5. The Circular Halo – Unity and Continuity',
    copy: 'The surrounding circle represents a complete and connected healthcare ecosystem, where every service and individual has an important place.',
    accent: '#1B9E77',
  },
];

const BRAND_COLOURS = [
  { name: 'Deep Teal', hex: '#0B4F6C', meaning: 'Trust, reliability and professionalism.' },
  { name: 'Emerald Green', hex: '#1B9E77', meaning: 'Health, nature, growth and renewal.' },
  { name: 'Golden Gold', hex: '#D4A017', meaning: 'Hope, warmth and the value of human life.' },
];

export default function Meaning() {
  const [gl] = useState(webgl);
  const [activePart, setActivePart] = useState(null);
  const [viewMode, setViewMode] = useState('crest');

  return (
    <div className="meaning-page">
      <section className="meaning-hero">
        <div className="wrap meaning-hero-grid">
          <div>
            <p className="sanskrit-kicker">प्राणसूत्र — The Thread of Life</p>
            <h1 className="serif">The Meaning Behind Prāṇasūtra</h1>
            <p className="meaning-lead">
              <strong>Prāṇasūtra</strong> is a name inspired by two Sanskrit words:
            </p>

            <div className="etym-grid">
              <div className="etym-card">
                <h3>Prāṇa (प्राण)</h3>
                <p>Life, breath and the vital energy that sustains every living being.</p>
              </div>
              <div className="etym-card">
                <h3>Sūtra (सूत्र)</h3>
                <p>A thread, connection or guiding principle that brings different elements together.</p>
              </div>
            </div>

            <div className="meaning-quote">
              <p>
                Together, <strong>Prāṇasūtra represents the thread that connects lives through healthcare, compassion and human connection.</strong>
              </p>
              <p className="meaning-vision">
                Our vision is to create a connected healthcare ecosystem where patients, doctors and communities come together to make healthcare more accessible, organised and meaningful.
              </p>
            </div>
          </div>

          <div className="meaning-crest-card">
            <img src="/pranasutra-logo.png" alt="Official Prāṇasūtra logo" className="meaning-crest-img" />
          </div>
        </div>
      </section>

      <section className="alt">
        <div className="wrap">
          <div className="row between" style={{ marginBottom: 24 }}>
            <div>
              <h2 className="serif">The Story Behind Our Logo</h2>
              <p className="sub" style={{ marginBottom: 0 }}>
                Every element in the Prāṇasūtra logo represents a part of our healthcare philosophy.
              </p>
            </div>
            {gl && (
              <div className="tabs" style={{ margin: 0 }}>
                <button type="button" className={viewMode === 'crest' ? 'on' : ''} onClick={() => setViewMode('crest')}>
                  Logo Emblem
                </button>
                <button type="button" className={viewMode === '3d' ? 'on' : ''} onClick={() => setViewMode('3d')}>
                  3D View
                </button>
              </div>
            )}
          </div>

          <div className="logo-story-grid">
            <div className="emblem-stage">
              {viewMode === '3d' && gl ? (
                <Suspense fallback={<div className="center">Loading…</div>}>
                  <LogoEmblem3D activePart={activePart} />
                </Suspense>
              ) : (
                <div className="emblem-2d-box">
                  <img src="/pranasutra-logo.png" alt="Prāṇasūtra logo" />
                </div>
              )}

              {viewMode === '3d' && (
                <div className="emblem-bar">
                  <span>{activePart ? LOGO_ELEMENTS.find((x) => x.id === activePart)?.title : 'Drag to rotate emblem'}</span>
                  {activePart && (
                    <button type="button" className="btn sm out" style={{ background: '#fff' }} onClick={() => setActivePart(null)}>
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="story-list">
              {LOGO_ELEMENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={'story-item' + (activePart === item.id ? ' on' : '')}
                  onMouseEnter={() => setActivePart(item.id)}
                  onClick={() => setActivePart((cur) => (cur === item.id ? null : item.id))}
                >
                  <span className="story-num" style={{ background: item.accent }}>{item.num}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.copy}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <h2 className="serif">Our Brand Colours</h2>
          <p className="sub">Three primary tones reflect trust, living renewal, and human warmth.</p>
          <div className="colour-grid">
            {BRAND_COLOURS.map((c) => (
              <div key={c.name} className="card colour-card">
                <div className="colour-swatch" style={{ background: c.hex }}>
                  <span>{c.hex}</span>
                </div>
                <h3>{c.name}</h3>
                <p>{c.meaning}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="alt">
        <div className="wrap phil-grid">
          <div className="card phil-card">
            <h2 className="serif">Our Philosophy</h2>
            <p className="phil-p">
              At Prāṇasūtra, we believe healthcare should go beyond treating illness. It should focus on prevention, awareness, accessibility and continuous care.
            </p>
            <p className="phil-p">
              Through community health camps, doctor appointments, patient records and digital healthcare services, we aim to bring people and healthcare providers closer together.
            </p>
          </div>

          <div className="promise-card">
            <h3 style={{ color: '#D6F5E8', marginBottom: 6 }}>Our Promise</h3>
            <div className="promise-pillars">Connect • Care • Heal</div>
            <p className="promise-italic">The Thread of Life, for a Healthier Tomorrow.</p>
            <div className="promise-divider" />
            <p className="promise-sign">Prāṇasūtra — Connecting Lives Through Care.</p>
            <div className="row" style={{ marginTop: 20 }}>
              <Link className="btn" style={{ background: '#1B9E77' }} to="/#camps">Find a health camp</Link>
              <Link className="btn out" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.4)' }} to="/register">Create account</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
