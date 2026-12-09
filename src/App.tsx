import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { EditProfileModal } from './components/profile/EditProfileModal';
import { AiTeacher } from './sections/AiTeacher';
import { CommunitySection } from './sections/CommunitySection';
import { GameLearning } from './sections/GameLearning';
import { HomeDashboard } from './sections/HomeDashboard';
import { LearnSection } from './sections/LearnSection';
import { ProgressSection } from './sections/ProgressSection';
import { StudyLocker } from './sections/StudyLocker';
import type { NavSectionId, StudentProfile, TeachingLanguage } from './types/learning';
import {
  loadStudentProfile,
  resetStudentProfile,
  saveStudentProfile,
} from './utils/studentProfileStore';

const AI_TEACHER_STORAGE_KEY = 'uale_ai_teacher_v1';

function syncTeacherPreferredLanguage(lang?: TeachingLanguage) {
  if (!lang) return;
  try {
    const raw = window.localStorage.getItem(AI_TEACHER_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      parsed.selectedLanguage = lang;
      window.localStorage.setItem(AI_TEACHER_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch {
    // Ignore storage sync errors
  }
}

export function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() =>
    loadStudentProfile()
  );
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!profileNotice) return;
    const timer = setTimeout(() => setProfileNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [profileNotice]);

  const handleSaveProfile = (updated: StudentProfile) => {
    saveStudentProfile(updated);
    if (updated.preferredLanguage !== studentProfile.preferredLanguage) {
      syncTeacherPreferredLanguage(updated.preferredLanguage);
    }
    setStudentProfile(updated);
    setIsEditProfileOpen(false);
    setProfileNotice(
      `Profile updated locally for ${updated.name} (${updated.course} · ${updated.semester}).`
    );
  };

  const handleResetProfile = () => {
    const defaults = resetStudentProfile();
    syncTeacherPreferredLanguage(defaults.preferredLanguage);
    setStudentProfile(defaults);
    setIsEditProfileOpen(false);
    setProfileNotice('Profile reset to default settings.');
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'home':
        return (
          <HomeDashboard
            onNavigate={setActiveSection}
            profile={studentProfile}
            onEditProfile={() => setIsEditProfileOpen(true)}
          />
        );
      case 'ai-teacher':
        return <AiTeacher profile={studentProfile} />;
      case 'study-locker':
        return <StudyLocker />;
      case 'learn':
        return (
          <LearnSection
            onNavigate={setActiveSection}
            profile={studentProfile}
          />
        );
      case 'game-learning':
        return <GameLearning profile={studentProfile} />;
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
            profile={studentProfile}
            onEditProfile={() => setIsEditProfileOpen(true)}
          />

          <div className="main-column">
            <TopBar
              activeSection={activeSection}
              onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
              onNavigateHome={() => setActiveSection('home')}
              profile={studentProfile}
              onEditProfile={() => setIsEditProfileOpen(true)}
            />
            <main
              className={`content-area ${activeSection === 'home' ? 'content-area-home' : ''}`}
            >
              {profileNotice && (
                <div className="pm-toast" role="status" aria-live="polite">
                  <div className="pm-toast-main">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{profileNotice}</span>
                  </div>
                  <button
                    type="button"
                    className="icon-ghost-btn"
                    onClick={() => setProfileNotice(null)}
                    aria-label="Dismiss profile update message"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
              {renderSection()}
            </main>
            <MobileBottomNav
              activeSection={activeSection}
              onSelectSection={setActiveSection}
            />
          </div>
        </div>
      </div>

      <EditProfileModal
        isOpen={isEditProfileOpen}
        profile={studentProfile}
        onSave={handleSaveProfile}
        onReset={handleResetProfile}
        onClose={() => setIsEditProfileOpen(false)}
      />
    </div>
  );
}

export default App;
