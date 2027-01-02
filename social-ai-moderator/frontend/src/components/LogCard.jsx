export default function LogCard({ log, showReplyPreview = false }) {
  const isInstagram = (log.platform || 'Instagram').toLowerCase().includes('insta');

  const getTagLabel = (action) => {
    if (action === 'DM_AND_REPLY') return 'Purchase Intent';
    if (action === 'REPLY') return 'Product FAQ';
    if (action === 'HIDE') return 'Spam Blocked';
    return action;
  };

  const getActionText = (action) => {
    if (action === 'DM_AND_REPLY') {
      return log.matchedProduct
        ? `Auto-Replied & DM Sent (${log.matchedProduct})`
        : 'Auto-Replied & DM Sent';
    }
    if (action === 'REPLY') {
      return showReplyPreview && log.publicReply
        ? `Auto-Replied ('${log.publicReply.slice(0, 34)}${log.publicReply.length > 34 ? '...' : ''}')`
        : 'Auto-Replied';
    }
    if (action === 'HIDE') return 'Comment Hidden';
    return action;
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return 'Just now';
    const diffMins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  const isFiltered = log.action === 'HIDE';

  return (
    <tr>
      <td>
        <div className="user-cell">
          <span className={`platform-icon ${isInstagram ? 'ig' : 'fb'}`}>
            {isInstagram ? 'IG' : 'f'}
          </span>
          <span>@{log.username}</span>
        </div>
      </td>
      <td style={{ maxWidth: '280px', color: '#1F2937' }}>{log.commentText}</td>
      <td>
        <span className={`tag-pill ${log.action}`}>{getTagLabel(log.action)}</span>
      </td>
      <td style={{ color: '#374151', fontWeight: 500 }}>{getActionText(log.action)}</td>
      <td style={{ color: '#6B7280', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
        {formatTime(log.createdAt)}
      </td>
      <td>
        <span className={`status-chip ${isFiltered ? 'filtered' : 'success'}`}>
          {isFiltered ? 'Filtered' : 'Success'}
        </span>
      </td>
    </tr>
  );
}
