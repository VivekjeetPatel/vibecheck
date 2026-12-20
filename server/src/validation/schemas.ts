import { z } from 'zod';
import { DISCOVERY_DIMENSIONS } from '../types/domain.js';

export const dimensionEnum = z.enum(DISCOVERY_DIMENSIONS);

export const targetEditorEnum = z.enum([
  'antigravity',
  'cursor',
  'windsurf',
  'claude_code',
  'copilot',
  'universal',
]);

export const questionTypeEnum = z.enum(['text', 'textarea', 'single_choice', 'multi_choice']);

export const certaintyEnum = z.enum(['confirmed', 'inferred', 'unresolved']);

// ---------------- Request Validation Schemas ----------------

export const analyzeIdeaRequestSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(10, 'Please describe your idea in at least 10 characters so Gemini can analyze it meaningfully.')
    .max(6000, 'Idea description is too long (maximum 6,000 characters).'),
  projectId: z.string().uuid().optional(),
});

export const generateQuestionsRequestSchema = z.object({
  projectId: z.string().uuid('A valid projectId is required.'),
  batchSize: z.number().int().min(1).max(6).optional().default(4),
  focusDimensions: z.array(dimensionEnum).optional(),
  skipOptional: z.boolean().optional().default(false),
});

export const answerQuestionRequestSchema = z.object({
  projectId: z.string().uuid('A valid projectId is required.'),
  questionId: z.string().min(1, 'questionId is required.'),
  answer: z.string().trim().max(4000, 'Answer is too long (maximum 4,000 characters).'),
  skipped: z.boolean().optional().default(false),
});

export const helpQuestionRequestSchema = z.object({
  projectId: z.string().uuid('A valid projectId is required.'),
  questionId: z.string().min(1, 'questionId is required.'),
});

export const generateSpecificationRequestSchema = z.object({
  projectId: z.string().uuid('A valid projectId is required.'),
});

export const refineSectionRequestSchema = z.object({
  projectId: z.string().uuid('A valid projectId is required.'),
  sectionId: z.string().min(1, 'sectionId is required.'),
  instruction: z.string().trim().max(1500).optional(),
});

export const generatePromptRequestSchema = z.object({
  projectId: z.string().uuid('A valid projectId is required.'),
  targetEditor: targetEditorEnum.optional().default('universal'),
  extraInstructions: z.string().trim().max(2000).optional(),
});

export const improvePromptRequestSchema = z.object({
  projectId: z.string().uuid('A valid projectId is required.'),
  currentPrompt: z.string().trim().min(20, 'Prompt content is too short to improve.'),
  targetEditor: targetEditorEnum.optional().default('universal'),
  improvementGoal: z.string().trim().max(1500).optional(),
});

export const updateProjectRequestSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['idea', 'discovery', 'specification', 'approved', 'prompted']).optional(),
  currentStage: z.enum(['idea', 'discovery', 'specification', 'review', 'prompt', 'export']).optional(),
  specification: z.any().optional(),
  latestPrompt: z
    .object({
      id: z.string().optional(),
      targetEditor: targetEditorEnum,
      promptContent: z.string().min(1),
      notes: z.string().optional(),
    })
    .optional(),
});

// ---------------- AI Structured Output Validation Schemas ----------------

export const aiIdeaAnalysisSchema = z.object({
  suggestedTitle: z.string().min(2).max(120),
  normalizedSummary: z.string().min(10).max(1000),
  projectType: z.string().min(2).max(80),
  strengths: z.array(z.string()).max(6).default([]),
  ambiguities: z.array(z.string()).max(8).default([]),
  contradictions: z.array(z.string()).max(6).default([]),
  dimensionAssessments: z
    .array(
      z.object({
        dimension: dimensionEnum,
        status: z.enum(['missing', 'partial', 'clear']),
        summary: z.string(),
        priority: z.enum(['essential', 'optional']),
        knownFacts: z.array(z.string()).default([]),
        missingDetails: z.array(z.string()).default([]),
      })
    )
    .min(1),
  recommendedStartingDimensions: z.array(dimensionEnum).min(1).max(6),
});

export const aiGeneratedQuestionsSchema = z.object({
  isDiscoveryComplete: z.boolean().default(false),
  completionReason: z.string().optional().default(''),
  questions: z
    .array(
      z.object({
        question: z.string().min(8),
        category: dimensionEnum,
        questionType: questionTypeEnum,
        whyItMatters: z.string().min(5),
        suggestedAnswers: z.array(z.string()).max(6).default([]),
        isRequired: z.boolean().default(true),
      })
    )
    .max(6),
});

export const aiAnswerEvaluationSchema = z.object({
  clarity: z.enum(['clear', 'ambiguous', 'contradictory', 'insufficient']),
  feedback: z.string().min(5),
  extractedFacts: z.array(z.string()).default([]),
  dimensionStatus: z.enum(['missing', 'partial', 'clear']),
  contradictionsDetected: z.array(z.string()).default([]),
  needsFollowUp: z.boolean().default(false),
  followUpQuestion: z
    .object({
      question: z.string().min(8),
      questionType: questionTypeEnum,
      whyItMatters: z.string().min(5),
      suggestedAnswers: z.array(z.string()).max(6).default([]),
      isRequired: z.boolean().default(true),
    })
    .nullable()
    .optional(),
});

export const aiQuestionHelpSchema = z.object({
  plainExplanation: z.string().min(10),
  beginnerTip: z.string().min(5),
  exampleAnswers: z.array(z.string()).min(2).max(5),
});

export const aiSpecificationSchema = z.object({
  projectTitle: z.string().min(2).max(160),
  sections: z
    .array(
      z.object({
        key: z.string().min(2),
        title: z.string().min(2),
        order: z.number().int().min(1),
        content: z.string().min(10),
        certainty: certaintyEnum,
        items: z
          .array(
            z.object({
              text: z.string().min(3),
              certainty: certaintyEnum,
              note: z.string().optional(),
            })
          )
          .default([]),
        unresolvedQuestions: z.array(z.string()).default([]),
      })
    )
    .min(10),
});

export const aiRefinedSectionSchema = z.object({
  title: z.string().min(2),
  content: z.string().min(10),
  certainty: certaintyEnum,
  items: z
    .array(
      z.object({
        text: z.string().min(3),
        certainty: certaintyEnum,
        note: z.string().optional(),
      })
    )
    .default([]),
  unresolvedQuestions: z.array(z.string()).default([]),
});

export const aiPromptSchema = z.object({
  promptContent: z.string().min(200),
  notes: z.string().optional().default(''),
});

