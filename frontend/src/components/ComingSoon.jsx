import React from 'react';

export default function ComingSoon({ message }) {
    const msg = message || 'This feature is coming soon — stay tuned.';
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', padding: 24 }}>
            <div style={{ textAlign: 'center', background: '#071126', padding: 28, borderRadius: 12, border: '1px solid #112233', maxWidth: 760 }}>
                <div style={{ fontSize: 48, marginBottom: 8 }}>🚧</div>
                <h2 style={{ margin: '6px 0 8px', color: '#f97316' }}>Coming Soon</h2>
                <p style={{ color: '#94a3b8', marginBottom: 16 }}>{msg}</p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                    <a href="/dashboard" style={{ color: '#60a5fa', textDecoration: 'none' }}>Go to Dashboard</a>
                    <a href="/" style={{ color: '#9ae6b4', textDecoration: 'none' }}>Return Home</a>
                </div>
            </div>
        </div>
    );
}
