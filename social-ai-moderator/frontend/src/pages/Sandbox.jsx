import { useState } from 'react';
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
  const [username, setUsername] = useState('neha_verma');
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const latestLog = logs[0] || null;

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
    } catch {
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
    } catch {
      showToast('Bulk test failed');
    }
    setBulkLoading(false);
  };

  const getIntentTitle = (action) => {
    if (action === 'DM_AND_REPLY') return 'Purchase & Shipping Intent';
    if (action === 'REPLY') return 'Product FAQ & Policy Query';
    if (action === 'HIDE') return 'Spam / Hate Moderation';
    return 'Awaiting Simulation';
  };

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1>AI Sandbox (Tester)</h1>
          <p>
            Simulate incoming comments to test AI intent detection, public replies & auto-DMs before
            going live
          </p>
        </div>

        <div className="header-actions">
          <div className="status-pill-badge">
            <span className="status-dot live" />
            <span>Using Brand Brain{brandName ? ` (${brandName})` : ''}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setCommentText('');
              fetchLogs();
              showToast('Sandbox refreshed');
            }}
          >
            ↻ Reset Test
          </button>
        </div>
      </div>

      {/* Split Screen Layout */}
      <div className="two-col-grid">
        {/* LEFT PANEL: Simulate Incoming Comment */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Simulate Incoming Comment</h2>
              <p>Input a custom comment to test AI response</p>
            </div>
          </div>

          <form onSubmit={handleSimulateComment} className="form-stack">
            <div className="field-group">
              <label>Target Channel</label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                <option value="Instagram">Instagram Post Comment</option>
                <option value="Facebook">Facebook Ad Comment</option>
              </select>
            </div>

            <div className="field-group">
              <label>Quick Test Presets</label>
              <div className="preset-chips">
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => setCommentText('Vitamin C serum ka price aur link bhejo')}
                >
                  🏷 Price & Link Inquiry
                </button>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => setCommentText('Cash on delivery mil jayega kya?')}
                >
                  🚚 Shipping & COD
                </button>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => setCommentText('Moisturizer par koi discount code milega?')}
                >
                  💬 Product FAQ
                </button>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => setCommentText('Fake brand total waste of money!')}
                >
                  🚫 Spam / Hate Comment
                </button>
              </div>
            </div>

            <div className="field-group">
              <label>Simulated Username</label>
              <input
                placeholder="e.g., neha_verma"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label>Comment Text</label>
              <textarea
                rows="3"
                placeholder="Price kya hai hyaluronic moisturizer ka? Aur COD available hai kya?"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading || bulkLoading}>
              {loading ? 'Analyzing Intent...' : '⚡ Run AI Simulation'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleBulkSimulate}
              disabled={loading || bulkLoading}
            >
              {bulkLoading ? 'Running 5-Comment Stress-Test...' : '⚡ Bulk Stress-Test (5 Comments)'}
            </button>
          </form>
        </div>

        {/* RIGHT PANEL: Live AI Execution Preview */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Live AI Execution Preview</h2>
              <p>Real-time simulated AI intent, reply & DM log</p>
            </div>
          </div>

          {/* Latest Classification Summary Box */}
          <div className="confidence-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600 }}>
              <span>Intent Classification & Execution Status</span>
              <span style={{ color: '#1B6B50' }}>{latestLog ? 'Processed' : 'Ready'}</span>
            </div>

            <div className="progress-track" style={{ marginTop: '8px' }}>
              <div
                className="progress-fill"
                style={{
                  width: latestLog ? '100%' : '0%',
                  backgroundColor: latestLog?.action === 'HIDE' ? '#DC2626' : '#1B6B50'
                }}
              />
            </div>

            <div className="confidence-metrics">
              <div>
                <div className="metric-label">Detected Intent</div>
                {latestLog ? (
                  <span className={`tag-pill ${latestLog.action}`}>
                    {getIntentTitle(latestLog.action)}
                  </span>
                ) : (
                  <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>None yet</span>
                )}
              </div>

              <div>
                <div className="metric-label">AI Action</div>
                <strong style={{ fontSize: '0.84rem' }}>
                  {latestLog ? latestLog.action : '—'}
                </strong>
              </div>

              <div>
                <div className="metric-label">Matched Product</div>
                <strong style={{ fontSize: '0.84rem', color: '#111827' }}>
                  {latestLog?.matchedProduct || 'General / Policy'}
                </strong>
              </div>
            </div>

            {latestLog?.reason && (
              <div style={{ marginTop: '10px', fontSize: '0.76rem', color: '#4B5563' }}>
                <strong>AI Reasoning:</strong> {latestLog.reason}
              </div>
            )}
          </div>

          {/* Simulated Execution Table */}
          {logs.length === 0 ? (
            <p style={{ color: '#6B7280', fontSize: '0.86rem', textAlign: 'center', padding: '24px 0' }}>
              Send a test comment on the left to see the simulated AI log here immediately.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Comment</th>
                    <th>Tag</th>
                    <th>Action</th>
                    <th>Timestamp</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.slice(0, 6).map((log) => (
                    <LogCard key={log._id} log={log} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
