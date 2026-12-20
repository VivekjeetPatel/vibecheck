import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

let clientInstance: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!env.isGeminiConfigured || !env.geminiApiKey) {
    throw new AppError(
      'Gemini API key is not configured on the backend. Add GEMINI_API_KEY to your .env file and restart the server.',
      {
        statusCode: 503,
        code: 'GEMINI_NOT_CONFIGURED',
        retryable: false,
      }
    );
  }

  if (!clientInstance) {
    clientInstance = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return clientInstance;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

function translateGeminiError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('timeout') || lower.includes('aborted') || lower.includes('deadline')) {
    return new AppError(
      'Gemini took too long to respond. Please retry your request.',
      { statusCode: 504, code: 'GEMINI_TIMEOUT', retryable: true }
    );
  }

  if (lower.includes('429') || lower.includes('rate limit') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return new AppError(
      'Gemini API rate limit or quota reached. Please wait a moment and try again.',
      { statusCode: 429, code: 'GEMINI_RATE_LIMIT', retryable: true }
    );
  }

  if (
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('api key') ||
    lower.includes('permission') ||
    lower.includes('unauthenticated')
  ) {
    return new AppError(
      'Gemini API authentication failed. Please verify your GEMINI_API_KEY in the backend .env file.',
      { statusCode: 401, code: 'GEMINI_AUTH_ERROR', retryable: false }
    );
  }

  if (
    lower.includes('no longer available') ||
    ((lower.includes('not found') || lower.includes('not_found')) && lower.includes('model'))
  ) {
    return new AppError(
      `Configured Gemini model "${env.geminiModel}" is unavailable or not found. Update GEMINI_MODEL in server/.env (for example: gemini-3.5-flash-lite).`,
      { statusCode: 400, code: 'GEMINI_MODEL_NOT_FOUND', retryable: false }
    );
  }

  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('network')) {
    return new AppError(
      'Unable to reach Google Gemini API due to a network issue. Check your connection and retry.',
      { statusCode: 502, code: 'GEMINI_NETWORK_ERROR', retryable: true }
    );
  }

  console.error('[VibeCheck Gemini Upstream Error]', rawMessage);

  return new AppError(
    'Gemini encountered an error while processing your request. Please try again.',
    {
      statusCode: 502,
      code: 'GEMINI_UPSTREAM_ERROR',
      retryable: true,
      details: process.env.NODE_ENV === 'development' ? rawMessage : undefined,
    }
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Request timeout after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface GenerateJsonOptions<T> {
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  temperature?: number;
  maxOutputTokens?: number;
}

export async function generateStructuredJson<T>(
  options: GenerateJsonOptions<T>
): Promise<T> {
  const ai = getClient();
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.geminiModel,
          contents: options.prompt,
          config: {
            systemInstruction: options.systemInstruction,
            responseMimeType: 'application/json',
            temperature: options.temperature ?? 0.35,
            maxOutputTokens: options.maxOutputTokens ?? 8192,
          },
        }),
        env.geminiTimeoutMs
      );

      const text = response.text;
      if (!text || !text.trim()) {
        throw new Error('Gemini returned an empty response.');
      }

      const cleaned = stripJsonFences(text);
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(cleaned);
      } catch {
        // Attempt to extract the outermost JSON object if extra commentary slipped in
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          parsedJson = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
        } else {
          throw new Error('Gemini returned malformed JSON.');
        }
      }

      const validated = options.schema.safeParse(parsedJson);
      if (!validated.success) {
        if (attempt < maxAttempts) {
          lastError = validated.error;
          continue;
        }
        throw new AppError(
          'Gemini returned an unexpected response structure. Please retry.',
          {
            statusCode: 502,
            code: 'GEMINI_INVALID_SCHEMA',
            retryable: true,
            details:
              process.env.NODE_ENV === 'development'
                ? validated.error.flatten()
                : undefined,
          }
        );
      }

      return validated.data;
    } catch (err) {
      lastError = err;
      const appErr = translateGeminiError(err);
      if (!appErr.retryable || attempt === maxAttempts) {
        throw appErr;
      }
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }

  throw translateGeminiError(lastError);
}
