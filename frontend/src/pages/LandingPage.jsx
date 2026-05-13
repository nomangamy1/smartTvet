import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const IMAGES = ['/I1.png', '/I2.png'];

const STATS = [
  { num: '4,200+', label: 'Students enrolled' },
  { num: '38',     label: 'Programmes' },
  { num: '100%',   label: 'Digital process' },
];

const STEPS = [
  { n: '01', title: 'Digital enrollment',  body: 'Apply online and upload your documents. No queues, no paperwork — just a seamless start to your education.' },
  { n: '02', title: 'Unified learning',    body: 'Access course materials, virtual classrooms, and assignments through your secure institutional dashboard.' },
  { n: '03', title: 'Competency tracking', body: 'Monitor skill development in real-time, aligned with national industrial standards.' },
];

const S = {
  /* hero */
  heroWrap: {
    position: 'relative', height: '100vh', minHeight: 480, overflow: 'hidden',
    display: 'flex', flexDirection: 'column', justifyContent: 'center',
    alignItems: 'center', textAlign: 'center', padding: '0 8%',
  },
  bgSlide: (src, visible) => ({
    position: 'absolute', inset: 0,
    backgroundImage: `url('${src}')`,
    backgroundSize: 'cover', backgroundPosition: 'center',
    opacity: visible ? 1 : 0,
    transition: 'opacity 1.2s ease-in-out',
    zIndex: 0,
  }),
  overlay: {
    position: 'absolute', inset: 0,
    background: 'linear-gradient(rgba(6,11,20,.65), rgba(6,11,20,.92))',
    zIndex: 1,
  },
  heroContent: { position: 'relative', zIndex: 2, width: '100%', maxWidth: 700 },
  eyebrow: {
    fontSize: 11, fontWeight: 700, color: '#38bdf8', textTransform: 'uppercase',
    letterSpacing: '.12em', marginBottom: 14, border: '1px solid rgba(56,189,248,.25)',
    padding: '4px 14px', borderRadius: 20, display: 'inline-block',
  },
  h1: { fontSize: 'clamp(2rem,6vw,3.5rem)', fontWeight: 900, lineHeight: 1.1, letterSpacing: '-.02em', marginBottom: 16 },
  accent: { color: '#38bdf8' },
  heroP: { fontSize: 'clamp(.9rem,2.5vw,1.1rem)', maxWidth: 600, color: '#94a3b8', marginBottom: 32, lineHeight: 1.6, margin: '0 auto 32px' },
  btns: { display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' },
  primaryBtn: { padding: '13px 32px', borderRadius: 50, border: 'none', background: '#38bdf8', color: '#0f172a', fontWeight: 800, cursor: 'pointer', fontSize: '.95rem' },
  secondaryBtn: { padding: '13px 32px', borderRadius: 50, border: '1px solid rgba(255,255,255,.25)', background: 'transparent', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: '.95rem' },

  /* dots */
  dots: { display: 'flex', gap: 8, justifyContent: 'center', marginTop: 24 },
  dot: (active) => ({
    width: active ? 24 : 8, height: 8, borderRadius: 4,
    background: active ? '#38bdf8' : 'rgba(255,255,255,.25)',
    transition: 'all .4s ease', cursor: 'pointer',
  }),

  /* stats */
  statsRow: { display: 'flex', borderTop: '1px solid rgba(255,255,255,.08)', marginTop: 32, paddingTop: 24 },
  stat: (border) => ({
    flex: 1, textAlign: 'center', padding: '0 20px',
    borderLeft: border ? '1px solid rgba(255,255,255,.08)' : 'none',
  }),
  statNum: { fontSize: '1.5rem', fontWeight: 900, color: '#38bdf8' },
  statLabel: { fontSize: 11, color: '#64748b', marginTop: 2, textTransform: 'uppercase', letterSpacing: '.05em' },

  /* journey */
  journey: { padding: '48px 8% 40px', background: '#0f172a' },
  sectionLabel: { fontSize: 11, fontWeight: 700, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 8 },
  sectionTitle: { fontSize: '1.5rem', fontWeight: 800, color: '#fff', marginBottom: 4 },
  sectionSub: { fontSize: '.85rem', color: '#64748b', marginBottom: 28 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 },
  card: { padding: '22px 20px', background: '#1e293b', borderRadius: 16, border: '1px solid #334155' },
  cardNum: { fontSize: '1.8rem', fontWeight: 900, color: '#38bdf8', opacity: .45, marginBottom: 10, lineHeight: 1 },
  cardTitle: { fontSize: '.9rem', fontWeight: 700, color: '#e2e8f0', marginBottom: 8 },
  cardP: { fontSize: '.78rem', color: '#64748b', lineHeight: 1.55 },

  /* footer */
  footer: { padding: '20px 8%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #1e293b', background: '#060b14' },
  footerBrand: { fontSize: '.8rem', fontWeight: 700, color: '#38bdf8' },
  footerCopy: { fontSize: '.75rem', color: '#475569' },
};

export default function LandingPage() {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setCurrent(prev => (prev + 1) % IMAGES.length);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ background: '#060b14', color: '#fff', fontFamily: "'Inter', sans-serif" }}>

      {/* ── Hero with crossfade backgrounds ── */}
      <section style={S.heroWrap}>

        {IMAGES.map((src, i) => (
          <div key={src} style={S.bgSlide(src, i === current)} />
        ))}

        <div style={S.overlay} />

        <div style={S.heroContent}>
          <div style={S.eyebrow}>SmartTvet Kenya</div>

          <h1 style={S.h1}>
            Your <span style={S.accent}>Digital Campus</span><br />Awaits.
          </h1>

          <p style={S.heroP}>
            The integrated learning ecosystem for technical excellence — manage your academic journey
            from initial application to professional certification.
          </p>

          <div style={S.btns}>
            <button style={S.primaryBtn}  onClick={() => navigate('/login')}>Enter student portal</button>
            <button style={S.secondaryBtn} onClick={() => navigate('/register')}>Apply to join</button>
          </div>

          {/* Slide indicator dots */}
          <div style={S.dots}>
            {IMAGES.map((_, i) => (
              <div key={i} style={S.dot(i === current)} onClick={() => setCurrent(i)} />
            ))}
          </div>

          {/* Stats */}
          <div style={S.statsRow}>
            {STATS.map((s, i) => (
              <div key={s.label} style={S.stat(i > 0)}>
                <div style={S.statNum}>{s.num}</div>
                <div style={S.statLabel}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Journey ── */}
      <section style={S.journey}>
        <div style={S.sectionLabel}>How it works</div>
        <div style={S.sectionTitle}>The digital school experience</div>
        <div style={S.sectionSub}>Simple. Paperless. Efficient.</div>
        <div style={S.grid}>
          {STEPS.map(s => (
            <div key={s.n} style={S.card}>
              <div style={S.cardNum}>{s.n}</div>
              <h3 style={S.cardTitle}>{s.title}</h3>
              <p style={S.cardP}>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={S.footer}>
        <div style={S.footerBrand}>SmartTvet</div>
        <div style={S.footerCopy}>© 2026 SmartTvet Kenya · Technical Excellence through Digital Innovation</div>
      </footer>

    </div>
  );
}