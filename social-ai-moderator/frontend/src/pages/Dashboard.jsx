import { Link } from 'react-router-dom';
import LogCard from '../components/LogCard';

export default function Dashboard({ brandName, isLiveMode, hasAccessToken, logs }) {
  const totalModerated = logs.length;
  const leadsTriggered = logs.filter((l) => l.action === 'DM_AND_REPLY').length;
  const publicReplies = logs.filter((l) => l.action === 'REPLY').length;
  const spamBlocked = logs.filter((l) => l.action === 'HIDE').length;

  const pct = (count) => (totalModerated === 0 ? 0 : Math.round((count / totalModerated) * 100));

  const intentStats = [
    {
      label: 'Purchase & Price Intent',
      count: leadsTriggered,
      percent: pct(leadsTriggered),
      color: '#1B6B50'
    },
    {
      label: 'Product FAQs & Queries',
      count: publicReplies,
      percent: pct(publicReplies),
      color: '#2563EB'
    },
    {
      label: 'Spam / Toxic Filtered',
      count: spamBlocked,
      percent: pct(spamBlocked),
      color: '#DC2626'
    }
  ];

  const Sparkline = ({ color = '#1B6B50' }) => (
    <svg width="56" height="20" viewBox="0 0 56 20" fill="none">
      <path
        d="M2 16L14 13L25 15L38 8L46 10L54 3"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>
            Real-time social commerce moderation and DM automation overview
            {brandName ? ` • ${brandName}` : ''}
          </p>
        </div>

        <div className="header-actions">
          <div className={`status-pill-badge ${isLiveMode && hasAccessToken ? '' : 'sandbox'}`}>
            <span className={`status-dot ${isLiveMode && hasAccessToken ? 'live' : ''}`} />
            <span>{isLiveMode && hasAccessToken ? 'System: Active (Live)' : 'System: Sandbox Mode'}</span>
          </div>
          <Link to="/brand-brain" className="btn btn-primary">
            + Connect Account
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards Row */}
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total Comments Processed</span>
            <span>💬</span>
          </div>
          <div className="stat-value">{totalModerated}</div>
          <div className="stat-bottom">
            <div>
              <span className="trend-badge">Live</span>
              <span className="trend-sub">All channels</span>
            </div>
            <Sparkline color="#1B6B50" />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Purchase Intent Detected</span>
            <span>🎯</span>
          </div>
          <div className="stat-value">{leadsTriggered}</div>
          <div className="stat-bottom">
            <div>
              <span className="trend-badge">{pct(leadsTriggered)}%</span>
              <span className="trend-sub">of total</span>
            </div>
            <Sparkline color="#1B6B50" />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Auto-DMs Sent</span>
            <span>📩</span>
          </div>
          <div className="stat-value">{leadsTriggered}</div>
          <div className="stat-bottom">
            <div>
              <span className="trend-badge">Instant</span>
              <span className="trend-sub">Checkout links</span>
            </div>
            <Sparkline color="#1B6B50" />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Public Replies & Blocked</span>
            <span>🛡️</span>
          </div>
          <div className="stat-value">{publicReplies + spamBlocked}</div>
          <div className="stat-bottom">
            <div>
              <span className="trend-badge">{spamBlocked} hidden</span>
              <span className="trend-sub">{publicReplies} replied</span>
            </div>
            <Sparkline color="#0F2137" />
          </div>
        </div>
      </section>

      {/* Main Split Section */}
      <div className="dashboard-split">
        {/* Left: Live AI Moderation & Execution Table */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Live AI Moderation & Execution</h2>
              <p>Real-time automated comment replies and DM triggers</p>
            </div>
            <Link to="/execution-feed" className="btn btn-secondary btn-sm">
              View Live Feed →
            </Link>
          </div>

          {logs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: '#6B7280', fontSize: '0.88rem' }}>
              No comments processed yet. Open the{' '}
              <Link to="/sandbox" style={{ color: '#0F2137', fontWeight: 600 }}>
                AI Sandbox (Tester)
              </Link>{' '}
              to simulate a comment!
            </div>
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
                  {logs.slice(0, 5).map((log) => (
                    <LogCard key={log._id} log={log} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Intent Breakdown + AI Brain Status */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Intent Breakdown</h2>
                <p>AI classification of incoming customer comments</p>
              </div>
            </div>

            <div className="intent-list">
              {intentStats.map((item) => (
                <div key={item.label}>
                  <div className="intent-row-top">
                    <span>{item.label}</span>
                    <span>
                      <strong style={{ color: item.color }}>{item.percent}%</strong> • {item.count} comments
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${item.percent}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header" style={{ marginBottom: '12px' }}>
              <div>
                <h2>AI Brain Status</h2>
                <p>Active configuration & quick actions</p>
              </div>
              <span className="status-chip success">Active & Tuned</span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
                background: '#F6F5F0',
                padding: '12px',
                borderRadius: '10px',
                marginBottom: '14px',
                fontSize: '0.82rem'
              }}
            >
              <div>
                <div style={{ color: '#6B7280', fontSize: '0.73rem' }}>Active Brand</div>
                <strong>{brandName || 'Not Configured'}</strong>
              </div>
              <div>
                <div style={{ color: '#6B7280', fontSize: '0.73rem' }}>Meta Webhook</div>
                <strong>{isLiveMode && hasAccessToken ? 'Connected' : 'Sandbox Only'}</strong>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <Link to="/brand-brain" className="btn btn-secondary btn-sm">
                ⚙ Configure Brand Brain
              </Link>
              <Link to="/sandbox" className="btn btn-secondary btn-sm">
                🧪 Test in AI Sandbox
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
