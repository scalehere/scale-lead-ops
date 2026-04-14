import React, { useState, useMemo, useCallback } from 'react';
import { Toaster } from 'react-hot-toast';
import { BarChart3, Flame, Users, MessageSquare, ShieldCheck, TrendingUp, Activity, Sun, Moon } from 'lucide-react';
import { useLeadOpsData } from './hooks/useLeadOpsData.js';
import { useTheme } from './hooks/useTheme.js';
import { LoginScreen } from './components/LoginScreen.jsx';
import { SetupScreen } from './components/SetupScreen.jsx';
import { ConnectionStatus } from './components/ConnectionStatus.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { OverviewPanel } from './components/OverviewPanel.jsx';
import { HotLeadsPanel } from './components/HotLeadsPanel.jsx';
import { LeadBrowser } from './components/LeadBrowser.jsx';
import { OutreachViewer } from './components/OutreachViewer.jsx';
import { QAPanel } from './components/QAPanel.jsx';
import { ResultsPanel } from './components/ResultsPanel.jsx';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'hot', label: 'HOT Leads', icon: Flame, accent: true },
  { id: 'leads', label: 'Lead Browser', icon: Users },
  { id: 'outreach', label: 'Outreach', icon: MessageSquare },
  { id: 'qa', label: 'QA Report', icon: ShieldCheck },
  { id: 'results', label: 'Results', icon: TrendingUp },
];

function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const { theme, toggleTheme } = useTheme();

  // Auth state
  const [authToken, setAuthToken] = useState(() => sessionStorage.getItem('dashboard-token'));
  const [authStatus, setAuthStatus] = useState(null);

  React.useEffect(() => {
    fetch('/api/auth/required')
      .then(r => r.json())
      .then(d => setAuthStatus({ setup: d.setup }))
      .catch(() => setAuthStatus({ setup: false }));
  }, []);

  const handleLogin = useCallback((token) => {
    sessionStorage.setItem('dashboard-token', token);
    setAuthToken(token);
  }, []);

  const wsUrl = useMemo(() => {
    const base = `ws://${window.location.hostname}:3001`;
    if (authToken) return `${base}?token=${authToken}`;
    return base;
  }, [authToken]);

  const {
    qualified, outreach, ghlExport, callerNotesRaw, qaReportRaw,
    results, tierCounts, totalLeads, pipelineStatus, lastUpdated,
    isConnected, connectionStatus, error
  } = useLeadOpsData(wsUrl);

  const showSetup = authStatus?.setup === true;
  const showLogin = !showSetup && !authToken;

  if (authStatus === null) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)' }}>
        <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: '3px solid rgba(249,115,22,0.3)', borderTopColor: '#f97316', animation: 'spin 0.8s linear infinite' }} />
      </div>
    );
  }

  if (showSetup) return <SetupScreen onSetup={handleLogin} />;
  if (showLogin) return <LoginScreen onLogin={handleLogin} />;

  const hotCount = tierCounts.HOT || 0;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', flexDirection: 'column' }}>
      <Toaster position="bottom-right" toastOptions={{ style: { background: 'var(--bg-card)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' } }} />

      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'var(--header-bg)',
        borderBottom: '1px solid var(--header-border)',
        backdropFilter: 'blur(20px)',
      }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '0 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '56px' }}>
            {/* Logo */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                background: 'linear-gradient(135deg, rgba(249,115,22,0.2), rgba(251,146,60,0.1))',
                border: '1px solid rgba(249,115,22,0.35)',
                borderRadius: '10px', padding: '7px', display: 'flex'
              }}>
                <Activity size={20} style={{ color: '#fb923c' }} />
              </div>
              <div>
                <h1 style={{
                  fontSize: '17px', fontWeight: 700, margin: 0, letterSpacing: '-0.02em',
                  background: 'linear-gradient(135deg, var(--text-heading) 0%, #fb923c 100%)',
                  WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text'
                }}>
                  Scale SD · LeadOps
                </h1>
                <p style={{ fontSize: '11px', margin: 0, color: 'var(--text-muted)' }}>Lead Intelligence Dashboard</p>
              </div>
            </div>

            {/* Right controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {/* Live indicator */}
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px',
                padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em',
                background: isConnected ? 'rgba(74,222,128,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1px solid ${isConnected ? 'rgba(74,222,128,0.25)' : 'rgba(239,68,68,0.25)'}`,
                color: isConnected ? '#4ade80' : '#f87171'
              }}>
                <div style={{
                  width: '6px', height: '6px', borderRadius: '50%',
                  background: isConnected ? '#4ade80' : '#f87171',
                  animation: isConnected ? 'pulse 1.5s ease-in-out infinite' : 'none'
                }} />
                LIVE
              </div>
              {/* Theme toggle */}
              <button onClick={toggleTheme} style={{
                background: 'none', border: '1px solid var(--border-color)', borderRadius: '7px',
                padding: '6px 8px', cursor: 'pointer', color: 'var(--text-muted)',
                display: 'flex', alignItems: 'center'
              }}>
                {theme === 'dark' ? <Sun size={15} style={{ color: '#fbbf24' }} /> : <Moon size={15} style={{ color: '#818cf8' }} />}
              </button>
              <ConnectionStatus isConnected={isConnected} error={error} />
            </div>
          </div>

          {/* Tab bar */}
          <div style={{ display: 'flex', gap: '2px', paddingBottom: '1px', overflowX: 'auto' }}>
            {TABS.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const showBadge = tab.id === 'hot' && hotCount > 0;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '8px 14px', borderRadius: '8px 8px 0 0',
                    border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                    fontSize: '13px', fontWeight: isActive ? 600 : 500,
                    background: isActive ? 'var(--bg-card)' : 'transparent',
                    color: isActive ? (tab.accent ? '#f87171' : '#fb923c') : 'var(--text-muted)',
                    borderBottom: isActive ? `2px solid ${tab.accent ? '#f87171' : '#fb923c'}` : '2px solid transparent',
                    transition: 'all 0.15s',
                    position: 'relative'
                  }}
                >
                  <Icon size={14} />
                  {tab.label}
                  {showBadge && (
                    <span style={{
                      background: '#f87171', color: 'white', fontSize: '10px',
                      fontWeight: 700, padding: '1px 5px', borderRadius: '10px',
                      minWidth: '18px', textAlign: 'center'
                    }}>
                      {hotCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated bottom line */}
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, height: '1px',
          background: 'linear-gradient(90deg, transparent, rgba(249,115,22,0.4), rgba(251,146,60,0.7), rgba(249,115,22,0.4), transparent)',
          backgroundSize: '200% 100%',
          animation: 'sweep 4s linear infinite'
        }} />
      </header>

      {/* Main content */}
      <main style={{ flex: 1, maxWidth: '1400px', width: '100%', margin: '0 auto', padding: '24px', boxSizing: 'border-box' }}>
        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
          @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
          @keyframes sweep { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
        `}</style>

        <ErrorBoundary>
          {activeTab === 'overview' && (
            <OverviewPanel
              tierCounts={tierCounts}
              totalLeads={totalLeads}
              pipelineStatus={pipelineStatus}
              lastUpdated={lastUpdated}
            />
          )}
          {activeTab === 'hot' && (
            <HotLeadsPanel
              qualified={qualified}
              outreach={outreach}
              callerNotesRaw={callerNotesRaw}
            />
          )}
          {activeTab === 'leads' && (
            <LeadBrowser
              qualified={qualified}
              outreach={outreach}
            />
          )}
          {activeTab === 'outreach' && (
            <OutreachViewer outreach={outreach} />
          )}
          {activeTab === 'qa' && (
            <QAPanel
              qaReportRaw={qaReportRaw}
              pipelineStatus={pipelineStatus}
            />
          )}
          {activeTab === 'results' && (
            <ResultsPanel results={results} />
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default App;
