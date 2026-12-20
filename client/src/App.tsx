import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { ProjectProvider } from './store/useProjectStore';
import { ToastProvider } from './components/ui/Toast';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { LandingPage } from './pages/LandingPage';
import { IdeaInputPage } from './pages/IdeaInputPage';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { SpecificationPage } from './pages/SpecificationPage';
import { PromptGeneratorPage } from './pages/PromptGeneratorPage';
import { ProjectsPage } from './pages/ProjectsPage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ProjectProvider>
          <div className="min-h-screen flex flex-col bg-[#F3F0E7] text-[#171613]">
            <Header />
            <main className="flex-1 flex flex-col">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/idea" element={<IdeaInputPage />} />
                <Route path="/discovery" element={<DiscoveryPage />} />
                <Route path="/specification" element={<SpecificationPage />} />
                <Route path="/prompt" element={<PromptGeneratorPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </ProjectProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;

