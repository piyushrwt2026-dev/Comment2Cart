import { Link } from 'react-router-dom';
import LogCard from '../components/LogCard';

export default function Dashboard({ brandName, isLiveMode, hasAccessToken, logs }) {
  const totalModerated = logs.length;
  const leadsTriggered = logs.filter((l) => l.action === 'DM_AND_REPLY').length;
  const publicReplies = logs.filter((l) => l.action === 'REPLY').length;
  const spamBlocked = logs.filter((l) => l.action === 'HIDE').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Overview Dashboard</h1>
          <p>Real-time performance summary for {brandName || 'your brand'}</p>
        </div>
        <Link to="/brand-brain" className="status-indicator" style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className={`status-dot ${isLiveMode && hasAccessToken ? 'live' : ''}`} />
          <span>{isLiveMode && hasAccessToken ? 'Instagram Live Active' : 'Sandbox Mode'}</span>
        </Link>
      </div>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-header">
            <span>Total Moderated</span>
            <span>📊</span>
          </div>
          <div className="stat-value">{totalModerated}</div>
        </div>
        <div className="stat-card leads">
          <div className="stat-header">
            <span>Hot Leads (DMs Sent)</span>
            <span>⚡</span>
          </div>
          <div className="stat-value">{leadsTriggered}</div>
        </div>
        <div className="stat-card replies">
          <div className="stat-header">
            <span>Queries Answered</span>
            <span>💬</span>
          </div>
          <div className="stat-value">{publicReplies}</div>
        </div>
        <div className="stat-card blocked">
          <div className="stat-header">
            <span>Spam / Toxic Hidden</span>
            <span>🛡️</span>
          </div>
          <div className="stat-value">{spamBlocked}</div>
        </div>
      </section>

      <div className="panel">
        <div className="panel-header">
          <h2>Recent AI Activity (Latest 5)</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Link to="/sandbox" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
              🧪 Test Comment
            </Link>
            <Link to="/execution-feed" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
              View Full Feed →
            </Link>
          </div>
        </div>

        <div className="logs-feed" style={{ maxHeight: '480px' }}>
          {logs.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '0.88rem', textAlign: 'center', padding: '24px 0' }}>
              No comments processed yet. Visit the <Link to="/sandbox" style={{ color: '#60a5fa' }}>Ad Sandbox Tester</Link> or post a comment on Instagram!
            </p>
          ) : (
            logs.slice(0, 5).map((log) => <LogCard key={log._id} log={log} />)
          )}
        </div>
      </div>
    </div>
  );
}
