'use client';

import { useState, useEffect } from 'react';
import type { Coach, ClassType, CalEvent } from '@/types';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function getPeriodDates(year: number, month: number) {
  const m = String(month).padStart(2, '0');
  const start = `${year}-${m}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const end = `${year}-${m}-${lastDay}`;
  return { start, end };
}

export default function PaymentsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [classTypes, setClassTypes] = useState<ClassType[]>([]);

  useEffect(() => {
    Promise.all([fetch('/api/coaches').then(r => r.json()), fetch('/api/class-types').then(r => r.json())])
      .then(([c, ct]) => { setCoaches(c); setClassTypes(ct); });
  }, []);

  useEffect(() => {
    const { start, end } = getPeriodDates(year, month);
    fetch(`/api/sessions?start=${start}&end=${end}`).then(r => r.json()).then((data: CalEvent[]) => {
      setEvents(data.filter(e => e.status === 'completed'));
    });
  }, [year, month]);

  // Build per-coach breakdown
  const coachData: Record<number, { coach: Coach; lines: { ctName: string; rate: number; count: number }[]; total: number }> = {};
  for (const ev of events) {
    for (const coach of ev.coaches) {
      if (!coachData[coach.id]) coachData[coach.id] = { coach, lines: [], total: 0 };
      const rate = ev.classType?.rate ?? 0;
      const ctName = ev.classType?.name ?? 'Unknown';
      const existing = coachData[coach.id].lines.find(l => l.ctName === ctName);
      if (existing) existing.count++;
      else coachData[coach.id].lines.push({ ctName, rate, count: 1 });
      coachData[coach.id].total += rate;
    }
  }

  const totalPayable = Object.values(coachData).reduce((a, d) => a + d.total, 0);

  return (
    <>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="stat-card stat-accent">
          <div className="stat-label">Sessions</div>
          <div className="stat-value">{events.length}</div>
          <div className="stat-sub">completed in period</div>
        </div>
        <div className="stat-card stat-blue">
          <div className="stat-label">Coaches</div>
          <div className="stat-value">{Object.keys(coachData).length}</div>
          <div className="stat-sub">with sessions this period</div>
        </div>
        <div className="stat-card stat-orange">
          <div className="stat-label">Total Payable</div>
          <div className="stat-value mono" style={{ fontSize: 22 }}>${totalPayable.toFixed(2)}</div>
          <div className="stat-sub">{MONTHS[month - 1]} {year}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <select className="btn btn-secondary" value={month} onChange={e => setMonth(Number(e.target.value))}>
          {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
        </select>
        <select className="btn btn-secondary" value={year} onChange={e => setYear(Number(e.target.value))}>
          {[2024, 2025, 2026, 2027].map(y => <option key={y}>{y}</option>)}
        </select>
      </div>

      {Object.values(coachData).length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text3)' }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>💰</div>
          <div style={{ fontWeight: 500, color: 'var(--text2)', marginBottom: 6 }}>No completed sessions in this period</div>
          <div className="text-sm">Mark sessions as completed in Schedule to see payments here</div>
        </div>
      ) : Object.values(coachData).map(({ coach, lines, total }) => (
        <div key={coach.id} className="card mb-16" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="avatar" style={{ background: coach.color, width: 38, height: 38, fontSize: 14 }}>{coach.name[0]}</div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{coach.name}</div>
                <div className="text-sm text-muted">{coach.role}</div>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>${total.toFixed(2)}</div>
              <div className="text-sm text-muted">{lines.reduce((a, l) => a + l.count, 0)} session(s)</div>
            </div>
          </div>
          <table style={{ width: '100%' }}>
            <thead><tr><th>Class Type</th><th>Rate</th><th>Sessions</th><th style={{ textAlign: 'right' }}>Subtotal</th></tr></thead>
            <tbody>
              {lines.map(l => (
                <tr key={l.ctName}>
                  <td>{l.ctName}</td>
                  <td className="mono">${l.rate.toFixed(2)}</td>
                  <td>{l.count}</td>
                  <td className="mono" style={{ textAlign: 'right', fontWeight: 600 }}>${(l.rate * l.count).toFixed(2)}</td>
                </tr>
              ))}
              <tr style={{ background: 'var(--surface2)' }}>
                <td colSpan={3} style={{ fontWeight: 600 }}>Total</td>
                <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent)' }}>${total.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
