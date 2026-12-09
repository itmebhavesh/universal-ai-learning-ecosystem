import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

interface QuickActionItemProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  accent: 'primary' | 'secondary' | 'tertiary' | 'neutral';
  onClick: () => void;
}

export function QuickActionItem({
  title,
  subtitle,
  icon,
  accent,
  onClick,
}: QuickActionItemProps) {
  return (
    <button type="button" className="hd-quick-action-card" onClick={onClick}>
      <span className="hd-quick-action-left">
        <span className={`hd-icon-box tone-${accent}`} aria-hidden="true">
          {icon}
        </span>
        <span className="hd-quick-action-text">
          <span className="hd-quick-action-title">{title}</span>
          <span className="hd-quick-action-sub">{subtitle}</span>
        </span>
      </span>
      <ChevronRight size={18} className="hd-chevron" aria-hidden="true" />
    </button>
  );
}
