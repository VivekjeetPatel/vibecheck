import { Link } from 'react-router-dom';
import { useProjectStore } from '../../store/useProjectStore';

export function Footer() {
  const { health } = useProjectStore();

  return (
    <footer className="bg-[#171613] text-[#F3F0E7] border-t-2 border-[#171613] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div>
            <div className="font-display text-3xl md:text-4xl uppercase tracking-wide">
              VIBE<span className="text-[#F04B2B]">CHECK</span>
            </div>
            <p className="mt-2 text-sm text-[#F3F0E7]/75 max-w-md">
              Don&apos;t just imagine it. Structure it. Prompt it. Build it.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs uppercase tracking-widest font-bold">
            <Link to="/idea" className="hover:text-[#F04B2B] transition-colors">
              New Idea
            </Link>
            <Link to="/projects" className="hover:text-[#F04B2B] transition-colors">
              Projects
            </Link>
            {health && (
              <span className="inline-flex items-center gap-2 text-[#F3F0E7]/70 font-mono normal-case tracking-normal">
                <span
                  className={`h-2 w-2 inline-block ${
                    health.geminiConfigured ? 'bg-[#F3C744]' : 'bg-[#F04B2B]'
                  }`}
                />
                {health.geminiConfigured
                  ? `Gemini Ready (${health.geminiModel})`
                  : 'Gemini Key Pending'}
              </span>
            )}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#F3F0E7]/15 flex flex-col sm:flex-row justify-between gap-3 text-xs text-[#F3F0E7]/50">
          <span>VibeCheck — AI-Powered Idea Structuring &amp; Coding Prompt Generator</span>
          <span className="font-mono">
            Storage: {health?.storageMode === 'supabase' ? 'Supabase PostgreSQL' : 'Local Persistence'}
          </span>
        </div>
      </div>
    </footer>
  );
}

