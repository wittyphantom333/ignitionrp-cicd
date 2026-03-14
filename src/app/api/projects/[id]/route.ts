import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject, deleteProject } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // Mask secrets for non-admin (or always – admin edits via PUT)
  const safe = {
    ...project,
    gogs_token: project.gogs_token ? '••••••••' : '',
    dev_password: project.dev_password ? '••••••••' : '',
    dev_private_key: project.dev_private_key ? '••••••••' : '',
    prod_password: project.prod_password ? '••••••••' : '',
    prod_private_key: project.prod_private_key ? '••••••••' : '',
  };

  return NextResponse.json({ project: safe });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();

  // Strip masked values so we don't overwrite real secrets
  const secretFields = ['gogs_token', 'dev_password', 'dev_private_key', 'prod_password', 'prod_private_key'];
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (secretFields.includes(key) && value === '••••••••') continue;
    if (key === 'id' || key === 'created_at') continue;
    cleaned[key] = value;
  }

  const project = updateProject(id, cleaned);
  if (!project) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({ project });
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
  deleteProject(id);
  return NextResponse.json({ success: true });
}
