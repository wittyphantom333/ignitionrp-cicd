import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { executeStep, runFullPipeline, type PipelineStep } from '@/lib/deployments';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const { step, runAll } = body as { step?: PipelineStep; runAll?: boolean };

  try {
    if (runAll) {
      const result = await runFullPipeline(id);
      return NextResponse.json(result);
    }

    if (!step) {
      return NextResponse.json({ error: 'Step or runAll is required' }, { status: 400 });
    }

    const validSteps: PipelineStep[] = ['commit_push', 'create_pr', 'merge_pr', 'pull_production'];
    if (!validSteps.includes(step)) {
      return NextResponse.json({ error: 'Invalid step' }, { status: 400 });
    }

    const result = await executeStep(id, step);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}
