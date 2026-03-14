import db, { getProject } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
import { gitCommitAndPush, gitPullProduction, hostConfigFromProject } from '@/lib/ssh';
import { createPullRequest, mergePullRequest, gogsConfigFromProject } from '@/lib/gogs';

export interface Deployment {
  id: string;
  project_id: string;
  title: string;
  description: string;
  status: string;
  branch_source: string;
  branch_target: string;
  commit_message: string;
  pr_number: number | null;
  pr_url: string | null;
  initiated_by: string;
  steps_completed: string;
  error_log: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface DeploymentLog {
  id: string;
  deployment_id: string;
  step: string;
  status: string;
  output: string | null;
  error: string | null;
  started_at: string;
  completed_at: string | null;
}

export type PipelineStep = 'commit_push' | 'create_pr' | 'merge_pr' | 'pull_production';

export function createDeployment(data: {
  project_id: string;
  title: string;
  description?: string;
  commit_message: string;
  initiated_by: string;
}): Deployment {
  const project = getProject(data.project_id);
  if (!project) throw new Error('Project not found');

  const id = uuidv4();
  const branch_source = project.gogs_dev_branch || 'dev';
  const branch_target = project.gogs_base_branch || 'main';

  db.prepare(`
    INSERT INTO deployments (id, project_id, title, description, commit_message, branch_source, branch_target, initiated_by, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(id, data.project_id, data.title, data.description || '', data.commit_message, branch_source, branch_target, data.initiated_by);

  return db.prepare('SELECT * FROM deployments WHERE id = ?').get(id) as Deployment;
}

export function getDeployments(limit = 50, offset = 0, projectId?: string): Deployment[] {
  if (projectId) {
    return db.prepare(
      'SELECT * FROM deployments WHERE project_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
    ).all(projectId, limit, offset) as Deployment[];
  }
  return db.prepare(
    'SELECT * FROM deployments ORDER BY created_at DESC LIMIT ? OFFSET ?'
  ).all(limit, offset) as Deployment[];
}

export function getDeployment(id: string): Deployment | undefined {
  return db.prepare('SELECT * FROM deployments WHERE id = ?').get(id) as Deployment | undefined;
}

export function getDeploymentLogs(deploymentId: string): DeploymentLog[] {
  return db.prepare(
    'SELECT * FROM deployment_logs WHERE deployment_id = ? ORDER BY started_at ASC'
  ).all(deploymentId) as DeploymentLog[];
}

function addLog(deploymentId: string, step: string, status: string, output?: string, error?: string): string {
  const id = uuidv4();
  db.prepare(`
    INSERT INTO deployment_logs (id, deployment_id, step, status, output, error)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, deploymentId, step, status, output || null, error || null);
  return id;
}

function updateLog(logId: string, status: string, output?: string, error?: string): void {
  db.prepare(`
    UPDATE deployment_logs SET status = ?, output = ?, error = ?, completed_at = datetime('now') WHERE id = ?
  `).run(status, output || null, error || null, logId);
}

function updateDeployment(id: string, data: Partial<Deployment>): void {
  const sets: string[] = ["updated_at = datetime('now')"];
  const values: unknown[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (key !== 'id' && key !== 'created_at') {
      sets.push(`${key} = ?`);
      values.push(value);
    }
  }

  values.push(id);
  db.prepare(`UPDATE deployments SET ${sets.join(', ')} WHERE id = ?`).run(...values);
}

export async function executeStep(deploymentId: string, step: PipelineStep): Promise<{
  success: boolean;
  message: string;
}> {
  const deployment = getDeployment(deploymentId);
  if (!deployment) {
    return { success: false, message: 'Deployment not found' };
  }

  const project = getProject(deployment.project_id);
  if (!project) {
    return { success: false, message: 'Project not found for this deployment' };
  }

  const devHost = hostConfigFromProject(project, 'dev');
  const prodHost = hostConfigFromProject(project, 'prod');
  const gc = gogsConfigFromProject(project);

  const logId = addLog(deploymentId, step, 'running');
  updateDeployment(deploymentId, { status: `running_${step}` });

  try {
    let result: { success: boolean; message: string };

    switch (step) {
      case 'commit_push': {
        const sshResult = await gitCommitAndPush(
          devHost,
          deployment.commit_message,
          deployment.branch_source,
          project.git_author_name || undefined,
          project.git_author_email || undefined
        );
        result = {
          success: sshResult.code === 0,
          message: sshResult.stdout + (sshResult.stderr ? '\n' + sshResult.stderr : ''),
        };
        break;
      }

      case 'create_pr': {
        const prResult = await createPullRequest(
          gc,
          deployment.title,
          deployment.description || deployment.commit_message,
          deployment.branch_source,
          deployment.branch_target
        );
        if (prResult.ok && prResult.pr) {
          updateDeployment(deploymentId, {
            pr_number: prResult.pr.number,
            pr_url: prResult.pr.html_url,
          });
          result = { success: true, message: `PR #${prResult.pr.number} created: ${prResult.pr.html_url}` };
        } else {
          result = { success: false, message: prResult.error || 'Failed to create PR' };
        }
        break;
      }

      case 'merge_pr': {
        if (!deployment.pr_number) {
          result = { success: false, message: 'No PR number associated with this deployment' };
        } else {
          const mergeResult = await mergePullRequest(gc, deployment.pr_number);
          result = {
            success: mergeResult.ok,
            message: mergeResult.ok ? `PR #${deployment.pr_number} merged successfully` : (mergeResult.error || 'Merge failed'),
          };
        }
        break;
      }

      case 'pull_production': {
        const pullResult = await gitPullProduction(prodHost, deployment.branch_target);
        result = {
          success: pullResult.code === 0,
          message: pullResult.stdout + (pullResult.stderr ? '\n' + pullResult.stderr : ''),
        };
        break;
      }

      default:
        result = { success: false, message: `Unknown step: ${step}` };
    }

    updateLog(logId, result.success ? 'completed' : 'failed', result.message, result.success ? undefined : result.message);

    // Update steps completed
    const stepsCompleted = JSON.parse(deployment.steps_completed || '[]') as string[];
    if (result.success) {
      stepsCompleted.push(step);
      updateDeployment(deploymentId, {
        steps_completed: JSON.stringify(stepsCompleted),
        status: step === 'pull_production' ? 'completed' : `awaiting_next`,
      });
      if (step === 'pull_production') {
        updateDeployment(deploymentId, { completed_at: new Date().toISOString() });
      }
    } else {
      updateDeployment(deploymentId, {
        status: 'failed',
        error_log: result.message,
      });
    }

    return result;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    updateLog(logId, 'failed', undefined, errorMsg);
    updateDeployment(deploymentId, { status: 'failed', error_log: errorMsg });
    return { success: false, message: errorMsg };
  }
}

export async function runFullPipeline(deploymentId: string): Promise<{
  success: boolean;
  completedSteps: string[];
  failedStep?: string;
  error?: string;
}> {
  const steps: PipelineStep[] = ['commit_push', 'create_pr', 'merge_pr', 'pull_production'];
  const completedSteps: string[] = [];

  for (const step of steps) {
    const result = await executeStep(deploymentId, step);
    if (!result.success) {
      return {
        success: false,
        completedSteps,
        failedStep: step,
        error: result.message,
      };
    }
    completedSteps.push(step);
  }

  return { success: true, completedSteps };
}

export function deleteDeployment(id: string): void {
  db.prepare('DELETE FROM deployments WHERE id = ?').run(id);
}
