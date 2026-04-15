import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { Coach } from '@/types';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();
  const coach = db.prepare('SELECT * FROM coaches WHERE id = ?').get(Number(id)) as Coach | undefined;
  if (!coach) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  db.prepare('UPDATE coaches SET name=?, color=?, email=?, phone=?, role=?, active=? WHERE id=?').run(
    body.name?.trim() ?? coach.name,
    body.color ?? coach.color,
    body.email ?? coach.email,
    body.phone ?? coach.phone,
    body.role ?? coach.role,
    body.active ?? coach.active,
    Number(id),
  );
  return NextResponse.json(db.prepare('SELECT * FROM coaches WHERE id = ?').get(Number(id)));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  getDb().prepare('DELETE FROM coaches WHERE id = ?').run(Number(id));
  return new Response(null, { status: 204 });
}
