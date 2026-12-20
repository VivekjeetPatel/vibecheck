import {
  AnswerEvaluation,
  DiscoveryDimension,
  DiscoveryQuestion,
  GeneratedPrompt,
  HealthStatus,
  IdeaAnalysis,
  ProjectRecord,
  ProjectSpecification,
  ProjectSummary,
  QuestionAnswer,
  QuestionHelp,
  SpecificationSection,
  TargetEditor,
} from '../types/domain';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly retryable: boolean;

  constructor(message: string, options?: { code?: string; status?: number; retryable?: boolean }) {
    super(message);
    this.name = 'ApiClientError';
    this.code = options?.code ?? 'REQUEST_FAILED';
    this.status = options?.status ?? 500;
    this.retryable = options?.retryable ?? true;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiClientError(
      'Unable to reach the VibeCheck backend server. Make sure the backend is running on port 3001.',
      { code: 'NETWORK_ERROR', status: 0, retryable: true }
    );
  }

  let body: {
    success?: boolean;
    data?: T;
    error?: { code?: string; message?: string; retryable?: boolean };
  } = {};

  try {
    body = await response.json();
  } catch {
    throw new ApiClientError(
      `Server returned an unreadable response (HTTP ${response.status}).`,
      { code: 'INVALID_RESPONSE', status: response.status, retryable: true }
    );
  }

  if (!response.ok || body.success === false) {
    throw new ApiClientError(
      body.error?.message ?? `Request failed with status ${response.status}.`,
      {
        code: body.error?.code ?? 'API_ERROR',
        status: response.status,
        retryable: body.error?.retryable ?? response.status >= 500,
      }
    );
  }

  return body.data as T;
}

export const api = {
  getHealth: () => request<HealthStatus>('/api/health'),

  listProjects: () =>
    request<{ projects: ProjectSummary[]; storageMode: 'supabase' | 'local-json' }>(
      '/api/projects'
    ),

  getProject: (id: string) => request<{ project: ProjectRecord }>(`/api/projects/${id}`),

  updateProject: (
    id: string,
    payload: {
      title?: string;
      status?: ProjectRecord['status'];
      currentStage?: ProjectRecord['session']['currentStage'];
      specification?: ProjectSpecification;
      latestPrompt?: {
        id?: string;
        targetEditor: TargetEditor;
        promptContent: string;
        notes?: string;
      };
    }
  ) =>
    request<{ project: ProjectRecord }>(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: string) =>
    request<{ deleted: boolean }>(`/api/projects/${id}`, {
      method: 'DELETE',
    }),

  analyzeIdea: (idea: string, projectId?: string) =>
    request<{ project: ProjectRecord; analysis: IdeaAnalysis }>('/api/idea/analyze', {
      method: 'POST',
      body: JSON.stringify({ idea, projectId }),
    }),

  generateQuestions: (params: {
    projectId: string;
    batchSize?: number;
    focusDimensions?: DiscoveryDimension[];
    skipOptional?: boolean;
  }) =>
    request<{
      project: ProjectRecord;
      newQuestions: DiscoveryQuestion[];
      isDiscoveryComplete: boolean;
      completionReason: string;
    }>('/api/idea/generate-questions', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  submitAnswer: (params: {
    projectId: string;
    questionId: string;
    answer: string;
    skipped?: boolean;
  }) =>
    request<{
      project: ProjectRecord;
      answer?: QuestionAnswer;
      evaluation: AnswerEvaluation | null;
      followUpQuestion: DiscoveryQuestion | null;
    }>('/api/idea/answer', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  getQuestionHelp: (projectId: string, questionId: string) =>
    request<QuestionHelp>('/api/idea/help', {
      method: 'POST',
      body: JSON.stringify({ projectId, questionId }),
    }),

  generateSpecification: (projectId: string) =>
    request<{ project: ProjectRecord; specification: ProjectSpecification }>(
      '/api/project/generate-specification',
      {
        method: 'POST',
        body: JSON.stringify({ projectId }),
      }
    ),

  refineSection: (params: {
    projectId: string;
    sectionId: string;
    instruction?: string;
  }) =>
    request<{
      project: ProjectRecord;
      section: SpecificationSection;
      specification: ProjectSpecification;
    }>('/api/project/refine-section', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  generatePrompt: (params: {
    projectId: string;
    targetEditor: TargetEditor;
    extraInstructions?: string;
  }) =>
    request<{ project: ProjectRecord; prompt: GeneratedPrompt }>(
      '/api/project/generate-prompt',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    ),

  improvePrompt: (params: {
    projectId: string;
    currentPrompt: string;
    targetEditor: TargetEditor;
    improvementGoal?: string;
  }) =>
    request<{ project: ProjectRecord; prompt: GeneratedPrompt }>(
      '/api/project/improve-prompt',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    ),
};

