import { expandRRule } from './recurrence';
import type { getDb } from './db';

type Db = ReturnType<typeof getDb>;

interface MasterSession {
  id: number;
  date: string;
  start_time: string;
  end_time: string;
  venue: string | null;
  class_type_id: number | null;
  status: string;
  remarks: string | null;
  rrule: string;
  recurrence_master_id: number | null;
  is_cancelled: number;
}

/**
 * Auto-completes sessions whose end time has passed.
 * - Marks non-recurring scheduled sessions as 'completed'
 * - Marks past exception rows as 'completed'
 * - Creates 'completed' exception rows for past recurring occurrences that
 *   have no exception row yet (so they appear in invoices)
 *
 * Safe to call on every request — uses INSERT OR IGNORE / conditional updates.
 */
export function autoCompletePastSessions(db: Db): void {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  // 1. Auto-complete non-recurring past sessions
  db.prepare(`
    UPDATE sessions SET status = 'completed'
    WHERE status = 'scheduled'
      AND rrule IS NULL
      AND recurrence_master_id IS NULL
      AND is_cancelled = 0
      AND (date < ? OR (date = ? AND end_time <= ?))
  `).run(todayStr, todayStr, currentTime);

  // 2. Auto-complete past exception rows
  db.prepare(`
    UPDATE sessions SET status = 'completed'
    WHERE status = 'scheduled'
      AND recurrence_master_id IS NOT NULL
      AND is_cancelled = 0
      AND (date < ? OR (date = ? AND end_time <= ?))
  `).run(todayStr, todayStr, currentTime);

  // 3. Create completed exception rows for past recurring occurrences with no row yet
  // Look back up to 1 year so old sessions show in invoices
  const lookbackStart = new Date(now);
  lookbackStart.setFullYear(lookbackStart.getFullYear() - 1);

  const masters = db.prepare(`
    SELECT * FROM sessions
    WHERE rrule IS NOT NULL AND recurrence_master_id IS NULL AND is_cancelled = 0
  `).all() as MasterSession[];

  const insertException = db.prepare(`
    INSERT OR IGNORE INTO sessions
      (date, start_time, end_time, venue, class_type_id, status, remarks,
       recurrence_master_id, original_start, is_cancelled, start_datetime, end_datetime)
    VALUES (?,?,?,?,?,'completed',?,?,?,0,?,?)
  `);

  const getCoaches = db.prepare('SELECT coach_id FROM session_coaches WHERE session_id = ?');
  const getMembers = db.prepare('SELECT member_id FROM session_members WHERE session_id = ?');
  const insertCoach = db.prepare('INSERT OR IGNORE INTO session_coaches (session_id, coach_id) VALUES (?,?)');
  const insertMember = db.prepare('INSERT OR IGNORE INTO session_members (session_id, member_id) VALUES (?,?)');
  const checkExisting = db.prepare(
    'SELECT id FROM sessions WHERE recurrence_master_id = ? AND original_start = ?'
  );

  const autoFill = db.transaction(() => {
    for (const master of masters) {
      const dtstart = new Date(`${master.date}T${master.start_time}:00`);
      const occurrences = expandRRule(master.rrule, dtstart, lookbackStart, now);

      const [sh, sm] = master.start_time.split(':').map(Number);
      const [eh, em] = master.end_time.split(':').map(Number);
      const durMin = (eh * 60 + em) - (sh * 60 + sm);

      for (const occ of occurrences) {
        // Compute occurrence end time
        const occEnd = new Date(occ.getTime() + durMin * 60_000);
        if (occEnd > now) continue; // hasn't ended yet

        const occDate = occ.toISOString().slice(0, 10);
        const originalStart = `${occDate}T${master.start_time}`;

        // Skip if any row already exists for this occurrence
        const existing = checkExisting.get(master.id, originalStart);
        if (existing) continue;

        // Insert completed exception row
        const res = insertException.run(
          occDate, master.start_time, master.end_time,
          master.venue, master.class_type_id, master.remarks,
          master.id, originalStart,
          `${occDate}T${master.start_time}:00.000Z`,
          `${occDate}T${master.end_time}:00.000Z`,
        );

        const newId = res.lastInsertRowid as number;
        for (const row of getCoaches.all(master.id) as { coach_id: number }[]) {
          insertCoach.run(newId, row.coach_id);
        }
        for (const row of getMembers.all(master.id) as { member_id: number }[]) {
          insertMember.run(newId, row.member_id);
        }
      }
    }
  });

  autoFill();
}
