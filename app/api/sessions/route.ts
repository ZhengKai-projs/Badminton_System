import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { expandRRule } from '@/lib/recurrence';
import { autoCompletePastSessions } from '@/lib/autoComplete';
import type { Session, ClassType, Coach, TeamMember, CalEvent } from '@/types';

interface SessionRow extends Session {
  class_type_name: string | null;
  class_type_type: string | null;
  class_type_rate: number | null;
  class_type_color: string | null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const dateStart = searchParams.get('start');  // YYYY-MM-DD
  const db = getDb();
  autoCompletePastSessions(db);
  const dateEnd   = searchParams.get('end');    // YYYY-MM-DD

  if (!dateStart || !dateEnd) {
    return NextResponse.json({ error: 'start and end required' }, { status: 400 });
  }

  const sessionQuery = `
    SELECT s.*, ct.name AS class_type_name, ct.type AS class_type_type,
           ct.rate AS class_type_rate, ct.color AS class_type_color
    FROM sessions s
    LEFT JOIN class_types ct ON s.class_type_id = ct.id
  `;

  const nonRecurring = db.prepare(`${sessionQuery}
    WHERE s.rrule IS NULL AND s.recurrence_master_id IS NULL AND s.is_cancelled = 0
      AND s.date >= ? AND s.date <= ?
    ORDER BY s.date, s.start_time
  `).all(dateStart, dateEnd) as SessionRow[];

  const masters = db.prepare(`${sessionQuery}
    WHERE s.rrule IS NOT NULL AND s.recurrence_master_id IS NULL
  `).all() as SessionRow[];

  const exceptions = db.prepare(`${sessionQuery}
    WHERE s.recurrence_master_id IS NOT NULL AND s.date >= ? AND s.date <= ?
  `).all(dateStart, dateEnd) as SessionRow[];

  const exceptionMap = new Map<string, SessionRow>();
  const cancelledSet = new Set<string>();
  for (const ex of exceptions) {
    const key = `${ex.recurrence_master_id}::${ex.original_start}`;
    if (ex.is_cancelled) cancelledSet.add(key);
    else exceptionMap.set(key, ex);
  }

  const getCoaches = (sid: number): Coach[] =>
    db.prepare(`SELECT c.* FROM coaches c JOIN session_coaches sc ON sc.coach_id = c.id WHERE sc.session_id = ?`).all(sid) as Coach[];

  const getMembers = (sid: number): TeamMember[] =>
    db.prepare(`SELECT tm.* FROM team_members tm JOIN session_members sm ON sm.member_id = tm.id WHERE sm.session_id = ?`).all(sid) as TeamMember[];

  const toClassType = (row: SessionRow): ClassType | null =>
    row.class_type_name ? { id: row.class_type_id!, name: row.class_type_name, type: row.class_type_type as ClassType['type'], rate: row.class_type_rate!, color: row.class_type_color! } : null;

  const rowToEvent = (row: SessionRow, masterId: number | null, origStart: string | null): CalEvent => ({
    id: masterId ? `recur-${masterId}-${origStart}` : `s-${row.id}`,
    sessionId: row.id,
    masterId,
    originalStart: origStart,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    venue: row.venue,
    remarks: row.remarks,
    status: row.status,
    classType: toClassType(row),
    coaches: getCoaches(row.id),
    members: getMembers(row.id),
    isRecurring: !!row.rrule,
  });

  const events: CalEvent[] = [];

  for (const s of nonRecurring) {
    events.push(rowToEvent(s, null, null));
  }

  for (const master of masters) {
    const dtstart = new Date(`${master.date}T${master.start_time}:00`);
    const duration = ((): number => {
      const [sh, sm] = master.start_time.split(':').map(Number);
      const [eh, em] = master.end_time.split(':').map(Number);
      return ((eh * 60 + em) - (sh * 60 + sm)) * 60000;
    })();

    const rangeStartDt = new Date(`${dateStart}T00:00:00`);
    const rangeEndDt   = new Date(`${dateEnd}T23:59:59`);
    const occurrences  = expandRRule(master.rrule!, dtstart, rangeStartDt, rangeEndDt);

    for (const occStart of occurrences) {
      const occDate = occStart.toISOString().slice(0, 10);
      const occTime = `${String(occStart.getHours()).padStart(2,'0')}:${String(occStart.getMinutes()).padStart(2,'0')}`;
      const occEndDt = new Date(occStart.getTime() + duration);
      const occEndTime = `${String(occEndDt.getHours()).padStart(2,'0')}:${String(occEndDt.getMinutes()).padStart(2,'0')}`;
      const origKey = `${occDate}T${occTime}`;
      const mapKey  = `${master.id}::${origKey}`;

      if (cancelledSet.has(mapKey)) continue;

      if (exceptionMap.has(mapKey)) {
        const ex = exceptionMap.get(mapKey)!;
        events.push(rowToEvent(ex, master.id, origKey));
      } else {
        events.push({
          id: `recur-${master.id}-${origKey}`,
          sessionId: master.id,
          masterId: master.id,
          originalStart: origKey,
          date: occDate,
          startTime: occTime,
          endTime: occEndTime,
          venue: master.venue,
          remarks: master.remarks,
          status: master.status,
          classType: toClassType(master),
          coaches: getCoaches(master.id),
          members: getMembers(master.id),
          isRecurring: true,
        });
      }
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  return NextResponse.json(events);
}

export async function POST(req: Request) {
  const db = getDb();
  const body = await req.json();
  const { date, start_time, end_time, venue, class_type_id, coach_ids, member_ids, status, remarks, rrule } = body;

  if (!date || !start_time || !end_time) {
    return NextResponse.json({ error: 'date, start_time, end_time required' }, { status: 400 });
  }

  const result = db.prepare(`
    INSERT INTO sessions (date, start_time, end_time, venue, class_type_id, status, remarks, rrule,
                          start_datetime, end_datetime)
    VALUES (?,?,?,?,?,?,?,?, ?,?)
  `).run(
    date, start_time, end_time, venue ?? null, class_type_id ?? null,
    status ?? 'scheduled', remarks ?? null, rrule ?? null,
    `${date}T${start_time}:00.000Z`, `${date}T${end_time}:00.000Z`,
  );

  const sid = result.lastInsertRowid as number;

  if (coach_ids?.length) {
    for (const cid of coach_ids) db.prepare('INSERT OR IGNORE INTO session_coaches (session_id, coach_id) VALUES (?,?)').run(sid, cid);
  }
  if (member_ids?.length) {
    for (const mid of member_ids) db.prepare('INSERT OR IGNORE INTO session_members (session_id, member_id) VALUES (?,?)').run(sid, mid);
  }

  return NextResponse.json(db.prepare('SELECT * FROM sessions WHERE id = ?').get(sid), { status: 201 });
}
