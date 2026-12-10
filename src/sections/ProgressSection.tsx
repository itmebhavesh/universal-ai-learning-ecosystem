import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Flame,
  FolderOpen,
  Gamepad2,
  Lightbulb,
  Minus,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ChooseMainSubjectCard,
  RelatedSubjectsSection,
} from '../components/dashboard/SubjectPersonalization';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  GAME_CHALLENGES,
  LEARN_DISCOVERY_RESOURCES,
  STUDY_LOCKER_SUBJECTS,
} from '../data/mockData';
import type {
  LearningActivityEvent,
  NavSectionId,
  ProgressPeriod,
  ProgressSubjectName,
  StudentProfile,
} from '../types/learning';
import {
  clearLearningActivity,
  loadLearningActivity,
  mapChallengeToProgressSubject,
} from '../utils/learningActivity';
import { formatAcademicSummary } from '../utils/studentProfileStore';
import {
  getProfileActiveSubjects,
  mapSubjectToLearnCategory,
  normalizeSubjectKey,
  subjectsMatch,
} from '../utils/subjectCatalog';
import { scopedGetItem } from '../utils/userStorage';

const WEEK_DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

interface GameSnapshot {
  totalXp: number;
  weeklyXpEarned: number;
  completedChallengeIds: string[];
  totalSubmitted: number;
  totalCorrect: number;
  streakDays: number;
}

interface LockerSnapshot {
  resourceCount: number;
  subjectCounts: Record<string, number>;
}

interface LearnSnapshot {
  customPathCount: number;
}

function readGameSnapshot(): GameSnapshot {
  try {
    const raw = scopedGetItem('uale_game_learning_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSnapshot>;
      return {
        totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : 0,
        weeklyXpEarned:
          typeof parsed.weeklyXpEarned === 'number' ? parsed.weeklyXpEarned : 0,
        completedChallengeIds: Array.isArray(parsed.completedChallengeIds)
          ? parsed.completedChallengeIds.filter((x): x is string => typeof x === 'string')
          : [],
        totalSubmitted:
          typeof parsed.totalSubmitted === 'number' ? parsed.totalSubmitted : 0,
        totalCorrect:
          typeof parsed.totalCorrect === 'number' ? parsed.totalCorrect : 0,
        streakDays:
          typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      };
    }
  } catch {
    // Fallback safely
  }
  return {
    totalXp: 0,
    weeklyXpEarned: 0,
    completedChallengeIds: [],
    totalSubmitted: 0,
    totalCorrect: 0,
    streakDays: 0,
  };
}

function readLockerSnapshot(): LockerSnapshot {
  try {
    const raw = scopedGetItem('uale_study_locker_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as {
        resources?: Array<{ subjectId?: string }>;
      };
      if (Array.isArray(parsed.resources)) {
        const counts: Record<string, number> = {};
        for (const res of parsed.resources) {
          if (typeof res.subjectId === 'string') {
            counts[res.subjectId] = (counts[res.subjectId] ?? 0) + 1;
          }
        }
        return {
          resourceCount: parsed.resources.length,
          subjectCounts: counts,
        };
      }
    }
  } catch {
    // Fallback safely
  }
  return {
    resourceCount: 0,
    subjectCounts: {},
  };
}

function readLearnSnapshot(): LearnSnapshot {
  try {
    const raw = scopedGetItem('uale_learn_explorer_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { customPaths?: unknown[] };
      if (Array.isArray(parsed.customPaths)) {
        return { customPathCount: parsed.customPaths.length };
      }
    }
  } catch {
    // Fallback safely
  }
  return { customPathCount: 0 };
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMondayIndex(date: Date): number {
  // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat -> convert to 0 = Mon ... 6 = Sun
  return (date.getDay() + 6) % 7;
}

function computeStreaksFromEvents(events: LearningActivityEvent[]): {
  currentStreak: number;
  bestStreak: number;
  activeWeekDays: boolean[];
} {
  const uniqueDates = new Set<string>();
  for (const event of events) {
    const parsed = new Date(event.timestamp);
    if (!Number.isNaN(parsed.getTime())) {
      uniqueDates.add(toLocalDateKey(parsed));
    }
  }

  // Active days for current Mon-Sun week
  const now = new Date();
  const todayMonIdx = getMondayIndex(now);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayMonIdx);
  const activeWeekDays = WEEK_DAY_LABELS.map((_, idx) => {
    const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return uniqueDates.has(toLocalDateKey(day));
  });

  if (uniqueDates.size === 0) {
    return { currentStreak: 0, bestStreak: 0, activeWeekDays };
  }

  // Current streak: count backwards from today (or yesterday if not yet active today)
  let currentStreak = 0;
  const todayKey = toLocalDateKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  let cursor: Date | null = null;
  if (uniqueDates.has(todayKey)) {
    cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (uniqueDates.has(yesterdayKey)) {
    cursor = yesterday;
  }

  while (cursor && uniqueDates.has(toLocalDateKey(cursor))) {
    currentStreak += 1;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }

  // Best streak across all sorted unique dates
  const sortedDates = Array.from(uniqueDates).sort();
  let bestStreak = 1;
  let run = 1;
  for (let i = 1; i < sortedDates.length; i += 1) {
    const prev = new Date(`${sortedDates[i - 1]}T00:00:00`);
    const curr = new Date(`${sortedDates[i]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86_400_000);
    if (diffDays === 1) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  return { currentStreak, bestStreak, activeWeekDays };
}

function formatRelativeTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const targetKey = toLocalDateKey(date);

  if (targetKey === todayKey) {
    return `Today, ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (targetKey === toLocalDateKey(yesterday)) {
    return 'Yesterday';
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

interface ProgressSectionProps {
  onNavigate?: (section: NavSectionId) => void;
  profile: StudentProfile;
  onSelectMainSubject: (subjectName: string) => void;
  onActivateSubject: (subjectName: string) => void;
  onEditProfile?: () => void;
}

export function ProgressSection({
  onNavigate,
  profile,
  onSelectMainSubject,
  onActivateSubject,
  onEditProfile,
}: ProgressSectionProps) {
  const [period, setPeriod] = useState<ProgressPeriod>('week');
  const [activityEvents, setActivityEvents] = useState<LearningActivityEvent[]>(
    () => loadLearningActivity()
  );

  const gameSnapshot = useMemo(() => readGameSnapshot(), [activityEvents]);
  const lockerSnapshot = useMemo(() => readLockerSnapshot(), []);
  const learnSnapshot = useMemo(() => readLearnSnapshot(), []);

  const periodEvents = useMemo(() => {
    if (period === 'all') return activityEvents;
    const now = Date.now();
    const cutoffMs =
      period === 'week'
        ? now - 7 * 24 * 60 * 60 * 1000
        : now - 30 * 24 * 60 * 60 * 1000;
    return activityEvents.filter((event) => Date.parse(event.timestamp) >= cutoffMs);
  }, [activityEvents, period]);

  const completedChallengeEvents = useMemo(
    () => periodEvents.filter((e) => e.type === 'challenge_completed'),
    [periodEvents]
  );

  const quizEvents = useMemo(
    () => periodEvents.filter((e) => e.type === 'quiz_submitted'),
    [periodEvents]
  );

  const periodCorrectCount = useMemo(
    () => quizEvents.filter((e) => e.isCorrect === true).length,
    [quizEvents]
  );

  const periodXpEarned = useMemo(
    () =>
      completedChallengeEvents.reduce((sum, e) => sum + (e.xpEarned ?? 0), 0),
    [completedChallengeEvents]
  );

  // Use period events primarily; if period is 'all' and activity log is empty while GameLearning has persisted counts, still stay accurate
  const displayedChallengesCount =
    period === 'all' &&
    completedChallengeEvents.length === 0 &&
    gameSnapshot.completedChallengeIds.length > 0
      ? gameSnapshot.completedChallengeIds.length
      : completedChallengeEvents.length;

  const displayedSubmitted =
    period === 'all' &&
    quizEvents.length === 0 &&
    gameSnapshot.totalSubmitted > 0
      ? gameSnapshot.totalSubmitted
      : quizEvents.length;

  const displayedCorrect =
    period === 'all' &&
    quizEvents.length === 0 &&
    gameSnapshot.totalCorrect > 0
      ? gameSnapshot.totalCorrect
      : periodCorrectCount;

  const accuracyPercent =
    displayedSubmitted > 0
      ? Math.round((displayedCorrect / displayedSubmitted) * 100)
      : null;

  // Mon-Sun activity counts from real timestamps
  const dailyBarCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const event of periodEvents) {
      const d = new Date(event.timestamp);
      if (!Number.isNaN(d.getTime())) {
        counts[getMondayIndex(d)] += 1;
      }
    }
    return counts;
  }, [periodEvents]);

  const maxDailyBarCount = Math.max(1, ...dailyBarCounts);
  const totalChartEvents = dailyBarCounts.reduce((a, b) => a + b, 0);
  const activeDaysCount = dailyBarCounts.filter((c) => c > 0).length;

  const streakStats = useMemo(
    () => computeStreaksFromEvents(activityEvents),
    [activityEvents]
  );

  // Subject-wise calculations strictly from student's Main Subject, explicitly selected subjects, or genuinely started activity
  const subjectStats = useMemo(() => {
    const startedSubjectNames = Array.from(
      new Set(activityEvents.map((e) => e.subject).filter(Boolean))
    );
    const activeSubjects = getProfileActiveSubjects(profile, startedSubjectNames);

    const tones: Array<'primary' | 'secondary' | 'tertiary'> = [
      'primary',
      'secondary',
      'tertiary',
    ];

    return activeSubjects.map((entry, idx) => {
      const subjName = entry.name;
      const events = periodEvents.filter((e) =>
        subjectsMatch(subjName, e.subject)
      );
      const completions = events.filter((e) => e.type === 'challenge_completed');
      const quizzes = events.filter((e) => e.type === 'quiz_submitted');
      const correctQuizzes = quizzes.filter((e) => e.isCorrect === true).length;

      const availableChallenges = GAME_CHALLENGES.filter((c) =>
        subjectsMatch(subjName, mapChallengeToProgressSubject(c.id))
      ).length;

      const lockerCount = Object.entries(lockerSnapshot.subjectCounts).reduce(
        (sum, [subjId, count]) => {
          const matchedSubj = STUDY_LOCKER_SUBJECTS.find((s) => s.id === subjId);
          const candidateLabel = matchedSubj?.name ?? subjId;
          return subjectsMatch(subjName, candidateLabel) ? sum + count : sum;
        },
        0
      );

      const learnCatId = mapSubjectToLearnCategory(subjName);
      const learnCount = LEARN_DISCOVERY_RESOURCES.filter(
        (r) =>
          r.categoryId === learnCatId &&
          (subjName.toLowerCase().includes('c') ||
            r.title.toLowerCase().includes(subjName.toLowerCase()) ||
            r.description.toLowerCase().includes(subjName.toLowerCase()))
      ).length;
      const availableResources = lockerCount + learnCount;

      const hasMeaningfulCompletion =
        completions.length >= 1 || quizzes.length >= 3;

      let progressPercent: number | null = null;
      if (hasMeaningfulCompletion) {
        if (availableChallenges > 0 && completions.length > 0) {
          progressPercent = Math.min(
            100,
            Math.round((completions.length / availableChallenges) * 100)
          );
        } else if (quizzes.length >= 3) {
          progressPercent = Math.round((correctQuizzes / quizzes.length) * 100);
        }
      }

      const lastActivity = events[0]
        ? formatRelativeTime(events[0].timestamp)
        : 'None yet';

      return {
        name: subjName,
        role: entry.role,
        tone: tones[idx % tones.length],
        activityCount: events.length,
        quizCount: quizzes.length,
        correctCount: correctQuizzes,
        availableResources,
        hasMeaningfulCompletion,
        progressPercent,
        lastActivity,
      };
    });
  }, [periodEvents, lockerSnapshot, activityEvents, profile]);

  // Strengths & Improvement Areas (require >= 3 submitted answers in a subject)
  const { strengths, improvements } = useMemo(() => {
    const strong: Array<{ subject: ProgressSubjectName; accuracy: number; detail: string }> =
      [];
    const improve: Array<{ subject: ProgressSubjectName; accuracy: number; detail: string }> =
      [];

    for (const s of subjectStats) {
      if (s.quizCount < 3) continue;
      const acc = Math.round((s.correctCount / s.quizCount) * 100);
      if (acc >= 75) {
        strong.push({
          subject: s.name,
          accuracy: acc,
          detail: `${s.correctCount} of ${s.quizCount} submitted answers correct in this period.`,
        });
      } else {
        improve.push({
          subject: s.name,
          accuracy: acc,
          detail: `${s.correctCount} of ${s.quizCount} correct — try a calm review with Sage or another practice round.`,
        });
      }
    }
    return { strengths: strong, improvements: improve };
  }, [subjectStats]);

  // Recent 5 quiz submissions for Accuracy Trend mini bars (only if >= 2 submissions)
  const recentQuizSample = useMemo(() => {
    return quizEvents.slice(0, 5).reverse();
  }, [quizEvents]);

  const handleClearHistory = () => {
    clearLearningActivity();
    setActivityEvents([]);
  };

  const renderSubjectIcon = (name: ProgressSubjectName) => {
    const key = normalizeSubjectKey(name);
    switch (key) {
      case 'python':
      case 'c-programming':
      case 'java':
      case 'web-development':
        return <Code2 size={19} />;
      case 'mathematics':
        return <Calculator size={19} />;
      case 'computer-fundamentals':
      case 'data-structures':
        return <Cpu size={19} />;
      default:
        return <BookOpen size={19} />;
    }
  };

  return (
    <div className="pd-root">
      {/* 1. Header & Time-Period Selector */}
      <header className="pd-header">
        <div className="pd-header-copy">
          <span className="pd-eyebrow">
            {formatAcademicSummary(profile)}
            {profile.mainSubject?.trim()
              ? ` · Main Subject: ${profile.mainSubject}`
              : ''}
          </span>
          <h1 className="pd-title">Your Learning Progress</h1>
          <p className="pd-subtitle">
            Measured strictly from your profile subjects and recorded learning activity.
          </p>
        </div>

        <div className="pd-header-controls">
          <div
            className="pd-period-group"
            role="group"
            aria-label="Select time period"
          >
            {(
              [
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'all', label: 'All Time' },
              ] as Array<{ id: ProgressPeriod; label: string }>
            ).map((opt) => {
              const isSelected = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`pd-period-btn ${isSelected ? 'active' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => setPeriod(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {activityEvents.length > 0 && (
            <button
              type="button"
              className="gl-reset-btn"
              onClick={handleClearHistory}
              title="Clear recorded activity log"
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Clear Activity</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. Overview Statistics (4 Summary Cards) */}
      <section aria-label="Overview Statistics" className="pd-stats-grid">
        <article className="pd-stat-card">
          <div className="pd-stat-top">
            <span className="pd-stat-label">Challenges Completed</span>
            <span className="hd-icon-box tone-tertiary" aria-hidden="true">
              <Gamepad2 size={18} />
            </span>
          </div>
          <p className="pd-stat-value">{displayedChallengesCount}</p>
          <p className="pd-stat-note">
            {periodXpEarned > 0
              ? `+${periodXpEarned} XP earned in period`
              : `${gameSnapshot.totalXp.toLocaleString()} XP total (Game Learning)`}
          </p>
        </article>

        <article className="pd-stat-card">
          <div className="pd-stat-top">
            <span className="pd-stat-label">Quiz Accuracy</span>
            <span className="hd-icon-box tone-secondary" aria-hidden="true">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <p className="pd-stat-value secondary">
            {accuracyPercent !== null ? `${accuracyPercent}%` : 'No data'}
          </p>
          <p className="pd-stat-note">
            {displayedSubmitted > 0
              ? `${displayedCorrect} / ${displayedSubmitted} submitted answers`
              : 'No quiz answers submitted yet'}
          </p>
        </article>

        <article className="pd-stat-card">
          <div className="pd-stat-top">
            <span className="pd-stat-label">Tracked Activities</span>
            <span className="hd-icon-box tone-primary" aria-hidden="true">
              <Clock size={18} />
            </span>
          </div>
          <p className="pd-stat-value">{periodEvents.length}</p>
          <p className="pd-stat-note">
            {periodEvents.length > 0
              ? 'Recorded quizzes & completed missions'
              : 'No recorded sessions in this period'}
          </p>
        </article>

        <article className="pd-stat-card">
          <div className="pd-stat-top">
            <span className="pd-stat-label">Saved Materials</span>
            <span className="hd-icon-box tone-secondary" aria-hidden="true">
              <FolderOpen size={18} />
            </span>
          </div>
          <p className="pd-stat-value">{lockerSnapshot.resourceCount}</p>
          <p className="pd-stat-note">
            Study Locker files · {learnSnapshot.customPathCount} custom topic
            {learnSnapshot.customPathCount === 1 ? '' : 's'}
          </p>
        </article>
      </section>

      {/* 3. Weekly Activity Chart + Learning Streak */}
      <section
        aria-label="Learning Activity and Streak"
        className="pd-chart-streak-grid"
      >
        {/* Activity Chart */}
        <div className="pd-chart-card">
          <div className="pd-chart-header">
            <div>
              <div className="hd-title-with-badge">
                <h2 className="hd-section-title">Learning Activity by Day</h2>
                <StatusBadge status="interactive" label="Real Timestamps" />
              </div>
              <p className="hd-muted-sm">
                Recorded quiz &amp; challenge actions grouped Monday through Sunday
              </p>
            </div>
            <div className="pd-chart-totals">
              <div>
                <span className="pd-chart-total-label">Total Actions</span>
                <strong className="pd-chart-total-val">{totalChartEvents}</strong>
              </div>
              <div className="pd-chart-divider" aria-hidden="true" />
              <div>
                <span className="pd-chart-total-label">Active Days</span>
                <strong className="pd-chart-total-val secondary">
                  {activeDaysCount} / 7
                </strong>
              </div>
            </div>
          </div>

          {totalChartEvents === 0 ? (
            <div className="pd-empty-chart">
              <p>Keep learning to build your progress history.</p>
              <span>
                Complete a challenge or submit quiz answers in Game Learning to see your real daily activity bars here.
              </span>
              {onNavigate && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onNavigate('game-learning')}
                >
                  <span>Go to Game Learning</span>
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          ) : (
            <>
              <div
                className="pd-bars-grid"
                role="img"
                aria-label={`Activity counts Monday to Sunday: ${WEEK_DAY_LABELS.map(
                  (d, i) => `${d} ${dailyBarCounts[i]}`
                ).join(', ')}`}
              >
                {dailyBarCounts.map((count, idx) => {
                  const pct =
                    count === 0
                      ? 4
                      : Math.max(18, Math.round((count / maxDailyBarCount) * 88));
                  const isHighest = count > 0 && count === maxDailyBarCount;
                  return (
                    <div key={WEEK_DAY_LABELS[idx]} className="pd-bar-col">
                      <span
                        className={`pd-bar-count ${isHighest ? 'peak' : ''}`}
                      >
                        {count}
                      </span>
                      <div
                        className={`pd-bar-fill ${
                          count === 0 ? 'empty' : isHighest ? 'peak' : 'active'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="pd-bars-labels">
                {WEEK_DAY_LABELS.map((day, idx) => {
                  const isHighest =
                    dailyBarCounts[idx] > 0 &&
                    dailyBarCounts[idx] === maxDailyBarCount;
                  return (
                    <span
                      key={day}
                      className={`pd-bar-day ${isHighest ? 'peak' : ''}`}
                    >
                      {day}
                    </span>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Learning Streak Card */}
        <div className="pd-streak-card">
          <div className="pd-streak-top">
            <div className="pd-streak-head">
              <h2 className="hd-section-title">Learning Streak</h2>
              <span className="pd-streak-fire" aria-hidden="true">
                <Flame size={19} />
              </span>
            </div>

            <div className="pd-streak-boxes">
              <div className="pd-streak-box">
                <span className="hd-muted-sm">Current Streak</span>
                <strong className="pd-streak-num primary">
                  {streakStats.currentStreak}{' '}
                  {streakStats.currentStreak === 1 ? 'day' : 'days'}
                </strong>
              </div>
              <div className="pd-streak-box">
                <span className="hd-muted-sm">Best Streak</span>
                <strong className="pd-streak-num">
                  {streakStats.bestStreak > 0
                    ? `${streakStats.bestStreak} ${streakStats.bestStreak === 1 ? 'day' : 'days'}`
                    : 'No record'}
                </strong>
              </div>
            </div>

            <div className="pd-rhythm-block">
              <span className="ait-field-label">This Week&apos;s Rhythm</span>
              <div className="pd-rhythm-grid">
                {WEEK_DAY_LABELS.map((day, idx) => {
                  const active = streakStats.activeWeekDays[idx];
                  return (
                    <div key={day} className="pd-rhythm-day">
                      <span
                        className={`pd-rhythm-circle ${active ? 'active' : ''}`}
                        aria-label={`${day}: ${active ? 'Active' : 'No activity'}`}
                      >
                        {active ? <Check size={14} /> : <Minus size={14} />}
                      </span>
                      <span className="pd-rhythm-letter">{day[0]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="pd-streak-note">
            Streak counts are computed strictly from real recorded activity dates. Steady, small sessions build lasting understanding.
          </p>
        </div>
      </section>

      {/* 4. Profile-Aware Subject Progress (Strictly Main Subject & Explicitly Started Subjects) */}
      <section aria-labelledby="subjects-heading" className="hd-section">
        <div className="hd-section-head">
          <div>
            <h2 id="subjects-heading" className="hd-section-title">
              Your Subject Progress
            </h2>
            <p className="hd-muted-md">
              Displays only your Main Subject, explicitly selected subjects, and subjects with real recorded activity. Recommended subjects stay separate until you start them.
            </p>
          </div>
          {onEditProfile && (
            <button
              type="button"
              className="hd-text-link"
              onClick={onEditProfile}
            >
              Manage Main Subject
            </button>
          )}
        </div>

        {subjectStats.length === 0 ? (
          <ChooseMainSubjectCard
            profile={profile}
            onSelectMainSubject={onSelectMainSubject}
            description="You have not chosen a main subject or completed any subject quizzes yet. Pick your main subject below to start tracking real progress."
          />
        ) : (
          <div className="pd-subjects-grid">
            {subjectStats.map((subj) => (
              <article key={subj.name} className="pd-subject-card">
                <div className="pd-subject-head">
                  <div className="pd-subject-left">
                    <span
                      className={`hd-icon-box tone-${subj.tone}`}
                      aria-hidden="true"
                    >
                      {renderSubjectIcon(subj.name)}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <h3 className="hd-card-title">{subj.name}</h3>
                      <span className="hd-muted-sm">
                        {subj.role === 'main'
                          ? 'Main Subject'
                          : subj.role === 'selected'
                            ? 'Selected Subject'
                            : 'Started Practice'}
                      </span>
                    </div>
                  </div>
                  <span className="pd-subject-pct">
                    {subj.progressPercent !== null
                      ? `${subj.progressPercent}%`
                      : '0%'}
                  </span>
                </div>

                {subj.progressPercent !== null ? (
                  <div
                    className="hd-progress-track"
                    role="progressbar"
                    aria-valuenow={subj.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${subj.name} progress`}
                  >
                    <div
                      className="hd-progress-fill secondary"
                      style={{ width: `${subj.progressPercent}%` }}
                    />
                  </div>
                ) : (
                  <div className="pd-not-enough-pill">
                    No activity recorded yet
                  </div>
                )}

                <div className="pd-subject-meta">
                  <span>
                    {subj.activityCount} activit
                    {subj.activityCount === 1 ? 'y' : 'ies'} · Last:{' '}
                    {subj.lastActivity}
                  </span>
                  <span>{subj.availableResources} resources</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <RelatedSubjectsSection
        profile={profile}
        onStartSubject={onActivateSubject}
      />

      {/* 5. Learning Performance + Strengths & Improvement Areas */}
      <section
        aria-label="Learning Performance and Insights"
        className="pd-insights-grid"
      >
        {/* Learning Performance */}
        <div className="pd-perf-card">
          <div>
            <h2 className="hd-section-title">Learning Performance</h2>
            <p className="hd-muted-sm">
              Calculated from submitted quiz &amp; challenge answers
            </p>
          </div>

          <div className="pd-perf-trend-box">
            <div className="pd-perf-trend-head">
              <span className="ait-field-value">Recent Submission Results</span>
              <span className="pd-mono-secondary">
                {quizEvents.length} submitted
              </span>
            </div>

            {recentQuizSample.length < 2 ? (
              <p className="hd-muted-sm" style={{ margin: 0 }}>
                Submit at least 2 quiz or challenge answers to view recent accuracy bars.
              </p>
            ) : (
              <div className="pd-mini-bars">
                {recentQuizSample.map((item, idx) => (
                  <div key={item.id} className="pd-mini-bar-col">
                    <div
                      className={`pd-mini-bar-fill ${
                        item.isCorrect ? 'correct' : 'incorrect'
                      }`}
                      style={{ height: item.isCorrect ? '100%' : '35%' }}
                      title={`${item.title}: ${item.isCorrect ? 'Correct' : 'Incorrect'}`}
                    />
                    <span className="pd-mini-bar-label">Q{idx + 1}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="gl-stats-grid">
            <div className="gl-stat-tile">
              <span className="hd-muted-sm">Challenges Done</span>
              <strong className="gl-stat-value">
                {displayedChallengesCount}
              </strong>
            </div>
            <div className="gl-stat-tile">
              <span className="hd-muted-sm">Correct / Submitted</span>
              <strong className="gl-stat-value">
                {displayedCorrect} / {displayedSubmitted}
              </strong>
            </div>
            <div className="gl-stat-tile">
              <span className="hd-muted-sm">Game XP (Total)</span>
              <strong className="gl-stat-value secondary">
                {gameSnapshot.totalXp.toLocaleString()}
              </strong>
            </div>
            <div className="gl-stat-tile">
              <span className="hd-muted-sm">AI Teacher Log</span>
              <strong className="gl-stat-value" style={{ fontSize: '0.88rem' }}>
                Not tracked yet
              </strong>
            </div>
          </div>
        </div>

        {/* Strengths & Improvement Areas */}
        <div className="pd-feedback-col">
          <div className="pd-strengths-card">
            <div className="pd-insight-head">
              <span className="hd-icon-box tone-secondary" aria-hidden="true">
                <ThumbsUp size={17} />
              </span>
              <h2 className="hd-section-title">Your Strengths</h2>
            </div>

            {strengths.length === 0 ? (
              <p className="hd-muted-sm" style={{ margin: 0 }}>
                Keep learning to build your progress history — answer at least 3 questions in a subject to identify strong topics reliably.
              </p>
            ) : (
              <div className="pd-strengths-list">
                {strengths.map((item) => (
                  <div key={item.subject} className="pd-insight-box">
                    <div className="pd-insight-box-head">
                      <strong>{item.subject}</strong>
                      <span className="pd-mono-secondary">{item.accuracy}%</span>
                    </div>
                    <p>{item.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pd-improve-card">
            <div className="pd-insight-head">
              <span className="hd-icon-box tone-primary" aria-hidden="true">
                <Lightbulb size={17} />
              </span>
              <h2 className="hd-section-title">Areas to Improve</h2>
            </div>

            {improvements.length === 0 ? (
              <p className="hd-muted-sm" style={{ margin: 0 }}>
                {displayedSubmitted < 3
                  ? 'No revision alerts yet. Once you submit 3 or more answers in a subject, topics needing extra practice will appear here.'
                  : 'Great work — none of your practiced subjects are below 75% in this period.'}
              </p>
            ) : (
              <div className="pd-improve-list">
                {improvements.map((item) => (
                  <div key={item.subject} className="pd-improve-row">
                    <div>
                      <strong>
                        {item.subject} · {item.accuracy}%
                      </strong>
                      <p>{item.detail}</p>
                    </div>
                    {onNavigate && (
                      <button
                        type="button"
                        className="btn btn-secondary-outline"
                        onClick={() => onNavigate('ai-teacher')}
                      >
                        Ask Sage
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. Recent Learning Activity Timeline */}
      <section aria-labelledby="timeline-heading" className="pd-timeline-card">
        <div className="pd-timeline-header">
          <div>
            <h2 id="timeline-heading" className="hd-section-title">
              Recent Learning Activity
            </h2>
            <p className="hd-muted-sm">
              Chronological log of recorded events in this time period
            </p>
          </div>
          <StatusBadge
            status={periodEvents.length > 0 ? 'interactive' : 'placeholder'}
            label={periodEvents.length > 0 ? `${periodEvents.length} Events` : 'Empty Log'}
          />
        </div>

        {periodEvents.length === 0 ? (
          <div className="le-empty-box">
            <p>Keep learning to build your progress history.</p>
            {onNavigate && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('game-learning')}
              >
                <span>Start a Challenge</span>
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        ) : (
          <ul className="pd-timeline-list">
            {periodEvents.slice(0, 12).map((event) => (
              <li key={event.id} className="pd-timeline-item">
                <div className="pd-timeline-left">
                  <span
                    className={`hd-icon-box ${
                      event.type === 'challenge_completed'
                        ? 'tone-primary'
                        : 'tone-secondary'
                    }`}
                    aria-hidden="true"
                  >
                    <Gamepad2 size={17} />
                  </span>
                  <div className="pd-timeline-text">
                    <p className="pd-timeline-title">{event.title}</p>
                    <p className="pd-timeline-sub">
                      {event.subject} · {event.sourceModule}
                      {event.xpEarned ? ` · +${event.xpEarned} XP` : ''}
                      {event.isCorrect !== undefined
                        ? event.isCorrect
                          ? ' · Correct'
                          : ' · Reviewed'
                        : ''}
                    </p>
                  </div>
                </div>
                <span className="pd-timeline-time">
                  {formatRelativeTime(event.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
