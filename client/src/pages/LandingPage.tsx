import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  FileText,
  Terminal,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  Download,
  Layers,
} from 'lucide-react';
import { api } from '../lib/api';
import { useProjectStore } from '../store/useProjectStore';
import { ProjectSummary } from '../types/domain';
import { Button } from '../components/ui/Button';

export function LandingPage() {
  const navigate = useNavigate();
  const { project, loadProjectById } = useProjectStore();
  const [recentProjects, setRecentProjects] = useState<ProjectSummary[]>([]);

  useEffect(() => {
    void api
      .listProjects()
      .then((res) => setRecentProjects(res.projects.slice(0, 3)))
      .catch(() => setRecentProjects([]));
  }, []);

  const handleResume = async (id: string, stage: ProjectSummary['currentStage']) => {
    const loaded = await loadProjectById(id);
    if (!loaded) return;
    if (stage === 'prompt' || stage === 'export') {
      navigate('/prompt');
    } else if (stage === 'specification' || stage === 'review') {
      navigate('/specification');
    } else {
      navigate('/discovery');
    }
  };

  return (
    <div className="flex flex-col">
      {/* HERO SECTION */}
      <section className="relative editorial-grid-bg border-b-2 border-[#171613] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 md:pt-20 md:pb-24">
          {/* Editorial Top Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8 md:mb-10 pb-4 border-b-2 border-[#171613]">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-3 w-3 bg-[#F04B2B] inline-block" />
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#171613]">
                AI-Powered Idea Structuring &amp; Prompt Engineering
              </span>
            </div>
            <span className="font-mono text-xs font-medium uppercase tracking-wider bg-[#F3C744] text-[#171613] border-2 border-[#171613] px-3 py-1">
              Powered by Google Gemini
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-8">
              <h1 className="font-display text-[clamp(3.1rem,8.8vw,7.4rem)] uppercase leading-[0.9] text-[#171613] tracking-tight">
                YOUR <span className="text-[#F04B2B]">IDEA.</span>
                <br />
                OUR <span className="text-[#F04B2B]">INTELLIGENCE.</span>
                <br />
                YOUR NEXT BIG
                <br />
                <span className="inline-block bg-[#F3C744] px-3 -mx-1 border-2 border-[#171613]">
                  PROJECT.
                </span>
              </h1>
            </div>

            <div className="lg:col-span-4 space-y-6 lg:pb-3">
              <p className="text-base md:text-lg font-medium leading-relaxed text-[#171613]">
                Transform your raw ideas into structured project specifications and
                powerful AI coding prompts.
              </p>

              <p className="text-xs font-mono uppercase tracking-wider text-[#171613]/70 border-l-4 border-[#F04B2B] pl-3">
                &ldquo;Don&apos;t just imagine it. Structure it. Prompt it. Build it.&rdquo;
              </p>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 pt-1">
                <Button
                  size="lg"
                  onClick={() => navigate('/idea')}
                  icon={<ArrowRight className="h-4 w-4" />}
                  className="w-full justify-between"
                >
                  Start Structuring Your Idea
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() =>
                    document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="w-full justify-center"
                >
                  How It Works
                </Button>
              </div>

              {project && (
                <button
                  type="button"
                  onClick={() =>
                    handleResume(project.id, project.session.currentStage)
                  }
                  className="w-full text-left border-2 border-[#171613] bg-white p-3.5 hover:bg-[#171613] hover:text-[#F3F0E7] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#F04B2B]">
                    <span>Continue Active Project</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <div className="mt-1 font-bold text-sm truncate">{project.title}</div>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* BOLD MARQUEE STRIP */}
      <div className="bg-[#171613] text-[#F3F0E7] border-b-2 border-[#171613] py-3.5 px-4 overflow-hidden">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs font-bold uppercase tracking-[0.2em]">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 bg-[#F04B2B]" /> 15 Discovery Dimensions
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 bg-[#F3C744]" /> 20-Section Editable Spec
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 bg-[#F04B2B]" /> Confirmed vs. Inferred Clarity
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 bg-[#F3C744]" /> Ready for Antigravity, Cursor &amp; More
          </span>
        </div>
      </div>

      {/* THREE-STAGE PROCESS */}
      <section id="how-it-works" className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#F04B2B]">
              The VibeCheck Workflow
            </span>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl md:text-6xl uppercase leading-[0.95] text-[#171613]">
              From vague spark to
              <br />
              build-ready blueprint.
            </h2>
          </div>
          <p className="text-sm md:text-base text-[#171613]/75 max-w-md">
            Most vibe-coding projects fall apart because the prompt leaves too much to
            guesswork. VibeCheck structures your thinking before you write a single line.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 border-2 border-[#171613] bg-white brutal-shadow">
          {/* Stage 01 */}
          <div className="p-8 md:p-10 border-b-2 md:border-b-0 md:border-r-2 border-[#171613] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-6xl text-[#F04B2B] leading-none">01</span>
              <span className="p-2.5 bg-[#F3F0E7] border-2 border-[#171613]">
                <Compass className="h-6 w-6 text-[#171613]" />
              </span>
            </div>
            <h3 className="font-display text-2xl md:text-3xl uppercase leading-tight text-[#171613]">
              Structure Your Idea
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#171613]/80 flex-1">
              Describe what you want to build in plain language. Gemini analyzes 15 core
              product dimensions and guides you through a dynamic, beginner-friendly
              discovery questionnaire — spotting gaps and contradictions as you go.
            </p>
            <div className="mt-6 pt-4 border-t border-[#171613]/20 text-[11px] font-mono uppercase tracking-wider text-[#171613]/70">
              Steps 01–02 • Dynamic Q&amp;A + Help Mode
            </div>
          </div>

          {/* Stage 02 */}
          <div className="p-8 md:p-10 border-b-2 md:border-b-0 md:border-r-2 border-[#171613] bg-[#F3C744] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-6xl text-[#171613] leading-none">02</span>
              <span className="p-2.5 bg-white border-2 border-[#171613]">
                <FileText className="h-6 w-6 text-[#171613]" />
              </span>
            </div>
            <h3 className="font-display text-2xl md:text-3xl uppercase leading-tight text-[#171613]">
              Define Your Project
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#171613]/90 flex-1">
              Receive an editable 20-section specification separating confirmed facts,
              inferred assumptions, and unresolved questions. Refine any section with AI,
              add custom requirements, and approve when ready.
            </p>
            <div className="mt-6 pt-4 border-t border-[#171613]/30 text-[11px] font-mono uppercase tracking-wider text-[#171613]/80">
              Steps 03–04 • Editable Spec + Completeness
            </div>
          </div>

          {/* Stage 03 */}
          <div className="p-8 md:p-10 bg-[#171613] text-[#F3F0E7] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-6xl text-[#F04B2B] leading-none">03</span>
              <span className="p-2.5 bg-[#F04B2B] border-2 border-[#F3F0E7]">
                <Terminal className="h-6 w-6 text-white" />
              </span>
            </div>
            <h3 className="font-display text-2xl md:text-3xl uppercase leading-tight">
              Generate Your Prompt
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#F3F0E7]/80 flex-1">
              Pick your AI coding editor — Antigravity, Cursor, Windsurf, Claude Code,
              Copilot, or Universal — and generate a tailored, implementation-ready coding
              prompt. Edit, upgrade, copy, or export as TXT / Markdown.
            </p>
            <div className="mt-6 pt-4 border-t border-[#F3F0E7]/20 text-[11px] font-mono uppercase tracking-wider text-[#F3C744]">
              Steps 05–06 • Tailored Prompt + Export
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES GRID */}
      <section id="features" className="bg-white border-y-2 border-[#171613] py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#F04B2B]">
              Engineered for Clarity
            </span>
            <h2 className="mt-2 font-display text-4xl md:text-5xl uppercase text-[#171613]">
              Stop guessing. Ship what you meant.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Sparkles,
                title: 'Adaptive AI Questioning',
                desc: 'Never a static form. Gemini skips what you already answered and asks only the next highest-value questions for your exact app.',
              },
              {
                icon: ShieldAlert,
                title: 'Contradiction Detection',
                desc: 'Catches conflicting rules early — like anonymous access paired with public real-name profiles — and asks a focused follow-up.',
              },
              {
                icon: CheckCircle2,
                title: 'Honest Certainty Tagging',
                desc: 'Every requirement is explicitly labeled Confirmed, Inferred, or Unresolved so assumptions never masquerade as facts.',
              },
              {
                icon: Layers,
                title: 'Beginner Help Mode',
                desc: 'Click "I need help answering this" on any question for a jargon-free explanation, practical MVP tip, and tailored example answers.',
              },
              {
                icon: Terminal,
                title: 'Editor-Specific Prompts',
                desc: 'Generates context-aware prompts formatted specifically for Google Antigravity, Cursor, Windsurf, Claude Code, Copilot, or Universal agents.',
              },
              {
                icon: Download,
                title: 'Versioned Export & Recovery',
                desc: 'Edit inline, regenerate without losing your original specification, resume after refresh, and export TXT or Markdown anytime.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="border-2 border-[#171613] bg-[#F3F0E7] p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform"
                >
                  <div>
                    <div className="h-10 w-10 bg-[#171613] text-[#F3C744] flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-bold text-lg text-[#171613]">{item.title}</h3>
                    <p className="mt-2 text-sm text-[#171613]/80 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* RECENT PROJECTS (if any) */}
      {recentProjects.length > 0 && (
        <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#F04B2B]">
                Resume Work
              </span>
              <h2 className="mt-1 font-display text-3xl md:text-4xl uppercase">
                Recent Projects
              </h2>
            </div>
            <Link
              to="/projects"
              className="text-xs font-bold uppercase tracking-wider border-b-2 border-[#171613] hover:text-[#F04B2B] hover:border-[#F04B2B]"
            >
              View All
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentProjects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleResume(p.id, p.currentStage)}
                className="text-left border-2 border-[#171613] bg-white p-5 brutal-shadow-sm hover:bg-[#171613] hover:text-[#F3F0E7] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                  <span className="bg-[#F3C744] text-[#171613] px-2 py-0.5 font-bold">
                    {p.status}
                  </span>
                  <span>{p.progress}% Discovery</span>
                </div>
                <h3 className="mt-3 font-bold text-lg leading-snug line-clamp-1">
                  {p.title}
                </h3>
                <p className="mt-1.5 text-xs opacity-75 line-clamp-2">{p.initialIdea}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* FINAL CTA */}
      <section className="bg-[#F04B2B] text-white border-t-2 border-[#171613] py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <h2 className="font-display text-4xl sm:text-5xl md:text-6xl uppercase leading-[0.95]">
              Ready to build it right
              <br />
              the first time?
            </h2>
            <p className="mt-3 text-base text-white/90 max-w-lg">
              Drop a rough sentence. Walk out with a complete specification and an
              engineering-grade prompt.
            </p>
          </div>
          <Button
            variant="secondary"
            size="lg"
            onClick={() => navigate('/idea')}
            icon={<ArrowRight className="h-4 w-4" />}
            className="shrink-0"
          >
            Launch Idea Studio
          </Button>
        </div>
      </section>
    </div>
  );
}

