import { Bot, FolderOpen, Home, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import type { NavSectionId } from '../../types/learning';

interface MobileBottomNavProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
}

const BOTTOM_ITEMS: Array<{ id: NavSectionId; label: string; icon: ReactNode }> = [
  { id: 'home', label: 'Home', icon: <Home size={20} /> },
  { id: 'ai-teacher', label: 'Teacher', icon: <Bot size={20} /> },
  { id: 'study-locker', label: 'Locker', icon: <FolderOpen size={20} /> },
  { id: 'progress', label: 'Progress', icon: <TrendingUp size={20} /> },
];

export function MobileBottomNav({ activeSection, onSelectSection }: MobileBottomNavProps) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Bottom Navigation">
      {BOTTOM_ITEMS.map((item) => {
        const isActive = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`mobile-bottom-item ${isActive ? 'active' : ''}`}
            onClick={() => onSelectSection(item.id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
