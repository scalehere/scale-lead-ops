import React from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { Flame, Thermometer, Snowflake, XCircle, CheckCircle2, Clock, AlertCircle } from 'lucide-react';

const TIER_COLORS = { HOT: '#f87171', WARM: '#fb923c', COLD: '#60a5fa', DISQUALIFY: '#9ca3af' };

function StatCard({ icon: Icon, label, value, color, sub }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-color)',
      borderRadius: '12px',
      padding: '20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      boxShadow: 'var(--card-shadow)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{
          background: `${color}22`,
          border: `1px solid ${color}44`,
          borderRadius: '8px',
          padding: '8px',
          display: 'flex'
        }}>
          <Icon size={18} style={{ color }} />
        </div>
        <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{label}</span>
      </div>
      <div style={{ fontSize: '32px', fontWeight: 700, color: 'var(--text-heading)' }}>{value}</div>
      {sub && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{sub}</div>}
    </div>
  );
}

function PipelineStage({ stage, index }) {
  const statusColor = stage.exists ? '#4ade80' : '#6b7280';
  const statusIcon = stage.exists ? <CheckCircle2 size={14} /> : <Clock size={14} />;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '14px',
      padding: '14px 18px',
      background: stage.exists ? 'rgba(74,222,128,0.05)' : 'rgba(255,255,255,0.02)',
      border: `1px solid ${stage.exists ? 'rgba(74,222,128,0.2)' : 'var(--border-color)'}`,
      borderRadius: '10px',
    }}>
      <div style={{
        width: '28px',
        height: '28px',
        borderRadius: '50%',
        background: `rgba(249,115,22,0.15)`,
        border: '1px solid rgba(249,115,22,0.3)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '12px',
        fontWeight: 700,
        color: '#fb923c',
        flexShrink: 0
      }}>
        {index + 1}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>{stage.label}</div>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{stage.description}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: statusColor, fontSize: '12px', fontWeight: 600, flexShrink: 0 }}>
        {statusIcon}
        {stage.exists ? (stage.count !== undefined ? `${stage.count} leads` : 'Done') : 'Pending'}
      </div>
    </div>
  );
}

export function OverviewPanel({ tierCounts, totalLeads, pipelineStatus, lastUpdated }) {
  const pieData = Object.entries(tierCounts)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ name: k, value: v, color: TIER_COLORS[k] }));

  const stages = [
    { label: 'Agent 1: Scout', description: 'Cleans & deduplicates raw CSV', ...pipelineStatus.leads_processed },
    { label: 'Agent 2: Qualifier', description: 'Scores 6 channels, assigns tiers', ...pipelineStatus.leads_qualified },
    { label: 'Agent 3: Writer', description: 'Writes SMS sequences & caller notes', ...pipelineStatus.outreach_sequences },
    { label: 'Agent 4: QA + Export', description: 'Reviews flags, exports to GHL', ...pipelineStatus.ghl_export },
  ];

  const hotPct = totalLeads > 0 ? Math.round((tierCounts.HOT / totalLeads) * 100) : 0;
  const warmPct = totalLeads > 0 ? Math.round((tierCounts.WARM / totalLeads) * 100) : 0;
  const disqPct = totalLeads > 0 ? Math.round((tierCounts.DISQUALIFY / totalLeads) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
        <StatCard icon={Flame} label="HOT Leads" value={tierCounts.HOT} color="#f87171" sub={`${hotPct}% of batch — call these first`} />
        <StatCard icon={Thermometer} label="WARM Leads" value={tierCounts.WARM} color="#fb923c" sub={`${warmPct}% of batch`} />
        <StatCard icon={Snowflake} label="COLD Leads" value={tierCounts.COLD} color="#60a5fa" sub="Low priority" />
        <StatCard icon={XCircle} label="Disqualified" value={tierCounts.DISQUALIFY} color="#9ca3af" sub={`${disqPct}% too established`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Tier distribution */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '20px',
          boxShadow: 'var(--card-shadow)'
        }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '16px' }}>
            Tier Distribution
          </h3>
          {pieData.length > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
              <ResponsiveContainer width={140} height={140}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={62}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', fontSize: '12px' }}
                    formatter={(value, name) => [value, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pieData.map(d => (
                  <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: d.color, flexShrink: 0 }} />
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{d.name}</span>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: d.color, marginLeft: 'auto' }}>{d.value}</span>
                  </div>
                ))}
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '6px', marginTop: '2px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Total: {totalLeads} leads</span>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', padding: '30px 0' }}>
              No leads loaded yet. Drop a batch CSV into scale-lead-ops/raw/ and run the agent pipeline.
            </div>
          )}
        </div>

        {/* Pipeline status */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '20px',
          boxShadow: 'var(--card-shadow)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)' }}>Pipeline Status</h3>
            {lastUpdated && (
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Updated {new Date(lastUpdated).toLocaleTimeString()}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {stages.map((stage, i) => <PipelineStage key={i} stage={stage} index={i} />)}
          </div>
        </div>
      </div>

      {/* Status checks */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        padding: '16px 20px',
        display: 'flex',
        gap: '24px',
        flexWrap: 'wrap',
        boxShadow: 'var(--card-shadow)'
      }}>
        {[
          { label: 'Caller Notes', ok: pipelineStatus.caller_notes?.exists },
          { label: 'QA Report', ok: pipelineStatus.qa_report?.exists },
          { label: 'GHL Export', ok: pipelineStatus.ghl_export?.exists },
          { label: 'Outreach Sequences', ok: pipelineStatus.outreach_sequences?.exists },
        ].map(item => (
          <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {item.ok
              ? <CheckCircle2 size={14} style={{ color: '#4ade80' }} />
              : <AlertCircle size={14} style={{ color: '#9ca3af' }} />
            }
            <span style={{ fontSize: '12px', color: item.ok ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
