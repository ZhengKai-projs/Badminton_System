import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { Invoice } from '@/types';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(Number(id)) as Invoice | undefined;
  if (!inv) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  db.prepare('UPDATE invoices SET adjustment=?, adjustment_note=?, status=? WHERE id=?').run(
    body.adjustment ?? inv.adjustment,
    body.adjustment_note ?? inv.adjustment_note,
    body.status ?? inv.status,
    Number(id),
  );
  return NextResponse.json(db.prepare('SELECT * FROM invoices WHERE id = ?').get(Number(id)));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  getDb().prepare('DELETE FROM invoices WHERE id = ?').run(Number(id));
  return new Response(null, { status: 204 });
}
