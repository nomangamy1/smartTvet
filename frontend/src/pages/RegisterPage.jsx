import { useState, useEffect } from 'react';
import api from '../api';

const S = {
  page: { minHeight: '100vh', background: '#020617', display: 'flex', flexDirection: 'column', padding: '40px 20px', color: 'white', fontFamily: 'sans-serif' },
  wrap: { width: '100%', maxWidth: 650, margin: '0 auto' },
  card: { background: '#0f172a', border: '1px solid #334155', borderRadius: '16px', padding: '30px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' },
  label: { fontSize: '0.7rem', color: '#38bdf8', fontWeight: '800', textTransform: 'uppercase', marginBottom: '8px', display: 'block' },
  inp: { background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '12px', color: '#fff', width: '100%', marginBottom: '15px', boxSizing: 'border-box', outline: 'none' },
  btn: (bg) => ({ width: '100%', padding: '14px', borderRadius: '8px', border: 'none', background: bg, color: '#020617', fontWeight: 'bold', cursor: 'pointer', fontSize: '1rem' }),
  row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }
};

export default function RegisterPage() {
  const [step, setStep] = useState(0);
  const [programmes, setProgs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [p, setP_] = useState({ 
    first_name: '', last_name: '', email: '', 
    phone_number: '', password: '',
    admission_number: '', home_county: '', age: '', 
    intake_period: 'MAY-2026' 
  });
  const [progId, setProgId] = useState('');

  const setP = (k, v) => setP_(prev => ({ ...prev, [k]: v }));

  useEffect(() => {
    api.get('programmes/').then(res => setProgs(res.data.results || res.data)).catch(() => {});
  }, []);

  const submit = async () => {
    setLoading(true);
    setError('');
    try {
      const payload = { ...p, programme_id: progId };
      // Path confirmed from your urls.py: api/students/register/
      await api.post('students/register/', payload); 
      alert("Registration successful! Confirmation has been sent.");
    } catch (e) {
      // Catch specific validation errors from Django (like unique admission_number)
      const msg = e.response?.data?.error || e.response?.data?.admission_number || "Registration failed.";
      setError(Array.isArray(msg) ? msg[0] : msg);
    }
    setLoading(false);
  };

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        <h1 style={{ marginBottom: '24px', textAlign: 'center' }}>Full Student Onboarding</h1>
        {error && <div style={{ background: '#450a0a', color: '#fca5a5', padding: '12px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #7f1d1d' }}>{error}</div>}
        
        <div style={S.card}>
          {step === 0 ? (
            <>
              <label style={S.label}>Account Credentials (for OTPs/Login)</label>
              <div style={S.row}>
                <input placeholder="First Name" value={p.first_name} onChange={e => setP('first_name', e.target.value)} style={S.inp} />
                <input placeholder="Last Name" value={p.last_name} onChange={e => setP('last_name', e.target.value)} style={S.inp} />
              </div>
              <input placeholder="Email Address" type="email" value={p.email} onChange={e => setP('email', e.target.value)} style={S.inp} />
              <input placeholder="Phone Number (e.g. 07...)" value={p.phone_number} onChange={e => setP('phone_number', e.target.value)} style={S.inp} />
              <input placeholder="Create Password" type="password" value={p.password} onChange={e => setP('password', e.target.value)} style={S.inp} />
              <button onClick={() => setStep(1)} style={S.btn('#38bdf8')}>Profile Details →</button>
            </>
          ) : (
            <>
              <label style={S.label}>Institutional & Demographic Data</label>
              <input placeholder="Admission Number" value={p.admission_number} onChange={e => setP('admission_number', e.target.value)} style={S.inp} />
              <select onChange={e => setProgId(e.target.value)} style={S.inp}>
                <option value="">Select Programme...</option>
                {programmes.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
              </select>
              <div style={S.row}>
                <input placeholder="Home County" value={p.home_county} onChange={e => setP('home_county', e.target.value)} style={S.inp} />
                <input placeholder="Age" type="number" value={p.age} onChange={e => setP('age', e.target.value)} style={S.inp} />
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setStep(0)} style={{ ...S.btn('#1e293b'), color: 'white', flex: 1 }}>Back</button>
                <button onClick={submit} disabled={loading} style={{ ...S.btn('#10b981'), flex: 2 }}>
                  {loading ? 'Registering...' : 'Complete & Send Confirmation'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
