import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Edit3,
  Save,
  RefreshCw,
  Plus,
  Trash2,
  Download,
  AlertCircle,
  Sparkles,
  Check,
  X,
} from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { downloadTextFile, specificationToMarkdown } from '../lib/export';
import { useProjectStore } from '../store/useProjectStore';
import { useToast } from '../components/ui/Toast';
import { WorkflowStepper } from '../components/layout/WorkflowStepper';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { LoadingBlock } from '../components/ui/LoadingBlock';
import { Modal } from '../components/ui/Modal';
import {
  ProjectSpecification,
  RequirementCertainty,
  SpecificationSection,
} from '../types/domain';

const CERTAINTY_BADGE: Record<RequirementCertainty, { label: string; cls: string }> = {
  confirmed: { label: 'Confirmed', cls: 'bg-[#171613] text-[#F3C744]' },
  inferred: { label: 'Inferred', cls: 'bg-[#F3C744] text-[#171613]' },
  unresolved: { label: 'Unresolved', cls: 'bg-[#F04B2B] text-white' },
};

export function SpecificationPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { project, setProject } = useProjectStore();

  const spec = project?.specification ?? null;
  const sections = spec?.sections ?? [];

  const [selectedId, setSelectedId] = useState<string>(sections[0]?.id ?? '');
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCertainty, setEditCertainty] = useState<RequirementCertainty>('confirmed');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string; retry?: () => void } | null>(null);

  const [refineModalOpen, setRefineModalOpen] = useState(false);
  const [refineInstruction, setRefineInstruction] = useState('');

  const [newItemText, setNewItemText] = useState('');
  const [newItemCertainty, setNewItemCertainty] = useState<RequirementCertainty>('confirmed');
  const [addingItem, setAddingItem] = useState(false);

  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [customSectionTitle, setCustomSectionTitle] = useState('');
  const [customSectionContent, setCustomSectionContent] = useState('');

  useEffect(() => {
    if (sections.length > 0 && !sections.some((s) => s.id === selectedId)) {
      setSelectedId(sections[0].id);
    }
  }, [sections, selectedId]);

  const activeSection: SpecificationSection | undefined = sections.find(
    (s) => s.id === selectedId
  );

  useEffect(() => {
    if (activeSection) {
      setEditTitle(activeSection.title);
      setEditContent(activeSection.content);
      setEditCertainty(activeSection.certainty);
      setEditing(false);
      setAddingItem(false);
    }
  }, [activeSection]);

  if (!project) {
    return (
      <div className="flex flex-col flex-1">
        <WorkflowStepper activeStep="specification" />
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="font-display text-4xl uppercase">No active project</h1>
          <p className="mt-3 text-[#171613]/75">
            Start with an idea and answer a few discovery questions to generate your specification.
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

  const persistSpec = async (nextSpec: ProjectSpecification, successMessage?: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateProject(project.id, {
        specification: nextSpec,
        status: nextSpec.isApproved ? 'approved' : project.status,
      });
      setProject(res.project);
      if (successMessage) notify(successMessage, 'success');
      return true;
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Failed to save changes.',
        code: apiErr?.code,
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateFullSpec = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateSpecification(project.id);
      setProject(res.project);
      if (res.specification.sections[0]) {
        setSelectedId(res.specification.sections[0].id);
      }
      notify('Generated 20-section structured project specification!', 'success');
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Failed to generate specification.',
        code: apiErr?.code,
        retry: handleGenerateFullSpec,
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSectionEdits = async () => {
    if (!spec || !activeSection) return;
    const nextSections = spec.sections.map((s) =>
      s.id === activeSection.id
        ? {
            ...s,
            title: editTitle.trim() || s.title,
            content: editContent.trim() || s.content,
            certainty: editCertainty,
          }
        : s
    );
    const ok = await persistSpec(
      { ...spec, sections: nextSections, isApproved: false },
      `Saved "${editTitle.trim() || activeSection.title}".`
    );
    if (ok) setEditing(false);
  };

  const handleAddRequirement = async () => {
    if (!spec || !activeSection || !newItemText.trim()) return;
    const newItem = {
      id: `item_${Date.now()}`,
      text: newItemText.trim(),
      certainty: newItemCertainty,
    };
    const nextSections = spec.sections.map((s) =>
      s.id === activeSection.id
        ? { ...s, items: [...s.items, newItem] }
        : s
    );
    const ok = await persistSpec(
      { ...spec, sections: nextSections },
      'Requirement added.'
    );
    if (ok) {
      setNewItemText('');
      setAddingItem(false);
    }
  };

  const handleDeleteRequirement = async (itemId: string) => {
    if (!spec || !activeSection) return;
    const nextSections = spec.sections.map((s) =>
      s.id === activeSection.id
        ? { ...s, items: s.items.filter((i) => i.id !== itemId) }
        : s
    );
    await persistSpec({ ...spec, sections: nextSections }, 'Requirement removed.');
  };

  const handleToggleItemCertainty = async (itemId: string) => {
    if (!spec || !activeSection) return;
    const order: RequirementCertainty[] = ['confirmed', 'inferred', 'unresolved'];
    const nextSections = spec.sections.map((s) => {
      if (s.id !== activeSection.id) return s;
      return {
        ...s,
        items: s.items.map((i) => {
          if (i.id !== itemId) return i;
          const next = order[(order.indexOf(i.certainty) + 1) % order.length];
          return { ...i, certainty: next };
        }),
      };
    });
    await persistSpec({ ...spec, sections: nextSections });
  };

  const handleDeleteSection = async () => {
    if (!spec || !activeSection || !activeSection.isDeletable) return;
    const nextSections = spec.sections.filter((s) => s.id !== activeSection.id);
    const ok = await persistSpec(
      { ...spec, sections: nextSections },
      `Deleted section "${activeSection.title}".`
    );
    if (ok && nextSections[0]) {
      setSelectedId(nextSections[0].id);
    }
  };

  const handleAddCustomSection = async () => {
    if (!spec || !customSectionTitle.trim()) return;
    const newSec: SpecificationSection = {
      id: `sec_custom_${Date.now()}`,
      key: `custom_${Date.now()}`,
      title: customSectionTitle.trim(),
      order: spec.sections.length + 1,
      content: customSectionContent.trim() || 'Custom project requirement section.',
      certainty: 'confirmed',
      items: [],
      unresolvedQuestions: [],
      isDeletable: true,
      isCustom: true,
    };
    const ok = await persistSpec(
      { ...spec, sections: [...spec.sections, newSec] },
      `Added custom section "${newSec.title}".`
    );
    if (ok) {
      setSelectedId(newSec.id);
      setCustomSectionTitle('');
      setCustomSectionContent('');
      setAddSectionOpen(false);
    }
  };

  const handleRegenerateSection = async () => {
    if (!spec || !activeSection) return;
    setRegenerating(true);
    setError(null);
    try {
      const res = await api.refineSection({
        projectId: project.id,
        sectionId: activeSection.id,
        instruction: refineInstruction.trim() || undefined,
      });
      setProject(res.project);
      setRefineModalOpen(false);
      setRefineInstruction('');
      notify(`Regenerated "${activeSection.title}".`, 'success');
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        message: apiErr?.message ?? 'Failed to regenerate section.',
        code: apiErr?.code,
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleApproveAndProceed = async () => {
    if (!spec) return;
    const ok = await persistSpec(
      { ...spec, isApproved: true },
      'Specification approved! Moving to AI Coding Prompt Generator.'
    );
    if (ok) {
      navigate('/prompt');
    }
  };

  const handleExportSpec = () => {
    if (!spec) return;
    const md = specificationToMarkdown(spec);
    const filename = `${spec.projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-spec-v${spec.version}.md`;
    downloadTextFile(filename, md, 'text/markdown;charset=utf-8');
    notify('Specification downloaded as Markdown.', 'success');
  };

  return (
    <div className="flex flex-col flex-1">
      <WorkflowStepper activeStep={editing ? 'review' : 'specification'} />

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        {/* Header Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 mb-8 border-b-2 border-[#171613]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[#F3C744] text-[#171613] border border-[#171613] text-[10px] font-bold uppercase tracking-widest px-2.5 py-1">
                Steps 03–04 — Structured Specification
              </span>
              {spec && (
                <span className="font-mono text-[11px] text-[#171613]/70">
                  v{spec.version} • {spec.isApproved ? 'APPROVED' : 'DRAFT'}
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-5xl uppercase leading-none text-[#171613]">
              {spec?.projectTitle ?? project.title}
            </h1>
          </div>

          {spec && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportSpec}
                icon={<Download className="h-3.5 w-3.5" />}
              >
                Export MD
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleGenerateFullSpec}
                loading={generating}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Regenerate Spec
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleApproveAndProceed}
                loading={saving}
                icon={
                  spec.isApproved ? (
                    <ArrowRight className="h-4 w-4" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )
                }
              >
                {spec.isApproved
                  ? 'Continue to Prompt Generator'
                  : 'Approve & Generate Prompt'}
              </Button>
            </div>
          )}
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
            title="Generating project specification"
            subtitle="Gemini is structuring all 20 specification sections and explicitly labeling Confirmed, Inferred, and Unresolved requirements..."
          />
        ) : !spec ? (
          <div className="border-2 border-[#171613] bg-white p-10 md:p-14 text-center brutal-shadow">
            <h2 className="font-display text-4xl uppercase">Specification not generated yet</h2>
            <p className="mt-3 text-sm md:text-base text-[#171613]/75 max-w-xl mx-auto">
              You have answered {project.answers.length} discovery questions ({project.session.progress}% coverage).
              Generate your editable 20-section specification whenever you&apos;re ready.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={() => navigate('/discovery')}>
                Back to Discovery
              </Button>
              <Button onClick={handleGenerateFullSpec} icon={<Sparkles className="h-4 w-4" />}>
                Generate Specification
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Completeness Meter Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 border-2 border-[#171613] bg-white">
              <div className="p-4 border-b-2 md:border-b-0 border-r-2 border-[#171613] bg-[#171613] text-[#F3F0E7]">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#F3C744]">
                  Completeness Score
                </div>
                <div className="mt-1 font-display text-4xl leading-none">
                  {spec.completenessScore}%
                </div>
              </div>
              <div className="p-4 border-b-2 md:border-b-0 md:border-r-2 border-[#171613]">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#171613]/70">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#171613]" /> Confirmed
                </div>
                <div className="mt-1 font-display text-3xl leading-none text-[#171613]">
                  {spec.confirmedCount}
                </div>
              </div>
              <div className="p-4 border-r-2 border-[#171613] bg-[#F3C744]/25">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#171613]/70">
                  Inferred Assumptions
                </div>
                <div className="mt-1 font-display text-3xl leading-none text-[#171613]">
                  {spec.inferredCount}
                </div>
              </div>
              <div className="p-4 bg-[#F04B2B]/10">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#F04B2B]">
                  <AlertCircle className="h-3.5 w-3.5" /> Unresolved
                </div>
                <div className="mt-1 font-display text-3xl leading-none text-[#F04B2B]">
                  {spec.unresolvedCount}
                </div>
              </div>
            </div>

            {/* Mobile Section Picker */}
            <div className="lg:hidden">
              <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5">
                Jump to Section
              </label>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full p-3 border-2 border-[#171613] bg-white font-semibold text-sm"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {String(s.order).padStart(2, '0')}. {s.title} [{s.certainty}]
                  </option>
                ))}
              </select>
            </div>

            {/* Document Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Sidebar */}
              <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 border-2 border-[#171613] bg-white sticky top-20">
                <div className="px-4 py-3 bg-[#171613] text-[#F3F0E7] flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-widest">
                    Sections ({sections.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setAddSectionOpen(true)}
                    className="text-[10px] font-bold uppercase text-[#F3C744] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                </div>
                <div className="max-h-[calc(100vh-14rem)] overflow-y-auto divide-y divide-[#171613]/10">
                  {sections.map((sec) => {
                    const active = sec.id === selectedId;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setSelectedId(sec.id)}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F04B2B] text-white'
                            : 'hover:bg-[#F3F0E7] text-[#171613]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] opacity-75 shrink-0">
                            {String(sec.order).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-semibold truncate">{sec.title}</span>
                        </div>
                        <span
                          className={`h-2.5 w-2.5 shrink-0 border border-[#171613] ${
                            sec.certainty === 'confirmed'
                              ? 'bg-[#171613]'
                              : sec.certainty === 'inferred'
                                ? 'bg-[#F3C744]'
                                : 'bg-[#F04B2B]'
                          } ${active ? 'border-white' : ''}`}
                          title={CERTAINTY_BADGE[sec.certainty].label}
                        />
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Main Section Document View */}
              <main className="lg:col-span-8 xl:col-span-9">
                {activeSection && (
                  <div className="border-2 border-[#171613] bg-white brutal-shadow">
                    {/* Section Toolbar */}
                    <div className="px-6 py-4 bg-[#F3F0E7] border-b-2 border-[#171613] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#171613]/60">
                          SECTION {String(activeSection.order).padStart(2, '0')}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 ${CERTAINTY_BADGE[activeSection.certainty].cls}`}
                        >
                          {CERTAINTY_BADGE[activeSection.certainty].label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {editing ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditing(false)}
                              icon={<X className="h-3.5 w-3.5" />}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              loading={saving}
                              onClick={handleSaveSectionEdits}
                              icon={<Save className="h-3.5 w-3.5" />}
                            >
                              Save Changes
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditing(true)}
                              icon={<Edit3 className="h-3.5 w-3.5" />}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="yellow"
                              onClick={() => setRefineModalOpen(true)}
                              icon={<RefreshCw className="h-3.5 w-3.5" />}
                            >
                              Regenerate
                            </Button>
                            {activeSection.isDeletable && (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={handleDeleteSection}
                                icon={<Trash2 className="h-3.5 w-3.5" />}
                              >
                                Delete
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Section Body */}
                    <div className="p-6 md:p-8">
                      {editing ? (
                        <div className="space-y-4">
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5">
                              Section Title
                            </label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full px-4 py-2.5 border-2 border-[#171613] font-bold text-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5">
                              Certainty Status
                            </label>
                            <div className="flex gap-2">
                              {(['confirmed', 'inferred', 'unresolved'] as const).map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setEditCertainty(c)}
                                  className={`px-3 py-1.5 text-xs font-bold uppercase border-2 border-[#171613] cursor-pointer ${
                                    editCertainty === c
                                      ? CERTAINTY_BADGE[c].cls
                                      : 'bg-white text-[#171613]'
                                  }`}
                                >
                                  {c}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5">
                              Content
                            </label>
                            <textarea
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              rows={8}
                              className="w-full p-4 border-2 border-[#171613] text-sm leading-relaxed"
                            />
                          </div>
                        </div>
                      ) : (
                        <>
                          <h2 className="font-display text-3xl sm:text-4xl uppercase text-[#171613]">
                            {activeSection.title}
                          </h2>
                          <p className="mt-4 text-base leading-relaxed text-[#171613]/90 whitespace-pre-line">
                            {activeSection.content}
                          </p>
                        </>
                      )}

                      {/* Requirements / Items List */}
                      <div className="mt-8 pt-6 border-t-2 border-[#171613]/15">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                          <h3 className="text-xs font-bold uppercase tracking-widest text-[#171613]">
                            Detailed Requirements ({activeSection.items.length})
                          </h3>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setAddingItem((prev) => !prev)}
                            icon={<Plus className="h-3.5 w-3.5" />}
                          >
                            Add Custom Requirement
                          </Button>
                        </div>

                        {addingItem && (
                          <div className="mb-4 p-4 border-2 border-[#171613] bg-[#F3F0E7] space-y-3">
                            <input
                              type="text"
                              value={newItemText}
                              onChange={(e) => setNewItemText(e.target.value)}
                              placeholder="Describe the requirement clearly..."
                              className="w-full px-3.5 py-2.5 border-2 border-[#171613] bg-white text-sm"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <select
                                value={newItemCertainty}
                                onChange={(e) =>
                                  setNewItemCertainty(e.target.value as RequirementCertainty)
                                }
                                className="px-3 py-1.5 border-2 border-[#171613] bg-white text-xs font-bold uppercase"
                              >
                                <option value="confirmed">Confirmed</option>
                                <option value="inferred">Inferred</option>
                                <option value="unresolved">Unresolved</option>
                              </select>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setAddingItem(false)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  size="sm"
                                  loading={saving}
                                  onClick={handleAddRequirement}
                                >
                                  Add Item
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}

                        {activeSection.items.length === 0 ? (
                          <p className="text-sm text-[#171613]/55 italic">
                            No individual requirement items listed yet. Click &ldquo;Add Custom Requirement&rdquo; or &ldquo;Regenerate&rdquo; to expand.
                          </p>
                        ) : (
                          <ul className="space-y-2.5">
                            {activeSection.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex items-start justify-between gap-3 p-3.5 border border-[#171613]/25 bg-[#F3F0E7]/60"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleItemCertainty(item.id)}
                                      title="Click to cycle certainty tag"
                                      className={`mt-0.5 shrink-0 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider cursor-pointer ${CERTAINTY_BADGE[item.certainty].cls}`}
                                    >
                                      {item.certainty}
                                    </button>
                                    <span className="text-sm leading-snug text-[#171613]">
                                      {item.text}
                                    </span>
                                  </div>
                                  {item.note && (
                                    <p className="mt-1 ml-1 text-xs text-[#171613]/65 italic">
                                      Note: {item.note}
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRequirement(item.id)}
                                  className="text-[#171613]/40 hover:text-[#F04B2B] p-1 cursor-pointer shrink-0"
                                  aria-label="Remove requirement"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Unresolved Questions */}
                      {activeSection.unresolvedQuestions.length > 0 && (
                        <div className="mt-6 p-4 border-2 border-[#F04B2B] bg-[#FFF5F2]">
                          <div className="text-[11px] font-bold uppercase tracking-widest text-[#F04B2B] mb-2">
                            Open Questions to Resolve
                          </div>
                          <ul className="space-y-1 text-sm text-[#171613]">
                            {activeSection.unresolvedQuestions.map((q) => (
                              <li key={q}>• {q}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Bottom Next Step CTA */}
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 border-[#171613] bg-[#171613] text-[#F3F0E7] p-5">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-[#F3C744]">
                      Certainty Legend
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 bg-[#171613] border border-[#F3C744]" /> Confirmed by you
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 bg-[#F3C744]" /> Inferred default
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 bg-[#F04B2B]" /> Needs decision
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    onClick={handleApproveAndProceed}
                    loading={saving}
                    icon={<ArrowRight className="h-4 w-4" />}
                  >
                    Approve &amp; Build Prompt
                  </Button>
                </div>
              </main>
            </div>
          </div>
        )}
      </div>

      {/* Regenerate Section Modal */}
      <Modal
        open={refineModalOpen}
        onClose={() => setRefineModalOpen(false)}
        title="Regenerate Section"
        subtitle={activeSection?.title}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#171613]/80">
            Optionally tell Gemini how to improve or adjust this section. Leave blank for a
            general clarity &amp; completeness upgrade.
          </p>
          <textarea
            value={refineInstruction}
            onChange={(e) => setRefineInstruction(e.target.value)}
            rows={4}
            placeholder="e.g., Make the permission matrix more explicit for moderators, or simplify the MVP scope for a solo developer..."
            className="w-full p-3.5 border-2 border-[#171613] bg-white text-sm"
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setRefineModalOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={regenerating}
              onClick={handleRegenerateSection}
              icon={<Sparkles className="h-4 w-4" />}
            >
              Regenerate with Gemini
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Custom Section Modal */}
      <Modal
        open={addSectionOpen}
        onClose={() => setAddSectionOpen(false)}
        title="Add Custom Section"
        subtitle="Extend your specification"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5">
              Section Title
            </label>
            <input
              type="text"
              value={customSectionTitle}
              onChange={(e) => setCustomSectionTitle(e.target.value)}
              placeholder="e.g., Accessibility Compliance, Localization, Content Moderation Policy"
              className="w-full px-3.5 py-2.5 border-2 border-[#171613] bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5">
              Initial Details
            </label>
            <textarea
              value={customSectionContent}
              onChange={(e) => setCustomSectionContent(e.target.value)}
              rows={4}
              placeholder="Describe what belongs in this section..."
              className="w-full p-3.5 border-2 border-[#171613] bg-white text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setAddSectionOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={saving}
              onClick={handleAddCustomSection}
              icon={<Plus className="h-4 w-4" />}
            >
              Create Section
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

