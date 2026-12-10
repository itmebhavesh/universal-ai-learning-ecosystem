import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  Gamepad2,
  Mic,
  Pencil,
  Search,
  Settings,
  Sparkles,
  Target,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ContinueLearningCard } from '../components/dashboard/ContinueLearningCard';
import { QuickActionItem } from '../components/dashboard/QuickActionItem';
import { RecentResourceCard } from '../components/dashboard/RecentResourceCard';
import { TopicChips } from '../components/dashboard/TopicChips';
import { StudentAvatar } from '../components/profile/StudentAvatar';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  GAME_MISSIONS,
  HOME_CONTINUE_CARDS,
  HOME_RECENT_RESOURCES,
  HOME_SUBJECT_PROGRESS,
  INITIAL_LEARN_RESOURCES,
  INITIAL_LOCKER_ITEMS,
  PUBLIC_LIBRARY_ITEMS,
  SUGGESTED_TOPICS,
  TOPIC_MASTERY,
} from '../data/mockData';
import type { NavSectionId, StudentProfile } from '../types/learning';
import { formatCourseBranch } from '../utils/studentProfileStore';

interface HomeDashboardProps {
  onNavigate: (section: NavSectionId) => void;
  profile: StudentProfile;
  onEditProfile: () => void;
  onOpenAccountSettings?: () => void;
}

export function HomeDashboard({
  onNavigate,
  profile,
  onEditProfile,
  onOpenAccountSettings,
}: HomeDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const lockerMatches = INITIAL_LOCKER_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q)
    ).map((item) => ({
      id: item.id,
      title: item.title,
      meta: `Study Locker • ${item.subject} (${item.type})`,
      target: 'study-locker' as NavSectionId,
    }));

    const learnMatches = INITIAL_LEARN_RESOURCES.filter(
      (res) =>
        res.title.toLowerCase().includes(q) ||
        res.category.toLowerCase().includes(q) ||
        res.description.toLowerCase().includes(q) ||
        res.tags.some((t) => t.toLowerCase().includes(q))
    ).map((res) => ({
      id: res.id,
      title: res.title,
      meta: `Learn Explorer • ${res.category} (${res.level})`,
      target: 'learn' as NavSectionId,
    }));

    const continueMatches = HOME_CONTINUE_CARDS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    ).map((item) => ({
      id: item.id,
      title: item.title,
      meta: `Continue Learning • ${item.code}`,
      target: item.targetSection,
    }));

    const recentMatches = HOME_RECENT_RESOURCES.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subjectAndKind.toLowerCase().includes(q)
    ).map((item) => ({
      id: item.id,
      title: item.title,
      meta: `Recent Resource • ${item.subjectAndKind} (${item.space})`,
      target: item.targetSection,
    }));

    const masteryMatches = TOPIC_MASTERY.filter(
      (item) =>
        item.topic.toLowerCase().includes(q) ||
        item.courseContext.toLowerCase().includes(q)
    ).map((item) => ({
      id: item.id,
      title: item.topic,
      meta: `Progress • ${item.courseContext} (${item.masteryPercent}% mastery)`,
      target: 'progress' as NavSectionId,
    }));

    const missionMatches = GAME_MISSIONS.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q)
    ).map((m) => ({
      id: m.id,
      title: m.title,
      meta: `Game Learning • ${m.subject} (+${m.xpReward} XP)`,
      target: 'game-learning' as NavSectionId,
    }));

    const communityMatches = PUBLIC_LIBRARY_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    ).map((item) => ({
      id: item.id,
      title: item.title,
      meta: `Community Library • ${item.category}`,
      target: 'community' as NavSectionId,
    }));

    return [
      ...continueMatches,
      ...recentMatches,
      ...lockerMatches,
      ...learnMatches,
      ...masteryMatches,
      ...missionMatches,
      ...communityMatches,
    ].slice(0, 6);
  }, [searchQuery]);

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

  return (
    <div className="hd-root">
      {/* 1. Welcome Header & Universal Search */}
      <section aria-labelledby="welcome-heading" className="hd-welcome">
        <div className="hd-welcome-header">
          <div className="hd-welcome-copy">
            <div className="hd-welcome-eyebrow-row">
              <span className="hd-eyebrow">
                {profile.college} · {formatCourseBranch(profile)} · {profile.semester} · Preferred: {profile.preferredLanguage ?? 'English'}
              </span>
              <span className="hd-mastery-pill hd-mastery-mobile">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>{profile.overallMasteryPercent}% Mastery</span>
              </span>
            </div>
            <h1 id="welcome-heading" className="hd-display-title">
              Good morning, {profile.name.split(' ')[0]}
            </h1>
            <p className="hd-welcome-subtitle">
              You have two foundational modules in progress today. Take your time—every concept builds step by step.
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
              <span>On Track · {profile.overallMasteryPercent}% Mastery</span>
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
              placeholder="What do you want to learn today? (e.g. C pointers, binary, PDF)"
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
                    ? `Showing ${searchResults.length} local match(es) for "${searchQuery.trim()}":`
                    : `No local sample items matched "${searchQuery.trim()}". Try "Pointers", "Binary", "Karnaugh", or "GitHub".`}
                </span>
                <StatusBadge status="interactive" label="Local Search" />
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

      {/* 2. Asymmetric Desktop Grid / Reordered Single-Column Mobile */}
      <div className="hd-main-grid">
        {/* Desktop Left Column (8 cols) -> uses display:contents on mobile for clean section ordering */}
        <div className="hd-left-col">
          {/* Continue Learning */}
          <section aria-labelledby="continue-heading" className="hd-section hd-continue">
            <div className="hd-section-head">
              <h2 id="continue-heading" className="hd-section-title">
                Continue learning
              </h2>
              <button
                type="button"
                className="hd-text-link"
                onClick={() => onNavigate('learn')}
              >
                <span>All subjects</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="hd-continue-grid">
              {HOME_CONTINUE_CARDS.map((card) => (
                <ContinueLearningCard
                  key={card.id}
                  item={card}
                  onOpen={onNavigate}
                />
              ))}
            </div>
          </section>

          {/* Learning Progress */}
          <section aria-labelledby="progress-heading" className="hd-panel hd-progress">
            <header className="hd-panel-header">
              <div>
                <div className="hd-title-with-badge">
                  <h2 id="progress-heading" className="hd-section-title">
                    Learning progress
                  </h2>
                  <StatusBadge status="demo" label="Demo Data" />
                </div>
                <p className="hd-muted-md">
                  {formatCourseBranch(profile)} · {profile.semester} · Core Curriculum Mastery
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
                <span className="hd-metric-label">Overall Mastery</span>
                <strong className="hd-metric-value">68%</strong>
                <span className="hd-metric-note positive">+6% from last week</span>
              </div>
              <div className="hd-metric-box">
                <span className="hd-metric-label">Topics Practiced</span>
                <strong className="hd-metric-value">14 / 22</strong>
                <span className="hd-metric-note">2 ready for review</span>
              </div>
              <div className="hd-metric-box">
                <span className="hd-metric-label">Focused Study</span>
                <strong className="hd-metric-value">6.5 hrs</strong>
                <span className="hd-metric-note">
                  This week · {profile.streakDays}-day streak
                </span>
              </div>
            </div>

            <div className="hd-subject-bars">
              {HOME_SUBJECT_PROGRESS.map((subject) => (
                <div key={subject.id} className="hd-subject-row">
                  <div className="hd-subject-meta">
                    <span className="hd-subject-name">{subject.label}</span>
                    <span className="hd-subject-stat">
                      {subject.percent}% · {subject.fractionLabel}
                    </span>
                  </div>
                  <div
                    className="hd-progress-track"
                    role="progressbar"
                    aria-valuenow={subject.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={subject.label}
                  >
                    <div
                      className={`hd-progress-fill ${subject.accent}`}
                      style={{ width: `${subject.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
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
                  &ldquo;Whenever you are ready, we can walk through pointer dereferencing together—no rush, and we can test each line as we go.&rdquo;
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
                  title="Voice interaction is a planned placeholder; AI API is not connected yet"
                >
                  <Mic size={16} />
                  <span>Voice Check-In (Placeholder)</span>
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
                title="Upload to Study Locker"
                subtitle="Private notes, PDF, or practicals"
                icon={<FileUp size={18} />}
                accent="primary"
                onClick={() => onNavigate('study-locker')}
              />
              <QuickActionItem
                title="Start 10-Min Practice"
                subtitle="C Pointers · Guided hints enabled"
                icon={<ClipboardCheck size={18} />}
                accent="secondary"
                onClick={() => onNavigate('learn')}
              />
              <QuickActionItem
                title="Continue Story Mission"
                subtitle="Mission 4: The Memory Vault"
                icon={<Gamepad2 size={18} />}
                accent="tertiary"
                onClick={() => onNavigate('game-learning')}
              />
              <QuickActionItem
                title="Browse Study Library"
                subtitle="18 verified notes & past papers"
                icon={<BookOpen size={18} />}
                accent="neutral"
                onClick={() => onNavigate('community')}
              />
            </div>
          </section>
        </div>
      </div>

      {/* 3. Recent Resources */}
      <section aria-labelledby="recent-resources-heading" className="hd-section hd-recent">
        <div className="hd-section-head">
          <div>
            <div className="hd-title-with-badge">
              <h2 id="recent-resources-heading" className="hd-section-title">
                Recent resources
              </h2>
              <StatusBadge status="demo" label="Mock Locker Files" />
            </div>
            <p className="hd-muted-md">
              Private files stay only in your Study Locker unless you choose to share them.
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

        <div className="hd-recent-grid">
          {HOME_RECENT_RESOURCES.map((resource) => (
            <RecentResourceCard
              key={resource.id}
              resource={resource}
              onOpen={onNavigate}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
