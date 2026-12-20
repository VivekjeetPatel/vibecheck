import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Lightbulb, RotateCcw, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { useProjectStore } from '../store/useProjectStore';
import { useToast } from '../components/ui/Toast';
import { WorkflowStepper } from '../components/layout/WorkflowStepper';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { LoadingBlock } from '../components/ui/LoadingBlock';
import { DIMENSION_LABELS } from '../types/domain';

const EXAMPLE_IDEAS = [
  'I want to create a platform where college students can connect anonymously based on common interests.',
  'A lightweight web app for small bakeries to take pre-orders, track pickup time slots, and prevent daily overbooking.',
  'An AI-powered habit and study planner for exam prep that adapts daily schedules when a student misses a session.',
  'A neighborhood tool-sharing app where residents can lend drills, ladders, and camping gear with return reminders.',
];

export function IdeaInputPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { project, draftIdea, setDraftIdea, setProject, resetWorkspace } = useProjectStore();

  const [ideaText, setIdeaText] = useState(draftIdea || project?.initialIdea || '');
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  const handleAnalyze = async () => {
    const trimmed = ideaText.trim();
    if (trimmed.length < 10) {
      setError({
        message: 'Please describe your idea in at least a sentence (10+ characters) so Gemini can analyze it properly.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    setError(null);
    setLoading(true);
    setLoadingStep(0);
    setDraftIdea(trimmed);

    const timer1 = window.setTimeout(() => setLoadingStep(1), 1600);
    const timer2 = window.setTimeout(() => setLoadingStep(2), 3400);

    try {
      const { project: analyzedProject } = await api.analyzeIdea(trimmed);
      setProject(analyzedProject);
      notify('Idea analyzed across 15 dimensions! Preparing your discovery questions.', 'success');
      navigate('/discovery');
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Failed to analyze your idea. Please try again.',
        code: apiErr?.code,
      });
    } finally {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      setLoading(false);
    }
  };

  const handleReset = () => {
    resetWorkspace();
    setIdeaText('');
    setError(null);
    notify('Started a fresh workspace.', 'info');
  };

  return (
    <div className="flex flex-col flex-1">
      <WorkflowStepper activeStep="idea" />

      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 md:py-16">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-block bg-[#F04B2B] text-white text-[11px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 border-2 border-[#171613]">
              Step 01 — Idea Input
            </span>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl md:text-6xl uppercase leading-[0.95] text-[#171613]">
              What do you want
              <br />
              to <span className="text-[#F04B2B]">build?</span>
            </h1>
            <p className="mt-3 text-base text-[#171613]/80 max-w-2xl">
              Describe your concept in plain, natural language. You don&apos;t need technical
              buzzwords or a full plan — Gemini will figure out what&apos;s clear and ask
              smart questions about what&apos;s missing.
            </p>
          </div>

          {project && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Start Fresh
            </Button>
          )}
        </div>

        {error && (
          <div className="mb-6">
            <ErrorBanner
              message={error.message}
              code={error.code}
              onRetry={handleAnalyze}
              onDismiss={() => setError(null)}
            />
          </div>
        )}

        {loading ? (
          <LoadingBlock
            title="Analyzing your idea"
            subtitle="Evaluating your concept across 15 product, user, technical, and security dimensions..."
            steps={[
              'Understanding core problem, solution & audience',
              'Checking for ambiguities, missing scope & contradictions',
              'Prioritizing the smartest discovery questions to ask first',
            ]}
            activeStepIndex={loadingStep}
          />
        ) : (
          <div className="space-y-8">
            {/* Main Input Card */}
            <div className="border-2 border-[#171613] bg-white brutal-shadow">
              <div className="px-5 py-3 bg-[#171613] text-[#F3F0E7] flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-widest">
                  Raw Idea Canvas
                </span>
                <span className="text-xs font-mono text-[#F3C744]">
                  {ideaText.length} / 6000 chars
                </span>
              </div>
              <textarea
                value={ideaText}
                onChange={(e) => {
                  setIdeaText(e.target.value);
                  setDraftIdea(e.target.value);
                }}
                rows={7}
                maxLength={6000}
                placeholder="Example: I want to create a platform where college students can connect anonymously based on common interests..."
                className="w-full p-5 sm:p-6 text-base sm:text-lg leading-relaxed text-[#171613] placeholder:text-[#171613]/40 focus:outline-none resize-y bg-white"
              />
              <div className="px-5 py-4 bg-[#F3F0E7] border-t-2 border-[#171613] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <span className="text-xs text-[#171613]/70">
                  Tip: Include who it&apos;s for, the problem it solves, or any must-have feature if you already know.
                </span>
                <Button
                  size="lg"
                  onClick={handleAnalyze}
                  icon={<Sparkles className="h-4 w-4" />}
                  className="shrink-0"
                >
                  Analyze Idea &amp; Start Discovery
                </Button>
              </div>
            </div>

            {/* Example Ideas */}
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#171613]/70 mb-3">
                <Lightbulb className="h-4 w-4 text-[#F04B2B]" />
                <span>Need inspiration? Try an example idea:</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {EXAMPLE_IDEAS.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setIdeaText(example);
                      setDraftIdea(example);
                      setError(null);
                    }}
                    className="text-left p-4 border-2 border-[#171613] bg-white hover:bg-[#F3C744] transition-colors text-sm leading-snug text-[#171613] cursor-pointer"
                  >
                    &ldquo;{example}&rdquo;
                  </button>
                ))}
              </div>
            </div>

            {/* Previous Analysis Preview if returning to Step 1 */}
            {project?.analysis && (
              <div className="border-2 border-[#171613] bg-white p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b-2 border-[#171613]/15">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#F04B2B]">
                      Current Project Analysis
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl uppercase text-[#171613]">
                      {project.title}
                    </h2>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate('/discovery')}
                    icon={<ArrowRight className="h-3.5 w-3.5" />}
                  >
                    Continue Discovery ({project.session.progress}%)
                  </Button>
                </div>

                <p className="text-sm text-[#171613]/85 leading-relaxed mb-5">
                  {project.analysis.normalizedSummary}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {project.analysis.dimensionAssessments.map((dim) => {
                    const status = project.session.dimensionStatuses[dim.dimension] ?? dim.status;
                    return (
                      <div
                        key={dim.dimension}
                        className="flex items-center justify-between px-3 py-2 border border-[#171613]/30 bg-[#F3F0E7] text-xs"
                      >
                        <span className="font-semibold truncate pr-2">
                          {DIMENSION_LABELS[dim.dimension]}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[10px] uppercase font-bold shrink-0 ${
                            status === 'clear'
                              ? 'bg-[#171613] text-[#F3C744]'
                              : status === 'partial'
                                ? 'bg-[#F3C744] text-[#171613]'
                                : 'bg-[#F04B2B]/15 text-[#F04B2B]'
                          }`}
                        >
                          {status === 'clear' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <AlertCircle className="h-3 w-3" />
                          )}
                          {status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

