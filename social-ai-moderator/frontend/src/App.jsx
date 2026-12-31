import { useState, useEffect } from 'react';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function App() {
  // Brand & Product Catalog State
  const [brandName, setBrandName] = useState('');
  const [brandVoice, setBrandVoice] = useState('');
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [products, setProducts] = useState([]);
  const [savingBrand, setSavingBrand] = useState(false);

  // Meta Live Integration State
  const [metaAccessToken, setMetaAccessToken] = useState('');
  const [metaVerifyToken, setMetaVerifyToken] = useState('comment2cart_secret_2026');
  const [isLiveMode, setIsLiveMode] = useState(false);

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

  // Logs & Filter State
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('ALL');

  const fetchBrand = async () => {
    try {
      const res = await fetch(`${API_URL}/brand`);
      const data = await res.json();
      setBrandName(data.brandName || '');
      setBrandVoice(data.brandVoice || '');
      setKnowledgeBase(data.knowledgeBase || '');
      setProducts(data.products || []);
      setMetaAccessToken(data.metaAccessToken || '');
      setMetaVerifyToken(data.metaVerifyToken || 'comment2cart_secret_2026');
      setIsLiveMode(Boolean(data.isLiveMode));
    } catch (err) {
      console.error('Error fetching brand:', err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch(`${API_URL}/logs`);
      const data = await res.json();
      setLogs(data);
    } catch (err) {
      console.error('Error fetching logs:', err);
    }
  };

  useEffect(() => {
    fetchBrand();
    fetchLogs();
  }, []);

  const handleAddProduct = () => {
    if (!prodName || !prodPrice || !prodLink) return;
    const newProd = { name: prodName, price: prodPrice, link: prodLink, promoCode: prodCode };
    setProducts([...products, newProd]);
    setProdName('');
    setProdPrice('');
    setProdLink('');
    setProdCode('');
  };

  const handleRemoveProduct = (index) => {
    setProducts(products.filter((_, i) => i !== index));
  };

  const handleSaveBrand = async (e) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      await fetch(`${API_URL}/brand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName,
          brandVoice,
          knowledgeBase,
          products,
          metaAccessToken,
          metaVerifyToken,
          isLiveMode
        })
      });
      alert('Brand Brain, Catalog & Live Meta Settings Saved!');
    } catch  {
      alert('Failed to save settings!');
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, username, commentText })
      });
      if (!res.ok) throw new Error('API Error');
      const newLog = await res.json();
      setLogs([newLog, ...logs]);
      setCommentText('');
    } catch  {
      alert('Error processing comment! Check backend server.');
    }
    setLoading(false);
  };

  const handleClearLogs = async () => {
    if (!window.confirm('Clear all comment logs?')) return;
    await fetch(`${API_URL}/logs`, { method: 'DELETE' });
    setLogs([]);
  };

  // Analytics Calculations
  const totalModerated = logs.length;
  const spamBlocked = logs.filter(l => l.action === 'HIDE').length;
  const leadsTriggered = logs.filter(l => l.action === 'DM_AND_REPLY').length;
  const publicReplies = logs.filter(l => l.action === 'REPLY').length;

  const filteredLogs = filter === 'ALL' ? logs : logs.filter(l => l.action === filter);

  return (
    <div className="container">
      <div className="header">
        <div>
          <h1>Comment2Cart AI</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
            Autonomous Comment Moderation, Product Matching & DM Lead Capture
          </p>
        </div>
        <span className="badge">
          {isLiveMode ? '🟢 Live Instagram Connected' : '🟡 Simulator Mode'}
        </span>
      </div>

      {/* Live ROI & Moderation Analytics Bar */}
      <div className="stats-grid">
        <div className="stat-card">
          <span>Total Moderated</span>
          <h3>{totalModerated}</h3>
        </div>
        <div className="stat-card leads">
          <span>Hot Leads (DMs Sent)</span>
          <h3>{leadsTriggered}</h3>
        </div>
        <div className="stat-card replies">
          <span>Queries Answered</span>
          <h3>{publicReplies}</h3>
        </div>
        <div className="stat-card blocked">
          <span>Spam / Toxic Hidden</span>
          <h3>{spamBlocked}</h3>
        </div>
      </div>

      <div className="grid">
        {/* Column 1: Brand Brain, Catalog & Live Meta Connect */}
        <div className="card">
          <div className="card-header">
            <h2>1. Brand Brain & Meta API</h2>
          </div>
          <form onSubmit={handleSaveBrand} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Live Instagram / Meta Integration Box */}
            <div className="meta-box">
              <strong style={{ fontSize: '0.88rem', color: '#38bdf8' }}>
                🔗 Live Instagram / Meta Connect
              </strong>
              <div>
                <label>Meta / Instagram Access Token</label>
                <input
                  type="password"
                  placeholder="Paste your Meta Access Token here..."
                  value={metaAccessToken}
                  onChange={(e) => setMetaAccessToken(e.target.value)}
                />
              </div>
              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={isLiveMode}
                  onChange={(e) => setIsLiveMode(e.target.checked)}
                />
                <span>Enable Real Auto-Reply, Hide & DM on Instagram</span>
              </label>
            </div>

            <div>
              <label>Brand Name</label>
              <input value={brandName} onChange={(e) => setBrandName(e.target.value)} required />
            </div>
            <div>
              <label>Brand Voice / Tone</label>
              <input value={brandVoice} onChange={(e) => setBrandVoice(e.target.value)} required />
            </div>
            <div>
              <label>General Policies (Shipping, Returns, COD)</label>
              <textarea
                rows="2"
                value={knowledgeBase}
                onChange={(e) => setKnowledgeBase(e.target.value)}
                required
              />
            </div>

            <div>
              <label>Product Catalog ({products.length} items)</label>
              <div className="product-list">
                {products.map((p, idx) => (
                  <div key={idx} className="product-item">
                    <div>
                      <strong>{p.name}</strong> • {p.price}
                      <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>
                        {p.link} {p.promoCode && `(Code: ${p.promoCode})`}
                      </div>
                    </div>
                    <button type="button" className="btn-danger" onClick={() => handleRemoveProduct(idx)}>✕</button>
                  </div>
                ))}
              </div>
            </div>

            {/* Add New Product Mini Form */}
            <div className="product-add-grid">
              <input placeholder="Product Name" value={prodName} onChange={(e) => setProdName(e.target.value)} />
              <input placeholder="Price (e.g. Rs. 499)" value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} />
              <input placeholder="Order Link" value={prodLink} onChange={(e) => setProdLink(e.target.value)} />
              <input placeholder="Promo Code (Optional)" value={prodCode} onChange={(e) => setProdCode(e.target.value)} />
              <button type="button" className="btn-secondary" style={{ gridColumn: 'span 2' }} onClick={handleAddProduct}>
                + Add Product to Catalog
              </button>
            </div>

            <button type="submit" disabled={savingBrand}>
              {savingBrand ? 'Saving...' : 'Save All Settings'}
            </button>
          </form>
        </div>

        {/* Column 2: Social Ad Simulator */}
        <div className="card">
          <div className="card-header">
            <h2>2. Live Social Ad Simulator</h2>
          </div>
          <div className="ad-post">
            <div className="ad-header">
              <span><strong>{brandName || 'Brand'}</strong> • Sponsored</span>
              <span>{platform}</span>
            </div>
            <div className="ad-banner">
              <h3>✨ Skincare Sale Live Now!</h3>
              <p style={{ fontSize: '0.85rem', opacity: 0.9 }}>
                Ask about any product below for instant link & discount code!
              </p>
            </div>
          </div>

          <form onSubmit={handleSimulateComment} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <div style={{ flex: 1 }}>
                <label>Platform</label>
                <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                  <option value="Instagram">Instagram</option>
                  <option value="Facebook">Facebook</option>
                  <option value="TikTok">TikTok</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label>Commenter Username</label>
                <input value={username} onChange={(e) => setUsername(e.target.value)} required />
              </div>
            </div>

            <div>
              <label>Post a Test Comment</label>
              <input
                placeholder="e.g., Moisturizer ka price kya hai? / Serum link?"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                required
              />
            </div>

            <div>
              <label>Quick Test Prompts:</label>
              <div className="quick-tests">
                <button type="button" className="chip" onClick={() => setCommentText('Hyaluronic moisturizer ka price aur link bhejo')}>
                  🧴 Product Specific Lead
                </button>
                <button type="button" className="chip" onClick={() => setCommentText('Vitamin C serum par koi discount code hai?')}>
                  💰 Serum Discount Lead
                </button>
                <button type="button" className="chip" onClick={() => setCommentText('Fake brand total waste of money!')}>
                  🚫 Toxic/Spam
                </button>
                <button type="button" className="chip" onClick={() => setCommentText('Cash on delivery mil jayega kya?')}>
                  ❓ Policy Query
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'AI Analyzing & Matching...' : 'Post Comment & Trigger AI'}
            </button>
          </form>
        </div>

        {/* Column 3: Real-time AI Actions */}
        <div className="card">
          <div className="card-header">
            <h2>3. AI Action Logs ({filteredLogs.length})</h2>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" className="btn-secondary" onClick={fetchLogs}>↻ Refresh</button>
              {logs.length > 0 && (
                <button type="button" className="btn-danger" onClick={handleClearLogs}>Clear</button>
              )}
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="filter-tabs">
            {['ALL', 'DM_AND_REPLY', 'REPLY', 'HIDE'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`tab ${filter === tab ? 'active' : ''}`}
                onClick={() => setFilter(tab)}
              >
                {tab === 'ALL' ? 'All' : tab === 'DM_AND_REPLY' ? 'DMs Sent' : tab === 'REPLY' ? 'Replies' : 'Hidden'}
              </button>
            ))}
          </div>

          <div className="logs-list">
            {filteredLogs.length === 0 && (
              <p style={{ color: '#64748b' }}>No logs found in this category.</p>
            )}
            {filteredLogs.map((log) => (
              <div key={log._id} className="log-item">
                <div className="log-top">
                  <div>
                    <strong>@{log.username}</strong>{' '}
                    <span style={{ color: '#64748b', fontSize: '0.8rem' }}>({log.platform})</span>
                    {log.isRealEvent && <span className="live-badge">LIVE IG</span>}
                  </div>
                  <span className={`action-tag ${log.action}`}>{log.action}</span>
                </div>
                <p style={{ color: '#cbd5e1' }}>"{log.commentText}"</p>

                {log.matchedProduct && (
                  <div className="product-badge">
                    🎯 Matched: {log.matchedProduct}
                  </div>
                )}

                {log.publicReply && (
                  <div className="reply-box">
                    <strong>Public Reply:</strong> {log.publicReply}
                  </div>
                )}

                {log.privateDM && (
                  <div className="dm-box">
                    <strong>📩 Auto-DM Sent:</strong> {log.privateDM}
                  </div>
                )}

                <p className="reason">AI Logic: {log.reason}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
