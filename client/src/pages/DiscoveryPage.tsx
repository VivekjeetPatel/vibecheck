import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  SkipForward,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileText,
  Layers,
  Save,
  Plus,
} from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { useProjectStore } from '../store/useProjectStore';
import { useToast } from '../components/ui/Toast';
import { WorkflowStepper } from '../components/layout/WorkflowStepper';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { LoadingBlock } from '../components/ui/LoadingBlock';
import { Modal } from '../components/ui/Modal';
import {
  DISCOVERY_DIMENSIONS,
  DIMENSION_LABELS,
  DiscoveryQuestion,
  QuestionHelp,
} from '../types/domain';

export function DiscoveryPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { project, setProject } = useProjectStore();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftAnswer, setDraftAnswer] = useState('');
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);

  const [loadingBatch, setLoadingBatch] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [generatingSpec, setGeneratingSpec] = useState(false);
  const [showDimensions, setShowDimensions] = useState(false);

  const [error, setError] = useState<{ message: string; code?: string; retry?: () => void } | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{
    clarity: string;
    feedback: string;
    contradictions: string[];
    followUpAdded: boolean;
  } | null>(null);

  const [helpOpen, setHelpOpen] = useState(false);
  const [helpLoading, setHelpLoading] = useState(false);
  const [helpData, setHelpData] = useState<QuestionHelp | null>(null);

  const questions = project?.questions ?? [];
  const answerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of project?.answers ?? []) {
      map.set(a.questionId, a.answer);
    }
    return map;
  }, [project?.answers]);

  const currentQuestion: DiscoveryQuestion | undefined = questions[currentIndex];

  // Hydrate input box when switching questions
  useEffect(() => {
    if (!currentQuestion) {
      setDraftAnswer('');
      setSelectedOptions([]);
      return;
    }
    const existing = answerMap.get(currentQuestion.id) ?? '';
    setDraftAnswer(existing);
    if (currentQuestion.questionType === 'multi_choice' && existing) {
      const parts = existing
        .split(';')
        .map((p) => p.trim())
        .filter(Boolean);
      setSelectedOptions(parts.filter((p) => currentQuestion.suggestedAnswers.includes(p)));
    } else if (currentQuestion.questionType === 'single_choice' && existing) {
      setSelectedOptions(
        currentQuestion.suggestedAnswers.includes(existing) ? [existing] : []
      );
    } else {
      setSelectedOptions([]);
    }
    setLastFeedback(null);
  }, [currentQuestion, answerMap]);

  const fetchMoreQuestions = useCallback(
    async (skipOptional = false) => {
      if (!project) return;
      setLoadingBatch(true);
      setError(null);
      try {
        const res = await api.generateQuestions({
          projectId: project.id,
          batchSize: 4,
          skipOptional,
        });
        const prevLen = project.questions.length;
        setProject(res.project);
        if (res.newQuestions.length > 0) {
          setCurrentIndex(prevLen);
          notify(`Generated ${res.newQuestions.length} new discovery questions.`, 'success');
        } else if (res.isDiscoveryComplete) {
          notify(
            res.completionReason || 'Discovery looks complete! Ready to generate your specification.',
            'success'
          );
        }
      } catch (err) {
        const apiErr = err instanceof ApiClientError ? err : null;
        setError({
          message: apiErr?.message ?? 'Failed to generate discovery questions.',
          code: apiErr?.code,
          retry: () => fetchMoreQuestions(skipOptional),
        });
      } finally {
        setLoadingBatch(false);
      }
    },
    [project, setProject, notify]
  );

  // Auto-generate initial question batch when arriving with analyzed project and zero questions
  useEffect(() => {
    if (project && project.questions.length === 0 && !loadingBatch && !error) {
      void fetchMoreQuestions(false);
    }
  }, [project, loadingBatch, error, fetchMoreQuestions]);

  if (!project) {
    return (
      <div className="flex flex-col flex-1">
        <WorkflowStepper activeStep="discovery" />
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="font-display text-4xl uppercase">No active idea yet</h1>
          <p className="mt-3 text-[#171613]/75">
            Start by describing what you want to build so Gemini can run your discovery session.
          </p>
          <div className="mt-6">
            <Button onClick={() => navigate('/idea')} icon={<ArrowRight className="h-4 w-4" />}>
              Go to Idea Input
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const handleToggleOption = (option: string) => {
    if (!currentQuestion) return;
    if (currentQuestion.questionType === 'single_choice') {
      setSelectedOptions([option]);
      setDraftAnswer(option);
      return;
    }
    if (currentQuestion.questionType === 'multi_choice') {
      setSelectedOptions((prev) => {
        const exists = prev.includes(option);
        const next = exists ? prev.filter((o) => o !== option) : [...prev, option];
        setDraftAnswer(next.join('; '));
        return next;
      });
      return;
    }
    // For text/textarea, clicking a suggestion fills or appends it
    setDraftAnswer((prev) => (prev.trim() ? `${prev.trim()} ${option}` : option));
  };

  const handleSaveProgress = async () => {
    try {
      await api.updateProject(project.id, { currentStage: 'discovery' });
      notify('Discovery progress saved.', 'success');
    } catch {
      notify('Progress is cached locally in your browser.', 'info');
    }
  };

  const handleSubmitAnswer = async (skip = false) => {
    if (!currentQuestion) return;
    if (!skip && !draftAnswer.trim()) {
      setError({
        message: 'Enter an answer, pick a suggestion, or click Skip if this question is irrelevant.',
        code: 'EMPTY_ANSWER',
      });
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await api.submitAnswer({
        projectId: project.id,
        questionId: currentQuestion.id,
        answer: skip ? '' : draftAnswer.trim(),
        skipped: skip,
      });

      setProject(res.project);

      if (skip) {
        notify('Question skipped.', 'info');
        if (currentIndex < res.project.questions.length - 1) {
          setCurrentIndex(currentIndex + 1);
        }
        return;
      }

      const evalData = res.evaluation;
      if (evalData) {
        setLastFeedback({
          clarity: evalData.clarity,
          feedback: evalData.feedback,
          contradictions: evalData.contradictionsDetected,
          followUpAdded: Boolean(res.followUpQuestion),
        });

        if (res.followUpQuestion) {
          notify('Gemini added a quick follow-up to clarify an ambiguity.', 'info');
          const followUpIdx = res.project.questions.findIndex(
            (q) => q.id === res.followUpQuestion!.id
          );
          if (followUpIdx >= 0) {
            setCurrentIndex(followUpIdx);
            return;
          }
        } else {
          notify('Answer saved & analyzed!', 'success');
        }
      }

      if (currentIndex < res.project.questions.length - 1) {
        setCurrentIndex(currentIndex + 1);
      }
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Could not submit your answer. Please retry.',
        code: apiErr?.code,
        retry: () => handleSubmitAnswer(skip),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleNeedHelp = async () => {
    if (!currentQuestion) return;
    setHelpOpen(true);
    setHelpLoading(true);
    setHelpData(null);
    try {
      const data = await api.getQuestionHelp(project.id, currentQuestion.id);
      setHelpData(data);
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      notify(apiErr?.message ?? 'Unable to fetch help right now.', 'error');
      setHelpOpen(false);
    } finally {
      setHelpLoading(false);
    }
  };

  const handleGenerateSpecification = async () => {
    setError(null);
    setGeneratingSpec(true);
    try {
      const res = await api.generateSpecification(project.id);
      setProject(res.project);
      notify('Structured 20-section specification generated!', 'success');
      navigate('/specification');
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Failed to generate specification.',
        code: apiErr?.code,
        retry: handleGenerateSpecification,
      });
    } finally {
      setGeneratingSpec(false);
    }
  };

  const answeredCount = project.answers.length;
  const allCurrentAnswered =
    questions.length > 0 &&
    questions.every((q) => answerMap.has(q.id) || q.skipped);

  return (
    <div className="flex flex-col flex-1">
      <WorkflowStepper activeStep="discovery" />

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        {/* Top Project Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-8 border-b-2 border-[#171613]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="bg-[#171613] text-[#F3C744] text-[10px] font-bold uppercase tracking-widest px-2.5 py-1">
                Step 02 — AI Discovery
              </span>
              {project.analysis?.projectType && (
                <span className="font-mono text-[11px] text-[#171613]/70">
                  {project.analysis.projectType}
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl uppercase leading-none text-[#171613] truncate">
              {project.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDimensions((prev) => !prev)}
              icon={<Layers className="h-3.5 w-3.5" />}
            >
              15 Dimensions
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveProgress}
              icon={<Save className="h-3.5 w-3.5" />}
            >
              Save
            </Button>
            <Button
              variant="yellow"
              size="sm"
              onClick={handleGenerateSpecification}
              loading={generatingSpec}
              disabled={answeredCount === 0}
              icon={<FileText className="h-3.5 w-3.5" />}
            >
              Generate Spec
            </Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider mb-2">
            <span>Discovery Completeness</span>
            <span className="font-mono">
              {project.session.progress}% • {answeredCount} answered
            </span>
          </div>
          <div className="h-4 w-full bg-white border-2 border-[#171613] overflow-hidden">
            <div
              className="h-full bg-[#F04B2B] transition-all duration-500"
              style={{ width: `${Math.max(4, project.session.progress)}%` }}
            />
          </div>
        </div>

        {/* Contradictions Banner */}
        {project.session.contradictions.length > 0 && (
          <div className="mb-6 border-2 border-[#171613] bg-[#F3C744] p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-[#171613]" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider">
                  Potential Contradictions Detected
                </div>
                <ul className="mt-1.5 space-y-1 text-sm text-[#171613]">
                  {project.session.contradictions.map((c) => (
                    <li key={c}>• {c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Dimension Map (Collapsible) */}
        {showDimensions && (
          <div className="mb-8 border-2 border-[#171613] bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold uppercase tracking-wider text-xs">
                15 Discovery Dimensions Status
              </h2>
              <span className="text-[11px] font-mono text-[#171613]/60">
                Clear / Partial / Missing
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {DISCOVERY_DIMENSIONS.map((dim) => {
                const status = project.session.dimensionStatuses[dim] ?? 'missing';
                const assessment = project.analysis?.dimensionAssessments.find(
                  (a) => a.dimension === dim
                );
                return (
                  <div
                    key={dim}
                    className="border border-[#171613]/30 bg-[#F3F0E7] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{DIMENSION_LABELS[dim]}</span>
                      <span
                        className={`px-1.5 py-0.5 font-mono text-[10px] uppercase font-bold shrink-0 ${
                          status === 'clear'
                            ? 'bg-[#171613] text-[#F3C744]'
                            : status === 'partial'
                              ? 'bg-[#F3C744] text-[#171613]'
                              : 'bg-[#F04B2B] text-white'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                    {assessment?.summary && (
                      <p className="mt-1.5 text-[11px] text-[#171613]/75 leading-snug">
                        {assessment.summary}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6">
            <ErrorBanner
              message={error.message}
              code={error.code}
              onRetry={error.retry}
              onDismiss={() => setError(null)}
            />
          </div>
        )}

        {generatingSpec ? (
          <LoadingBlock
            title="Writing your project specification"
            subtitle="Synthesizing your idea and confirmed answers into 20 structured sections with honest certainty tags..."
            steps={[
              'Consolidating confirmed requirements vs. inferred assumptions',
              'Drafting user roles, functional & non-functional requirements',
              'Mapping MVP scope, data model, security & open questions',
            ]}
            activeStepIndex={1}
          />
        ) : loadingBatch ? (
          <LoadingBlock
            title="Generating tailored questions"
            subtitle="Gemini is picking the highest-value missing details for your specific project — never asking what you already answered."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT: Question Queue Mini-Nav */}
            <aside className="lg:col-span-3 order-2 lg:order-1">
              <div className="border-2 border-[#171613] bg-white">
                <div className="px-4 py-3 bg-[#171613] text-[#F3F0E7] flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-widest">
                    Questions ({questions.length})
                  </span>
                </div>
                <div className="max-h-[420px] overflow-y-auto divide-y divide-[#171613]/15">
                  {questions.map((q, idx) => {
                    const isAnswered = answerMap.has(q.id);
                    const isActive = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-start gap-2.5 ${
                          isActive
                            ? 'bg-[#F3C744] text-[#171613]'
                            : 'hover:bg-[#F3F0E7] text-[#171613]'
                        }`}
                      >
                        <span className="font-mono text-[11px] font-bold mt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#F04B2B] truncate">
                            {DIMENSION_LABELS[q.category]}
                            {q.isFollowUp ? ' • Follow-up' : ''}
                          </div>
                          <div className="text-xs font-medium line-clamp-2 mt-0.5">
                            {q.question}
                          </div>
                        </div>
                        <span className="shrink-0 mt-0.5">
                          {isAnswered ? (
                            <CheckCircle2 className="h-4 w-4 text-[#171613]" />
                          ) : q.skipped ? (
                            <span className="text-[9px] font-mono uppercase bg-[#171613]/15 px-1">
                              skip
                            </span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="p-3 bg-[#F3F0E7] border-t-2 border-[#171613]">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchMoreQuestions(false)}
                    className="w-full"
                    icon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Ask More Questions
                  </Button>
                </div>
              </div>
            </aside>

            {/* RIGHT: Main Focused Question Card */}
            <main className="lg:col-span-9 order-1 lg:order-2 space-y-6">
              {currentQuestion ? (
                <div className="border-2 border-[#171613] bg-white brutal-shadow">
                  {/* Question Header */}
                  <div className="px-6 py-4 bg-[#171613] text-[#F3F0E7] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-[#F04B2B] text-white text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                        {DIMENSION_LABELS[currentQuestion.category]}
                      </span>
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 border ${
                          currentQuestion.isRequired
                            ? 'border-[#F3C744] text-[#F3C744]'
                            : 'border-[#F3F0E7]/40 text-[#F3F0E7]/70'
                        }`}
                      >
                        {currentQuestion.isRequired ? 'Essential' : 'Optional'}
                      </span>
                      {currentQuestion.isFollowUp && (
                        <span className="text-[10px] font-mono uppercase bg-[#F3C744] text-[#171613] px-2 py-0.5 font-bold">
                          Follow-Up Clarification
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs text-[#F3F0E7]/80">
                      Question {currentIndex + 1} of {questions.length}
                    </span>
                  </div>

                  {/* Question Body */}
                  <div className="p-6 md:p-8">
                    <h2 className="text-2xl md:text-3xl font-bold leading-snug text-[#171613]">
                      {currentQuestion.question}
                    </h2>
                    <p className="mt-2.5 text-sm text-[#171613]/70 border-l-4 border-[#F3C744] pl-3">
                      <strong>Why this matters:</strong> {currentQuestion.whyItMatters}
                    </p>

                    {/* Suggested Answers */}
                    {currentQuestion.suggestedAnswers.length > 0 && (
                      <div className="mt-6">
                        <div className="text-[11px] font-bold uppercase tracking-widest text-[#171613]/60 mb-2.5">
                          {currentQuestion.questionType === 'multi_choice'
                            ? 'Select all that apply (or type your own below):'
                            : currentQuestion.questionType === 'single_choice'
                              ? 'Pick one option (or customize below):'
                              : 'Quick suggestions (click to use or edit):'}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {currentQuestion.suggestedAnswers.map((option) => {
                            const selected =
                              selectedOptions.includes(option) ||
                              (currentQuestion.questionType === 'single_choice' &&
                                draftAnswer.trim() === option.trim());
                            return (
                              <button
                                key={option}
                                type="button"
                                onClick={() => handleToggleOption(option)}
                                className={`text-left px-3.5 py-2 text-sm border-2 border-[#171613] transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#171613] text-[#F3C744] font-semibold'
                                    : 'bg-[#F3F0E7] text-[#171613] hover:bg-[#F3C744]'
                                }`}
                              >
                                {option}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Answer Input */}
                    <div className="mt-6">
                      <label className="block text-[11px] font-bold uppercase tracking-widest text-[#171613]/70 mb-2">
                        Your Answer
                      </label>
                      {currentQuestion.questionType === 'text' ? (
                        <input
                          type="text"
                          value={draftAnswer}
                          onChange={(e) => setDraftAnswer(e.target.value)}
                          placeholder="Type your answer here..."
                          className="w-full px-4 py-3.5 border-2 border-[#171613] bg-white text-base focus:outline-none focus:bg-[#FFFDF7]"
                        />
                      ) : (
                        <textarea
                          value={draftAnswer}
                          onChange={(e) => setDraftAnswer(e.target.value)}
                          rows={4}
                          placeholder="Explain in your own words — even a short rough answer helps..."
                          className="w-full px-4 py-3.5 border-2 border-[#171613] bg-white text-base leading-relaxed focus:outline-none focus:bg-[#FFFDF7] resize-y"
                        />
                      )}
                    </div>

                    {/* Help Trigger */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleNeedHelp}
                        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F04B2B] hover:text-[#171613] border-b-2 border-[#F04B2B] hover:border-[#171613] pb-0.5 cursor-pointer"
                      >
                        <HelpCircle className="h-4 w-4" />
                        <span>I need help answering this</span>
                      </button>

                      {answerMap.has(currentQuestion.id) && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#171613]/70">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#F04B2B]" />
                          Previously answered (you can update it)
                        </span>
                      )}
                    </div>

                    {/* Evaluation Feedback Banner */}
                    {lastFeedback && (
                      <div className="mt-5 p-4 border-2 border-[#171613] bg-[#F3F0E7] text-sm">
                        <div className="font-bold uppercase tracking-wider text-[11px] text-[#F04B2B]">
                          Gemini Feedback — {lastFeedback.clarity}
                        </div>
                        <p className="mt-1">{lastFeedback.feedback}</p>
                      </div>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="px-6 py-4 bg-[#F3F0E7] border-t-2 border-[#171613] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentIndex === 0 || submitting}
                        onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                        icon={<ArrowLeft className="h-3.5 w-3.5" />}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={submitting}
                        onClick={() => handleSubmitAnswer(true)}
                        icon={<SkipForward className="h-3.5 w-3.5" />}
                      >
                        Skip
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        size="md"
                        loading={submitting}
                        onClick={() => handleSubmitAnswer(false)}
                        icon={<ArrowRight className="h-4 w-4" />}
                      >
                        {currentIndex < questions.length - 1
                          ? 'Save & Next'
                          : 'Save Answer'}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Completion / Next Batch Panel */}
              {(allCurrentAnswered || project.session.isComplete || answeredCount >= 4) && (
                <div className="border-2 border-[#171613] bg-[#F3C744] p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 brutal-shadow-sm">
                  <div>
                    <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#171613]">
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {project.session.isComplete
                          ? 'Ready for Project Specification!'
                          : 'Want to go deeper or draft your spec?'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#171613]/85">
                      You&apos;ve answered {answeredCount} questions ({project.session.progress}% dimension coverage). Generate your 20-section specification now or ask another round of questions.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fetchMoreQuestions(false)}
                      icon={<Plus className="h-3.5 w-3.5" />}
                    >
                      More Questions
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={handleGenerateSpecification}
                      loading={generatingSpec}
                      icon={<FileText className="h-4 w-4" />}
                    >
                      Generate Specification
                    </Button>
                  </div>
                </div>
              )}
            </main>
          </div>
        )}
      </div>

      {/* Help Modal ("I need help answering this") */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Need help with this question?"
        subtitle={currentQuestion ? DIMENSION_LABELS[currentQuestion.category] : undefined}
      >
        {helpLoading ? (
          <div className="py-10 text-center text-sm font-medium">
            <div className="inline-flex gap-1.5 mb-3">
              <span className="h-3 w-3 bg-[#F04B2B] animate-bounce" />
              <span className="h-3 w-3 bg-[#F3C744] animate-bounce [animation-delay:-0.15s]" />
              <span className="h-3 w-3 bg-[#171613] animate-bounce [animation-delay:-0.3s]" />
            </div>
            <div>Gemini is preparing a plain-English explanation and examples...</div>
          </div>
        ) : helpData ? (
          <div className="space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#F04B2B] mb-1.5">
                What this question really asks
              </div>
              <p className="text-sm leading-relaxed text-[#171613]">
                {helpData.plainExplanation}
              </p>
            </div>
            <div className="bg-[#F3C744] border-2 border-[#171613] p-4">
              <div className="text-[11px] font-bold uppercase tracking-widest mb-1">
                Beginner Tip
              </div>
              <p className="text-sm text-[#171613]">{helpData.beginnerTip}</p>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#171613]/70 mb-2">
                Click any example answer to use it:
              </div>
              <div className="space-y-2">
                {helpData.exampleAnswers.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setDraftAnswer(ex);
                      setHelpOpen(false);
                      notify('Example answer added — edit it to fit your idea!', 'info');
                    }}
                    className="w-full text-left p-3.5 border-2 border-[#171613] bg-white hover:bg-[#171613] hover:text-[#F3F0E7] transition-colors text-sm cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

