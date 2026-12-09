import { BookOpen, Menu, Pencil, UserCheck } from 'lucide-react';
import { NAV_ITEMS } from '../../data/mockData';
import type { NavSectionId, StudentProfile } from '../../types/learning';
import {
  formatCourseBranch,
  getShortSemesterLabel,
} from '../../utils/studentProfileStore';
import { StudentAvatar } from '../profile/StudentAvatar';

interface TopBarProps {
  activeSection: NavSectionId;
  onOpenMobileMenu: () => void;
  onNavigateHome: () => void;
  profile: StudentProfile;
  onEditProfile: () => void;
}

export function TopBar({
  activeSection,
  onOpenMobileMenu,
  onNavigateHome,
  profile,
  onEditProfile,
}: TopBarProps) {
  const current = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];
  const usesOwnDesktopHeader =
    activeSection === 'home' ||
    activeSection === 'ai-teacher' ||
    activeSection === 'study-locker' ||
    activeSection === 'learn' ||
    activeSection === 'game-learning' ||
    activeSection === 'progress';

  return (
    <header className={`topbar ${usesOwnDesktopHeader ? 'topbar-mobile-only' : ''}`}>
      {/* Mobile Compact Header (matches Stitch Mobile reference) */}
      <div className="topbar-mobile-row">
        <div className="topbar-left">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>
          <button
            type="button"
            className="mobile-brand-btn"
            onClick={onNavigateHome}
          >
            <span className="mobile-brand-mark" aria-hidden="true">
              <BookOpen size={15} />
            </span>
            <span className="mobile-brand-name">Universal AI</span>
          </button>
        </div>

        <div className="topbar-right">
          <span className="mobile-sem-pill">
            {getShortSemesterLabel(profile.semester)}
          </span>
          <button
            type="button"
            className="avatar-trigger-btn"
            onClick={onEditProfile}
            aria-label={`Edit profile for ${profile.name}`}
            title={`Edit profile · ${profile.name}`}
          >
            <StudentAvatar
              name={profile.name}
              initials={profile.initials}
              avatarId={profile.avatarId}
              size="sm"
            />
          </button>
        </div>
      </div>

      {/* Desktop Header for sections without their own workspace header */}
      {!usesOwnDesktopHeader && (
        <div className="topbar-desktop-row">
          <div>
            <h1 className="topbar-title">{current.label}</h1>
            <p className="topbar-subtitle">{current.shortDesc}</p>
          </div>
          <button
            type="button"
            className="learner-pill learner-pill-btn"
            onClick={onEditProfile}
            aria-label="Edit student profile"
            title="Edit student profile"
          >
            <UserCheck size={15} />
            <span>
              {formatCourseBranch(profile)} · {profile.semester}
            </span>
            <Pencil size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Mobile Section Title for sections without their own workspace H1 */}
      {!usesOwnDesktopHeader && (
        <div className="topbar-mobile-section-title">
          <h1 className="topbar-title">{current.label}</h1>
        </div>
      )}
    </header>
  );
}
