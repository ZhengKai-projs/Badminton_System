import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { ClassType } from '@/types';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();
  const ct = db.prepare('SELECT * FROM class_types WHERE id = ?').get(Number(id)) as ClassType | undefined;
  if (!ct) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  db.prepare('UPDATE class_types SET name=?, type=?, rate=?, color=? WHERE id=?').run(
    body.name?.trim() ?? ct.name, body.type ?? ct.type, body.rate ?? ct.rate, body.color ?? ct.color, Number(id)
  );
  return NextResponse.json(db.prepare('SELECT * FROM class_types WHERE id = ?').get(Number(id)));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  getDb().prepare('DELETE FROM class_types WHERE id = ?').run(Number(id));
  return new Response(null, { status: 204 });
}
