import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Support loading .env from either workspace root or server/
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const rawGeminiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
const isPlaceholderGeminiKey =
  !rawGeminiKey ||
  rawGeminiKey === 'your_api_key_here' ||
  rawGeminiKey.toLowerCase().includes('placeholder');

const rawSupabaseUrl = process.env.SUPABASE_URL?.trim() ?? '';
const rawSupabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ??
  process.env.SUPABASE_ANON_KEY?.trim() ??
  '';

const isSupabaseConfigured = Boolean(
  rawSupabaseUrl &&
    rawSupabaseKey &&
    rawSupabaseUrl.startsWith('http') &&
    !rawSupabaseUrl.includes('your_supabase') &&
    !rawSupabaseKey.includes('your_supabase')
);

export const env = {
  port: Number(process.env.PORT) || 3001,
  clientOrigins: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  geminiApiKey: isPlaceholderGeminiKey ? '' : rawGeminiKey,
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  geminiTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS) || 60000,
  isGeminiConfigured: !isPlaceholderGeminiKey,
  supabaseUrl: isSupabaseConfigured ? rawSupabaseUrl : '',
  supabaseKey: isSupabaseConfigured ? rawSupabaseKey : '',
  isSupabaseConfigured,
  dataDir: path.resolve(__dirname, '../../data'),
};

