import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';
import { useAuth } from '../context/AuthContext';

export default function PrincipalDashboard() {
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [accountability, setAccountability] = useState([]);
    const navigate = useNavigate();

    const navItems = [
        { icon: '🏛️', label: 'Overview', path: '/dashboard/principal' },
        { icon: '📍', label: 'Campus Events', path: '/dashboard/events' },
        { icon: '👥', label: 'Staff Management', path: '/dashboard/principal/staff' },
        { icon: '📂', label: 'Departments', path: '/dashboard/principal/departments' },
        { icon: '🎓', label: 'Students', path: '/dashboard/principal/students' },
        { icon: '📊', label: 'Analytics', path: '/dashboard/principal/analytics' },
        { icon: '🎓', label: 'Alumni', path: '/dashboard/principal/alumni' },
    ];

    useEffect(() => {
        api.get('/auth/dashboard/summary/')
            .then(res => setStats(res.data))
            .catch(() => setError('Could not load dashboard counts. Please refresh the page.'))
            .finally(() => setLoading(false));
        api.get('/attendance/trainer-accountability/')
            .then(res => setAccountability(res.data.trainers || []))
            .catch(() => setAccountability([]));
    }, []);

    const cards = [
        { label: 'ACTIVE HODs', value: stats?.hod_count, path: '/dashboard/principal/staff' },
        { label: 'DEPARTMENTS', value: stats?.department_count, path: '/dashboard/principal/departments' },
        { label: 'TRAINERS', value: stats?.trainer_count, path: '/dashboard/principal/staff' },
        { label: 'TOTAL STUDENTS', value: stats?.student_count, path: '/dashboard/principal/students' }
    ];

    return (
        <DashboardLayout navItems={navItems} title={`Welcome, ${user?.display_name || user?.first_name || user?.full_name?.split(' ')[0] || 'User'} 👋`}>
        <style>{`
            @media (max-width: 640px) {
                .accountability-row { grid-template-columns: 1fr 1fr !important; }
                .accountability-row > div:first-child { grid-column: 1 / -1; }
            }
        `}</style>
            {error && <p role="alert" style={{ color: '#f87171' }}>{error}</p>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                {cards.map(card => (
                    <div key={card.label} onClick={() => navigate(card.path)} style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #1e293b', cursor: 'pointer' }}>
                        <h3 style={{ color: '#64748b', fontSize: '0.75rem' }}>{card.label}</h3>
                        <p style={{ fontSize: '2rem', color: '#fff', fontWeight: 'bold' }}>{loading ? '...' : card.value ?? '—'}</p>
                    </div>
                ))}
            </div>
            <section style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #1e293b', marginTop: 20 }}>
                <h2 style={{ marginTop: 0 }}>Department lesson accountability — 30 days</h2>
                {accountability.length === 0
                    ? <p style={{ color: '#94a3b8' }}>No trainer delivery records are available yet.</p>
                    : accountability.map(trainer => (
                        <article className="accountability-row" key={trainer.trainer_id} style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1fr) repeat(4, minmax(90px, auto))', gap: 10, alignItems: 'center', borderTop: '1px solid #1e293b', padding: '12px 0' }}>
                            <div><strong>{trainer.trainer_name}</strong><div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{trainer.department}</div></div>
                            <span>Delivered {trainer.delivered}</span>
                            <span>Missed {trainer.missed}</span>
                            <span>Rescheduled {trainer.rescheduled}</span>
                            <strong style={{ color: trainer.reliability === 'CONCERN' ? '#ef4444' : trainer.reliability === 'WATCH' ? '#f59e0b' : '#00d4aa' }}>{trainer.attendance_rate}% · {trainer.reliability}</strong>
                        </article>
                    ))}
            </section>
        </DashboardLayout>
    );
}
