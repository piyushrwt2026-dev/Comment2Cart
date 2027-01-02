import { useState } from 'react';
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
  const [searchQuery, setSearchQuery] = useState('');

  const leadsTriggered = logs.filter((l) => l.action === 'DM_AND_REPLY').length;
  const publicReplies = logs.filter((l) => l.action === 'REPLY').length;
  const spamBlocked = logs.filter((l) => l.action === 'HIDE').length;

  const filteredLogs = logs.filter((l) => {
    const matchesTab = filter === 'ALL' || l.action === filter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (l.username || '').toLowerCase().includes(q) ||
      (l.commentText || '').toLowerCase().includes(q) ||
      (l.matchedProduct || '').toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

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
      {/* Header */}
      <div className="page-header">
        <div>
          <h1>AI Execution Feed</h1>
          <p>Real-time audit log of all incoming Instagram comments, AI replies, DMs & spam blocks</p>
        </div>

        <div className="header-actions">
          <div className="status-pill-badge">
            <span className="status-dot live" />
            <span>Webhook Listening</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchLogs}>
            ↻ Refresh
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCSV}>
            📥 Export CSV
          </button>
          {logs.length > 0 && (
            <button type="button" className="btn btn-danger-ghost btn-sm" onClick={handleClearLogs}>
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="feed-toolbar">
        <div className="search-input-wrap">
          <input
            type="text"
            placeholder="🔍 Search by username or comment text..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`filter-pill ${filter === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            All Events ({logs.length})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'DM_AND_REPLY' ? 'active' : ''}`}
            onClick={() => setFilter('DM_AND_REPLY')}
          >
            Purchase Intent ({leadsTriggered})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'REPLY' ? 'active' : ''}`}
            onClick={() => setFilter('REPLY')}
          >
            Product FAQ ({publicReplies})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'HIDE' ? 'active' : ''}`}
            onClick={() => setFilter('HIDE')}
          >
            Spam Blocked ({spamBlocked})
          </button>
        </div>
      </div>

      {/* Live Activity Stream Table Panel */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Live Activity Stream</h2>
          </div>
          <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>
            Showing {filteredLogs.length} of {logs.length} events
          </span>
        </div>

        {filteredLogs.length === 0 ? (
          <p style={{ color: '#6B7280', fontSize: '0.88rem', textAlign: 'center', padding: '36px 0' }}>
            No activity recorded matching your filter yet.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Incoming Comment</th>
                  <th>Detected Tag</th>
                  <th>AI Action & Reply Preview</th>
                  <th>Timestamp</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <LogCard key={log._id} log={log} showReplyPreview={true} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
