import {
  ArrowDown,
  ArrowRight,
  Award,
  Briefcase,
  Bug,
  Calculator,
  CalendarCheck,
  CheckCircle2,
  Code2,
  Cpu,
  Flame,
  FlaskConical,
  Gamepad2,
  HelpCircle,
  Lock,
  Puzzle,
  RotateCcw,
  Terminal,
  Trophy,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChooseMainSubjectCard } from '../components/dashboard/SubjectPersonalization';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  DAILY_BRAIN_BOOSTER,
  GAME_ACHIEVEMENT_DEFS,
  GAME_CHALLENGE_CATEGORIES,
  GAME_CHALLENGES,
  STUDY_CIRCLE_DEMO,
} from '../data/mockData';
import type {
  ChallengeDifficulty,
  GameCategoryId,
  GameChallenge,
  StudentProfile,
} from '../types/learning';
import {
  clearLearningActivity,
  mapChallengeToProgressSubject,
  recordLearningActivity,
} from '../utils/learningActivity';
import {
  mapSubjectToGameCategory,
  subjectsMatch,
} from '../utils/subjectCatalog';
import { scopedGetItem, scopedSetItem } from '../utils/userStorage';

const GAME_STORAGE_KEY = 'uale_game_learning_v1';

interface PersistedGameState {
  totalXp: number;
  weeklyXpEarned: number;
  completedChallengeIds: string[];
  unlockedAchievementIds: string[];
  dailyCompleted: boolean;
  totalSubmitted: number;
  totalCorrect: number;
  exploredCategoryIds: GameCategoryId[];
  streakDays: number;
  bestStreakDays: number;
  lastPracticeDate: string | null;
}

const DEFAULT_GAME_STATE: PersistedGameState = {
  totalXp: 0,
  weeklyXpEarned: 0,
  completedChallengeIds: [],
  unlockedAchievementIds: [],
  dailyCompleted: false,
  totalSubmitted: 0,
  totalCorrect: 0,
  exploredCategoryIds: [],
  streakDays: 0,
  bestStreakDays: 0,
  lastPracticeDate: null,
};

function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function advancePracticeStreak(prev: PersistedGameState): {
  streakDays: number;
  bestStreakDays: number;
  lastPracticeDate: string;
} {
  const today = getLocalDateKey();
  if (prev.lastPracticeDate === today) {
    const current = Math.max(1, prev.streakDays);
    return {
      streakDays: current,
      bestStreakDays: Math.max(prev.bestStreakDays, current),
      lastPracticeDate: today,
    };
  }

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateKey(yesterdayDate);

  const nextStreak = prev.lastPracticeDate === yesterday ? prev.streakDays + 1 : 1;
  return {
    streakDays: nextStreak,
    bestStreakDays: Math.max(prev.bestStreakDays, nextStreak),
    lastPracticeDate: today,
  };
}

function computeUnlockedAchievements(state: {
  completedChallengeIds: string[];
  dailyCompleted: boolean;
  streakDays: number;
  exploredCategoryIds: GameCategoryId[];
}): string[] {
  const unlocked: string[] = [];
  if (state.completedChallengeIds.length >= 1) unlocked.push('ach-first');
  if (state.dailyCompleted) unlocked.push('ach-daily');
  if (
    state.completedChallengeIds.includes('ch-debug') ||
    state.completedChallengeIds.includes('ch-pointers')
  ) {
    unlocked.push('ach-debug');
  }
  if (state.streakDays >= 5) unlocked.push('ach-streak');
  if (state.exploredCategoryIds.length >= GAME_CHALLENGE_CATEGORIES.length) {
    unlocked.push('ach-explorer');
  }
  return unlocked;
}

function loadGameState(): PersistedGameState {
  try {
    const raw = scopedGetItem(GAME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedGameState>;
      const completedChallengeIds = Array.isArray(parsed.completedChallengeIds)
        ? parsed.completedChallengeIds.filter((id): id is string => typeof id === 'string')
        : [];
      const exploredCategoryIds = Array.isArray(parsed.exploredCategoryIds)
        ? (parsed.exploredCategoryIds.filter((id): id is GameCategoryId =>
            typeof id === 'string'
          ) as GameCategoryId[])
        : [];
      const dailyCompleted = Boolean(parsed.dailyCompleted);
      const streakDays =
        typeof parsed.streakDays === 'number' && parsed.streakDays >= 0
          ? parsed.streakDays
          : 0;
      const bestStreakDays =
        typeof parsed.bestStreakDays === 'number' && parsed.bestStreakDays >= 0
          ? Math.max(parsed.bestStreakDays, streakDays)
          : streakDays;
      const lastPracticeDate =
        typeof parsed.lastPracticeDate === 'string'
          ? parsed.lastPracticeDate
          : null;

      const unlockedAchievementIds = computeUnlockedAchievements({
        completedChallengeIds,
        dailyCompleted,
        streakDays,
        exploredCategoryIds,
      });

      return {
        totalXp:
          typeof parsed.totalXp === 'number' && parsed.totalXp >= 0
            ? parsed.totalXp
            : DEFAULT_GAME_STATE.totalXp,
        weeklyXpEarned:
          typeof parsed.weeklyXpEarned === 'number' && parsed.weeklyXpEarned >= 0
            ? parsed.weeklyXpEarned
            : 0,
        completedChallengeIds,
        unlockedAchievementIds,
        dailyCompleted,
        totalSubmitted:
          typeof parsed.totalSubmitted === 'number' && parsed.totalSubmitted >= 0
            ? parsed.totalSubmitted
            : 0,
        totalCorrect:
          typeof parsed.totalCorrect === 'number' && parsed.totalCorrect >= 0
            ? parsed.totalCorrect
            : 0,
        exploredCategoryIds,
        streakDays,
        bestStreakDays,
        lastPracticeDate,
      };
    }
  } catch {
    // Fallback cleanly if localStorage is unavailable or corrupted
  }
  return DEFAULT_GAME_STATE;
}

function getLevelInfo(xp: number): {
  level: number;
  title: string;
  nextLevel: number;
  nextTitle: string;
  nextThreshold: number;
  percent: number;
} {
  const tiers = [
    { level: 1, title: 'Beginner', min: 0, nextThreshold: 300, nextTitle: 'Learner' },
    { level: 2, title: 'Learner', min: 300, nextThreshold: 600, nextTitle: 'Builder' },
    { level: 3, title: 'Builder', min: 600, nextThreshold: 1000, nextTitle: 'Explorer' },
    { level: 4, title: 'Explorer', min: 1000, nextThreshold: 1500, nextTitle: 'Scholar' },
    { level: 5, title: 'Scholar', min: 1500, nextThreshold: 2100, nextTitle: 'Mentor' },
    { level: 6, title: 'Mentor', min: 2100, nextThreshold: 2800, nextTitle: 'Master' },
  ];
  const current =
    tiers.find((t) => xp < t.nextThreshold) ?? tiers[tiers.length - 1];
  const percent = Math.min(100, Math.round((xp / current.nextThreshold) * 100));
  return {
    level: current.level,
    title: current.title,
    nextLevel: current.level + 1,
    nextTitle: current.nextTitle,
    nextThreshold: current.nextThreshold,
    percent,
  };
}

export function GameLearning({
  profile,
  onSelectMainSubject,
}: {
  profile: StudentProfile;
  onSelectMainSubject?: (subjectName: string) => void;
}) {
  const [gameState, setGameState] = useState<PersistedGameState>(() =>
    loadGameState()
  );

  const mainSubject = profile.mainSubject?.trim() || '';
  const mainSubjectGameCat = mainSubject
    ? mapSubjectToGameCategory(mainSubject)
    : null;

  // Category & Difficulty filters (default to 'all' or let user filter cleanly)
  const [selectedCategory, setSelectedCategory] = useState<'all' | GameCategoryId>(
    'all'
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    'all' | ChallengeDifficulty
  >('all');

  // Daily Brain Booster local UI state
  const [dailyChoice, setDailyChoice] = useState<string>(
    gameState.dailyCompleted ? DAILY_BRAIN_BOOSTER.correctOptionId : ''
  );
  const [showDailyHint, setShowDailyHint] = useState(false);
  const [dailyFeedback, setDailyFeedback] = useState<{
    kind: 'success' | 'info';
    text: string;
  } | null>(
    gameState.dailyCompleted
      ? {
          kind: 'success',
          text: `Completed (+${DAILY_BRAIN_BOOSTER.xpReward} XP earned)! ${DAILY_BRAIN_BOOSTER.explanation}`,
        }
      : null
  );

  // Interactive Challenge Runner state
  const [activeChallenge, setActiveChallenge] = useState<GameChallenge | null>(
    null
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [isQuestionSubmitted, setIsQuestionSubmitted] = useState(false);
  const [showQuestionHint, setShowQuestionHint] = useState(false);
  const [sessionCorrectCount, setSessionCorrectCount] = useState(0);
  const [isChallengeFinished, setIsChallengeFinished] = useState(false);
  const [completionAwardedXp, setCompletionAwardedXp] = useState(0);

  const featuredSectionRef = useRef<HTMLElement>(null);
  const runnerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      scopedSetItem(GAME_STORAGE_KEY, JSON.stringify(gameState));
    } catch {
      // Ignore storage write errors
    }
  }, [gameState]);

  const levelInfo = useMemo(
    () => getLevelInfo(gameState.totalXp),
    [gameState.totalXp]
  );

  const accuracyPercent =
    gameState.totalSubmitted > 0
      ? Math.round((gameState.totalCorrect / gameState.totalSubmitted) * 100)
      : 0;

  const filteredChallenges = useMemo(() => {
    return GAME_CHALLENGES.filter((ch) => {
      if (selectedCategory !== 'all' && selectedCategory !== 'daily') {
        if (ch.categoryId !== selectedCategory) return false;
      }
      if (selectedDifficulty !== 'all' && ch.difficulty !== selectedDifficulty) {
        return false;
      }
      return true;
    });
  }, [selectedCategory, selectedDifficulty]);

  const leaderboardEntries = useMemo(() => {
    const firstName = profile.name.trim().split(' ')[0] || 'Student';
    const combined = [
      ...STUDY_CIRCLE_DEMO.map((m) => ({ ...m, isYou: false })),
      {
        id: 'sc-you',
        name: `${firstName} (You)`,
        xp: gameState.totalXp,
        isYou: true,
      },
    ];
    return combined.sort((a, b) => b.xp - a.xp);
  }, [gameState.totalXp, profile.name]);

  const markCategoryExplored = (catId: GameCategoryId) => {
    setGameState((prev) => {
      if (prev.exploredCategoryIds.includes(catId)) return prev;
      const nextExplored = [...prev.exploredCategoryIds, catId];
      return {
        ...prev,
        exploredCategoryIds: nextExplored,
        unlockedAchievementIds: computeUnlockedAchievements({
          ...prev,
          exploredCategoryIds: nextExplored,
        }),
      };
    });
  };

  const handleSelectCategory = (catId: GameCategoryId) => {
    markCategoryExplored(catId);
    if (catId === 'daily') {
      setSelectedCategory('all');
      return;
    }
    setSelectedCategory((prev) => (prev === catId ? 'all' : catId));
  };

  const handleSubmitDaily = (e: React.FormEvent) => {
    e.preventDefault();
    if (gameState.dailyCompleted) return;

    if (!dailyChoice) {
      setDailyFeedback({
        kind: 'info',
        text: 'Select one option above, then click Submit Answer to check your reasoning.',
      });
      return;
    }

    const isCorrect = dailyChoice === DAILY_BRAIN_BOOSTER.correctOptionId;

    recordLearningActivity({
      type: 'quiz_submitted',
      title: "Daily Brain Booster · C Pointers",
      subject: mapChallengeToProgressSubject(DAILY_BRAIN_BOOSTER.id),
      sourceModule: 'Game Learning',
      isCorrect,
      completed: true,
    });

    if (isCorrect) {
      recordLearningActivity({
        dedupeKey: `daily-${DAILY_BRAIN_BOOSTER.id}`,
        type: 'challenge_completed',
        title: "Completed Today's Brain Booster",
        subject: mapChallengeToProgressSubject(DAILY_BRAIN_BOOSTER.id),
        sourceModule: 'Game Learning',
        xpEarned: DAILY_BRAIN_BOOSTER.xpReward,
        completed: true,
      });
      setGameState((prev) => {
        if (prev.dailyCompleted) return prev;
        const streakUpdate = advancePracticeStreak(prev);
        const nextDaily = true;
        const nextExplored = prev.exploredCategoryIds.includes('daily')
          ? prev.exploredCategoryIds
          : ([...prev.exploredCategoryIds, 'daily'] as GameCategoryId[]);
        const nextTotalXp = prev.totalXp + DAILY_BRAIN_BOOSTER.xpReward;
        const nextWeekly = prev.weeklyXpEarned + DAILY_BRAIN_BOOSTER.xpReward;
        return {
          ...prev,
          ...streakUpdate,
          totalXp: nextTotalXp,
          weeklyXpEarned: nextWeekly,
          dailyCompleted: nextDaily,
          totalSubmitted: prev.totalSubmitted + 1,
          totalCorrect: prev.totalCorrect + 1,
          exploredCategoryIds: nextExplored,
          unlockedAchievementIds: computeUnlockedAchievements({
            ...prev,
            ...streakUpdate,
            dailyCompleted: nextDaily,
            exploredCategoryIds: nextExplored,
          }),
        };
      });
      setDailyFeedback({
        kind: 'success',
        text: `Correct (+${DAILY_BRAIN_BOOSTER.xpReward} XP)! ${DAILY_BRAIN_BOOSTER.explanation}`,
      });
    } else {
      setGameState((prev) => {
        const streakUpdate = advancePracticeStreak(prev);
        return {
          ...prev,
          ...streakUpdate,
          totalSubmitted: prev.totalSubmitted + 1,
        };
      });
      setDailyFeedback({
        kind: 'info',
        text: 'Not quite — p holds the memory address of x (&x), so *p = 25 modifies the value stored at x. Take another look and try again!',
      });
    }
  };

  const handleStartChallenge = (challenge: GameChallenge) => {
    markCategoryExplored(challenge.categoryId);
    setActiveChallenge(challenge);
    setQuestionIndex(0);
    setSelectedOptionId('');
    setIsQuestionSubmitted(false);
    setShowQuestionHint(false);
    setSessionCorrectCount(0);
    setIsChallengeFinished(false);
    setCompletionAwardedXp(0);
    setTimeout(() => {
      runnerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 30);
  };

  const handleSubmitChallengeQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChallenge || !selectedOptionId || isQuestionSubmitted) return;

    const currentQ = activeChallenge.questions[questionIndex];
    const isCorrect = selectedOptionId === currentQ.correctOptionId;

    recordLearningActivity({
      type: 'quiz_submitted',
      title: `${activeChallenge.title} (Q${questionIndex + 1})`,
      subject: mapChallengeToProgressSubject(activeChallenge.id),
      sourceModule: 'Game Learning',
      isCorrect,
      completed: true,
    });

    setIsQuestionSubmitted(true);
    if (isCorrect) {
      setSessionCorrectCount((prev) => prev + 1);
    }

    setGameState((prev) => {
      const streakUpdate = advancePracticeStreak(prev);
      return {
        ...prev,
        ...streakUpdate,
        totalSubmitted: prev.totalSubmitted + 1,
        totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
        unlockedAchievementIds: computeUnlockedAchievements({
          ...prev,
          ...streakUpdate,
        }),
      };
    });
  };

  const handleNextChallengeStep = () => {
    if (!activeChallenge) return;

    const isLast = questionIndex >= activeChallenge.questions.length - 1;
    if (!isLast) {
      setQuestionIndex((prev) => prev + 1);
      setSelectedOptionId('');
      setIsQuestionSubmitted(false);
      setShowQuestionHint(false);
      return;
    }

    // Complete challenge and award XP only once per challenge ID
    const alreadyCompleted = gameState.completedChallengeIds.includes(
      activeChallenge.id
    );
    const awarded = alreadyCompleted ? 0 : activeChallenge.xpReward;

    if (!alreadyCompleted) {
      recordLearningActivity({
        dedupeKey: `challenge-${activeChallenge.id}`,
        type: 'challenge_completed',
        title: `Completed "${activeChallenge.title}"`,
        subject: mapChallengeToProgressSubject(activeChallenge.id),
        sourceModule: 'Game Learning',
        xpEarned: activeChallenge.xpReward,
        completed: true,
      });

      setGameState((prev) => {
        if (prev.completedChallengeIds.includes(activeChallenge.id)) return prev;
        const nextCompleted = [...prev.completedChallengeIds, activeChallenge.id];
        const nextExplored = prev.exploredCategoryIds.includes(
          activeChallenge.categoryId
        )
          ? prev.exploredCategoryIds
          : ([
              ...prev.exploredCategoryIds,
              activeChallenge.categoryId,
            ] as GameCategoryId[]);
        return {
          ...prev,
          totalXp: prev.totalXp + activeChallenge.xpReward,
          weeklyXpEarned: prev.weeklyXpEarned + activeChallenge.xpReward,
          completedChallengeIds: nextCompleted,
          exploredCategoryIds: nextExplored,
          unlockedAchievementIds: computeUnlockedAchievements({
            ...prev,
            completedChallengeIds: nextCompleted,
            exploredCategoryIds: nextExplored,
          }),
        };
      });
    }

    setCompletionAwardedXp(awarded);
    setIsChallengeFinished(true);
  };

  const handleResetDemoProgress = () => {
    clearLearningActivity();
    setGameState(DEFAULT_GAME_STATE);
    setDailyChoice('');
    setDailyFeedback(null);
    setShowDailyHint(false);
    setActiveChallenge(null);
    setSelectedCategory('all');
    setSelectedDifficulty('all');
  };

  const renderCategoryIcon = (id: GameCategoryId) => {
    switch (id) {
      case 'python':
        return <Terminal size={19} />;
      case 'programming':
        return <Code2 size={19} />;
      case 'mathematics':
        return <Calculator size={19} />;
      case 'computer-science':
        return <Cpu size={19} />;
      case 'science':
        return <FlaskConical size={19} />;
      case 'business':
        return <Briefcase size={19} />;
      case 'logic':
        return <Puzzle size={19} />;
      case 'daily':
        return <CalendarCheck size={19} />;
    }
  };

  const hasPythonGoal =
    subjectsMatch(mainSubject, 'Python') ||
    (profile.learningGoals ?? []).some((g) =>
      g.toLowerCase().includes('python')
    );

  const renderAchievementIcon = (id: string, earned: boolean) => {
    if (!earned) return <Lock size={17} />;
    switch (id) {
      case 'ach-first':
        return <Trophy size={17} />;
      case 'ach-daily':
        return <Zap size={17} />;
      case 'ach-debug':
        return <Bug size={17} />;
      case 'ach-streak':
        return <Flame size={17} />;
      default:
        return <Award size={17} />;
    }
  };

  const currentQuestion = activeChallenge
    ? activeChallenge.questions[questionIndex]
    : null;

  return (
    <div className="gl-root">
      {/* 1. Header & Level/XP Status Card */}
      <header className="gl-header">
        <div className="gl-header-copy">
          <span className="gl-eyebrow">
            Academic Practice Arena · {profile.name.split(' ')[0]}
          </span>
          <h1 className="gl-title">Game Learning</h1>
          <p className="gl-subtitle">
            Learn through challenges. Grow through play.
          </p>
        </div>

        <div className="gl-level-card">
          <div className="gl-level-top">
            <div className="gl-level-title-wrap">
              <span className="gl-level-icon" aria-hidden="true">
                <Award size={16} />
              </span>
              <span className="gl-level-name">
                Level {levelInfo.level} — {levelInfo.title}
              </span>
            </div>
            <div className="gl-level-badges">
              <span className="gl-streak-pill">
                <Flame size={14} aria-hidden="true" />
                <span>{gameState.streakDays} days</span>
              </span>
              <span className="gl-xp-pill">
                {gameState.totalXp.toLocaleString()} XP
              </span>
            </div>
          </div>

          <div className="gl-level-progress-wrap">
            <div className="gl-level-progress-meta">
              <span>
                Progress to Level {levelInfo.nextLevel} ({levelInfo.nextTitle})
              </span>
              <span className="gl-mono-stat">
                {gameState.totalXp.toLocaleString()} /{' '}
                {levelInfo.nextThreshold.toLocaleString()} XP
              </span>
            </div>
            <div
              className="hd-progress-track"
              role="progressbar"
              aria-valuenow={levelInfo.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Level ${levelInfo.level} progress toward Level ${levelInfo.nextLevel}`}
            >
              <div
                className="hd-progress-fill secondary"
                style={{ width: `${levelInfo.percent}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* 2. Learning Arena Hero */}
      <section aria-labelledby="arena-hero-heading" className="gl-hero">
        <div className="gl-hero-copy">
          <div className="gl-arena-pill">
            <Gamepad2 size={15} className="ait-primary-icon" aria-hidden="true" />
            <span>
              {mainSubject
                ? `Practice Arena · Main Subject: ${mainSubject}`
                : 'Learning Arena'}
            </span>
          </div>
          <h2 id="arena-hero-heading" className="gl-hero-title">
            {mainSubject
              ? `Build lasting mastery in ${mainSubject} through practice.`
              : 'Your next learning adventure starts here.'}
          </h2>
          <p className="gl-hero-desc">
            {mainSubject && mainSubjectGameCat
              ? `Challenges matching ${mainSubject} are ready below—earn XP strictly by completing real questions.`
              : 'Challenge yourself, earn XP by completing real practice questions, and turn difficult concepts into lasting understanding.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {mainSubject && mainSubjectGameCat && (
            <button
              type="button"
              className="btn btn-secondary-outline"
              onClick={() => {
                setSelectedCategory(mainSubjectGameCat);
                featuredSectionRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
              }}
            >
              <span>Filter: {mainSubject}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary gl-hero-cta"
            onClick={() =>
              featuredSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              })
            }
          >
            <span>Explore Challenges</span>
            <ArrowDown size={16} />
          </button>
        </div>
      </section>

      {!mainSubject && onSelectMainSubject && (
        <ChooseMainSubjectCard
          profile={profile}
          onSelectMainSubject={onSelectMainSubject}
          title="Choose Your Main Subject for Personalized Quests"
          description="Select your main subject to quickly highlight matching quizzes and track subject mastery accurately."
        />
      )}

      {/* 3. Daily Brain Booster + Personal Progress & Study Circle */}
      <div className="gl-daily-progress-grid">
        {/* Daily Brain Booster */}
        <section
          aria-labelledby="daily-booster-heading"
          className="gl-daily-card"
        >
          <div className="gl-daily-top">
            <div className="gl-daily-header">
              <div className="gl-daily-title-group">
                <span className="gl-level-icon" aria-hidden="true">
                  <Zap size={17} />
                </span>
                <div>
                  <span className="gl-daily-eyebrow">Daily Challenge</span>
                  <h2 id="daily-booster-heading" className="hd-section-title">
                    Today&apos;s Brain Booster
                  </h2>
                </div>
              </div>
              <div className="gl-daily-tags">
                <span className="pill">{DAILY_BRAIN_BOOSTER.subjectTag}</span>
                <span className="gl-xp-pill">
                  +{DAILY_BRAIN_BOOSTER.xpReward} XP
                </span>
              </div>
            </div>

            <div className="gl-question-box">
              <p className="gl-question-prompt">
                What is the value of{' '}
                <code className="ait-inline-code">x</code> after these statements run?
              </p>
              <pre className="ait-code-block">{DAILY_BRAIN_BOOSTER.codeSnippet}</pre>
            </div>

            <form onSubmit={handleSubmitDaily} className="gl-daily-form">
              <div className="gl-options-grid">
                {DAILY_BRAIN_BOOSTER.options.map((opt) => {
                  const isChecked = dailyChoice === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`gl-option-label ${isChecked ? 'selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="daily-brain-booster"
                        value={opt.id}
                        checked={isChecked}
                        disabled={gameState.dailyCompleted}
                        onChange={() => setDailyChoice(opt.id)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>

              {showDailyHint && (
                <div className="gl-hint-box">
                  <strong>Hint:</strong> {DAILY_BRAIN_BOOSTER.hint}
                </div>
              )}

              <div className="gl-daily-footer">
                <div className="gl-daily-actions-left">
                  <button
                    type="button"
                    className="gl-hint-toggle"
                    onClick={() => setShowDailyHint((prev) => !prev)}
                  >
                    <HelpCircle size={14} aria-hidden="true" />
                    <span>{showDailyHint ? 'Hide Hint' : 'Show Hint'}</span>
                  </button>
                  <span className="hd-muted-sm">
                    {gameState.dailyCompleted
                      ? 'Completed today · No duplicate XP'
                      : 'Gentle hints included'}
                  </span>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={gameState.dailyCompleted}
                >
                  <CheckCircle2 size={16} />
                  <span>
                    {gameState.dailyCompleted ? 'Completed (+50 XP)' : 'Submit Answer'}
                  </span>
                </button>
              </div>
            </form>

            {dailyFeedback && (
              <div
                className={`gl-feedback-box ${dailyFeedback.kind}`}
                role="status"
              >
                {dailyFeedback.text}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Personal Progress & Optional BCA Study Circle */}
        <div className="gl-side-col">
          <section
            aria-labelledby="personal-progress-heading"
            className="gl-progress-card"
          >
            <div className="gl-card-head">
              <div className="hd-title-with-badge">
                <h2 id="personal-progress-heading" className="hd-section-title">
                  Personal Progress
                </h2>
                <StatusBadge status="interactive" label="Saved Locally" />
              </div>
              <button
                type="button"
                className="gl-reset-btn"
                onClick={handleResetDemoProgress}
                title="Reset local game learning progress"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>

            <div className="gl-stats-grid">
              <div className="gl-stat-tile">
                <span className="hd-muted-sm">XP Earned</span>
                <strong className="gl-stat-value">
                  {gameState.weeklyXpEarned} XP
                </strong>
              </div>
              <div className="gl-stat-tile">
                <span className="hd-muted-sm">Completed</span>
                <strong className="gl-stat-value">
                  {gameState.completedChallengeIds.length}
                </strong>
              </div>
              <div className="gl-stat-tile">
                <span className="hd-muted-sm">Accuracy</span>
                <strong className="gl-stat-value secondary">
                  {gameState.totalSubmitted > 0 ? `${accuracyPercent}%` : 'No data'}
                </strong>
              </div>
              <div className="gl-stat-tile">
                <span className="hd-muted-sm">Personal Best</span>
                <strong className="gl-stat-value">
                  {gameState.bestStreakDays > 0
                    ? `${gameState.bestStreakDays}-day streak`
                    : 'No record'}
                </strong>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="study-circle-heading"
            className="gl-leaderboard-card"
          >
            <div className="gl-card-head">
              <h3 id="study-circle-heading" className="hd-card-title">
                Sample Leaderboard Preview (Optional)
              </h3>
              <StatusBadge
                status="demo"
                label="Sample Preview — Not Real Rankings"
              />
            </div>
            <ul className="gl-leaderboard-list">
              {leaderboardEntries.map((member, index) => (
                <li
                  key={member.id}
                  className={`gl-leaderboard-row ${member.isYou ? 'you' : ''}`}
                >
                  <span className="gl-leaderboard-left">
                    <span className="gl-rank-num">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="gl-member-name">{member.name}</span>
                  </span>
                  <span className="gl-mono-stat">
                    {member.xp.toLocaleString()} XP
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* 4. Challenge Categories (3-col Desktop / Horizontal Scroll Mobile) */}
      <section aria-labelledby="categories-heading" className="hd-section gl-categories">
        <div className="hd-section-head">
          <div>
            <h2 id="categories-heading" className="hd-section-title">
              Challenge Categories
            </h2>
            <p className="hd-muted-md">
              Pick a subject area to filter challenges and practice at your own pace.
            </p>
          </div>
          {selectedCategory !== 'all' && (
            <button
              type="button"
              className="hd-text-link"
              onClick={() => setSelectedCategory('all')}
            >
              Show all categories
            </button>
          )}
        </div>

        <div className="gl-categories-grid">
          {GAME_CHALLENGE_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const isExplored = gameState.exploredCategoryIds.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                className={`gl-category-card ${isSelected ? 'active' : ''}`}
                aria-pressed={isSelected}
                onClick={() => handleSelectCategory(cat.id)}
              >
                <div className="gl-category-top">
                  <span
                    className={`hd-icon-box tone-${cat.tone}`}
                    aria-hidden="true"
                  >
                    {renderCategoryIcon(cat.id)}
                  </span>
                  <div className="gl-category-copy">
                    <div className="gl-category-title-row">
                      <h3 className="hd-card-title">{cat.title}</h3>
                      {isExplored && (
                        <span className="gl-explored-dot" title="Explored" />
                      )}
                    </div>
                    <p className="gl-category-desc">{cat.description}</p>
                  </div>
                </div>
                <div className="gl-category-footer">
                  <span>{cat.difficultyRange}</span>
                  <span className="gl-mono-xp">{cat.xpRange}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Featured Challenges + Interactive Challenge Runner */}
      <section
        id="featured-challenges"
        ref={featuredSectionRef}
        aria-labelledby="featured-heading"
        className="hd-section gl-featured"
      >
        <div className="gl-featured-head">
          <div>
            <h2 id="featured-heading" className="hd-section-title">
              Featured Challenges
            </h2>
            <p className="hd-muted-md">
              {hasPythonGoal
                ? 'Guided multi-step quests — Python Challenges are highlighted based on your learning goal.'
                : 'Guided multi-step quests across Python, C programming, mathematics, computer science, science, and logic.'}
            </p>
          </div>

          <div
            className="gl-filter-pills"
            role="group"
            aria-label="Filter challenges by difficulty"
          >
            {(['all', 'Easy', 'Medium', 'Hard'] as const).map((diff) => {
              const isSelected = selectedDifficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  className={`gl-filter-btn ${isSelected ? 'active' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDifficulty(diff)}
                >
                  {diff === 'all' ? 'All' : diff}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Interactive Challenge Arena Runner */}
        {activeChallenge && (
          <div
            ref={runnerRef}
            className="gl-runner-card"
            role="region"
            aria-label={`Active challenge: ${activeChallenge.title}`}
          >
            <div className="gl-runner-header">
              <div>
                <div className="hd-title-with-badge">
                  <span
                    className={`gl-diff-pill ${activeChallenge.difficulty.toLowerCase()}`}
                  >
                    {activeChallenge.difficulty}
                  </span>
                  <span className="pill">{activeChallenge.subjectLabel}</span>
                  <span className="gl-xp-pill">
                    +{activeChallenge.xpReward} XP
                  </span>
                </div>
                <h3 className="gl-runner-title">{activeChallenge.title}</h3>
              </div>

              <button
                type="button"
                className="btn btn-secondary-outline"
                onClick={() => setActiveChallenge(null)}
              >
                Exit Challenge
              </button>
            </div>

            {isChallengeFinished ? (
              <div className="gl-completion-box">
                <div className="gl-completion-icon" aria-hidden="true">
                  <Trophy size={24} />
                </div>
                <h4 className="gl-completion-title">Challenge Complete!</h4>
                <p className="gl-completion-desc">
                  You answered{' '}
                  <strong>
                    {sessionCorrectCount} of {activeChallenge.questions.length}
                  </strong>{' '}
                  questions accurately.{' '}
                  {completionAwardedXp > 0
                    ? `Earned +${completionAwardedXp} XP toward your level!`
                    : `Review complete — you already received the +${activeChallenge.xpReward} XP reward earlier (no duplicate XP).`}
                </p>
                <div className="gl-completion-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setActiveChallenge(null)}
                  >
                    Back to Challenges
                  </button>
                </div>
              </div>
            ) : (
              currentQuestion && (
                <form
                  onSubmit={handleSubmitChallengeQuestion}
                  className="gl-runner-body"
                >
                  <div className="gl-runner-progress-row">
                    <span className="hd-muted-sm">
                      Question {questionIndex + 1} of{' '}
                      {activeChallenge.questions.length}
                    </span>
                    <button
                      type="button"
                      className="gl-hint-toggle"
                      onClick={() => setShowQuestionHint((prev) => !prev)}
                    >
                      <HelpCircle size={14} aria-hidden="true" />
                      <span>{showQuestionHint ? 'Hide Hint' : 'Show Hint'}</span>
                    </button>
                  </div>

                  <div className="gl-question-box">
                    <p className="gl-question-prompt">{currentQuestion.prompt}</p>
                    {currentQuestion.codeSnippet && (
                      <pre className="ait-code-block">
                        {currentQuestion.codeSnippet}
                      </pre>
                    )}
                  </div>

                  {showQuestionHint && (
                    <div className="gl-hint-box">
                      <strong>Hint:</strong> {currentQuestion.hint}
                    </div>
                  )}

                  <div className="gl-options-grid">
                    {currentQuestion.options.map((opt) => {
                      const isSelected = selectedOptionId === opt.id;
                      return (
                        <label
                          key={opt.id}
                          className={`gl-option-label ${isSelected ? 'selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name={`q-${currentQuestion.id}`}
                            value={opt.id}
                            checked={isSelected}
                            disabled={isQuestionSubmitted}
                            onChange={() => setSelectedOptionId(opt.id)}
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>

                  {isQuestionSubmitted && (
                    <div
                      className={`gl-feedback-box ${
                        selectedOptionId === currentQuestion.correctOptionId
                          ? 'success'
                          : 'info'
                      }`}
                      role="status"
                    >
                      <strong>
                        {selectedOptionId === currentQuestion.correctOptionId
                          ? 'Correct! '
                          : 'Good try — here is the idea: '}
                      </strong>
                      {currentQuestion.explanation}
                    </div>
                  )}

                  <div className="gl-runner-footer">
                    {!isQuestionSubmitted ? (
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={!selectedOptionId}
                      >
                        Submit Answer
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleNextChallengeStep}
                      >
                        <span>
                          {questionIndex >= activeChallenge.questions.length - 1
                            ? 'Complete Challenge'
                            : 'Next Question'}
                        </span>
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                </form>
              )
            )}
          </div>
        )}

        {filteredChallenges.length === 0 ? (
          <div className="le-empty-box">
            <p>No challenges match the selected category and difficulty filter.</p>
            <button
              type="button"
              className="btn btn-secondary-outline"
              onClick={() => {
                setSelectedCategory('all');
                setSelectedDifficulty('all');
              }}
            >
              Show All Challenges
            </button>
          </div>
        ) : (
          <div className="gl-featured-grid">
            {filteredChallenges.map((ch) => {
              const isCompleted = gameState.completedChallengeIds.includes(ch.id);
              const isRunning = activeChallenge?.id === ch.id;
              return (
                <article
                  key={ch.id}
                  className={`gl-challenge-card ${isCompleted ? 'completed' : ''}`}
                >
                  <div className="gl-challenge-top">
                    <div className="gl-challenge-badges">
                      <span
                        className={`gl-diff-pill ${ch.difficulty.toLowerCase()}`}
                      >
                        {ch.difficulty}
                      </span>
                      <div className="gl-challenge-right-badges">
                        {isCompleted && (
                          <span className="gl-completed-pill">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            <span>Completed</span>
                          </span>
                        )}
                        <span className="gl-mono-xp">+{ch.xpReward} XP</span>
                      </div>
                    </div>

                    <h3 className="hd-card-title">{ch.title}</h3>
                    <p className="gl-challenge-desc">{ch.description}</p>
                  </div>

                  <div className="gl-challenge-footer">
                    <span className="gl-challenge-meta">
                      {ch.subjectLabel} · {ch.duration}
                    </span>
                    <button
                      type="button"
                      className={`btn ${
                        isCompleted ? 'btn-secondary-outline' : 'btn-primary'
                      } gl-start-btn`}
                      onClick={() => handleStartChallenge(ch)}
                    >
                      {isRunning
                        ? 'In Progress'
                        : isCompleted
                          ? 'Review Again'
                          : 'Start Challenge'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 6. Achievements Section */}
      <section aria-labelledby="achievements-heading" className="hd-section gl-achievements">
        <div className="hd-section-head">
          <div>
            <h2 id="achievements-heading" className="hd-section-title">
              Achievements
            </h2>
            <p className="hd-muted-md">
              Milestones earned through steady practice and curiosity.
            </p>
          </div>
          <span className="gl-achievements-count">
            {gameState.unlockedAchievementIds.length} of{' '}
            {GAME_ACHIEVEMENT_DEFS.length} earned
          </span>
        </div>

        <div className="gl-achievements-grid">
          {GAME_ACHIEVEMENT_DEFS.map((ach) => {
            const isEarned = gameState.unlockedAchievementIds.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`gl-achievement-card ${isEarned ? 'earned' : 'locked'}`}
              >
                <div className="gl-achievement-top">
                  <span
                    className={`gl-achievement-icon ${
                      isEarned ? 'earned' : 'locked'
                    }`}
                    aria-hidden="true"
                  >
                    {renderAchievementIcon(ach.id, isEarned)}
                  </span>
                  <span
                    className={`gl-achievement-status ${
                      isEarned ? 'earned' : 'locked'
                    }`}
                  >
                    {isEarned ? 'Earned' : 'Locked'}
                  </span>
                </div>
                <h3 className="gl-achievement-title">{ach.title}</h3>
                <p className="gl-achievement-desc">{ach.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
