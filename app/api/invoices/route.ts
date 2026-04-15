import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { autoCompletePastSessions } from '@/lib/autoComplete';
import type { Invoice, Coach, ClassType } from '@/types';

export async function GET() {
  const db = getDb();
  const invoices = db.prepare(`
    SELECT i.*, c.name AS coach_name, c.color AS coach_color, c.role AS coach_role
    FROM invoices i JOIN coaches c ON i.coach_id = c.id
    ORDER BY i.year DESC, i.month DESC, c.name
  `).all();
  return NextResponse.json(invoices);
}

export async function POST(req: Request) {
  const db = getDb();
  autoCompletePastSessions(db);
  const { month, year } = await req.json();
  if (!month || !year) return NextResponse.json({ error: 'month and year required' }, { status: 400 });

  const monthStr = String(month).padStart(2, '0');
  const datePrefix = `${year}-${monthStr}`;

  const existing = db.prepare('SELECT id FROM invoices WHERE month=? AND year=?').get(month, year);
  if (existing) return NextResponse.json({ error: `Invoices for ${monthStr}/${year} already exist` }, { status: 409 });

  const sessions = db.prepare(`
    SELECT s.id, s.class_type_id, sc.coach_id
    FROM sessions s JOIN session_coaches sc ON sc.session_id = s.id
    WHERE s.date LIKE ? AND s.status = 'completed'
  `).all(`${datePrefix}%`) as { id: number; class_type_id: number; coach_id: number }[];

  if (sessions.length === 0) {
    return NextResponse.json({ error: 'No completed sessions in this period' }, { status: 422 });
  }

  const totals: Record<number, number> = {};
  for (const s of sessions) {
    const ct = db.prepare('SELECT rate FROM class_types WHERE id = ?').get(s.class_type_id) as { rate: number } | undefined;
    const rate = ct?.rate ?? 0;
    totals[s.coach_id] = (totals[s.coach_id] ?? 0) + rate;
  }

  const inserted: Invoice[] = [];
  for (const [coachId, total] of Object.entries(totals)) {
    const res = db.prepare('INSERT INTO invoices (coach_id, month, year, total) VALUES (?,?,?,?)').run(Number(coachId), month, year, total);
    inserted.push(db.prepare('SELECT * FROM invoices WHERE id = ?').get(res.lastInsertRowid) as Invoice);
  }

  return NextResponse.json(inserted, { status: 201 });
}
