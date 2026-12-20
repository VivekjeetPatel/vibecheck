import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { isAppError } from './lib/errors.js';
import { healthRoutes } from './routes/healthRoutes.js';
import { ideaRoutes } from './routes/ideaRoutes.js';
import { projectActionRoutes, projectsCrudRoutes } from './routes/projectRoutes.js';
import { projectRepository } from './repositories/projectRepository.js';

const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        env.clientOrigins.includes(origin) ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '4mb' }));

app.use('/api/health', healthRoutes);
app.use('/api/idea', ideaRoutes);
app.use('/api/project', projectActionRoutes);
app.use('/api/projects', projectsCrudRoutes);

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'API endpoint not found.',
      retryable: false,
    },
  });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (isAppError(err)) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        retryable: err.retryable,
        details: err.details,
      },
    });
    return;
  }

  console.error('[VibeCheck Server Error]', err);
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred. Please try again.',
      retryable: true,
    },
  });
});

app.listen(env.port, () => {
  console.log(`\n  VibeCheck API running at http://localhost:${env.port}`);
  console.log(`  Gemini Model:   ${env.geminiModel}`);
  console.log(`  Gemini Key:     ${env.isGeminiConfigured ? 'CONFIGURED' : 'NOT SET (set GEMINI_API_KEY in .env)'}`);
  console.log(`  Storage Mode:   ${projectRepository.storageMode}\n`);
});

