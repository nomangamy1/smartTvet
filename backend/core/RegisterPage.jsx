import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const S = {
  page: { minHeight: '100vh', background: '#020617', display: 'flex', flexDirection: 'column', padding: '40px 20px', color: 'white', fontFamily: 'sans-serif' },
  wrap: { width: '100%', maxWidth: 650, margin: '0 auto' },
  card: { background: '#0f172a', border: '1px solid #334155', borderRadius: '20px', padding: '30px', boxShadow: '0 10px 25px rgba(0,0,0,0.4)' },
  label: { fontSize: '0.75rem', color: '#38bdf8', fontWeight: 'bold', marginBottom: '8px', display: 'block', textTransform: 'uppercase' },
  inp: { background: '#1e293b', border: '1px solid #334155', borderRadius: '10px', padding: '12px', color: '#fff', width: '100%', marginBottom: '15px', outline: 'none' },
  btn: (bg) => ({ padding: '14px 28px', borderRadius: '10px', border: 'none', background: bg, color: '#020617', fontWeight: 'bold', cursor: 'pointer', width: '100%' })
};

export default function RegisterPage() {
  const [step, setStep] = useState(0);
  const [programmes, setProgs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Fields matched to verified StudentProfile schema
  const [p, setP_] = useState({ 
    first_name: '', last_name: '', email: '', 
    admission_number: '', home_county: '', age: '', 
    intake_period: 'MAY-2026' 
  });
  const [progId, setProgId] = useState('');

  const setP = (k, v) => setP_(prev => ({ ...prev, [k]: v }));

  useEffect(() => {
    // Assuming 'programmes/' exists based on your previous logs
    api.get('programmes/').then(res => setProgs(res.data.results || res.data)).catch(() => setError("Failed to load courses."));
  }, []);

  const submit = async () => {
    setLoading(true);
    setError('');
    try {
      // MATCHED TO YOUR urls.py: path('register/', FullRegistrationView.as_view())
      const payload = { ...p, programme_id: progId };
      await api.post('students/register/', payload); 
      alert("Registration Successful!");
    } catch (e) {
      if (e.response?.status === 404) {
        setError("404: The endpoint 'api/students/register/' was not found. Verify your main urls.py prefix.");
      } else {
        setError(e.response?.data?.error || "Registration failed. Check if Admission Number is unique.");
      }
    }
    setLoading(false);
  };

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        <h1 style={{ marginBottom: '20px' }}>Student Enrollment</h1>
        {error && <div style={{ color: '#f87171', background: 'rgba(248,113,113,0.1)', padding: '15px', borderRadius: '10px', marginBottom: '20px' }}>{error}</div>}
        
        <div style={S.card}>
          {step === 0 ? (
            <>
              <label style={S.label}>Personal Details</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <input placeholder="First Name" value={p.first_name} onChange={e => setP('first_name', e.target.value)} style={S.inp} />
                <input placeholder="Last Name" value={p.last_name} onChange={e => setP('last_name', e.target.value)} style={S.inp} />
              </div>
              <input placeholder="Admission Number" value={p.admission_number} onChange={e => setP('admission_number', e.target.value)} style={S.inp} />
              <input placeholder="Email" value={p.email} onChange={e => setP('email', e.target.value)} style={S.inp} />
              <button onClick={() => setStep(1)} style={S.btn('#38bdf8')}>Next: Academic Info</button>
            </>
          ) : (
            <>
              <label style={S.label}>Academic & Region</label>
              <select onChange={e => setProgId(e.target.value)} style={S.inp}>
                <option value="">Select Programme...</option>
                {programmes.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <input placeholder="Home County" value={p.home_county} onChange={e => setP('home_county', e.target.value)} style={S.inp} />
                <input placeholder="Age" type="number" value={p.age} onChange={e => setP('age', e.target.value)} style={S.inp} />
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setStep(0)} style={{ ...S.btn('#334155'), color: 'white' }}>Back</button>
                <button onClick={submit} disabled={loading} style={S.btn('#10b981')}>
                  {loading ? 'Processing...' : 'Complete Registration'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

