import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  db.prepare('DELETE FROM team_members WHERE id = ?').run(Number(id));
  return new Response(null, { status: 204 });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const { name } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  db.prepare('UPDATE team_members SET name = ? WHERE id = ?').run(name.trim(), Number(id));
  const member = db.prepare('SELECT * FROM team_members WHERE id = ?').get(Number(id));
  return NextResponse.json(member);
}
