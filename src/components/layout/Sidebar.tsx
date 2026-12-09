import {
  BookOpen,
  Bot,
  Compass,
  FolderOpen,
  Gamepad2,
  Home,
  Pencil,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NAV_ITEMS } from '../../data/mockData';
import type { NavSectionId, StudentProfile } from '../../types/learning';
import { formatCourseBranch } from '../../utils/studentProfileStore';
import { StudentAvatar } from '../profile/StudentAvatar';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  profile: StudentProfile;
  onEditProfile: () => void;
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
}: SidebarProps) {
  const handleSelect = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const handleOpenProfile = () => {
    onCloseMobile();
    onEditProfile();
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
              <span className="brand-mark" aria-hidden="true">
                <BookOpen size={18} />
              </span>
              <span className="brand-text">
                <span className="brand-title">Universal AI</span>
                <span className="brand-subtitle">Learning Ecosystem</span>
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
              {formatCourseBranch(profile)} · {profile.semester}
            </span>
            <span className="sidebar-context-week">{profile.weekLabel}</span>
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
                {profile.college} · {profile.streakDays}-day streak
              </span>
            </span>
          </button>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={handleOpenProfile}
            aria-label="Edit student profile"
            title="Edit profile"
          >
            <Pencil size={15} />
          </button>
        </div>
      </aside>
    </>
  );
}
