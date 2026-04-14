const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const chokidar = require('chokidar');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');
const os = require('os');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const crypto = require('crypto');
const { exec } = require('child_process');
const config = require('./config');

const IS_WINDOWS = process.platform === 'win32';

async function lockFilePermissions(filePath) {
  if (IS_WINDOWS) {
    const escaped = filePath.replace(/\//g, '\\');
    await new Promise((resolve) => {
      exec(`icacls "${escaped}" /inheritance:r /grant:r "%USERNAME%":F`, resolve);
    });
  } else {
    await fs.chmod(filePath, 0o600);
  }
}

const app = express();
const server = http.createServer(app);

const KEY_FILE = path.join(os.homedir(), '.claude', 'dashboard.key');
let authToken = crypto.randomBytes(32).toString('hex');

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 32, SCRYPT_PARAMS, (err, derived) => {
      if (err) reject(err); else resolve(derived);
    });
  });
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 32, SCRYPT_PARAMS, (err, d) => {
      if (err) reject(err); else resolve(d);
    });
  });
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

async function loadStoredHash() {
  try {
    const data = await fs.readFile(KEY_FILE, 'utf8');
    return data.trim() || null;
  } catch {
    return null;
  }
}

let storedHash = null;
(async () => {
  storedHash = await loadStoredHash();
  try {
    const keyStats = await fs.stat(KEY_FILE);
    if (keyStats.mode & 0o004) {
      try {
        await lockFilePermissions(KEY_FILE);
      } catch { /* ignore */ }
    }
  } catch { /* key file doesn't exist yet */ }
})();

console.log('🔒 Password authentication is ENABLED');

const wss = new WebSocket.Server({
  server,
  verifyClient: (info) => {
    const origin = info.origin || info.req.headers.origin;
    return !origin || config.CORS_ORIGINS.includes(origin);
  }
});

app.use(helmet(config.HELMET_CONFIG));
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  next();
});

const limiter = rateLimit({
  windowMs: config.RATE_LIMIT.WINDOW_MS,
  max: config.RATE_LIMIT.MAX_REQUESTS,
  message: config.RATE_LIMIT.MESSAGE,
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

app.use(cors({ origin: config.CORS_ORIGINS, credentials: true }));
app.use(compression({ level: 6, threshold: 1024 }));
app.use('/api/', (req, res, next) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  next();
});
app.use(express.json({ limit: '10kb' }));
app.use('/api/', (req, res, next) => {
  if (req.method === 'POST') {
    const ct = req.headers['content-type'] || '';
    if (!ct.includes('application/json')) {
      return res.status(415).json({ error: 'Unsupported Media Type' });
    }
  }
  next();
});

// --- Auth endpoints ---
app.get('/api/auth/required', (req, res) => {
  res.json({ required: true, setup: !storedHash });
});

app.post('/api/auth/setup', authLimiter, async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Invalid request body' });
  }
  if (storedHash) return res.status(403).json({ error: 'Password already set' });
  const { password } = req.body;
  if (!password || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  try {
    storedHash = await hashPassword(password);
    const claudeDir = path.join(os.homedir(), '.claude');
    await fs.mkdir(path.dirname(KEY_FILE), { recursive: true });
    await fs.writeFile(KEY_FILE, storedHash, { mode: 0o600 });
    await lockFilePermissions(KEY_FILE);
    authToken = crypto.randomBytes(32).toString('hex');
    res.json({ token: authToken });
  } catch (err) {
    console.error('Auth setup error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Invalid request body' });
  }
  if (!storedHash) return res.status(403).json({ error: 'No password set — complete setup first' });
  const { password } = req.body;
  if (!password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Password is required' });
  }
  try {
    const valid = await verifyPassword(password, storedHash);
    if (!valid) return res.status(401).json({ error: 'Invalid password' });
    authToken = crypto.randomBytes(32).toString('hex');
    res.json({ token: authToken });
  } catch (err) {
    console.error('Auth login error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

app.get('/api/version', (req, res) => {
  res.json({ version: require('./package.json').version, node: process.version });
});

// Auth middleware for protected routes
app.use('/api/', (req, res, next) => {
  if (req.path.startsWith('/auth/')) return next();
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice(7);
  const tokenBuffer = Buffer.from(token);
  const expectedBuffer = Buffer.from(authToken);
  if (tokenBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(tokenBuffer, expectedBuffer)) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  next();
});

app.use(express.static(path.join(__dirname, 'dist')));

// ============================================================
// LEAD-OPS DATA LAYER
// ============================================================

const LEAD_OPS_PATH = path.resolve(__dirname, '..', 'scale-lead-ops');
const PROCESSED_PATH = path.join(LEAD_OPS_PATH, 'processed');
const TRACKING_PATH = path.join(LEAD_OPS_PATH, 'tracking');

function sanitizeForLog(input) {
  return String(input ?? '').replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ').slice(0, 200);
}

// RFC 4180-compliant CSV line parser
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSV(content) {
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = parseCSVLine(lines[0]);
  return lines.slice(1).map(line => {
    const values = parseCSVLine(line);
    return headers.reduce((obj, h, i) => {
      obj[h] = values[i] !== undefined ? values[i] : '';
      return obj;
    }, {});
  }).filter(row => Object.values(row).some(v => v !== ''));
}

function parseTSV(content) {
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split('\t').map(h => h.trim());
  return lines.slice(1).map(line => {
    const values = line.split('\t').map(v => v.trim());
    return headers.reduce((obj, h, i) => {
      obj[h] = values[i] !== undefined ? values[i] : '';
      return obj;
    }, {});
  }).filter(row => Object.values(row).some(v => v !== ''));
}

// In-memory lead-ops state
let leadsState = {
  qualified: [],
  outreach: [],
  ghlExport: [],
  callerNotesRaw: '',
  qaReportRaw: '',
  results: [],
  tierCounts: { HOT: 0, WARM: 0, COLD: 0, DISQUALIFY: 0 },
  totalLeads: 0,
  pipelineStatus: {
    leads_processed: { exists: false, count: 0, lastModified: null },
    leads_qualified: { exists: false, count: 0, lastModified: null },
    outreach_sequences: { exists: false, count: 0, lastModified: null },
    caller_notes: { exists: false, lastModified: null },
    ghl_export: { exists: false, count: 0, lastModified: null },
    qa_report: { exists: false, lastModified: null }
  },
  lastUpdated: null
};

async function loadLeadsQualified() {
  try {
    const filePath = path.join(PROCESSED_PATH, 'leads_qualified.csv');
    const content = await fs.readFile(filePath, 'utf8');
    const rows = parseCSV(content);
    const stat = await fs.stat(filePath);

    leadsState.qualified = rows;
    leadsState.totalLeads = rows.length;
    leadsState.tierCounts = { HOT: 0, WARM: 0, COLD: 0, DISQUALIFY: 0 };
    rows.forEach(r => {
      const tier = (r.tier || '').toUpperCase();
      if (tier in leadsState.tierCounts) leadsState.tierCounts[tier]++;
    });
    leadsState.pipelineStatus.leads_qualified = {
      exists: true,
      count: rows.length,
      lastModified: stat.mtime.toISOString()
    };
    leadsState.lastUpdated = new Date().toISOString();
    console.log(`Loaded ${rows.length} qualified leads`);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Error loading leads_qualified.csv:', err.message);
    leadsState.pipelineStatus.leads_qualified = { exists: false, count: 0, lastModified: null };
  }
}

async function loadLeadsProcessed() {
  try {
    const filePath = path.join(PROCESSED_PATH, 'leads_processed.csv');
    const content = await fs.readFile(filePath, 'utf8');
    const rows = parseCSV(content);
    const stat = await fs.stat(filePath);
    leadsState.pipelineStatus.leads_processed = {
      exists: true,
      count: rows.length,
      lastModified: stat.mtime.toISOString()
    };
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Error loading leads_processed.csv:', err.message);
    leadsState.pipelineStatus.leads_processed = { exists: false, count: 0, lastModified: null };
  }
}

async function loadOutreach() {
  try {
    const filePath = path.join(PROCESSED_PATH, 'outreach_sequences.csv');
    const content = await fs.readFile(filePath, 'utf8');
    const rows = parseCSV(content);
    const stat = await fs.stat(filePath);
    leadsState.outreach = rows;
    leadsState.pipelineStatus.outreach_sequences = {
      exists: true,
      count: rows.length,
      lastModified: stat.mtime.toISOString()
    };
    console.log(`Loaded ${rows.length} outreach sequences`);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Error loading outreach_sequences.csv:', err.message);
    leadsState.pipelineStatus.outreach_sequences = { exists: false, count: 0, lastModified: null };
  }
}

async function loadGHLExport() {
  try {
    const filePath = path.join(PROCESSED_PATH, 'ghl_import_ready.csv');
    const content = await fs.readFile(filePath, 'utf8');
    const rows = parseCSV(content);
    const stat = await fs.stat(filePath);
    leadsState.ghlExport = rows;
    leadsState.pipelineStatus.ghl_export = {
      exists: true,
      count: rows.length,
      lastModified: stat.mtime.toISOString()
    };
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Error loading ghl_import_ready.csv:', err.message);
    leadsState.pipelineStatus.ghl_export = { exists: false, count: 0, lastModified: null };
  }
}

async function loadCallerNotes() {
  try {
    const filePath = path.join(PROCESSED_PATH, 'caller_notes.md');
    const content = await fs.readFile(filePath, 'utf8');
    const stat = await fs.stat(filePath);
    leadsState.callerNotesRaw = content;
    leadsState.pipelineStatus.caller_notes = {
      exists: true,
      lastModified: stat.mtime.toISOString()
    };
    console.log('Loaded caller_notes.md');
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Error loading caller_notes.md:', err.message);
    leadsState.pipelineStatus.caller_notes = { exists: false, lastModified: null };
  }
}

async function loadQAReport() {
  try {
    const filePath = path.join(PROCESSED_PATH, 'qa_report.md');
    const content = await fs.readFile(filePath, 'utf8');
    const stat = await fs.stat(filePath);
    leadsState.qaReportRaw = content;
    leadsState.pipelineStatus.qa_report = {
      exists: true,
      lastModified: stat.mtime.toISOString()
    };
    console.log('Loaded qa_report.md');
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Error loading qa_report.md:', err.message);
    leadsState.pipelineStatus.qa_report = { exists: false, lastModified: null };
  }
}

async function loadResults() {
  try {
    const filePath = path.join(TRACKING_PATH, 'results.tsv');
    const content = await fs.readFile(filePath, 'utf8');
    const rows = parseTSV(content);
    leadsState.results = rows;
    console.log(`Loaded ${rows.length} result rows`);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Error loading results.tsv:', err.message);
    leadsState.results = [];
  }
}

async function loadAllData() {
  await Promise.all([
    loadLeadsQualified(),
    loadLeadsProcessed(),
    loadOutreach(),
    loadGHLExport(),
    loadCallerNotes(),
    loadQAReport(),
    loadResults()
  ]);
}

// Connected WebSocket clients
const clients = new Set();

function broadcast(data) {
  const message = JSON.stringify(data);
  const dead = new Set();
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      try { client.send(message); }
      catch (e) { dead.add(client); }
    } else {
      dead.add(client);
    }
  });
  dead.forEach(c => clients.delete(c));
}

function buildInitialData() {
  return {
    type: 'initial_data',
    qualified: leadsState.qualified,
    outreach: leadsState.outreach,
    ghlExport: leadsState.ghlExport,
    callerNotesRaw: leadsState.callerNotesRaw,
    qaReportRaw: leadsState.qaReportRaw,
    results: leadsState.results,
    tierCounts: leadsState.tierCounts,
    totalLeads: leadsState.totalLeads,
    pipelineStatus: leadsState.pipelineStatus,
    lastUpdated: leadsState.lastUpdated
  };
}

// WebSocket connection handler
wss.on('connection', (ws, req) => {
  // Token auth check for WS
  const urlParams = new URLSearchParams(req.url.replace('/?', '').replace('/', ''));
  const token = urlParams.get('token');
  const tokenBuffer = Buffer.from(token || '');
  const expectedBuffer = Buffer.from(authToken);
  const valid = tokenBuffer.length > 0 &&
    tokenBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(tokenBuffer, expectedBuffer);

  if (!valid) {
    ws.close(4001, 'Unauthorized');
    return;
  }

  clients.add(ws);
  console.log(`WS client connected (${clients.size} total)`);

  // Send current state immediately
  try {
    ws.send(JSON.stringify(buildInitialData()));
  } catch (e) {
    console.error('Error sending initial data:', e.message);
  }

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`WS client disconnected (${clients.size} remaining)`);
  });

  ws.on('error', (err) => {
    console.error('WS error:', err.message);
    clients.delete(ws);
  });
});

// File watcher
let processedWatcher = null;
let trackingWatcher = null;

async function startWatchers() {
  try {
    await fs.access(PROCESSED_PATH);
    processedWatcher = chokidar.watch(PROCESSED_PATH, {
      ...config.WATCH_CONFIG,
      ignoreInitial: true
    });

    processedWatcher.on('change', async (changedPath) => {
      const file = path.basename(changedPath);
      console.log(`File changed: ${sanitizeForLog(file)}`);

      if (file === 'leads_qualified.csv') {
        await loadLeadsQualified();
        broadcast({
          type: 'leads_update',
          qualified: leadsState.qualified,
          tierCounts: leadsState.tierCounts,
          totalLeads: leadsState.totalLeads,
          pipelineStatus: leadsState.pipelineStatus,
          lastUpdated: leadsState.lastUpdated
        });
      } else if (file === 'leads_processed.csv') {
        await loadLeadsProcessed();
        broadcast({ type: 'pipeline_update', pipelineStatus: leadsState.pipelineStatus });
      } else if (file === 'outreach_sequences.csv') {
        await loadOutreach();
        broadcast({ type: 'outreach_update', outreach: leadsState.outreach, pipelineStatus: leadsState.pipelineStatus });
      } else if (file === 'ghl_import_ready.csv') {
        await loadGHLExport();
        broadcast({ type: 'ghl_update', ghlExport: leadsState.ghlExport, pipelineStatus: leadsState.pipelineStatus });
      } else if (file === 'caller_notes.md') {
        await loadCallerNotes();
        broadcast({ type: 'caller_notes_update', callerNotesRaw: leadsState.callerNotesRaw, pipelineStatus: leadsState.pipelineStatus });
      } else if (file === 'qa_report.md') {
        await loadQAReport();
        broadcast({ type: 'qa_report_update', qaReportRaw: leadsState.qaReportRaw, pipelineStatus: leadsState.pipelineStatus });
      }
    });

    processedWatcher.on('add', async (addedPath) => {
      const file = path.basename(addedPath);
      console.log(`New file: ${sanitizeForLog(file)}`);
      await loadAllData();
      broadcast(buildInitialData());
    });

    console.log(`Watching: ${PROCESSED_PATH}`);
  } catch (e) {
    console.warn(`processed/ directory not found at ${PROCESSED_PATH} — watcher not started. Drop CSV files there to activate.`);
  }

  try {
    await fs.access(TRACKING_PATH);
    trackingWatcher = chokidar.watch(path.join(TRACKING_PATH, 'results.tsv'), {
      ...config.WATCH_CONFIG,
      ignoreInitial: true
    });
    trackingWatcher.on('change', async () => {
      await loadResults();
      broadcast({ type: 'results_update', results: leadsState.results });
    });
    console.log(`Watching: ${TRACKING_PATH}/results.tsv`);
  } catch (e) {
    console.warn(`tracking/ directory not found at ${TRACKING_PATH}`);
  }
}

// ============================================================
// REST API ENDPOINTS
// ============================================================

app.get('/api/stats', (req, res) => {
  res.json({
    totalLeads: leadsState.totalLeads,
    tierCounts: leadsState.tierCounts,
    pipelineStatus: leadsState.pipelineStatus,
    outreachCount: leadsState.outreach.length,
    resultsCount: leadsState.results.length,
    lastUpdated: leadsState.lastUpdated
  });
});

app.get('/api/leads', (req, res) => {
  let leads = leadsState.qualified;

  const { tier, city, q } = req.query;
  if (tier && tier !== 'ALL') {
    leads = leads.filter(l => (l.tier || '').toUpperCase() === tier.toUpperCase());
  }
  if (city) {
    leads = leads.filter(l => (l.city || '').toLowerCase().includes(city.toLowerCase()));
  }
  if (q) {
    const query = q.toLowerCase();
    leads = leads.filter(l =>
      (l.business_name || '').toLowerCase().includes(query) ||
      (l.city || '').toLowerCase().includes(query) ||
      (l.phone || '').includes(query)
    );
  }

  res.json({ leads, total: leads.length });
});

app.get('/api/leads/hot', (req, res) => {
  const hot = leadsState.qualified.filter(l => (l.tier || '').toUpperCase() === 'HOT');
  // Join with outreach data for SMS sequences
  const enriched = hot.map(lead => {
    const outreach = leadsState.outreach.find(o => o.phone === lead.phone || o.business_name === lead.business_name);
    const ghl = leadsState.ghlExport.find(g => g.phone === lead.phone || g.business_name === lead.business_name);
    return { ...lead, outreach: outreach || null, ghl: ghl || null };
  });
  res.json({ leads: enriched, total: enriched.length });
});

app.get('/api/outreach', (req, res) => {
  let sequences = leadsState.outreach;
  const { tier } = req.query;
  if (tier && tier !== 'ALL') {
    sequences = sequences.filter(s => (s.tier || '').toUpperCase() === tier.toUpperCase());
  }
  res.json({ sequences, total: sequences.length });
});

app.get('/api/caller-notes', (req, res) => {
  res.json({ raw: leadsState.callerNotesRaw, exists: leadsState.pipelineStatus.caller_notes.exists });
});

app.get('/api/qa-report', (req, res) => {
  res.json({ raw: leadsState.qaReportRaw, exists: leadsState.pipelineStatus.qa_report.exists });
});

app.get('/api/results', (req, res) => {
  res.json({ results: leadsState.results, total: leadsState.results.length });
});

app.get('/api/pipeline', (req, res) => {
  res.json({
    stages: [
      { id: 'scout', label: 'Agent 1: Scout', description: 'Cleans & standardizes raw CSV', file: 'leads_processed.csv', ...leadsState.pipelineStatus.leads_processed },
      { id: 'qualifier', label: 'Agent 2: Qualifier', description: 'Scores 6 channels, assigns tiers', file: 'leads_qualified.csv', ...leadsState.pipelineStatus.leads_qualified },
      { id: 'writer', label: 'Agent 3: Writer', description: 'Writes SMS sequences & caller notes', file: 'outreach_sequences.csv', ...leadsState.pipelineStatus.outreach_sequences },
      { id: 'qa', label: 'Agent 4: QA + Export', description: 'Reviews, flags, exports to GHL', file: 'ghl_import_ready.csv', ...leadsState.pipelineStatus.ghl_export }
    ]
  });
});

// REST fallback for WS stale recovery
app.get('/api/all', (req, res) => {
  res.json({
    qualified: leadsState.qualified,
    outreach: leadsState.outreach,
    tierCounts: leadsState.tierCounts,
    totalLeads: leadsState.totalLeads,
    pipelineStatus: leadsState.pipelineStatus,
    results: leadsState.results,
    lastUpdated: leadsState.lastUpdated
  });
});

// SPA fallback
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Boot
const PORT = config.PORT || 3001;
server.listen(PORT, async () => {
  console.log(`\nLeadOps Dashboard running at http://localhost:${PORT}`);
  console.log(`Watching: ${LEAD_OPS_PATH}`);
  await loadAllData();
  await startWatchers();
  console.log('Data loaded. Ready.\n');
});

process.on('SIGTERM', () => {
  if (processedWatcher) processedWatcher.close();
  if (trackingWatcher) trackingWatcher.close();
  server.close(() => process.exit(0));
});
