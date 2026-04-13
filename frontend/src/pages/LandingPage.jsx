import React from 'react';
import { useNavigate } from 'react-router-dom';

const LandingPage = () => {
  const navigate = useNavigate();
  const IMAGE_URL = "https://images.unsplash.com/photo-1523240632013-610c60993a91?q=80&w=1600&auto=format&fit=crop";
  
  return (
    <div style={{ minHeight: '100vh', background: '#060b14', color: 'white', fontFamily: "'Inter', sans-serif" }}>
      {/* Hero Section */}
      <section style={{ 
        height: '85vh', 
        backgroundImage: `linear-gradient(rgba(6, 11, 20, 0.6), rgba(6, 11, 20, 0.9)), url('${IMAGE_URL}')`,
        backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed',
        display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '0 8%'
      }}>
        <h1 style={{ fontSize: 'clamp(2.5rem, 8vw, 4.5rem)', fontWeight: '900', marginBottom: '24px', letterSpacing: '-0.02em' }}>
          Your <span style={{ color: '#38bdf8' }}>Digital Campus</span> Awaits.
        </h1>
        <p style={{ fontSize: 'clamp(1rem, 3vw, 1.25rem)', maxWidth: '750px', color: '#cbd5e1', marginBottom: '48px', lineHeight: '1.6' }}>
          SmartTvet is the integrated learning ecosystem for technical excellence. 
          Manage your academic journey, from initial application to professional certification.
        </p>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button onClick={() => navigate('/login')} style={S.primaryBtn}>Enter Student Portal</button>
          <button onClick={() => navigate('/register')} style={S.secondaryBtn}>Apply to Join</button>
        </div>
      </section>

      {/* The Digital Journey Section */}
      <section style={{ padding: '100px 10%', background: '#0f172a' }}>
        <div style={{ textAlign: 'center', marginBottom: '60px' }}>
          <h2 style={{ fontSize: '2.5rem', fontWeight: '800' }}>The Digital School Experience</h2>
          <p style={{ color: '#94a3b8' }}>Simple. Paperless. Efficient.</p>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '40px' }}>
          <div style={S.stepCard}>
            <div style={S.stepNum}>01</div>
            <h3 style={{ marginBottom: '15px' }}>Digital Enrollment</h3>
            <p style={{ color: '#94a3b8', lineHeight: '1.6' }}>Apply online and upload your documents. No queues, no paperwork—just a seamless start to your education.</p>
          </div>
          <div style={S.stepCard}>
            <div style={S.stepNum}>02</div>
            <h3 style={{ marginBottom: '15px' }}>Unified Learning</h3>
            <p style={{ color: '#94a3b8', lineHeight: '1.6' }}>Access course materials, virtual classrooms, and interactive assignments through your secure institutional dashboard.</p>
          </div>
          <div style={S.stepCard}>
            <div style={S.stepNum}>03</div>
            <h3 style={{ marginBottom: '15px' }}>Competency Tracking</h3>
            <p style={{ color: '#94a3b8', lineHeight: '1.6' }}>Monitor your skill development in real-time. SmartTvet aligns your progress with national industrial standards.</p>
          </div>
        </div>
      </section>

      <footer style={{ padding: '60px 10%', textAlign: 'center', borderTop: '1px solid #1e293b', background: '#060b14' }}>
        <p style={{ color: '#64748b', fontSize: '0.9rem' }}>© 2026 SmartTvet Kenya • Technical Excellence through Digital Innovation</p>
      </footer>
    </div>
  );
};

const S = {
  primaryBtn: { padding: '18px 44px', borderRadius: '50px', border: 'none', background: '#38bdf8', color: '#0f172a', fontWeight: '800', cursor: 'pointer', fontSize: '1.1rem' },
  secondaryBtn: { padding: '18px 44px', borderRadius: '50px', border: '2px solid rgba(255,255,255,0.3)', background: 'transparent', color: 'white', fontWeight: '700', cursor: 'pointer', fontSize: '1.1rem' },
  stepCard: { padding: '40px', background: '#1e293b', borderRadius: '24px', border: '1px solid #334155', transition: 'transform 0.3s' },
  stepNum: { fontSize: '2.5rem', fontWeight: '900', color: '#38bdf8', marginBottom: '20px', opacity: '0.5' }
};

export default LandingPage;
