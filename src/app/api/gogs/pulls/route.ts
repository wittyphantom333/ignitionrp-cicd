import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { getProject } from '@/lib/db';
import { listPullRequests, gogsConfigFromProject } from '@/lib/gogs';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const projectId = req.nextUrl.searchParams.get('project_id');
  if (!projectId) {
    return NextResponse.json({ error: 'project_id is required' }, { status: 400 });
  }

  const project = getProject(projectId);
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const state = (req.nextUrl.searchParams.get('state') || 'open') as 'open' | 'closed' | 'all';
  const gc = gogsConfigFromProject(project);
  const result = await listPullRequests(gc, state);

  if (result.ok) {
    return NextResponse.json({ prs: result.prs });
  }

  return NextResponse.json({ error: result.error }, { status: 500 });
}
