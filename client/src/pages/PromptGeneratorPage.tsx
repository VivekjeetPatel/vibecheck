import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  Download,
  RefreshCw,
  Sparkles,
  Save,
  Terminal,
  History,
  FileCode2,
} from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import {
  copyToClipboard,
  downloadPromptAsMarkdown,
  downloadPromptAsTxt,
} from '../lib/export';
import { useProjectStore } from '../store/useProjectStore';
import { useToast } from '../components/ui/Toast';
import { WorkflowStepper } from '../components/layout/WorkflowStepper';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { LoadingBlock } from '../components/ui/LoadingBlock';
import { Modal } from '../components/ui/Modal';
import { EDITOR_OPTIONS, TargetEditor } from '../types/domain';

export function PromptGeneratorPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { project, setProject } = useProjectStore();

  const latestPrompt = project?.prompts[0] ?? null;

  const [targetEditor, setTargetEditor] = useState<TargetEditor>(
    latestPrompt?.targetEditor ?? 'antigravity'
  );
  const [selectedPromptId, setSelectedPromptId] = useState<string>(latestPrompt?.id ?? '');
  const [editorText, setEditorText] = useState<string>(latestPrompt?.promptContent ?? '');
  const [extraInstructions, setExtraInstructions] = useState('');

  const [generating, setGenerating] = useState(false);
  const [improving, setImproving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string; retry?: () => void } | null>(null);

  const [improveOpen, setImproveOpen] = useState(false);
  const [improveGoal, setImproveGoal] = useState('');

  const activePrompt =
    project?.prompts.find((p) => p.id === selectedPromptId) ?? latestPrompt;

  useEffect(() => {
    if (activePrompt) {
      setEditorText(activePrompt.promptContent);
      setTargetEditor(activePrompt.targetEditor);
    }
  }, [activePrompt]);

  if (!project || !project.specification) {
    return (
      <div className="flex flex-col flex-1">
        <WorkflowStepper activeStep="prompt" />
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="font-display text-4xl uppercase">Specification required first</h1>
          <p className="mt-3 text-[#171613]/75">
            Generate and review your structured project specification before building your AI
            coding prompt.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button
              variant="outline"
              onClick={() => navigate(project ? '/discovery' : '/idea')}
            >
              {project ? 'Back to Discovery' : 'Start with an Idea'}
            </Button>
            {project && (
              <Button
                onClick={() => navigate('/specification')}
                icon={<ArrowRight className="h-4 w-4" />}
              >
                Open Specification
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generatePrompt({
        projectId: project.id,
        targetEditor,
        extraInstructions: extraInstructions.trim() || undefined,
      });
      setProject(res.project);
      setSelectedPromptId(res.prompt.id);
      setEditorText(res.prompt.promptContent);
      notify(
        `Generated v${res.prompt.version} prompt tailored for ${
          EDITOR_OPTIONS.find((e) => e.id === targetEditor)?.label ?? 'Universal'
        }!`,
        'success'
      );
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Failed to generate coding prompt.',
        code: apiErr?.code,
        retry: handleGenerate,
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleImprove = async () => {
    if (!editorText.trim()) return;
    setImproving(true);
    setError(null);
    try {
      const res = await api.improvePrompt({
        projectId: project.id,
        currentPrompt: editorText,
        targetEditor,
        improvementGoal: improveGoal.trim() || undefined,
      });
      setProject(res.project);
      setSelectedPromptId(res.prompt.id);
      setEditorText(res.prompt.promptContent);
      setImproveOpen(false);
      setImproveGoal('');
      notify(`Created improved prompt v${res.prompt.version}!`, 'success');
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Failed to improve coding prompt.',
        code: apiErr?.code,
      });
    } finally {
      setImproving(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!editorText.trim()) return;
    setSaving(true);
    try {
      const res = await api.updateProject(project.id, {
        latestPrompt: {
          id: activePrompt?.id,
          targetEditor,
          promptContent: editorText,
          notes: activePrompt?.notes,
        },
      });
      setProject(res.project);
      notify('Prompt edits saved.', 'success');
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      notify(apiErr?.message ?? 'Failed to save prompt edits.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!editorText.trim()) return;
    const ok = await copyToClipboard(editorText);
    if (ok) {
      setCopied(true);
      notify('Complete coding prompt copied to clipboard!', 'success');
      window.setTimeout(() => setCopied(false), 2600);
    } else {
      notify('Could not copy automatically — please select and copy manually.', 'error');
    }
  };

  const wordCount = editorText.trim() ? editorText.trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col flex-1">
      <WorkflowStepper activeStep={activePrompt ? 'export' : 'prompt'} />

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 mb-8 border-b-2 border-[#171613]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[#171613] text-[#F3C744] text-[10px] font-bold uppercase tracking-widest px-2.5 py-1">
                Steps 05–06 — AI Coding Prompt Generator
              </span>
              <span className="font-mono text-[11px] text-[#171613]/70">
                Source Spec: v{project.specification.version} ({project.specification.completenessScore}% complete)
              </span>
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-5xl uppercase leading-none text-[#171613]">
              Prompt <span className="text-[#F04B2B]">Studio</span>
            </h1>
            <p className="mt-2 text-sm text-[#171613]/75 max-w-2xl">
              Generate a tailored, implementation-ready coding prompt directly from{' '}
              <strong>{project.specification.projectTitle}</strong>. Regenerating preserves
              your original project specification untouched.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/specification')}
            icon={<ArrowLeft className="h-3.5 w-3.5" />}
          >
            Back to Spec
          </Button>
        </div>

        {/* Target Editor Selector */}
        <div className="mb-8">
          <div className="flex items-center justify-between gap-2 mb-3">
            <label className="text-xs font-bold uppercase tracking-widest text-[#171613]">
              1. Select Target AI Coding Environment
            </label>
            <span className="font-mono text-[11px] text-[#171613]/60">
              Defaults to Universal if unsure
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {EDITOR_OPTIONS.map((editor) => {
              const selected = targetEditor === editor.id;
              return (
                <button
                  key={editor.id}
                  type="button"
                  onClick={() => setTargetEditor(editor.id)}
                  className={`text-left p-4 border-2 border-[#171613] transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#171613] text-[#F3F0E7] brutal-shadow-orange'
                      : 'bg-white text-[#171613] hover:bg-[#F3C744]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm">{editor.label}</span>
                    <span
                      className={`font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 border ${
                        selected
                          ? 'bg-[#F04B2B] text-white border-[#F04B2B]'
                          : 'bg-[#F3F0E7] text-[#171613] border-[#171613]'
                      }`}
                    >
                      {editor.tag}
                    </span>
                  </div>
                  <p
                    className={`mt-1.5 text-xs leading-snug ${
                      selected ? 'text-[#F3F0E7]/80' : 'text-[#171613]/70'
                    }`}
                  >
                    {editor.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Extra Instructions + Generate Trigger */}
        <div className="border-2 border-[#171613] bg-white p-5 mb-8 flex flex-col md:flex-row md:items-end gap-4">
          <div className="flex-1">
            <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5">
              Optional Stack / Constraints Override
            </label>
            <input
              type="text"
              value={extraInstructions}
              onChange={(e) => setExtraInstructions(e.target.value)}
              placeholder="e.g., Use Next.js + Prisma + PostgreSQL, deploy on Vercel, focus on mobile-first UI..."
              className="w-full px-4 py-3 border-2 border-[#171613] text-sm bg-[#F3F0E7]/40 focus:outline-none focus:bg-white"
            />
          </div>
          <Button
            size="lg"
            onClick={handleGenerate}
            loading={generating}
            icon={<Terminal className="h-4 w-4" />}
            className="shrink-0"
          >
            {activePrompt ? 'Regenerate Prompt' : 'Generate Coding Prompt'}
          </Button>
        </div>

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

        {generating ? (
          <LoadingBlock
            title="Crafting your coding prompt"
            subtitle={`Tailoring all 20 architecture, security, API, testing, and agent operating sections for ${
              EDITOR_OPTIONS.find((e) => e.id === targetEditor)?.label
            }...`}
            steps={[
              'Reading confirmed, inferred & unresolved spec requirements',
              'Structuring frontend, backend, database & API contracts',
              'Embedding strict editor-specific operating rules & milestones',
            ]}
            activeStepIndex={1}
          />
        ) : activePrompt ? (
          <div className="space-y-4">
            {/* Version Switcher if multiple versions exist */}
            {project.prompts.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#171613]/70 mr-1">
                  <History className="h-3.5 w-3.5" /> Versions:
                </span>
                {project.prompts.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setSelectedPromptId(pr.id)}
                    className={`px-3 py-1 text-xs font-mono font-bold border-2 border-[#171613] cursor-pointer ${
                      pr.id === activePrompt.id
                        ? 'bg-[#F04B2B] text-white'
                        : 'bg-white text-[#171613] hover:bg-[#F3C744]'
                    }`}
                  >
                    v{pr.version} •{' '}
                    {EDITOR_OPTIONS.find((e) => e.id === pr.targetEditor)?.shortLabel}
                  </button>
                ))}
              </div>
            )}

            {/* Dark Editorial Prompt Editor */}
            <div className="border-2 border-[#171613] bg-[#171613] text-[#F3F0E7] brutal-shadow">
              {/* Top Action Bar */}
              <div className="px-4 sm:px-6 py-3.5 bg-[#171613] border-b-2 border-[#F3F0E7]/20 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <FileCode2 className="h-5 w-5 text-[#F04B2B]" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider">
                      Prompt v{activePrompt.version} —{' '}
                      <span className="text-[#F3C744]">
                        {EDITOR_OPTIONS.find((e) => e.id === activePrompt.targetEditor)?.label}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[#F3F0E7]/60">
                      {wordCount.toLocaleString()} words • {editorText.length.toLocaleString()} chars • Editable Markdown
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="yellow"
                    onClick={handleCopy}
                    icon={
                      copied ? (
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {copied ? 'Copied!' : 'Copy Prompt'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleSaveEdits}
                    loading={saving}
                    icon={<Save className="h-3.5 w-3.5" />}
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setImproveOpen(true)}
                    icon={<Sparkles className="h-3.5 w-3.5" />}
                  >
                    Improve Version
                  </Button>
                </div>
              </div>

              {activePrompt.notes && (
                <div className="px-6 py-2.5 bg-[#F04B2B]/15 border-b border-[#F3F0E7]/15 text-xs text-[#F3C744]">
                  <strong>Tailoring notes:</strong> {activePrompt.notes}
                </div>
              )}

              <textarea
                value={editorText}
                onChange={(e) => setEditorText(e.target.value)}
                spellCheck={false}
                className="w-full min-h-[540px] p-5 sm:p-7 bg-[#171613] text-[#F3F0E7] font-mono text-[13px] sm:text-sm leading-relaxed focus:outline-none resize-y"
              />

              {/* Bottom Export Bar */}
              <div className="px-4 sm:px-6 py-4 bg-[#F3F0E7] text-[#171613] border-t-2 border-[#171613] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      downloadPromptAsTxt(
                        project.specification!.projectTitle,
                        editorText,
                        activePrompt.version
                      );
                      notify('Downloaded prompt as .txt', 'success');
                    }}
                    icon={<Download className="h-3.5 w-3.5" />}
                  >
                    Download TXT
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      downloadPromptAsMarkdown(
                        project.specification!.projectTitle,
                        editorText,
                        activePrompt.version
                      );
                      notify('Downloaded prompt as .md', 'success');
                    }}
                    icon={<Download className="h-3.5 w-3.5" />}
                  >
                    Download Markdown
                  </Button>
                </div>

                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleGenerate}
                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Regenerate Fresh
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="border-2 border-[#171613] bg-white p-10 md:p-14 text-center">
            <div className="h-14 w-14 mx-auto bg-[#F04B2B] text-white border-2 border-[#171613] flex items-center justify-center mb-4">
              <Terminal className="h-7 w-7" />
            </div>
            <h2 className="font-display text-3xl sm:text-4xl uppercase">
              Ready to compile your coding prompt
            </h2>
            <p className="mt-2 text-sm text-[#171613]/75 max-w-lg mx-auto">
              Choose your preferred AI coding editor above and click &ldquo;Generate Coding
              Prompt&rdquo; to convert your 20-section specification into an executable prompt.
            </p>
          </div>
        )}
      </div>

      {/* Improve Prompt Modal */}
      <Modal
        open={improveOpen}
        onClose={() => setImproveOpen(false)}
        title="Generate Improved Version"
        subtitle="Preserves your original project specification"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#171613]/80">
            Tell Gemini what to sharpen in this new prompt version — leave blank for a
            comprehensive upgrade across contracts, edge cases, security, and testing.
          </p>
          <textarea
            value={improveGoal}
            onChange={(e) => setImproveGoal(e.target.value)}
            rows={4}
            placeholder="e.g., Add stricter database indexing & RLS rules, make the API error payload format explicit, or tighten the MVP scope..."
            className="w-full p-3.5 border-2 border-[#171613] bg-white text-sm"
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setImproveOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={improving}
              onClick={handleImprove}
              icon={<Sparkles className="h-4 w-4" />}
            >
              Generate v{(project.prompts[0]?.version ?? 0) + 1}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

