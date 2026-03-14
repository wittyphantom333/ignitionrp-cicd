import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { getDeployment, getDeploymentLogs, deleteDeployment } from '@/lib/deployments';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const deployment = getDeployment(id);
  if (!deployment) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const logs = getDeploymentLogs(id);
  return NextResponse.json({ deployment, logs });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  deleteDeployment(id);
  return NextResponse.json({ success: true });
}
