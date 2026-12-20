import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { AppError } from '../lib/errors.js';
import { projectRepository } from '../repositories/projectRepository.js';
import {
  computeSpecMetrics,
  generateSpecification,
  refineSpecificationSection,
} from '../services/specificationService.js';
import {
  generateCodingPrompt,
  improveCodingPrompt,
} from '../services/promptGenerationService.js';
import { ProjectSpecification } from '../types/domain.js';
import {
  generatePromptRequestSchema,
  generateSpecificationRequestSchema,
  improvePromptRequestSchema,
  refineSectionRequestSchema,
  updateProjectRequestSchema,
} from '../validation/schemas.js';

export const projectActionRoutes = Router();
export const projectsCrudRoutes = Router();

// ---------------- AI Project Endpoints (/api/project/*) ----------------

// POST /api/project/generate-specification
projectActionRoutes.post(
  '/generate-specification',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = generateSpecificationRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid request payload.',
          { statusCode: 400, code: 'VALIDATION_ERROR' }
        );
      }

      const project = await projectRepository.getById(parsed.data.projectId);
      if (!project) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }

      const specification = await generateSpecification(project);
      const updated = {
        ...project,
        title: specification.projectTitle || project.title,
        status: 'specification' as const,
        specification,
        session: {
          ...project.session,
          currentStage: 'specification' as const,
          updatedAt: new Date().toISOString(),
        },
      };

      const saved = await projectRepository.save(updated);

      res.status(200).json({
        success: true,
        data: {
          project: saved,
          specification,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/project/refine-section
projectActionRoutes.post(
  '/refine-section',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = refineSectionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid request payload.',
          { statusCode: 400, code: 'VALIDATION_ERROR' }
        );
      }

      const { projectId, sectionId, instruction } = parsed.data;
      const project = await projectRepository.getById(projectId);
      if (!project || !project.specification) {
        throw new AppError('Project specification not found.', {
          statusCode: 404,
          code: 'SPEC_NOT_FOUND',
        });
      }

      const section = project.specification.sections.find((s) => s.id === sectionId);
      if (!section) {
        throw new AppError('Specification section not found.', {
          statusCode: 404,
          code: 'SECTION_NOT_FOUND',
        });
      }

      const refinedSection = await refineSpecificationSection(
        project,
        section,
        instruction
      );

      const nextSections = project.specification.sections.map((s) =>
        s.id === sectionId ? refinedSection : s
      );
      const metrics = computeSpecMetrics(nextSections);

      const updatedSpec: ProjectSpecification = {
        ...project.specification,
        sections: nextSections,
        ...metrics,
        updatedAt: new Date().toISOString(),
      };

      const saved = await projectRepository.save({
        ...project,
        specification: updatedSpec,
      });

      res.status(200).json({
        success: true,
        data: {
          project: saved,
          section: refinedSection,
          specification: updatedSpec,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/project/generate-prompt
projectActionRoutes.post(
  '/generate-prompt',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = generatePromptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid prompt generation request.',
          { statusCode: 400, code: 'VALIDATION_ERROR' }
        );
      }

      const { projectId, targetEditor, extraInstructions } = parsed.data;
      const project = await projectRepository.getById(projectId);
      if (!project) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }
      if (!project.specification) {
        throw new AppError(
          'Please generate a project specification before generating a coding prompt.',
          { statusCode: 400, code: 'SPEC_REQUIRED' }
        );
      }

      const prompt = await generateCodingPrompt(
        project,
        targetEditor,
        extraInstructions
      );

      const updated = {
        ...project,
        status: 'prompted' as const,
        // Original specification is strictly preserved untouched
        prompts: [prompt, ...project.prompts],
        session: {
          ...project.session,
          currentStage: 'export' as const,
          updatedAt: new Date().toISOString(),
        },
      };

      const saved = await projectRepository.save(updated);

      res.status(200).json({
        success: true,
        data: {
          project: saved,
          prompt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/project/improve-prompt
projectActionRoutes.post(
  '/improve-prompt',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = improvePromptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid improve prompt request.',
          { statusCode: 400, code: 'VALIDATION_ERROR' }
        );
      }

      const { projectId, currentPrompt, targetEditor, improvementGoal } = parsed.data;
      const project = await projectRepository.getById(projectId);
      if (!project) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }

      const improved = await improveCodingPrompt(
        project,
        currentPrompt,
        targetEditor,
        improvementGoal
      );

      const saved = await projectRepository.save({
        ...project,
        status: 'prompted' as const,
        prompts: [improved, ...project.prompts],
      });

      res.status(200).json({
        success: true,
        data: {
          project: saved,
          prompt: improved,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- CRUD Endpoints (/api/projects/*) ----------------

projectsCrudRoutes.get(
  '/',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const projects = await projectRepository.list();
      res.status(200).json({
        success: true,
        data: {
          projects,
          storageMode: projectRepository.storageMode,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

projectsCrudRoutes.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const project = await projectRepository.getById(req.params.id);
      if (!project) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }
      res.status(200).json({
        success: true,
        data: { project },
      });
    } catch (err) {
      next(err);
    }
  }
);

projectsCrudRoutes.put(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = updateProjectRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Invalid update payload.',
          { statusCode: 400, code: 'VALIDATION_ERROR' }
        );
      }

      const project = await projectRepository.getById(req.params.id);
      if (!project) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }

      const now = new Date().toISOString();
      const updated = { ...project };

      if (parsed.data.title) {
        updated.title = parsed.data.title;
      }
      if (parsed.data.status) {
        updated.status = parsed.data.status;
      }
      if (parsed.data.currentStage) {
        updated.session = {
          ...updated.session,
          currentStage: parsed.data.currentStage,
          updatedAt: now,
        };
      }
      if (parsed.data.specification) {
        const spec = parsed.data.specification as ProjectSpecification;
        const metrics = computeSpecMetrics(spec.sections ?? []);
        updated.specification = {
          ...spec,
          ...metrics,
          updatedAt: now,
        };
        if (spec.projectTitle) {
          updated.title = spec.projectTitle;
        }
        if (spec.isApproved && updated.status === 'specification') {
          updated.status = 'approved';
        }
      }
      if (parsed.data.latestPrompt) {
        const p = parsed.data.latestPrompt;
        const existingIdx = p.id
          ? updated.prompts.findIndex((item) => item.id === p.id)
          : -1;
        if (existingIdx >= 0) {
          updated.prompts = updated.prompts.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  promptContent: p.promptContent,
                  targetEditor: p.targetEditor,
                  notes: p.notes ?? item.notes,
                  updatedAt: now,
                }
              : item
          );
        } else {
          updated.prompts = [
            {
              id: crypto.randomUUID(),
              projectId: updated.id,
              specificationVersion: updated.specification?.version ?? 1,
              targetEditor: p.targetEditor,
              promptContent: p.promptContent,
              version: (updated.prompts[0]?.version ?? 0) + 1,
              notes: p.notes,
              createdAt: now,
              updatedAt: now,
            },
            ...updated.prompts,
          ];
        }
      }

      const saved = await projectRepository.save(updated);
      res.status(200).json({
        success: true,
        data: { project: saved },
      });
    } catch (err) {
      next(err);
    }
  }
);

projectsCrudRoutes.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await projectRepository.delete(req.params.id);
      if (!deleted) {
        throw new AppError('Project not found.', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      }
      res.status(200).json({
        success: true,
        data: { deleted: true },
      });
    } catch (err) {
      next(err);
    }
  }
);

