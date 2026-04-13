import { useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import QuickAddForm from '../components/QuickAddForm';

export default function HodDashboard() {
  const [tab, setTab] = useState('overview');
  
  const navItems = [
    { icon: '🏠', label: 'Overview', path: '/dashboard/hod' },
    { icon: '➕', label: 'Add Student', path: '/dashboard/hod/add' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="HOD Dashboard">
      <div style={{ display:'flex', gap:20, marginBottom:20 }}>
        <button onClick={()=>setTab('overview')} style={{color:tab==='overview'?'#fff':'#4a6080', background:'none', border:'none', cursor:'pointer'}}>Overview</button>
        <button onClick={()=>setTab('add')} style={{color:tab==='add'?'#fff':'#4a6080', background:'none', border:'none', cursor:'pointer'}}>Add Student</button>
      </div>

      {tab === 'overview' && (
        <div style={{color:'#fff'}}>Welcome to your Department Management.</div>
      )}

      {tab === 'add' && (
        <QuickAddForm onSuccess={() => console.log('Student added!')} />
      )}
    </DashboardLayout>
  );
}
