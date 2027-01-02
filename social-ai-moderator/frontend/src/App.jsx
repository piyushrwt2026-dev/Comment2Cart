import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from "@vercel/speed-insights/react"
import './App.css';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import BrandBrain from './pages/BrandBrain';
import ExecutionFeed from './pages/ExecutionFeed';
import Sandbox from './pages/Sandbox';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function App() {
  const [token, setToken] = useState(localStorage.getItem('c2c_token') || '');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('c2c_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [toast, setToast] = useState('');
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  // Shared Brand & Meta State
  const [brandName, setBrandName] = useState('');
  const [brandVoice, setBrandVoice] = useState('');
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [products, setProducts] = useState([]);
  const [igBusinessAccountId, setIgBusinessAccountId] = useState('');
  const [metaAccessToken, setMetaAccessToken] = useState('');
  const [hasAccessToken, setHasAccessToken] = useState(false);
  const [isLiveMode, setIsLiveMode] = useState(false);

  // Shared Logs State
  const [logs, setLogs] = useState([]);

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

  const userInitial = (user?.name || 'U').charAt(0).toUpperCase();

  return (
    <BrowserRouter>
      {!token ? (
        <Routes>
          <Route
            path="/login"
            element={
              <AuthPage
                API_URL={API_URL}
                setToken={setToken}
                setUser={setUser}
                showToast={showToast}
              />
            }
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : (
        <div className="saas-shell">
          {/* Persistent Dark Navy Sidebar */}
          <aside className="sidebar">
            <div>
              <div className="sidebar-brand">
                <div className="brand-mark">C2C</div>
                <div>
                  <h2>Comment2Cart AI</h2>
                  <span className="version-pill">v2.1 Enterprise</span>
                </div>
              </div>

              <nav className="nav-menu">
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      <span className="nav-item-left">
                        <span>⊞</span>
                        <span>Dashboard</span>
                      </span>
                      {isActive && <span className="nav-status-pill">ACTIVE</span>}
                    </>
                  )}
                </NavLink>

                <NavLink
                  to="/brand-brain"
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      <span className="nav-item-left">
                        <span>⚙</span>
                        <span>Brand Brain & API</span>
                      </span>
                      {isActive && <span className="nav-status-pill">ACTIVE</span>}
                    </>
                  )}
                </NavLink>

                <NavLink
                  to="/sandbox"
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      <span className="nav-item-left">
                        <span>🧪</span>
                        <span>AI Sandbox (Tester)</span>
                      </span>
                      {isActive && <span className="nav-status-pill">ACTIVE</span>}
                    </>
                  )}
                </NavLink>

                <NavLink
                  to="/execution-feed"
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  <>
                    <span className="nav-item-left">
                      <span>⚡</span>
                      <span>AI Execution Feed</span>
                    </span>
                    <span className="nav-live-pill">● Live</span>
                  </>
                </NavLink>
              </nav>
            </div>

            <div className="sidebar-footer">
              <div className="user-profile-row">
                <div className="user-avatar">{userInitial}</div>
                <div className="user-info">
                  <strong>{user?.name || 'Workspace Owner'}</strong>
                  <span>{user?.email || 'Agency Admin'}</span>
                </div>
              </div>
              <button
                type="button"
                className="logout-icon-btn"
                onClick={handleLogout}
                title="Logout"
              >
                ↪
              </button>
            </div>
          </aside>

          {/* Dedicated URL Pages */}
          <main className="main-workspace">
            <Routes>
              <Route
                path="/dashboard"
                element={
                  <Dashboard
                    brandName={brandName}
                    isLiveMode={isLiveMode}
                    hasAccessToken={hasAccessToken}
                    logs={logs}
                  />
                }
              />
              <Route
                path="/brand-brain"
                element={
                  <BrandBrain
                    API_URL={API_URL}
                    authHeaders={authHeaders}
                    brandName={brandName}
                    setBrandName={setBrandName}
                    brandVoice={brandVoice}
                    setBrandVoice={setBrandVoice}
                    knowledgeBase={knowledgeBase}
                    setKnowledgeBase={setKnowledgeBase}
                    products={products}
                    setProducts={setProducts}
                    igBusinessAccountId={igBusinessAccountId}
                    setIgBusinessAccountId={setIgBusinessAccountId}
                    metaAccessToken={metaAccessToken}
                    setMetaAccessToken={setMetaAccessToken}
                    hasAccessToken={hasAccessToken}
                    isLiveMode={isLiveMode}
                    setIsLiveMode={setIsLiveMode}
                    fetchBrand={fetchBrand}
                    showToast={showToast}
                  />
                }
              />
              <Route
                path="/execution-feed"
                element={
                  <ExecutionFeed
                    API_URL={API_URL}
                    authHeaders={authHeaders}
                    brandName={brandName}
                    logs={logs}
                    setLogs={setLogs}
                    fetchLogs={fetchLogs}
                    showToast={showToast}
                  />
                }
              />
              <Route
                path="/sandbox"
                element={
                  <Sandbox
                    API_URL={API_URL}
                    authHeaders={authHeaders}
                    brandName={brandName}
                    logs={logs}
                    setLogs={setLogs}
                    fetchLogs={fetchLogs}
                    showToast={showToast}
                  />
                }
              />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
        </div>
      )}

      {toast && <div className="toast-banner">{toast}</div>}
      <Analytics />
      <SpeedInsights/>
    </BrowserRouter>
  );
}

export default App;
