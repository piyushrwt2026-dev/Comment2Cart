export default function LogCard({ log }) {
  return (
    <div className="log-card">
      <div className="log-card-top">
        <div className="log-user">
          <span>@{log.username}</span>
          <span style={{ color: '#64748b', fontWeight: 400, fontSize: '0.76rem' }}>
            ({log.platform})
          </span>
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
}
