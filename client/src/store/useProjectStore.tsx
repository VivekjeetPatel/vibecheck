import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { HealthStatus, ProjectRecord } from '../types/domain';

const STORAGE_KEY_ACTIVE_PROJECT = 'vibecheck_active_project_v1';
const STORAGE_KEY_DRAFT_IDEA = 'vibecheck_draft_idea_v1';

interface ProjectContextValue {
  project: ProjectRecord | null;
  draftIdea: string;
  setDraftIdea: (idea: string) => void;
  setProject: (project: ProjectRecord | null) => void;
  loadProjectById: (id: string) => Promise<ProjectRecord | null>;
  resetWorkspace: () => void;
  health: HealthStatus | null;
  refreshHealth: () => Promise<void>;
  isHydrating: boolean;
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);

function readStoredProject(): ProjectRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTIVE_PROJECT);
    if (!raw) return null;
    return JSON.parse(raw) as ProjectRecord;
  } catch {
    return null;
  }
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [project, setProjectState] = useState<ProjectRecord | null>(() => readStoredProject());
  const [draftIdea, setDraftIdeaState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_DRAFT_IDEA) ?? '';
    } catch {
      return '';
    }
  });
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [isHydrating, setIsHydrating] = useState(false);

  const setProject = useCallback((next: ProjectRecord | null) => {
    setProjectState(next);
    try {
      if (next) {
        localStorage.setItem(STORAGE_KEY_ACTIVE_PROJECT, JSON.stringify(next));
      } else {
        localStorage.removeItem(STORAGE_KEY_ACTIVE_PROJECT);
      }
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const setDraftIdea = useCallback((idea: string) => {
    setDraftIdeaState(idea);
    try {
      if (idea) {
        localStorage.setItem(STORAGE_KEY_DRAFT_IDEA, idea);
      } else {
        localStorage.removeItem(STORAGE_KEY_DRAFT_IDEA);
      }
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const loadProjectById = useCallback(
    async (id: string): Promise<ProjectRecord | null> => {
      setIsHydrating(true);
      try {
        const { project: fetched } = await api.getProject(id);
        setProject(fetched);
        return fetched;
      } catch {
        return null;
      } finally {
        setIsHydrating(false);
      }
    },
    [setProject]
  );

  const resetWorkspace = useCallback(() => {
    setProject(null);
    setDraftIdea('');
  }, [setProject, setDraftIdea]);

  const refreshHealth = useCallback(async () => {
    try {
      const status = await api.getHealth();
      setHealth(status);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
    // Re-sync cached project with backend if available on reload
    const stored = readStoredProject();
    if (stored?.id) {
      void api
        .getProject(stored.id)
        .then(({ project: fresh }) => setProject(fresh))
        .catch(() => {
          // Keep cached copy if offline/deleted until user starts fresh
        });
    }
  }, [refreshHealth, setProject]);

  return (
    <ProjectContext.Provider
      value={{
        project,
        draftIdea,
        setDraftIdea,
        setProject,
        loadProjectById,
        resetWorkspace,
        health,
        refreshHealth,
        isHydrating,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProjectStore(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProjectStore must be used inside ProjectProvider');
  }
  return ctx;
}

