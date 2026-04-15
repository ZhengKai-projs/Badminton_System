import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { TeamMember } from '@/types';

export async function GET() {
  const db = getDb();
  const members = db.prepare('SELECT * FROM team_members ORDER BY name').all() as TeamMember[];
  return NextResponse.json(members);
}

export async function POST(req: Request) {
  const db = getDb();
  const { name } = await req.json();
  if (!name?.trim()) {
    return NextResponse.json({ error: 'Name required' }, { status: 400 });
  }
  const result = db.prepare('INSERT INTO team_members (name) VALUES (?)').run(name.trim());
  const member = db.prepare('SELECT * FROM team_members WHERE id = ?').get(result.lastInsertRowid) as TeamMember;
  return NextResponse.json(member, { status: 201 });
}
