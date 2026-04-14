import React, { useState, useMemo } from 'react';
import { Copy, Check, MessageSquare, Search } from 'lucide-react';
import { TierBadge } from './TierBadge.jsx';

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };
  return (
    <button onClick={handleCopy} style={{
      display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px',
      background: copied ? 'rgba(74,222,128,0.1)' : 'rgba(255,255,255,0.05)',
      border: `1px solid ${copied ? 'rgba(74,222,128,0.3)' : 'rgba(255,255,255,0.1)'}`,
      borderRadius: '5px', cursor: 'pointer', fontSize: '11px',
      color: copied ? '#4ade80' : 'var(--text-muted)', transition: 'all 0.2s',
      flexShrink: 0
    }}>
      {copied ? <Check size={11} /> : <Copy size={11} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function SMSCard({ label, message, dayLabel }) {
  if (!message) return null;
  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid var(--border-color)',
      borderRadius: '10px',
      padding: '14px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.06)', padding: '2px 6px', borderRadius: '4px' }}>{dayLabel}</span>
        </div>
        <CopyButton text={message} />
      </div>
      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0, fontStyle: 'italic' }}>
        "{message}"
      </p>
    </div>
  );
}

export function OutreachViewer({ outreach }) {
  const [tierFilter, setTierFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    let items = outreach;
    if (tierFilter !== 'ALL') {
      items = items.filter(o => (o.tier || '').toUpperCase() === tierFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(o =>
        (o.business_name || '').toLowerCase().includes(q) ||
        (o.phone || '').includes(q)
      );
    }
    return items;
  }, [outreach, tierFilter, search]);

  const selected = filtered[selectedIndex] || null;
  // Reset selection when filter changes
  const handleFilter = (t) => { setTierFilter(t); setSelectedIndex(0); };

  if (outreach.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <MessageSquare size={32} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
        <p style={{ fontSize: '14px' }}>No outreach sequences yet. Run Agent 3 (Writer) on qualified leads.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', gap: '20px', height: 'calc(100vh - 200px)', minHeight: '500px' }}>
      {/* Left: sequence list */}
      <div style={{
        width: '260px',
        flexShrink: 0,
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{ padding: '12px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '4px' }}>
            {['ALL', 'HOT', 'WARM'].map(t => (
              <button key={t} onClick={() => handleFilter(t)} style={{
                flex: 1, padding: '4px', borderRadius: '6px', border: '1px solid',
                fontSize: '11px', fontWeight: 600, cursor: 'pointer',
                background: tierFilter === t ? 'rgba(249,115,22,0.15)' : 'transparent',
                borderColor: tierFilter === t ? 'rgba(249,115,22,0.4)' : 'var(--border-color)',
                color: tierFilter === t ? '#fb923c' : 'var(--text-muted)',
              }}>{t}</button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.04)', borderRadius: '7px', padding: '5px 8px' }}>
            <Search size={12} style={{ color: 'var(--text-muted)' }} />
            <input value={search} onChange={e => { setSearch(e.target.value); setSelectedIndex(0); }}
              placeholder="Search..." style={{ background: 'none', border: 'none', outline: 'none', fontSize: '12px', color: 'var(--text-primary)', width: '100%' }} />
          </div>
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {filtered.map((seq, i) => (
            <button key={`${seq.phone}-${i}`} onClick={() => setSelectedIndex(i)} style={{
              width: '100%', textAlign: 'left', padding: '10px 14px',
              background: selectedIndex === i ? 'rgba(249,115,22,0.08)' : 'transparent',
              border: 'none',
              borderBottom: '1px solid var(--border-color)',
              borderLeft: `3px solid ${selectedIndex === i ? '#fb923c' : 'transparent'}`,
              cursor: 'pointer',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '3px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-heading)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {seq.business_name || '—'}
                </span>
                <TierBadge tier={seq.tier} />
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{seq.phone}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Right: sequence detail */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {selected ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '18px', boxShadow: 'var(--card-shadow)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-heading)', margin: 0 }}>{selected.business_name}</h2>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '3px 0 0', fontFamily: 'monospace' }}>{selected.phone}</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <TierBadge tier={selected.tier} size="lg" />
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Setter: {selected.setter_name || '—'}</span>
                </div>
              </div>
              {selected.specific_observation_used && (
                <div style={{ marginTop: '14px', padding: '10px 14px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.15)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#fb923c', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Observation Used</span>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0', fontStyle: 'italic' }}>"{selected.specific_observation_used}"</p>
                </div>
              )}
            </div>

            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px', boxShadow: 'var(--card-shadow)' }}>
              <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>4-Message Sequence</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <SMSCard label="Message 1" message={selected.msg1} dayLabel="Day 0 — Send immediately" />
                <SMSCard label="Message 2" message={selected.msg2} dayLabel="Day 2 — No reply" />
                <SMSCard label="Message 3" message={selected.msg3} dayLabel="Day 5 — Still no reply" />
                <SMSCard label="Message 4" message={selected.msg4} dayLabel="Day 9 — Final follow-up" />
              </div>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
            Select a lead to view their sequence
          </div>
        )}
      </div>
    </div>
  );
}
