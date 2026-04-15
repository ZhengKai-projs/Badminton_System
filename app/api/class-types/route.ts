import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { ClassType } from '@/types';

export async function GET() {
  const db = getDb();
  return NextResponse.json(db.prepare('SELECT * FROM class_types ORDER BY id').all());
}

export async function POST(req: Request) {
  const db = getDb();
  const { name, type, rate, color } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  const result = db.prepare('INSERT INTO class_types (name, type, rate, color) VALUES (?,?,?,?)').run(name.trim(), type ?? 'school', rate ?? 80, color ?? 'school');
  return NextResponse.json(db.prepare('SELECT * FROM class_types WHERE id = ?').get(result.lastInsertRowid), { status: 201 });
}
