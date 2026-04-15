import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { addUntilToRRule } from '@/lib/recurrence';
import type { Session, RecurrenceScope } from '@/types';

function getSession(db: ReturnType<typeof import('@/lib/db').getDb>, id: number) {
  return db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as Session | undefined;
}

function syncCoaches(db: ReturnType<typeof import('@/lib/db').getDb>, sid: number, coachIds: number[]) {
  db.prepare('DELETE FROM session_coaches WHERE session_id = ?').run(sid);
  for (const cid of coachIds) db.prepare('INSERT OR IGNORE INTO session_coaches (session_id, coach_id) VALUES (?,?)').run(sid, cid);
}

function syncMembers(db: ReturnType<typeof import('@/lib/db').getDb>, sid: number, memberIds: number[]) {
  db.prepare('DELETE FROM session_members WHERE session_id = ?').run(sid);
  for (const mid of memberIds) db.prepare('INSERT OR IGNORE INTO session_members (session_id, member_id) VALUES (?,?)').run(sid, mid);
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const s = getSession(db, Number(id));
  if (!s) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const coaches = db.prepare('SELECT c.* FROM coaches c JOIN session_coaches sc ON sc.coach_id = c.id WHERE sc.session_id = ?').all(s.id);
  const members = db.prepare('SELECT tm.* FROM team_members tm JOIN session_members sm ON sm.member_id = tm.id WHERE sm.session_id = ?').all(s.id);
  return NextResponse.json({ ...s, coaches, members });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const scope = (searchParams.get('scope') ?? 'one') as RecurrenceScope;
  const db = getDb();
  const body = await req.json();
  const { date, start_time, end_time, venue, class_type_id, status, remarks, rrule, coach_ids, member_ids, original_start } = body;

  const session = getSession(db, Number(id));
  if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const masterId = session.recurrence_master_id ?? (session.rrule ? session.id : null);

  // ── Edit All ─────────────────────────────────────────────────────────────
  if (scope === 'all' && masterId !== null) {
    const master = getSession(db, masterId)!;
    db.prepare('UPDATE sessions SET date=?, start_time=?, end_time=?, venue=?, class_type_id=?, status=?, remarks=?, rrule=? WHERE id=?').run(
      date ?? master.date, start_time ?? master.start_time, end_time ?? master.end_time,
      venue ?? master.venue, class_type_id ?? master.class_type_id,
      status ?? master.status, remarks ?? master.remarks, rrule ?? master.rrule, masterId,
    );
    if (coach_ids) syncCoaches(db, masterId, coach_ids);
    if (member_ids) syncMembers(db, masterId, member_ids);
    return NextResponse.json({ ok: true });
  }

  // ── Edit This & Following ────────────────────────────────────────────────
  if (scope === 'following' && masterId !== null) {
    const master = getSession(db, masterId)!;
    const cutoff = new Date(`${original_start ?? session.original_start}`);
    db.prepare('UPDATE sessions SET rrule=? WHERE id=?').run(addUntilToRRule(master.rrule!, cutoff), masterId);

    const res = db.prepare(`
      INSERT INTO sessions (date, start_time, end_time, venue, class_type_id, status, remarks, rrule,
                            start_datetime, end_datetime)
      VALUES (?,?,?,?,?,?,?,?,?,?)
    `).run(
      date ?? session.date, start_time ?? session.start_time, end_time ?? session.end_time,
      venue ?? session.venue, class_type_id ?? session.class_type_id,
      status ?? session.status, remarks ?? session.remarks, rrule ?? master.rrule,
      `${date ?? session.date}T${start_time ?? session.start_time}:00.000Z`,
      `${date ?? session.date}T${end_time ?? session.end_time}:00.000Z`,
    );
    const newMasterId = res.lastInsertRowid as number;
    db.prepare('UPDATE sessions SET recurrence_master_id=? WHERE recurrence_master_id=? AND original_start >= ?').run(newMasterId, masterId, original_start ?? session.original_start);
    if (coach_ids) syncCoaches(db, newMasterId, coach_ids);
    if (member_ids) syncMembers(db, newMasterId, member_ids);
    return NextResponse.json({ ok: true });
  }

  // ── Edit One Occurrence (create exception) ───────────────────────────────
  if (masterId !== null && session.recurrence_master_id === null) {
    const occStart = original_start ?? session.original_start ?? session.date;
    const existing = db.prepare('SELECT * FROM sessions WHERE recurrence_master_id=? AND original_start=?').get(masterId, occStart) as Session | undefined;
    if (existing) {
      db.prepare('UPDATE sessions SET date=?, start_time=?, end_time=?, venue=?, class_type_id=?, status=?, remarks=?, is_cancelled=0 WHERE id=?').run(
        date ?? existing.date, start_time ?? existing.start_time, end_time ?? existing.end_time,
        venue ?? existing.venue, class_type_id ?? existing.class_type_id,
        status ?? existing.status, remarks ?? existing.remarks, existing.id,
      );
      if (coach_ids) syncCoaches(db, existing.id, coach_ids);
      if (member_ids) syncMembers(db, existing.id, member_ids);
    } else {
      const res = db.prepare(`
        INSERT INTO sessions (date, start_time, end_time, venue, class_type_id, status, remarks,
                              recurrence_master_id, original_start, start_datetime, end_datetime)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        date ?? session.date, start_time ?? session.start_time, end_time ?? session.end_time,
        venue ?? session.venue, class_type_id ?? session.class_type_id,
        status ?? session.status, remarks ?? session.remarks,
        masterId, occStart,
        `${date ?? session.date}T${start_time ?? session.start_time}:00.000Z`,
        `${date ?? session.date}T${end_time ?? session.end_time}:00.000Z`,
      );
      const exId = res.lastInsertRowid as number;
      if (coach_ids) syncCoaches(db, exId, coach_ids);
      if (member_ids) syncMembers(db, exId, member_ids);
    }
    return NextResponse.json({ ok: true });
  }

  // ── Edit Plain Session ───────────────────────────────────────────────────
  db.prepare('UPDATE sessions SET date=?, start_time=?, end_time=?, venue=?, class_type_id=?, status=?, remarks=? WHERE id=?').run(
    date ?? session.date, start_time ?? session.start_time, end_time ?? session.end_time,
    venue ?? session.venue, class_type_id ?? session.class_type_id,
    status ?? session.status, remarks ?? session.remarks, session.id,
  );
  if (coach_ids) syncCoaches(db, session.id, coach_ids);
  if (member_ids) syncMembers(db, session.id, member_ids);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const scope = (searchParams.get('scope') ?? 'one') as RecurrenceScope;
  const originalStart = searchParams.get('original_start');
  const db = getDb();

  const session = getSession(db, Number(id));
  if (!session) return new Response(null, { status: 204 });

  const masterId = session.recurrence_master_id ?? (session.rrule ? session.id : null);

  if (scope === 'all' && masterId !== null) {
    db.prepare('DELETE FROM sessions WHERE id=? OR recurrence_master_id=?').run(masterId, masterId);
    return new Response(null, { status: 204 });
  }

  if (scope === 'following' && masterId !== null) {
    const master = getSession(db, masterId)!;
    const cutoff = new Date(originalStart ?? session.original_start ?? session.date);
    db.prepare('UPDATE sessions SET rrule=? WHERE id=?').run(addUntilToRRule(master.rrule!, cutoff), masterId);
    db.prepare('DELETE FROM sessions WHERE recurrence_master_id=? AND original_start >= ?').run(masterId, originalStart ?? session.original_start ?? session.date);
    return new Response(null, { status: 204 });
  }

  // scope === 'one'
  if (masterId !== null && session.recurrence_master_id === null) {
    const occStart = originalStart ?? session.original_start ?? session.date;
    const existing = db.prepare('SELECT * FROM sessions WHERE recurrence_master_id=? AND original_start=?').get(masterId, occStart) as Session | undefined;
    if (existing) {
      db.prepare('UPDATE sessions SET is_cancelled=1 WHERE id=?').run(existing.id);
    } else {
      const master = getSession(db, masterId)!;
      const [sh, sm] = master.start_time.split(':').map(Number);
      const [eh, em] = master.end_time.split(':').map(Number);
      const durMin = (eh * 60 + em) - (sh * 60 + sm);
      const occDate = occStart.slice(0, 10);
      const occTime = occStart.includes('T') ? occStart.slice(11, 16) : master.start_time;
      const [oh, om] = occTime.split(':').map(Number);
      const endMin = oh * 60 + om + durMin;
      const endTime = `${String(Math.floor(endMin/60)).padStart(2,'0')}:${String(endMin%60).padStart(2,'0')}`;
      db.prepare('INSERT INTO sessions (date, start_time, end_time, recurrence_master_id, original_start, is_cancelled, start_datetime, end_datetime) VALUES (?,?,?,?,?,1,?,?)').run(
        occDate, occTime, endTime, masterId, occStart,
        `${occDate}T${occTime}:00.000Z`, `${occDate}T${endTime}:00.000Z`,
      );
    }
    return new Response(null, { status: 204 });
  }

  db.prepare('DELETE FROM sessions WHERE id=?').run(session.id);
  return new Response(null, { status: 204 });
}
