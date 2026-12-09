import {
  FileText,
  Globe,
  Lock,
  Presentation,
  Terminal,
  Users,
} from 'lucide-react';
import type { HomeRecentResource, NavSectionId } from '../../types/learning';

interface RecentResourceCardProps {
  resource: HomeRecentResource;
  onOpen: (section: NavSectionId) => void;
}

export function RecentResourceCard({ resource, onOpen }: RecentResourceCardProps) {
  const renderFileIcon = () => {
    switch (resource.iconKey) {
      case 'terminal':
        return <Terminal size={18} />;
      case 'pdf':
        return <FileText size={18} />;
      case 'ppt':
        return <Presentation size={18} />;
    }
  };

  const renderSpaceBadge = () => {
    switch (resource.space) {
      case 'Private':
        return (
          <span className="hd-space-badge space-private">
            <Lock size={13} aria-hidden="true" />
            <span>Private</span>
          </span>
        );
      case 'Shared':
        return (
          <span className="hd-space-badge space-shared">
            <Users size={13} aria-hidden="true" />
            <span>Shared</span>
          </span>
        );
      case 'Public':
        return (
          <span className="hd-space-badge space-public">
            <Globe size={13} aria-hidden="true" />
            <span>Public</span>
          </span>
        );
    }
  };

  const iconTone =
    resource.iconKey === 'terminal'
      ? 'tone-primary'
      : resource.iconKey === 'pdf'
        ? 'tone-secondary'
        : 'tone-tertiary';

  return (
    <button
      type="button"
      className="hd-resource-card"
      onClick={() => onOpen(resource.targetSection)}
    >
      <div className="hd-resource-top">
        <span className={`hd-icon-box ${iconTone}`} aria-hidden="true">
          {renderFileIcon()}
        </span>
        <div className="hd-resource-info">
          <h3 className="hd-resource-title">{resource.title}</h3>
          <span className="hd-resource-sub">{resource.subjectAndKind}</span>
        </div>
      </div>
      <div className="hd-resource-footer">
        <span className="hd-muted-sm">{resource.openedAt}</span>
        {renderSpaceBadge()}
      </div>
    </button>
  );
}
