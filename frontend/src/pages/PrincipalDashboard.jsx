import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

export default function PrincipalDashboard() {
    const [stats, setStats] = useState({ hod_count: 0, department_count: 0, trainer_count: 0, student_count: 0 });
    const [loading, setLoading] = useState(true);

    const navItems = [
        { icon: '🏛️', label: 'Overview', path: '/dashboard/principal' },
        { icon: '👥', label: 'Staff Management', path: '/dashboard/principal/staff' },
        { icon: '📂', label: 'Departments', path: '/dashboard/principal/departments' },
        { icon: '🎓', label: 'Students', path: '/dashboard/principal/students' },
    ];

    useEffect(() => {
        api.get('auth/management/summary/')
            .then(res => setStats(res.data))
            .catch(err => console.error(err))
            .finally(() => setLoading(false));
    }, []);

    const cards = [
        { label: 'ACTIVE HODs', value: stats.hod_count, path: '/dashboard/principal/staff' },
        { label: 'DEPARTMENTS', value: stats.department_count, path: '/dashboard/principal/departments' },
        { label: 'TRAINERS', value: stats.trainer_count, path: '/dashboard/principal/staff' },
        { label: 'TOTAL STUDENTS', value: stats.student_count, path: '/dashboard/principal/students' }
    ];

    return (
        <DashboardLayout navItems={navItems} title="Principal Dashboard">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                {cards.map(card => (
                    <div key={card.label} onClick={() => window.location.href = card.path} style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #1e293b', cursor: 'pointer' }}>
                        <h3 style={{ color: '#64748b', fontSize: '0.75rem' }}>{card.label}</h3>
                        <p style={{ fontSize: '2rem', color: '#fff', fontWeight: 'bold' }}>{loading ? '...' : card.value}</p>
                    </div>
                ))}
            </div>
        </DashboardLayout>
    );
}
