import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Calculator,
  Check,
  ClipboardList,
  Code2,
  Compass,
  Cpu,
  FileText,
  Flame,
  FlaskConical,
  GraduationCap,
  History,
  Languages,
  Lock,
  Palette,
  PlayCircle,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChooseMainSubjectCard,
  RelatedSubjectsSection,
} from '../components/dashboard/SubjectPersonalization';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  FEATURED_LEARNING_PATHS,
  LEARN_DISCOVERY_RESOURCES,
  LEARN_EXPLORER_CATEGORIES,
  SUGGESTED_NEXT_TOPICS,
} from '../data/mockData';
import type {
  DiscoveryResource,
  DiscoveryResourceType,
  FeaturedLearningPath,
  LearnExplorerCategoryId,
  LockerResourceKind,
  NavSectionId,
  StudentProfile,
  StudyLockerFolder,
  StudyLockerResource,
} from '../types/learning';
import {
  loadLearningActivity,
  recordLearningActivity,
} from '../utils/learningActivity';
import {
  getSubjectLearningPlan,
  subjectsMatch,
} from '../utils/subjectCatalog';
import { scopedGetItem, scopedSetItem } from '../utils/userStorage';

const LOCKER_STORAGE_KEY = 'uale_study_locker_v1';
const LEARN_STORAGE_KEY = 'uale_learn_explorer_v1';

const RESOURCE_FILTER_TABS: DiscoveryResourceType[] = [
  'All',
  'Courses',
  'Books & PDFs',
  'YouTube',
  'GitHub',
  'Articles',
];

interface PersistedLockerState {
  folders: StudyLockerFolder[];
  resources: StudyLockerResource[];
}

export type LearnPathProgressStatus = 'not_started' | 'in_progress' | 'completed';

interface PersistedLearnState {
  customPaths: FeaturedLearningPath[];
  recentTopics: string[];
  activePathId: string | null;
  pathStatuses: Record<string, LearnPathProgressStatus>;
  completedUnitIds: string[];
}

interface LearnSectionProps {
  onNavigate?: (section: NavSectionId) => void;
  profile: StudentProfile;
  onSelectMainSubject?: (subjectName: string) => void;
  onActivateSubject?: (subjectName: string) => void;
}

function readLockerState(): PersistedLockerState {
  try {
    const raw = scopedGetItem(LOCKER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedLockerState>;
      if (Array.isArray(parsed.folders) && Array.isArray(parsed.resources)) {
        return {
          folders: parsed.folders,
          resources: parsed.resources,
        };
      }
    }
  } catch {
    // Fallback safely to defaults
  }
  return {
    folders: [],
    resources: [],
  };
}

function writeLockerState(state: PersistedLockerState): void {
  try {
    scopedSetItem(LOCKER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors on restricted environments
  }
}

function readLearnState(): PersistedLearnState {
  try {
    const raw = scopedGetItem(LEARN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedLearnState>;
      const rawStatuses =
        parsed.pathStatuses && typeof parsed.pathStatuses === 'object'
          ? parsed.pathStatuses
          : {};
      const validStatuses: Record<string, LearnPathProgressStatus> = {};
      for (const [k, v] of Object.entries(rawStatuses)) {
        if (v === 'not_started' || v === 'in_progress' || v === 'completed') {
          validStatuses[k] = v;
        }
      }
      return {
        customPaths: Array.isArray(parsed.customPaths) ? parsed.customPaths : [],
        recentTopics: Array.isArray(parsed.recentTopics)
          ? parsed.recentTopics
          : [],
        activePathId:
          typeof parsed.activePathId === 'string' ? parsed.activePathId : null,
        pathStatuses: validStatuses,
        completedUnitIds: Array.isArray(parsed.completedUnitIds)
          ? parsed.completedUnitIds.filter((id): id is string => typeof id === 'string')
          : [],
      };
    }
  } catch {
    // Fallback safely
  }
  return {
    customPaths: [],
    recentTopics: [],
    activePathId: null,
    pathStatuses: {},
    completedUnitIds: [],
  };
}

function mapCategoryToLockerTarget(categoryId: LearnExplorerCategoryId): {
  subjectId: string;
  folderId: string;
} {
  switch (categoryId) {
    case 'mathematics':
      return { subjectId: 'subj-math', folderId: 'fld-m-notes' };
    case 'computer-science':
      return { subjectId: 'subj-cf', folderId: 'fld-cf-notes' };
    default:
      return { subjectId: 'subj-py', folderId: 'fld-py-notes' };
  }
}

function mapResourceTypeToKind(
  type: DiscoveryResource['resourceType']
): LockerResourceKind {
  if (type === 'Books & PDFs') return 'pdf';
  if (type === 'GitHub') return 'code';
  return 'txt';
}

export function LearnSection({
  onNavigate,
  profile,
  onSelectMainSubject,
  onActivateSubject,
}: LearnSectionProps) {
  const initialLearn = useMemo(() => readLearnState(), []);
  const initialLocker = useMemo(() => readLockerState(), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<
    LearnExplorerCategoryId | 'all'
  >('all');
  const [selectedResourceType, setSelectedResourceType] =
    useState<DiscoveryResourceType>('All');
  const [customPaths, setCustomPaths] = useState<FeaturedLearningPath[]>(
    initialLearn.customPaths
  );
  const [recentTopics, setRecentTopics] = useState<string[]>(
    initialLearn.recentTopics
  );
  const [activePathId, setActivePathId] = useState<string | null>(
    initialLearn.activePathId
  );
  const [pathStatuses, setPathStatuses] = useState<
    Record<string, LearnPathProgressStatus>
  >(initialLearn.pathStatuses);
  const [completedUnitIds, setCompletedUnitIds] = useState<string[]>(
    initialLearn.completedUnitIds
  );

  const mainSubject = profile.mainSubject?.trim() || '';
  const mainSubjectPlan = mainSubject ? getSubjectLearningPlan(mainSubject) : null;
  const hasPythonGoal =
    subjectsMatch(mainSubject, 'Python') ||
    (profile.learningGoals ?? []).some((goal) =>
      goal.toLowerCase().includes('python')
    );

  // Sync saved IDs with Study Locker localStorage
  const [savedIds, setSavedIds] = useState<string[]>(() =>
    initialLocker.resources
      .filter((r) => r.id.startsWith('learn-saved-'))
      .map((r) => r.id.replace('learn-saved-', ''))
  );

  const [customTopicTitle, setCustomTopicTitle] = useState('');
  const [customTopicCategoryId, setCustomTopicCategoryId] =
    useState<LearnExplorerCategoryId>('programming');

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const payload: PersistedLearnState = {
        customPaths,
        recentTopics,
        activePathId,
        pathStatuses,
        completedUnitIds,
      };
      scopedSetItem(LEARN_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [customPaths, recentTopics, activePathId, pathStatuses, completedUnitIds]);

  const handleToggleUnitComplete = (unitId: string, unitTitle: string) => {
    const already = completedUnitIds.includes(unitId);
    setCompletedUnitIds((prev) =>
      already ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
    if (!already && mainSubject) {
      recordLearningActivity({
        dedupeKey: `learn-unit-${unitId}`,
        type: 'study_session',
        title: `Completed topic: ${unitTitle}`,
        subject: mainSubject,
        sourceModule: 'Learn Explorer',
        completed: true,
      });
    }
  };

  const pushRecentTopic = (topic: string) => {
    const clean = topic.trim();
    if (!clean) return;
    setRecentTopics((prev) => [
      clean,
      ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, 5));
  };

  const allPaths = useMemo(
    () => [...customPaths, ...FEATURED_LEARNING_PATHS],
    [customPaths]
  );

  const visiblePaths = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPaths.filter((path) => {
      if (selectedCategoryId !== 'all' && path.categoryId !== selectedCategoryId)
        return false;
      if (!q) return true;
      return (
        path.title.toLowerCase().includes(q) ||
        path.categoryName.toLowerCase().includes(q) ||
        path.description.toLowerCase().includes(q) ||
        path.difficulty.toLowerCase().includes(q)
      );
    });
  }, [allPaths, selectedCategoryId, searchQuery]);

  const visibleResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return LEARN_DISCOVERY_RESOURCES.filter((item) => {
      if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId)
        return false;
      if (
        selectedResourceType !== 'All' &&
        item.resourceType !== selectedResourceType
      ) {
        return false;
      }
      if (!q) return true;
      const categoryName =
        LEARN_EXPLORER_CATEGORIES.find((c) => c.id === item.categoryId)?.name.toLowerCase() ??
        '';
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.resourceType.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        categoryName.includes(q)
      );
    });
  }, [selectedCategoryId, selectedResourceType, searchQuery]);

  const activePath = useMemo(
    () => allPaths.find((p) => p.id === activePathId) ?? null,
    [allPaths, activePathId]
  );

  const handleSelectCategory = (catId: LearnExplorerCategoryId) => {
    if (selectedCategoryId === catId) {
      setSelectedCategoryId('all');
      return;
    }
    setSelectedCategoryId(catId);
    const cat = LEARN_EXPLORER_CATEGORIES.find((c) => c.id === catId);
    if (cat) pushRecentTopic(cat.name);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      pushRecentTopic(searchQuery.trim());
    } else {
      searchInputRef.current?.focus();
    }
  };

  const handleStartPath = (path: FeaturedLearningPath) => {
    setActivePathId(path.id);
    setPathStatuses((prev) => ({
      ...prev,
      [path.id]:
        prev[path.id] === 'completed' ? 'completed' : 'in_progress',
    }));
    pushRecentTopic(path.title);
  };

  const handleTogglePathCompleted = (path: FeaturedLearningPath) => {
    setPathStatuses((prev) => ({
      ...prev,
      [path.id]: prev[path.id] === 'completed' ? 'in_progress' : 'completed',
    }));
    pushRecentTopic(path.title);
  };

  const handleToggleSaveToLocker = (resource: DiscoveryResource) => {
    const lockerState = readLockerState();
    const lockerItemId = `learn-saved-${resource.id}`;
    const alreadySaved = lockerState.resources.some((r) => r.id === lockerItemId);

    if (alreadySaved) {
      const nextResources = lockerState.resources.filter(
        (r) => r.id !== lockerItemId
      );
      writeLockerState({ ...lockerState, resources: nextResources });
      setSavedIds((prev) => prev.filter((id) => id !== resource.id));
    } else {
      const { subjectId, folderId } = mapCategoryToLockerTarget(
        resource.categoryId
      );
      const nextFolders = lockerState.folders.some((f) => f.id === folderId)
        ? lockerState.folders
        : [
            ...lockerState.folders,
            {
              id: folderId,
              subjectId,
              name: 'Notes',
              isCustom: true,
            },
          ];
      const savedEntry: StudyLockerResource = {
        id: lockerItemId,
        subjectId,
        folderId,
        title: resource.title,
        fileType: `External · ${resource.resourceType}`,
        kind: mapResourceTypeToKind(resource.resourceType),
        sizeLabel: resource.source,
        sizeBytes: 0,
        updatedAt: 'Saved from Learn',
        space: 'Private',
        isLocalUpload: true,
      };
      writeLockerState({
        folders: nextFolders,
        resources: [savedEntry, ...lockerState.resources],
      });
      setSavedIds((prev) =>
        prev.includes(resource.id) ? prev : [...prev, resource.id]
      );
    }
  };

  const handleCreateCustomTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = customTopicTitle.trim();
    if (!cleanTitle) return;

    const category =
      LEARN_EXPLORER_CATEGORIES.find((c) => c.id === customTopicCategoryId) ??
      LEARN_EXPLORER_CATEGORIES[0];

    const createdPath: FeaturedLearningPath = {
      id: `custom-path-${Date.now()}`,
      title: cleanTitle,
      categoryId: category.id,
      categoryName: category.name,
      difficulty: 'Beginner',
      duration: 'Self-paced',
      description: `Custom learning path created in ${category.name}. Track this topic locally at your own pace.`,
      progressPercent: 0,
      isCustom: true,
    };

    setCustomPaths((prev) => [createdPath, ...prev]);
    setActivePathId(createdPath.id);
    setSelectedCategoryId('all');
    setSearchQuery('');
    pushRecentTopic(cleanTitle);
    setCustomTopicTitle('');
  };

  const handleRemoveCustomPath = (id: string) => {
    setCustomPaths((prev) => prev.filter((p) => p.id !== id));
    if (activePathId === id) setActivePathId(null);
  };

  const renderCategoryIcon = (id: LearnExplorerCategoryId) => {
    switch (id) {
      case 'programming':
        return <Code2 size={18} />;
      case 'computer-science':
        return <Cpu size={18} />;
      case 'mathematics':
        return <Calculator size={18} />;
      case 'science':
        return <FlaskConical size={18} />;
      case 'languages':
        return <Languages size={18} />;
      case 'business-finance':
        return <Briefcase size={18} />;
      case 'competitive-exams':
        return <ClipboardList size={18} />;
      case 'creative-skills':
        return <Palette size={18} />;
    }
  };

  const renderResourceTypeIcon = (type: DiscoveryResource['resourceType']) => {
    switch (type) {
      case 'Books & PDFs':
        return <BookOpen size={16} />;
      case 'YouTube':
        return <PlayCircle size={16} />;
      case 'GitHub':
        return <Code2 size={16} />;
      case 'Courses':
        return <GraduationCap size={16} />;
      case 'Articles':
        return <FileText size={16} />;
    }
  };

  return (
    <div className="le-root">
      {/* 1. Explorer Header & Search */}
      <header className="le-header">
        <div className="le-header-top">
          <div className="le-header-copy">
            <span className="le-eyebrow">
              Hi {profile.name.split(' ')[0]} · Explore at your own pace
            </span>
            <h1 className="le-title">Learn Explorer</h1>
            <p className="le-subtitle">
              Discover something new. Learn something meaningful.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-secondary-outline"
            onClick={() => {
              setSelectedCategoryId('all');
              setSelectedResourceType('All');
              setSearchQuery('');
              searchInputRef.current?.focus();
            }}
          >
            <Compass size={17} />
            <span>Explore Topics</span>
          </button>
        </div>

        <form role="search" className="hd-search-form" onSubmit={handleSearchSubmit}>
          <Search size={20} className="hd-search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="What do you want to learn today?"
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
            <span>Search</span>
          </button>
        </form>

        {/* Mobile Horizontally Scrollable Category Chips */}
        <div
          className="le-mobile-chips"
          role="tablist"
          aria-label="Learning categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === 'all'}
            className={`le-mobile-chip ${selectedCategoryId === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedCategoryId('all')}
          >
            All
          </button>
          {LEARN_EXPLORER_CATEGORIES.map((cat) => {
            const isActive = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`le-mobile-chip ${isActive ? 'active' : ''}`}
                onClick={() => handleSelectCategory(cat.id)}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </header>

      {/* Active Path Selection Banner (when learner picks a path) */}
      {activePath && (
        <div className="le-active-banner" role="status">
          <div className="le-active-banner-copy">
            <strong>Active path: {activePath.title}</strong>
            <span>
              {activePath.categoryName} · {activePath.difficulty} · {activePath.duration}
            </span>
          </div>
          <div className="le-active-banner-actions">
            {onNavigate && (
              <button
                type="button"
                className="btn btn-secondary-outline"
                onClick={() => onNavigate('ai-teacher')}
              >
                Ask AI Teacher
              </button>
            )}
            <button
              type="button"
              className="hd-clear-btn"
              onClick={() => setActivePathId(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Personalized Main Subject Roadmap OR Choose Main Subject */}
      {mainSubjectPlan ? (
        <section aria-labelledby="learn-main-subject-heading" className="subj-focus-card">
          <div className="subj-focus-head">
            <div>
              <div className="hd-title-with-badge">
                <h2 id="learn-main-subject-heading" className="hd-section-title">
                  {mainSubjectPlan.subject} — Beginner to Advanced Roadmap
                </h2>
                <StatusBadge status="interactive" label="Your Main Subject" />
              </div>
              <p className="hd-muted-md" style={{ marginTop: '0.25rem' }}>
                {mainSubjectPlan.overview}
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('ai-teacher')}
              >
                <GraduationCap size={16} />
                <span>Learn with Sage</span>
              </button>
            )}
          </div>

          <div className="subj-roadmap-list">
            {mainSubjectPlan.units.map((unit) => {
              const isUnitDone = completedUnitIds.includes(unit.id);
              return (
                <article key={unit.id} className="subj-roadmap-step">
                  <div className="subj-roadmap-step-top">
                    <span className="subj-level-pill">{unit.level}</span>
                    <button
                      type="button"
                      className={`btn ${isUnitDone ? 'btn-secondary-outline' : 'btn-primary'}`}
                      style={{ padding: '0.25rem 0.65rem', fontSize: '0.75rem' }}
                      onClick={() => handleToggleUnitComplete(unit.id, unit.title)}
                    >
                      {isUnitDone ? 'Completed' : 'Mark Topic Complete'}
                    </button>
                  </div>
                  <h3 className="hd-card-title" style={{ fontSize: '0.94rem' }}>
                    {unit.title}
                  </h3>
                  <p className="hd-muted-sm" style={{ margin: 0 }}>
                    {unit.explanation}
                  </p>
                  <p className="hd-muted-sm" style={{ margin: 0 }}>
                    <strong>Example:</strong> {unit.practicalExample}
                  </p>
                  <p className="hd-muted-sm" style={{ margin: 0 }}>
                    <strong>Exercise:</strong> {unit.practiceExercise}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        onSelectMainSubject && (
          <ChooseMainSubjectCard
            profile={profile}
            onSelectMainSubject={onSelectMainSubject}
            description="Choose your main subject to get a structured Beginner-to-Advanced syllabus, worked examples, practice exercises, and matching resources."
          />
        )
      )}

      {onActivateSubject && (
        <RelatedSubjectsSection
          profile={profile}
          onStartSubject={onActivateSubject}
        />
      )}

      {/* 2. Main 2-Column Layout: Discovery Content (9 cols) + Context Aside (3 cols) */}
      <div className="le-grid">
        {/* Left Discovery Column */}
        <div className="le-main-col">
          {/* Learning Categories (8 Cards — Desktop/Tablet) */}
          <section
            aria-labelledby="categories-heading"
            className="le-categories-section"
          >
            <div className="hd-section-head">
              <div className="hd-title-with-badge">
                <h2 id="categories-heading" className="hd-section-title">
                  Learning categories
                </h2>
                {selectedCategoryId !== 'all' && (
                  <button
                    type="button"
                    className="hd-text-link"
                    onClick={() => setSelectedCategoryId('all')}
                  >
                    Show all 8
                  </button>
                )}
              </div>
              <span className="hd-muted-sm">8 subjects</span>
            </div>

            <div className="le-categories-grid">
              {LEARN_EXPLORER_CATEGORIES.map((cat) => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`le-category-card ${isSelected ? 'active' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectCategory(cat.id)}
                  >
                    <div className="le-category-top">
                      <span
                        className={`hd-icon-box tone-${cat.tone}`}
                        aria-hidden="true"
                      >
                        {renderCategoryIcon(cat.id)}
                      </span>
                      <span className="le-category-count">{cat.count}</span>
                    </div>
                    <div className="le-category-body">
                      <h3 className="le-category-name">{cat.name}</h3>
                      <p className="le-category-sub">{cat.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Featured Learning Paths */}
          <section aria-labelledby="paths-heading" className="hd-section">
            <div className="hd-section-head">
              <div className="hd-title-with-badge">
                <h2 id="paths-heading" className="hd-section-title">
                  Featured learning paths
                </h2>
                <StatusBadge status="interactive" label="Personal Path Status" />
              </div>
              <span className="hd-muted-sm">{visiblePaths.length} paths</span>
            </div>

            {visiblePaths.length === 0 ? (
              <div className="le-empty-box">
                <p>
                  No learning paths match your current filter. Create a custom topic below or reset filters.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary-outline"
                  onClick={() => {
                    setSelectedCategoryId('all');
                    setSearchQuery('');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="le-cards-grid">
                {visiblePaths.map((path) => {
                  const pathStatus = pathStatuses[path.id] ?? 'not_started';
                  const isActive = path.id === activePathId;
                  const isGoalRecommended =
                    hasPythonGoal &&
                    path.id === 'path-python' &&
                    pathStatus === 'not_started';
                  const displayPercent =
                    pathStatus === 'completed'
                      ? 100
                      : pathStatus === 'in_progress'
                        ? 35
                        : 0;

                  return (
                    <article
                      key={path.id}
                      className={`le-path-card ${isActive ? 'active' : ''}`}
                    >
                      <div className="le-path-top">
                        <div className="le-path-meta-row">
                          <span
                            className={`le-diff-badge ${
                              path.difficulty === 'Beginner'
                                ? 'beginner'
                                : 'intermediate'
                            }`}
                          >
                            {path.difficulty}
                          </span>
                          <div className="le-path-right-meta">
                            {isGoalRecommended && (
                              <span className="pill">Recommended</span>
                            )}
                            {path.isCustom && (
                              <span className="pill">Custom</span>
                            )}
                            <span className="le-duration">{path.duration}</span>
                          </div>
                        </div>

                        <h3 className="hd-card-title">{path.title}</h3>
                        <p className="hd-card-desc">{path.description}</p>

                        {displayPercent > 0 && (
                          <div className="hd-progress-track">
                            <div
                              className={`hd-progress-fill ${
                                pathStatus === 'completed' ? 'secondary' : 'primary'
                              }`}
                              style={{ width: `${displayPercent}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="le-path-footer">
                        <span className="le-path-status">
                          {pathStatus === 'completed'
                            ? 'Completed'
                            : pathStatus === 'in_progress' || isActive
                              ? 'In Progress'
                              : isGoalRecommended
                                ? 'Recommended for you'
                                : 'Not Started'}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          {path.isCustom && (
                            <button
                              type="button"
                              className="icon-ghost-btn"
                              onClick={() => handleRemoveCustomPath(path.id)}
                              aria-label={`Remove ${path.title}`}
                              title="Remove custom path"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                          {pathStatus !== 'not_started' && (
                            <button
                              type="button"
                              className="btn btn-secondary-outline le-start-btn"
                              onClick={() => handleTogglePathCompleted(path)}
                            >
                              {pathStatus === 'completed' ? 'Completed' : 'Mark Done'}
                            </button>
                          )}
                          <button
                            type="button"
                            className={`btn ${pathStatus === 'in_progress' || isActive ? 'btn-secondary-outline' : 'btn-primary'} le-start-btn`}
                            onClick={() => handleStartPath(path)}
                          >
                            {pathStatus === 'completed'
                              ? 'Review'
                              : pathStatus === 'in_progress' || isActive
                                ? 'Continue'
                                : 'Start Learning'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Resource Discovery */}
          <section aria-labelledby="resources-heading" className="hd-section">
            <div className="le-resources-head">
              <div className="hd-title-with-badge">
                <h2 id="resources-heading" className="hd-section-title">
                  Resource discovery
                </h2>
                <StatusBadge status="demo" label="Catalog Preview" />
              </div>

              <div
                className="le-filter-tabs"
                role="tablist"
                aria-label="Filter resources by format"
              >
                {RESOURCE_FILTER_TABS.map((tab) => {
                  const isSelected = selectedResourceType === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      className={`le-filter-tab ${isSelected ? 'active' : ''}`}
                      onClick={() => setSelectedResourceType(tab)}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>
            </div>

            {visibleResources.length === 0 ? (
              <div className="le-empty-box">
                <p>No resources match the selected filter and search query.</p>
                <button
                  type="button"
                  className="btn btn-secondary-outline"
                  onClick={() => {
                    setSelectedCategoryId('all');
                    setSelectedResourceType('All');
                    setSearchQuery('');
                  }}
                >
                  Show All Resources
                </button>
              </div>
            ) : (
              <div className="le-cards-grid">
                {visibleResources.map((res) => {
                  const isSaved = savedIds.includes(res.id);
                  const typeTone =
                    res.resourceType === 'GitHub'
                      ? 'tertiary'
                      : res.resourceType === 'Articles' ||
                          res.resourceType === 'Courses'
                        ? 'secondary'
                        : 'primary';

                  return (
                    <article key={res.id} className="le-resource-card">
                      <div className="le-resource-top">
                        <div className="le-resource-meta-row">
                          <span className={`le-type-label tone-${typeTone}`}>
                            {renderResourceTypeIcon(res.resourceType)}
                            <span>
                              {res.resourceType === 'Books & PDFs'
                                ? 'Book / PDF'
                                : res.resourceType === 'Articles'
                                  ? 'Article'
                                  : res.resourceType === 'Courses'
                                    ? 'Course'
                                    : res.resourceType}
                            </span>
                          </span>
                          <span className="hd-muted-sm">{res.difficulty}</span>
                        </div>

                        <h3 className="hd-card-title">{res.title}</h3>
                        <p className="hd-card-desc">{res.description}</p>
                        <span className="le-external-source">
                          External Source: {res.source}
                        </span>
                      </div>

                      <div className="le-resource-footer">
                        <button
                          type="button"
                          className={`le-save-btn ${isSaved ? 'saved' : ''}`}
                          onClick={() => handleToggleSaveToLocker(res)}
                          aria-pressed={isSaved}
                        >
                          {isSaved ? (
                            <Check size={15} aria-hidden="true" />
                          ) : (
                            <Lock size={14} aria-hidden="true" />
                          )}
                          <span>
                            {isSaved
                              ? 'Saved in Study Locker'
                              : 'Save to Study Locker'}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Custom Learning Topic Card */}
          <section aria-labelledby="custom-topic-heading" className="le-custom-card">
            <div className="le-custom-copy">
              <h2 id="custom-topic-heading" className="hd-section-title">
                Can&apos;t find what you&apos;re looking for?
              </h2>
              <p className="hd-muted-md">
                Create your own learning topic to organize in Learn Explorer and discuss with your AI Teacher.
              </p>
            </div>

            <form className="le-custom-form" onSubmit={handleCreateCustomTopic}>
              <input
                type="text"
                value={customTopicTitle}
                onChange={(e) => setCustomTopicTitle(e.target.value)}
                placeholder="Enter any topic (e.g. Recursion in C, Binary Trees)..."
                aria-label="Custom topic name"
                className="input le-custom-input"
              />
              <select
                value={customTopicCategoryId}
                onChange={(e) =>
                  setCustomTopicCategoryId(
                    e.target.value as LearnExplorerCategoryId
                  )
                }
                aria-label="Select subject category"
                className="select le-custom-select"
              >
                {LEARN_EXPLORER_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn-primary le-custom-submit">
                Create Learning Path
              </button>
            </form>
          </section>
        </div>

        {/* Right Learning Context Panel */}
        <aside aria-label="Explorer Context" className="le-aside">
          {/* Learning Streak */}
          {(() => {
            const activeDays = new Set(
              loadLearningActivity().map((ev) => ev.timestamp.slice(0, 10))
            ).size;
            return (
              <section className="le-context-card">
                <div className="le-streak-head">
                  <span className="ait-field-label">Learning streak</span>
                  <Flame size={19} className="ait-primary-icon" aria-hidden="true" />
                </div>
                <strong className="le-streak-val">
                  {activeDays} {activeDays === 1 ? 'day' : 'days'}
                </strong>
                <span className="le-streak-sub">
                  {activeDays > 0
                    ? `${activeDays} active ${activeDays === 1 ? 'day' : 'days'} recorded`
                    : 'Complete a challenge or study session to build your streak'}
                </span>
              </section>
            );
          })()}

          {/* Recently Explored */}
          <section className="le-context-card">
            <h2 className="sl-card-heading">Recently explored</h2>
            {recentTopics.length === 0 ? (
              <p className="hd-muted-sm">
                No topics explored yet. Search or click a category to get started.
              </p>
            ) : (
              <ul className="le-recent-list">
                {recentTopics.map((topic) => (
                  <li key={topic}>
                    <button
                      type="button"
                      className="le-recent-btn"
                      onClick={() => setSearchQuery(topic)}
                    >
                      <History size={15} className="ait-primary-icon" aria-hidden="true" />
                      <span>{topic}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Saved Resources */}
          <section className="le-context-card">
            <div className="le-saved-head">
              <h2 className="sl-card-heading">Saved resources</h2>
              <span className="le-saved-count">{savedIds.length}</span>
            </div>
            <p className="hd-muted-sm" style={{ margin: 0 }}>
              Saved external references are stored privately in your Study Locker.
            </p>
            {onNavigate && (
              <button
                type="button"
                className="hd-text-link"
                onClick={() => onNavigate('study-locker')}
              >
                <span>Open Study Locker</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
          </section>

          {/* Suggested Next */}
          <section className="le-next-card">
            <h2 className="sl-card-heading">Suggested next</h2>
            <div className="le-next-list">
              {(hasPythonGoal
                ? [
                    'Python Functions & Loops',
                    'Lists, Tuples & Dictionaries',
                    'Python Exception Handling',
                    'Python OOP Basics',
                  ]
                : SUGGESTED_NEXT_TOPICS
              ).map((topic) => (
                <button
                  key={topic}
                  type="button"
                  className="le-next-btn"
                  onClick={() => {
                    setSearchQuery(topic);
                    pushRecentTopic(topic);
                  }}
                >
                  {topic}
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
