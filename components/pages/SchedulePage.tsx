'use client';

import { useState, useEffect, useCallback } from 'react';
import SessionFormModal from '../SessionFormModal';
import RecurrenceEditDialog from '../RecurrenceEditDialog';
import type { CalEvent, Coach, ClassType, TeamMember, SessionFormData, RecurrenceScope } from '@/types';

type ViewMode = 'week' | 'month';

const DAY_NAMES = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

// ── Week helpers ─────────────────────────────────────────────────────────────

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

// ── Month helpers ─────────────────────────────────────────────────────────────

function getMonthGrid(year: number, month: number): (string | null)[][] {
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDow = (firstDay.getDay() + 6) % 7; // 0=Mon
  const weeks: (string | null)[][] = [];
  let week: (string | null)[] = [];
  for (let i = 0; i < firstDow; i++) week.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(`${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`);
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return weeks;
}

function getMonthRange(year: number, month: number): [string, string] {
  const start = `${year}-${String(month).padStart(2,'0')}-01`;
  const last = new Date(year, month, 0).getDate();
  const end = `${year}-${String(month).padStart(2,'0')}-${String(last).padStart(2,'0')}`;
  return [start, end];
}

// ── Shared helpers ────────────────────────────────────────────────────────────

function fmtDate(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' });
}

function evClass(color: string | null | undefined): string {
  if (color === 'school') return 'ev-school';
  if (color === 'private') return 'ev-private';
  if (color === 'competition') return 'ev-competition';
  return 'ev-default';
}

function hasConflict(ev: CalEvent, all: CalEvent[]): boolean {
  return all.some(other => {
    if (other.id === ev.id || other.date !== ev.date) return false;
    const shareCoach = ev.coaches.some(c => other.coaches.some(o => o.id === c.id));
    if (!shareCoach) return false;
    return ev.startTime < other.endTime && ev.endTime > other.startTime;
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function SchedulePage() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayYear = new Date().getFullYear();
  const todayMonth = new Date().getMonth() + 1;

  const [view, setView] = useState<ViewMode>('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthYear, setMonthYear] = useState(todayYear);
  const [monthMonth, setMonthMonth] = useState(todayMonth);
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [classTypes, setClassTypes] = useState<ClassType[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalEvent | null>(null);
  const [initialDate, setInitialDate] = useState<string | undefined>();
  const [quickDeleteTarget, setQuickDeleteTarget] = useState<CalEvent | null>(null);

  const weekDates = getWeekDates(weekOffset);
  const monthGrid = getMonthGrid(monthYear, monthMonth);
  const [monthStart, monthEnd] = getMonthRange(monthYear, monthMonth);

  const fetchEvents = useCallback(async (start: string, end: string) => {
    const res = await fetch(`/api/sessions?start=${start}&end=${end}`);
    setEvents(await res.json());
  }, []);

  useEffect(() => {
    if (view === 'week') fetchEvents(weekDates[0], weekDates[6]);
  }, [weekOffset, view]);

  useEffect(() => {
    if (view === 'month') fetchEvents(monthStart, monthEnd);
  }, [monthYear, monthMonth, view]);

  useEffect(() => {
    Promise.all([
      fetch('/api/coaches').then(r => r.json()),
      fetch('/api/class-types').then(r => r.json()),
      fetch('/api/members').then(r => r.json()),
    ]).then(([c, ct, m]) => { setCoaches(c); setClassTypes(ct); setMembers(m); });
  }, []);

  // Listen for "+ New Session" from topbar
  useEffect(() => {
    const handler = () => { setSelectedEvent(null); setInitialDate(todayStr); setModalOpen(true); };
    document.addEventListener('schedule:new', handler);
    return () => document.removeEventListener('schedule:new', handler);
  }, [todayStr]);

  const openNewSession = (date: string) => {
    setSelectedEvent(null); setInitialDate(date); setModalOpen(true);
  };
  const openEditSession = (ev: CalEvent) => {
    setSelectedEvent(ev); setInitialDate(undefined); setModalOpen(true);
  };

  const refetch = () => {
    if (view === 'week') fetchEvents(weekDates[0], weekDates[6]);
    else fetchEvents(monthStart, monthEnd);
  };

  const handleSave = async (data: SessionFormData, scope?: RecurrenceScope, originalStart?: string) => {
    if (selectedEvent) {
      await fetch(`/api/sessions/${selectedEvent.sessionId}?scope=${scope ?? 'one'}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, original_start: originalStart }),
      });
    } else {
      await fetch('/api/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    }
    refetch();
  };

  const handleDelete = async (scope: RecurrenceScope, originalStart?: string) => {
    if (!selectedEvent) return;
    const params = new URLSearchParams({ scope });
    if (originalStart) params.set('original_start', originalStart);
    await fetch(`/api/sessions/${selectedEvent.sessionId}?${params}`, { method: 'DELETE' });
    refetch();
  };

  const startQuickDelete = (ev: CalEvent, e: React.MouseEvent) => {
    e.stopPropagation();
    if (ev.isRecurring || ev.masterId) {
      setQuickDeleteTarget(ev);
    } else {
      if (!window.confirm(`Delete this session?`)) return;
      const params = new URLSearchParams({ scope: 'one' });
      fetch(`/api/sessions/${ev.sessionId}?${params}`, { method: 'DELETE' }).then(() => refetch());
    }
  };

  const confirmQuickDelete = async (scope: RecurrenceScope) => {
    if (!quickDeleteTarget) return;
    const params = new URLSearchParams({ scope });
    if (quickDeleteTarget.originalStart) params.set('original_start', quickDeleteTarget.originalStart);
    await fetch(`/api/sessions/${quickDeleteTarget.sessionId}?${params}`, { method: 'DELETE' });
    setQuickDeleteTarget(null);
    refetch();
  };

  const markComplete = async (ev: CalEvent, e: React.MouseEvent) => {
    e.stopPropagation();
    await fetch(`/api/sessions/${ev.sessionId}?scope=one`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed', original_start: ev.originalStart }),
    });
    refetch();
  };

  const prevMonth = () => {
    if (monthMonth === 1) { setMonthYear(y => y - 1); setMonthMonth(12); }
    else setMonthMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (monthMonth === 12) { setMonthYear(y => y + 1); setMonthMonth(1); }
    else setMonthMonth(m => m + 1);
  };
  const goToday = () => {
    if (view === 'week') setWeekOffset(0);
    else { setMonthYear(todayYear); setMonthMonth(todayMonth); }
  };

  const navLabel = view === 'week'
    ? `${fmtDate(weekDates[0])} – ${fmtDate(weekDates[6])}`
    : `${MONTH_NAMES[monthMonth - 1]} ${monthYear}`;

  const tableEvents = [...events].sort((a,b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  const tableLabel = view === 'week' ? 'All sessions this week' : `All sessions in ${MONTH_NAMES[monthMonth - 1]}`;

  return (
    <>
      <div className="card mb-16" style={{ marginBottom: 16 }}>
        {/* Nav bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div className="week-nav">
            <button className="btn btn-secondary btn-sm" onClick={view === 'week' ? () => setWeekOffset(w => w - 1) : prevMonth}>← Prev</button>
            <div className="week-label" style={{ minWidth: view === 'month' ? 180 : 220 }}>{navLabel}</div>
            <button className="btn btn-secondary btn-sm" onClick={view === 'week' ? () => setWeekOffset(w => w + 1) : nextMonth}>Next →</button>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="btn btn-ghost btn-sm" onClick={goToday}>Today</button>
            <select className="view-select" value={view} onChange={e => setView(e.target.value as ViewMode)}>
              <option value="week">Week</option>
              <option value="month">Month</option>
            </select>
          </div>
        </div>

        {/* Week view */}
        {view === 'week' && (
          <div className="cal-wrap">
            <div className="cal-grid">
              <div className="cal-header">
                {weekDates.map((d, i) => (
                  <div key={d} className={`cal-day-head ${d === todayStr ? 'today-head' : ''}`}>
                    {DAY_NAMES[i]}<br />
                    <span className={`cal-day-num ${d === todayStr ? 'today-num' : ''}`}>{d.slice(8)}</span>
                  </div>
                ))}
              </div>
              <div className="cal-body">
                {weekDates.map((d, i) => {
                  const dayEvents = events.filter(e => e.date === d);
                  return (
                    <div key={d} className={`cal-cell ${i >= 5 ? 'weekend' : ''} ${d === todayStr ? 'today-col' : ''}`} onClick={() => openNewSession(d)}>
                      {dayEvents.length === 0 && <div className="cal-empty">+</div>}
                      {dayEvents.map(ev => {
                        const conflict = hasConflict(ev, events);
                        return (
                          <div key={ev.id} className={`cal-event ${conflict ? 'ev-conflict' : evClass(ev.classType?.color)}`}
                            onClick={e => { e.stopPropagation(); openEditSession(ev); }}>
                            <button className="cal-event-del" onClick={e => startQuickDelete(ev, e)} title="Delete">✕</button>
                            <div className="cal-event-time">{ev.startTime}–{ev.endTime}</div>
                            <div className="cal-event-title">{ev.venue || ev.classType?.name || 'Training'}</div>
                            <div style={{ fontSize: 10.5, marginTop: 2 }}>{ev.coaches.map(c => c.name).join(', ')}</div>
                            {ev.status === 'completed' && <div style={{ fontSize: 10, opacity: 0.75 }}>✓ done</div>}
                            {conflict && <div style={{ fontSize: 10, fontWeight: 600 }}>⚠ Conflict</div>}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Month view */}
        {view === 'month' && (
          <div className="cal-wrap">
            <div className="month-grid">
              {/* Header */}
              <div className="cal-header">
                {DAY_NAMES.map(d => (
                  <div key={d} className="cal-day-head">{d}</div>
                ))}
              </div>
              {/* Weeks — one flex row per week to guarantee 7-column layout */}
              {monthGrid.map((week, wi) => (
                <div key={wi} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
                  {week.map((d, di) => {
                    const isWeekend = di >= 5;
                    const isToday = d === todayStr;
                    const dayEvents = d ? events.filter(e => e.date === d) : [];
                    return (
                      <div key={di}
                        className={`month-cell ${isWeekend ? 'weekend' : ''} ${isToday ? 'today-col' : ''} ${!d ? 'out-of-month' : ''}`}
                        style={{ borderRight: di === 6 ? 'none' : undefined }}
                        onClick={() => d && openNewSession(d)}>
                        {d && (
                          <div className={`month-day-num ${isToday ? 'today-num' : ''}`}>{d.slice(8)}</div>
                        )}
                        {dayEvents.map(ev => {
                          const conflict = hasConflict(ev, events);
                          return (
                            <div key={ev.id}
                              className={`month-pill ${conflict ? 'ev-conflict' : evClass(ev.classType?.color)}`}
                              onClick={e => { e.stopPropagation(); openEditSession(ev); }}
                              title={`${ev.startTime}–${ev.endTime} · ${ev.venue || ev.classType?.name || 'Training'} · ${ev.coaches.map(c => c.name).join(', ')}`}>
                              {ev.startTime} {ev.venue || ev.classType?.name || 'Training'}
                              <button
                                style={{ position: 'absolute', top: 1, right: 2, background: 'none', border: 'none', cursor: 'pointer', fontSize: 9, opacity: 0.5, padding: '0 2px', lineHeight: 1 }}
                                onClick={e => startQuickDelete(ev, e)}
                                title="Delete">✕</button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sessions table */}
      <div className="card">
        <div className="section-header"><div className="section-title">{tableLabel}</div></div>
        {events.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text3)' }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>📅</div>
            <div style={{ fontWeight: 500, color: 'var(--text2)' }}>No sessions</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date & Time</th><th>Venue</th><th>Class Type</th><th>Coaches</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {tableEvents.map(ev => {
                  const conflict = hasConflict(ev, events);
                  const ctColor = ev.classType?.color;
                  return (
                    <tr key={ev.id}>
                      <td>
                        <strong>{fmtDate(ev.date)}</strong><br />
                        <span className="text-muted" style={{ fontSize: 11.5 }}>{ev.startTime}–{ev.endTime}</span>
                      </td>
                      <td>{ev.venue || '—'}</td>
                      <td>
                        {ev.classType ? <span className={`badge ${ctColor === 'school' ? 'badge-blue' : ctColor === 'private' ? 'badge-green' : 'badge-warn'}`}>{ev.classType.name}</span> : '—'}
                      </td>
                      <td>
                        {ev.coaches.map(c => <span key={c.id} className="tag" style={{ marginRight: 3 }}>{c.name}</span>)}
                      </td>
                      <td>
                        <span className={`badge ${ev.status === 'completed' ? 'badge-green' : ev.status === 'cancelled' ? 'badge-red' : 'badge-blue'}`}>{ev.status}</span>
                        {conflict && <span className="badge badge-red" style={{ marginLeft: 4 }}>⚠ Conflict</span>}
                        {ev.remarks && <div className="text-sm text-muted mt-4">{ev.remarks}</div>}
                      </td>
                      <td>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditSession(ev)} style={{ marginRight: 4 }}>Edit</button>
                        {ev.status !== 'completed' && (
                          <button className="btn btn-ghost btn-sm" onClick={e => markComplete(ev, e)}>✓</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SessionFormModal
        open={modalOpen}
        event={selectedEvent}
        initialDate={initialDate}
        coaches={coaches}
        classTypes={classTypes}
        members={members}
        onSave={handleSave}
        onDelete={handleDelete}
        onClose={() => setModalOpen(false)}
      />

      <RecurrenceEditDialog
        open={!!quickDeleteTarget}
        mode="delete"
        onConfirm={confirmQuickDelete}
        onCancel={() => setQuickDeleteTarget(null)}
      />
    </>
  );
}
