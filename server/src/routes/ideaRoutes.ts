import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { AppError } from '../lib/errors.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { analyzeIdea } from '../services/ideaAnalysisService.js';
import {
  generateNextQuestions,
  generateQuestionHelp,
} from '../services/questionGenerationService.js';
import { evaluateAnswer } from '../services/answerEvaluationService.js';
import {
  DISCOVERY_DIMENSIONS,
  DimensionStatus,
  DiscoveryQuestion,
  ProjectRecord,
  QuestionAnswer,
} from '../types/domain.js';
import {
  analyzeIdeaRequestSchema,
  answerQuestionRequestSchema,
  generateQuestionsRequestSchema,
  helpQuestionRequestSchema,
} from '../validation/schemas.js';

export const ideaRoutes = Router();

function recalculateDiscoveryProgress(project: ProjectRecord): {
  progress: number;
  missingDimensions: typeof DISCOVERY_DIMENSIONS[number][];
  isComplete: boolean;
} {
  const weights: Record<DimensionStatus, number> = {
    clear: 1,
    partial: 0.5,
    missing: 0,
  };

  let totalWeight = 0;
  const missingDimensions: typeof DISCOVERY_DIMENSIONS[number][] = [];
  let essentialIncomplete = 0;

  for (const dim of DISCOVERY_DIMENSIONS) {
    const status = (project.session.dimensionStatuses[dim] ?? 'missing') as DimensionStatus;
    totalWeight += weights[status];
    if (status === 'missing') {
      missingDimensions.push(dim);
    }
    const assessment = project.analysis?.dimensionAssessments.find(
      (a) => a.dimension === dim
    );
    if ((assessment?.priority ?? 'essential') === 'essential' && status === 'missing') {
      essentialIncomplete++;
    }
  }

  const progress = Math.min(
    100,
    Math.round((totalWeight / DISCOVERY_DIMENSIONS.length) * 100)
  );

  const isComplete =
    progress >= 80 || (essentialIncomplete === 0 && project.answers.length >= 4);

  return { progress, missingDimensions, isComplete };
}

// POST /api/idea/analyze
ideaRoutes.post(
  '/analyze',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = analyzeIdeaRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid idea submission.',
          { statusCode: 400, code: 'VALIDATION_ERROR', details: parsed.error.flatten() }
        );
      }

      const { idea, projectId } = parsed.data;
      const analysis = await analyzeIdea(idea);

      const now = new Date().toISOString();
      const dimensionStatuses: Record<string, DimensionStatus> = {};
      const missingDimensions: typeof DISCOVERY_DIMENSIONS[number][] = [];

      for (const item of analysis.dimensionAssessments) {
        dimensionStatuses[item.dimension] = item.status;
        if (item.status === 'missing') {
          missingDimensions.push(item.dimension);
        }
      }

      let project: ProjectRecord | null = null;
      if (projectId) {
        project = await projectRepository.getById(projectId);
      }

      if (project) {
        project = {
          ...project,
          title: analysis.suggestedTitle,
          initialIdea: idea,
          summary: analysis.normalizedSummary,
          status: 'discovery',
          analysis,
          session: {
            ...project.session,
            currentStage: 'discovery',
            progress: analysis.initialProgress,
            dimensionStatuses,
            missingDimensions,
            contradictions: analysis.contradictions,
            isComplete: false,
            updatedAt: now,
          },
        };
      } else {
        const newProjectId = crypto.randomUUID();
        project = {
          id: newProjectId,
          title: analysis.suggestedTitle,
          initialIdea: idea,
          summary: analysis.normalizedSummary,
          status: 'discovery',
          analysis,
          session: {
            id: crypto.randomUUID(),
            projectId: newProjectId,
            currentStage: 'discovery',
            progress: analysis.initialProgress,
            dimensionStatuses,
            missingDimensions,
            contradictions: analysis.contradictions,
            isComplete: false,
            createdAt: now,
            updatedAt: now,
          },
          questions: [],
          answers: [],
          specification: null,
          prompts: [],
          createdAt: now,
          updatedAt: now,
        };
      }

      const saved = await projectRepository.save(project);

      res.status(200).json({
        success: true,
        data: {
          project: saved,
          analysis,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/idea/generate-questions
ideaRoutes.post(
  '/generate-questions',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = generateQuestionsRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid request payload.',
          { statusCode: 400, code: 'VALIDATION_ERROR', details: parsed.error.flatten() }
        );
      }

      const { projectId, batchSize, focusDimensions, skipOptional } = parsed.data;
      const project = await projectRepository.getById(projectId);
      if (!project) {
        throw new AppError('Project not found. Please start from the Idea Input step.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }

      const generated = await generateNextQuestions(project, {
        batchSize,
        focusDimensions,
        skipOptional,
      });

      const updated: ProjectRecord = {
        ...project,
        questions: [...project.questions, ...generated.questions],
        session: {
          ...project.session,
          currentStage: 'discovery',
          isComplete: generated.isDiscoveryComplete || project.session.isComplete,
          updatedAt: new Date().toISOString(),
        },
      };

      const saved = await projectRepository.save(updated);

      res.status(200).json({
        success: true,
        data: {
          project: saved,
          newQuestions: generated.questions,
          isDiscoveryComplete: generated.isDiscoveryComplete,
          completionReason: generated.completionReason,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/idea/answer
ideaRoutes.post(
  '/answer',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = answerQuestionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid answer payload.',
          { statusCode: 400, code: 'VALIDATION_ERROR', details: parsed.error.flatten() }
        );
      }

      const { projectId, questionId, answer, skipped } = parsed.data;
      const project = await projectRepository.getById(projectId);
      if (!project) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }

      const question = project.questions.find((q) => q.id === questionId);
      if (!question) {
        throw new AppError('Question not found for this project.', {
          statusCode: 404,
          code: 'QUESTION_NOT_FOUND',
        });
      }

      const now = new Date().toISOString();

      if (skipped) {
        const updatedQuestions = project.questions.map((q) =>
          q.id === questionId ? { ...q, skipped: true } : q
        );
        const updated: ProjectRecord = {
          ...project,
          questions: updatedQuestions,
        };
        const saved = await projectRepository.save(updated);
        res.status(200).json({
          success: true,
          data: {
            project: saved,
            evaluation: null,
            followUpQuestion: null,
          },
        });
        return;
      }

      if (!answer.trim()) {
        throw new AppError('Please enter an answer or click Skip to move on.', {
          statusCode: 400,
          code: 'EMPTY_ANSWER',
        });
      }

      const evaluation = await evaluateAnswer(project, question, answer);

      const existingIdx = project.answers.findIndex((a) => a.questionId === questionId);
      const savedAnswer: QuestionAnswer = {
        id: existingIdx >= 0 ? project.answers[existingIdx].id : crypto.randomUUID(),
        questionId,
        projectId,
        answer: answer.trim(),
        evaluation,
        createdAt: existingIdx >= 0 ? project.answers[existingIdx].createdAt : now,
        updatedAt: now,
      };

      const nextAnswers = [...project.answers];
      if (existingIdx >= 0) {
        nextAnswers[existingIdx] = savedAnswer;
      } else {
        nextAnswers.push(savedAnswer);
      }

      let nextQuestions = project.questions.map((q) =>
        q.id === questionId ? { ...q, skipped: false } : q
      );

      let followUpQuestion: DiscoveryQuestion | null = null;
      if (evaluation.needsFollowUp && evaluation.followUpQuestion) {
        const alreadyHasFollowUp = nextQuestions.some(
          (q) =>
            q.parentQuestionId === questionId &&
            q.question.trim().toLowerCase() ===
              evaluation.followUpQuestion!.question.trim().toLowerCase()
        );

        if (!alreadyHasFollowUp) {
          const currentIndex = nextQuestions.findIndex((q) => q.id === questionId);
          followUpQuestion = {
            id: `q_${crypto.randomUUID().slice(0, 8)}`,
            projectId,
            question: evaluation.followUpQuestion.question,
            category: question.category,
            questionType: evaluation.followUpQuestion.questionType,
            whyItMatters: evaluation.followUpQuestion.whyItMatters,
            suggestedAnswers: evaluation.followUpQuestion.suggestedAnswers,
            isRequired: evaluation.followUpQuestion.isRequired,
            isFollowUp: true,
            parentQuestionId: questionId,
            sortOrder: question.sortOrder + 0.5,
            skipped: false,
            createdAt: now,
          };
          nextQuestions = [
            ...nextQuestions.slice(0, currentIndex + 1),
            followUpQuestion,
            ...nextQuestions.slice(currentIndex + 1),
          ].map((q, idx) => ({ ...q, sortOrder: idx + 1 }));
        }
      }

      const nextDimensionStatuses = {
        ...project.session.dimensionStatuses,
        [question.category]: evaluation.dimensionStatus,
      };

      const contradictionSet = new Set([
        ...project.session.contradictions,
        ...evaluation.contradictionsDetected,
      ]);

      const updated: ProjectRecord = {
        ...project,
        questions: nextQuestions,
        answers: nextAnswers,
        session: {
          ...project.session,
          dimensionStatuses: nextDimensionStatuses,
          contradictions: Array.from(contradictionSet),
          updatedAt: now,
        },
      };

      const stats = recalculateDiscoveryProgress(updated);
      updated.session.progress = stats.progress;
      updated.session.missingDimensions = stats.missingDimensions;
      updated.session.isComplete = stats.isComplete;

      const saved = await projectRepository.save(updated);

      res.status(200).json({
        success: true,
        data: {
          project: saved,
          answer: savedAnswer,
          evaluation,
          followUpQuestion,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/idea/help ("I need help answering this")
ideaRoutes.post(
  '/help',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = helpQuestionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid help request.',
          { statusCode: 400, code: 'VALIDATION_ERROR' }
        );
      }

      const { projectId, questionId } = parsed.data;
      const project = await projectRepository.getById(projectId);
      if (!project) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }

      const question = project.questions.find((q) => q.id === questionId);
      if (!question) {
        throw new AppError('Question not found.', {
          statusCode: 404,
          code: 'QUESTION_NOT_FOUND',
        });
      }

      const help = await generateQuestionHelp(project, question);
      res.status(200).json({
        success: true,
        data: help,
      });
    } catch (err) {
      next(err);
    }
  }
);

