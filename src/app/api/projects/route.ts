import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { getProjects, getEnabledProjects, createProject } from '@/lib/db';

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Non-admins only see enabled projects
  const projects = session.user.role === 'admin' ? getProjects() : getEnabledProjects();

  // Mask secret fields for the response
  const safe = projects.map(p => ({
    ...p,
    gogs_token: p.gogs_token ? '••••••••' : '',
    dev_password: p.dev_password ? '••••••••' : '',
    dev_private_key: p.dev_private_key ? '••••••••' : '',
    prod_password: p.prod_password ? '••••••••' : '',
    prod_private_key: p.prod_private_key ? '••••••••' : '',
  }));

  return NextResponse.json({ projects: safe });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { name } = body as { name?: string };

  if (!name || !name.trim()) {
    return NextResponse.json({ error: 'Project name is required' }, { status: 400 });
  }

  const project = createProject({ ...body, name: name.trim() });
  return NextResponse.json({ project }, { status: 201 });
}
