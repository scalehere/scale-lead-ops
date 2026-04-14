import React, { useState, useMemo } from 'react';
import { Search, ChevronDown, ChevronUp, Copy, Check } from 'lucide-react';
import { TierBadge } from './TierBadge.jsx';
import { ChannelScoreBar } from './ChannelScoreBar.jsx';

const TIERS = ['ALL', 'HOT', 'WARM', 'COLD', 'DISQUALIFY'];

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
    <button onClick={handleCopy} title="Copy" style={{
      background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px',
      color: copied ? '#4ade80' : 'var(--text-muted)', display: 'inline-flex', alignItems: 'center'
    }}>
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}

function LeadRow({ lead, outreach }) {
  const [expanded, setExpanded] = useState(false);
  const totalScore = parseInt(lead.total_score || 0, 10);

  return (
    <>
      <tr
        onClick={() => setExpanded(e => !e)}
        style={{
          cursor: 'pointer',
          borderBottom: '1px solid var(--border-color)',
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
      >
        <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--text-heading)', fontWeight: 500 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {expanded ? <ChevronUp size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} /> : <ChevronDown size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
            {lead.business_name || '—'}
          </div>
        </td>
        <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            {lead.phone || '—'}
            {lead.phone && <CopyButton text={lead.phone} />}
          </div>
        </td>
        <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>{lead.city || '—'}</td>
        <td style={{ padding: '12px 16px' }}><TierBadge tier={lead.tier} /></td>
        <td style={{ padding: '12px 16px', textAlign: 'center' }}>
          <span style={{
            fontSize: '13px',
            fontWeight: 700,
            color: totalScore <= 18 ? '#f87171' : totalScore <= 30 ? '#fb923c' : '#60a5fa'
          }}>
            {totalScore}
          </span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>/46</span>
        </td>
        <td style={{ padding: '12px 16px', minWidth: '180px' }}>
          <ChannelScoreBar lead={lead} compact />
        </td>
      </tr>
      {expanded && (
        <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
          <td colSpan={6} style={{ padding: '0 16px 16px 42px', background: 'rgba(255,255,255,0.02)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', paddingTop: '12px' }}>
              {lead.score_notes && (
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Score Notes</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{lead.score_notes}</p>
                </div>
              )}
              {lead.hot_flags && (
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: '#f87171', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>HOT Flags</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{lead.hot_flags}</p>
                </div>
              )}
              {lead.disqualify_flags && (
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: '#9ca3af', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>DQ Flags</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{lead.disqualify_flags}</p>
                </div>
              )}
              {outreach && (
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Message 1 Preview</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.6 }}>"{outreach.msg1}"</p>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function LeadBrowser({ qualified, outreach }) {
  const [tierFilter, setTierFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState('total_score');
  const [sortAsc, setSortAsc] = useState(true);

  const outreachByPhone = useMemo(() => {
    const map = {};
    outreach.forEach(o => { if (o.phone) map[o.phone] = o; });
    return map;
  }, [outreach]);

  const filtered = useMemo(() => {
    let leads = qualified;
    if (tierFilter !== 'ALL') {
      leads = leads.filter(l => (l.tier || '').toUpperCase() === tierFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      leads = leads.filter(l =>
        (l.business_name || '').toLowerCase().includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.phone || '').includes(q)
      );
    }
    return [...leads].sort((a, b) => {
      let aVal = a[sortField] || '';
      let bVal = b[sortField] || '';
      if (sortField === 'total_score') {
        aVal = parseInt(aVal, 10) || 0;
        bVal = parseInt(bVal, 10) || 0;
      }
      if (aVal < bVal) return sortAsc ? -1 : 1;
      if (aVal > bVal) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [qualified, tierFilter, search, sortField, sortAsc]);

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(a => !a);
    else { setSortField(field); setSortAsc(true); }
  };

  const SortHeader = ({ field, label }) => (
    <th
      onClick={() => handleSort(field)}
      style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', userSelect: 'none', textAlign: 'left' }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        {label}
        {sortField === field && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
      </span>
    </th>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Filters */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '8px 12px', flex: 1, minWidth: '200px' }}>
          <Search size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search business, phone, city..."
            style={{ background: 'none', border: 'none', outline: 'none', fontSize: '13px', color: 'var(--text-primary)', width: '100%' }}
          />
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {TIERS.map(t => (
            <button
              key={t}
              onClick={() => setTierFilter(t)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s',
                background: tierFilter === t ? 'rgba(249,115,22,0.15)' : 'var(--bg-card)',
                borderColor: tierFilter === t ? 'rgba(249,115,22,0.4)' : 'var(--border-color)',
                color: tierFilter === t ? '#fb923c' : 'var(--text-muted)',
              }}
            >
              {t === 'DISQUALIFY' ? 'DQ' : t}
              {t !== 'ALL' && ` (${qualified.filter(l => (l.tier || '').toUpperCase() === t).length})`}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden', boxShadow: 'var(--card-shadow)' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)' }}>
                <SortHeader field="business_name" label="Business" />
                <SortHeader field="phone" label="Phone" />
                <SortHeader field="city" label="City" />
                <SortHeader field="tier" label="Tier" />
                <SortHeader field="total_score" label="Score" />
                <th style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left' }}>Channels</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>No leads found</td></tr>
              ) : (
                filtered.map((lead, i) => (
                  <LeadRow key={`${lead.phone}-${i}`} lead={lead} outreach={outreachByPhone[lead.phone]} />
                ))
              )}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border-color)', fontSize: '12px', color: 'var(--text-muted)' }}>
          Showing {filtered.length} of {qualified.length} leads
        </div>
      </div>
    </div>
  );
}
