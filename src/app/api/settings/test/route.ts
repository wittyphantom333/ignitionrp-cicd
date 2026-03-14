import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

// Connection tests are now per-project at /api/projects/[id]/test
// This route is kept for backward compatibility but returns a message directing to project tests
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { type } = body as { type: string };

  return NextResponse.json({
    success: false,
    message: `Connection tests for ${type} are now per-project. Go to Projects to test connections.`,
  });
}
