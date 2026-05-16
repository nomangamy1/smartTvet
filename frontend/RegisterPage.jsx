import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const S = {
  page: { minHeight: '100vh', background: '#020617', display: 'flex', flexDirection: 'column', padding: '40px 20px', color: 'white', fontFamily: 'sans-serif' },
  wrap: { width: '100%', maxWidth: 650, margin: '0 auto' },
  card: { background: '#0f172a', border: '1px solid #334155', borderRadius: '16px', padding: '30px', boxShadow: '0 10px 25px rgba(0,0,0,0.3)' },
  label: { fontSize: '0.7rem', color: '#38bdf8', fontWeight: '800', textTransform: 'uppercase', marginBottom: '8px', display: 'block' },
  inp: { background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '12px', color: '#fff', width: '100%', marginBottom: '15px', boxSizing: 'border-box' },
  btn: (bg) => ({ width: '100%', padding: '14px', borderRadius: '8px', border: 'none', background: bg, color: '#020617', fontWeight: 'bold', cursor: 'pointer', fontSize: '1rem' })
};

export default function RegisterPage() {
  const [step, setStep] = useState(0);
  const [programmes, setProgs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // States mapped exactly to your StudentProfile schema
  const [p, setP_] = useState({ 
    first_name: '', last_name: '', email: '', password: 'Student@2026', 
    admission_number: '', home_county: '', age: '', intake_period: 'JAN-2026' 
  });
  const [selectedProg, setSelectedProg] = useState('');

  const setP = (k, v) => setP_(prev => ({ ...prev, [k]: v }));

  useEffect(() => {
    api.get('programmes/').then(res => setProgs(res.data.results || res.data)).catch(() => setError("Could not fetch programmes."));
  }, []);

  const submit = async () => {
    setLoading(true);
    setError('');
    try {
      // We are trying 'students/register/' as the primary guess since 'full' wasn't found in your grep
      const payload = { ...p, programme_id: selectedProg };
      const res = await api.post('students/register/', payload);
      alert("Registration Successful!");
    } catch (e) {
      const status = e.response?.status;
      if (status === 404) {
        setError("404 Error: The backend does not have an endpoint at 'students/register/'. Please check your backend urls.py.");
      } else {
        setError(e.response?.data?.error || "Registration failed. Verify your data.");
      }
    }
    setLoading(false);
  };

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        <h1 style={{ marginBottom: '20px', fontSize: '1.8rem' }}>Student Onboarding</h1>
        {error && <div style={{ background: '#450a0a', color: '#fca5a5', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #7f1d1d' }}>{error}</div>}
        
        <div style={S.card}>
          {step === 0 ? (
            <>
              <label style={S.label}>Personal Details</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input placeholder="First Name" value={p.first_name} onChange={e => setP('first_name', e.target.value)} style={S.inp} />
                <input placeholder="Last Name" value={p.last_name} onChange={e => setP('last_name', e.target.value)} style={S.inp} />
              </div>
              <input placeholder="Admission Number" value={p.admission_number} onChange={e => setP('admission_number', e.target.value)} style={S.inp} />
              <input placeholder="Email Address" value={p.email} onChange={e => setP('email', e.target.value)} style={S.inp} />
              <button onClick={() => setStep(1)} style={S.btn('#38bdf8')}>Continue to Academic Info</button>
            </>
          ) : (
            <>
              <label style={S.label}>Course & Demographics</label>
              <select onChange={e => setSelectedProg(e.target.value)} style={S.inp}>
                <option value="">Select a Programme...</option>
                {programmes.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input placeholder="Home County" value={p.home_county} onChange={e => setP('home_county', e.target.value)} style={S.inp} />
                <input placeholder="Age" type="number" value={p.age} onChange={e => setP('age', e.target.value)} style={S.inp} />
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setStep(0)} style={{ ...S.btn('transparent'), color: '#94a3b8', border: '1px solid #334155' }}>Back</button>
                <button onClick={submit} disabled={loading} style={S.btn('#10b981')}>
                  {loading ? 'Processing...' : 'Register Student'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
