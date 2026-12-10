import { CheckCircle2, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LearnovaBrandMark } from './components/brand/LearnovaBrandMark';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { AccountSettingsModal } from './components/profile/AccountSettingsModal';
import { EditProfileModal } from './components/profile/EditProfileModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { AuthServiceAdapter } from './lib/firebase';
import { AuthPages } from './pages/AuthPages';
import { LandingPage } from './pages/LandingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { AiTeacher } from './sections/AiTeacher';
import { CommunitySection } from './sections/CommunitySection';
import { GameLearning } from './sections/GameLearning';
import { HomeDashboard } from './sections/HomeDashboard';
import { LearnSection } from './sections/LearnSection';
import { ProgressSection } from './sections/ProgressSection';
import { StudyLocker } from './sections/StudyLocker';
import type { NavSectionId, StudentProfile, TeachingLanguage } from './types/learning';
import {
  getCurrentPathname,
  isProtectedRoute,
  isPublicRoute,
  navigateTo,
  PATH_TO_SECTION,
  SECTION_TO_PATH,
  type AppRoutePath,
  type ProtectedRoutePath,
} from './utils/router';
import {
  loadStudentProfile,
  resetStudentProfile,
  saveStudentProfile,
} from './utils/studentProfileStore';
import {
  formatCanonicalSubjectLabel,
  subjectsMatch,
} from './utils/subjectCatalog';
import { scopedGetItem, scopedSetItem } from './utils/userStorage';

const AI_TEACHER_STORAGE_KEY = 'uale_ai_teacher_v1';

function syncTeacherPreferredLanguage(lang?: TeachingLanguage) {
  if (!lang) return;
  try {
    const raw = scopedGetItem(AI_TEACHER_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      parsed.selectedLanguage = lang;
      scopedSetItem(AI_TEACHER_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch {
    // Ignore storage sync errors
  }
}

function DashboardWorkspace({
  currentPath,
  onSelectRoute,
}: {
  currentPath: AppRoutePath;
  onSelectRoute: (path: AppRoutePath) => void;
}) {
  const { user, logOut, getIdToken } = useAuth();
  const sectionFromPath: NavSectionId = PATH_TO_SECTION[currentPath] ?? 'home';

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() =>
    loadStudentProfile(user?.uid)
  );
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!profileNotice) return;
    const timer = setTimeout(() => setProfileNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [profileNotice]);

  const handleSelectSection = (section: NavSectionId) => {
    onSelectRoute(SECTION_TO_PATH[section]);
  };

  const handleSaveProfile = (updated: StudentProfile) => {
    saveStudentProfile(updated);
    if (updated.preferredLanguage !== studentProfile.preferredLanguage) {
      syncTeacherPreferredLanguage(updated.preferredLanguage);
    }
    setStudentProfile(updated);
    setIsEditProfileOpen(false);
    setProfileNotice(
      updated.mainSubject?.trim()
        ? `Profile updated for ${updated.name} · Main Subject: ${updated.mainSubject}.`
        : `Profile updated locally for ${updated.name}.`
    );
  };

  const handleSelectMainSubject = (subjectName: string) => {
    const formatted = formatCanonicalSubjectLabel(subjectName);
    if (!formatted) return;
    const currentSelected = (studentProfile.selectedSubjects ?? []).filter(
      (s) => !subjectsMatch(s, formatted)
    );
    const updated: StudentProfile = {
      ...studentProfile,
      mainSubject: formatted,
      selectedSubjects: [formatted, ...currentSelected],
    };
    saveStudentProfile(updated);
    setStudentProfile(updated);
    setProfileNotice(`Main Subject set to "${formatted}".`);
  };

  const handleActivateRecommendedSubject = (
    subjectName: string,
    targetSection?: NavSectionId
  ) => {
    const formatted = formatCanonicalSubjectLabel(subjectName);
    if (!formatted) return;
    const existing = studentProfile.selectedSubjects ?? [];
    const alreadyEnrolled =
      subjectsMatch(studentProfile.mainSubject, formatted) ||
      existing.some((s) => subjectsMatch(s, formatted));
    if (!alreadyEnrolled) {
      const updated: StudentProfile = {
        ...studentProfile,
        selectedSubjects: [...existing, formatted],
      };
      saveStudentProfile(updated);
      setStudentProfile(updated);
      setProfileNotice(
        `Added "${formatted}" to your selected subjects (your Main Subject remains ${studentProfile.mainSubject || 'unchanged'}).`
      );
    }
    if (targetSection) {
      handleSelectSection(targetSection);
    }
  };

  const handleResetProfile = () => {
    const defaults = resetStudentProfile();
    syncTeacherPreferredLanguage(defaults.preferredLanguage);
    setStudentProfile(defaults);
    setIsEditProfileOpen(false);
    setProfileNotice('Profile reset to default settings.');
  };

  const handleLogout = async () => {
    navigateTo('/', { replace: true });
    await logOut();
  };

  const renderSection = () => {
    switch (sectionFromPath) {
      case 'home':
        return (
          <HomeDashboard
            onNavigate={handleSelectSection}
            profile={studentProfile}
            onEditProfile={() => setIsEditProfileOpen(true)}
            onOpenAccountSettings={() => setIsAccountSettingsOpen(true)}
            onSelectMainSubject={handleSelectMainSubject}
            onActivateSubject={(subj) =>
              handleActivateRecommendedSubject(subj, 'learn')
            }
          />
        );
      case 'ai-teacher':
        return (
          <AiTeacher
            profile={studentProfile}
            getAuthToken={getIdToken}
          />
        );
      case 'study-locker':
        return (
          <StudyLocker
            profile={studentProfile}
            onEditProfile={() => setIsEditProfileOpen(true)}
          />
        );
      case 'learn':
        return (
          <LearnSection
            onNavigate={handleSelectSection}
            profile={studentProfile}
            onSelectMainSubject={handleSelectMainSubject}
            onActivateSubject={(subj) =>
              handleActivateRecommendedSubject(subj)
            }
          />
        );
      case 'game-learning':
        return (
          <GameLearning
            profile={studentProfile}
            onSelectMainSubject={handleSelectMainSubject}
          />
        );
      case 'progress':
        return (
          <ProgressSection
            onNavigate={handleSelectSection}
            profile={studentProfile}
            onSelectMainSubject={handleSelectMainSubject}
            onActivateSubject={(subj) =>
              handleActivateRecommendedSubject(subj, 'learn')
            }
            onEditProfile={() => setIsEditProfileOpen(true)}
          />
        );
      case 'community':
        return <CommunitySection />;
    }
  };

  return (
    <div className="app-stage">
      <div className="app-frame">
        <div className="app-shell">
          <Sidebar
            activeSection={sectionFromPath}
            onSelectSection={handleSelectSection}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
            profile={studentProfile}
            onEditProfile={() => setIsEditProfileOpen(true)}
            onOpenAccountSettings={() => setIsAccountSettingsOpen(true)}
            onLogout={() => void handleLogout()}
          />

          <div className="main-column">
            <TopBar
              activeSection={sectionFromPath}
              onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
              onNavigateHome={() => handleSelectSection('home')}
              profile={studentProfile}
              onEditProfile={() => setIsEditProfileOpen(true)}
              onOpenAccountSettings={() => setIsAccountSettingsOpen(true)}
              onLogout={() => void handleLogout()}
            />
            <main
              className={`content-area ${sectionFromPath === 'home' ? 'content-area-home' : ''}`}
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
              activeSection={sectionFromPath}
              onSelectSection={handleSelectSection}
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

      <AccountSettingsModal
        isOpen={isAccountSettingsOpen}
        profile={studentProfile}
        onEditProfile={() => setIsEditProfileOpen(true)}
        onLogout={handleLogout}
        onClose={() => setIsAccountSettingsOpen(false)}
      />
    </div>
  );
}

function LearnovaRouter() {
  const { status, user, needsOnboarding, completeOnboarding } = useAuth();
  const [pathname, setPathname] = useState<AppRoutePath>(() => getCurrentPathname());
  const [intendedDestination, setIntendedDestination] =
    useState<ProtectedRoutePath>('/dashboard');

  useEffect(() => {
    const syncPath = () => setPathname(getCurrentPathname());
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, []);

  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated') {
      if (isProtectedRoute(pathname)) {
        if (pathname !== '/onboarding') {
          setIntendedDestination(pathname);
        }
        navigateTo('/login', { replace: true });
      }
      return;
    }

    // Authenticated user routing
    if (needsOnboarding) {
      if (pathname !== '/onboarding') {
        navigateTo('/onboarding', { replace: true });
      }
      return;
    }

    if (isPublicRoute(pathname) || pathname === '/onboarding') {
      const target =
        intendedDestination && intendedDestination !== '/onboarding'
          ? intendedDestination
          : '/dashboard';
      navigateTo(target, { replace: true });
    }
  }, [status, pathname, needsOnboarding, intendedDestination]);

  if (status === 'loading') {
    return (
      <div className="ln-session-loader" role="status" aria-live="polite">
        <LearnovaBrandMark size="lg" />
        <Loader2 size={22} className="ait-spin ln-loader-spin" aria-hidden="true" />
        <p>Checking your Learnova AI session...</p>
      </div>
    );
  }

  if (status === 'unauthenticated' || !user) {
    if (pathname === '/login') {
      return <AuthPages mode="login" onNavigate={(p) => navigateTo(p)} />;
    }
    if (pathname === '/signup') {
      return <AuthPages mode="signup" onNavigate={(p) => navigateTo(p)} />;
    }
    if (pathname === '/forgot-password') {
      return <AuthPages mode="forgot-password" onNavigate={(p) => navigateTo(p)} />;
    }
    return <LandingPage onNavigate={(p) => navigateTo(p)} />;
  }

  if (needsOnboarding) {
    const baseProfile = loadStudentProfile(user.uid);
    return (
      <OnboardingPage
        initialName={user.displayName}
        email={user.email}
        existingProfile={baseProfile}
        onComplete={(updatedProfile) => {
          saveStudentProfile(updatedProfile);
          syncTeacherPreferredLanguage(updatedProfile.preferredLanguage);
          completeOnboarding();
          const target =
            intendedDestination && intendedDestination !== '/onboarding'
              ? intendedDestination
              : '/dashboard';
          navigateTo(target, { replace: true });
        }}
      />
    );
  }

  return (
    <DashboardWorkspace
      key={user.uid}
      currentPath={pathname}
      onSelectRoute={(path) => {
        if (isProtectedRoute(path) && path !== '/onboarding') {
          setIntendedDestination(path);
        }
        navigateTo(path);
      }}
    />
  );
}

interface AppProps {
  authAdapter?: AuthServiceAdapter;
}

export function App({ authAdapter }: AppProps) {
  return (
    <AuthProvider adapter={authAdapter}>
      <LearnovaRouter />
    </AuthProvider>
  );
}

export default App;
