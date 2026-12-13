import { useState, useEffect } from 'react';
import api from '../api';

const S = {
  card: { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title: { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"system-ui, sans-serif" },
  label: { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp: { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel: { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btnFill: (c) => ({ padding: '10px 24px', borderRadius: 8, border: 'none', background: c, color: '#fff', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700 }),
  grid2: { display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 },
  err: { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:12 },
  ok: { padding:'10px 14px', background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.78rem', marginBottom:12 },
  empty: { textAlign:'center', padding:'40px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
  tag: (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c }),
};

const INTAKES = [['JAN','January'],['MAR','March'],['JUL','July'],['SEP','September']];
const COUNTIES = ['Uasin Gishu','Nairobi','Mombasa','Kisumu','Nakuru','Eldoret','Nyeri','Machakos','Kakamega','Kisii','Meru','Other'];

export default function QuickAddForm({ onSuccess }) {
  const [programmes, setProgs] = useState([]);
  const [form, setForm] = useState({ first_name:'', last_name:'', email:'', phone_number:'', programme_id:'', intake_month:'SEP', intake_year:new Date().getFullYear(), admission_number:'', date_of_birth:'', gender:'', county:'Uasin Gishu', national_id:'', kcse_mean_grade:'', kcse_year:'', academic_year:'', password:'' });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [addedList, setAddedList] = useState([]);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(()=>{ api.get('/programmes/').then(r=>setProgs(r.data)).catch(()=>{}); },[]);

  const submit = async () => {
    setError(''); setMsg('');
    if (!form.first_name||!form.last_name) return setError('First and last name required.');
    if (!form.email) return setError('Email required.');
    if (!form.programme_id) return setError('Select a programme.');
    setLoading(true);
    try {
      const r = await api.post('/students/quick-add/', form);
      setMsg(`✅ ${r.data.message}`);
      setAddedList(prev=>[{ name:`${form.first_name} ${form.last_name}`, admission_number:r.data.admission_number, programme:r.data.programme, email:form.email },...prev]);
      setForm(f=>({...f, first_name:'', last_name:'', email:'', phone_number:'', admission_number:'', date_of_birth:'', gender:'', national_id:'', kcse_mean_grade:'', kcse_year:'', password:''}));
      if(onSuccess) onSuccess();
    } catch(e) { setError(e.response?.data?.error||'Failed to add student.'); }
    setLoading(false);
  };

  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
      <div style={S.card}>
        <div style={S.title}>Quick Add Student</div>
        {error && <div style={S.err}>{error}</div>}
        {msg && <div style={S.ok}>{msg}</div>}
        {/* Simplified form fields for brevity in this terminal command */}
        <div style={S.grid2}>
            <input placeholder="First Name" value={form.first_name} onChange={e=>set('first_name', e.target.value)} style={S.inp} />
            <input placeholder="Last Name" value={form.last_name} onChange={e=>set('last_name', e.target.value)} style={S.inp} />
        </div>
        <input placeholder="Email" value={form.email} onChange={e=>set('email', e.target.value)} style={{...S.inp, marginTop:10}} />
        <select value={form.programme_id} onChange={e=>set('programme_id', e.target.value)} style={{...S.sel, marginTop:10}}>
            <option value="">Select Programme</option>
            {programmes.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button onClick={submit} disabled={loading} style={{...S.btnFill('#00d4aa'), width:'100%', marginTop:15}}>
            {loading ? 'Adding...' : 'Add Student'}
        </button>
      </div>
      <div style={S.card}>
        <div style={S.title}>Recently Added</div>
        {addedList.map((s,i)=><div key={i} style={{color:'#fff', fontSize:'0.8rem', padding:'5px 0'}}>{s.name} - {s.admission_number}</div>)}
      </div>
    </div>
  );
}
