import React, { useState, useMemo } from 'react';
import { Phone, Copy, Check, ChevronDown, ChevronUp, Flame } from 'lucide-react';
import { ChannelScoreBar } from './ChannelScoreBar.jsx';

function CopyButton({ text, label = '' }) {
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
      display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 10px',
      background: copied ? 'rgba(74,222,128,0.1)' : 'rgba(255,255,255,0.05)',
      border: `1px solid ${copied ? 'rgba(74,222,128,0.3)' : 'rgba(255,255,255,0.1)'}`,
      borderRadius: '6px', cursor: 'pointer', fontSize: '12px',
      color: copied ? '#4ade80' : 'var(--text-muted)', transition: 'all 0.2s'
    }}>
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </button>
  );
}

function SMSBubble({ message, index }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Message {index}</div>
      <div style={{
        background: 'rgba(249,115,22,0.1)',
        border: '1px solid rgba(249,115,22,0.2)',
        borderRadius: '10px 10px 10px 3px',
        padding: '10px 14px',
        fontSize: '13px',
        color: 'var(--text-secondary)',
        lineHeight: 1.6,
        position: 'relative'
      }}>
        {message}
        <div style={{ position: 'absolute', top: '8px', right: '8px' }}>
          <CopyButton text={message} />
        </div>
      </div>
    </div>
  );
}

// Parse individual HOT lead from caller_notes.md
function parseCallerNotes(raw) {
  if (!raw) return [];
  const blocks = raw.split(/^(?=##\s)/m).filter(b => b.trim());
  return blocks
    .filter(b => !b.startsWith('# Caller Notes') && !b.startsWith('**Date'))
    .map(block => {
      const lines = block.trim().split('\n');
      const titleLine = lines[0].replace(/^##\s*/, '').trim();
      // Parse: "Business Name — Niche — City"
      const parts = titleLine.split('—').map(p => p.trim());
      const meta = {};
      // Look for Phone: and Tier: lines
      lines.forEach(l => {
        const phoneMatch = l.match(/Phone:\s*([^\|]+)/i);
        const tierMatch = l.match(/Tier:\s*(\w+)/i);
        const scoreMatch = l.match(/Score:\s*(\d+)/i);
        if (phoneMatch) meta.phone = phoneMatch[1].trim();
        if (tierMatch) meta.tier = tierMatch[1].trim();
        if (scoreMatch) meta.score = parseInt(scoreMatch[1], 10);
      });

      // Extract labelled sections
      const sections = {};
      const sectionLabels = ['WEAKEST CHANNEL', 'WHAT THEY\'VE TRIED', 'REVENUE LEAKAGE', 'BEST OPENER', 'LIKELY OBJECTION'];
      sectionLabels.forEach(label => {
        const re = new RegExp(`\\*\\*${label}:\\*\\*\\s*(.+?)(?=\\*\\*[A-Z]|$)`, 's');
        const m = block.match(re);
        if (m) sections[label] = m[1].trim();
      });

      return {
        title: titleLine,
        businessName: parts[0] || titleLine,
        niche: parts[1],
        city: parts[2],
        raw: block,
        ...meta,
        sections
      };
    })
    .filter(n => n.title && n.businessName);
}

export function HotLeadsPanel({ qualified, outreach, callerNotesRaw }) {
  const [expandedIndex, setExpandedIndex] = useState(0);

  const hotLeads = useMemo(() =>
    qualified.filter(l => (l.tier || '').toUpperCase() === 'HOT'),
    [qualified]
  );

  const notes = useMemo(() => parseCallerNotes(callerNotesRaw), [callerNotesRaw]);

  const enriched = useMemo(() => {
    return hotLeads.map(lead => {
      const note = notes.find(n =>
        n.phone === lead.phone ||
        (n.businessName || '').toLowerCase() === (lead.business_name || '').toLowerCase()
      );
      const seq = outreach.find(o => o.phone === lead.phone || o.business_name === lead.business_name);
      return { ...lead, note, seq };
    });
  }, [hotLeads, notes, outreach]);

  if (hotLeads.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <Flame size={32} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
        <p style={{ fontSize: '14px' }}>No HOT leads yet. Run the qualification pipeline first.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', gap: '20px', height: 'calc(100vh - 200px)', minHeight: '500px' }}>
      {/* Left: lead list */}
      <div style={{
        width: '280px',
        flexShrink: 0,
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-color)', fontSize: '12px', fontWeight: 600, color: '#f87171' }}>
          {hotLeads.length} HOT LEADS
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {enriched.map((lead, i) => (
            <button
              key={lead.phone || i}
              onClick={() => setExpandedIndex(i)}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '12px 16px',
                background: expandedIndex === i ? 'rgba(248,113,113,0.08)' : 'transparent',
                border: 'none',
                borderBottom: '1px solid var(--border-color)',
                borderLeft: `3px solid ${expandedIndex === i ? '#f87171' : 'transparent'}`,
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '3px' }}>
                {lead.business_name || 'Unknown'}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{lead.city?.split(',')[0]}</span>
                <span style={{ fontSize: '11px', color: '#f87171', fontWeight: 700 }}>{lead.total_score}/46</span>
              </div>
              {lead.phone && (
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px', fontFamily: 'monospace' }}>
                  {lead.phone}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Right: detail */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {enriched[expandedIndex] && (() => {
          const lead = enriched[expandedIndex];
          return (
            <>
              {/* Header */}
              <div style={{
                background: 'var(--bg-card)',
                border: '1px solid rgba(248,113,113,0.3)',
                borderRadius: '12px',
                padding: '20px',
                boxShadow: 'var(--card-shadow)'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-heading)', margin: 0 }}>
                      {lead.business_name}
                    </h2>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
                      {lead.city} {lead.note?.niche && `· ${lead.note.niche}`}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    {lead.phone && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)', borderRadius: '8px', padding: '6px 12px' }}>
                        <Phone size={14} style={{ color: '#4ade80' }} />
                        <span style={{ fontSize: '13px', color: '#4ade80', fontFamily: 'monospace' }}>{lead.phone}</span>
                        <CopyButton text={lead.phone} />
                      </div>
                    )}
                    <div style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '8px', padding: '6px 12px', fontSize: '13px', fontWeight: 700, color: '#f87171' }}>
                      Score: {lead.total_score}/46
                    </div>
                  </div>
                </div>
              </div>

              {/* Caller notes */}
              {lead.note && Object.keys(lead.note.sections || {}).length > 0 && (
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '20px',
                  boxShadow: 'var(--card-shadow)'
                }}>
                  <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Caller Notes</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {Object.entries(lead.note.sections).map(([label, content]) => (
                      <div key={label}>
                        <div style={{ fontSize: '11px', fontWeight: 700, color: label === 'BEST OPENER' ? '#fb923c' : label === 'REVENUE LEAKAGE' ? '#f87171' : 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>
                          {label}
                        </div>
                        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Channel scores */}
              <div style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '20px',
                boxShadow: 'var(--card-shadow)'
              }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Channel Scores (lower = weaker presence)</h3>
                <ChannelScoreBar lead={lead} />
              </div>

              {/* SMS sequences */}
              {lead.seq && (
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '20px',
                  boxShadow: 'var(--card-shadow)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>SMS Sequence</h3>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Setter: {lead.seq.setter_name || 'Sarah'}</span>
                  </div>
                  {lead.seq.specific_observation_used && (
                    <div style={{ marginBottom: '16px', padding: '10px 14px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.15)', borderRadius: '8px', fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      Observation used: "{lead.seq.specific_observation_used}"
                    </div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    {[1, 2, 3, 4].map(n => lead.seq[`msg${n}`] && (
                      <SMSBubble key={n} message={lead.seq[`msg${n}`]} index={n} />
                    ))}
                  </div>
                </div>
              )}
            </>
          );
        })()}
      </div>
    </div>
  );
}
