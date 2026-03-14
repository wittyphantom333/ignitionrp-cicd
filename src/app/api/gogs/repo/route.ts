import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { getProject } from '@/lib/db';
import { getRepoBranches, getRepoInfo, gogsConfigFromProject } from '@/lib/gogs';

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

  const gc = gogsConfigFromProject(project);
  const type = req.nextUrl.searchParams.get('type') || 'info';

  if (type === 'branches') {
    const result = await getRepoBranches(gc);
    return result.ok
      ? NextResponse.json({ branches: result.branches })
      : NextResponse.json({ error: result.error }, { status: 500 });
  }

  const result = await getRepoInfo(gc);
  return result.ok
    ? NextResponse.json({ repo: result.data })
    : NextResponse.json({ error: result.error }, { status: 500 });
}
