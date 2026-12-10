import { ArrowRight, BookOpen, Compass, Plus, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { NavSectionId, StudentProfile } from '../../types/learning';
import {
  formatCanonicalSubjectLabel,
  getRelatedSubjectSuggestions,
  getSubjectLearningPlan,
  POPULAR_SUBJECT_CHOICES,
  subjectsMatch,
} from '../../utils/subjectCatalog';
import { StatusBadge } from '../ui/StatusBadge';

interface ChooseMainSubjectCardProps {
  profile: StudentProfile;
  onSelectMainSubject: (subjectName: string) => void;
  title?: string;
  description?: string;
}

export function ChooseMainSubjectCard({
  profile,
  onSelectMainSubject,
  title = 'Choose Your Main Subject',
  description = 'Select or type the subject you are focusing on right now. Learnova AI adapts your dashboard, Sage AI Teacher, practice quizzes, Study Locker, and progress tracking around it.',
}: ChooseMainSubjectCardProps) {
  const [customInput, setCustomInput] = useState('');

  const handleSubmitCustom = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    onSelectMainSubject(formatCanonicalSubjectLabel(trimmed));
    setCustomInput('');
  };

  return (
    <section
      aria-labelledby="choose-main-subject-heading"
      className="subj-focus-card"
    >
      <div className="subj-focus-head">
        <div>
          <div className="hd-title-with-badge">
            <h2 id="choose-main-subject-heading" className="hd-section-title">
              {title}
            </h2>
            <StatusBadge
              status="interactive"
              label={profile.mainSubject?.trim() ? 'Switch Focus' : 'Setup Needed'}
            />
          </div>
          <p className="hd-muted-md" style={{ marginTop: '0.25rem' }}>
            {description}
          </p>
        </div>
      </div>

      <div
        className="subj-chooser-grid"
        role="group"
        aria-label="Popular subjects"
      >
        {POPULAR_SUBJECT_CHOICES.map((subj) => {
          const isCurrent = subjectsMatch(profile.mainSubject, subj);
          return (
            <button
              key={subj}
              type="button"
              className={`subj-choice-chip ${isCurrent ? 'active' : ''}`}
              aria-pressed={isCurrent}
              onClick={() => onSelectMainSubject(subj)}
            >
              {subj}
            </button>
          );
        })}
      </div>

      <form className="subj-custom-row" onSubmit={handleSubmitCustom}>
        <input
          type="text"
          className="input"
          value={customInput}
          maxLength={60}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder="Or type any subject (e.g. Economics, Organic Chemistry, Guitar)..."
          aria-label="Enter custom main subject"
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!customInput.trim()}
        >
          <Plus size={15} />
          <span>Set Main Subject</span>
        </button>
      </form>
    </section>
  );
}

interface MainSubjectFocusCardProps {
  profile: StudentProfile;
  onSelectMainSubject: (subjectName: string) => void;
  onNavigate?: (section: NavSectionId) => void;
  onEditProfile?: () => void;
}

export function MainSubjectFocusCard({
  profile,
  onSelectMainSubject,
  onNavigate,
  onEditProfile,
}: MainSubjectFocusCardProps) {
  const [isChanging, setIsChanging] = useState(false);

  if (!profile.mainSubject?.trim() || isChanging) {
    return (
      <div className="stack-sm">
        <ChooseMainSubjectCard
          profile={profile}
          onSelectMainSubject={(subj) => {
            onSelectMainSubject(subj);
            setIsChanging(false);
          }}
        />
        {isChanging && profile.mainSubject?.trim() && (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="hd-text-link"
              onClick={() => setIsChanging(false)}
            >
              Keep {profile.mainSubject}
            </button>
          </div>
        )}
      </div>
    );
  }

  const plan = getSubjectLearningPlan(profile.mainSubject);

  return (
    <section aria-labelledby="main-subject-heading" className="subj-focus-card">
      <div className="subj-focus-head">
        <div>
          <div className="hd-title-with-badge">
            <h2 id="main-subject-heading" className="hd-section-title">
              Main Subject: {plan.subject}
            </h2>
            <StatusBadge status="interactive" label="Active Focus" />
          </div>
          <p className="hd-muted-md" style={{ marginTop: '0.25rem' }}>
            {plan.overview}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary-outline"
            onClick={() => setIsChanging(true)}
          >
            Change Main Subject
          </button>
          {onEditProfile && (
            <button
              type="button"
              className="hd-text-link"
              onClick={onEditProfile}
            >
              Edit Profile
            </button>
          )}
        </div>
      </div>

      <div className="subj-roadmap-list">
        {plan.units.map((unit) => (
          <article key={unit.id} className="subj-roadmap-step">
            <div className="subj-roadmap-step-top">
              <span className="subj-level-pill">{unit.level}</span>
            </div>
            <h3 className="hd-card-title" style={{ fontSize: '0.93rem' }}>
              {unit.title}
            </h3>
            <p className="hd-muted-sm" style={{ margin: 0 }}>
              {unit.explanation}
            </p>
            <p className="hd-muted-sm" style={{ margin: 0 }}>
              <strong>Example:</strong> {unit.practicalExample}
            </p>
          </article>
        ))}
      </div>

      {onNavigate && (
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('ai-teacher')}
          >
            <Sparkles size={15} />
            <span>Ask Sage about {plan.subject}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary-outline"
            onClick={() => onNavigate('learn')}
          >
            <BookOpen size={15} />
            <span>Open {plan.subject} Roadmap</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary-outline"
            onClick={() => onNavigate('game-learning')}
          >
            <span>Practice Quizzes</span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </section>
  );
}

interface RelatedSubjectsSectionProps {
  profile: StudentProfile;
  onStartSubject: (subjectName: string) => void;
}

export function RelatedSubjectsSection({
  profile,
  onStartSubject,
}: RelatedSubjectsSectionProps) {
  if (!profile.mainSubject?.trim()) return null;

  const suggestions = getRelatedSubjectSuggestions(
    profile.mainSubject,
    profile.selectedSubjects ?? []
  );

  if (suggestions.length === 0) return null;

  return (
    <section
      aria-labelledby="related-subjects-heading"
      className="subj-focus-card"
    >
      <div className="subj-focus-head">
        <div>
          <div className="hd-title-with-badge">
            <h2 id="related-subjects-heading" className="hd-section-title">
              Related Subjects (Suggestions Only)
            </h2>
            <StatusBadge status="demo" label="Optional Recommendations" />
          </div>
          <p className="hd-muted-md" style={{ marginTop: '0.25rem' }}>
            Complementary topics related to <strong>{profile.mainSubject}</strong>. These stay strictly optional suggestions and do not count toward your progress unless you explicitly click Explore / Start Learning.
          </p>
        </div>
      </div>

      <div className="subj-related-grid">
        {suggestions.map((sug) => (
          <article key={sug.name} className="subj-related-card">
            <div className="subj-related-top">
              <div className="subj-related-head">
                <h3 className="subj-related-title">{sug.name}</h3>
                <span className="pill">Suggested</span>
              </div>
              <p className="subj-related-reason">{sug.reason}</p>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-secondary-outline"
                onClick={() => onStartSubject(sug.name)}
              >
                <Compass size={14} />
                <span>Explore / Start Learning</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
