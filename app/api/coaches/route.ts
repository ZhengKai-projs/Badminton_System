import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { Coach } from '@/types';

const COACH_COLORS = [
  '#2d6a4f','#1a5fa8','#e07b2a','#8b5cf6',
  '#db2777','#0891b2','#dc2626','#65a30d',
];

export async function GET() {
  const db = getDb();
  const coaches = db.prepare('SELECT * FROM coaches ORDER BY id').all() as Coach[];
  return NextResponse.json(coaches);
}

export async function POST(req: Request) {
  const db = getDb();
  const { name, email, phone, role } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 });

  const existing = db.prepare('SELECT color FROM coaches').all() as { color: string }[];
  const usedColors = new Set(existing.map(c => c.color));
  const color = COACH_COLORS.find(c => !usedColors.has(c)) ?? COACH_COLORS[existing.length % COACH_COLORS.length];

  const result = db.prepare(
    'INSERT INTO coaches (name, color, email, phone, role, active) VALUES (?,?,?,?,?,1)'
  ).run(name.trim(), color, email ?? '', phone ?? '', role ?? 'Coach');

  return NextResponse.json(db.prepare('SELECT * FROM coaches WHERE id = ?').get(result.lastInsertRowid), { status: 201 });
}
