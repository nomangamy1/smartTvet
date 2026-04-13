/**
 * JobsPage.jsx — SmartTVET Module 8 v2
 * ======================================
 * Module-completion-based AI job recommendations.
 *
 * A student who completes Module 1 sees jobs matching Module 1 skills.
 * Completing Module 2 unlocks Module 2 jobs (better, broader roles).
 * Each module shows 3+ real Kenyan jobs found via live web search.
 *
 * Incomplete modules show a progress bar — "X more units to unlock jobs"
 */
import { useState, useEffect, useContext } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

// ── Styles ────────────────────────────────────────────────────
const S = {
  card:   { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title:  { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" },
  sub:    { fontSize:'0.65rem', color:'#4a6080', marginBottom:0 },
  btn:    (c='#3b82f6') => ({ padding:'8px 18px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.75rem', fontWeight:600, fontFamily:"'DM Sans',sans-serif" }),
  tag:    (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c }),
  empty:  { textAlign:'center', padding:'40px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
  inp:    { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
};

const TYPE_COLOR   = { 'Full-Time':'#00d4aa', 'Internship':'#a78bfa', 'Contract':'#f59e0b', 'Part-Time':'#3b82f6' };
const SECTOR_COLOR = { 'Government':'#3b82f6', 'Private':'#00d4aa', 'Parastatal':'#f59e0b', 'NGO':'#a78bfa', 'Government/County':'#3b82f6' };
const STATUS_COLOR = { SAVED:'#3b82f6', APPLIED:'#00d4aa', SHORTLISTED:'#a78bfa', OFFERED:'#f59e0b', ACCEPTED:'#00d4aa', REJECTED:'#ef4444' };

export default function JobsPage() {
  const { user } = useContext(AuthContext);
  const role = user?.role;
  if (role === 'STUDENT') return <StudentJobsView />;
  return <StaffModulesView />;
}

// ─────────────────────────────────────────────────────────────
// STUDENT VIEW
// ─────────────────────────────────────────────────────────────
function StudentJobsView() {
  const { user }                    = useContext(AuthContext);
  const [data, setData]             = useState(null);
  const [tab, setTab]               = useState('jobs');
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState({});  // { module_id: bool }
  const [savedJobs, setSavedJobs]   = useState([]);
  const [selectedJob, setSelected]  = useState(null); // { job, module_id }

  const navItems = [
    { icon:'⬡', label:'Dashboard',   path:'/dashboard/student' },
    { icon:'💼', label:'Jobs',        path:'/dashboard/student/jobs' },
    { icon:'🎓', label:'Results',     path:'/dashboard/student/assessment' },
    { icon:'💰', label:'Finance',     path:'/dashboard/student/finance' },
  ];

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get('/employment/my-recommendations/'),
      api.get('/employment/my-applications/'),
    ]).then(([r, a]) => {
      setData(r.data);
      setSavedJobs(a.data);
    }).catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const refreshModule = async (moduleId) => {
    setRefreshing(r => ({...r, [moduleId]: true}));
    try {
      const r = await api.post(`/employment/recommendations/refresh/${moduleId}/`);
      // Update that module's jobs in state
      setData(d => ({
        ...d,
        recommendations: d.recommendations.map(m =>
          m.module_number === moduleId
            ? {...m, jobs: r.data.jobs, generated_at: r.data.generated_at}
            : m
        ),
      }));
    } catch {}
    setRefreshing(r => ({...r, [moduleId]: false}));
  };

  const saveJob = async (job, moduleId, status = 'SAVED') => {
    try {
      await api.post('/employment/save-job/', {
        job_title:    job.title,
        organisation: job.organisation,
        location:     job.location,
        job_type:     job.job_type,
        source_url:   job.source_url || '',
        how_to_apply: job.how_to_apply || '',
        module_id:    moduleId,
        status,
      });
      const a = await api.get('/employment/my-applications/');
      setSavedJobs(a.data);
    } catch(e) {
      alert(e.response?.data?.error || 'Could not save job.');
    }
  };

  const isSaved = (jobTitle, org) =>
    savedJobs.some(s => s.job_title === jobTitle && s.organisation === org);

  const completedCount   = data?.modules_completed || 0;
  const totalCount       = data?.modules_total     || 0;
  const completedModules = (data?.recommendations || []).filter(m => m.is_complete);
  const pendingModules   = (data?.recommendations || []).filter(m => !m.is_complete);
  const totalJobs        = completedModules.reduce((sum, m) => sum + (m.jobs?.length || 0), 0);

  const tabs = [
    { id:'jobs',     label:`💼 Job Recommendations (${totalJobs})` },
    { id:'progress', label:`📊 Module Progress (${completedCount}/${totalCount})` },
    { id:'saved',    label:`🔖 Saved Jobs (${savedJobs.length})` },
  ];

  // Job detail overlay
  if (selectedJob) {
    return (
      <DashboardLayout navItems={navItems} title="Job Details" subtitle="">
        <JobDetailView
          job={selectedJob.job}
          moduleId={selectedJob.moduleId}
          moduleName={selectedJob.moduleName}
          isSaved={isSaved(selectedJob.job.title, selectedJob.job.organisation)}
          onSave={() => saveJob(selectedJob.job, selectedJob.moduleId, 'SAVED')}
          onApplied={() => saveJob(selectedJob.job, selectedJob.moduleId, 'APPLIED')}
          onBack={() => setSelected(null)}
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      navItems={navItems}
      title="Career Opportunities"
      subtitle="Jobs unlocked as you complete each module"
    >
      {loading ? (
        <div style={S.empty}>Loading your career recommendations...</div>
      ) : (
        <>
          {/* Hero stats */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(150px,1fr))', gap:12, marginBottom:24 }}>
            {[
              ['Modules Complete', `${completedCount} of ${totalCount}`, completedCount > 0 ? '#00d4aa':'#4a6080'],
              ['Jobs Available',   totalJobs,                            '#3b82f6'],
              ['Saved / Applied',  savedJobs.length,                     '#a78bfa'],
              ['Units Remaining',  pendingModules.reduce((s,m)=>s+m.units_remaining,0), '#f59e0b'],
            ].map(([k,v,c]) => (
              <div key={k} style={{ ...S.card, textAlign:'center', borderTop:`2px solid ${c}` }}>
                <div style={{ fontSize:'1.5rem', fontWeight:800, color:c, fontFamily:"'Syne',sans-serif" }}>{v}</div>
                <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:5 }}>{k}</div>
              </div>
            ))}
          </div>

          {/* If no modules complete yet */}
          {completedCount === 0 && (
            <div style={{ ...S.card, textAlign:'center', padding:40, marginBottom:20, border:'1px solid rgba(59,130,246,0.2)' }}>
              <div style={{ fontSize:'2.5rem', marginBottom:12 }}>🎯</div>
              <div style={{ fontSize:'0.9rem', fontWeight:700, color:'#fff', marginBottom:8 }}>Complete your first module to unlock job recommendations</div>
              <div style={{ fontSize:'0.78rem', color:'#4a6080', lineHeight:1.6 }}>
                As soon as you pass all units in Module 1, AI will search the internet for real Kenyan jobs matching your skills and show them here.
              </div>
            </div>
          )}

          {/* Tabs */}
          <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                style={{ padding:'10px 18px', background:'none', border:'none', cursor:'pointer', fontSize:'0.8rem', whiteSpace:'nowrap',
                  borderBottom: tab===t.id ? '2px solid #3b82f6':'2px solid transparent',
                  color: tab===t.id ? '#fff':'#4a6080' }}>
                {t.label}
              </button>
            ))}
          </div>

          {/* ── Jobs tab ── */}
          {tab === 'jobs' && (
            <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
              {completedModules.length === 0 && (
                <div style={S.empty}>Complete a module to see job recommendations here.</div>
              )}
              {completedModules.map(module => (
                <ModuleJobSection
                  key={module.module_number}
                  module={module}
                  refreshing={refreshing[module.module_number]}
                  onRefresh={() => refreshModule(module.module_number)}
                  onView={(job) => setSelected({ job, moduleId: module.module_number, moduleName: module.module_name })}
                  onSave={(job) => saveJob(job, module.module_number, 'SAVED')}
                  onApplied={(job) => saveJob(job, module.module_number, 'APPLIED')}
                  isSaved={isSaved}
                />
              ))}

              {/* Locked modules preview */}
              {pendingModules.length > 0 && (
                <div>
                  <div style={{ fontSize:'0.65rem', color:'#4a6080', letterSpacing:'0.1em', textTransform:'uppercase', marginBottom:10 }}>
                    🔒 More jobs unlock as you complete these modules
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {pendingModules.map(m => (
                      <LockedModuleCard key={m.module_number} module={m} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Progress tab ── */}
          {tab === 'progress' && (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {(data?.recommendations || []).map(m => (
                <ModuleProgressCard key={m.module_number} module={m} />
              ))}
            </div>
          )}

          {/* ── Saved jobs tab ── */}
          {tab === 'saved' && (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {savedJobs.length === 0
                ? <div style={S.empty}>No saved jobs yet. Browse recommendations and save what interests you.</div>
                : savedJobs.map(a => <SavedJobCard key={a.id} app={a} />)
              }
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}

// ── Module job section ────────────────────────────────────────
function ModuleJobSection({ module: m, refreshing, onRefresh, onView, onSave, onApplied, isSaved }) {
  return (
    <div>
      {/* Module header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12, flexWrap:'wrap', gap:8 }}>
        <div>
          <div style={{ fontSize:'0.65rem', color:'#00d4aa', fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase' }}>
            ✓ MODULE {m.module_number} COMPLETE
          </div>
          <div style={{ fontSize:'0.9rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" }}>
            {m.module_name}
          </div>
          {m.description && (
            <div style={{ fontSize:'0.68rem', color:'#4a6080', marginTop:2 }}>{m.description}</div>
          )}
          {m.generated_at && (
            <div style={{ fontSize:'0.6rem', color:'#2d4a6e', marginTop:4 }}>
              Jobs last updated: {new Date(m.generated_at).toLocaleDateString('en-KE')}
            </div>
          )}
        </div>
        <button
          onClick={onRefresh}
          disabled={refreshing}
          style={{ ...S.btn('#4a6080'), padding:'5px 12px', fontSize:'0.65rem' }}
        >
          {refreshing ? '⟳ Searching...' : '⟳ Refresh Jobs'}
        </button>
      </div>

      {/* Job cards */}
      {refreshing ? (
        <div style={{ ...S.card, textAlign:'center', padding:30, border:'1px solid rgba(59,130,246,0.2)' }}>
          <div style={{ fontSize:'1.5rem', marginBottom:8 }}>🔍</div>
          <div style={{ color:'#3b82f6', fontSize:'0.8rem', fontWeight:600 }}>Searching the Kenyan job market...</div>
          <div style={{ color:'#4a6080', fontSize:'0.7rem', marginTop:4 }}>Finding real opportunities matching your {m.module_name} skills</div>
        </div>
      ) : m.jobs?.length === 0 ? (
        <div style={{ ...S.card, textAlign:'center', padding:20 }}>
          <div style={{ color:'#4a6080', fontSize:'0.78rem', marginBottom:10 }}>No jobs loaded yet.</div>
          <button onClick={onRefresh} style={S.btn('#3b82f6')}>🔍 Search for Jobs Now</button>
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))', gap:12 }}>
          {m.jobs.map((job, i) => (
            <JobCard
              key={i}
              job={job}
              saved={isSaved(job.title, job.organisation)}
              onView={() => onView(job)}
              onSave={() => onSave(job)}
              onApplied={() => onApplied(job)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Job card ──────────────────────────────────────────────────
function JobCard({ job, saved, onView, onSave, onApplied }) {
  const typeColor   = TYPE_COLOR[job.job_type]   || '#3b82f6';
  const sectorColor = SECTOR_COLOR[job.sector]   || '#4a6080';

  return (
    <div style={{ ...S.card, display:'flex', flexDirection:'column', gap:0 }}>
      {/* Tags */}
      <div style={{ display:'flex', gap:6, marginBottom:8, flexWrap:'wrap' }}>
        <span style={S.tag(typeColor)}>{job.job_type}</span>
        <span style={S.tag(sectorColor)}>{job.sector}</span>
      </div>

      {/* Title */}
      <div style={{ fontSize:'0.88rem', fontWeight:700, color:'#fff', marginBottom:2 }}>{job.title}</div>
      <div style={{ fontSize:'0.75rem', color:'#94a3b8', marginBottom:4 }}>{job.organisation}</div>
      <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:8 }}>📍 {job.location}</div>

      {/* Salary */}
      {job.salary && job.salary !== 'Competitive' && (
        <div style={{ fontSize:'0.75rem', color:'#00d4aa', fontWeight:600, marginBottom:8 }}>
          💰 {job.salary}
        </div>
      )}

      {/* Why match */}
      {job.why_match && (
        <div style={{ padding:'8px 10px', background:'rgba(99,102,241,0.08)', border:'1px solid rgba(99,102,241,0.2)', borderRadius:7, marginBottom:10 }}>
          <div style={{ fontSize:'0.6rem', color:'#8b5cf6', fontWeight:700, marginBottom:2 }}>WHY THIS MATCHES YOU</div>
          <div style={{ fontSize:'0.68rem', color:'#c4b5fd', lineHeight:1.5 }}>{job.why_match}</div>
        </div>
      )}

      {/* Description */}
      <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.6, marginBottom:12, flex:1 }}>
        {job.description?.slice(0, 120)}{job.description?.length > 120 ? '...' : ''}
      </div>

      {/* Actions */}
      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        <button onClick={onView} style={{ ...S.btn('#3b82f6'), flex:1 }}>View Details</button>
        {saved
          ? <span style={{ ...S.tag('#00d4aa'), display:'flex', alignItems:'center', padding:'4px 10px' }}>✓ Saved</span>
          : <button onClick={onSave} style={S.btn('#4a6080')}>🔖 Save</button>
        }
      </div>
    </div>
  );
}

// ── Job detail view ───────────────────────────────────────────
function JobDetailView({ job, moduleId, moduleName, isSaved, onSave, onApplied, onBack }) {
  const typeColor = TYPE_COLOR[job.job_type] || '#3b82f6';

  return (
    <div>
      <button onClick={onBack} style={{ ...S.btn('#4a6080'), marginBottom:16 }}>← Back to Jobs</button>

      {/* Header */}
      <div style={{ ...S.card, marginBottom:14, borderTop:`3px solid ${typeColor}` }}>
        <div style={{ display:'flex', gap:8, marginBottom:10, flexWrap:'wrap' }}>
          <span style={S.tag(typeColor)}>{job.job_type}</span>
          <span style={S.tag(SECTOR_COLOR[job.sector]||'#4a6080')}>{job.sector}</span>
          <span style={{ ...S.tag('#6366f1'), fontSize:'0.55rem' }}>Matched from Module {moduleId}: {moduleName}</span>
        </div>
        <div style={{ fontSize:'1.1rem', fontWeight:800, color:'#fff', fontFamily:"'Syne',sans-serif" }}>{job.title}</div>
        <div style={{ fontSize:'0.82rem', color:'#94a3b8', marginTop:3 }}>{job.organisation}</div>
        <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:4 }}>📍 {job.location}</div>
        {job.salary && <div style={{ fontSize:'0.85rem', color:'#00d4aa', fontWeight:600, marginTop:6 }}>💰 {job.salary}</div>}
      </div>

      {/* Why match */}
      {job.why_match && (
        <div style={{ ...S.card, marginBottom:14, background:'linear-gradient(135deg,rgba(99,102,241,0.08),rgba(139,92,246,0.05))', border:'1px solid rgba(139,92,246,0.2)' }}>
          <div style={{ fontSize:'0.65rem', color:'#8b5cf6', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>✦ WHY THIS JOB MATCHES YOUR SKILLS</div>
          <div style={{ fontSize:'0.8rem', color:'#c4b5fd', lineHeight:1.7 }}>{job.why_match}</div>
        </div>
      )}

      {/* Full details */}
      <div style={{ ...S.card, marginBottom:14 }}>
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:'0.72rem', fontWeight:700, color:'#fff', marginBottom:6 }}>About the Role</div>
          <div style={{ fontSize:'0.78rem', color:'#94a3b8', lineHeight:1.7 }}>{job.description}</div>
        </div>
      </div>

      {/* How to apply */}
      {job.how_to_apply && (
        <div style={{ ...S.card, marginBottom:14, background:'rgba(0,212,170,0.04)', border:'1px solid rgba(0,212,170,0.2)' }}>
          <div style={{ fontSize:'0.65rem', color:'#00d4aa', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>HOW TO APPLY</div>
          <div style={{ fontSize:'0.82rem', color:'#e2e8f0', lineHeight:1.6 }}>{job.how_to_apply}</div>
          {job.source_url && (
            <div style={{ marginTop:8 }}>
              <a href={job.source_url} target='_blank' rel='noopener noreferrer'
                style={{ fontSize:'0.72rem', color:'#3b82f6', textDecoration:'none' }}>
                🔗 View original listing →
              </a>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
        <button onClick={onApplied} style={{ ...S.btn('#00d4aa'), padding:'11px 24px', fontSize:'0.82rem' }}>
          ✓ Mark as Applied
        </button>
        {!isSaved && (
          <button onClick={onSave} style={{ ...S.btn('#3b82f6'), padding:'11px 24px', fontSize:'0.82rem' }}>
            🔖 Save for Later
          </button>
        )}
      </div>
    </div>
  );
}

// ── Locked module card ────────────────────────────────────────
function LockedModuleCard({ module: m }) {
  return (
    <div style={{ ...S.card, opacity:0.6, borderStyle:'dashed' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, letterSpacing:'0.1em' }}>
            🔒 MODULE {m.module_number}
          </div>
          <div style={{ fontSize:'0.82rem', color:'#94a3b8', fontWeight:600, marginTop:2 }}>{m.module_name}</div>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:4 }}>
            Pass {m.units_remaining} more unit{m.units_remaining !== 1 ? 's':''} to unlock job recommendations
          </div>
        </div>
        <div style={{ textAlign:'center' }}>
          <div style={{ fontSize:'1rem', fontWeight:800, color:'#4a6080', fontFamily:"'Syne',sans-serif" }}>
            {m.units_passed}/{m.total_units}
          </div>
          <div style={{ fontSize:'0.55rem', color:'#2d4a6e', marginTop:2 }}>UNITS</div>
        </div>
      </div>
      {/* Progress bar */}
      <div style={{ height:4, background:'#111e30', borderRadius:2, marginTop:10 }}>
        <div style={{ height:'100%', width:`${m.progress_pct}%`, background:'#2d4a6e', borderRadius:2 }} />
      </div>
    </div>
  );
}

// ── Module progress card ──────────────────────────────────────
function ModuleProgressCard({ module: m }) {
  const color = m.is_complete ? '#00d4aa' : m.progress_pct > 0 ? '#f59e0b' : '#4a6080';
  return (
    <div style={{ ...S.card, borderLeft:`3px solid ${color}` }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
        <div>
          <div style={{ fontSize:'0.65rem', color, fontWeight:700, letterSpacing:'0.1em' }}>
            {m.is_complete ? '✓ COMPLETE' : `MODULE ${m.module_number}`}
          </div>
          <div style={{ fontSize:'0.82rem', color:'#fff', fontWeight:600, marginTop:2 }}>{m.module_name}</div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:'1.2rem', fontWeight:800, color, fontFamily:"'Syne',sans-serif" }}>
            {m.units_passed}/{m.total_units}
          </div>
          <div style={{ fontSize:'0.55rem', color:'#4a6080' }}>UNITS PASSED</div>
        </div>
      </div>
      <div style={{ height:6, background:'#111e30', borderRadius:3 }}>
        <div style={{ height:'100%', width:`${m.progress_pct}%`, background:color, borderRadius:3, transition:'width 0.5s' }} />
      </div>
      {m.is_complete && m.completed_at && (
        <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:6 }}>
          Completed: {new Date(m.completed_at).toLocaleDateString('en-KE')}
        </div>
      )}
      {!m.is_complete && m.units_remaining > 0 && (
        <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:6 }}>
          {m.units_remaining} unit{m.units_remaining !== 1 ? 's':''} remaining to unlock job recommendations
        </div>
      )}
    </div>
  );
}

// ── Saved job card ────────────────────────────────────────────
function SavedJobCard({ app: a }) {
  return (
    <div style={{ ...S.card, borderLeft:`3px solid ${STATUS_COLOR[a.status]||'#3b82f6'}`, padding:'12px 20px' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:10 }}>
        <div>
          <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700 }}>{a.job_title}</div>
          <div style={{ fontSize:'0.72rem', color:'#94a3b8' }}>{a.organisation}</div>
          {a.location && <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:2 }}>📍 {a.location}</div>}
          <div style={{ fontSize:'0.6rem', color:'#4a6080', marginTop:4 }}>
            Saved: {new Date(a.applied_at).toLocaleDateString('en-KE')}
            {a.module_name && ` · From: ${a.module_name}`}
          </div>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          {a.source_url && (
            <a href={a.source_url} target='_blank' rel='noopener noreferrer' style={{ ...S.btn('#4a6080'), padding:'5px 10px', textDecoration:'none', fontSize:'0.65rem' }}>
              View →
            </a>
          )}
          <span style={S.tag(STATUS_COLOR[a.status]||'#3b82f6')}>{a.status_display}</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// STAFF VIEW — define programme modules + link CDACC units
// ─────────────────────────────────────────────────────────────
function StaffModulesView() {
  const { user }               = useContext(AuthContext);
  const role                   = user?.role;
  const [tab, setTab]          = useState('modules');
  const [modules, setModules]  = useState([]);
  const [programmes, setProgs] = useState([]);
  const [cdaccUnits, setUnits] = useState([]);
  const [loading, setLoading]  = useState(true);
  const [form, setForm]        = useState({ programme:'', module_number:'', module_name:'', description:'', skills_summary:'', units:[] });
  const [msg, setMsg]          = useState('');

  const navItems = [
    { icon:'⬡', label:'Dashboard',  path: role==='PRINCIPAL' ? '/dashboard/principal':'/dashboard/trainer' },
    { icon:'💼', label:'Jobs',       path: role==='PRINCIPAL' ? '/dashboard/principal/jobs':'/dashboard/trainer/jobs' },
  ];

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get('/employment/modules/'),
      api.get('/programmes/'),
    ]).then(([m, p]) => {
      setModules(m.data);
      setProgs(p.data);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const loadUnits = (progId) => {
    if (!progId) return;
    api.get(`/assessment/units/?programme=${progId}&active=true`).then(r => setUnits(r.data));
  };

  const set = (k, v) => setForm(f => ({...f, [k]: v}));

  const createModule = async () => {
    if (!form.programme || !form.module_number || !form.module_name) {
      setMsg('❌ Programme, module number and name are required.'); return;
    }
    try {
      await api.post('/employment/modules/', form);
      setMsg(`✅ Module ${form.module_number} created.`);
      setForm(f => ({...f, module_number:'', module_name:'', description:'', skills_summary:'', units:[]}));
      load();
    } catch(e) { setMsg('❌ ' + (e.response?.data ? JSON.stringify(e.response.data) : 'Failed.')); }
  };

  const tabs = [
    { id:'modules', label:'📋 Programme Modules' },
    { id:'create',  label:'➕ Define Module' },
    { id:'outcomes',label:'✅ Employment Outcomes' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="Job Matching Setup" subtitle="Define modules · Link CDACC units · Track outcomes">
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'10px 18px', background:'none', border:'none', cursor:'pointer', fontSize:'0.8rem', whiteSpace:'nowrap',
              borderBottom: tab===t.id?'2px solid #3b82f6':'2px solid transparent',
              color: tab===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'modules' && (
        loading ? <div style={S.empty}>Loading...</div> : (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {modules.length === 0 && (
              <div style={S.empty}>
                No modules defined yet. Use "Define Module" to set up modules for each programme.<br/>
                <span style={{ fontSize:'0.7rem', color:'#2d4a6e', marginTop:8, display:'block' }}>
                  Each module groups CDACC units. When a student completes all units in a module, AI searches for matching jobs.
                </span>
              </div>
            )}
            {modules.map(m => (
              <div key={m.id} style={{ ...S.card, padding:'12px 20px' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:10 }}>
                  <div>
                    <div style={{ fontSize:'0.65rem', color:'#3b82f6', fontWeight:700, letterSpacing:'0.1em' }}>
                      {m.programme_code} — MODULE {m.module_number}
                    </div>
                    <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700, marginTop:2 }}>{m.module_name}</div>
                    {m.description && <div style={{ fontSize:'0.7rem', color:'#94a3b8', marginTop:3 }}>{m.description}</div>}
                    {m.skills_summary && (
                      <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:4 }}>
                        Skills: {m.skills_summary}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <div style={{ fontSize:'1rem', fontWeight:800, color:'#3b82f6', fontFamily:"'Syne',sans-serif" }}>{m.unit_count}</div>
                    <div style={{ fontSize:'0.55rem', color:'#4a6080' }}>UNITS</div>
                  </div>
                </div>
                {m.unit_names?.length > 0 && (
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:10 }}>
                    {m.unit_names.map((u,i) => (
                      <span key={i} style={{ padding:'2px 8px', borderRadius:4, fontSize:'0.6rem', background:'rgba(59,130,246,0.1)', color:'#3b82f6', border:'1px solid rgba(59,130,246,0.2)' }}>{u}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'create' && (
        <div style={{ maxWidth:600 }}>
          <div style={S.card}>
            <div style={{ fontSize:'0.88rem', fontWeight:700, color:'#fff', marginBottom:4, fontFamily:"'Syne',sans-serif" }}>Define a Programme Module</div>
            <div style={{ fontSize:'0.7rem', color:'#4a6080', marginBottom:16 }}>
              Group CDACC units into a module. Students who pass all units in this module will automatically receive AI job recommendations.
            </div>
            {msg && <div style={{ padding:12, borderRadius:8, marginBottom:14, background: msg.startsWith('✅')?'rgba(0,212,170,0.08)':'rgba(239,68,68,0.08)', color: msg.startsWith('✅')?'#00d4aa':'#f87171', fontSize:'0.78rem' }}>{msg}</div>}
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              <div>
                <label style={{ fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' }}>Programme *</label>
                <select value={form.programme} onChange={e => { set('programme',e.target.value); loadUnits(e.target.value); }}
                  style={{ background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' }}>
                  <option value=''>Select programme...</option>
                  {(programmes || []).map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
                </select>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 2fr', gap:12 }}>
                <div>
                  <label style={{ fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' }}>Module Number *</label>
                  <input type='number' value={form.module_number} onChange={e => set('module_number',e.target.value)} style={S.inp} placeholder='e.g. 1' />
                </div>
                <div>
                  <label style={{ fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' }}>Module Name *</label>
                  <input value={form.module_name} onChange={e => set('module_name',e.target.value)} style={S.inp} placeholder='e.g. Basic Electrical Safety & Circuits' />
                </div>
              </div>
              <div>
                <label style={{ fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' }}>Skills Summary (used by AI for job search)</label>
                <input value={form.skills_summary} onChange={e => set('skills_summary',e.target.value)} style={S.inp} placeholder='e.g. DC circuit wiring, electrical safety, fault diagnosis, basic installation' />
                <div style={{ fontSize:'0.6rem', color:'#2d4a6e', marginTop:4 }}>The more specific, the better the job recommendations. Separate skills with commas.</div>
              </div>
              <div>
                <label style={{ fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' }}>Description</label>
                <input value={form.description} onChange={e => set('description',e.target.value)} style={S.inp} placeholder='What does completing this module qualify a student for?' />
              </div>
              {cdaccUnits.length > 0 && (
                <div>
                  <label style={{ fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' }}>CDACC Units in this Module</label>
                  <select multiple value={form.units} onChange={e => set('units', Array.from(e.target.selectedOptions, o => parseInt(o.value)))}
                    style={{ ...S.inp, height:130, fontFamily:"'DM Sans',sans-serif" }}>
                    {cdaccUnits.map(u => <option key={u.id} value={u.id}>{u.unit_code} — {u.unit_name}</option>)}
                  </select>
                  <div style={{ fontSize:'0.6rem', color:'#2d4a6e', marginTop:4 }}>Hold Ctrl/Cmd to select multiple units</div>
                </div>
              )}
            </div>
            <button onClick={createModule} style={{ ...S.btn('#00d4aa'), marginTop:16, padding:'11px 28px' }}>
              ✓ Create Module
            </button>
          </div>
        </div>
      )}

      {tab === 'outcomes' && <OutcomesView />}
    </DashboardLayout>
  );
}

function OutcomesView() {
  const [outcomes, setOutcomes] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    api.get('/employment/outcomes/').then(r => setOutcomes(r.data)).finally(() => setLoading(false));
  }, []);

  return loading ? <div style={S.empty}>Loading...</div> : (
    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
      {outcomes.length === 0 && <div style={S.empty}>No employment outcomes recorded yet.</div>}
      {outcomes.map(o => (
        <div key={o.id} style={{ ...S.card, padding:'12px 20px', borderLeft:'3px solid #00d4aa' }}>
          <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
            <div>
              <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700 }}>{o.student_name} <span style={{ color:'#4a6080', fontWeight:400, fontSize:'0.7rem' }}>({o.admission_number})</span></div>
              <div style={{ fontSize:'0.72rem', color:'#94a3b8' }}>{o.job_title} @ {o.employer_name}</div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080' }}>{o.sector_display} · Started {o.start_date}</div>
            </div>
            {o.is_current && <span style={S.tag('#00d4aa')}>Currently Employed</span>}
          </div>
        </div>
      ))}
    </div>
  );
}