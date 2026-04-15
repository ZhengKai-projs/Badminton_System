'use client';

import { useState, useEffect } from 'react';

interface DashData {
  activeCoaches: number;
  thisWeekSessions: number;
  completedThisMonth: number;
  draftPayable: number;
  upcoming: Array<{ id: number; date: string; start_time: string; end_time: string; venue: string; status: string; class_type_name: string | null; class_type_color: string | null; coaches: string[] }>;
  recentInvoices: Array<{ id: number; coach_id: number; coach_name: string; coach_color: string; month: number; year: number; total: number; adjustment: number; status: string; }>;
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function fmtDate(d: string) {
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' });
}

function ctBadgeClass(color: string | null) {
  if (color === 'school') return 'badge-blue';
  if (color === 'private') return 'badge-green';
  if (color === 'competition') return 'badge-warn';
  return 'badge-gray';
}

interface Props { onNavigate: (page: string) => void; }

export default function DashboardPage({ onNavigate }: Props) {
  const [data, setData] = useState<DashData | null>(null);
  const today = new Date().toLocaleDateString('en-SG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  useEffect(() => {
    fetch('/api/dashboard').then(r => r.json()).then(setData);
  }, []);

  if (!data) return <div className="text-muted" style={{ padding: 40 }}>Loading…</div>;

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card stat-accent">
          <div className="stat-label">Active Coaches</div>
          <div className="stat-value">{data.activeCoaches}</div>
          <div className="stat-sub">across all classes</div>
        </div>
        <div className="stat-card stat-orange">
          <div className="stat-label">This Week</div>
          <div className="stat-value">{data.thisWeekSessions}</div>
          <div className="stat-sub">sessions scheduled</div>
        </div>
        <div className="stat-card stat-blue">
          <div className="stat-label">This Month</div>
          <div className="stat-value">{data.completedThisMonth}</div>
          <div className="stat-sub">sessions completed</div>
        </div>
        <div className="stat-card stat-red">
          <div className="stat-label">Draft Payable</div>
          <div className="stat-value mono" style={{ fontSize: 20 }}>${data.draftPayable.toFixed(2)}</div>
          <div className="stat-sub">pending invoices</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 18 }}>
        <div className="card">
          <div className="section-header">
            <div>
              <div className="section-title">Upcoming Sessions</div>
              <div className="section-sub">Next 7 days</div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('schedule')}>View all</button>
          </div>
          {data.upcoming.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text3)' }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>📅</div>
              <div style={{ fontWeight: 500, color: 'var(--text2)' }}>No sessions this week</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Venue</th><th>Coaches</th><th>Type</th></tr></thead>
                <tbody>
                  {data.upcoming.map(s => (
                    <tr key={s.id}>
                      <td><strong>{fmtDate(s.date)}</strong><br /><span className="text-muted" style={{ fontSize: 11.5 }}>{s.start_time}–{s.end_time}</span></td>
                      <td>{s.venue || '—'}</td>
                      <td>{s.coaches.join(', ') || '—'}</td>
                      <td>{s.class_type_name ? <span className={`badge ${ctBadgeClass(s.class_type_color)}`}>{s.class_type_name}</span> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="section-header">
            <div>
              <div className="section-title">Recent Invoices</div>
              <div className="section-sub">Draft → pending review</div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('invoices')}>View all</button>
          </div>
          {data.recentInvoices.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 16px', color: 'var(--text3)' }}>No invoices yet</div>
          ) : (
            data.recentInvoices.map(inv => (
              <div key={inv.id} className="invoice-row">
                <div className="avatar" style={{ background: inv.coach_color, width: 32, height: 32, fontSize: 12 }}>{inv.coach_name[0]}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, fontSize: 13.5 }}>{inv.coach_name}</div>
                  <div className="text-muted text-sm">{MONTHS[inv.month - 1]} {inv.year}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="mono" style={{ fontWeight: 600 }}>${(inv.total + inv.adjustment).toFixed(2)}</div>
                  <span className={`badge ${inv.status === 'paid' ? 'badge-green' : inv.status === 'sent' ? 'badge-blue' : 'badge-warn'}`} style={{ fontSize: 10 }}>{inv.status}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
