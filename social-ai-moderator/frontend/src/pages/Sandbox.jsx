import { useState } from 'react';
import { Link } from 'react-router-dom';
import LogCard from '../components/LogCard';

export default function Sandbox({
  API_URL,
  authHeaders,
  brandName,
  logs,
  setLogs,
  fetchLogs,
  showToast
}) {
  const [platform, setPlatform] = useState('Instagram');
  const [username, setUsername] = useState('rohan_sharma');
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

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

  return (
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
        <div className="panel">
          <div className="panel-header">
            <h2>Simulate Incoming Ad Comment</h2>
          </div>

          <div className="ad-preview">
            <div className="ad-preview-top">
              <span>
                <strong>{brandName || 'Your Brand'}</strong> • Sponsored Ad
              </span>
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
                <button
                  type="button"
                  className="chip"
                  onClick={() => setCommentText('Vitamin C serum ka price aur link bhejo')}
                >
                  🧴 Product Lead
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => setCommentText('Moisturizer par koi discount code milega?')}
                >
                  🏷️ Discount Intent
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => setCommentText('Fake brand total waste of money!')}
                >
                  🚫 Toxic Comment
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => setCommentText('Cash on delivery mil jayega kya?')}
                >
                  📦 Policy Query
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'AI Analyzing Intent...' : 'Simulate Comment & Trigger AI'}
            </button>
          </form>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2>Live AI Output Feed ({logs.length})</h2>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={fetchLogs}>
                ↻
              </button>
              <Link to="/execution-feed" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                Full Feed →
              </Link>
            </div>
          </div>

          <div className="logs-feed" style={{ maxHeight: '560px' }}>
            {logs.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.86rem', textAlign: 'center', padding: '24px 0' }}>
                Send a test comment on the left to see the AI output here immediately.
              </p>
            ) : (
              logs.map((log) => <LogCard key={log._id} log={log} />)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
