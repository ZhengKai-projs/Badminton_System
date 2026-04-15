import { notFound } from 'next/navigation';
import { getDb } from '@/lib/db';
import ReadOnlyCalendar from '@/components/ReadOnlyCalendar';

export default async function ReadOnlyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = getDb();
  const row = db.prepare("SELECT value FROM settings WHERE key = 'share_token'").get() as { value: string } | undefined;
  if (!row || row.value !== token) notFound();
  return <ReadOnlyCalendar />;
}
