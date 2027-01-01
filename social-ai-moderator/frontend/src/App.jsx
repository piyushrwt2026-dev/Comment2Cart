import { useState, useEffect } from 'react';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function App() {
  // Active Page Navigation ('dashboard' | 'settings' | 'feed' | 'tester')
  const [activePage, setActivePage] = useState('dashboard');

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
    showToast('Product added — click Save Settings to persist');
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
      showToast('Brand Brain & Meta API Settings Saved');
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

  // Reusable Log Card Renderer
  const renderLogCard = (log) => (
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
  );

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

  // Metrics Calculation
  const totalModerated = logs.length;
  const leadsTriggered = logs.filter((l) => l.action === 'DM_AND_REPLY').length;
  const publicReplies = logs.filter((l) => l.action === 'REPLY').length;
  const spamBlocked = logs.filter((l) => l.action === 'HIDE').length;
  const filteredLogs = filter === 'ALL' ? logs : logs.filter((l) => l.action === filter);

  return (
    <>
      <div className="m-stripe" />
      <div className="saas-shell">
        {/* Left Navigation Sidebar */}
        <aside className="sidebar">
          <div>
            <div className="sidebar-brand">
              <div className="brand-mark">C2C</div>
              <div>
                <h2>Comment2Cart AI</h2>
                <span>M-Series v3.0</span>
              </div>
            </div>

            <nav className="nav-menu">
              <button
                type="button"
                className={`nav-item ${activePage === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActivePage('dashboard')}
              >
                <span>📊 Overview Dashboard</span>
              </button>

              <button
                type="button"
                className={`nav-item ${activePage === 'settings' ? 'active' : ''}`}
                onClick={() => setActivePage('settings')}
              >
                <span>🧠 Brand Brain & Meta API</span>
              </button>

              <button
                type="button"
                className={`nav-item ${activePage === 'feed' ? 'active' : ''}`}
                onClick={() => setActivePage('feed')}
              >
                <span>⚡ AI Execution Feed</span>
                <span className="nav-badge">{logs.length}</span>
              </button>

              <button
                type="button"
                className={`nav-item ${activePage === 'tester' ? 'active' : ''}`}
                onClick={() => setActivePage('tester')}
              >
                <span>🧪 Ad Sandbox Tester</span>
              </button>
            </nav>
          </div>

          <div className="sidebar-footer">
            <div className="user-card-mini">
              <strong>{user?.name || 'Workspace Owner'}</strong>
              <span>{user?.email}</span>
            </div>
            <button type="button" className="btn btn-danger-ghost btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </aside>

        {/* Main Workspace Content */}
        <main className="main-workspace">
          {/* ================= PAGE 1: MAIN DASHBOARD ================= */}
          {activePage === 'dashboard' && (
            <div>
              <div className="page-header">
                <div>
                  <h1>Overview Dashboard</h1>
                  <p>Real-time performance summary for {brandName || 'your brand'}</p>
                </div>
                <div className="status-indicator">
                  <span className={`status-dot ${isLiveMode && hasAccessToken ? 'live' : ''}`} />
                  <span>{isLiveMode && hasAccessToken ? 'Instagram Live Active' : 'Sandbox Mode'}</span>
                </div>
              </div>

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

              <div className="panel">
                <div className="panel-header">
                  <h2>Recent AI Activity (Latest 5)</h2>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActivePage('tester')}>
                      🧪 Test Comment
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setActivePage('feed')}>
                      View Full Feed →
                    </button>
                  </div>
                </div>

                <div className="logs-feed" style={{ maxHeight: '460px' }}>
                  {logs.length === 0 ? (
                    <p style={{ color: '#64748b', fontSize: '0.88rem', textAlign: 'center', padding: '24px 0' }}>
                      No comments processed yet. Go to Ad Sandbox Tester or post a comment on Instagram!
                    </p>
                  ) : (
                    logs.slice(0, 5).map(renderLogCard)
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= PAGE 2: BRAND BRAIN & META API ================= */}
          {activePage === 'settings' && (
            <div>
              <div className="page-header">
                <div>
                  <h1>Brand Brain & Meta API</h1>
                  <p>Configure Instagram Graph API credentials, brand voice, policies, and product catalog</p>
                </div>
                <div className="status-indicator">
                  <span className={`status-dot ${isLiveMode && hasAccessToken ? 'live' : ''}`} />
                  <span>{isLiveMode && hasAccessToken ? 'Instagram Live Active' : 'Sandbox Mode'}</span>
                </div>
              </div>

              <form onSubmit={handleSaveBrand} className="two-col-grid">
                {/* Left Column: Meta API & Brand Identity */}
                <div className="panel form-stack">
                  <div className="panel-header" style={{ marginBottom: '4px' }}>
                    <h2>Instagram Graph API & Brand Identity</h2>
                  </div>

                  <div className="meta-connect-card">
                    <div className="meta-connect-header">
                      <span>🔗 Live Instagram Connection</span>
                      {hasAccessToken && <span style={{ fontSize: '0.72rem', color: '#34d399' }}>● Token Encrypted</span>}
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
                      rows="3"
                      value={knowledgeBase}
                      onChange={(e) => setKnowledgeBase(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Right Column: Product Catalog */}
                <div className="panel form-stack">
                  <div className="panel-header" style={{ marginBottom: '4px' }}>
                    <h2>Product Catalog ({products.length} items)</h2>
                  </div>

                  <div className="product-list" style={{ maxHeight: '320px' }}>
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

                  <div className="product-add-box">
                    <input placeholder="Product Name" value={prodName} onChange={(e) => setProdName(e.target.value)} />
                    <input placeholder="Price (Rs. 599)" value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} />
                    <input placeholder="Checkout Link" value={prodLink} onChange={(e) => setProdLink(e.target.value)} />
                    <input placeholder="Promo Code" value={prodCode} onChange={(e) => setProdCode(e.target.value)} />
                    <button type="button" className="btn btn-secondary btn-sm" style={{ gridColumn: 'span 2' }} onClick={handleAddProduct}>
                      + Add Product to Catalog
                    </button>
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={savingBrand} style={{ marginTop: '8px' }}>
                    {savingBrand ? 'Encrypting & Saving...' : 'Save All Brand & API Settings'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ================= PAGE 3: AI EXECUTION FEED ================= */}
          {activePage === 'feed' && (
            <div>
              <div className="page-header">
                <div>
                  <h1>AI Execution Feed</h1>
                  <p>Full audit trail of all moderated comments, public replies, and automated DMs</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={fetchLogs}>
                    ↻ Refresh
                  </button>
                  <button type="button" className="btn btn-accent btn-sm" onClick={handleExportCSV}>
                    📥 Export Leads CSV
                  </button>
                  {logs.length > 0 && (
                    <button type="button" className="btn btn-danger-ghost btn-sm" onClick={handleClearLogs}>
                      Clear All
                    </button>
                  )}
                </div>
              </div>

              <div className="panel">
                <div className="filter-bar">
                  {['ALL', 'DM_AND_REPLY', 'REPLY', 'HIDE'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      className={`filter-pill ${filter === tab ? 'active' : ''}`}
                      onClick={() => setFilter(tab)}
                    >
                      {tab === 'ALL'
                        ? `All Events (${logs.length})`
                        : tab === 'DM_AND_REPLY'
                        ? `DMs Sent (${leadsTriggered})`
                        : tab === 'REPLY'
                        ? `Replies (${publicReplies})`
                        : `Hidden (${spamBlocked})`}
                    </button>
                  ))}
                </div>

                <div className="logs-feed" style={{ maxHeight: '720px' }}>
                  {filteredLogs.length === 0 && (
                    <p style={{ color: '#64748b', fontSize: '0.88rem', textAlign: 'center', padding: '32px 0' }}>
                      No activity recorded in this category yet.
                    </p>
                  )}
                  {filteredLogs.map(renderLogCard)}
                </div>
              </div>
            </div>
          )}

          {/* ================= PAGE 4: AD SANDBOX TESTER (WITH SIDE-BY-SIDE FEED) ================= */}
          {activePage === 'tester' && (
            <div>
              <div className="page-header">
                <div>
                  <h1>Ad Comment Sandbox Tester</h1>
                  <p>Simulate ad comments or run a bulk stress-test and watch AI responses live side-by-side</p>
                </div>
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={handleBulkSimulate}
                  disabled={bulkLoading}
                >
                  {bulkLoading ? 'Running Stress-Test...' : '⚡ Bulk Stress-Test (5 Comments)'}
                </button>
              </div>

              <div className="two-col-grid">
                {/* Left Column: Simulator */}
                <div className="panel">
                  <div className="panel-header">
                    <h2>Simulate Incoming Ad Comment</h2>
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

                {/* Right Column: Live Execution Feed alongside Sandbox */}
                <div className="panel">
                  <div className="panel-header">
                    <h2>Live AI Output Feed ({logs.length})</h2>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={fetchLogs}>
                      ↻ Refresh
                    </button>
                  </div>

                  <div className="logs-feed" style={{ maxHeight: '560px' }}>
                    {logs.length === 0 ? (
                      <p style={{ color: '#64748b', fontSize: '0.86rem', textAlign: 'center', padding: '24px 0' }}>
                        Send a test comment on the left to see the AI output here immediately.
                      </p>
                    ) : (
                      logs.map(renderLogCard)
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {toast && <div className="toast-banner">{toast}</div>}
    </>
  );
}

export default App;
