'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        window.location.href = '/';
      } else {
        const data = await res.json();
        setError(data.error || 'Login failed.');
      }
    } catch {
      setError('Network error. Try again.');
    }
    setLoading(false);
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', background: '#F3F2EE', fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif'
    }}>
      <div style={{
        background: '#fff', padding: '40px 36px', borderRadius: 12,
        boxShadow: '0 4px 24px rgba(0,0,0,.1)', width: 380, maxWidth: '90vw'
      }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            background: '#E8520A', color: '#fff', fontWeight: 700, fontSize: 18,
            display: 'inline-block', padding: '8px 16px', borderRadius: 8, marginBottom: 12
          }}>PDQ</div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: '#1a1a1a', margin: 0 }}>Onboarding Dashboard</h1>
          <p style={{ fontSize: 13, color: '#888780', marginTop: 6 }}>Sign in to continue</p>
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div style={{
              background: '#FCEBEB', color: '#8B0000', border: '1px solid #f5b3b3',
              padding: '10px 14px', borderRadius: 6, fontSize: 13, marginBottom: 16
            }}>{error}</div>
          )}

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#5F5E5A', marginBottom: 5 }}>
              Username
            </label>
            <input
              type="text" value={username} onChange={e => setUsername(e.target.value)}
              placeholder="Enter username"
              style={{
                width: '100%', padding: '10px 14px', border: '1px solid rgba(0,0,0,.12)', borderRadius: 6,
                fontSize: 14, outline: 'none', boxSizing: 'border-box',
              }}
              autoFocus
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#5F5E5A', marginBottom: 5 }}>
              Password
            </label>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)}
              placeholder="Enter password"
              style={{
                width: '100%', padding: '10px 14px', border: '1px solid rgba(0,0,0,.12)', borderRadius: 6,
                fontSize: 14, outline: 'none', boxSizing: 'border-box',
              }}
            />
          </div>

          <button
            type="submit" disabled={loading}
            style={{
              width: '100%', padding: '11px', background: loading ? '#c44a08' : '#E8520A',
              color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div style={{
          marginTop: 24, padding: '12px 14px', background: '#F8F7F5', borderRadius: 6,
          fontSize: 12, color: '#888780', lineHeight: 1.6
        }}>
          <strong style={{ color: '#5F5E5A' }}>Credentials:</strong><br />
          Username: <code style={{ background: '#fff', padding: '1px 5px', borderRadius: 3 }}>admin</code>{' '}
          Password: <code style={{ background: '#fff', padding: '1px 5px', borderRadius: 3 }}>Authenticated@2026</code>
        </div>
      </div>
    </div>
  );
}
