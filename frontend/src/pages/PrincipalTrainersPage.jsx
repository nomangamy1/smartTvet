import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

export default function PrincipalTrainersPage() {
    const [staff, setStaff] = useState([]);
    
    useEffect(() => {
        api.get('auth/management/summary/').then(res => setStaff(res.data.staff || []));
    }, []);

    return (
        <DashboardLayout title="Staff Management">
            <table style={{ width: '100%', color: '#fff', borderCollapse: 'collapse' }}>
                <thead>
                    <tr style={{ borderBottom: '1px solid #1e293b', textAlign: 'left' }}>
                        <th style={{ padding: '12px' }}>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                    </tr>
                </thead>
                <tbody>
                    {staff.map(s => (
                        <tr key={s.id} style={{ borderBottom: '1px solid #0f172a' }}>
                            <td style={{ padding: '12px' }}>{s.full_name}</td>
                            <td>{s.email}</td>
                            <td><span style={{ background: '#1e293b', padding: '4px 8px', borderRadius: '4px' }}>{s.role}</span></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </DashboardLayout>
    );
}
