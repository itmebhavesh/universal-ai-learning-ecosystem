import {
  Code2,
  Compass,
  FlaskConical,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import type { ProfileAvatarId } from '../../types/learning';
import { computeInitials } from '../../utils/studentProfileStore';

interface StudentAvatarProps {
  name: string;
  initials?: string;
  avatarId?: ProfileAvatarId;
  size?: 'sm' | 'md' | 'lg';
}

export function StudentAvatar({
  name,
  initials,
  avatarId = 'initials',
  size = 'md',
}: StudentAvatarProps) {
  const sizeClass =
    size === 'sm'
      ? 'avatar-badge-sm'
      : size === 'lg'
        ? 'avatar-badge-lg'
        : '';
  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 22 : 17;
  const displayInitials = (initials || computeInitials(name)).slice(0, 2);

  const renderGlyph = () => {
    switch (avatarId) {
      case 'scholar':
        return <GraduationCap size={iconSize} />;
      case 'coder':
        return <Code2 size={iconSize} />;
      case 'explorer':
        return <Compass size={iconSize} />;
      case 'scientist':
        return <FlaskConical size={iconSize} />;
      case 'mentor':
        return <Sparkles size={iconSize} />;
      case 'initials':
      default:
        return displayInitials;
    }
  };

  return (
    <span
      className={`avatar-badge ${sizeClass} ${
        avatarId !== 'initials' ? `avatar-tone-${avatarId}` : ''
      }`}
      aria-hidden="true"
    >
      {renderGlyph()}
    </span>
  );
}
