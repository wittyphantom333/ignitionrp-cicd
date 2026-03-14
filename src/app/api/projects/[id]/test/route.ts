import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { getProject } from '@/lib/db';
import { testSSHConnection, getGitStatus, hostConfigFromProject } from '@/lib/ssh';
import { testGogsConnection, gogsConfigFromProject } from '@/lib/gogs';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const body = await req.json();
  const { type } = body as { type: string };

  try {
    switch (type) {
      case 'dev_ssh': {
        const hc = hostConfigFromProject(project, 'dev');
        const result = await testSSHConnection(hc, 'dev');
        return NextResponse.json(result);
      }
      case 'prod_ssh': {
        const hc = hostConfigFromProject(project, 'prod');
        const result = await testSSHConnection(hc, 'prod');
        return NextResponse.json(result);
      }
      case 'gogs': {
        const gc = gogsConfigFromProject(project);
        const result = await testGogsConnection(gc);
        return NextResponse.json(result);
      }
      case 'dev_git': {
        const hc = hostConfigFromProject(project, 'dev');
        const result = await getGitStatus(hc, 'dev');
        return NextResponse.json({
          success: result.code === 0,
          message: result.stdout || result.stderr,
        });
      }
      case 'prod_git': {
        const hc = hostConfigFromProject(project, 'prod');
        const result = await getGitStatus(hc, 'prod');
        return NextResponse.json({
          success: result.code === 0,
          message: result.stdout || result.stderr,
        });
      }
      default:
        return NextResponse.json({ error: 'Unknown test type' }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
