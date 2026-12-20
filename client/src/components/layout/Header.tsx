import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, FolderOpen, ArrowRight } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';

export function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { project, health } = useProjectStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLanding = location.pathname === '/';

  const handleHowItWorks = () => {
    setMobileOpen(false);
    if (isLanding) {
      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/#how-it-works');
    }
  };

  const handleFeatures = () => {
    setMobileOpen(false);
    if (isLanding) {
      document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/#features');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F3F0E7]/95 backdrop-blur-sm border-b-2 border-[#171613]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 md:h-[72px] flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 group shrink-0"
          onClick={() => setMobileOpen(false)}
        >
          <span className="h-8 w-8 bg-[#F04B2B] border-2 border-[#171613] flex items-center justify-center font-display text-white text-lg leading-none brutal-shadow-sm group-hover:bg-[#171613] group-hover:text-[#F3C744] transition-colors">
            V
          </span>
          <span className="font-display text-2xl md:text-[26px] uppercase tracking-wide text-[#171613] leading-none">
            VIBE<span className="text-[#F04B2B]">CHECK</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-7">
          <button
            type="button"
            onClick={handleHowItWorks}
            className="text-xs font-bold uppercase tracking-widest text-[#171613] hover:text-[#F04B2B] transition-colors cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={handleFeatures}
            className="text-xs font-bold uppercase tracking-widest text-[#171613] hover:text-[#F04B2B] transition-colors cursor-pointer"
          >
            Features
          </button>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#171613] hover:text-[#F04B2B] transition-colors"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Projects</span>
          </Link>

          {health && !health.geminiConfigured && (
            <span
              title="Set GEMINI_API_KEY in backend .env to enable Gemini AI"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F3C744] border-2 border-[#171613] text-[10px] font-bold uppercase tracking-wider text-[#171613]"
            >
              API Key Needed
            </span>
          )}

          <Link
            to={project ? '/idea' : '/idea'}
            className="inline-flex items-center gap-2 bg-[#171613] text-[#F3F0E7] border-2 border-[#171613] px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-[#F04B2B] hover:text-white transition-colors brutal-shadow-sm"
          >
            <span>Start Building</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          className="md:hidden p-2 border-2 border-[#171613] bg-white cursor-pointer"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t-2 border-[#171613] bg-[#F3F0E7] px-4 py-5 space-y-4">
          <button
            type="button"
            onClick={handleHowItWorks}
            className="block w-full text-left text-sm font-bold uppercase tracking-widest py-1"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={handleFeatures}
            className="block w-full text-left text-sm font-bold uppercase tracking-widest py-1"
          >
            Features
          </button>
          <Link
            to="/projects"
            onClick={() => setMobileOpen(false)}
            className="block text-sm font-bold uppercase tracking-widest py-1"
          >
            Saved Projects
          </Link>
          <Link
            to="/idea"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-2 bg-[#F04B2B] text-white border-2 border-[#171613] px-5 py-3 text-xs font-bold uppercase tracking-wider brutal-shadow-sm"
          >
            <span>Start Building</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </header>
  );
}

