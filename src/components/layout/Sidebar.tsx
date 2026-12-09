import {
  BookOpen,
  Bot,
  Compass,
  FolderOpen,
  Gamepad2,
  Home,
  SlidersHorizontal,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NAV_ITEMS, STUDENT_PROFILE } from '../../data/mockData';
import type { NavSectionId } from '../../types/learning';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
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
}: SidebarProps) {
  const handleSelect = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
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
              {STUDENT_PROFILE.course} · {STUDENT_PROFILE.semester}
            </span>
            <span className="sidebar-context-week">{STUDENT_PROFILE.weekLabel}</span>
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
          <div className="avatar-badge" aria-hidden="true">
            {STUDENT_PROFILE.initials}
          </div>
          <div className="sidebar-profile-meta">
            <div className="sidebar-profile-name">{STUDENT_PROFILE.name}</div>
            <div className="sidebar-profile-sub">
              {STUDENT_PROFILE.college} · {STUDENT_PROFILE.streakDays}-day streak
            </div>
          </div>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={() => handleSelect('ai-teacher')}
            aria-label="Open AI Teacher preferences"
            title="AI Teacher preferences"
          >
            <SlidersHorizontal size={16} />
          </button>
        </div>
      </aside>
    </>
  );
}
