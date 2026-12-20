import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Trash2, FolderOpen } from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { useProjectStore } from '../store/useProjectStore';
import { useToast } from '../components/ui/Toast';
import { ProjectSummary } from '../types/domain';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';

export function ProjectsPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { project, loadProjectById, resetWorkspace } = useProjectStore();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [storageMode, setStorageMode] = useState<'supabase' | 'local-json'>('local-json');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listProjects();
      setProjects(res.projects);
      setStorageMode(res.storageMode);
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError(apiErr?.message ?? 'Failed to load saved projects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchProjects();
  }, []);

  const handleOpen = async (item: ProjectSummary) => {
    const loaded = await loadProjectById(item.id);
    if (!loaded) {
      notify('Could not open that project.', 'error');
      return;
    }
    if (item.currentStage === 'prompt' || item.currentStage === 'export') {
      navigate('/prompt');
    } else if (item.currentStage === 'specification' || item.currentStage === 'review') {
      navigate('/specification');
    } else {
      navigate('/discovery');
    }
  };

  const handleDelete = async (id: string, title: string) => {
    try {
      await api.deleteProject(id);
      if (project?.id === id) {
        resetWorkspace();
      }
      setProjects((prev) => prev.filter((p) => p.id !== id));
      notify(`Deleted "${title}".`, 'info');
    } catch {
      notify('Failed to delete project.', 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 md:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#F04B2B]">
            Workspace Archive • {storageMode === 'supabase' ? 'Supabase PostgreSQL' : 'Local Persistence'}
          </span>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl md:text-6xl uppercase leading-none">
            Your Projects
          </h1>
        </div>
        <Button
          onClick={() => {
            resetWorkspace();
            navigate('/idea');
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          New Project
        </Button>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} onRetry={fetchProjects} />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="border-2 border-[#171613] bg-white p-6 h-44 animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="border-2 border-[#171613] bg-white p-12 text-center brutal-shadow">
          <div className="h-14 w-14 mx-auto bg-[#F3C744] border-2 border-[#171613] flex items-center justify-center mb-4">
            <FolderOpen className="h-7 w-7 text-[#171613]" />
          </div>
          <h2 className="font-display text-3xl uppercase">No projects yet</h2>
          <p className="mt-2 text-sm text-[#171613]/75 max-w-md mx-auto">
            Start with a raw idea and VibeCheck will save your discovery session,
            specification, and generated coding prompts automatically.
          </p>
          <div className="mt-6">
            <Button onClick={() => navigate('/idea')} icon={<ArrowRight className="h-4 w-4" />}>
              Structure Your First Idea
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {projects.map((item) => (
            <div
              key={item.id}
              className="border-2 border-[#171613] bg-white p-6 flex flex-col justify-between brutal-shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest border border-[#171613] ${
                      item.status === 'prompted'
                        ? 'bg-[#171613] text-[#F3C744]'
                        : item.status === 'approved'
                          ? 'bg-[#F3C744] text-[#171613]'
                          : 'bg-[#F3F0E7] text-[#171613]'
                    }`}
                  >
                    {item.status}
                  </span>
                  <span className="font-mono text-[11px] text-[#171613]/60">
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="font-bold text-xl text-[#171613] leading-snug">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm text-[#171613]/75 line-clamp-2">
                  {item.initialIdea}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center border-t border-[#171613]/15 pt-4">
                  <div>
                    <div className="font-display text-xl">{item.progress}%</div>
                    <div className="text-[10px] uppercase tracking-wider text-[#171613]/60">
                      Discovery
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl">
                      {item.completenessScore !== null ? `${item.completenessScore}%` : '—'}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#171613]/60">
                      Spec
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl">{item.promptCount}</div>
                    <div className="text-[10px] uppercase tracking-wider text-[#171613]/60">
                      Prompts
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t-2 border-[#171613]/15 flex items-center justify-between gap-3">
                <Button
                  size="sm"
                  onClick={() => handleOpen(item)}
                  icon={<ArrowRight className="h-3.5 w-3.5" />}
                >
                  Resume
                </Button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id, item.title)}
                  className="p-2 border border-[#171613]/30 text-[#171613]/60 hover:bg-[#F04B2B] hover:text-white hover:border-[#171613] transition-colors cursor-pointer"
                  aria-label={`Delete ${item.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

