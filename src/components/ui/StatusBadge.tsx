import type { FeatureStatus } from '../../types/learning';

interface StatusBadgeProps {
  status: FeatureStatus;
  label?: string;
}

const DEFAULT_LABELS: Record<FeatureStatus, string> = {
  interactive: 'Working UI',
  demo: 'Demo Data',
  placeholder: 'Placeholder (No Backend)',
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span className={`status-badge ${status}`}>
      {label ?? DEFAULT_LABELS[status]}
    </span>
  );
}
