import { BookMarked, Share2, Users } from 'lucide-react';
import { Card } from '../components/ui/Card';
import {
  INITIAL_LOCKER_ITEMS,
  PUBLIC_LIBRARY_ITEMS,
  STUDY_GROUPS,
} from '../data/mockData';

export function CommunitySection() {
  const sharedLockerResources = INITIAL_LOCKER_ITEMS.filter(
    (item) => item.space === 'Shared' || item.space === 'Public'
  );

  return (
    <div className="stack-md">
      <div className="notice-box">
        <strong>Community Preview (Sample Data Only):</strong> Study groups, shared notes, and open library cards below are illustrative examples only. Your private Study Locker files stay strictly on your account and are never published here automatically.
      </div>

      <div className="grid-2">
        {/* Study Groups */}
        <Card
          title="Sample Study Groups"
          subtitle="Illustrative peer circles (read-only preview)"
          status="demo"
          statusLabel="Sample Preview"
        >
          <div className="stack-sm">
            {STUDY_GROUPS.map((group) => (
              <div key={group.id} className="list-row">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                  <Users size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{group.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {group.focus}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                      Sample schedule • {group.schedule}
                    </div>
                  </div>
                </div>
                <span className="pill">Sample Preview</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Shared Resources */}
        <Card
          title="Sample Shared Examples"
          subtitle="Illustrative shared examples (separate from your private locker)"
          status="demo"
          statusLabel="Sample Preview"
        >
          <div className="stack-sm">
            {sharedLockerResources.map((item) => (
              <div key={item.id} className="list-row">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', minWidth: 0 }}>
                  <Share2 size={17} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.89rem' }}>{item.title}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {item.subject} • {item.type}
                    </div>
                  </div>
                </div>
                <span className="pill">Sample</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Public Learning Library */}
      <Card
        title="Open Library Preview"
        subtitle="Sample open-licensed cheat sheets and templates"
        status="demo"
        statusLabel="Sample Preview"
      >
        <div className="grid-3">
          {PUBLIC_LIBRARY_ITEMS.map((entry) => (
            <div key={entry.id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                <BookMarked size={17} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{entry.title}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Sample open template
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.3rem' }}>
                <span className="pill">{entry.license}</span>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Sample only
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
