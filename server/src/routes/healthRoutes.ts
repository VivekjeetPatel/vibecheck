import { Router } from 'express';
import { env } from '../config/env.js';
import { projectRepository } from '../repositories/projectRepository.js';

export const healthRoutes = Router();

healthRoutes.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'vibecheck-api',
      geminiConfigured: env.isGeminiConfigured,
      geminiModel: env.geminiModel,
      storageMode: projectRepository.storageMode,
      timestamp: new Date().toISOString(),
    },
  });
});

