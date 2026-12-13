import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

export default function RegistrarDashboard() {
    const [stats, setStats] = useState({
        total: 0,
        pending: 0,
        verified: 0,
        alumni: 0
    });
    const [loading, setLoading] = useState(true);

    const navItems = [
        { icon: '🏛️', label: 'Overview', path: '/dashboard/registrar' },
        { icon: '📍', label: 'Campus Events', path: '/dashboard/events' },
        { icon: '📋', label: 'Review Applications', path: '/dashboard/registrar/applications' },
        { icon: '💰', label: 'Fee snapshots', path: '/dashboard/registrar/finance' },
        { icon: '🎓', label: 'Alumni Tracking', path: '/dashboard/registrar/alumni' },
        { icon: '📅', label: 'Intake Schedule', path: '/dashboard/registrar/schedule' },
    ];

    useEffect(() => {
        // Fetching the real student list to calculate the dashboard numbers
        api.get('/students/applications/?status=ALL')
            .then(res => {
                const students = res.data.students || res.data || [];
                setStats({
                    total: students.length,
                    pending: students.filter(s => s.status === 'PENDING').length,
                    verified: students.filter(s => s.status === 'ACTIVE').length,
                    alumni: students.filter(s => s.status === 'ALUMNI').length,
                });
            })
            .catch(err => console.error("Dashboard Load Error:", err))
            .finally(() => setLoading(false));
    }, []);

    return (
        <DashboardLayout navItems={navItems} title="Registrar Command Center" subtitle="Academic Admissions & Records">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                
                {/* Pending Card */}
                <div 
                    onClick={() => window.location.href="/dashboard/registrar/applications"}
                    style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #1e293b', cursor: 'pointer', transition: '0.3s' }}
                    onMouseOver={(e) => e.currentTarget.style.borderColor = '#3b82f6'}
                    onMouseOut={(e) => e.currentTarget.style.borderColor = '#1e293b'}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 'bold', letterSpacing: '0.05em' }}>PENDING REVIEW</h3>
                        <span style={{ background: '#3b82f620', color: '#3b82f6', padding: '4px 8px', borderRadius: '6px', fontSize: '0.7rem' }}>Action Required</span>
                    </div>
                    <p style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#fff', margin: '12px 0 0 0' }}>{loading ? "..." : stats?.pending || 0}</p>
                </div>

                {/* Verified Card */}
                <div style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #1e293b' }}>
                    <h3 style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 'bold', letterSpacing: '0.05em' }}>VERIFIED STUDENTS</h3>
                    <p style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#fff', margin: '12px 0 0 0' }}>{loading ? "..." : stats.verified}</p>
                </div>

                {/* Alumni Card */}
                <div style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #1e293b' }}>
                    <h3 style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 'bold', letterSpacing: '0.05em' }}>ALUMNI RECORDS</h3>
                    <p style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#fff', margin: '12px 0 0 0' }}>{loading ? "..." : stats.alumni}</p>
                </div>
            </div>

            {/* Recent Activity Placeholder for professionalism */}
            <div style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #111e30' }}>
                <h3 style={{ color: '#fff', marginBottom: '20px', fontSize: '1.1rem' }}>Recent Applications</h3>
                <p style={{ color: '#4a6080', textAlign: 'center', padding: '40px' }}>
                    Select "Review Applications" from the top cards or sidebar to manage student records.
                </p>
            </div>
        </DashboardLayout>
    );
}
