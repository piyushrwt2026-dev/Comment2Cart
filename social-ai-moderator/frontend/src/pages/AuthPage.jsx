import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AuthPage({ API_URL, setToken, setUser, showToast }) {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/signup';
      const body =
        authMode === 'login'
          ? { email: authEmail, password: authPassword }
          : { name: authName, email: authEmail, password: authPassword };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      localStorage.setItem('c2c_token', data.token);
      localStorage.setItem('c2c_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      showToast(`Welcome back, ${data.user.name}!`);
      navigate('/dashboard');
    } catch (err) {
      setAuthError(err.message);
    }
    setAuthLoading(false);
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark">C2C</div>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Comment2Cart AI</h2>
            <span style={{ fontSize: '0.75rem', color: '#38bdf8' }}>
              Enterprise Social Commerce Engine
            </span>
          </div>
        </div>
        <p className="auth-subtitle">
          Sign in to manage your brand voice, Instagram webhooks, and automated DM conversion funnels.
        </p>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${authMode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setAuthMode('login');
              setAuthError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab ${authMode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setAuthMode('signup');
              setAuthError('');
            }}
          >
            Create Account
          </button>
        </div>

        {authError && <div className="error-banner">{authError}</div>}

        <form onSubmit={handleAuthSubmit} className="form-stack">
          {authMode === 'signup' && (
            <div className="field-group">
              <label>Full Name / Agency Name</label>
              <input
                placeholder="e.g., Piyush Sharma"
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                required
              />
            </div>
          )}
          <div className="field-group">
            <label>Work Email</label>
            <input
              type="email"
              placeholder="you@brand.com"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label>Password (min 6 characters)</label>
            <input
              type="password"
              placeholder="••••••••"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={authLoading}
            style={{ marginTop: '6px' }}
          >
            {authLoading
              ? 'Authenticating...'
              : authMode === 'login'
              ? 'Access Command Center'
              : 'Launch Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
}
