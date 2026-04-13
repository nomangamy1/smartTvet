import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

export default function PrincipalDepartmentsPage() {
    const [depts, setDepts] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    
    useEffect(() => {
        api.get('auth/management/summary/')
            .then(res => setDepts(res.data.departments || []))
            .catch(err => console.error("Dept Fetch Error:", err))
            .finally(() => setLoading(false));
    }, []);

    return (
        <DashboardLayout title="Institutional Departments" subtitle="Manage TVET Departments">
            <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'flex-end' }}>
                <button 
                    onClick={() => navigate('/dashboard/principal/departments/add')}
                    style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                    + Add New Department
                </button>
            </div>

            {loading ? (
                <p style={{ color: '#4a6080' }}>Loading departments...</p>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                    {depts.length > 0 ? depts.map(d => (
                        <div key={d.id} style={{ background: '#080e1c', padding: '24px', borderRadius: '16px', border: '1px solid #1e293b' }}>
                            <h3 style={{ color: '#fff', fontSize: '1.25rem', marginBottom: '8px' }}>{d.name}</h3>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ color: '#64748b', fontSize: '0.875rem' }}>HOD:</span>
                                <span style={{ color: '#94a3b8', fontSize: '0.875rem', fontWeight: '500' }}>{d.hod}</span>
                            </div>
                        </div>
                    )) : (
                        <p style={{ color: '#4a6080' }}>No departments found. Create one to get started.</p>
                    )}
                </div>
            )}
        </DashboardLayout>
    );
}
