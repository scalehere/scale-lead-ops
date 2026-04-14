import { useEffect, useState, useRef, useCallback } from 'react';
import { apiFetch } from '../utils/api.js';

const WS_STALE_THRESHOLD_MS = 20_000;
const REST_POLL_INTERVAL_MS = 15_000;

export function useLeadOpsData(url) {
  const [qualified, setQualified] = useState([]);
  const [outreach, setOutreach] = useState([]);
  const [ghlExport, setGhlExport] = useState([]);
  const [callerNotesRaw, setCallerNotesRaw] = useState('');
  const [qaReportRaw, setQaReportRaw] = useState('');
  const [results, setResults] = useState([]);
  const [tierCounts, setTierCounts] = useState({ HOT: 0, WARM: 0, COLD: 0, DISQUALIFY: 0 });
  const [totalLeads, setTotalLeads] = useState(0);
  const [pipelineStatus, setPipelineStatus] = useState({
    leads_processed: { exists: false, count: 0 },
    leads_qualified: { exists: false, count: 0 },
    outreach_sequences: { exists: false, count: 0 },
    caller_notes: { exists: false },
    ghl_export: { exists: false, count: 0 },
    qa_report: { exists: false }
  });
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [error, setError] = useState(null);

  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectAttempts = useRef(0);
  const isPausedRef = useRef(false);
  const urlRef = useRef(url);
  const prevUrlRef = useRef(url);
  const lastDataReceivedRef = useRef(0);
  urlRef.current = url;

  const applyInitialData = useCallback((msg) => {
    if (msg.qualified !== undefined) setQualified(msg.qualified || []);
    if (msg.outreach !== undefined) setOutreach(msg.outreach || []);
    if (msg.ghlExport !== undefined) setGhlExport(msg.ghlExport || []);
    if (msg.callerNotesRaw !== undefined) setCallerNotesRaw(msg.callerNotesRaw || '');
    if (msg.qaReportRaw !== undefined) setQaReportRaw(msg.qaReportRaw || '');
    if (msg.results !== undefined) setResults(msg.results || []);
    if (msg.tierCounts) setTierCounts(msg.tierCounts);
    if (msg.totalLeads !== undefined) setTotalLeads(msg.totalLeads || 0);
    if (msg.pipelineStatus) setPipelineStatus(msg.pipelineStatus);
    if (msg.lastUpdated) setLastUpdated(msg.lastUpdated);
  }, []);

  const connect = useCallback(() => {
    if (isPausedRef.current) return;
    if (!urlRef.current.includes('token=')) return;

    try {
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }

      setConnectionStatus(reconnectAttempts.current > 0 ? 'reconnecting' : 'connecting');
      const ws = new WebSocket(urlRef.current);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        setConnectionStatus('connected');
        setError(null);
        reconnectAttempts.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          lastDataReceivedRef.current = Date.now();

          if (msg.type === 'initial_data') {
            applyInitialData(msg);
          } else if (msg.type === 'leads_update') {
            if (msg.qualified) setQualified(msg.qualified);
            if (msg.tierCounts) setTierCounts(msg.tierCounts);
            if (msg.totalLeads !== undefined) setTotalLeads(msg.totalLeads);
            if (msg.pipelineStatus) setPipelineStatus(msg.pipelineStatus);
            if (msg.lastUpdated) setLastUpdated(msg.lastUpdated);
          } else if (msg.type === 'outreach_update') {
            if (msg.outreach) setOutreach(msg.outreach);
            if (msg.pipelineStatus) setPipelineStatus(msg.pipelineStatus);
          } else if (msg.type === 'ghl_update') {
            if (msg.ghlExport) setGhlExport(msg.ghlExport);
            if (msg.pipelineStatus) setPipelineStatus(msg.pipelineStatus);
          } else if (msg.type === 'caller_notes_update') {
            if (msg.callerNotesRaw !== undefined) setCallerNotesRaw(msg.callerNotesRaw);
            if (msg.pipelineStatus) setPipelineStatus(msg.pipelineStatus);
          } else if (msg.type === 'qa_report_update') {
            if (msg.qaReportRaw !== undefined) setQaReportRaw(msg.qaReportRaw);
            if (msg.pipelineStatus) setPipelineStatus(msg.pipelineStatus);
          } else if (msg.type === 'results_update') {
            if (msg.results) setResults(msg.results);
          } else if (msg.type === 'pipeline_update') {
            if (msg.pipelineStatus) setPipelineStatus(msg.pipelineStatus);
          }
        } catch (err) {
          console.error('[WS] Failed to parse message:', err);
        }
      };

      ws.onerror = () => {
        setError('Connection error');
        setConnectionStatus('error');
      };

      ws.onclose = () => {
        setIsConnected(false);
        wsRef.current = null;

        if (!navigator.onLine) {
          setConnectionStatus('offline');
          isPausedRef.current = true;
          return;
        }

        setConnectionStatus('reconnecting');
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
        reconnectAttempts.current++;
        reconnectTimeoutRef.current = setTimeout(() => connect(), delay);
      };
    } catch (err) {
      console.error('WS error:', err);
      setError('Failed to connect');
      setConnectionStatus('error');
    }
  }, [applyInitialData]);

  useEffect(() => {
    if (prevUrlRef.current === url) return;
    prevUrlRef.current = url;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    reconnectAttempts.current = 0;
    connect();
  }, [url, connect]);

  useEffect(() => {
    connect();
    const handleOnline = () => {
      isPausedRef.current = false;
      reconnectAttempts.current = 0;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      connect();
    };
    const handleOffline = () => {
      isPausedRef.current = true;
      setConnectionStatus('offline');
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  // REST polling fallback
  useEffect(() => {
    const interval = setInterval(async () => {
      const wsIsStale = Date.now() - lastDataReceivedRef.current > WS_STALE_THRESHOLD_MS;
      const wsDown = !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN;
      if (!wsIsStale && !wsDown) return;

      try {
        const res = await apiFetch('/api/all');
        if (!res.ok) return;
        const data = await res.json();
        applyInitialData({ type: 'initial_data', ...data });
        lastDataReceivedRef.current = Date.now();
      } catch { /* ignore */ }
    }, REST_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [applyInitialData]);

  return {
    qualified,
    outreach,
    ghlExport,
    callerNotesRaw,
    qaReportRaw,
    results,
    tierCounts,
    totalLeads,
    pipelineStatus,
    lastUpdated,
    isConnected,
    connectionStatus,
    error,
    reconnectAttempts: reconnectAttempts.current
  };
}
