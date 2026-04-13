/**
 * AlumniPage.jsx — SmartTVET Module 9
 * =====================================
 * ALUMNI    → Update employment, education, submit story
 * PRINCIPAL → TVETA report, programme stats, AI success summary
 * REGISTRAR → Read-only alumni list
 */
import { useState, useEffect, useContext } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

// ── Styles ────────────────────────────────────────────────────
const S = {
  card:  { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title: { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" },
  sub:   { fontSize:'0.65rem', color:'#4a6080', marginBottom:16 },
  inp:   { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:   { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btn:   (c='#3b82f6') => ({ padding:'9px 20px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.78rem', fontWeight:600 }),
  tag:   (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c }),
  label: { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  empty: { textAlign:'center', padding:'50px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
  lbl:   { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
};

const EMP_COLOR = {
  EMPLOYED:'#00d4aa', PART_TIME:'#3b82f6', SELF_EMPLOYED:'#a78bfa',
  INTERNSHIP:'#f472b6', UNEMPLOYED:'#ef4444', FURTHER_STUDY:'#f59e0b', '':'#4a6080',
};

export default function AlumniPage() {
  const { user } = useContext(AuthContext);
  const role = user?.role;
  if (role === 'ALUMNI' || role === 'STUDENT') return <AlumniPortal />;
  if (['PRINCIPAL','DEPUTY_PRINCIPAL'].includes(role)) return <PrincipalAlumniView />;
  if (role === 'REGISTRAR') return <StaffAlumniList />;
  return <div style={{ padding:40, color:'#4a6080' }}>Alumni access not configured for your role.</div>;
}

// ─────────────────────────────────────────────────────────────
// ALUMNI PORTAL — self-service
// ─────────────────────────────────────────────────────────────
function AlumniPortal() {
  const { user }          = useContext(AuthContext);
  const [profile, setProfile] = useState(null);
  const [tab, setTab]     = useState('profile');
  const [loading, setLoading] = useState(true);
  const [notAlumni, setNotAlumni] = useState(false);

  const navItems = [
    { icon:'⬡', label:'Dashboard', path:'/dashboard/student' },
    { icon:'🎓', label:'Alumni',    path:'/dashboard/student/alumni' },
    { icon:'💼', label:'Jobs',      path:'/dashboard/student/jobs' },
  ];

  const load = () => {
    api.get('/alumni/my-profile/')
      .then(r => setProfile(r.data))
      .catch(e => { if (e.response?.status === 404) setNotAlumni(true); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return <DashboardLayout navItems={navItems} title="Alumni Portal" subtitle=""><div style={S.empty}>Loading your alumni profile...</div></DashboardLayout>;

  if (notAlumni) return (
    <DashboardLayout navItems={navItems} title="Alumni Portal" subtitle="">
      <div style={{ ...S.card, textAlign:'center', padding:50, border:'1px solid rgba(59,130,246,0.2)' }}>
        <div style={{ fontSize:'2.5rem', marginBottom:16 }}>🎓</div>
        <div style={{ fontSize:'0.95rem', fontWeight:700, color:'#fff', marginBottom:8 }}>You are not yet an alumni</div>
        <div style={{ fontSize:'0.78rem', color:'#4a6080', lineHeight:1.6 }}>
          Once you complete and pass all your CDACC units, your alumni profile will be created automatically.<br/>
          Visit your <a href='/dashboard/student/assessment' style={{ color:'#3b82f6' }}>Results page</a> to check your progress.
        </div>
      </div>
    </DashboardLayout>
  );

  const tabs = [
    { id:'profile',   label:'👤 My Profile' },
    { id:'employment',label:'💼 Employment' },
    { id:'education', label:'📚 Further Education' },
    { id:'story',     label:'✍️ My Story' },
  ];

  return (
    <DashboardLayout navItems={navItems} title={`Welcome back, ${user?.first_name} 🎓`} subtitle={`${profile?.programme_name} · Class of ${profile?.graduation_year}`}>

      {/* Completion banner */}
      {!profile?.profile_complete && (
        <div style={{ ...S.card, marginBottom:20, background:'rgba(245,158,11,0.06)', border:'1px solid rgba(245,158,11,0.25)' }}>
          <div style={{ fontSize:'0.82rem', color:'#f59e0b', fontWeight:600, marginBottom:4 }}>
            📋 Complete your alumni profile
          </div>
          <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.5 }}>
            Your profile is incomplete. Update your employment status and location so RVTTI can include you in our graduate tracking report and TVETA accreditation submissions.
          </div>
        </div>
      )}

      {/* Profile hero */}
      <div style={{ ...S.card, marginBottom:20, borderTop:`2px solid ${EMP_COLOR[profile?.employment_status || '']}` }}>
        <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:16 }}>
          <div>
            <div style={{ fontSize:'1rem', fontWeight:800, color:'#fff', fontFamily:"'Syne',sans-serif" }}>{profile?.full_name}</div>
            <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:3 }}>{profile?.admission_number} · {profile?.programme_name}</div>
            <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:2 }}>Graduated {profile?.graduation_year} · {profile?.certificate_number}</div>
          </div>
          <div style={{ display:'flex', gap:12, alignItems:'center' }}>
            {profile?.employment_status ? (
              <span style={S.tag(EMP_COLOR[profile.employment_status])}>{profile.employment_status_display}</span>
            ) : (
              <span style={S.tag('#4a6080')}>Status not updated</span>
            )}
            {profile?.profile_complete && <span style={S.tag('#00d4aa')}>✓ Profile Complete</span>}
          </div>
        </div>
        {profile?.employer_name && (
          <div style={{ marginTop:10, fontSize:'0.78rem', color:'#94a3b8' }}>
            {profile.job_title} @ {profile.employer_name}
            {profile.work_location && ` · ${profile.work_location}`}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'10px 18px', background:'none', border:'none', cursor:'pointer', fontSize:'0.8rem', whiteSpace:'nowrap', borderBottom: tab===t.id?'2px solid #3b82f6':'2px solid transparent', color: tab===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile'    && <ProfileUpdateForm profile={profile} onSaved={load} />}
      {tab === 'employment' && <EmploymentHistory />}
      {tab === 'education'  && <EducationPanel onSaved={load} />}
      {tab === 'story'      && <StoryPanel />}
    </DashboardLayout>
  );
}

function ProfileUpdateForm({ profile, onSaved }) {
  const [form, setForm] = useState({
    employment_status:             profile?.employment_status || '',
    employer_name:                 profile?.employer_name || '',
    job_title:                     profile?.job_title || '',
    sector:                        profile?.sector || '',
    salary_range:                  profile?.salary_range || '',
    work_location:                 profile?.work_location || '',
    employment_start:              profile?.employment_start || '',
    pursuing_further_education:    profile?.pursuing_further_education || false,
    further_education_institution: profile?.further_education_institution || '',
    further_education_course:      profile?.further_education_course || '',
    further_education_level:       profile?.further_education_level || '',
    current_county:                profile?.current_county || '',
    current_country:               profile?.current_country || 'Kenya',
    phone:                         profile?.phone || '',
    email:                         profile?.email || '',
    linkedin_url:                  profile?.linkedin_url || '',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]       = useState('');

  const set = (k, v) => setForm(f => ({...f, [k]: v}));

  const save = async () => {
    setSaving(true); setMsg('');
    try {
      await api.put('/alumni/my-profile/', form);
      setMsg('✅ Profile updated successfully. Thank you for keeping your details current!');
      onSaved();
    } catch(e) { setMsg('❌ Failed to save. Please try again.'); }
    setSaving(false);
  };

  const isEmployed = ['EMPLOYED','PART_TIME','SELF_EMPLOYED','INTERNSHIP'].includes(form.employment_status);

  return (
    <div style={{ maxWidth:640 }}>
      <div style={S.card}>
        <div style={S.title}>Update Your Profile</div>
        <div style={{ fontSize:'0.7rem', color:'#4a6080', marginBottom:20, lineHeight:1.5 }}>
          Your information is used only for RVTTI graduate tracking and TVETA accreditation. It is never sold or shared publicly without your consent.
        </div>
        {msg && <div style={{ padding:12, borderRadius:8, marginBottom:16, background: msg.startsWith('✅')?'rgba(0,212,170,0.08)':'rgba(239,68,68,0.08)', color: msg.startsWith('✅')?'#00d4aa':'#f87171', fontSize:'0.78rem' }}>{msg}</div>}

        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          {/* Employment status */}
          <div>
            <label style={S.lbl}>Current Employment Status *</label>
            <select value={form.employment_status} onChange={e => set('employment_status', e.target.value)} style={S.sel}>
              <option value=''>Select status...</option>
              {[['EMPLOYED','Employed (Full-Time)'],['PART_TIME','Employed (Part-Time)'],['SELF_EMPLOYED','Self-Employed / Business Owner'],['INTERNSHIP','Internship / Attachment'],['UNEMPLOYED','Seeking Employment'],['FURTHER_STUDY','Pursuing Further Education'],['NOT_LOOKING','Not Currently Seeking Work']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>

          {isEmployed && (
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div>
                <label style={S.lbl}>Employer / Business Name</label>
                <input value={form.employer_name} onChange={e => set('employer_name',e.target.value)} style={S.inp} placeholder='e.g. Kenya Power' />
              </div>
              <div>
                <label style={S.lbl}>Job Title</label>
                <input value={form.job_title} onChange={e => set('job_title',e.target.value)} style={S.inp} placeholder='e.g. Electrical Technician' />
              </div>
              <div>
                <label style={S.lbl}>Sector</label>
                <select value={form.sector} onChange={e => set('sector',e.target.value)} style={S.sel}>
                  <option value=''>Select sector...</option>
                  {[['GOVERNMENT','Government / County'],['PRIVATE','Private Sector'],['NGO','NGO / International'],['PARASTATAL','Parastatal'],['SELF','Self Employment']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label style={S.lbl}>Monthly Salary Range</label>
                <select value={form.salary_range} onChange={e => set('salary_range',e.target.value)} style={S.sel}>
                  <option value=''>Select range...</option>
                  {[['BELOW_15K','Below KES 15,000'],['15K_30K','KES 15,000 – 30,000'],['30K_50K','KES 30,000 – 50,000'],['50K_80K','KES 50,000 – 80,000'],['80K_120K','KES 80,000 – 120,000'],['ABOVE_120K','Above KES 120,000'],['PREFER_NOT','Prefer not to say']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label style={S.lbl}>Work Location</label>
                <input value={form.work_location} onChange={e => set('work_location',e.target.value)} style={S.inp} placeholder='e.g. Eldoret, Nairobi, Dubai' />
              </div>
              <div>
                <label style={S.lbl}>Employment Start Date</label>
                <input type='date' value={form.employment_start} onChange={e => set('employment_start',e.target.value)} style={S.inp} />
              </div>
            </div>
          )}

          {/* Location */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div>
              <label style={S.lbl}>Current County (Kenya)</label>
              <input value={form.current_county} onChange={e => set('current_county',e.target.value)} style={S.inp} placeholder='e.g. Uasin Gishu' />
            </div>
            <div>
              <label style={S.lbl}>Current Country</label>
              <input value={form.current_country} onChange={e => set('current_country',e.target.value)} style={S.inp} />
            </div>
          </div>

          {/* Contact */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div>
              <label style={S.lbl}>Phone Number</label>
              <input value={form.phone} onChange={e => set('phone',e.target.value)} style={S.inp} placeholder='07XX XXX XXX' />
            </div>
            <div>
              <label style={S.lbl}>Email</label>
              <input type='email' value={form.email} onChange={e => set('email',e.target.value)} style={S.inp} placeholder='your@email.com' />
            </div>
          </div>
          <div>
            <label style={S.lbl}>LinkedIn Profile URL (optional)</label>
            <input value={form.linkedin_url} onChange={e => set('linkedin_url',e.target.value)} style={S.inp} placeholder='https://linkedin.com/in/...' />
          </div>
        </div>

        <button onClick={save} disabled={saving} style={{ ...S.btn('#00d4aa'), marginTop:20, padding:'11px 28px' }}>
          {saving ? 'Saving...' : '✓ Save Profile'}
        </button>
      </div>
    </div>
  );
}

function EmploymentHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/alumni/my-profile/history/').then(r => setHistory(r.data)).finally(() => setLoading(false)); }, []);
  return loading ? <div style={S.empty}>Loading...</div> : (
    <div>
      <div style={{ fontSize:'0.72rem', color:'#4a6080', marginBottom:14 }}>Your career history is automatically recorded each time you update your employment status.</div>
      {history.length === 0 ? <div style={S.empty}>No employment history yet. Update your profile to start tracking.</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {history.map((h, i) => (
            <div key={h.id} style={{ ...S.card, borderLeft:`3px solid ${EMP_COLOR[h.employment_status]||'#4a6080'}`, padding:'12px 20px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
                <div>
                  <span style={S.tag(EMP_COLOR[h.employment_status]||'#4a6080')}>{h.employment_status_display}</span>
                  {h.employer_name && <div style={{ fontSize:'0.82rem', color:'#fff', fontWeight:600, marginTop:5 }}>{h.job_title} @ {h.employer_name}</div>}
                  {h.work_location && <div style={{ fontSize:'0.68rem', color:'#4a6080', marginTop:3 }}>📍 {h.work_location}</div>}
                  {h.salary_range_display && h.salary_range !== 'PREFER_NOT' && (
                    <div style={{ fontSize:'0.68rem', color:'#00d4aa', marginTop:2 }}>💰 {h.salary_range_display}</div>
                  )}
                </div>
                <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{new Date(h.recorded_at).toLocaleDateString('en-KE', { year:'numeric', month:'long' })}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EducationPanel({ onSaved }) {
  const [edu, setEdu]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm]   = useState({ institution:'', course:'', level:'', study_status:'ONGOING', start_year: new Date().getFullYear(), end_year:'' });
  const [msg, setMsg]     = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k,v) => setForm(f => ({...f,[k]:v}));

  const load = () => { api.get('/alumni/my-profile/education/').then(r => setEdu(r.data)).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.institution || !form.course || !form.level) { setMsg('❌ Institution, course, and level are required.'); return; }
    setSaving(true);
    try {
      await api.post('/alumni/my-profile/education/', form);
      setMsg('✅ Education record added.');
      load(); onSaved();
    } catch { setMsg('❌ Failed to save.'); }
    setSaving(false);
  };

  const STUDY_COLOR = { ONGOING:'#3b82f6', COMPLETED:'#00d4aa', DEFERRED:'#f59e0b' };

  return (
    <div>
      <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:20 }}>
        {loading ? <div style={S.empty}>Loading...</div> : edu.length === 0 ? <div style={S.empty}>No further education recorded yet.</div> : edu.map(e => (
          <div key={e.id} style={{ ...S.card, borderLeft:`3px solid ${STUDY_COLOR[e.study_status]}`, padding:'12px 20px' }}>
            <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
              <div>
                <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700 }}>{e.course}</div>
                <div style={{ fontSize:'0.72rem', color:'#94a3b8' }}>{e.institution} · {e.level}</div>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:2 }}>
                  {e.start_year}{e.end_year ? ` – ${e.end_year}` : ' – present'}
                </div>
              </div>
              <span style={S.tag(STUDY_COLOR[e.study_status])}>{e.study_status_display}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ ...S.card, maxWidth:560 }}>
        <div style={S.title}>Add Further Education</div>
        {msg && <div style={{ padding:12, borderRadius:8, marginBottom:14, background: msg.startsWith('✅')?'rgba(0,212,170,0.08)':'rgba(239,68,68,0.08)', color: msg.startsWith('✅')?'#00d4aa':'#f87171', fontSize:'0.78rem' }}>{msg}</div>}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          <div style={{ gridColumn:'1/-1' }}><label style={S.lbl}>Institution</label><input value={form.institution} onChange={e => set('institution',e.target.value)} style={S.inp} placeholder='e.g. Moi University' /></div>
          <div style={{ gridColumn:'1/-1' }}><label style={S.lbl}>Course</label><input value={form.course} onChange={e => set('course',e.target.value)} style={S.inp} placeholder='e.g. Bachelor of Technology (Electrical)' /></div>
          <div><label style={S.lbl}>Level</label>
            <select value={form.level} onChange={e => set('level',e.target.value)} style={S.sel}>
              <option value=''>Select level...</option>
              {['Diploma','Higher Diploma','Degree','Masters','PhD','Short Course','Certificate','Other'].map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div><label style={S.lbl}>Status</label>
            <select value={form.study_status} onChange={e => set('study_status',e.target.value)} style={S.sel}>
              {[['ONGOING','Currently Studying'],['COMPLETED','Completed'],['DEFERRED','Deferred']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div><label style={S.lbl}>Start Year</label><input type='number' value={form.start_year} onChange={e => set('start_year',e.target.value)} style={S.inp} /></div>
          <div><label style={S.lbl}>End Year (if complete)</label><input type='number' value={form.end_year} onChange={e => set('end_year',e.target.value)} style={S.inp} placeholder='Leave blank if ongoing' /></div>
        </div>
        <button onClick={save} disabled={saving} style={{ ...S.btn('#3b82f6'), marginTop:14, padding:'10px 24px' }}>
          {saving ? 'Saving...' : '+ Add Education'}
        </button>
      </div>
    </div>
  );
}

function StoryPanel() {
  const [existing, setExisting] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [form, setForm]         = useState({ headline:'', story_text:'', allows_name: true, allows_photo: false });
  const [saving, setSaving]     = useState(false);
  const [msg, setMsg]           = useState('');
  const set = (k,v) => setForm(f => ({...f,[k]:v}));

  useEffect(() => {
    api.get('/alumni/my-story/')
      .then(r => { if (r.data.submitted !== false) setExisting(r.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const submit = async () => {
    if (!form.headline || !form.story_text) { setMsg('❌ Headline and story are required.'); return; }
    setSaving(true);
    try {
      await api.post('/alumni/my-story/', form);
      setMsg('✅ Story submitted! The college will review it before publishing.');
      const r = await api.get('/alumni/my-story/');
      if (r.data.submitted !== false) setExisting(r.data);
    } catch(e) { setMsg(e.response?.data?.error || '❌ Failed to submit.'); }
    setSaving(false);
  };

  if (loading) return <div style={S.empty}>Loading...</div>;

  const STATUS_COLOR = { PENDING:'#f59e0b', APPROVED:'#3b82f6', PUBLISHED:'#00d4aa', REJECTED:'#ef4444' };

  if (existing) return (
    <div style={{ ...S.card, maxWidth:580 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
        <div style={S.title}>Your Story</div>
        <span style={S.tag(STATUS_COLOR[existing.status]||'#4a6080')}>{existing.status_display}</span>
      </div>
      <div style={{ fontSize:'0.85rem', fontWeight:600, color:'#fff', marginBottom:8 }}>{existing.headline}</div>
      <div style={{ fontSize:'0.78rem', color:'#94a3b8', lineHeight:1.7 }}>{existing.story_text}</div>
      {existing.status === 'PENDING' && (
        <div style={{ marginTop:14, fontSize:'0.7rem', color:'#f59e0b' }}>Your story is under review. You will be notified once it is approved.</div>
      )}
      {existing.status === 'PUBLISHED' && (
        <div style={{ marginTop:14, fontSize:'0.7rem', color:'#00d4aa' }}>🎉 Your story is published and inspiring current students!</div>
      )}
    </div>
  );

  return (
    <div style={{ maxWidth:580 }}>
      <div style={{ ...S.card, marginBottom:16, background:'rgba(99,102,241,0.06)', border:'1px solid rgba(99,102,241,0.2)' }}>
        <div style={{ fontSize:'0.75rem', color:'#a5b4fc', lineHeight:1.6 }}>
          ✦ Share your journey to inspire current RVTTI students. Your story may be used in the college's marketing materials and TVETA accreditation reports — only with your consent.
        </div>
      </div>
      <div style={S.card}>
        <div style={S.title}>Share Your Story</div>
        {msg && <div style={{ padding:12, borderRadius:8, marginBottom:14, background: msg.startsWith('✅')?'rgba(0,212,170,0.08)':'rgba(239,68,68,0.08)', color: msg.startsWith('✅')?'#00d4aa':'#f87171', fontSize:'0.78rem' }}>{msg}</div>}
        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <label style={S.lbl}>Headline *</label>
            <input value={form.headline} onChange={e => set('headline',e.target.value)} style={S.inp} placeholder='e.g. From RVTTI to Kenya Power in 6 months' maxLength={200} />
          </div>
          <div>
            <label style={S.lbl}>Your Story *</label>
            <textarea value={form.story_text} onChange={e => set('story_text',e.target.value)} style={{ ...S.inp, minHeight:140, resize:'vertical' }} placeholder='Tell us about your journey — how RVTTI prepared you, challenges you overcame, and where you are now...' />
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            <label style={{ display:'flex', gap:8, alignItems:'center', cursor:'pointer', fontSize:'0.75rem', color:'#94a3b8' }}>
              <input type='checkbox' checked={form.allows_name} onChange={e => set('allows_name',e.target.checked)} />
              I consent to my name being used with this story
            </label>
            <label style={{ display:'flex', gap:8, alignItems:'center', cursor:'pointer', fontSize:'0.75rem', color:'#94a3b8' }}>
              <input type='checkbox' checked={form.allows_photo} onChange={e => set('allows_photo',e.target.checked)} />
              I consent to my photo being used (college will contact me separately)
            </label>
          </div>
        </div>
        <button onClick={submit} disabled={saving} style={{ ...S.btn('#a78bfa'), marginTop:16, padding:'11px 28px' }}>
          {saving ? 'Submitting...' : '✓ Submit My Story'}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// PRINCIPAL VIEW — reports + AI summary
// ─────────────────────────────────────────────────────────────
function PrincipalAlumniView() {
  const [tab, setTab] = useState('tveta');

  const navItems = [
    { icon:'⬡', label:'Dashboard',  path:'/dashboard/principal' },
    { icon:'🎓', label:'Alumni',     path:'/dashboard/principal/alumni' },
    { icon:'📊', label:'Analytics',  path:'/dashboard/principal/analytics' },
  ];

  const tabs = [
    { id:'tveta',      label:'📋 TVETA Report' },
    { id:'programmes', label:'📊 By Programme' },
    { id:'ai',         label:'✦ AI Summary' },
    { id:'list',       label:'👥 All Alumni' },
    { id:'stories',    label:'✍️ Stories' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="Alumni & Graduate Outcomes" subtitle="TVETA reporting · Programme stats · AI insights">
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'10px 18px', background:'none', border:'none', cursor:'pointer', fontSize:'0.8rem', whiteSpace:'nowrap', borderBottom: tab===t.id?'2px solid #3b82f6':'2px solid transparent', color: tab===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'tveta'      && <TVETAReport />}
      {tab === 'programmes' && <ProgrammeStats />}
      {tab === 'ai'         && <AIStorySummary />}
      {tab === 'list'       && <StaffAlumniList embedded />}
      {tab === 'stories'    && <StoriesManager />}
    </DashboardLayout>
  );
}

function TVETAReport() {
  const [data, setData]   = useState(null);
  const [year, setYear]   = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get(`/alumni/reports/tveta/${year ? `?year=${year}` : ''}`).then(r => setData(r.data)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [year]);

  if (loading || !data) return <div style={S.empty}>{loading ? 'Loading TVETA report...' : 'No data.'}</div>;

  const empRate = data.employment_rate;
  const empColor= empRate == null ? '#4a6080' : empRate >= 70 ? '#00d4aa' : empRate >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <div>
      <div style={{ display:'flex', gap:10, marginBottom:20, alignItems:'center', flexWrap:'wrap' }}>
        <select value={year} onChange={e => setYear(e.target.value)} style={{ ...S.sel, maxWidth:160 }}>
          <option value=''>All Years</option>
          {[...Array(6)].map((_,i) => { const y = new Date().getFullYear()-i; return <option key={y} value={y}>{y}</option>; })}
        </select>
        <span style={{ fontSize:'0.7rem', color:'#4a6080' }}>Generated: {new Date(data.generated_at).toLocaleString('en-KE')}</span>
      </div>

      {/* KPI row */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:12, marginBottom:24 }}>
        {[
          ['Total Alumni',       data.total_alumni,                    '#fff'],
          ['Profiles Updated',   `${data.profiles_updated} (${data.response_rate}%)`, '#3b82f6'],
          ['Employment Rate',    empRate != null ? `${empRate}%` : '—', empColor],
          ['Employed',           data.employed,                        '#00d4aa'],
          ['Self-Employed',      data.self_employed,                   '#a78bfa'],
          ['Further Study',      data.further_study,                   '#f59e0b'],
          ['Seeking Work',       data.unemployed,                      '#ef4444'],
          ['Not Yet Updated',    data.not_yet_updated,                 '#4a6080'],
        ].map(([k,v,c]) => (
          <div key={k} style={{ ...S.card, textAlign:'center' }}>
            <div style={{ fontSize:'1.4rem', fontWeight:800, color:c, fontFamily:"'Syne',sans-serif" }}>{v}</div>
            <div style={{ fontSize:'0.6rem', color:'#4a6080', marginTop:5 }}>{k}</div>
          </div>
        ))}
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
        {/* Salary distribution */}
        <div style={S.card}>
          <div style={S.title}>Salary Distribution</div>
          <div style={{ display:'flex', flexDirection:'column', gap:8, marginTop:10 }}>
            {Object.entries(data.salary_distribution || {}).map(([label, count]) => (
              <div key={label}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
                  <span style={{ fontSize:'0.72rem', color:'#94a3b8' }}>{label}</span>
                  <span style={{ fontSize:'0.72rem', color:'#fff', fontWeight:600 }}>{count}</span>
                </div>
                <div style={{ height:4, background:'#111e30', borderRadius:2 }}>
                  <div style={{ height:'100%', width:`${(count/data.profiles_updated)*100}%`, background:'#00d4aa', borderRadius:2 }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sector distribution */}
        <div style={S.card}>
          <div style={S.title}>By Sector</div>
          <div style={{ display:'flex', flexDirection:'column', gap:8, marginTop:10 }}>
            {Object.entries(data.sector_distribution || {}).map(([label, count]) => (
              <div key={label} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid #0a1220' }}>
                <span style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{label}</span>
                <span style={{ fontSize:'0.75rem', color:'#fff', fontWeight:600 }}>{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Location distribution */}
        <div style={{ ...S.card, gridColumn:'1/-1' }}>
          <div style={S.title}>Where Our Alumni Are</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:10 }}>
            {(data.location_distribution || []).map((l, i) => (
              <div key={i} style={{ padding:'5px 12px', borderRadius:6, background:'rgba(59,130,246,0.08)', border:'1px solid rgba(59,130,246,0.2)' }}>
                <span style={{ fontSize:'0.72rem', color:'#94a3b8' }}>{l.work_location}</span>
                <span style={{ fontSize:'0.72rem', color:'#3b82f6', fontWeight:700, marginLeft:8 }}>{l.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProgrammeStats() {
  const [data, setData]   = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/alumni/reports/programmes/').then(r => setData(r.data)).finally(() => setLoading(false)); }, []);
  if (loading || !data) return <div style={S.empty}>{loading ? 'Loading...' : 'No data.'}</div>;
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
      {(data.programmes || []) .map(p => {
        const rateColor = p.employment_rate == null ? '#4a6080' : p.employment_rate >= 70 ? '#00d4aa' : p.employment_rate >= 50 ? '#f59e0b' : '#ef4444';
        return (
          <div key={p.programme_code} style={{ ...S.card, borderLeft:`3px solid ${rateColor}` }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:12 }}>
              <div>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700 }}>{p.programme_code}</div>
                <div style={{ fontSize:'0.88rem', color:'#fff', fontWeight:700, marginTop:2 }}>{p.programme_name}</div>
                {p.top_employers.length > 0 && (
                  <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:4 }}>
                    Top employers: {p.top_employers.join(', ')}
                  </div>
                )}
              </div>
              <div style={{ display:'flex', gap:16 }}>
                {[
                  ['Total', p.total_alumni, '#fff'],
                  ['Updated', p.profiles_updated, '#3b82f6'],
                  ['Employed', p.employed, '#00d4aa'],
                  ['Further Study', p.further_study, '#f59e0b'],
                ].map(([k,v,c]) => (
                  <div key={k} style={{ textAlign:'center' }}>
                    <div style={{ fontSize:'1.1rem', fontWeight:800, color:c, fontFamily:"'Syne',sans-serif" }}>{v}</div>
                    <div style={{ fontSize:'0.55rem', color:'#4a6080', marginTop:2 }}>{k}</div>
                  </div>
                ))}
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'1.1rem', fontWeight:800, color:rateColor, fontFamily:"'Syne',sans-serif" }}>
                    {p.employment_rate != null ? `${p.employment_rate}%` : '—'}
                  </div>
                  <div style={{ fontSize:'0.55rem', color:'#4a6080', marginTop:2 }}>EMP RATE</div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AIStorySummary() {
  const [data, setData]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const r = await api.get('/alumni/reports/ai-summary/');
      setData(r.data);
      setGenerated(true);
    } catch {}
    setLoading(false);
  };

  return (
    <div>
      <div style={{ ...S.card, marginBottom:16, background:'rgba(99,102,241,0.06)', border:'1px solid rgba(99,102,241,0.2)' }}>
        <div style={{ fontSize:'0.75rem', color:'#a5b4fc', lineHeight:1.6 }}>
          ✦ AI generates a 3-paragraph narrative of alumni outcomes suitable for TVETA reports, the college website, and marketing materials. It uses approved alumni stories + employment statistics.
        </div>
      </div>

      {!generated && (
        <button onClick={generate} disabled={loading} style={{ ...S.btn('#a78bfa'), padding:'12px 28px', fontSize:'0.82rem' }}>
          {loading ? '✦ Generating summary...' : '✦ Generate AI Alumni Summary'}
        </button>
      )}

      {loading && (
        <div style={{ ...S.card, marginTop:16, textAlign:'center', padding:40 }}>
          <div style={{ fontSize:'0.82rem', color:'#8b5cf6' }}>AI is analysing alumni data and crafting the summary...</div>
        </div>
      )}

      {data && !loading && (
        <div>
          <div style={{ ...S.card, marginTop:16 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
              <div style={{ fontSize:'0.65rem', color:'#8b5cf6', fontWeight:700, letterSpacing:'0.1em' }}>✦ AI-GENERATED SUMMARY</div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080' }}>
                Based on {data.stats_used.total_alumni} alumni · {data.stats_used.employment_rate}% employment rate · {data.stats_used.stories_used} stories
              </div>
            </div>
            <div style={{ fontSize:'0.82rem', color:'#e2e8f0', lineHeight:1.8, whiteSpace:'pre-wrap' }}>{data.summary}</div>
          </div>
          <button onClick={generate} disabled={loading} style={{ ...S.btn('#4a6080'), marginTop:12, padding:'8px 16px', fontSize:'0.72rem' }}>
            ↺ Regenerate
          </button>
        </div>
      )}
    </div>
  );
}

function StoriesManager() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('PENDING');
  const [msg, setMsg]         = useState('');

  const load = () => { api.get(`/alumni/stories/?status=${filter}`).then(r => setStories(r.data)).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, [filter]);

  const review = async (id, action) => {
    try {
      const r = await api.put(`/alumni/stories/${id}/review/`, { action });
      setMsg(`✅ ${r.data.message}`); load();
    } catch { setMsg('❌ Action failed.'); }
  };

  const STATUS_COLOR = { PENDING:'#f59e0b', APPROVED:'#3b82f6', PUBLISHED:'#00d4aa', REJECTED:'#ef4444' };

  return (
    <div>
      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        {['PENDING','APPROVED','PUBLISHED','REJECTED'].map(s => (
          <button key={s} onClick={() => setFilter(s)} style={{ ...S.btn(filter===s ? STATUS_COLOR[s]:'#4a6080'), padding:'5px 12px', fontSize:'0.68rem' }}>{s}</button>
        ))}
      </div>
      {msg && <div style={{ ...S.card, marginBottom:12, color: msg.startsWith('✅')?'#00d4aa':'#f87171', padding:'10px 16px', fontSize:'0.78rem' }}>{msg}</div>}
      {loading ? <div style={S.empty}>Loading...</div> : stories.length === 0 ? <div style={S.empty}>No {filter.toLowerCase()} stories.</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {stories.map(s => (
            <div key={s.id} style={{ ...S.card, borderLeft:`3px solid ${STATUS_COLOR[s.status]}` }}>
              <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10, marginBottom:8 }}>
                <div>
                  <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700 }}>{s.headline}</div>
                  <div style={{ fontSize:'0.7rem', color:'#4a6080' }}>{s.alumni_name} · {s.programme_name} · Class of {s.grad_year}</div>
                </div>
                <span style={S.tag(STATUS_COLOR[s.status]||'#4a6080')}>{s.status_display}</span>
              </div>
              <div style={{ fontSize:'0.75rem', color:'#94a3b8', lineHeight:1.6, marginBottom:10 }}>{s.story_text?.slice(0,200)}{s.story_text?.length > 200 ? '...' : ''}</div>
              {s.status === 'PENDING' && (
                <div style={{ display:'flex', gap:8 }}>
                  <button onClick={() => review(s.id,'approve')} style={S.btn('#3b82f6')}>✓ Approve</button>
                  <button onClick={() => review(s.id,'publish')} style={S.btn('#00d4aa')}>🌐 Approve & Publish</button>
                  <button onClick={() => review(s.id,'reject')} style={S.btn('#ef4444')}>✗ Reject</button>
                </div>
              )}
              {s.status === 'APPROVED' && (
                <button onClick={() => review(s.id,'publish')} style={S.btn('#00d4aa')}>🌐 Publish</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// STAFF ALUMNI LIST (shared by Principal + Registrar)
// ─────────────────────────────────────────────────────────────
function StaffAlumniList({ embedded = false }) {
  const [alumni, setAlumni]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState({ programme:'', year:'', employment_status:'' });
  const [programmes, setProgs]= useState([]);

  const load = () => {
    const params = new URLSearchParams();
    if (filter.programme)         params.append('programme', filter.programme);
    if (filter.year)              params.append('year', filter.year);
    if (filter.employment_status) params.append('employment_status', filter.employment_status);
    setLoading(true);
    api.get(`/alumni/?${params}`).then(r => setAlumni(r.data.alumni || r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { api.get('/programmes/').then(r => setProgs(r.data)); }, []);
  useEffect(() => { load(); }, [filter]);

  const navItems = [
    { icon:'⬡', label:'Dashboard', path:'/dashboard/registrar' },
    { icon:'🎓', label:'Alumni',    path:'/dashboard/registrar/alumni' },
  ];

  const content = (
    <div>
      <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
        <select value={filter.programme} onChange={e => setFilter(f=>({...f,programme:e.target.value}))} style={{ ...S.sel, maxWidth:200 }}>
          <option value=''>All Programmes</option>
          {((data?.programmes || data) || []).map(p => <option key={p.id} value={p.id}>{p.code}</option>)}
        </select>
        <select value={filter.year} onChange={e => setFilter(f=>({...f,year:e.target.value}))} style={{ ...S.sel, maxWidth:130 }}>
          <option value=''>All Years</option>
          {[...Array(6)].map((_,i) => { const y = new Date().getFullYear()-i; return <option key={y} value={y}>{y}</option>; })}
        </select>
        <select value={filter.employment_status} onChange={e => setFilter(f=>({...f,employment_status:e.target.value}))} style={{ ...S.sel, maxWidth:200 }}>
          <option value=''>All Statuses</option>
          {[['EMPLOYED','Employed'],['SELF_EMPLOYED','Self-Employed'],['FURTHER_STUDY','Further Study'],['UNEMPLOYED','Seeking Work'],['','Not Updated']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      {loading ? <div style={S.empty}>Loading alumni...</div> : alumni.length === 0 ? <div style={S.empty}>No alumni found.</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {alumni?.map(a => (
            <div key={a.id} style={{ ...S.card, borderLeft:`3px solid ${EMP_COLOR[a.employment_status||'']}`, padding:'12px 20px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
                <div>
                  <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700 }}>{a.full_name}</div>
                  <div style={{ fontSize:'0.68rem', color:'#4a6080' }}>{a.admission_number} · {a.programme_code} · Class of {a.graduation_year}</div>
                  {a.employer_name && <div style={{ fontSize:'0.72rem', color:'#94a3b8', marginTop:2 }}>{a.job_title} @ {a.employer_name}</div>}
                  {a.work_location && <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:1 }}>📍 {a.work_location}</div>}
                </div>
                <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                  {a.employment_status
                    ? <span style={S.tag(EMP_COLOR[a.employment_status])}>{a.employment_status_display}</span>
                    : <span style={S.tag('#4a6080')}>Not Updated</span>
                  }
                  {a.profile_complete && <span style={S.tag('#00d4aa')}>✓</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <DashboardLayout navItems={navItems} title="Alumni Records" subtitle="Graduate tracking">
      {content}
    </DashboardLayout>
  );
}