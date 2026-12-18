import React, { useState } from 'react';
import { Home, Lock, ArrowLeft } from 'lucide-react';
import { apiRequest, setAdminToken } from '../api.js';

export default function AdminLogin({ settings, onSuccess, onBackHome }) {
  const [email, setEmail] = useState('admin@apnaghar.in');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/admin/login', {
        method: 'POST',
        body: { email, password },
      });
      setAdminToken(data.token);
      onSuccess(data.admin);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <button className="btn btn-ghost btn-sm" style={{ marginBottom: 18, paddingLeft: 6 }} onClick={onBackHome}>
          <ArrowLeft size={15} /> Back to Listings
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 18 }}>
          <span className="brand-mark">
            <Home size={20} />
          </span>
          <div>
            <div className="brand-name">{settings.brandName || 'Apna Ghar'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Property Admin Console</div>
          </div>
        </div>

        <h1 className="display-font" style={{ fontSize: 26, marginBottom: 6 }}>Sign in to manage</h1>
        <p style={{ margin: '0 0 22px', fontSize: 14, color: 'var(--ink-muted)' }}>
          Add or edit listings, respond to enquiries, and confirm property visits.
        </p>

        <form className="form-grid" onSubmit={handleSubmit}>
          {error && <div className="alert-error">{error}</div>}
          <div className="field">
            <label>Admin Email</label>
            <input
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              className="input"
              type="password"
              required
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
            <Lock size={15} />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="demo-creds">
          <div style={{ fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>Default local admin account</div>
          <div>Email: <code>admin@apnaghar.in</code></div>
          <div>Password: <code>Admin@123</code></div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: 10 }}
            onClick={() => {
              setEmail('admin@apnaghar.in');
              setPassword('Admin@123');
            }}
          >
            Fill Demo Credentials
          </button>
        </div>
      </div>
    </div>
  );
}
