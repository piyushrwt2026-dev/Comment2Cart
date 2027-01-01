import { useState, useEffect } from 'react';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function App() {
  // Auth State
  const [token, setToken] = useState(localStorage.getItem('c2c_token') || '');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('c2c_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [authMode, setAuthMode] = useState('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Toast Notification
  const [toast, setToast] = useState('');
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  // Brand & Meta Integration State
  const [brandName, setBrandName] = useState('');
  const [brandVoice, setBrandVoice] = useState('');
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [products, setProducts] = useState([]);
  const [igBusinessAccountId, setIgBusinessAccountId] = useState('');
  const [metaAccessToken, setMetaAccessToken] = useState('');
  const [hasAccessToken, setHasAccessToken] = useState(false);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);

  // New Product Form State
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodLink, setProdLink] = useState('');
  const [prodCode, setProdCode] = useState('');

  // Simulator State
  const [platform, setPlatform] = useState('Instagram');
  const [username, setUsername] = useState('rohan_sharma');
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  // Logs & Filter State
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('ALL');

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  });

  const handleLogout = () => {
    localStorage.removeItem('c2c_token');
    localStorage.removeItem('c2c_user');
    setToken('');
    setUser(null);
    setLogs([]);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/signup';
      const body = authMode === 'login'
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
    } catch (err) {
      setAuthError(err.message);
    }
    setAuthLoading(false);
  };

  const fetchBrand = async () => {
    if (!token) return;
    const res = await fetch(`${API_URL}/brand`, { headers: authHeaders() });
    if (res.status === 401) return handleLogout();
    const data = await res.json();
    setBrandName(data.brandName || '');
    setBrandVoice(data.brandVoice || '');
    setKnowledgeBase(data.knowledgeBase || '');
    setProducts(data.products || []);
    setIgBusinessAccountId(data.igBusinessAccountId || '');
    setMetaAccessToken(data.metaAccessToken || '');
    setHasAccessToken(Boolean(data.hasAccessToken));
    setIsLiveMode(Boolean(data.isLiveMode));
  };

  const fetchLogs = async () => {
    if (!token) return;
    const res = await fetch(`${API_URL}/logs`, { headers: authHeaders() });
    if (res.status === 401) return handleLogout();
    const data = await res.json();
    setLogs(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    if (token) {
      fetchBrand();
      fetchLogs();
    }
  }, [token]);

  const handleAddProduct = () => {
    if (!prodName || !prodPrice || !prodLink) return;
    setProducts([...products, { name: prodName, price: prodPrice, link: prodLink, promoCode: prodCode }]);
    setProdName('');
    setProdPrice('');
    setProdLink('');
    setProdCode('');
    showToast('Product added to list — click Save Settings to persist');
  };

  const handleRemoveProduct = (index) => {
    setProducts(products.filter((_, i) => i !== index));
  };

  const handleSaveBrand = async (e) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      const res = await fetch(`${API_URL}/brand`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          brandName,
          brandVoice,
          knowledgeBase,
          products,
          igBusinessAccountId,
          metaAccessToken,
          isLiveMode
        })
      });
      if (!res.ok) throw new Error('Save failed');
      await fetchBrand();
      showToast('Brand Brain & Meta Security Settings Saved');
    } catch  {
      showToast('Failed to save settings');
    }
    setSavingBrand(false);
  };

  const handleSimulateComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/analyze-comment`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ platform, username, commentText })
      });
      if (!res.ok) throw new Error('API Error');
      const newLog = await res.json();
      setLogs([newLog, ...logs]);
      setCommentText('');
      showToast(`AI Executed: ${newLog.action}`);
    } catch  {
      showToast('AI analysis failed — check connection');
    }
    setLoading(false);
  };

  const handleBulkSimulate = async () => {
    setBulkLoading(true);
    showToast('Running 5-comment stress test...');
    try {
      const res = await fetch(`${API_URL}/bulk-simulate`, {
        method: 'POST',
        headers: authHeaders()
      });
      if (!res.ok) throw new Error('Bulk failed');
      const newLogs = await res.json();
      setLogs([...newLogs.reverse(), ...logs]);
      showToast(`Stress test complete: ${newLogs.length} comments processed`);
    } catch  {
      showToast('Bulk test failed');
    }
    setBulkLoading(false);
  };

  const handleExportCSV = () => {
    const leads = logs.filter((l) => l.action === 'DM_AND_REPLY');
    if (leads.length === 0) return showToast('No leads (DMs) to export yet');

    const headers = ['Username', 'Platform', 'Comment', 'Matched Product', 'DM Sent', 'Timestamp'];
    const rows = leads.map((l) => [
      `"${l.username}"`,
      `"${l.platform}"`,
      `"${(l.commentText || '').replace(/"/g, '""')}"`,
      `"${l.matchedProduct || ''}"`,
      `"${(l.privateDM || '').replace(/"/g, '""')}"`,
      `"${new Date(l.createdAt).toLocaleString()}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${brandName || 'comment2cart'}_leads.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${leads.length} leads to CSV`);
  };

  const handleClearLogs = async () => {
    if (!window.confirm('Clear all comment logs for your account?')) return;
    await fetch(`${API_URL}/logs`, { method: 'DELETE', headers: authHeaders() });
    setLogs([]);
    showToast('Logs cleared');
  };

  // ================= AUTH SCREEN VIEW =================
  if (!token) {
    return (
      <>
        <div className="m-stripe" />
        <div className="auth-wrapper">
          <div className="auth-card">
            <div className="auth-brand">
              <div className="brand-mark">C2C</div>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Comment2Cart AI</h2>
                <span style={{ fontSize: '0.75rem', color: '#38bdf8' }}>Enterprise Social Commerce Engine</span>
              </div>
            </div>
            <p className="auth-subtitle">
              Sign in to manage your brand voice, Instagram webhooks, and automated DM conversion funnels.
            </p>

            <div className="auth-tabs">
              <button
                type="button"
                className={`auth-tab ${authMode === 'login' ? 'active' : ''}`}
                onClick={() => { setAuthMode('login'); setAuthError(''); }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`auth-tab ${authMode === 'signup' ? 'active' : ''}`}
                onClick={() => { setAuthMode('signup'); setAuthError(''); }}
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
              <button type="submit" className="btn btn-primary" disabled={authLoading} style={{ marginTop: '6px' }}>
                {authLoading ? 'Authenticating...' : authMode === 'login' ? 'Access Command Center' : 'Launch Workspace'}
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }

  // ================= DASHBOARD VIEW =================
  const totalModerated = logs.length;
  const leadsTriggered = logs.filter((l) => l.action === 'DM_AND_REPLY').length;
  const publicReplies = logs.filter((l) => l.action === 'REPLY').length;
  const spamBlocked = logs.filter((l) => l.action === 'HIDE').length;

  const filteredLogs = filter === 'ALL' ? logs : logs.filter((l) => l.action === filter);

  return (
    <>
      <div className="m-stripe" />
      <div className="container">
        {/* Top Navigation Bar */}
        <header className="topbar">
          <div className="topbar-left">
            <div className="brand-mark">C2C</div>
            <div className="topbar-title">
              <h1>
                Comment2Cart AI
                <span className="version-pill">M-Series v3.0</span>
              </h1>
              <p>Autonomous Comment Moderation, Intent Matching & Instagram DM Conversion</p>
            </div>
          </div>

          <div className="topbar-right">
            <div className="status-indicator">
              <span className={`status-dot ${isLiveMode && hasAccessToken ? 'live' : ''}`} />
              <span>{isLiveMode && hasAccessToken ? 'Instagram Live Active' : 'Sandbox Mode'}</span>
            </div>

            <div className="user-pill">
              <span>{user?.name || user?.email}</span>
              <button type="button" className="btn btn-danger-ghost btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
        </header>

        {/* KPI Analytics Row */}
        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-header"><span>Total Moderated</span><span>📊</span></div>
            <div className="stat-value">{totalModerated}</div>
          </div>
          <div className="stat-card leads">
            <div className="stat-header"><span>Hot Leads (DMs Sent)</span><span>⚡</span></div>
            <div className="stat-value">{leadsTriggered}</div>
          </div>
          <div className="stat-card replies">
            <div className="stat-header"><span>Queries Answered</span><span>💬</span></div>
            <div className="stat-value">{publicReplies}</div>
          </div>
          <div className="stat-card blocked">
            <div className="stat-header"><span>Spam / Toxic Hidden</span><span>🛡️</span></div>
            <div className="stat-value">{spamBlocked}</div>
          </div>
        </section>

        {/* Main 3-Column Command Center */}
        <main className="main-grid">
          {/* Column 1: Brand Brain & Meta Security */}
          <div className="panel">
            <div className="panel-header">
              <h2>1. Brand Brain & Meta API</h2>
            </div>

            <form onSubmit={handleSaveBrand} className="form-stack">
              {/* Meta Live Connect Box */}
              <div className="meta-connect-card">
                <div className="meta-connect-header">
                  <span>🔗 Instagram Graph API Connection</span>
                  {hasAccessToken && <span style={{ fontSize: '0.7rem', color: '#34d399' }}>● Token Encrypted</span>}
                </div>

                <div className="field-group">
                  <label>Instagram Business Account ID</label>
                  <input
                    placeholder="e.g., 17841480420263463"
                    value={igBusinessAccountId}
                    onChange={(e) => setIgBusinessAccountId(e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label>Meta Access Token (Masked for Security)</label>
                  <input
                    type="password"
                    placeholder="Paste EAA... token to update"
                    value={metaAccessToken}
                    onChange={(e) => setMetaAccessToken(e.target.value)}
                  />
                </div>

                <label className="switch-label">
                  <input
                    type="checkbox"
                    checked={isLiveMode}
                    onChange={(e) => setIsLiveMode(e.target.checked)}
                  />
                  <span>Enable Real Auto-Reply, Hide & DM on Instagram</span>
                </label>
              </div>

              <div className="field-group">
                <label>Brand Name</label>
                <input value={brandName} onChange={(e) => setBrandName(e.target.value)} required />
              </div>

              <div className="field-group">
                <label>Brand Voice & Persona</label>
                <input value={brandVoice} onChange={(e) => setBrandVoice(e.target.value)} required />
              </div>

              <div className="field-group">
                <label>Policies & Knowledge Base (Shipping, Returns, COD)</label>
                <textarea
                  rows="2"
                  value={knowledgeBase}
                  onChange={(e) => setKnowledgeBase(e.target.value)}
                  required
                />
              </div>

              <div className="field-group">
                <label>Product Catalog ({products.length} items)</label>
                <div className="product-list">
                  {products.map((p, idx) => (
                    <div key={idx} className="product-row">
                      <div>
                        <strong>{p.name}</strong> • {p.price}
                        <div className="product-meta">
                          {p.link} {p.promoCode && `• Code: ${p.promoCode}`}
                        </div>
                      </div>
                      <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => handleRemoveProduct(idx)}>
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="product-add-box">
                <input placeholder="Product Name" value={prodName} onChange={(e) => setProdName(e.target.value)} />
                <input placeholder="Price (Rs. 599)" value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} />
                <input placeholder="Checkout Link" value={prodLink} onChange={(e) => setProdLink(e.target.value)} />
                <input placeholder="Promo Code" value={prodCode} onChange={(e) => setProdCode(e.target.value)} />
                <button type="button" className="btn btn-secondary btn-sm" style={{ gridColumn: 'span 2' }} onClick={handleAddProduct}>
                  + Add Product to Catalog
                </button>
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingBrand}>
                {savingBrand ? 'Encrypting & Saving...' : 'Save All Brand & API Settings'}
              </button>
            </form>
          </div>

          {/* Column 2: Ad Sandbox & Stress Tester */}
          <div className="panel">
            <div className="panel-header">
              <h2>2. Ad Comment Sandbox</h2>
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={handleBulkSimulate}
                disabled={bulkLoading}
              >
                {bulkLoading ? 'Running...' : '⚡ Bulk Stress-Test (5)'}
              </button>
            </div>

            <div className="ad-preview">
              <div className="ad-preview-top">
                <span><strong>{brandName || 'Your Brand'}</strong> • Sponsored Ad</span>
                <span>{platform}</span>
              </div>
              <div className="ad-creative">
                <h3>✨ Limited Edition Collection Live!</h3>
                <p>Comment below with product name for instant checkout link & VIP discount.</p>
              </div>
            </div>

            <form onSubmit={handleSimulateComment} className="form-stack">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="field-group">
                  <label>Platform</label>
                  <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                    <option value="Instagram">Instagram</option>
                    <option value="Facebook">Facebook</option>
                  </select>
                </div>
                <div className="field-group">
                  <label>Simulated User</label>
                  <input value={username} onChange={(e) => setUsername(e.target.value)} required />
                </div>
              </div>

              <div className="field-group">
                <label>Test Comment</label>
                <input
                  placeholder="e.g., Serum ka price aur link DM karo..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  required
                />
              </div>

              <div className="field-group">
                <label>One-Click Scenarios</label>
                <div className="chips-wrap">
                  <button type="button" className="chip" onClick={() => setCommentText('Vitamin C serum ka price aur link bhejo')}>
                    🧴 Product Lead
                  </button>
                  <button type="button" className="chip" onClick={() => setCommentText('Moisturizer par koi discount code milega?')}>
                    🏷️ Discount Intent
                  </button>
                  <button type="button" className="chip" onClick={() => setCommentText('Fake brand total waste of money!')}>
                    🚫 Toxic Comment
                  </button>
                  <button type="button" className="chip" onClick={() => setCommentText('Cash on delivery mil jayega kya?')}>
                    📦 Policy Query
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'AI Analyzing Intent...' : 'Simulate Comment & Trigger AI'}
              </button>
            </form>
          </div>

          {/* Column 3: Live AI Execution Feed */}
          <div className="panel">
            <div className="panel-header">
              <h2>3. AI Execution Feed ({filteredLogs.length})</h2>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={fetchLogs} title="Refresh Feed">
                  ↻
                </button>
                <button type="button" className="btn btn-accent btn-sm" onClick={handleExportCSV}>
                  📥 CSV
                </button>
                {logs.length > 0 && (
                  <button type="button" className="btn btn-danger-ghost btn-sm" onClick={handleClearLogs}>
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="filter-bar">
              {['ALL', 'DM_AND_REPLY', 'REPLY', 'HIDE'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`filter-pill ${filter === tab ? 'active' : ''}`}
                  onClick={() => setFilter(tab)}
                >
                  {tab === 'ALL' ? 'All Events' : tab === 'DM_AND_REPLY' ? 'DMs Sent' : tab === 'REPLY' ? 'Replies' : 'Hidden'}
                </button>
              ))}
            </div>

            <div className="logs-feed">
              {filteredLogs.length === 0 && (
                <p style={{ color: '#64748b', fontSize: '0.85rem', textAlign: 'center', padding: '24px 0' }}>
                  No activity recorded in this category yet.
                </p>
              )}

              {filteredLogs.map((log) => (
                <div key={log._id} className="log-card">
                  <div className="log-card-top">
                    <div className="log-user">
                      <span>@{log.username}</span>
                      <span style={{ color: '#64748b', fontWeight: 400, fontSize: '0.76rem' }}>({log.platform})</span>
                      {log.isRealEvent && <span className="badge-live">LIVE IG</span>}
                    </div>
                    <span className={`action-pill ${log.action}`}>{log.action}</span>
                  </div>

                  <p className="log-comment">"{log.commentText}"</p>

                  {log.matchedProduct && (
                    <span className="matched-tag">🎯 Matched: {log.matchedProduct}</span>
                  )}

                  {log.publicReply && (
                    <div className="reply-bubble">
                      <strong>Public Reply:</strong> {log.publicReply}
                    </div>
                  )}

                  {log.privateDM && (
                    <div className="dm-bubble">
                      <strong>📩 Auto-DM Sent:</strong> {log.privateDM}
                    </div>
                  )}

                  <div className="log-reason">AI Reasoning: {log.reason}</div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>

      {toast && <div className="toast-banner">{toast}</div>}
    </>
  );
}

export default App;
