import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
  const db = getDb();
  let row = db.prepare("SELECT value FROM settings WHERE key = 'share_token'").get() as { value: string } | undefined;
  if (!row) {
    const token = uuidv4();
    db.prepare("INSERT INTO settings (key, value) VALUES ('share_token', ?)").run(token);
    row = { value: token };
  }
  return NextResponse.json({ token: row.value });
}
