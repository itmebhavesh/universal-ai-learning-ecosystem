import { useState } from 'react';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { AiTeacher } from './sections/AiTeacher';
import { CommunitySection } from './sections/CommunitySection';
import { GameLearning } from './sections/GameLearning';
import { HomeDashboard } from './sections/HomeDashboard';
import { LearnSection } from './sections/LearnSection';
import { ProgressSection } from './sections/ProgressSection';
import { StudyLocker } from './sections/StudyLocker';
import type { NavSectionId } from './types/learning';

export function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const renderSection = () => {
    switch (activeSection) {
      case 'home':
        return <HomeDashboard onNavigate={setActiveSection} />;
      case 'ai-teacher':
        return <AiTeacher />;
      case 'study-locker':
        return <StudyLocker />;
      case 'learn':
        return <LearnSection onNavigate={setActiveSection} />;
      case 'game-learning':
        return <GameLearning />;
      case 'progress':
        return <ProgressSection onNavigate={setActiveSection} />;
      case 'community':
        return <CommunitySection />;
    }
  };

  return (
    <div className="app-stage">
      <div className="app-frame">
        <div className="app-shell">
          <Sidebar
            activeSection={activeSection}
            onSelectSection={setActiveSection}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />

          <div className="main-column">
            <TopBar
              activeSection={activeSection}
              onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
              onNavigateHome={() => setActiveSection('home')}
            />
            <main
              className={`content-area ${activeSection === 'home' ? 'content-area-home' : ''}`}
            >
              {renderSection()}
            </main>
            <MobileBottomNav
              activeSection={activeSection}
              onSelectSection={setActiveSection}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
