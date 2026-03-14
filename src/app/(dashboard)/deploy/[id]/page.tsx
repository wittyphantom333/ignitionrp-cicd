'use client';

import { useEffect, useState, useCallback, use } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  GitCommit,
  GitPullRequest,
  GitMerge,
  Download,
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Zap,
} from 'lucide-react';

interface DeploymentDetail {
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
  steps_completed: string;
  error_log: string | null;
  created_at: string;
  completed_at: string | null;
}

interface LogEntry {
  id: string;
  step: string;
  status: string;
  output: string | null;
  error: string | null;
  started_at: string;
  completed_at: string | null;
}

type Step = 'commit_push' | 'create_pr' | 'merge_pr' | 'pull_production';

const STEPS: { key: Step; label: string; icon: typeof GitCommit; description: string }[] = [
  { key: 'commit_push', label: 'Commit & Push', icon: GitCommit, description: 'Commit changes on dev server and push to remote' },
  { key: 'create_pr', label: 'Create PR', icon: GitPullRequest, description: 'Open a pull request on Gogs' },
  { key: 'merge_pr', label: 'Merge PR', icon: GitMerge, description: 'Merge the pull request into production branch' },
  { key: 'pull_production', label: 'Pull Production', icon: Download, description: 'Pull the latest code on production server' },
];

export default function DeploymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [deployment, setDeployment] = useState<DeploymentDetail | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningStep, setRunningStep] = useState<string | null>(null);
  const [stepResult, setStepResult] = useState<{ step: string; success: boolean; message: string } | null>(null);

  const fetchDeployment = useCallback(async () => {
    try {
      const res = await fetch(`/api/deployments/${id}`);
      const data = await res.json();
      setDeployment(data.deployment);
      setLogs(data.logs || []);
    } catch {
      // ignore
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchDeployment();
  }, [fetchDeployment]);

  const completedSteps = deployment ? JSON.parse(deployment.steps_completed || '[]') as string[] : [];
  const isFailed = deployment?.status === 'failed';
  const isCompleted = deployment?.status === 'completed';

  const executeStep = async (step: Step) => {
    setRunningStep(step);
    setStepResult(null);

    try {
      const res = await fetch(`/api/deployments/${id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step }),
      });

      const data = await res.json();
      setStepResult({ step, success: data.success, message: data.message });
      await fetchDeployment();
    } catch (err) {
      setStepResult({ step, success: false, message: 'Network error' });
    }

    setRunningStep(null);
  };

  const runAll = async () => {
    setRunningStep('all');
    setStepResult(null);

    try {
      const res = await fetch(`/api/deployments/${id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runAll: true }),
      });

      const data = await res.json();
      setStepResult({
        step: 'all',
        success: data.success,
        message: data.success
          ? 'Full pipeline completed successfully!'
          : `Failed at step: ${data.failedStep} - ${data.error}`,
      });
      await fetchDeployment();
    } catch {
      setStepResult({ step: 'all', success: false, message: 'Network error' });
    }

    setRunningStep(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted" />
      </div>
    );
  }

  if (!deployment) {
    return (
      <div className="text-center py-12">
        <p className="text-muted">Deployment not found</p>
        <Link href="/deploy" className="text-accent hover:text-accent-hover mt-2 inline-block">
          Back to deployments
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto fade-in">
      {/* Header */}
      <div className="mb-6">
        <Link href="/deploy" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to deployments
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{deployment.title}</h1>
            <p className="text-muted mt-1">{deployment.commit_message}</p>
            <div className="flex items-center gap-3 mt-2 text-xs text-muted">
              <span>{deployment.branch_source} → {deployment.branch_target}</span>
              {deployment.pr_number && (
                <a
                  href={deployment.pr_url || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent hover:text-accent-hover"
                >
                  PR #{deployment.pr_number}
                </a>
              )}
              <span>{new Date(deployment.created_at).toLocaleString()}</span>
            </div>
          </div>
          {!isCompleted && !runningStep && (
            <button
              onClick={runAll}
              className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition"
            >
              <Zap className="w-4 h-4" />
              Run All Steps
            </button>
          )}
        </div>
      </div>

      {/* Result Banner */}
      {stepResult && (
        <div className={`mb-6 p-4 rounded-xl border ${
          stepResult.success
            ? 'bg-success/10 border-success/20 text-success'
            : 'bg-danger/10 border-danger/20 text-danger'
        }`}>
          <div className="flex items-start gap-3">
            {stepResult.success ? <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />}
            <pre className="text-sm whitespace-pre-wrap break-words flex-1 font-mono">{stepResult.message}</pre>
          </div>
        </div>
      )}

      {/* Pipeline Steps */}
      <div className="space-y-3 mb-8">
        {STEPS.map((step, i) => {
          const isComplete = completedSteps.includes(step.key);
          const isRunning = runningStep === step.key || runningStep === 'all';
          const canRun = !isCompleted && !runningStep && (
            i === 0 || completedSteps.includes(STEPS[i - 1].key)
          );
          const log = logs.filter(l => l.step === step.key).pop();

          return (
            <div
              key={step.key}
              className={`bg-card border rounded-xl p-5 transition ${
                isComplete ? 'border-success/20' :
                isRunning ? 'border-accent/40' :
                'border-border'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    isComplete ? 'bg-success/10' :
                    isRunning ? 'bg-accent/10' :
                    'bg-background'
                  }`}>
                    {isComplete ? (
                      <CheckCircle2 className="w-5 h-5 text-success" />
                    ) : isRunning ? (
                      <Loader2 className="w-5 h-5 text-accent animate-spin" />
                    ) : (
                      <step.icon className="w-5 h-5 text-muted" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-sm">
                        Step {i + 1}: {step.label}
                      </h3>
                      {isComplete && <span className="text-[10px] bg-success/10 text-success px-1.5 py-0.5 rounded-full">Done</span>}
                    </div>
                    <p className="text-xs text-muted mt-0.5">{step.description}</p>
                  </div>
                </div>
                {canRun && !isComplete && (
                  <button
                    onClick={() => executeStep(step.key)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 text-accent hover:bg-accent/20 text-sm font-medium rounded-lg transition"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Run
                  </button>
                )}
                {isRunning && (
                  <span className="text-xs text-accent flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Running...
                  </span>
                )}
              </div>

              {/* Log output */}
              {log && log.output && (
                <div className="mt-3 p-3 bg-background rounded-lg border border-border">
                  <pre className="text-xs text-muted whitespace-pre-wrap font-mono max-h-40 overflow-y-auto">
                    {log.output}
                  </pre>
                </div>
              )}
              {log && log.error && (
                <div className="mt-3 p-3 bg-danger/5 rounded-lg border border-danger/20">
                  <pre className="text-xs text-danger whitespace-pre-wrap font-mono max-h-40 overflow-y-auto">
                    {log.error}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Completion Status */}
      {isCompleted && (
        <div className="bg-success/10 border border-success/20 rounded-xl p-5 text-center">
          <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-2" />
          <p className="font-semibold text-success">Deployment Complete</p>
          <p className="text-sm text-success/80 mt-1">
            Completed at {deployment.completed_at ? new Date(deployment.completed_at).toLocaleString() : 'N/A'}
          </p>
        </div>
      )}

      {isFailed && deployment.error_log && (
        <div className="bg-danger/10 border border-danger/20 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="w-5 h-5 text-danger" />
            <p className="font-semibold text-danger">Deployment Failed</p>
          </div>
          <pre className="text-sm text-danger/80 whitespace-pre-wrap font-mono">{deployment.error_log}</pre>
        </div>
      )}
    </div>
  );
}
