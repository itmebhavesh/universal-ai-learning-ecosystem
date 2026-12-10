import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileUp,
  FolderOpen,
  Gamepad2,
  Mic,
  Pencil,
  Search,
  Settings,
  Sparkles,
  Target,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { QuickActionItem } from '../components/dashboard/QuickActionItem';
import { RecentResourceCard } from '../components/dashboard/RecentResourceCard';
import {
  MainSubjectFocusCard,
  RelatedSubjectsSection,
} from '../components/dashboard/SubjectPersonalization';
import { TopicChips } from '../components/dashboard/TopicChips';
import { StudentAvatar } from '../components/profile/StudentAvatar';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  FEATURED_LEARNING_PATHS,
  GAME_CHALLENGES,
  LEARN_DISCOVERY_RESOURCES,
  SUGGESTED_TOPICS,
} from '../data/mockData';
import type {
  NavSectionId,
  ProgressSubjectName,
  StudentProfile,
  StudyLockerResource,
} from '../types/learning';
import { loadLearningActivity } from '../utils/learningActivity';
import { formatAcademicSummary } from '../utils/studentProfileStore';
import { scopedGetItem } from '../utils/userStorage';

interface HomeDashboardProps {
  onNavigate: (section: NavSectionId) => void;
  profile: StudentProfile;
  onEditProfile: () => void;
  onOpenAccountSettings?: () => void;
  onSelectMainSubject: (subjectName: string) => void;
  onActivateSubject: (subjectName: string) => void;
}

interface RealGameStats {
  totalXp: number;
  completedChallengeIds: string[];
  totalSubmitted: number;
  totalCorrect: number;
}

function readRealLockerResources(): StudyLockerResource[] {
  try {
    const raw = scopedGetItem('uale_study_locker_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { resources?: unknown };
    if (!Array.isArray(parsed.resources)) return [];
    return parsed.resources as StudyLockerResource[];
  } catch {
    return [];
  }
}

function readRealGameStats(): RealGameStats {
  try {
    const raw = scopedGetItem('uale_game_learning_v1');
    if (!raw) {
      return {
        totalXp: 0,
        completedChallengeIds: [],
        totalSubmitted: 0,
        totalCorrect: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<RealGameStats>;
    return {
      totalXp: typeof parsed.totalXp === 'number' && parsed.totalXp >= 0 ? parsed.totalXp : 0,
      completedChallengeIds: Array.isArray(parsed.completedChallengeIds)
        ? parsed.completedChallengeIds.filter((id): id is string => typeof id === 'string')
        : [],
      totalSubmitted:
        typeof parsed.totalSubmitted === 'number' && parsed.totalSubmitted >= 0
          ? parsed.totalSubmitted
          : 0,
      totalCorrect:
        typeof parsed.totalCorrect === 'number' && parsed.totalCorrect >= 0
          ? parsed.totalCorrect
          : 0,
    };
  } catch {
    return {
      totalXp: 0,
      completedChallengeIds: [],
      totalSubmitted: 0,
      totalCorrect: 0,
    };
  }
}

function computeStreakDaysFromTimestamps(timestamps: string[]): number {
  if (timestamps.length === 0) return 0;
  const dateSet = new Set(timestamps.map((ts) => ts.slice(0, 10)));
  const today = new Date();
  let streak = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const key = `${y}-${m}-${day}`;
    if (dateSet.has(key)) {
      streak += 1;
    } else if (offset > 0) {
      break;
    }
  }
  return streak;
}

const SUGGESTED_STARTERS: Array<{
  id: string;
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
  target: NavSectionId;
  accent: 'primary' | 'secondary';
}> = [
  {
    id: 'sug-ai-teacher',
    badge: 'Suggested · AI Tutor',
    title: 'Ask Sage AI Teacher',
    description:
      'Get step-by-step explanations in English, हिंदी, or ગુજરાતી tailored to your pace.',
    ctaLabel: 'Start Learning',
    target: 'ai-teacher',
    accent: 'primary',
  },
  {
    id: 'sug-learn-explorer',
    badge: 'Suggested · Curriculum',
    title: 'Explore Subjects & Roadmaps',
    description:
      'Browse C Programming, Data Structures, Math, books, GitHub repos, and YouTube guides.',
    ctaLabel: 'Explore Subjects',
    target: 'learn',
    accent: 'secondary',
  },
];

export function HomeDashboard({
  onNavigate,
  profile,
  onEditProfile,
  onOpenAccountSettings,
  onSelectMainSubject,
  onActivateSubject,
}: HomeDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const dashboardSnapshot = useMemo(() => {
    const lockerResources = readRealLockerResources();
    const gameStats = readRealGameStats();
    const activities = loadLearningActivity();

    const accuracyPercent =
      gameStats.totalSubmitted > 0
        ? Math.round((gameStats.totalCorrect / gameStats.totalSubmitted) * 100)
        : 0;

    const totalMinutes = activities.reduce(
      (sum, ev) => sum + (typeof ev.durationMinutes === 'number' ? ev.durationMinutes : 0),
      0
    );
    const studyHoursLabel =
      totalMinutes > 0 ? `${(totalMinutes / 60).toFixed(1)} hrs` : '0 hrs';

    const streakDays = computeStreakDaysFromTimestamps(
      activities.map((a) => a.timestamp)
    );

    const completedCount =
      gameStats.completedChallengeIds.length +
      activities.filter((a) => a.type === 'study_session').length;

    const subjectCounts = new Map<ProgressSubjectName, number>();
    for (const ev of activities) {
      subjectCounts.set(ev.subject, (subjectCounts.get(ev.subject) ?? 0) + 1);
    }

    const subjectBars = Array.from(subjectCounts.entries()).map(([name, count], idx) => ({
      name,
      count,
      percent: Math.min(100, count * 20),
      accent: idx % 2 === 0 ? 'primary' : 'secondary',
    }));

    return {
      lockerResources,
      gameStats,
      activities,
      accuracyPercent,
      studyHoursLabel,
      streakDays,
      completedCount,
      hasRealProgress:
        activities.length > 0 ||
        gameStats.totalSubmitted > 0 ||
        gameStats.completedChallengeIds.length > 0,
      subjectBars,
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const lockerMatches = dashboardSnapshot.lockerResources
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.fileType.toLowerCase().includes(q)
      )
      .map((item) => ({
        id: `locker-${item.id}`,
        title: item.title,
        meta: `My Study Locker · ${item.fileType} (${item.space})`,
        target: 'study-locker' as NavSectionId,
      }));

    const pathMatches = FEATURED_LEARNING_PATHS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    ).map((p) => ({
      id: `path-${p.id}`,
      title: p.title,
      meta: `Suggested Path · ${p.categoryName} (${p.difficulty})`,
      target: 'learn' as NavSectionId,
    }));

    const learnMatches = LEARN_DISCOVERY_RESOURCES.filter(
      (res) =>
        res.title.toLowerCase().includes(q) ||
        res.source.toLowerCase().includes(q) ||
        res.resourceType.toLowerCase().includes(q) ||
        res.categoryId.toLowerCase().includes(q) ||
        res.description.toLowerCase().includes(q)
    ).map((res) => ({
      id: `learn-${res.id}`,
      title: res.title,
      meta: `Learn Explorer · ${res.source} (${res.resourceType})`,
      target: 'learn' as NavSectionId,
    }));

    const missionMatches = GAME_CHALLENGES.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.subjectLabel.toLowerCase().includes(q)
    ).map((m) => ({
      id: `game-${m.id}`,
      title: m.title,
      meta: `Practice Challenge · ${m.subjectLabel} (+${m.xpReward} XP)`,
      target: 'game-learning' as NavSectionId,
    }));

    return [
      ...lockerMatches,
      ...pathMatches,
      ...learnMatches,
      ...missionMatches,
    ].slice(0, 6);
  }, [searchQuery, dashboardSnapshot.lockerResources]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      searchInputRef.current?.focus();
    }
  };

  const handleSelectChip = (query: string) => {
    setSearchQuery(query);
    searchInputRef.current?.focus();
  };

  const firstName = profile.name.trim().split(/\s+/)[0] || 'Student';

  return (
    <div className="hd-root">
      {/* 1. Welcome Header & Universal Search */}
      <section aria-labelledby="welcome-heading" className="hd-welcome">
        <div className="hd-welcome-header">
          <div className="hd-welcome-copy">
            <div className="hd-welcome-eyebrow-row">
              <span className="hd-eyebrow">
                {profile.college ? `${profile.college} · ` : ''}
                {formatAcademicSummary(profile)} · Language: {profile.preferredLanguage ?? 'English'}
              </span>
              <span className="hd-mastery-pill hd-mastery-mobile">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>{dashboardSnapshot.accuracyPercent}% Accuracy</span>
              </span>
            </div>
            <h1 id="welcome-heading" className="hd-display-title">
              Welcome, {firstName}
            </h1>
            <p className="hd-welcome-subtitle">
              {dashboardSnapshot.hasRealProgress
                ? 'Pick up your learning momentum—review quizzes, upload notes, or practice with Sage.'
                : 'Your workspace is ready. Start learning with Sage AI Teacher, upload your notes, or explore subjects at your own pace.'}
            </p>
            {profile.learningGoals && profile.learningGoals.length > 0 && (
              <div className="hd-goals-strip" aria-label="Your learning goals">
                <span className="hd-goals-label">
                  <Target size={13} aria-hidden="true" />
                  <span>Goals:</span>
                </span>
                {profile.learningGoals.map((goal) => (
                  <span key={goal} className="hd-goal-pill">
                    {goal}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="hd-welcome-status">
            <span className="hd-mastery-pill">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>
                {dashboardSnapshot.hasRealProgress
                  ? `${dashboardSnapshot.accuracyPercent}% Accuracy · ${dashboardSnapshot.gameStats.totalXp} XP`
                  : '0% Progress · Ready to Start'}
              </span>
            </span>
            <button
              type="button"
              className="hd-edit-profile-btn"
              onClick={onEditProfile}
              aria-label="Edit student profile"
            >
              <StudentAvatar
                name={profile.name}
                initials={profile.initials}
                avatarId={profile.avatarId}
                size="sm"
              />
              <span>Edit Profile</span>
              <Pencil size={13} aria-hidden="true" />
            </button>
            {onOpenAccountSettings && (
              <button
                type="button"
                className="hd-edit-profile-btn"
                onClick={onOpenAccountSettings}
                aria-label="Account settings and logout"
                title="Account settings"
              >
                <Settings size={14} aria-hidden="true" />
                <span>Account</span>
              </button>
            )}
          </div>
        </div>

        <div className="hd-search-area">
          <form
            role="search"
            className="hd-search-form"
            onSubmit={handleSearchSubmit}
          >
            <Search size={20} className="hd-search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="What do you want to learn today? (e.g. C pointers, Python, GitHub)"
              aria-label="What do you want to learn today?"
              className="hd-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className="hd-clear-btn"
                onClick={() => setSearchQuery('')}
              >
                Clear
              </button>
            )}
            <button type="submit" className="btn btn-primary hd-explore-btn">
              <span>Explore</span>
            </button>
          </form>

          <TopicChips
            topics={SUGGESTED_TOPICS}
            activeQuery={searchQuery}
            onSelectTopic={handleSelectChip}
          />

          {searchQuery.trim() && (
            <div className="hd-search-results" aria-live="polite">
              <div className="hd-search-results-head">
                <span>
                  {searchResults.length > 0
                    ? `Showing ${searchResults.length} match(es) for "${searchQuery.trim()}":`
                    : `No matches for "${searchQuery.trim()}". Try "Pointers", "Python", "Math", or "GitHub".`}
                </span>
                <StatusBadge status="interactive" label="Search Results" />
              </div>

              {searchResults.length > 0 && (
                <div className="hd-search-results-list">
                  {searchResults.map((result) => (
                    <div key={result.id} className="hd-search-result-row">
                      <div className="hd-search-result-text">
                        <div className="hd-search-result-title">{result.title}</div>
                        <div className="hd-search-result-meta">{result.meta}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary-outline"
                        onClick={() => onNavigate(result.target)}
                      >
                        <span>Open</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 1.5 Profile-Driven Main Subject Focus & Related Suggestions */}
      <MainSubjectFocusCard
        profile={profile}
        onSelectMainSubject={onSelectMainSubject}
        onNavigate={onNavigate}
        onEditProfile={onEditProfile}
      />

      {/* 2. Main Dashboard Grid */}
      <div className="hd-main-grid">
        <div className="hd-left-col">
          {/* Suggested Modules (explicitly labelled as suggestions, never fake progress) */}
          <section aria-labelledby="suggested-heading" className="hd-section hd-continue">
            <div className="hd-section-head">
              <div className="hd-title-with-badge">
                <h2 id="suggested-heading" className="hd-section-title">
                  Suggested starting points
                </h2>
                <StatusBadge status="interactive" label="Suggested" />
              </div>
              <button
                type="button"
                className="hd-text-link"
                onClick={() => onNavigate('learn')}
              >
                <span>Explore Subjects</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="hd-continue-grid">
              {SUGGESTED_STARTERS.map((item) => (
                <article key={item.id} className="hd-continue-card">
                  <div className="hd-continue-top">
                    <span className="hd-code-badge">{item.badge}</span>
                    <span className="hd-muted-sm">New</span>
                  </div>
                  <h3 className="hd-card-title">{item.title}</h3>
                  <p className="hd-card-desc">{item.description}</p>
                  <div className="hd-continue-foot">
                    <button
                      type="button"
                      className={
                        item.accent === 'primary'
                          ? 'btn btn-primary'
                          : 'btn btn-secondary-outline'
                      }
                      onClick={() => onNavigate(item.target)}
                    >
                      <span>{item.ctaLabel}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Learning Progress (Real UID-scoped data only) */}
          <section aria-labelledby="progress-heading" className="hd-panel hd-progress">
            <header className="hd-panel-header">
              <div>
                <div className="hd-title-with-badge">
                  <h2 id="progress-heading" className="hd-section-title">
                    Learning progress
                  </h2>
                  <StatusBadge
                    status={dashboardSnapshot.hasRealProgress ? 'interactive' : 'demo'}
                    label={
                      dashboardSnapshot.hasRealProgress
                        ? 'Your Activity'
                        : 'No Activity Yet'
                    }
                  />
                </div>
                <p className="hd-muted-md">
                  {formatAcademicSummary(profile)}
                </p>
              </div>
              <button
                type="button"
                className="hd-text-link"
                onClick={() => onNavigate('progress')}
              >
                <span>Progress Dashboard</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </header>

            <div className="hd-metrics-grid">
              <div className="hd-metric-box">
                <span className="hd-metric-label">Quiz Accuracy</span>
                <strong className="hd-metric-value">
                  {dashboardSnapshot.accuracyPercent}%
                </strong>
                <span className="hd-metric-note">
                  {dashboardSnapshot.gameStats.totalSubmitted > 0
                    ? `${dashboardSnapshot.gameStats.totalCorrect}/${dashboardSnapshot.gameStats.totalSubmitted} answers correct`
                    : 'No quizzes submitted yet'}
                </span>
              </div>
              <div className="hd-metric-box">
                <span className="hd-metric-label">Completed</span>
                <strong className="hd-metric-value">
                  {dashboardSnapshot.completedCount}
                </strong>
                <span className="hd-metric-note">
                  {dashboardSnapshot.gameStats.totalXp > 0
                    ? `${dashboardSnapshot.gameStats.totalXp} XP earned`
                    : '0 XP earned yet'}
                </span>
              </div>
              <div className="hd-metric-box">
                <span className="hd-metric-label">Study Time</span>
                <strong className="hd-metric-value">
                  {dashboardSnapshot.studyHoursLabel}
                </strong>
                <span className="hd-metric-note">
                  {dashboardSnapshot.streakDays > 0
                    ? `${dashboardSnapshot.streakDays}-day active streak`
                    : 'No active streak yet'}
                </span>
              </div>
            </div>

            {dashboardSnapshot.subjectBars.length === 0 ? (
              <div className="hd-empty-panel">
                <p className="hd-empty-title">
                  You haven&apos;t recorded any study progress yet
                </p>
                <p className="hd-empty-copy">
                  Ask Sage a study question, complete your first practice quiz, or explore a learning path to see real subject metrics here.
                </p>
                <div className="hd-empty-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onNavigate('ai-teacher')}
                  >
                    <Bot size={16} />
                    <span>Start Learning</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary-outline"
                    onClick={() => onNavigate('learn')}
                  >
                    <Compass size={16} />
                    <span>Explore Subjects</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="hd-subject-bars">
                {dashboardSnapshot.subjectBars.map((subject) => (
                  <div key={subject.name} className="hd-subject-row">
                    <div className="hd-subject-meta">
                      <span className="hd-subject-name">{subject.name}</span>
                      <span className="hd-subject-stat">
                        {subject.count}{' '}
                        {subject.count === 1 ? 'activity' : 'activities'}
                      </span>
                    </div>
                    <div
                      className="hd-progress-track"
                      role="progressbar"
                      aria-valuenow={subject.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={subject.name}
                    >
                      <div
                        className={`hd-progress-fill ${subject.accent}`}
                        style={{ width: `${subject.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Desktop Right Column (4 cols) */}
        <div className="hd-right-col">
          {/* AI Teacher Mentor Card */}
          <section aria-labelledby="ai-teacher-heading" className="hd-mentor-card hd-mentor">
            <header className="hd-mentor-header">
              <div className="hd-mentor-avatar" aria-hidden="true">
                <Sparkles size={22} />
              </div>
              <div className="hd-mentor-identity">
                <div className="hd-mentor-title-row">
                  <h2 id="ai-teacher-heading" className="hd-card-title">
                    Sage · AI Teacher
                  </h2>
                  <span className="nav-dot" aria-hidden="true" />
                </div>
                <span className="hd-muted-sm">Patient · Respectful mentor</span>
                <span className="hd-mentor-langs">
                  {profile.languagesLabel} · Default: {profile.preferredLanguage ?? 'English'}
                </span>
              </div>
            </header>

            <div className="hd-mentor-body">
              <div className="hd-mentor-quote">
                <p>
                  &ldquo;Ask anything without hesitation—every question helps build clear understanding step by step.&rdquo;
                </p>
              </div>

              <div className="hd-mentor-actions">
                <button
                  type="button"
                  className="btn btn-primary hd-full-btn"
                  onClick={() => onNavigate('ai-teacher')}
                >
                  <Bot size={18} />
                  <span>Open AI Classroom</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary-outline hd-full-btn"
                  disabled
                  title="Voice interaction is planned for a future update"
                >
                  <Mic size={16} />
                  <span>Voice Check-In (Coming Soon)</span>
                </button>
              </div>
            </div>
          </section>

          {/* Quick Actions */}
          <section aria-labelledby="quick-actions-heading" className="hd-section hd-quick-actions">
            <h2 id="quick-actions-heading" className="hd-section-title">
              Quick actions
            </h2>
            <div className="hd-quick-actions-list">
              <QuickActionItem
                title="Upload Notes"
                subtitle="Private PDFs, code & study notes"
                icon={<FileUp size={18} />}
                accent="primary"
                onClick={() => onNavigate('study-locker')}
              />
              <QuickActionItem
                title="Explore Subjects"
                subtitle="Programming, math & CS roadmaps"
                icon={<BookOpen size={18} />}
                accent="secondary"
                onClick={() => onNavigate('learn')}
              />
              <QuickActionItem
                title="Practice Quizzes"
                subtitle="Earn XP & test understanding"
                icon={<Gamepad2 size={18} />}
                accent="tertiary"
                onClick={() => onNavigate('game-learning')}
              />
              <QuickActionItem
                title="View Progress"
                subtitle="Review your real quiz accuracy"
                icon={<ClipboardCheck size={18} />}
                accent="neutral"
                onClick={() => onNavigate('progress')}
              />
            </div>
          </section>
        </div>
      </div>

      <RelatedSubjectsSection
        profile={profile}
        onStartSubject={onActivateSubject}
      />

      {/* 3. Recent Study Locker Files (Strictly real user files only) */}
      <section aria-labelledby="recent-resources-heading" className="hd-section hd-recent">
        <div className="hd-section-head">
          <div>
            <div className="hd-title-with-badge">
              <h2 id="recent-resources-heading" className="hd-section-title">
                Your Study Locker files
              </h2>
              <StatusBadge
                status={dashboardSnapshot.lockerResources.length > 0 ? 'interactive' : 'demo'}
                label={`${dashboardSnapshot.lockerResources.length} Uploaded`}
              />
            </div>
            <p className="hd-muted-md">
              Only your account&apos;s private uploads and saved study notes appear here.
            </p>
          </div>
          <button
            type="button"
            className="hd-text-link"
            onClick={() => onNavigate('study-locker')}
          >
            <span>My Study Locker</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>

        {dashboardSnapshot.lockerResources.length === 0 ? (
          <div className="hd-empty-panel hd-empty-wide">
            <div className="hd-empty-wide-copy">
              <FolderOpen size={24} className="ait-primary-icon" aria-hidden="true" />
              <div>
                <p className="hd-empty-title">No study files uploaded yet</p>
                <p className="hd-empty-copy">
                  Upload PDF notes or create private study notes in your Study Locker to access them quickly here and ground Sage AI Teacher answers.
                </p>
              </div>
            </div>
            <div className="hd-empty-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('study-locker')}
              >
                <Upload size={16} />
                <span>Upload Notes</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary-outline"
                onClick={() => onNavigate('learn')}
              >
                <Compass size={16} />
                <span>Explore Subjects</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="hd-recent-grid">
            {dashboardSnapshot.lockerResources.slice(0, 3).map((resource) => (
              <RecentResourceCard
                key={resource.id}
                resource={{
                  id: resource.id,
                  title: resource.title,
                  subjectAndKind: `${resource.fileType} · ${resource.sizeLabel}`,
                  openedAt: resource.updatedAt,
                  space: resource.space,
                  iconKey:
                    resource.kind === 'pdf'
                      ? 'pdf'
                      : resource.kind === 'ppt'
                        ? 'ppt'
                        : 'terminal',
                  targetSection: 'study-locker',
                }}
                onOpen={onNavigate}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
