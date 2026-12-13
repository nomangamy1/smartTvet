import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';
import AIAdvisor from '../components/AIAdvisor';
import { useAuth } from '../context/AuthContext';


const navItems = [
  { icon: '⬡',  label: 'Overview',    path: '/dashboard/trainer' },
  { icon: '🔧', label: 'Workshop',    path: '/dashboard/trainer/workshop' },
  { icon: '✅', label: 'Attendance',  path: '/dashboard/trainer/attendance' },
  { icon: '🏆', label: 'Competencies',path: '/dashboard/trainer/competencies' },
];

const URGENCY_COLOR  = { OK:'#00d4aa', WATCH:'#3b82f6', SOON:'#f59e0b', URGENT:'#f87171', CRITICAL:'#ef4444' };
const URGENCY_BG     = { OK:'rgba(0,212,170,0.08)', WATCH:'rgba(59,130,246,0.08)', SOON:'rgba(245,158,11,0.08)', URGENT:'rgba(248,113,113,0.08)', CRITICAL:'rgba(239,68,68,0.12)' };
const STATUS_COLOR   = { AVAILABLE:'#00d4aa', IN_USE:'#3b82f6', MAINTENANCE:'#f59e0b', RESERVED:'#a78bfa', CONDEMNED:'#4a6080' };
const CONDITION_COLOR = { EXCELLENT:'#00d4aa', GOOD:'#3b82f6', FAIR:'#f59e0b', POOR:'#f87171', CONDEMNED:'#4a6080' };
const PRIORITY_COLOR  = { LOW:'#3b82f6', MEDIUM:'#f59e0b', HIGH:'#f87171', CRITICAL:'#ef4444' };
const VIEWS = { OVERVIEW:'overview', EQUIPMENT:'equipment', BOOKINGS:'bookings', MAINTENANCE:'maintenance', CONSUMABLES:'consumables' };

export default function WorkshopPage() {
  const { user } = useAuth();
  const workshopNavItems = user?.role === 'HOD'
    ? navItems.map(item => ({
      ...item,
      path: item.path === '/dashboard/trainer' ? '/dashboard/hod'
        : item.path === '/dashboard/trainer/workshop' ? '/dashboard/hod/workshop' : item.path,
    }))
    : navItems;
  const [view, setView] = useState(VIEWS.OVERVIEW);
  const [overview, setOverview] = useState(null);
  const [equipment, setEquipment] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [consumables, setConsumables] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = () => Promise.all([
    api.get('/workshop/overview/'),
    api.get('/workshop/equipment/'),
    api.get('/workshop/workshops/'),
    api.get('/workshop/bookings/'),
    api.get('/workshop/maintenance/'),
    api.get('/workshop/consumables/'),
    api.get('/workshop/consumables/low-stock/'),
  ]).then(([ov,eq,ws,bk,mt,cs,ls]) => {
    setOverview(ov.data); setEquipment(eq.data); setWorkshops(ws.data);
    setBookings(bk.data); setMaintenance(mt.data); setConsumables(cs.data);
    setLowStock(ls.data.items || []);
  });

  useEffect(() => { loadAll().finally(() => setLoading(false)); }, []);

  const alertCount = overview ? (overview.faults?.critical||0)+(overview.health?.critical||0)+(overview.consumables?.low_stock||0) : 0;

  return (
    <DashboardLayout navItems={workshopNavItems} title="Workshop Intelligence" subtitle="Equipment · Bookings · Maintenance · Consumables">
      <div style={styles.tabs}>
        {[
          { id:VIEWS.OVERVIEW,    label:'📊 Overview',    count:alertCount>0?alertCount:null, alert:true },
          { id:VIEWS.EQUIPMENT,   label:'⚙ Equipment',    count:equipment.length },
          { id:VIEWS.BOOKINGS,    label:'📅 Bookings',    count:bookings.filter(b=>b.status==='PENDING').length },
          { id:VIEWS.MAINTENANCE, label:'🔩 Maintenance', count:maintenance.filter(m=>m.status!=='RESOLVED').length },
          { id:VIEWS.CONSUMABLES, label:'📦 Consumables', count:lowStock.length>0?lowStock.length:null, alert:true },
        ].map(t => (
          <button key={t.id} onClick={()=>setView(t.id)}
            style={{...styles.tabBtn, borderBottom:view===t.id?'2px solid #3b82f6':'2px solid transparent', color:view===t.id?'#fff':'#4a6080'}}>
            {t.label}
            {t.count!=null&&t.count>0&&<span style={{...styles.badge,background:t.alert?'rgba(248,113,113,0.2)':'rgba(59,130,246,0.2)',color:t.alert?'#f87171':'#3b82f6'}}>{t.count}</span>}
          </button>
        ))}
      </div>

      {loading ? <div style={styles.centered}>Loading workshop data...</div> : (
        <>
          {view===VIEWS.OVERVIEW    && <OverviewPanel overview={overview} workshops={workshops} lowStock={lowStock} />}
          {view===VIEWS.EQUIPMENT   && <EquipmentPanel equipment={equipment} workshops={workshops} onRefresh={loadAll} />}
          {view===VIEWS.BOOKINGS    && <BookingsPanel bookings={bookings} equipment={equipment} onRefresh={loadAll} />}
          {view===VIEWS.MAINTENANCE && <MaintenancePanel maintenance={maintenance} onRefresh={loadAll} />}
          {view===VIEWS.CONSUMABLES && <ConsumablesPanel consumables={consumables} lowStock={lowStock} workshops={workshops} onRefresh={loadAll} />}
        </>
      )}
    </DashboardLayout>
  );
}

function OverviewPanel({overview,workshops,lowStock}) {
  if(!overview) return null;
  const {equipment:eq,bookings:bk,faults,health,consumables:cs}=overview;
  return (
    <div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:14,marginBottom:24}}>
        {[
          {label:'Total Equipment',val:eq.total,color:'#3b82f6',icon:'⚙'},
          {label:'Available Now',val:eq.available,color:'#00d4aa',icon:'✓'},
          {label:'Under Maintenance',val:eq.under_maintenance,color:'#f59e0b',icon:'🔩'},
          {label:'Pending Bookings',val:bk.pending,color:'#a78bfa',icon:'📅'},
        ].map(k=>(
          <div key={k.label} style={{...styles.card,textAlign:'center',padding:'20px 16px'}}>
            <div style={{fontSize:'1.5rem',marginBottom:4}}>{k.icon}</div>
            <div style={{fontSize:'2rem',fontWeight:800,color:k.color,fontFamily:"system-ui, sans-serif"}}>{k.val}</div>
            <div style={{fontSize:'0.62rem',color:'#4a6080',letterSpacing:'0.1em',textTransform:'uppercase',marginTop:4}}>{k.label}</div>
          </div>
        ))}
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:24}}>
        <div style={styles.card}>
          <div style={styles.cardTitle}>🧠 AI Equipment Health</div>
          {[
            {label:'Critical — Take out of service',val:health.critical,color:'#ef4444'},
            {label:'Urgent — Service overdue',val:health.urgent,color:'#f87171'},
            {label:'Open Fault Reports',val:faults.open,color:'#f59e0b'},
            {label:'Critical Faults',val:faults.critical,color:'#ef4444'},
          ].map(r=>(
            <div key={r.label} style={{display:'flex',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid #0a1020',alignItems:'center'}}>
              <span style={{fontSize:'0.78rem',color:'#94a3b8'}}>{r.label}</span>
              <span style={{fontSize:'1.1rem',fontWeight:700,color:r.val>0?r.color:'#2d4a6e',fontFamily:"system-ui, sans-serif"}}>{r.val}</span>
            </div>
          ))}
        </div>
        <div style={styles.card}>
          <div style={styles.cardTitle}>📦 Low Stock {lowStock.length>0&&<span style={{...styles.badge,background:'rgba(248,113,113,0.2)',color:'#f87171',marginLeft:8}}>{lowStock.length}</span>}</div>
          {lowStock.length===0
            ? <div style={{color:'#00d4aa',fontSize:'0.78rem',textAlign:'center',padding:20}}>✓ All consumables above threshold</div>
            : lowStock.map(item=>(
              <div key={item.id} style={{display:'flex',justifyContent:'space-between',padding:'8px 0',borderBottom:'1px solid #0a1020'}}>
                <div><div style={{fontSize:'0.78rem',color:'#fff'}}>{item.name}</div><div style={{fontSize:'0.65rem',color:'#4a6080'}}>{item.workshop_name}</div></div>
                <div style={{textAlign:'right'}}><div style={{fontSize:'0.82rem',fontWeight:700,color:'#f87171'}}>{item.current_stock} {item.unit_display}</div><div style={{fontSize:'0.62rem',color:'#4a6080'}}>min: {item.minimum_stock}</div></div>
              </div>
            ))
          }
        </div>
      </div>
      <div style={styles.card}>
        <div style={styles.cardTitle}>🏭 Workshops</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))',gap:12}}>
          {workshops.map(ws=>(
            <div key={ws.id} style={{padding:16,background:'rgba(255,255,255,0.02)',borderRadius:10,border:'1px solid #111e30'}}>
              <div style={{fontSize:'0.65rem',color:'#3b82f6',letterSpacing:'0.1em',marginBottom:4}}>{ws.code}</div>
              <div style={{fontSize:'0.88rem',color:'#fff',fontWeight:600,marginBottom:8}}>{ws.name}</div>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:'0.72rem',color:'#4a6080'}}>
                <span>{ws.equipment_count} items</span>
                <span style={{color:'#00d4aa'}}>{ws.available_count} available</span>
              </div>
              <div style={{marginTop:8,fontSize:'0.65rem',color:'#2d4a6e'}}>📍 {ws.location}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EquipmentPanel({equipment,workshops,onRefresh}) {
  const [wsFilter,setWsFilter] = useState('ALL');
  const [urgFilter,setUrgFilter] = useState('ALL');
  const [selected,setSelected] = useState(null);

  const filtered = equipment.filter(e=>
    (wsFilter==='ALL'||e.workshop===parseInt(wsFilter))&&
    (urgFilter==='ALL'||e.health_score?.maintenance_urgency===urgFilter)
  );

  if(selected) return <EquipmentDetail id={selected} onBack={()=>setSelected(null)} onRefresh={onRefresh} />;

  return (
    <div>
      <div style={{display:'flex',gap:10,marginBottom:18,flexWrap:'wrap'}}>
        <select style={styles.sel} value={wsFilter} onChange={e=>setWsFilter(e.target.value)}>
          <option value="ALL">All Workshops</option>
          {workshops.map(ws=><option key={ws.id} value={ws.id}>{ws.name}</option>)}
        </select>
        <select style={styles.sel} value={urgFilter} onChange={e=>setUrgFilter(e.target.value)}>
          <option value="ALL">All Health Levels</option>
          {['CRITICAL','URGENT','SOON','WATCH','OK'].map(u=><option key={u} value={u}>{u}</option>)}
        </select>
        <div style={{marginLeft:'auto',fontSize:'0.72rem',color:'#4a6080',alignSelf:'center'}}>{filtered.length} items</div>
      </div>
      <div style={{overflowX:'auto'}}>
        <table style={{width:'100%',borderCollapse:'collapse'}}>
          <thead><tr>{['Asset Tag','Name','Workshop','Condition','Status','AI Health Score','Next Service',''].map(h=><th key={h} style={styles.th}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.map(e=>{
              const hs=e.health_score;
              return(
                <tr key={e.id} style={{borderBottom:'1px solid #0a1020'}}>
                  <td style={{...styles.td,color:'#3b82f6',fontSize:'0.75rem',fontFamily:'monospace'}}>{e.asset_tag}</td>
                  <td style={styles.td}><div style={{fontSize:'0.82rem',color:'#fff',fontWeight:500}}>{e.name}</div><div style={{fontSize:'0.65rem',color:'#2d4a6e'}}>{e.category}</div></td>
                  <td style={{...styles.td,color:'#4a6080',fontSize:'0.72rem'}}>{e.workshop_code}</td>
                  <td style={styles.td}><span style={{padding:'2px 8px',borderRadius:4,fontSize:'0.62rem',fontWeight:600,background:`${CONDITION_COLOR[e.condition]}15`,color:CONDITION_COLOR[e.condition]}}>{e.condition}</span></td>
                  <td style={styles.td}><span style={{padding:'2px 8px',borderRadius:4,fontSize:'0.62rem',fontWeight:600,background:`${STATUS_COLOR[e.status]}15`,color:STATUS_COLOR[e.status]}}>{e.status}</span></td>
                  <td style={styles.td}>
                    {hs?(
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <div style={{width:36,height:36,borderRadius:'50%',border:`3px solid ${URGENCY_COLOR[hs.maintenance_urgency]}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'0.65rem',fontWeight:800,color:URGENCY_COLOR[hs.maintenance_urgency]}}>{hs.score}</div>
                        <div><div style={{fontSize:'0.65rem',color:URGENCY_COLOR[hs.maintenance_urgency],fontWeight:700}}>{hs.maintenance_urgency}</div>{hs.predicted_failure_days!=null&&<div style={{fontSize:'0.6rem',color:'#2d4a6e'}}>{hs.predicted_failure_days}d</div>}</div>
                      </div>
                    ):<span style={{color:'#2d4a6e',fontSize:'0.72rem'}}>—</span>}
                  </td>
                  <td style={styles.td}><span style={{fontSize:'0.72rem',color:e.next_service_date&&new Date(e.next_service_date)<new Date()?'#f87171':'#4a6080'}}>{e.next_service_date?new Date(e.next_service_date).toLocaleDateString('en-KE'):'—'}</span></td>
                  <td style={styles.td}><button onClick={()=>setSelected(e.id)} style={styles.viewBtn}>Detail →</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EquipmentDetail({id,onBack,onRefresh}) {
  const [data,setData]=useState(null);
  const [faults,setFaults]=useState([]);
  const [showFault,setShowFault]=useState(false);
  const [faultForm,setFaultForm]=useState({fault_type:'MECHANICAL',priority:'MEDIUM',description:''});

  useEffect(()=>{
    api.get(`/workshop/equipment/${id}/`).then(r=>setData(r.data));
    api.get(`/workshop/maintenance/?equipment=${id}`).then(r=>setFaults(r.data));
  },[id]);

  const submitFault=async()=>{
    await api.post('/workshop/maintenance/',{...faultForm,equipment:id});
    api.get(`/workshop/maintenance/?equipment=${id}`).then(r=>setFaults(r.data));
    api.get(`/workshop/equipment/${id}/`).then(r=>setData(r.data));
    setShowFault(false); onRefresh();
  };

  if(!data) return <div style={styles.centered}>Loading...</div>;
  const hs=data.health_score;

  return (
    <div>
      <button onClick={onBack} style={{...styles.viewBtn,marginBottom:20}}>← Back to Equipment</button>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1.3fr',gap:20}}>
        <div style={styles.card}>
          <div style={styles.cardTitle}>{data.name}</div>
          <div style={{fontSize:'0.72rem',color:'#3b82f6',fontFamily:'monospace',marginBottom:16}}>{data.asset_tag}</div>
          {[['Workshop',`${data.workshop_code} — ${data.workshop_name}`],['Category',data.category],['Brand',data.brand||'—'],['Condition',data.condition_display],['Status',data.status_display],['Hours Used',`${data.total_hours_used} hrs`],['Last Service',data.last_service_date?new Date(data.last_service_date).toLocaleDateString('en-KE'):'—'],['Next Service',data.next_service_date?new Date(data.next_service_date).toLocaleDateString('en-KE'):'—']].map(([k,v])=>(
            <div key={k} style={{display:'flex',justifyContent:'space-between',padding:'7px 0',borderBottom:'1px solid #0a1020',fontSize:'0.78rem'}}>
              <span style={{color:'#4a6080'}}>{k}</span><span style={{color:'#cbd5e1'}}>{v}</span>
            </div>
          ))}
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          {hs&&(
            <div style={{...styles.card,borderTop:`3px solid ${URGENCY_COLOR[hs.maintenance_urgency]}`}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:12}}>
                <div style={styles.cardTitle}>🧠 AI Health Score</div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontSize:'2.4rem',fontWeight:800,color:URGENCY_COLOR[hs.maintenance_urgency],fontFamily:"system-ui, sans-serif"}}>{hs.score}<span style={{fontSize:'1rem'}}>/100</span></div>
                  <div style={{fontSize:'0.72rem',color:URGENCY_COLOR[hs.maintenance_urgency],fontWeight:700}}>{hs.maintenance_urgency}</div>
                </div>
              </div>
              {hs.predicted_failure_days!=null&&<div style={{padding:'10px 14px',background:URGENCY_BG[hs.maintenance_urgency],borderRadius:8,marginBottom:12,fontSize:'0.78rem',color:'#94a3b8'}}>⏱ Estimated <strong style={{color:URGENCY_COLOR[hs.maintenance_urgency]}}>{hs.predicted_failure_days} days</strong> until next service</div>}
              {hs.factors.map((f,i)=><div key={i} style={{fontSize:'0.72rem',color:'#94a3b8',padding:'4px 0',borderBottom:'1px solid #0a1020',display:'flex',gap:8}}><span style={{color:URGENCY_COLOR[hs.maintenance_urgency]}}>▸</span>{f}</div>)}
            </div>
          )}
          <div style={styles.card}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
              <div style={styles.cardTitle}>Fault History ({faults.length})</div>
              <button onClick={()=>setShowFault(!showFault)} style={{padding:'6px 14px',background:'rgba(248,113,113,0.1)',border:'1px solid rgba(248,113,113,0.3)',borderRadius:6,color:'#f87171',cursor:'pointer',fontSize:'0.72rem',fontWeight:600}}>+ Report Fault</button>
            </div>
            {showFault&&(
              <div style={{padding:14,background:'rgba(248,113,113,0.04)',borderRadius:8,border:'1px solid rgba(248,113,113,0.15)',marginBottom:14}}>
                <div style={styles.fg}><label style={styles.lbl}>Fault Type</label>
                  <select style={styles.sel} value={faultForm.fault_type} onChange={e=>setFaultForm(f=>({...f,fault_type:e.target.value}))}>
                    {[['ELECTRICAL','Electrical'],['MECHANICAL','Mechanical'],['CALIBRATION','Calibration'],['WEAR','Wear & Tear'],['DAMAGE','Damage'],['SOFTWARE','Software'],['CLEANING','Cleaning'],['OTHER','Other']].map(([v,l])=><option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div style={styles.fg}><label style={styles.lbl}>Priority</label>
                  <select style={styles.sel} value={faultForm.priority} onChange={e=>setFaultForm(f=>({...f,priority:e.target.value}))}>
                    {[['LOW','Low'],['MEDIUM','Medium'],['HIGH','High'],['CRITICAL','Critical']].map(([v,l])=><option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div style={styles.fg}><label style={styles.lbl}>Description</label>
                  <textarea style={{...styles.inp,minHeight:70,resize:'vertical'}} value={faultForm.description} onChange={e=>setFaultForm(f=>({...f,description:e.target.value}))} placeholder="Describe the fault..." />
                </div>
                <button onClick={submitFault} style={{width:'100%',padding:'10px',background:'rgba(248,113,113,0.2)',border:'1px solid rgba(248,113,113,0.4)',borderRadius:8,color:'#f87171',cursor:'pointer',fontWeight:700,fontSize:'0.82rem'}}>Submit Fault Report</button>
              </div>
            )}
            {faults.length===0?<div style={{color:'#4a6080',fontSize:'0.78rem',textAlign:'center',padding:16}}>No faults recorded.</div>:
              faults.slice(0,6).map(f=>(
                <div key={f.id} style={{padding:'10px 0',borderBottom:'1px solid #0a1020'}}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
                    <span style={{fontSize:'0.78rem',color:'#fff',fontWeight:500}}>{f.fault_type_display}</span>
                    <span style={{padding:'1px 6px',borderRadius:4,fontSize:'0.6rem',fontWeight:700,background:`${PRIORITY_COLOR[f.priority]}15`,color:PRIORITY_COLOR[f.priority]}}>{f.priority}</span>
                  </div>
                  <div style={{fontSize:'0.72rem',color:'#4a6080'}}>{f.description}</div>
                  <div style={{display:'flex',gap:12,marginTop:3,fontSize:'0.62rem',color:'#2d4a6e'}}>
                    <span>{new Date(f.reported_at).toLocaleDateString('en-KE')}</span>
                    <span style={{color:f.status==='RESOLVED'?'#00d4aa':'#f59e0b'}}>{f.status}</span>
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </div>
    </div>
  );
}

function BookingsPanel({bookings,equipment,onRefresh}) {
  const [filter,setFilter]=useState('ALL');
  const [showNew,setShowNew]=useState(false);
  const [form,setForm]=useState({equipment:'',purpose:'CLASS',start_datetime:'',end_datetime:'',notes:''});
  const [saving,setSaving]=useState(false);
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  const filtered=filter==='ALL'?bookings:bookings.filter(b=>b.status===filter);
  const approve=async(id)=>{await api.post(`/workshop/bookings/${id}/approve/`);onRefresh();};
  const checkout=async(id)=>{await api.post('/workshop/bookings/checkout/',{booking_id:id});onRefresh();};
  const checkin=async(id)=>{
    const c=prompt('Condition on return? EXCELLENT/GOOD/FAIR/POOR')||'GOOD';
    await api.post('/workshop/bookings/checkin/',{booking_id:id,condition_on_return:c.toUpperCase()});
    onRefresh();
  };
  const createBooking=async()=>{
    setSaving(true);
    try{await api.post('/workshop/bookings/',{...form,equipment:parseInt(form.equipment)});onRefresh();setShowNew(false);}
    catch(e){alert(e.response?.data?.non_field_errors?.[0]||JSON.stringify(e.response?.data));}
    setSaving(false);
  };
  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:16,flexWrap:'wrap',gap:8}}>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          {['ALL','PENDING','APPROVED','ACTIVE','COMPLETED'].map(f=>(
            <button key={f} onClick={()=>setFilter(f)} style={{padding:'6px 14px',borderRadius:6,cursor:'pointer',fontSize:'0.72rem',fontFamily:"system-ui, sans-serif",background:filter===f?'rgba(59,130,246,0.15)':'none',color:filter===f?'#3b82f6':'#4a6080',border:`1px solid ${filter===f?'#3b82f6':'#1e2d40'}`}}>{f}</button>
          ))}
        </div>
        <button onClick={()=>setShowNew(!showNew)} style={{padding:'7px 16px',background:'rgba(59,130,246,0.15)',border:'1px solid rgba(59,130,246,0.3)',borderRadius:8,color:'#3b82f6',cursor:'pointer',fontSize:'0.78rem',fontWeight:600}}>+ New Booking</button>
      </div>
      {showNew&&(
        <div style={{...styles.card,marginBottom:20,maxWidth:500}}>
          <div style={styles.cardTitle}>New Equipment Booking</div>
          <div style={styles.fg}><label style={styles.lbl}>Equipment</label>
            <select style={styles.sel} value={form.equipment} onChange={e=>set('equipment',e.target.value)}>
              <option value="">— Select equipment —</option>
              {equipment.filter(e=>e.status==='AVAILABLE').map(e=><option key={e.id} value={e.id}>[{e.asset_tag}] {e.name}</option>)}
            </select>
          </div>
          <div style={styles.fg}><label style={styles.lbl}>Purpose</label>
            <select style={styles.sel} value={form.purpose} onChange={e=>set('purpose',e.target.value)}>
              {[['CLASS','Class Practical'],['PROJECT','Project'],['EXAM','Exam'],['RESEARCH','Research']].map(([v,l])=><option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
            <div style={styles.fg}><label style={styles.lbl}>Start</label><input style={styles.inp} type="datetime-local" value={form.start_datetime} onChange={e=>set('start_datetime',e.target.value)} /></div>
            <div style={styles.fg}><label style={styles.lbl}>End</label><input style={styles.inp} type="datetime-local" value={form.end_datetime} onChange={e=>set('end_datetime',e.target.value)} /></div>
          </div>
          <div style={styles.fg}><label style={styles.lbl}>Notes</label><input style={styles.inp} value={form.notes} onChange={e=>set('notes',e.target.value)} placeholder="Optional" /></div>
          <button onClick={createBooking} disabled={saving} style={{width:'100%',padding:'11px',background:'linear-gradient(135deg,#3b82f6,#2563eb)',border:'none',borderRadius:8,color:'#fff',fontWeight:700,cursor:'pointer',fontFamily:"system-ui, sans-serif"}}>
            {saving?'Booking...':'Confirm Booking'}
          </button>
        </div>
      )}
      <div style={{display:'flex',flexDirection:'column',gap:10}}>
        {filtered.length===0?<div style={styles.emptyState}>No {filter!=='ALL'?filter.toLowerCase():''} bookings.</div>:
          filtered.map(b=>(
            <div key={b.id} style={{...styles.card,padding:'14px 18px',display:'flex',alignItems:'center',gap:16}}>
              <div style={{flex:1}}>
                <div style={{fontSize:'0.88rem',color:'#fff',fontWeight:600,marginBottom:4}}>{b.equipment_name} <span style={{color:'#3b82f6',fontSize:'0.72rem',fontFamily:'monospace'}}>[{b.asset_tag}]</span></div>
                <div style={{fontSize:'0.72rem',color:'#4a6080'}}>{b.booked_by_name} · {b.purpose_display} · {new Date(b.start_datetime).toLocaleString('en-KE',{dateStyle:'short',timeStyle:'short'})} ({b.duration_hours}h)</div>
              </div>
              <span style={{padding:'3px 10px',borderRadius:4,fontSize:'0.65rem',fontWeight:700,background:'rgba(59,130,246,0.1)',color:'#3b82f6'}}>{b.status_display}</span>
              <div style={{display:'flex',gap:6}}>
                {b.status==='PENDING'&&<button onClick={()=>approve(b.id)} style={{padding:'5px 12px',background:'rgba(0,212,170,0.15)',border:'1px solid rgba(0,212,170,0.3)',borderRadius:6,color:'#00d4aa',cursor:'pointer',fontSize:'0.72rem',fontWeight:600}}>Approve</button>}
                {b.status==='APPROVED'&&<button onClick={()=>checkout(b.id)} style={{padding:'5px 12px',background:'rgba(245,158,11,0.15)',border:'1px solid rgba(245,158,11,0.3)',borderRadius:6,color:'#f59e0b',cursor:'pointer',fontSize:'0.72rem',fontWeight:600}}>Check Out</button>}
                {b.status==='ACTIVE'&&<button onClick={()=>checkin(b.id)} style={{padding:'5px 12px',background:'rgba(59,130,246,0.15)',border:'1px solid rgba(59,130,246,0.3)',borderRadius:6,color:'#3b82f6',cursor:'pointer',fontSize:'0.72rem',fontWeight:600}}>Check In</button>}
              </div>
            </div>
          ))
        }
      </div>
    </div>
  );
}

function MaintenancePanel({maintenance,onRefresh}) {
  const [filter,setFilter]=useState('ALL');
  const open=maintenance.filter(m=>m.status!=='RESOLVED'&&m.status!=='DEFERRED');
  const filtered=filter==='ALL'?maintenance:filter==='OPEN'?open:maintenance.filter(m=>m.priority===filter);
  const resolve=async(id)=>{
    const notes=prompt('Resolution notes:')||'Resolved';
    await api.post(`/workshop/maintenance/${id}/resolve/`,{resolution_notes:notes});
    onRefresh();
  };
  return (
    <div>
      <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
        {['ALL','OPEN','CRITICAL','HIGH','MEDIUM'].map(f=>(
          <button key={f} onClick={()=>setFilter(f)} style={{padding:'6px 14px',borderRadius:6,cursor:'pointer',fontSize:'0.72rem',fontFamily:"system-ui, sans-serif",background:filter===f?(PRIORITY_COLOR[f]?`${PRIORITY_COLOR[f]}20`:'rgba(59,130,246,0.15)'):'none',color:filter===f?(PRIORITY_COLOR[f]||'#3b82f6'):'#4a6080',border:`1px solid ${filter===f?(PRIORITY_COLOR[f]||'#3b82f6'):'#1e2d40'}`}}>
            {f}{f==='OPEN'&&` (${open.length})`}
          </button>
        ))}
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:10}}>
        {filtered.length===0?<div style={styles.emptyState}>No maintenance requests for this filter.</div>:
          filtered.map(m=>(
            <div key={m.id} style={{...styles.card,borderLeft:`4px solid ${PRIORITY_COLOR[m.priority]}`,padding:'14px 18px'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
                <div style={{flex:1}}>
                  <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:6}}>
                    <span style={{padding:'2px 8px',borderRadius:4,fontSize:'0.62rem',fontWeight:700,background:`${PRIORITY_COLOR[m.priority]}15`,color:PRIORITY_COLOR[m.priority]}}>{m.priority}</span>
                    <span style={{fontSize:'0.78rem',color:'#fff',fontWeight:600}}>{m.fault_type_display}</span>
                    <span style={{fontSize:'0.68rem',color:'#3b82f6',fontFamily:'monospace'}}>{m.asset_tag}</span>
                  </div>
                  <div style={{fontSize:'0.88rem',color:'#cbd5e1',marginBottom:6}}>{m.equipment_name}</div>
                  <div style={{fontSize:'0.75rem',color:'#94a3b8',lineHeight:1.5}}>{m.description}</div>
                  <div style={{fontSize:'0.65rem',color:'#2d4a6e',marginTop:6}}>Reported by {m.reported_by_name} · {new Date(m.reported_at).toLocaleDateString('en-KE')}</div>
                </div>
                <div style={{display:'flex',flexDirection:'column',gap:6,alignItems:'flex-end'}}>
                  <span style={{padding:'2px 8px',borderRadius:4,fontSize:'0.62rem',background:m.status==='RESOLVED'?'rgba(0,212,170,0.1)':'rgba(245,158,11,0.1)',color:m.status==='RESOLVED'?'#00d4aa':'#f59e0b'}}>{m.status_display}</span>
                  {m.status!=='RESOLVED'&&<button onClick={()=>resolve(m.id)} style={{padding:'5px 12px',background:'rgba(0,212,170,0.15)',border:'1px solid rgba(0,212,170,0.3)',borderRadius:6,color:'#00d4aa',cursor:'pointer',fontSize:'0.72rem',fontWeight:600}}>✓ Resolve</button>}
                </div>
              </div>
            </div>
          ))
        }
      </div>
    </div>
  );
}

function ConsumablesPanel({consumables,lowStock,workshops,onRefresh}) {
  const [wsFilter,setWsFilter]=useState('ALL');
  const [showLow,setShowLow]=useState(false);
  const [adjustId,setAdjustId]=useState(null);
  const [adjForm,setAdjForm]=useState({action:'USED',quantity:'',notes:''});
  const display=(showLow?lowStock:consumables).filter(c=>wsFilter==='ALL'||c.workshop===parseInt(wsFilter));
  const adjust=async()=>{
    await api.post('/workshop/consumables/adjust/',{consumable_id:adjustId,...adjForm,quantity:parseFloat(adjForm.quantity)});
    setAdjustId(null);onRefresh();
  };
  return (
    <div>
      <div style={{display:'flex',gap:10,marginBottom:16,flexWrap:'wrap'}}>
        <select style={styles.sel} value={wsFilter} onChange={e=>setWsFilter(e.target.value)}>
          <option value="ALL">All Workshops</option>
          {workshops.map(ws=><option key={ws.id} value={ws.id}>{ws.name}</option>)}
        </select>
        <button onClick={()=>setShowLow(!showLow)} style={{padding:'6px 14px',borderRadius:6,cursor:'pointer',fontSize:'0.72rem',fontFamily:"system-ui, sans-serif",background:showLow?'rgba(248,113,113,0.15)':'none',color:showLow?'#f87171':'#4a6080',border:`1px solid ${showLow?'#f87171':'#1e2d40'}`}}>🔴 Low Stock ({lowStock.length})</button>
        <div style={{marginLeft:'auto',fontSize:'0.72rem',color:'#4a6080',alignSelf:'center'}}>{display.length} items</div>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))',gap:12}}>
        {display.map(c=>{
          const low=c.is_low_stock;
          const pct=c.stock_percentage;
          return (
            <div key={c.id} style={{...styles.card,padding:18,borderTop:`3px solid ${low?'#f87171':'#111e30'}`}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:10}}>
                <div><div style={{fontSize:'0.85rem',color:'#fff',fontWeight:600,marginBottom:2}}>{c.name}</div><div style={{fontSize:'0.65rem',color:'#4a6080'}}>{c.workshop_name} · {c.category}</div></div>
                {low&&<span style={{padding:'2px 7px',borderRadius:4,fontSize:'0.6rem',background:'rgba(248,113,113,0.15)',color:'#f87171',fontWeight:700,flexShrink:0}}>LOW</span>}
              </div>
              <div style={{marginBottom:10}}>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:5}}>
                  <span style={{fontSize:'1.3rem',fontWeight:800,color:low?'#f87171':'#00d4aa',fontFamily:"system-ui, sans-serif"}}>{c.current_stock}</span>
                  <span style={{fontSize:'0.72rem',color:'#4a6080',alignSelf:'flex-end'}}>{c.unit_display} · min {c.minimum_stock}</span>
                </div>
                <div style={{height:5,background:'#111e30',borderRadius:3}}>
                  <div style={{height:'100%',width:`${Math.min(100,pct)}%`,background:low?'#f87171':'#00d4aa',borderRadius:3,transition:'width 0.4s'}} />
                </div>
              </div>
              {adjustId===c.id?(
                <div>
                  <select style={{...styles.sel,marginBottom:8,padding:'7px 10px',fontSize:'0.78rem'}} value={adjForm.action} onChange={e=>setAdjForm(f=>({...f,action:e.target.value}))}>
                    {[['USED','Used'],['RESTOCKED','Restock'],['DAMAGED','Damaged'],['ADJUSTED','Manual']].map(([v,l])=><option key={v} value={v}>{l}</option>)}
                  </select>
                  <div style={{display:'flex',gap:8,marginBottom:8}}>
                    <input style={{...styles.inp,padding:'7px 10px',fontSize:'0.78rem'}} type="number" placeholder="Qty" value={adjForm.quantity} onChange={e=>setAdjForm(f=>({...f,quantity:e.target.value}))} />
                    <input style={{...styles.inp,padding:'7px 10px',fontSize:'0.78rem'}} placeholder="Notes" value={adjForm.notes} onChange={e=>setAdjForm(f=>({...f,notes:e.target.value}))} />
                  </div>
                  <div style={{display:'flex',gap:6}}>
                    <button onClick={adjust} style={{flex:1,padding:'7px',background:'rgba(0,212,170,0.15)',border:'1px solid rgba(0,212,170,0.3)',borderRadius:6,color:'#00d4aa',cursor:'pointer',fontWeight:600,fontSize:'0.75rem'}}>Save</button>
                    <button onClick={()=>setAdjustId(null)} style={{flex:1,padding:'7px',background:'none',border:'1px solid #1e2d40',borderRadius:6,color:'#4a6080',cursor:'pointer',fontSize:'0.75rem'}}>Cancel</button>
                  </div>
                </div>
              ):(
                <button onClick={()=>setAdjustId(c.id)} style={{width:'100%',padding:'8px',background:'rgba(59,130,246,0.1)',border:'1px solid rgba(59,130,246,0.2)',borderRadius:6,color:'#3b82f6',cursor:'pointer',fontSize:'0.75rem',fontWeight:600}}>Adjust Stock</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  tabs:    {display:'flex',borderBottom:'1px solid #111e30',marginBottom:24,flexWrap:'wrap'},
  tabBtn:  {padding:'10px 18px',background:'none',border:'none',cursor:'pointer',fontFamily:"system-ui, sans-serif",fontSize:'0.84rem',display:'flex',alignItems:'center',gap:8},
  badge:   {borderRadius:10,padding:'1px 7px',fontSize:'0.65rem',fontWeight:700},
  card:    {background:'#080e1c',border:'1px solid #111e30',borderRadius:12,padding:20},
  cardTitle:{fontSize:'0.9rem',fontWeight:600,color:'#fff',fontFamily:"system-ui, sans-serif",marginBottom:16,display:'flex',alignItems:'center',gap:8},
  th:      {fontSize:'0.62rem',letterSpacing:'0.1em',color:'#2d4a6e',textTransform:'uppercase',textAlign:'left',padding:'10px 12px 10px 0',whiteSpace:'nowrap'},
  td:      {padding:'11px 12px 11px 0',verticalAlign:'middle'},
  sel:     {background:'rgba(255,255,255,0.03)',border:'1px solid #1e2d40',borderRadius:8,padding:'9px 12px',color:'#fff',fontSize:'0.82rem',fontFamily:"system-ui, sans-serif",cursor:'pointer'},
  inp:     {background:'rgba(255,255,255,0.03)',border:'1px solid #1e2d40',borderRadius:8,padding:'10px 14px',color:'#fff',fontSize:'0.85rem',fontFamily:"system-ui, sans-serif",width:'100%',boxSizing:'border-box'},
  fg:      {display:'flex',flexDirection:'column',gap:6,marginBottom:12},
  lbl:     {fontSize:'0.62rem',letterSpacing:'0.12em',color:'#4a6080',textTransform:'uppercase',fontWeight:600},
  viewBtn: {padding:'5px 12px',background:'none',border:'1px solid #1e2d40',borderRadius:6,color:'#3b82f6',cursor:'pointer',fontSize:'0.72rem'},
  emptyState:{textAlign:'center',padding:'50px 20px',color:'#4a6080',fontSize:'0.82rem'},
  centered:{display:'flex',alignItems:'center',justifyContent:'center',height:200,color:'#4a6080'},
};