import type { ReactNode } from 'react';
import type { FeatureStatus } from '../../types/learning';
import { StatusBadge } from './StatusBadge';

interface CardProps {
  title?: string;
  subtitle?: string;
  status?: FeatureStatus;
  statusLabel?: string;
  headerAction?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Card({
  title,
  subtitle,
  status,
  statusLabel,
  headerAction,
  className = '',
  children,
}: CardProps) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || status || headerAction) && (
        <div className="card-header">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {status && <StatusBadge status={status} label={statusLabel} />}
            {headerAction}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}
