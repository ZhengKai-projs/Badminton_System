'use client';

import { useState, useEffect } from 'react';
import type { CalEvent } from '@/types';

const DAY_NAMES = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

function getWeekDates(offset: number): string[] {
  const today = new Date();
  const day = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

function evClass(color: string | null | undefined) {
  if (color === 'school') return 'ev-school';
  if (color === 'private') return 'ev-private';
  if (color === 'competition') return 'ev-competition';
  return 'ev-default';
}

function fmtDate(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function ReadOnlyCalendar() {
  const [weekOffset, setWeekOffset] = useState(0);
  const [events, setEvents] = useState<CalEvent[]>([]);
  const weekDates = getWeekDates(weekOffset);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    fetch(`/api/sessions?start=${weekDates[0]}&end=${weekDates[6]}`)
      .then(r => r.json()).then(setEvents);
  }, [weekOffset]);

  return (
    <div className="shell" style={{ background: 'var(--bg)' }}>
      <div className="main-col">
        <div className="topbar">
          <div className="page-title">🏸 Badminton Schedule</div>
          <span className="text-sm text-muted">Read-only view</span>
        </div>
        <div className="content">
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div className="week-nav">
                <button className="btn btn-secondary btn-sm" onClick={() => setWeekOffset(w => w - 1)}>← Prev</button>
                <div className="week-label">{fmtDate(weekDates[0])} – {fmtDate(weekDates[6])}</div>
                <button className="btn btn-secondary btn-sm" onClick={() => setWeekOffset(w => w + 1)}>Next →</button>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setWeekOffset(0)}>Today</button>
            </div>
            <div className="cal-wrap">
              <div className="cal-grid">
                <div className="cal-header">
                  {weekDates.map((d, i) => (
                    <div key={d} className={`cal-day-head ${d === today ? 'today-head' : ''}`}>
                      {DAY_NAMES[i]}<br />
                      <span className={`cal-day-num ${d === today ? 'today-num' : ''}`}>{d.slice(8)}</span>
                    </div>
                  ))}
                </div>
                <div className="cal-body">
                  {weekDates.map((d, i) => {
                    const dayEvents = events.filter(e => e.date === d);
                    return (
                      <div key={d} className={`cal-cell ${i >= 5 ? 'weekend' : ''} ${d === today ? 'today-col' : ''}`} style={{ cursor: 'default' }}>
                        {dayEvents.length === 0 && <div className="cal-empty">—</div>}
                        {dayEvents.map(ev => (
                          <div key={ev.id} className={`cal-event ${evClass(ev.classType?.color)}`} style={{ cursor: 'default' }}>
                            <div className="cal-event-time">{ev.startTime}–{ev.endTime}</div>
                            <div className="cal-event-title">{ev.venue || ev.classType?.name || 'Training'}</div>
                            <div style={{ fontSize: 10.5, marginTop: 2 }}>{ev.coaches.map(c => c.name).join(', ')}</div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
