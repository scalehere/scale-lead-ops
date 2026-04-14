import React from 'react';

const TIER_CONFIG = {
  HOT: { bg: 'rgba(239,68,68,0.15)', border: 'rgba(239,68,68,0.4)', color: '#f87171', label: 'HOT' },
  WARM: { bg: 'rgba(249,115,22,0.15)', border: 'rgba(249,115,22,0.4)', color: '#fb923c', label: 'WARM' },
  COLD: { bg: 'rgba(59,130,246,0.15)', border: 'rgba(59,130,246,0.4)', color: '#60a5fa', label: 'COLD' },
  DISQUALIFY: { bg: 'rgba(107,114,128,0.15)', border: 'rgba(107,114,128,0.4)', color: '#9ca3af', label: 'DQ' },
};

export function TierBadge({ tier, size = 'sm' }) {
  const t = (tier || '').toUpperCase();
  const cfg = TIER_CONFIG[t] || { bg: 'rgba(107,114,128,0.1)', border: 'rgba(107,114,128,0.3)', color: '#9ca3af', label: tier || '?' };
  const padding = size === 'lg' ? '4px 12px' : '2px 8px';
  const fontSize = size === 'lg' ? '13px' : '11px';

  return (
    <span style={{
      background: cfg.bg,
      border: `1px solid ${cfg.border}`,
      color: cfg.color,
      padding,
      fontSize,
      fontWeight: 700,
      borderRadius: '6px',
      letterSpacing: '0.05em',
      whiteSpace: 'nowrap',
      display: 'inline-block',
    }}>
      {cfg.label}
    </span>
  );
}
