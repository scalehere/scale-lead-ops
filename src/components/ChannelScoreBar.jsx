import React from 'react';

const CHANNELS = [
  { key: 'website_score', label: 'Website', max: 10 },
  { key: 'google_score', label: 'Google', max: 9 },
  { key: 'instagram_score', label: 'Instagram', max: 8 },
  { key: 'facebook_score', label: 'Facebook', max: 8 },
  { key: 'yelp_score', label: 'Yelp', max: 8 },
  { key: 'tiktok_score', label: 'TikTok', max: 3 },
];

function getBarColor(score, max) {
  const pct = score / max;
  if (pct <= 0.3) return '#4ade80'; // low score = good (weak presence)
  if (pct <= 0.6) return '#fb923c';
  return '#f87171'; // high score = strong presence (bad for us)
}

export function ChannelScoreBar({ lead, compact = false }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '3px' : '5px' }}>
      {CHANNELS.map(ch => {
        const score = parseInt(lead[ch.key] || 0, 10);
        const pct = (score / ch.max) * 100;
        const color = getBarColor(score, ch.max);
        return (
          <div key={ch.key} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              fontSize: compact ? '10px' : '11px',
              color: 'var(--text-muted)',
              width: compact ? '54px' : '66px',
              flexShrink: 0,
              textAlign: 'right'
            }}>
              {ch.label}
            </span>
            <div style={{
              flex: 1,
              background: 'rgba(255,255,255,0.06)',
              borderRadius: '3px',
              height: compact ? '5px' : '7px',
              overflow: 'hidden'
            }}>
              <div style={{
                width: `${pct}%`,
                height: '100%',
                background: color,
                borderRadius: '3px',
                transition: 'width 0.4s ease'
              }} />
            </div>
            <span style={{
              fontSize: compact ? '10px' : '11px',
              color: color,
              fontWeight: 600,
              width: '24px',
              textAlign: 'right',
              flexShrink: 0
            }}>
              {score}/{ch.max}
            </span>
          </div>
        );
      })}
    </div>
  );
}
