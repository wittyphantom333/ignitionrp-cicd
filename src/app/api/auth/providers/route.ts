import { NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET() {
  // CFX login is enabled when there are users in the allowlist
  const count = db.prepare('SELECT COUNT(*) as count FROM allowed_cfx_users').get() as { count: number };

  return NextResponse.json({
    cfxEnabled: count.count > 0,
  });
}
