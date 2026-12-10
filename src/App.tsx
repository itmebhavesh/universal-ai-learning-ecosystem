import { CheckCircle2, Loader2, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { LearnovaBrandMark } from './components/brand/LearnovaBrandMark';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { AuthServiceAdapter } from './lib/firebase';
import type { NavSectionId, StudentProfile, TeachingLanguage } from './types/learning';

const AccountSettingsModal = lazy(() =>
  import('./components/profile/AccountSettingsModal').then((m) => ({
    default: m.AccountSettingsModal,
  }))
);
const EditProfileModal = lazy(() =>
  import('./components/profile/EditProfileModal').then((m) => ({
    default: m.EditProfileModal,
  }))
);
const AuthPages = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.AuthPages }))
);
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const AiTeacher = lazy(() =>
  import('./sections/AiTeacher').then((m) => ({ default: m.AiTeacher }))
);
const CommunitySection = lazy(() =>
  import('./sections/CommunitySection').then((m) => ({
    default: m.CommunitySection,
  }))
);
const GameLearning = lazy(() =>
  import('./sections/GameLearning').then((m) => ({ default: m.GameLearning }))
);
const HomeDashboard = lazy(() =>
  import('./sections/HomeDashboard').then((m) => ({
    default: m.HomeDashboard,
  }))
);
const LearnSection = lazy(() =>
  import('./sections/LearnSection').then((m) => ({ default: m.LearnSection }))
);
const ProgressSection = lazy(() =>
  import('./sections/ProgressSection').then((m) => ({
    default: m.ProgressSection,
  }))
);
const StudyLocker = lazy(() =>
  import('./sections/StudyLocker').then((m) => ({ default: m.StudyLocker }))
);

function RouteLoadingFallback({ label = 'Loading workspace...' }: { label?: string }) {
  return (
    <div className="ln-session-loader" role="status" aria-live="polite" style={{ minHeight: '280px' }}>
      <Loader2 size={22} className="ait-spin ln-loader-spin" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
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
              <Suspense fallback={<RouteLoadingFallback />}>
                {renderSection()}
              </Suspense>
            </main>
            <MobileBottomNav
              activeSection={sectionFromPath}
              onSelectSection={handleSelectSection}
            />
          </div>
        </div>
      </div>

      {isEditProfileOpen && (
        <Suspense fallback={null}>
          <EditProfileModal
            isOpen={isEditProfileOpen}
            profile={studentProfile}
            onSave={handleSaveProfile}
            onReset={handleResetProfile}
            onClose={() => setIsEditProfileOpen(false)}
          />
        </Suspense>
      )}

      {isAccountSettingsOpen && (
        <Suspense fallback={null}>
          <AccountSettingsModal
            isOpen={isAccountSettingsOpen}
            profile={studentProfile}
            onEditProfile={() => setIsEditProfileOpen(true)}
            onLogout={handleLogout}
            onClose={() => setIsAccountSettingsOpen(false)}
          />
        </Suspense>
      )}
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
    return (
      <Suspense fallback={<RouteLoadingFallback label="Loading Learnova AI..." />}>
        {pathname === '/login' ? (
          <AuthPages mode="login" onNavigate={(p) => navigateTo(p)} />
        ) : pathname === '/signup' ? (
          <AuthPages mode="signup" onNavigate={(p) => navigateTo(p)} />
        ) : pathname === '/forgot-password' ? (
          <AuthPages mode="forgot-password" onNavigate={(p) => navigateTo(p)} />
        ) : (
          <LandingPage onNavigate={(p) => navigateTo(p)} />
        )}
      </Suspense>
    );
  }

  if (needsOnboarding) {
    const baseProfile = loadStudentProfile(user.uid);
    return (
      <Suspense fallback={<RouteLoadingFallback label="Loading onboarding..." />}>
        <OnboardingPage
          initialName={user.displayName}
          email={user.email}
          existingProfile={baseProfile}
          onComplete={(updatedProfile) => {
            saveStudentProfile(updatedProfile, user.uid);
            syncTeacherPreferredLanguage(updatedProfile.preferredLanguage);
            completeOnboarding();
            const target =
              intendedDestination && intendedDestination !== '/onboarding'
                ? intendedDestination
                : '/dashboard';
            navigateTo(target, { replace: true });
          }}
        />
      </Suspense>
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
