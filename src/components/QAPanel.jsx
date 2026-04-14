import React from 'react';
import { AlertTriangle, CheckCircle2, FileText } from 'lucide-react';

function MarkdownSection({ content }) {
  if (!content) return null;

  // Simple markdown-like renderer: bold, headers, and flag highlighting
  const lines = content.split('\n');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      {lines.map((line, i) => {
        const trimmed = line.trim();

        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={i} style={{
              fontSize: '14px', fontWeight: 700, color: 'var(--text-heading)',
              marginTop: '20px', marginBottom: '8px', paddingBottom: '6px',
              borderBottom: '1px solid var(--border-color)'
            }}>
              {trimmed.replace(/^##\s*/, '')}
            </h3>
          );
        }

        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={i} style={{
              fontSize: '16px', fontWeight: 700, color: 'var(--text-heading)',
              marginBottom: '12px'
            }}>
              {trimmed.replace(/^#\s*/, '')}
            </h2>
          );
        }

        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} style={{
              fontSize: '13px', fontWeight: 600, color: '#fb923c',
              marginTop: '14px', marginBottom: '6px'
            }}>
              {trimmed.replace(/^###\s*/, '')}
            </h4>
          );
        }

        const isFail = /FAIL|FLAG|ERROR|VIOLATION|ISSUE/i.test(trimmed);
        const isPass = /PASS|APPROVED|OK|CLEAR/i.test(trimmed) && !isFail;
        const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ');
        const isNumbered = /^\d+\./.test(trimmed);

        if (!trimmed) return <div key={i} style={{ height: '6px' }} />;

        const color = isFail ? '#f87171' : isPass ? '#4ade80' : 'var(--text-secondary)';
        const leftBorder = isFail ? '2px solid #f87171' : isPass ? '2px solid rgba(74,222,128,0.3)' : 'none';

        return (
          <p key={i} style={{
            fontSize: '13px',
            color,
            lineHeight: 1.65,
            margin: 0,
            paddingLeft: (isBullet || isNumbered) ? '16px' : isFail || isPass ? '12px' : '0',
            borderLeft: leftBorder,
            background: isFail ? 'rgba(248,113,113,0.04)' : 'transparent',
            padding: isFail ? '2px 8px 2px 12px' : isPass ? '1px 0 1px 12px' : '0',
            borderRadius: isFail ? '4px' : '0',
          }}>
            {/* Bold text between ** */}
            {trimmed.split(/\*\*(.+?)\*\*/).map((part, j) =>
              j % 2 === 1
                ? <strong key={j} style={{ color: isFail ? '#f87171' : 'var(--text-heading)' }}>{part}</strong>
                : part
            )}
          </p>
        );
      })}
    </div>
  );
}

export function QAPanel({ qaReportRaw, pipelineStatus }) {
  if (!pipelineStatus.qa_report?.exists || !qaReportRaw) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <FileText size={32} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
        <p style={{ fontSize: '14px' }}>No QA report yet. Run Agent 4 (QA + Export) to generate one.</p>
      </div>
    );
  }

  // Count flags and passes from raw text
  const failCount = (qaReportRaw.match(/FAIL|FLAG|ERROR|VIOLATION/gi) || []).length;
  const passCount = (qaReportRaw.match(/\bPASS\b|\bCLEAR\b|\bAPPROVED\b/gi) || []).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Summary bar */}
      <div style={{
        display: 'flex', gap: '16px', flexWrap: 'wrap',
        background: 'var(--bg-card)', border: '1px solid var(--border-color)',
        borderRadius: '12px', padding: '16px 20px', boxShadow: 'var(--card-shadow)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={16} style={{ color: '#4ade80' }} />
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            <strong style={{ color: '#4ade80' }}>{passCount}</strong> passes
          </span>
        </div>
        {failCount > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={16} style={{ color: '#f87171' }} />
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              <strong style={{ color: '#f87171' }}>{failCount}</strong> flags — review required
            </span>
          </div>
        )}
        <div style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--text-muted)' }}>
          Last modified: {pipelineStatus.qa_report?.lastModified
            ? new Date(pipelineStatus.qa_report.lastModified).toLocaleString()
            : '—'}
        </div>
      </div>

      {/* Report content */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: 'var(--card-shadow)',
        lineHeight: 1.6
      }}>
        <MarkdownSection content={qaReportRaw} />
      </div>
    </div>
  );
}
