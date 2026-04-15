import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET() {
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);

  const activeCoaches = (db.prepare("SELECT COUNT(*) AS n FROM coaches WHERE active = 1").get() as { n: number }).n;
  const thisWeekSessions = (db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE date >= ? AND date <= ? AND status = 'scheduled' AND is_cancelled = 0 AND rrule IS NULL").get(today, weekEnd) as { n: number }).n;
  const completedThisMonth = (db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE date LIKE ? AND status = 'completed'").get(`${thisMonth}%`) as { n: number }).n;
  const draftPayable = (db.prepare("SELECT COALESCE(SUM(total + adjustment), 0) AS n FROM invoices WHERE status = 'draft'").get() as { n: number }).n;

  const upcoming = db.prepare(`
    SELECT s.id, s.date, s.start_time, s.end_time, s.venue, s.status,
           ct.name AS class_type_name, ct.color AS class_type_color
    FROM sessions s
    LEFT JOIN class_types ct ON s.class_type_id = ct.id
    WHERE s.date >= ? AND s.date <= ? AND s.is_cancelled = 0 AND s.rrule IS NULL
    ORDER BY s.date, s.start_time LIMIT 10
  `).all(today, weekEnd);

  // Add coach names to upcoming
  const upcomingWithCoaches = (upcoming as { id: number }[]).map(s => ({
    ...s,
    coaches: (db.prepare(`SELECT c.name FROM coaches c JOIN session_coaches sc ON sc.coach_id = c.id WHERE sc.session_id = ?`).all(s.id) as { name: string }[]).map(c => c.name),
  }));

  const recentInvoices = db.prepare(`
    SELECT i.*, c.name AS coach_name, c.color AS coach_color
    FROM invoices i JOIN coaches c ON i.coach_id = c.id
    ORDER BY i.year DESC, i.month DESC LIMIT 8
  `).all();

  return NextResponse.json({ activeCoaches, thisWeekSessions, completedThisMonth, draftPayable, upcoming: upcomingWithCoaches, recentInvoices });
}
