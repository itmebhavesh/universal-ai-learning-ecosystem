import { Code2, Cpu, Play } from 'lucide-react';
import type { HomeContinueCardData, NavSectionId } from '../../types/learning';

interface ContinueLearningCardProps {
  item: HomeContinueCardData;
  onOpen: (section: NavSectionId) => void;
}

export function ContinueLearningCard({ item, onOpen }: ContinueLearningCardProps) {
  const isPrimary = item.accent === 'primary';

  return (
    <article className="hd-continue-card">
      <div className="hd-continue-top">
        <header className="hd-continue-header">
          <div className="hd-continue-title-wrap">
            <span className={`hd-code-label ${isPrimary ? 'primary' : 'secondary'}`}>
              {item.code}
            </span>
            <h3 className="hd-card-title">{item.title}</h3>
          </div>
          <span
            className={`hd-icon-box ${isPrimary ? 'variant-peach' : 'variant-sage'}`}
            aria-hidden="true"
          >
            {item.iconKey === 'code' ? <Code2 size={18} /> : <Cpu size={18} />}
          </span>
        </header>

        <p className="hd-card-desc">{item.description}</p>

        <div className="hd-progress-block">
          <div className="hd-progress-meta">
            <span className="hd-muted-sm">{item.unitLabel}</span>
            <span className="hd-progress-pct">{item.progressPercent}%</span>
          </div>
          <div
            className="hd-progress-track"
            role="progressbar"
            aria-valuenow={item.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={item.title}
          >
            <div
              className={`hd-progress-fill ${isPrimary ? 'primary' : 'secondary'}`}
              style={{ width: `${item.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <footer className="hd-continue-footer">
        <button
          type="button"
          className={`btn ${isPrimary ? 'btn-primary' : 'btn-secondary-outline'}`}
          onClick={() => onOpen(item.targetSection)}
        >
          {item.actionLabel === 'Resume' && <Play size={15} />}
          <span>{item.actionLabel}</span>
        </button>
        <span className="hd-muted-sm">{item.lastStudied}</span>
      </footer>
    </article>
  );
}
