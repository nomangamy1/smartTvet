import { useState, useEffect, useRef } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import ProtectedFile from '../components/ProtectedFile';

const S = {
  card:    { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title:   { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"system-ui, sans-serif" },
  label:   { fontSize:'0.62rem', color:'#a8c3d9', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp:     { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:     { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btn:     (c='#3b82f6') => ({ padding:'8px 18px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.75rem', fontWeight:600 }),
  btnFill: (c) => ({ padding:'9px 20px', borderRadius:8, border:'none', background:c, color:'#fff', cursor:'pointer', fontSize:'0.78rem', fontWeight:700 }),
  tag:     (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c, display:'inline-block' }),
  empty:   { textAlign:'center', padding:'40px 20px', color:'#a8c3d9', fontSize:'0.82rem' },
  ok:      { padding:'10px 14px', background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.78rem', marginBottom:12 },
  err:     { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:12 },
};

const TYPE_COLOR = { PDF:'#ef4444', WORD:'#3b82f6', IMAGE:'#00d4aa', LINK:'#a78bfa' };
const TYPE_ICON  = { PDF:'📄', WORD:'📝', IMAGE:'🖼', LINK:'🔗' };
const STAFF      = ['PRINCIPAL','DEPUTY_PRINCIPAL','HOD','TRAINER','REGISTRAR'];

export default function ResourcesPage() {
  const { user } = useAuth();
  const isStaff  = STAFF.includes(user?.role);

  const navStudent = [
    { icon:'⬡', label:'Dashboard',  path:'/dashboard/student' },
    { icon:'📚', label:'Resources',  path:'/dashboard/student/resources' },
    { icon:'🎓', label:'Assessment', path:'/dashboard/student/assessment' },
    { icon:'💼', label:'Jobs',       path:'/dashboard/student/jobs' },
  ];
  const navStaff = [
    { icon:'⬡', label:'Dashboard',  path:`/dashboard/${user?.role==='HOD'?'hod':'trainer'}` },
    { icon:'📚', label:'Resources',  path:'/dashboard/trainer/resources' },
    { icon:'🏅', label:'Competency', path:'/dashboard/trainer/competencies' },
    { icon:'🎓', label:'Assessment', path:'/dashboard/trainer/assessment' },
  ];

  return (
    <DashboardLayout
      navItems={isStaff ? navStaff : navStudent}
      title="Learning Resources"
      subtitle={isStaff ? 'Upload and manage learning materials per unit' : 'Study materials for your units'}
    >
      {isStaff ? <StaffResourcesView /> : <StudentResourcesView />}
    </DashboardLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// STUDENT VIEW
// ─────────────────────────────────────────────────────────────
function StudentResourcesView() {
  const [units, setUnits]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [activeUnit, setActiveUnit] = useState(null);
  const [search, setSearch]       = useState('');
  const [error, setError]         = useState('');

  useEffect(() => {
    api.get('/resources/my-units/').then(r => {
      setUnits(r.data.units || []);
      const first = r.data.units?.find(u => u.resource_count > 0);
      if (first) setActiveUnit(first.unit_id);
    }).catch(() => setError('Could not load your resources. Please try again.')).finally(() => setLoading(false));
  }, []);

  const filteredUnits = search
    ? units.filter(u => u.unit_name.toLowerCase().includes(search.toLowerCase()) || u.unit_code.toLowerCase().includes(search.toLowerCase()))
    : units;

  const active = units.find(u => u.unit_id === activeUnit);

  if (loading) return <div style={S.empty}>Loading your resources...</div>;
  if (error) return <div role="alert" style={S.err}>{error}</div>;

  return (
    <div style={{ display:'grid', gridTemplateColumns:'260px 1fr', gap:16, alignItems:'start' }}>
      {/* Unit list sidebar */}
      <div style={S.card}>
        <div style={{ ...S.title, marginBottom:12 }}>Your Units</div>
        <input value={search} onChange={e=>setSearch(e.target.value)} style={{ ...S.inp, marginBottom:12 }} placeholder='Search units...' />
        <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
          {filteredUnits.map(u => (
            <div key={u.unit_id} onClick={() => setActiveUnit(u.unit_id)}
              style={{ padding:'10px 12px', borderRadius:8, cursor:'pointer', background: activeUnit===u.unit_id?'rgba(59,130,246,0.12)':'transparent', border: activeUnit===u.unit_id?'1px solid rgba(59,130,246,0.3)':'1px solid transparent' }}>
              <div style={{ fontSize:'0.72rem', fontWeight:600, color: activeUnit===u.unit_id?'#fff':'#94a3b8' }}>{u.unit_code}</div>
              <div style={{ fontSize:'0.65rem', color:'#a8c3d9', marginTop:2, lineHeight:1.3 }}>{u.unit_name}</div>
              <div style={{ fontSize:'0.6rem', color: u.resource_count>0?'#00d4aa':'#a8c3d9', marginTop:4 }}>
                {u.resource_count} resource{u.resource_count!==1?'s':''}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Resources for selected unit */}
      <div>
        {!active ? (
          <div style={S.empty}>Select a unit to view its resources.</div>
        ) : active.resource_count === 0 ? (
          <div style={{ ...S.card, textAlign:'center', padding:40 }}>
            <div style={{ fontSize:'2rem', marginBottom:12 }}>📭</div>
            <div style={{ fontSize:'0.82rem', color:'#a8c3d9' }}>No resources uploaded for {active.unit_code} yet.</div>
            <div style={{ fontSize:'0.72rem', color:'#a8c3d9', marginTop:6 }}>Check back after your trainer uploads materials.</div>
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div style={{ fontSize:'0.78rem', fontWeight:700, color:'#fff', marginBottom:4 }}>
              {active.unit_code} — {active.unit_name}
              <span style={{ fontSize:'0.65rem', color:'#a8c3d9', fontWeight:400, marginLeft:8 }}>{active.resource_count} resources</span>
            </div>
            {active.resources.map(r => (
              <ResourceCard key={r.id} resource={r} isStaff={false} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// STAFF VIEW
// ─────────────────────────────────────────────────────────────
function StaffResourcesView() {
  const [units, setUnits]       = useState([]);
  const [resources, setResources] = useState([]);
  const [activeUnit, setActive] = useState('');
  const [loading, setLoading]   = useState(false);
  const [showUpload, setUpload] = useState(false);
  const [msg, setMsg]           = useState('');

  useEffect(() => {
    api.get('/resources/teaching-options/')
      .then(response => {
        const nextUnits = Array.isArray(response.data) ? response.data : [];
        setUnits(nextUnits);
        if (nextUnits.length > 0) {
          const firstId = String(nextUnits[0].id);
          setActive(firstId);
          loadResources(firstId);
        }
      })
      .catch(() => setMsg('❌ Could not load teaching units.'));
  }, []);

  const loadResources = (unitId) => {
    setLoading(true);
    api.get(`/resources/unit/${unitId}/`).then(r => setResources(r.data)).catch(() => { setResources([]); setMsg('❌ Could not load resources.'); }).finally(() => setLoading(false));
  };

  const selectUnit = (id) => { setActive(id); loadResources(id); setUpload(false); };

  return (
    <div style={{ display:'grid', gridTemplateColumns:'240px 1fr', gap:16, alignItems:'start' }}>
      {/* Unit selector */}
      <div style={S.card}>
        <div style={{ ...S.title, marginBottom:12 }}>Select Unit</div>
        <div style={{ display:'flex', flexDirection:'column', gap:4, maxHeight:500, overflowY:'auto' }}>
          {units.map(u => (
            <div key={u.id} onClick={() => selectUnit(u.id)}
              style={{ padding:'10px 12px', borderRadius:8, cursor:'pointer', background: String(activeUnit)===String(u.id)?'rgba(59,130,246,0.12)':'transparent', border: String(activeUnit)===String(u.id)?'1px solid rgba(59,130,246,0.3)':'1px solid transparent' }}>
              <div style={{ fontSize:'0.72rem', fontWeight:600, color: String(activeUnit)===String(u.id)?'#fff':'#94a3b8' }}>{u.unit_code}</div>
              <div style={{ fontSize:'0.62rem', color:'#a8c3d9', marginTop:2 }}>{u.unit_name}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Resources panel */}
      <div>
        {msg && <div role={msg.startsWith('✅') ? undefined : 'alert'} style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
        {!activeUnit ? (
          <div style={S.empty}>Select a unit to manage its resources.</div>
        ) : (
          <>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
              <div style={{ fontSize:'0.82rem', fontWeight:700, color:'#fff' }}>
                {units.find(u=>String(u.id)===String(activeUnit))?.unit_code} — {resources.length} resource{resources.length!==1?'s':''}
              </div>
              <button onClick={() => setUpload(!showUpload)} style={S.btnFill('#3b82f6')}>
                {showUpload ? '✕ Cancel' : '+ Upload Resource'}
              </button>
            </div>

            {showUpload && (
              <UploadForm
                unitId={activeUnit}
                classes={units.find(u => String(u.id) === String(activeUnit))?.classes || []}
                onSuccess={() => { setUpload(false); loadResources(activeUnit); setMsg('✅ Resource uploaded successfully.'); }}
                onError={e => setMsg(`❌ ${e}`)}
              />
            )}

            {loading ? <div style={S.empty}>Loading...</div> : resources.length === 0 ? (
              <div style={{ ...S.card, textAlign:'center', padding:40 }}>
                <div style={{ fontSize:'0.82rem', color:'#a8c3d9' }}>No resources uploaded for this unit yet.</div>
              </div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {resources.map(r => (
                  <ResourceCard key={r.id} resource={r} isStaff={true}
                    classes={units.find(u => String(u.id) === String(activeUnit))?.classes || []}
                    onAssign={classIds => api.patch(`/resources/${r.id}/`, { class_ids: classIds }).then(() => loadResources(activeUnit))}
                    onDelete={() => { api.delete(`/resources/${r.id}/`).then(() => loadResources(activeUnit)).catch(() => setMsg('❌ Could not delete resource.')); }}
                    onTogglePublish={() => { api.patch(`/resources/${r.id}/`,{is_published:!r.is_published}).then(()=>loadResources(activeUnit)).catch(() => setMsg('❌ Could not update resource.')); }} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// RESOURCE CARD
// ─────────────────────────────────────────────────────────────
function ResourceCard({ resource: r, isStaff, onDelete, onTogglePublish, classes = [], onAssign }) {
  const [showComments, setComments] = useState(false);
  const [comments, setCommentsList] = useState([]);
  const [loadingC, setLoadingC]     = useState(false);
  const [newComment, setNewComment] = useState('');
  const [replyTo, setReplyTo]       = useState(null);
  const [posting, setPosting]       = useState(false);
  const { user } = useAuth();
  const [classIds, setClassIds] = useState(r.class_ids || []);
  const [classError, setClassError] = useState('');
  const [commentError, setCommentError] = useState('');

  const loadComments = () => {
    setLoadingC(true);
    api.get(`/resources/${r.id}/comments/`).then(res => { setCommentsList(res.data); setCommentError(''); }).catch(() => setCommentError('Could not load comments.')).finally(()=>setLoadingC(false));
  };

  const toggleComments = () => {
    if (!showComments) loadComments();
    setComments(!showComments);
  };

  const postComment = async () => {
    if (!newComment.trim()) return;
    setPosting(true);
    try {
      await api.post(`/resources/${r.id}/comments/`, { text: newComment, reply_to: replyTo });
      setNewComment(''); setReplyTo(null); loadComments();
    } catch { setCommentError('Could not post your comment.'); }
    setPosting(false);
  };

  return (
    <div style={{ ...S.card, borderLeft:`3px solid ${TYPE_COLOR[r.resource_type]||'#a8c3d9'}` }}>
      <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
        <div style={{ flex:1 }}>
          <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:6 }}>
            <span style={{ fontSize:'1.1rem' }}>{TYPE_ICON[r.resource_type]}</span>
            <span style={{ fontSize:'0.85rem', fontWeight:700, color:'#fff' }}>{r.title}</span>
            <span style={S.tag(TYPE_COLOR[r.resource_type]||'#a8c3d9')}>{r.resource_type}</span>
            {!r.is_published && <span style={S.tag('#a8c3d9')}>DRAFT</span>}
          </div>
          {r.description && <div style={{ fontSize:'0.73rem', color:'#94a3b8', marginBottom:6, lineHeight:1.5 }}>{r.description}</div>}
          <div style={{ fontSize:'0.62rem', color:'#a8c3d9' }}>
            By {r.uploaded_by} · {new Date(r.created_at).toLocaleDateString('en-KE',{day:'numeric',month:'short',year:'numeric'})}
            {r.view_count > 0 && ` · ${r.view_count} view${r.view_count!==1?'s':''}`}
          </div>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'flex-start', flexShrink:0 }}>
          {/* Open link or file */}
          {r.file_url && <ProtectedFile path={r.file_url} name={r.file_name} />}
          {r.external_url && (
            <a href={r.external_url} target='_blank' rel='noopener noreferrer'
              style={{ ...S.btn('#00d4aa'), textDecoration:'none', padding:'7px 14px' }}>
              {r.resource_type === 'LINK' ? '🔗 Open' : '⬇ Download'}
            </a>
          )}
          <button onClick={toggleComments} style={S.btn('#a78bfa')}>
            💬 {r.comment_count} Q{r.comment_count!==1?'s':''}
          </button>
          {isStaff && (
            <>
              <button onClick={onTogglePublish} style={S.btn(r.is_published?'#f59e0b':'#00d4aa')}>
                {r.is_published ? 'Unpublish' : 'Publish'}
              </button>
              <button onClick={() => { if(window.confirm('Delete this resource?')) onDelete(); }} style={S.btn('#ef4444')}>
                🗑
              </button>
            </>
          )}
        </div>
      </div>

      {isStaff && (
        <div style={{ marginTop:10 }}>
          <div style={S.label}>Classes {r.class_codes?.length ? `(${r.class_codes.join(', ')})` : '(unassigned: hidden from students)'}</div>
          <ClassSelector classes={classes} selected={classIds} onChange={setClassIds} />
          <button onClick={async () => {
            try { await onAssign(classIds); setClassError(''); }
            catch (e) { setClassError(e.response?.data?.class_ids || 'Could not assign classes.'); }
          }} style={S.btn('#3b82f6')}>Save classes</button>
          {classError && <div role="alert" style={S.err}>{String(classError)}</div>}
        </div>
      )}

      {/* Comments section */}
      {showComments && (
        <div style={{ marginTop:14, borderTop:'1px solid #111e30', paddingTop:14 }}>
          <div style={{ fontSize:'0.68rem', color:'#a8c3d9', fontWeight:700, marginBottom:10 }}>QUESTIONS & COMMENTS</div>
          {commentError && <div role="alert" style={S.err}>{commentError}</div>}

          {loadingC ? <div style={{ fontSize:'0.72rem', color:'#a8c3d9' }}>Loading...</div> : commentError ? null : comments.length === 0 ? (
            <div style={{ fontSize:'0.72rem', color:'#a8c3d9', marginBottom:10 }}>No questions yet. Be the first to ask!</div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:12 }}>
              {comments.map(c => <CommentItem key={c.id} comment={c} onReply={id => { setReplyTo(id); }} isStaff={isStaff} resourceId={r.id} onRefresh={loadComments} />)}
            </div>
          )}

          {replyTo && (
            <div style={{ fontSize:'0.65rem', color:'#3b82f6', marginBottom:6 }}>
              Replying to comment #{replyTo} — <span style={{ cursor:'pointer', textDecoration:'underline' }} onClick={() => setReplyTo(null)}>cancel</span>
            </div>
          )}

          <div style={{ display:'flex', gap:8 }}>
            <input value={newComment} onChange={e=>setNewComment(e.target.value)} style={{ ...S.inp, flex:1 }}
              placeholder={isStaff ? 'Add a comment or answer...' : 'Ask a question about this resource...'}
              onKeyDown={e => { if (e.key==='Enter' && !e.shiftKey) { e.preventDefault(); postComment(); }}}
            />
            <button onClick={postComment} disabled={posting} style={S.btnFill('#3b82f6')}>
              {posting ? '...' : 'Post'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CommentItem({ comment: c, onReply, isStaff, resourceId, onRefresh }) {
  const roleColor = c.role === 'TRAINER' || c.role === 'HOD' ? '#f59e0b' : '#a8c3d9';
  return (
    <div style={{ padding:'10px 12px', borderRadius:8, background: c.is_answer?'rgba(0,212,170,0.06)':'rgba(255,255,255,0.02)', border:`1px solid ${c.is_answer?'rgba(0,212,170,0.2)':'#111e30'}` }}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          <span style={{ fontSize:'0.72rem', fontWeight:600, color:'#fff' }}>{c.author}</span>
          <span style={{ ...S.tag(roleColor), fontSize:'0.55rem' }}>{c.role}</span>
          {c.is_answer && <span style={S.tag('#00d4aa')}>✓ Answer</span>}
        </div>
        <div style={{ display:'flex', gap:6 }}>
          <span style={{ fontSize:'0.62rem', color:'#a8c3d9' }}>{new Date(c.created_at).toLocaleDateString('en-KE',{day:'numeric',month:'short'})}</span>
          <button onClick={() => onReply(c.id)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.65rem', color:'#3b82f6' }}>Reply</button>
          {isStaff && <button onClick={() => api.post(`/resources/comments/${c.id}/mark-answer/`).then(onRefresh)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.65rem', color:'#00d4aa' }}>{c.is_answer?'Unmark':'Mark answer'}</button>}
        </div>
      </div>
      <div style={{ fontSize:'0.78rem', color:'#94a3b8', lineHeight:1.5 }}>{c.text}</div>
      {c.replies?.length > 0 && (
        <div style={{ marginTop:8, paddingLeft:12, borderLeft:'2px solid #1e2d40', display:'flex', flexDirection:'column', gap:6 }}>
          {c.replies.map(reply => <CommentItem key={reply.id} comment={reply} onReply={onReply} isStaff={isStaff} resourceId={resourceId} onRefresh={onRefresh} />)}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// UPLOAD FORM
// ─────────────────────────────────────────────────────────────
function ClassSelector({ classes, selected, onChange }) {
  return <div>
    {classes.length === 0 && <div style={S.err}>No classes have this unit scheduled.</div>}
    {classes.map(group => <label key={group.id} style={{ display:'block', color:'#94a3b8', fontSize:'0.75rem' }}>
      <input type="checkbox" checked={selected.includes(group.id)} onChange={e => onChange(
        e.target.checked ? [...selected, group.id] : selected.filter(id => id !== group.id)
      )} /> {group.code}
    </label>)}
  </div>;
}

function UploadForm({ unitId, classes, onSuccess, onError }) {
  const fileRef = useRef();
  const [form, setForm] = useState({ title:'', description:'', resource_type:'PDF', external_url:'' });
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [classIds, setClassIds] = useState([]);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const needsFile = ['PDF','WORD','IMAGE'].includes(form.resource_type);

  const submit = async () => {
    if (!form.title) return onError('Title is required.');
    if (!classIds.length) return onError('Select at least one class.');
    if (needsFile && !file) return onError(`Please select a file for ${form.resource_type}.`);
    if (form.resource_type==='LINK' && !form.external_url) return onError('URL is required for links.');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('unit_id', unitId);
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('resource_type', form.resource_type);
      fd.append('external_url', form.external_url);
      classIds.forEach(id => fd.append('class_ids', id));
      if (file) fd.append('file', file);
      await api.post('/resources/', fd, { headers:{'Content-Type':'multipart/form-data'} });
      onSuccess();
    } catch(e) { onError(e.response?.data?.error || 'Upload failed.'); }
    setLoading(false);
  };

  return (
    <div style={{ ...S.card, marginBottom:14, border:'1px solid rgba(59,130,246,0.25)' }}>
      <div style={{ ...S.title, marginBottom:14 }}>Upload New Resource</div>
      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
        <div>
          <label style={S.label}>Classes *</label>
          <ClassSelector classes={classes} selected={classIds} onChange={setClassIds} />
        </div>
        <div>
          <label style={S.label}>Resource Type</label>
          <select value={form.resource_type} onChange={e=>set('resource_type',e.target.value)} style={S.sel}>
            <option value='PDF'>PDF Document</option>
            <option value='WORD'>Word Document</option>
            <option value='IMAGE'>Image / Diagram</option>
            <option value='LINK'>External Link (YouTube, website)</option>
          </select>
        </div>
        <div>
          <label style={S.label}>Title *</label>
          <input value={form.title} onChange={e=>set('title',e.target.value)} style={S.inp} placeholder='e.g. DC Circuits — Week 3 Notes' />
        </div>
        <div>
          <label style={S.label}>Description</label>
          <input value={form.description} onChange={e=>set('description',e.target.value)} style={S.inp} placeholder='Brief description of what this covers...' />
        </div>
        {needsFile && (
          <div>
            <label style={S.label}>File *</label>
            <div onClick={() => fileRef.current.click()} style={{ border:`2px dashed ${file?'#00d4aa':'#1e2d40'}`, borderRadius:10, padding:'14px 16px', cursor:'pointer', background: file?'rgba(0,212,170,0.04)':'rgba(255,255,255,0.02)', display:'flex', alignItems:'center', gap:12 }}>
              <span style={{ fontSize:'1.3rem' }}>{file ? '📄' : '⬆️'}</span>
              <div>
                <div style={{ fontSize:'0.78rem', color: file?'#00d4aa':'#94a3b8', fontWeight:600 }}>{file ? file.name : 'Click to select file'}</div>
                <div style={{ fontSize:'0.62rem', color:'#a8c3d9', marginTop:2 }}>
                  {file ? `${(file.size/1024).toFixed(0)} KB` : form.resource_type==='IMAGE'?'JPG, PNG, GIF':'PDF or DOCX — max 10MB'}
                </div>
              </div>
            </div>
            <input ref={fileRef} type='file' style={{ display:'none' }}
              accept={form.resource_type==='PDF'?'.pdf':form.resource_type==='WORD'?'.doc,.docx':'.jpg,.jpeg,.png,.gif,.webp'}
              onChange={e => setFile(e.target.files[0])}
            />
          </div>
        )}
        {form.resource_type === 'LINK' && (
          <div>
            <label style={S.label}>URL *</label>
            <input value={form.external_url} onChange={e=>set('external_url',e.target.value)} style={S.inp} placeholder='https://youtube.com/watch?v=...' />
          </div>
        )}
      </div>
      <button onClick={submit} disabled={loading} style={{ ...S.btnFill('#00d4aa'), marginTop:14, width:'100%' }}>
        {loading ? 'Uploading...' : '✓ Upload Resource'}
      </button>
    </div>
  );
}
