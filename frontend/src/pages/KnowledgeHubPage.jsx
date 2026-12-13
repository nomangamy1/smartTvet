import { useState, useEffect, useRef } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import ProtectedFile from '../components/ProtectedFile';

const S = {
  card:    { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title:   { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"system-ui, sans-serif" },
  label:   { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp:     { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:     { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  ta:      { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box', resize:'vertical', minHeight:80 },
  btn:     (c='#3b82f6') => ({ padding:'8px 18px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.75rem', fontWeight:600 }),
  btnFill: (c) => ({ padding:'9px 20px', borderRadius:8, border:'none', background:c, color:'#fff', cursor:'pointer', fontSize:'0.78rem', fontWeight:700 }),
  tag:     (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c, display:'inline-block' }),
  ok:      { padding:'10px 14px', background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.78rem', marginBottom:12 },
  err:     { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:12 },
  empty:   { textAlign:'center', padding:'40px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
};

const TYPE_ICON  = { NOTE:'📝', DIAGRAM:'🖼', LINK:'🔗', EXPLANATION:'💡', QUESTION:'❓' };
const TYPE_COLOR = { NOTE:'#3b82f6', DIAGRAM:'#00d4aa', LINK:'#a78bfa', EXPLANATION:'#f59e0b', QUESTION:'#f472b6' };
const BADGE_COLOR= { NEWCOMER:'#4a6080', CONTRIBUTOR:'#3b82f6', MENTOR:'#00d4aa', EXPERT:'#f59e0b', CHAMPION:'#f472b6' };
const BADGE_ICON = { NEWCOMER:'🌱', CONTRIBUTOR:'⭐', MENTOR:'🎓', EXPERT:'🏆', CHAMPION:'👑' };
const STAFF      = ['PRINCIPAL','DEPUTY_PRINCIPAL','HOD','TRAINER','REGISTRAR'];

export default function KnowledgeHubPage() {
  const { user } = useAuth();
  const isStaff  = STAFF.includes(user?.role);
  const [tab, setTab] = useState('browse');

  const navStudent = [
    { icon:'⬡', label:'Dashboard',  path:'/dashboard/student' },
    { icon:'🧠', label:'Knowledge',  path:'/dashboard/student/knowledge' },
    { icon:'📚', label:'Resources',  path:'/dashboard/student/resources' },
    { icon:'💼', label:'Jobs',       path:'/dashboard/student/jobs' },
  ];
  const navStaff = [
    { icon:'⬡', label:'Dashboard',  path:`/dashboard/${user?.role==='HOD'?'hod':'trainer'}` },
    { icon:'🧠', label:'Knowledge',  path:'/dashboard/trainer/knowledge' },
    { icon:'📋', label:'Moderate',   path:'/dashboard/trainer/knowledge' },
  ];

  const tabs = isStaff
    ? [{ id:'browse', label:'🧠 Browse' }, { id:'moderate', label:'📋 Moderation Queue' }, ...(user?.role === 'TRAINER' ? [] : [{ id:'leaderboard', label:'🏆 Leaderboard' }])]
    : [{ id:'browse', label:'🧠 Browse' }, { id:'share', label:'➕ Share' }, { id:'mine', label:'📁 My Contributions' }, { id:'leaderboard', label:'🏆 Leaderboard' }, { id:'profile', label:'👤 My Profile' }];

  return (
    <DashboardLayout
      navItems={isStaff ? navStaff : navStudent}
      title="Knowledge Hub"
      subtitle={isStaff ? 'Review and moderate student contributions' : 'Share what you know · Learn from peers'}
    >
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'10px 20px', background:'none', border:'none', cursor:'pointer', fontSize:'0.82rem', whiteSpace:'nowrap', borderBottom:tab===t.id?'2px solid #3b82f6':'2px solid transparent', color:tab===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'browse'     && <BrowseTab isStaff={isStaff} />}
      {tab === 'share'      && <ShareTab />}
      {tab === 'mine'       && <MyContributions />}
      {tab === 'leaderboard'&& <Leaderboard />}
      {tab === 'profile'    && <MyProfile />}
      {tab === 'moderate'   && <ModerationQueue />}
    </DashboardLayout>
  );
}

// ── Browse ────────────────────────────────────────────────────
function BrowseTab({ isStaff }) {
  const [units, setUnits]         = useState([]);
  const [activeUnit, setActive]   = useState(null);
  const [contributions, setContribs] = useState([]);
  const [loading, setLoading]     = useState(false);
  const [filter, setFilter]       = useState('ALL');
  const [search, setSearch]       = useState('');
  const [error, setError]         = useState('');
  const { user } = useAuth();

  useEffect(() => {
    api.get('/resources/my-units/').then(r => {
      setUnits(r.data.units || []);
    }).catch(() => setError('Could not load units. Please try again.'));
  }, []);

  const loadUnit = (unitId) => {
    setActive(unitId); setLoading(true);
    api.get(`/knowledge/unit/${unitId}/`).then(r => setContribs(r.data)).catch(() => { setContribs([]); setError('Could not load contributions.'); }).finally(() => setLoading(false));
  };

  const vote = async (id) => {
    try {
      const r = await api.post(`/knowledge/${id}/vote/`);
      setContribs(cs => cs.map(c => c.id === id ? {...c, upvote_count: r.data.upvote_count, has_voted: r.data.voted} : c));
    } catch { setError('Could not update your vote.'); }
  };

  const filtered = contributions.filter(c => {
    if (filter !== 'ALL' && c.contribution_type !== filter) return false;
    if (search && !c.title.toLowerCase().includes(search.toLowerCase()) && !c.author_name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div style={{ display:'grid', gridTemplateColumns:'220px 1fr', gap:16, alignItems:'start' }}>
      {/* Unit sidebar */}
      <div style={S.card}>
        <div style={{ fontSize:'0.72rem', fontWeight:700, color:'#fff', marginBottom:10 }}>Browse by Unit</div>
        <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
          {units.map(u => (
            <div key={u.unit_id} onClick={() => loadUnit(u.unit_id)}
              style={{ padding:'8px 10px', borderRadius:6, cursor:'pointer', background: activeUnit===u.unit_id?'rgba(59,130,246,0.1)':'transparent', border: activeUnit===u.unit_id?'1px solid rgba(59,130,246,0.3)':'1px solid transparent' }}>
              <div style={{ fontSize:'0.7rem', fontWeight:600, color: activeUnit===u.unit_id?'#fff':'#94a3b8' }}>{u.unit_code}</div>
              <div style={{ fontSize:'0.6rem', color:'#4a6080', marginTop:1 }}>{u.unit_name.slice(0,30)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Contributions */}
      <div>
        {error && <div role="alert" style={S.err}>{error}</div>}
        {!activeUnit ? (
          <div style={{ ...S.card, textAlign:'center', padding:50 }}>
            <div style={{ fontSize:'2.5rem', marginBottom:12 }}>🧠</div>
            <div style={{ fontSize:'0.85rem', color:'#4a6080' }}>Select a unit to see peer contributions</div>
          </div>
        ) : (
          <>
            <div style={{ display:'flex', gap:10, marginBottom:14, flexWrap:'wrap' }}>
              <input value={search} onChange={e=>setSearch(e.target.value)} style={{ ...S.inp, maxWidth:200 }} placeholder='Search...' />
              {['ALL','NOTE','DIAGRAM','LINK','EXPLANATION','QUESTION'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  style={{ ...S.btn(filter===f?'#3b82f6':'#4a6080'), padding:'6px 12px', fontSize:'0.68rem' }}>
                  {f === 'ALL' ? 'All' : TYPE_ICON[f] + ' ' + f.charAt(0) + f.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            {loading ? <div style={S.empty}>Loading...</div> : filtered.length === 0 ? (
              <div style={S.empty}>No contributions for this unit yet. Be the first to share!</div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                {filtered.map(c => (
                  <ContributionCard key={c.id} c={c} onVote={vote} isStaff={isStaff} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ContributionCard({ c, onVote, isStaff, showStatus }) {
  const [expanded, setExpanded]   = useState(false);
  const [answer, setAnswer]       = useState(null);
  const [comments, setComments]   = useState([]);
  const [showComments, setShowC]  = useState(false);
  const [newComment, setNewC]     = useState('');
  const [error, setError]         = useState('');
  const { user } = useAuth();

  const loadComments = () => {
    api.get(`/knowledge/${c.id}/comments/`).then(r => setComments(r.data)).catch(() => setError('Could not load comments.'));
  };

  const postComment = async () => {
    if (!newComment.trim()) return;
    try {
      await api.post(`/knowledge/${c.id}/comments/`, { text: newComment });
      setNewC(''); setError(''); loadComments();
    } catch { setError('Could not post your comment.'); }
  };

  const revealAnswer = async () => {
    try {
      const r = await api.post(`/knowledge/${c.id}/reveal-answer/`);
      setAnswer(r.data.answer);
    } catch { setError('Could not load the answer.'); }
  };

  return (
    <div style={{ ...S.card, borderLeft:`3px solid ${TYPE_COLOR[c.contribution_type]||'#4a6080'}` }}>
      <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
        <div style={{ flex:1 }}>
          <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:6, flexWrap:'wrap' }}>
            <span style={{ fontSize:'1rem' }}>{TYPE_ICON[c.contribution_type]}</span>
            <span style={{ fontSize:'0.85rem', fontWeight:700, color:'#fff' }}>{c.title}</span>
            <span style={S.tag(TYPE_COLOR[c.contribution_type])}>{c.contribution_type}</span>
            {showStatus && <span style={S.tag(c.status==='APPROVED'?'#00d4aa':c.status==='PENDING'?'#f59e0b':'#ef4444')}>{c.status}</span>}
          </div>
          <div style={{ display:'flex', gap:10, alignItems:'center' }}>
            <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>by {c.author_name}</span>
            <span style={S.tag(BADGE_COLOR[c.author_badge]||'#4a6080')}>
              {BADGE_ICON[c.author_badge]} {c.author_badge}
            </span>
            {c.author_email && (
              <a href={`mailto:${c.author_email}`} style={{ fontSize:'0.62rem', color:'#3b82f6', textDecoration:'none' }}>
                ✉ Contact
              </a>
            )}
          </div>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
          <button onClick={() => onVote && onVote(c.id)}
            style={{ ...S.btn(c.has_voted?'#f472b6':'#4a6080'), padding:'5px 12px' }}>
            {c.has_voted ? '♥' : '♡'} {c.upvote_count}
          </button>
          <button onClick={() => { setExpanded(!expanded); if (!showComments && !expanded) { setShowC(true); loadComments(); }}}
            style={{ ...S.btn('#a78bfa'), padding:'5px 12px' }}>
            {expanded ? 'Less' : 'More'}
          </button>
        </div>
      </div>

      {expanded && (
        <div style={{ marginTop:12, borderTop:'1px solid #111e30', paddingTop:12 }}>
          {error && <div role="alert" style={S.err}>{error}</div>}
          {c.description && <div style={{ fontSize:'0.78rem', color:'#94a3b8', marginBottom:10, lineHeight:1.6 }}>{c.description}</div>}

          {c.body && (
            <div style={{ padding:'12px 14px', background:'rgba(255,255,255,0.03)', borderRadius:8, marginBottom:10 }}>
              <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, marginBottom:6 }}>
                {c.contribution_type === 'QUESTION' ? 'QUESTION' : 'EXPLANATION'}
              </div>
              <div style={{ fontSize:'0.82rem', color:'#e2e8f0', lineHeight:1.7, whiteSpace:'pre-wrap' }}>{c.body}</div>
            </div>
          )}

          {c.contribution_type === 'QUESTION' && !answer && (
            <button onClick={revealAnswer} style={S.btn('#f472b6')}>Reveal Answer</button>
          )}
          {answer && (
            <div style={{ padding:'10px 14px', background:'rgba(0,212,170,0.06)', border:'1px solid rgba(0,212,170,0.2)', borderRadius:8, marginTop:8 }}>
              <div style={{ fontSize:'0.65rem', color:'#00d4aa', fontWeight:700, marginBottom:4 }}>ANSWER</div>
              <div style={{ fontSize:'0.78rem', color:'#94a3b8' }}>{answer}</div>
            </div>
          )}

          {c.file_url && <ProtectedFile path={c.file_url} name={c.file_name} />}

          {c.external_url && (
            <a href={c.external_url} target='_blank' rel='noopener noreferrer' style={{ ...S.btn('#a78bfa'), textDecoration:'none', display:'inline-block', marginBottom:10 }}>
              🔗 Open Link
            </a>
          )}

          {/* Comments */}
          <div style={{ marginTop:12 }}>
            <button onClick={() => { setShowC(!showComments); if (!showComments) loadComments(); }}
              style={{ ...S.btn('#4a6080'), marginBottom:8 }}>
              💬 {c.comment_count} comment{c.comment_count!==1?'s':''}
            </button>

            {showComments && (
              <div>
                {comments.map(cm => (
                  <div key={cm.id} style={{ padding:'8px 10px', borderRadius:6, background:'rgba(255,255,255,0.02)', marginBottom:6, border:'1px solid #111e30' }}>
                    <div style={{ display:'flex', gap:6, marginBottom:3 }}>
                      <span style={{ fontSize:'0.7rem', fontWeight:600, color:'#fff' }}>{cm.author}</span>
                      <span style={{ fontSize:'0.6rem', color:'#4a6080' }}>{cm.role}</span>
                    </div>
                    <div style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{cm.text}</div>
                  </div>
                ))}
                <div style={{ display:'flex', gap:8, marginTop:6 }}>
                  <input value={newComment} onChange={e=>setNewC(e.target.value)} style={{ ...S.inp, flex:1 }} placeholder='Add a comment...' onKeyDown={e => { if(e.key==='Enter') { e.preventDefault(); postComment(); }}} />
                  <button onClick={postComment} style={S.btnFill('#3b82f6')}>Post</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Share ─────────────────────────────────────────────────────
function ShareTab() {
  const [units, setUnits]   = useState([]);
  const [form, setForm]     = useState({ unit_id:'', contribution_type:'NOTE', title:'', description:'', body:'', answer:'', external_url:'' });
  const [file, setFile]     = useState(null);
  const [msg, setMsg]       = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef             = useRef();
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(() => {
    api.get('/resources/my-units/').then(r => setUnits(r.data.units || [])).catch(() => setMsg('❌ Could not load your units.'));
  }, []);

  const needsFile = ['NOTE','DIAGRAM'].includes(form.contribution_type);

  const submit = async () => {
    if (!form.unit_id || !form.title) return setMsg('❌ Unit and title required.');
    if (form.contribution_type === 'LINK' && !form.external_url) return setMsg('❌ URL required for links.');
    setSaving(true); setMsg('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k,v]) => { if(v) fd.append(k,v); });
      if (file) fd.append('file', file);
      await api.post('/knowledge/', fd, { headers:{'Content-Type':'multipart/form-data'} });
      setMsg('✅ Submitted for review! A trainer will approve it before peers can see it.');
      setForm({ unit_id:form.unit_id, contribution_type:'NOTE', title:'', description:'', body:'', answer:'', external_url:'' });
      setFile(null);
    } catch(e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setSaving(false);
  };

  return (
    <div style={{ maxWidth:600 }}>
      <div style={{ ...S.card, background:'rgba(99,102,241,0.05)', border:'1px solid rgba(99,102,241,0.2)', marginBottom:16, padding:'14px 18px' }}>
        <div style={{ fontSize:'0.75rem', color:'#a78bfa', fontWeight:700, marginBottom:4 }}>🧠 SHARE YOUR KNOWLEDGE</div>
        <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.6 }}>
          Share notes, diagrams, explanations or practice questions with your own class.
          Every approved contribution earns you points toward your contributor badge.
          A trainer will review before it's published.
        </div>
      </div>
      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
      <div style={S.card}>
        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <label style={S.label}>Unit *</label>
            <select value={form.unit_id} onChange={e=>set('unit_id',e.target.value)} style={S.sel}>
              <option value=''>Select unit...</option>
              {units.map(u => <option key={u.unit_id} value={u.unit_id}>{u.unit_code} — {u.unit_name}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Type *</label>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:8 }}>
              {[['NOTE','📝 Notes'],['DIAGRAM','🖼 Diagram'],['LINK','🔗 Link'],['EXPLANATION','💡 Explain'],['QUESTION','❓ Question']].map(([v,l]) => (
                <div key={v} onClick={() => set('contribution_type',v)}
                  style={{ padding:'8px 4px', borderRadius:8, cursor:'pointer', textAlign:'center', border:`1px solid ${form.contribution_type===v?TYPE_COLOR[v]:'#1e2d40'}`, background: form.contribution_type===v?`${TYPE_COLOR[v]}15`:'transparent', fontSize:'0.68rem', color: form.contribution_type===v?'#fff':'#4a6080' }}>
                  {l}
                </div>
              ))}
            </div>
          </div>
          <div>
            <label style={S.label}>Title *</label>
            <input value={form.title} onChange={e=>set('title',e.target.value)} style={S.inp} placeholder={form.contribution_type==='QUESTION'?'e.g. What is the formula for Ohm\'s Law?':'e.g. My summary of DC Circuits Week 3'} />
          </div>
          <div>
            <label style={S.label}>Description</label>
            <input value={form.description} onChange={e=>set('description',e.target.value)} style={S.inp} placeholder='Brief context — what does this cover?' />
          </div>
          {(form.contribution_type === 'EXPLANATION' || form.contribution_type === 'QUESTION') && (
            <div>
              <label style={S.label}>{form.contribution_type === 'QUESTION' ? 'Question *' : 'Explanation *'}</label>
              <textarea value={form.body} onChange={e=>set('body',e.target.value)} style={S.ta} placeholder={form.contribution_type === 'QUESTION' ? 'Write your practice question here...' : 'Explain the concept in your own words...'} />
            </div>
          )}
          {form.contribution_type === 'QUESTION' && (
            <div>
              <label style={S.label}>Answer (hidden until student requests it)</label>
              <textarea value={form.answer} onChange={e=>set('answer',e.target.value)} style={S.ta} placeholder='Provide the correct answer...' />
            </div>
          )}
          {needsFile && (
            <div>
              <label style={S.label}>Upload File {form.contribution_type==='NOTE'?'(PDF or text)':'(Image)'}</label>
              <div onClick={() => fileRef.current.click()} style={{ border:`2px dashed ${file?'#00d4aa':'#1e2d40'}`, borderRadius:10, padding:'14px 16px', cursor:'pointer', background: file?'rgba(0,212,170,0.04)':'transparent', display:'flex', alignItems:'center', gap:12 }}>
                <span style={{ fontSize:'1.3rem' }}>{file ? '📄' : '⬆️'}</span>
                <div>
                  <div style={{ fontSize:'0.78rem', color: file?'#00d4aa':'#94a3b8' }}>{file ? file.name : 'Click to select'}</div>
                  <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:2 }}>
                    {form.contribution_type==='DIAGRAM' ? 'JPG, PNG' : 'PDF, TXT'} — max 10MB
                  </div>
                </div>
              </div>
              <input ref={fileRef} type='file' style={{ display:'none' }}
                accept={form.contribution_type==='DIAGRAM'?'.jpg,.jpeg,.png,.gif':'.pdf,.txt,.doc,.docx'}
                onChange={e => setFile(e.target.files[0])}
              />
            </div>
          )}
          {form.contribution_type === 'LINK' && (
            <div>
              <label style={S.label}>URL *</label>
              <input value={form.external_url} onChange={e=>set('external_url',e.target.value)} style={S.inp} placeholder='https://youtube.com/...' />
            </div>
          )}
        </div>
        <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#a78bfa'), marginTop:16, width:'100%' }}>
          {saving ? 'Submitting...' : '✓ Submit for Review'}
        </button>
      </div>
    </div>
  );
}

// ── My Contributions ──────────────────────────────────────────
function MyContributions() {
  const [contribs, setContribs] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  useEffect(() => {
    api.get('/knowledge/mine/').then(r => setContribs(r.data)).catch(() => setError('Could not load your contributions.')).finally(()=>setLoading(false));
  }, []);

  if (loading) return <div style={S.empty}>Loading...</div>;
  if (error) return <div role="alert" style={S.err}>{error}</div>;

  return (
    <div>
      {contribs.length === 0 ? <div style={S.empty}>You haven't shared anything yet. Go to the Share tab.</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {contribs.map(c => <ContributionCard key={c.id} c={c} showStatus={true} />)}
        </div>
      )}
    </div>
  );
}

// ── Leaderboard ───────────────────────────────────────────────
function Leaderboard() {
  const [data, setData]   = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/knowledge/leaderboard/').then(r => setData(r.data)).catch(()=>{}).finally(()=>setLoading(false));
  }, []);

  if (loading) return <div style={S.empty}>Loading...</div>;

  return (
    <div>
      <div style={{ ...S.card, background:'rgba(244,114,182,0.05)', border:'1px solid rgba(244,114,182,0.2)', marginBottom:16, padding:'14px 18px' }}>
        <div style={{ fontSize:'0.75rem', color:'#f472b6', fontWeight:700, marginBottom:4 }}>🏆 CONTRIBUTOR LEADERBOARD</div>
        <div style={{ fontSize:'0.72rem', color:'#94a3b8' }}>
          Students ranked by contribution score. Share quality materials and get upvoted to climb the ranks.
        </div>
      </div>
      {data.length === 0 ? <div style={S.empty}>No contributors yet. Be the first!</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {data.map((p, i) => (
            <div key={i} style={{ ...S.card, borderLeft:`3px solid ${i===0?'#f59e0b':i===1?'#94a3b8':i===2?'#cd7f32':'#111e30'}`, padding:'14px 20px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <div style={{ display:'flex', gap:14, alignItems:'center' }}>
                  <div style={{ fontSize: i<3?'1.4rem':'1rem', fontWeight:800, color: i===0?'#f59e0b':i===1?'#94a3b8':i===2?'#cd7f32':'#4a6080', fontFamily:"system-ui, sans-serif", minWidth:30 }}>
                    {i===0?'🥇':i===1?'🥈':i===2?'🥉':`#${p.rank}`}
                  </div>
                  <div>
                    <div style={{ fontSize:'0.88rem', fontWeight:700, color:'#fff' }}>{p.name}</div>
                    <div style={{ display:'flex', gap:6, marginTop:3 }}>
                      <span style={S.tag(BADGE_COLOR[p.badge]||'#4a6080')}>{BADGE_ICON[p.badge]} {p.badge_label}</span>
                      <span style={{ fontSize:'0.62rem', color:'#4a6080' }}>{p.contributions} contributions · {p.upvotes} upvotes</span>
                    </div>
                  </div>
                </div>
                <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                  <div style={{ textAlign:'right' }}>
                    <div style={{ fontSize:'1.4rem', fontWeight:800, color:'#f472b6', fontFamily:"system-ui, sans-serif" }}>{p.score}</div>
                    <div style={{ fontSize:'0.58rem', color:'#4a6080' }}>POINTS</div>
                  </div>
                  {p.email && (
                    <a href={`mailto:${p.email}`} style={{ ...S.btn('#3b82f6'), textDecoration:'none', fontSize:'0.65rem' }}>✉ Connect</a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── My Profile ────────────────────────────────────────────────
function MyProfile() {
  const [profile, setProfile] = useState(null);
  const [saving, setSaving]   = useState(false);
  const [msg, setMsg]         = useState('');

  const load = () => { api.get('/knowledge/my-profile/').then(r => setProfile(r.data)).catch(()=>{}); };
  useEffect(() => { load(); }, []);

  const save = async (updates) => {
    setSaving(true);
    try {
      await api.put('/knowledge/my-profile/', updates);
      setMsg('✅ Profile updated.'); load();
    } catch { setMsg('❌ Failed.'); }
    setSaving(false);
  };

  if (!profile) return <div style={S.empty}>Loading...</div>;

  return (
    <div style={{ maxWidth:500 }}>
      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
      <div style={{ ...S.card, borderTop:`3px solid ${BADGE_COLOR[profile.badge]||'#4a6080'}`, marginBottom:16 }}>
        <div style={{ display:'flex', gap:16, alignItems:'center' }}>
          <div style={{ fontSize:'3rem' }}>{BADGE_ICON[profile.badge]}</div>
          <div>
            <div style={{ fontSize:'1rem', fontWeight:800, color:'#fff', fontFamily:"system-ui, sans-serif" }}>{profile.badge_label}</div>
            <div style={{ fontSize:'1.8rem', fontWeight:800, color:'#f472b6', fontFamily:"system-ui, sans-serif", lineHeight:1 }}>{profile.score} pts</div>
            <div style={{ fontSize:'0.68rem', color:'#4a6080', marginTop:3 }}>
              {profile.total_contributions} contributions · {profile.total_upvotes} upvotes received
            </div>
          </div>
        </div>
        {profile.next_badge && (
          <div style={{ marginTop:14 }}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
              <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>Next: {profile.next_badge.label}</span>
              <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{profile.next_badge.needed} pts needed</span>
            </div>
            <div style={{ height:6, background:'#111e30', borderRadius:3 }}>
              <div style={{ height:'100%', width:`${Math.max(5, ((profile.score / profile.next_badge.threshold) * 100))}%`, background:'#f472b6', borderRadius:3, transition:'width 0.5s' }} />
            </div>
          </div>
        )}
      </div>

      <div style={S.card}>
        <div style={{ ...S.title, marginBottom:14 }}>Settings</div>
        <label style={{ display:'flex', gap:10, alignItems:'flex-start', cursor:'pointer', marginBottom:14 }}>
          <input type='checkbox' checked={profile.share_email} onChange={e => save({ share_email: e.target.checked })} style={{ marginTop:2 }} />
          <div>
            <div style={{ fontSize:'0.78rem', color:'#fff', fontWeight:600 }}>Share my email with peers</div>
            <div style={{ fontSize:'0.68rem', color:'#4a6080', marginTop:2, lineHeight:1.5 }}>
              Other students can see your email on the leaderboard and contact you for study help.
              You can turn this off anytime.
            </div>
          </div>
        </label>
        <div>
          <label style={S.label}>Bio (optional)</label>
          <textarea defaultValue={profile.bio} onBlur={e => save({ bio: e.target.value })} style={S.ta} placeholder='What are you good at? e.g. "Strong in PLC and Motor Control — happy to help classmates"' />
        </div>
      </div>
    </div>
  );
}

// ── Moderation Queue ──────────────────────────────────────────
function ModerationQueue() {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg]     = useState('');
  const [units, setUnits] = useState([]);
  const [selected, setSelected] = useState({});

  const load = () => {
    api.get('/knowledge/moderation/').then(r => setQueue(r.data.contributions || [])).catch(() => setMsg('❌ Could not load moderation queue.')).finally(()=>setLoading(false));
  };
  useEffect(() => {
    load();
    api.get('/resources/teaching-options/').then(r => setUnits(r.data)).catch(() => setMsg('❌ Could not load class options.'));
  }, []);

  const moderate = async (id, action, note='', classIds=[]) => {
    try {
      const r = await api.post(`/knowledge/${id}/moderate/`, { action, note, class_ids: classIds });
      setMsg(`✅ ${r.data.message}`); load();
    } catch(e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
  };

  if (loading) return <div style={S.empty}>Loading moderation queue...</div>;

  return (
    <div>
      <div style={{ ...S.card, background:'rgba(245,158,11,0.05)', border:'1px solid rgba(245,158,11,0.2)', marginBottom:16, padding:'14px 18px' }}>
        <div style={{ fontSize:'0.75rem', color:'#f59e0b', fontWeight:700, marginBottom:4 }}>📋 MODERATION QUEUE ({queue.length} items)</div>
        <div style={{ fontSize:'0.72rem', color:'#94a3b8' }}>
          Review student contributions before they are visible to peers.
          Approve quality content. Reject anything incorrect, inappropriate or off-topic.
        </div>
      </div>
      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
      {queue.length === 0 ? <div style={S.empty}>🎉 No pending contributions. Queue is clear.</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {queue.map(c => (
            <div key={c.id} style={{ ...S.card, borderLeft:`3px solid #f59e0b` }}>
              <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10, marginBottom:10 }}>
                <div>
                  <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:4 }}>
                    <span>{TYPE_ICON[c.contribution_type]}</span>
                    <span style={{ fontSize:'0.85rem', fontWeight:700, color:'#fff' }}>{c.title}</span>
                    <span style={S.tag(TYPE_COLOR[c.contribution_type])}>{c.contribution_type}</span>
                  </div>
                  <div style={{ fontSize:'0.68rem', color:'#4a6080' }}>
                    by {c.author_name} · {c.unit_code} · {new Date(c.created_at).toLocaleDateString('en-KE',{day:'numeric',month:'short',year:'numeric'})}
                  </div>
                </div>
              </div>
              {c.description && <div style={{ fontSize:'0.75rem', color:'#94a3b8', marginBottom:8 }}>{c.description}</div>}
              {c.body && <div style={{ padding:'10px 12px', background:'rgba(255,255,255,0.03)', borderRadius:6, fontSize:'0.75rem', color:'#94a3b8', marginBottom:10, lineHeight:1.6, whiteSpace:'pre-wrap' }}>{c.body.slice(0,300)}{c.body.length>300?'...':''}</div>}
              {c.file_url && <ProtectedFile path={c.file_url} name={c.file_name} />}
              {c.external_url && <a href={c.external_url} target='_blank' rel='noopener noreferrer' style={{ fontSize:'0.68rem', color:'#a78bfa' }}>🔗 {c.external_url.slice(0,50)}</a>}
              {c.class_ids?.length ? (
                <div style={S.label}>Class: {c.class_codes.join(', ')}</div>
              ) : (
                <div>
                  <div style={S.label}>Unassigned: hidden from students. Select the author's current class.</div>
                  <select value={selected[c.id] || ''} onChange={e => setSelected(s => ({ ...s, [c.id]: e.target.value }))} style={S.sel}>
                    <option value="">Select class...</option>
                    {(units.find(u => u.id === c.unit_id)?.classes || []).map(group => <option key={group.id} value={group.id}>{group.code}</option>)}
                  </select>
                  <button disabled={!selected[c.id]} onClick={() => moderate(c.id, 'assign', '', [Number(selected[c.id])])} style={S.btn('#3b82f6')}>Assign class</button>
                </div>
              )}
              <div style={{ display:'flex', gap:10, marginTop:12 }}>
                {c.status === 'PENDING' && <>
                  <button disabled={!c.class_ids?.length} onClick={() => moderate(c.id, 'approve')} style={S.btnFill('#00d4aa')}>✓ Approve</button>
                  <button onClick={() => { const n = prompt('Reason for rejection (optional):') || ''; moderate(c.id, 'reject', n); }} style={S.btn('#ef4444')}>✗ Reject</button>
                </>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
