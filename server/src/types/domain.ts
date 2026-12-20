export const DISCOVERY_DIMENSIONS = [
  'problem_definition',
  'solution_definition',
  'target_audience',
  'expected_user_base',
  'user_roles',
  'core_features',
  'user_journey',
  'platform_requirements',
  'authentication_access',
  'data_requirements',
  'integrations',
  'business_operational',
  'security_privacy',
  'success_criteria',
  'future_scope',
] as const;

export type DiscoveryDimension = (typeof DISCOVERY_DIMENSIONS)[number];

export const DIMENSION_LABELS: Record<DiscoveryDimension, string> = {
  problem_definition: 'Problem Definition',
  solution_definition: 'Solution Definition',
  target_audience: 'Target Audience',
  expected_user_base: 'Expected User Base',
  user_roles: 'User Roles',
  core_features: 'Core Features',
  user_journey: 'User Journey',
  platform_requirements: 'Platform Requirements',
  authentication_access: 'Authentication & Access',
  data_requirements: 'Data Requirements',
  integrations: 'Integrations',
  business_operational: 'Business & Operational',
  security_privacy: 'Security & Privacy',
  success_criteria: 'Success Criteria',
  future_scope: 'Future Scope',
};

export type DimensionStatus = 'missing' | 'partial' | 'clear';

export type ProjectStatus = 'idea' | 'discovery' | 'specification' | 'approved' | 'prompted';

export type WorkflowStage = 'idea' | 'discovery' | 'specification' | 'review' | 'prompt' | 'export';

export type QuestionType = 'text' | 'textarea' | 'single_choice' | 'multi_choice';

export type TargetEditor =
  | 'antigravity'
  | 'cursor'
  | 'windsurf'
  | 'claude_code'
  | 'copilot'
  | 'universal';

export type RequirementCertainty = 'confirmed' | 'inferred' | 'unresolved';

export interface DimensionAssessment {
  dimension: DiscoveryDimension;
  status: DimensionStatus;
  summary: string;
  priority: 'essential' | 'optional';
  knownFacts: string[];
  missingDetails: string[];
}

export interface IdeaAnalysis {
  suggestedTitle: string;
  normalizedSummary: string;
  projectType: string;
  strengths: string[];
  ambiguities: string[];
  contradictions: string[];
  dimensionAssessments: DimensionAssessment[];
  recommendedStartingDimensions: DiscoveryDimension[];
  initialProgress: number;
}

export interface DiscoveryQuestion {
  id: string;
  projectId: string;
  question: string;
  category: DiscoveryDimension;
  questionType: QuestionType;
  whyItMatters: string;
  suggestedAnswers: string[];
  isRequired: boolean;
  isFollowUp: boolean;
  parentQuestionId?: string | null;
  sortOrder: number;
  skipped?: boolean;
  createdAt: string;
}

export interface AnswerEvaluation {
  clarity: 'clear' | 'ambiguous' | 'contradictory' | 'insufficient';
  feedback: string;
  extractedFacts: string[];
  dimensionStatus: DimensionStatus;
  contradictionsDetected: string[];
  needsFollowUp: boolean;
  followUpQuestion?: {
    question: string;
    questionType: QuestionType;
    whyItMatters: string;
    suggestedAnswers: string[];
    isRequired: boolean;
  } | null;
}

export interface QuestionAnswer {
  id: string;
  questionId: string;
  projectId: string;
  answer: string;
  evaluation?: AnswerEvaluation | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpecificationItem {
  id: string;
  text: string;
  certainty: RequirementCertainty;
  note?: string;
}

export interface SpecificationSection {
  id: string;
  key: string;
  title: string;
  order: number;
  content: string;
  certainty: RequirementCertainty;
  items: SpecificationItem[];
  unresolvedQuestions: string[];
  isDeletable: boolean;
  isCustom?: boolean;
}

export interface ProjectSpecification {
  id: string;
  projectId: string;
  version: number;
  projectTitle: string;
  completenessScore: number;
  confirmedCount: number;
  inferredCount: number;
  unresolvedCount: number;
  isApproved: boolean;
  sections: SpecificationSection[];
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedPrompt {
  id: string;
  projectId: string;
  specificationVersion: number;
  targetEditor: TargetEditor;
  promptContent: string;
  version: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiscoverySession {
  id: string;
  projectId: string;
  currentStage: WorkflowStage;
  progress: number;
  dimensionStatuses: Record<string, DimensionStatus>;
  missingDimensions: DiscoveryDimension[];
  contradictions: string[];
  isComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  initialIdea: string;
  summary: string;
  status: ProjectStatus;
  analysis: IdeaAnalysis | null;
  session: DiscoverySession;
  questions: DiscoveryQuestion[];
  answers: QuestionAnswer[];
  specification: ProjectSpecification | null;
  prompts: GeneratedPrompt[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  initialIdea: string;
  status: ProjectStatus;
  currentStage: WorkflowStage;
  progress: number;
  completenessScore: number | null;
  promptCount: number;
  updatedAt: string;
}

export const EDITOR_METADATA: Record<
  TargetEditor,
  { label: string; shortLabel: string; description: string }
> = {
  antigravity: {
    label: 'Google Antigravity',
    shortLabel: 'Antigravity',
    description: 'Optimized for agentic planning, workspace inspection, modular execution & verification.',
  },
  cursor: {
    label: 'Cursor',
    shortLabel: 'Cursor',
    description: 'Structured with clear file targets, incremental diffs, rules, and context checkpoints.',
  },
  windsurf: {
    label: 'Windsurf',
    shortLabel: 'Windsurf',
    description: 'Tailored for Cascade multi-file flows with architecture boundaries and step-by-step builds.',
  },
  claude_code: {
    label: 'Claude Code',
    shortLabel: 'Claude Code',
    description: 'Direct engineering spec with explicit repo inspection, testing commands, and clean constraints.',
  },
  copilot: {
    label: 'GitHub Copilot',
    shortLabel: 'Copilot',
    description: 'Crisp task breakdowns, interface contracts, and file-by-file implementation guidance.',
  },
  universal: {
    label: 'Universal Coding Agent',
    shortLabel: 'Universal',
    description: 'Portable, self-contained prompt ready for any modern AI coding editor or autonomous agent.',
  },
};

