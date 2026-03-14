import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { getAllSettings, updateSettings } from '@/lib/db';

export async function GET() {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const settings = getAllSettings();
  // Mask secret values
  const masked = settings.map(s => ({
    ...s,
    value: s.is_secret && s.value ? '••••••••' : s.value,
  }));

  return NextResponse.json({ settings: masked });
}

export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { settings } = body as { settings: Record<string, string> };

  if (!settings || typeof settings !== 'object') {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  // Filter out masked values (don't overwrite secrets with mask)
  const filtered: Record<string, string> = {};
  for (const [key, value] of Object.entries(settings)) {
    if (value !== '••••••••') {
      filtered[key] = value;
    }
  }

  updateSettings(filtered);
  return NextResponse.json({ success: true });
}
