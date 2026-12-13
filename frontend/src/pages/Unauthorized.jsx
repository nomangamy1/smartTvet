import { useNavigate } from 'react-router-dom';

export default function Unauthorized() {
  const navigate = useNavigate();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#060c18', fontFamily: "system-ui, sans-serif", flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: '4rem' }}>🔐</div>
      <h2 style={{ color: '#fff', margin: 0 }}>Access Denied</h2>
      <p style={{ color: '#4a6080', fontSize: '0.9rem' }}>You do not have permission to view this page.</p>
      <button onClick={() => navigate(-1)} style={{ padding: '10px 24px', background: '#00d4aa', border: 'none', borderRadius: 8, cursor: 'pointer', fontFamily: "system-ui, sans-serif", fontWeight: 600 }}>
        Go Back
      </button>
    </div>
  );
}