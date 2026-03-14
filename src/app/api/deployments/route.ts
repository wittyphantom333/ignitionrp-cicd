import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { createDeployment, getDeployments } from '@/lib/deployments';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const projectId = req.nextUrl.searchParams.get('project_id') || undefined;
  const deployments = getDeployments(50, 0, projectId);
  return NextResponse.json({ deployments });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { title, description, commit_message, project_id } = body as {
    title: string;
    description?: string;
    commit_message: string;
    project_id: string;
  };

  if (!title || !commit_message) {
    return NextResponse.json({ error: 'Title and commit message are required' }, { status: 400 });
  }

  if (!project_id) {
    return NextResponse.json({ error: 'Project is required' }, { status: 400 });
  }

  try {
    const deployment = createDeployment({
      project_id,
      title,
      description,
      commit_message,
      initiated_by: session.user.id,
    });

    return NextResponse.json({ deployment }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create deployment' },
      { status: 400 }
    );
  }
}
