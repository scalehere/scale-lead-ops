import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { TrendingUp } from 'lucide-react';

function StatCard({ label, value, color, suffix = '' }) {
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: '10px', padding: '16px', textAlign: 'center'
    }}>
      <div style={{ fontSize: '24px', fontWeight: 700, color }}>{value}{suffix}</div>
      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>{label}</div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: '8px', padding: '10px 14px', fontSize: '12px'
    }}>
      <p style={{ color: 'var(--text-heading)', fontWeight: 600, marginBottom: '6px' }}>{label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.color, margin: '2px 0' }}>
          {p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}%
        </p>
      ))}
    </div>
  );
};

export function ResultsPanel({ results }) {
  if (results.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <TrendingUp size={32} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
        <p style={{ fontSize: '14px', marginBottom: '10px' }}>No batch results tracked yet.</p>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '400px', margin: '0 auto' }}>
          After each batch closes, add a row to <code style={{ background: 'rgba(255,255,255,0.06)', padding: '1px 5px', borderRadius: '3px' }}>scale-lead-ops/tracking/results.tsv</code> with: batch_date, hot_leads, hot_reply_rate, hot_booking_rate, hot_close_rate, niche, notes.
        </p>
      </div>
    );
  }

  const chartData = results.map(r => ({
    date: r.batch_date || r.date || '—',
    reply: parseFloat(r.hot_reply_rate) || 0,
    booking: parseFloat(r.hot_booking_rate) || 0,
    close: parseFloat(r.hot_close_rate) || 0,
    hot: parseInt(r.hot_leads, 10) || 0,
  }));

  const latest = chartData[chartData.length - 1] || {};
  const avgClose = chartData.length > 0
    ? (chartData.reduce((s, r) => s + r.close, 0) / chartData.length).toFixed(1)
    : 0;
  const totalHot = chartData.reduce((s, r) => s + r.hot, 0);
  const avgReply = chartData.length > 0
    ? (chartData.reduce((s, r) => s + r.reply, 0) / chartData.length).toFixed(1)
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '14px' }}>
        <StatCard label="Batches Tracked" value={results.length} color="var(--text-heading)" />
        <StatCard label="Total HOT Leads" value={totalHot} color="#f87171" />
        <StatCard label="Avg Reply Rate" value={avgReply} color="#fb923c" suffix="%" />
        <StatCard label="Avg Close Rate" value={avgClose} color="#4ade80" suffix="%" />
        <StatCard label="Latest Close Rate" value={latest.close?.toFixed(1) ?? '—'} color="#a78bfa" suffix={latest.close !== undefined ? '%' : ''} />
      </div>

      {/* Chart */}
      <div style={{
        background: 'var(--bg-card)', border: '1px solid var(--border-color)',
        borderRadius: '12px', padding: '20px', boxShadow: 'var(--card-shadow)'
      }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '20px' }}>
          HOT Lead Performance Over Time
        </h3>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} unit="%" />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px', color: 'var(--text-muted)' }} />
            <Line type="monotone" dataKey="reply" name="Reply Rate" stroke="#fb923c" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
            <Line type="monotone" dataKey="booking" name="Booking Rate" stroke="#60a5fa" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
            <Line type="monotone" dataKey="close" name="Close Rate" stroke="#4ade80" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Raw table */}
      <div style={{
        background: 'var(--bg-card)', border: '1px solid var(--border-color)',
        borderRadius: '12px', overflow: 'hidden', boxShadow: 'var(--card-shadow)'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)' }}>
                {['Date', 'HOT Leads', 'Reply %', 'Booking %', 'Close %', 'Niche', 'Notes'].map(h => (
                  <th key={h} style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '10px 16px', fontSize: '12px', color: 'var(--text-heading)', fontWeight: 500 }}>{r.batch_date || r.date || '—'}</td>
                  <td style={{ padding: '10px 16px', fontSize: '12px', color: '#f87171', fontWeight: 600 }}>{r.hot_leads}</td>
                  <td style={{ padding: '10px 16px', fontSize: '12px', color: '#fb923c' }}>{r.hot_reply_rate}%</td>
                  <td style={{ padding: '10px 16px', fontSize: '12px', color: '#60a5fa' }}>{r.hot_booking_rate}%</td>
                  <td style={{ padding: '10px 16px', fontSize: '12px', color: '#4ade80', fontWeight: 600 }}>{r.hot_close_rate}%</td>
                  <td style={{ padding: '10px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>{r.niche || '—'}</td>
                  <td style={{ padding: '10px 16px', fontSize: '11px', color: 'var(--text-muted)', maxWidth: '200px' }}>{r.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
