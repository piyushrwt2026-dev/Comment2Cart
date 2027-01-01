import { useState } from 'react';
import { Link } from 'react-router-dom';
import LogCard from '../components/LogCard';

export default function ExecutionFeed({
  API_URL,
  authHeaders,
  brandName,
  logs,
  setLogs,
  fetchLogs,
  showToast
}) {
  const [filter, setFilter] = useState('ALL');

  const leadsTriggered = logs.filter((l) => l.action === 'DM_AND_REPLY').length;
  const publicReplies = logs.filter((l) => l.action === 'REPLY').length;
  const spamBlocked = logs.filter((l) => l.action === 'HIDE').length;
  const filteredLogs = filter === 'ALL' ? logs : logs.filter((l) => l.action === filter);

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

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>AI Execution Feed</h1>
          <p>Full audit trail of all moderated comments, public replies, and automated DMs</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/sandbox" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
            🧪 Open Sandbox
          </Link>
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
          {filteredLogs.map((log) => (
            <LogCard key={log._id} log={log} />
          ))}
        </div>
      </div>
    </div>
  );
}
