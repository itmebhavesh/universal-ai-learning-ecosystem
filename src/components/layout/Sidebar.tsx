import {
  Bot,
  Compass,
  FolderOpen,
  Gamepad2,
  Home,
  LogOut,
  Pencil,
  Settings,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NAV_ITEMS } from '../../data/mockData';
import type { NavSectionId, StudentProfile } from '../../types/learning';
import { formatAcademicSummary } from '../../utils/studentProfileStore';
import { scopedGetItem } from '../../utils/userStorage';
import { LearnovaBrandMark } from '../brand/LearnovaBrandMark';
import { StudentAvatar } from '../profile/StudentAvatar';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  profile: StudentProfile;
  onEditProfile: () => void;
  onOpenAccountSettings: () => void;
  onLogout: () => void;
}

const SECTION_ICONS: Record<NavSectionId, ReactNode> = {
  home: <Home size={18} />,
  'ai-teacher': <Bot size={18} />,
  'study-locker': <FolderOpen size={18} />,
  learn: <Compass size={18} />,
  'game-learning': <Gamepad2 size={18} />,
  progress: <TrendingUp size={18} />,
  community: <Users size={18} />,
};

export function Sidebar({
  activeSection,
  onSelectSection,
  isMobileOpen,
  onCloseMobile,
  profile,
  onEditProfile,
  onOpenAccountSettings,
  onLogout,
}: SidebarProps) {
  const handleSelect = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const handleOpenProfile = () => {
    onCloseMobile();
    onEditProfile();
  };

  const handleOpenAccount = () => {
    onCloseMobile();
    onOpenAccountSettings();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${isMobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isMobileOpen ? 'open' : ''}`} aria-label="Primary Navigation">
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <button
              type="button"
              className="brand-link"
              onClick={() => handleSelect('home')}
            >
              <LearnovaBrandMark size="md" />
              <span className="brand-text">
                <span className="brand-title">Learnova AI</span>
                <span className="brand-subtitle">Learn smarter. Grow further.</span>
              </span>
            </button>
            {isMobileOpen && (
              <button
                type="button"
                className="mobile-menu-btn"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
              >
                <X size={18} />
              </button>
            )}
          </div>

          <div className="sidebar-context-pill">
            <span className="sidebar-context-label">
              {profile.mainSubject?.trim()
                ? `Main: ${profile.mainSubject.trim()}`
                : formatAcademicSummary(profile)}
            </span>
            <span className="sidebar-context-week">
              {profile.mainSubject?.trim()
                ? formatAcademicSummary(profile)
                : 'Choose Main Subject'}
            </span>
          </div>

          <nav className="nav-list">
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activeSection;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className="nav-item-main">
                    <span className="nav-item-icon" aria-hidden="true">
                      {SECTION_ICONS[item.id]}
                    </span>
                    <span className="nav-item-label">
                      {item.id === 'home' ? 'Home' : item.id === 'learn' ? 'Learn Explorer' : item.label}
                    </span>
                  </span>
                  {item.id === 'ai-teacher' && (
                    <span
                      className="nav-dot"
                      role="status"
                      aria-label="Sage AI Teacher workspace ready"
                    />
                  )}
                  {item.id === 'community' && (
                    <span className="nav-count" aria-label="3 sample study group updates">
                      3
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-profile-footer">
          <button
            type="button"
            className="sidebar-profile-trigger"
            onClick={handleOpenProfile}
            aria-label={`Edit profile for ${profile.name}`}
            title="Edit Student Profile"
          >
            <StudentAvatar
              name={profile.name}
              initials={profile.initials}
              avatarId={profile.avatarId}
            />
            <span className="sidebar-profile-meta">
              <span className="sidebar-profile-name">{profile.name}</span>
              <span className="sidebar-profile-sub">
                {profile.college ? `${profile.college} · ` : ''}
                {(() => {
                  let liveStreak = 0;
                  try {
                    const raw = scopedGetItem('uale_game_learning_v1');
                    if (raw) {
                      const parsed = JSON.parse(raw) as { streakDays?: unknown };
                      if (typeof parsed.streakDays === 'number' && parsed.streakDays > 0) {
                        liveStreak = parsed.streakDays;
                      }
                    }
                  } catch {
                    // Ignore parse failures
                  }
                  const streak = Math.max(profile.streakDays, liveStreak);
                  return streak > 0 ? `${streak}-day streak` : 'New learner';
                })()}
              </span>
            </span>
          </button>
          <div className="sidebar-profile-actions">
            <button
              type="button"
              className="icon-ghost-btn"
              onClick={handleOpenProfile}
              aria-label="Edit student profile"
              title="Edit profile"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="icon-ghost-btn"
              onClick={handleOpenAccount}
              aria-label="Account settings"
              title="Account settings"
            >
              <Settings size={15} />
            </button>
            <button
              type="button"
              className="icon-ghost-btn icon-logout-btn"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
