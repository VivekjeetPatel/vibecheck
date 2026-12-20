import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';

export type StepKey = 'idea' | 'discovery' | 'specification' | 'review' | 'prompt' | 'export';

interface StepDef {
  key: StepKey;
  num: string;
  label: string;
  shortLabel: string;
  path: string;
}

const STEPS: StepDef[] = [
  { key: 'idea', num: '01', label: 'Idea Input', shortLabel: 'Idea', path: '/idea' },
  { key: 'discovery', num: '02', label: 'AI Discovery', shortLabel: 'Discover', path: '/discovery' },
  { key: 'specification', num: '03', label: 'Specification', shortLabel: 'Spec', path: '/specification' },
  { key: 'review', num: '04', label: 'Review & Edit', shortLabel: 'Review', path: '/specification?mode=review' },
  { key: 'prompt', num: '05', label: 'Generate Prompt', shortLabel: 'Prompt', path: '/prompt' },
  { key: 'export', num: '06', label: 'Review & Export', shortLabel: 'Export', path: '/prompt?mode=export' },
];

interface WorkflowStepperProps {
  activeStep: StepKey;
}

export function WorkflowStepper({ activeStep }: WorkflowStepperProps) {
  const navigate = useNavigate();
  const { project } = useProjectStore();

  const isCompleted = (key: StepKey): boolean => {
    if (!project) return false;
    switch (key) {
      case 'idea':
        return Boolean(project.initialIdea && project.analysis);
      case 'discovery':
        return Boolean(project.answers.length > 0 || project.session.isComplete || project.specification);
      case 'specification':
        return Boolean(project.specification);
      case 'review':
        return Boolean(project.specification?.isApproved);
      case 'prompt':
        return Boolean(project.prompts.length > 0);
      case 'export':
        return Boolean(project.prompts.length > 0);
    }
  };

  const canNavigate = (key: StepKey): boolean => {
    if (key === 'idea') return true;
    if (!project) return false;
    if (key === 'discovery') return true;
    if (key === 'specification' || key === 'review') return Boolean(project.specification || project.answers.length >= 1);
    if (key === 'prompt' || key === 'export') return Boolean(project.specification);
    return false;
  };

  const activeIdx = STEPS.findIndex((s) => s.key === activeStep);

  return (
    <div className="bg-white border-b-2 border-[#171613]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-stretch overflow-x-auto no-scrollbar">
          {STEPS.map((step, idx) => {
            const active = step.key === activeStep;
            const done = isCompleted(step.key) && !active;
            const unlocked = canNavigate(step.key);
            const past = idx < activeIdx;

            return (
              <button
                key={step.key}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && navigate(step.path)}
                className={`group relative flex-1 min-w-[110px] sm:min-w-[130px] flex items-center gap-2.5 px-3 sm:px-4 py-3.5 text-left border-r border-[#171613]/15 last:border-r-0 transition-colors ${
                  active
                    ? 'bg-[#171613] text-[#F3F0E7]'
                    : unlocked
                      ? 'hover:bg-[#F3F0E7] text-[#171613] cursor-pointer'
                      : 'text-[#171613]/35 cursor-not-allowed'
                }`}
              >
                <span
                  className={`h-6 w-6 shrink-0 flex items-center justify-center text-[11px] font-bold font-mono border ${
                    active
                      ? 'bg-[#F04B2B] text-white border-[#F04B2B]'
                      : done || past
                        ? 'bg-[#F3C744] text-[#171613] border-[#171613]'
                        : unlocked
                          ? 'bg-white text-[#171613] border-[#171613]'
                          : 'bg-transparent text-[#171613]/35 border-[#171613]/25'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : step.num}
                </span>
                <div className="min-w-0">
                  <div className="hidden lg:block text-[11px] font-bold uppercase tracking-wider truncate">
                    {step.label}
                  </div>
                  <div className="lg:hidden text-[11px] font-bold uppercase tracking-wider truncate">
                    {step.shortLabel}
                  </div>
                </div>
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#F04B2B]" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

