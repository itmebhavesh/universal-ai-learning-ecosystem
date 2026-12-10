export type NavSectionId =
  | 'home'
  | 'ai-teacher'
  | 'study-locker'
  | 'learn'
  | 'game-learning'
  | 'progress'
  | 'community';

export type FeatureStatus = 'interactive' | 'demo' | 'placeholder';

export type LockerSpace = 'Private' | 'Shared' | 'Public';

export type LockerResourceType =
  | 'PDF'
  | 'PPT'
  | 'Notes'
  | 'Assignments'
  | 'Practicals';

export interface LockerItem {
  id: string;
  title: string;
  college: string;
  course: string;
  semester: string;
  subject: string;
  folder: string;
  type: LockerResourceType;
  space: LockerSpace;
  updatedAt: string;
  sizeLabel: string;
}

export type LearnCategory =
  | 'All'
  | 'Programming'
  | 'Academic'
  | 'Books & PDFs'
  | 'YouTube'
  | 'GitHub'
  | 'Custom Topics';

export interface LearnResource {
  id: string;
  title: string;
  category: Exclude<LearnCategory, 'All'>;
  level: 'Beginner' | 'Intermediate' | 'Foundation';
  source: string;
  durationOrFormat: string;
  description: string;
  tags: string[];
}

export interface ContinueLearningItem {
  id: string;
  title: string;
  context: string;
  progressPercent: number;
  targetSection: NavSectionId;
  lastStudied: string;
}

export interface RecentResourceItem {
  id: string;
  title: string;
  kind: string;
  location: string;
  openedAt: string;
  targetSection: NavSectionId;
}

export interface GameMission {
  id: string;
  title: string;
  subject: string;
  xpReward: number;
  progress: number;
  total: number;
  status: 'Active' | 'Completed' | 'Locked';
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  xpBonus: number;
}

export interface TopicMastery {
  id: string;
  topic: string;
  courseContext: string;
  masteryPercent: number;
  sessionsCount: number;
}

export interface PracticeResult {
  id: string;
  title: string;
  subject: string;
  score: string;
  date: string;
  feedback: string;
}

export interface LearningGoal {
  id: string;
  title: string;
  targetDate: string;
  completed: boolean;
}

export interface StudyGroup {
  id: string;
  name: string;
  focus: string;
  membersCount: number;
  schedule: string;
  isJoinedDemo: boolean;
}

export interface PublicLibraryItem {
  id: string;
  title: string;
  author: string;
  category: string;
  savesCount: number;
  license: string;
}

export type ProfileAvatarId =
  | 'initials'
  | 'scholar'
  | 'coder'
  | 'explorer'
  | 'scientist'
  | 'mentor';

export type EducationLevel =
  | 'School'
  | 'College / University'
  | 'Diploma / Vocational'
  | 'Self-Learner';

export interface StudentProfile {
  name: string;
  initials: string;
  avatarId?: ProfileAvatarId;
  educationLevel?: EducationLevel;
  college: string;
  course: string;
  branch?: string;
  semester: string;
  mainSubject?: string;
  selectedSubjects?: string[];
  preferredLanguage?: TeachingLanguage;
  learningGoals?: string[];
  weekLabel: string;
  streakDays: number;
  languagesLabel: string;
  overallMasteryPercent: number;
}

export interface HomeContinueCardData {
  id: string;
  code: string;
  title: string;
  description: string;
  unitLabel: string;
  progressPercent: number;
  lastStudied: string;
  actionLabel: 'Resume' | 'Continue';
  accent: 'primary' | 'secondary';
  iconKey: 'code' | 'memory';
  targetSection: NavSectionId;
}

export interface SubjectProgressItem {
  id: string;
  label: string;
  percent: number;
  fractionLabel: string;
  accent: 'primary' | 'secondary';
}

export interface HomeRecentResource {
  id: string;
  title: string;
  subjectAndKind: string;
  openedAt: string;
  space: LockerSpace;
  iconKey: 'terminal' | 'pdf' | 'ppt';
  targetSection: NavSectionId;
}

export type TeachingModeId = 'concept' | 'socratic' | 'quiz';

export type TeachingLanguage = 'English' | 'हिंदी' | 'ગુજરાતી';

export interface TeachingModeOption {
  id: TeachingModeId;
  label: string;
  description: string;
}

export interface TeacherAssistAction {
  id: string;
  label: string;
  promptTemplate: string;
}

export interface TeacherContextMaterial {
  id: string;
  title: string;
  subject: string;
  topic: string;
  kind: 'code' | 'pdf';
  badgeLabel: string;
  isPrivate: boolean;
  sourcePreview: string;
}

export type LockerResourceKind = 'pdf' | 'code' | 'txt' | 'note' | 'ppt' | 'other';

export type DocumentExtractionStatus =
  | 'extracting'
  | 'ready'
  | 'scanned_or_empty'
  | 'error';

export interface DocumentPageText {
  pageNumber: number;
  text: string;
  charCount: number;
}

export interface StoredStudyDocument {
  resourceId: string;
  ownerUid?: string;
  fileName: string;
  pageCount: number;
  extractedPageCount: number;
  totalChars: number;
  extractionStatus: Exclude<DocumentExtractionStatus, 'extracting'>;
  truncated?: boolean;
  extractionNote?: string;
  extractedAt: string;
  pages: DocumentPageText[];
}

export interface StoredStudyFile {
  resourceId: string;
  ownerUid?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  data?: ArrayBuffer;
  blob?: Blob | ArrayBuffer;
}

export interface StudyLockerSubject {
  id: string;
  name: string;
  code: string;
  college: string;
  course: string;
  semester: string;
}

export interface StudyLockerFolder {
  id: string;
  subjectId: string;
  name: string;
  isCustom?: boolean;
}

export interface StudyLockerResource {
  id: string;
  subjectId: string;
  folderId: string;
  title: string;
  fileType: string;
  kind: LockerResourceKind;
  sizeLabel: string;
  sizeBytes: number;
  updatedAt: string;
  uploadedAt?: string;
  mimeType?: string;
  space: LockerSpace;
  noteContent?: string;
  isLocalUpload?: boolean;
  extractionStatus?: DocumentExtractionStatus;
  pageCount?: number;
  indexedCharCount?: number;
  extractionNote?: string;
}

export type LearnExplorerCategoryId =
  | 'programming'
  | 'computer-science'
  | 'mathematics'
  | 'science'
  | 'languages'
  | 'business-finance'
  | 'competitive-exams'
  | 'creative-skills';

export interface LearnExplorerCategory {
  id: LearnExplorerCategoryId;
  name: string;
  subtitle: string;
  count: number;
  tone: 'sage' | 'primary' | 'tertiary' | 'neutral';
}

export interface FeaturedLearningPath {
  id: string;
  title: string;
  categoryId: LearnExplorerCategoryId;
  categoryName: string;
  difficulty: 'Beginner' | 'Intermediate';
  duration: string;
  description: string;
  progressPercent: number;
  isCustom?: boolean;
}

export type DiscoveryResourceType =
  | 'All'
  | 'Courses'
  | 'Books & PDFs'
  | 'YouTube'
  | 'GitHub'
  | 'Articles';

export interface DiscoveryResource {
  id: string;
  title: string;
  description: string;
  resourceType: Exclude<DiscoveryResourceType, 'All'>;
  categoryId: LearnExplorerCategoryId;
  difficulty: 'Beginner' | 'Intermediate';
  source: string;
}

export type GameCategoryId =
  | 'python'
  | 'programming'
  | 'mathematics'
  | 'computer-science'
  | 'science'
  | 'business'
  | 'logic'
  | 'daily';

export type ChallengeDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface GameChallengeCategory {
  id: GameCategoryId;
  title: string;
  shortTitle: string;
  description: string;
  shortDesc: string;
  difficultyRange: string;
  xpRange: string;
  countLabel: string;
  tone: 'primary' | 'secondary' | 'tertiary';
}

export interface ChallengeQuestion {
  id: string;
  prompt: string;
  codeSnippet?: string;
  options: Array<{ id: string; label: string }>;
  correctOptionId: string;
  hint: string;
  explanation: string;
}

export interface GameChallenge {
  id: string;
  title: string;
  categoryId: GameCategoryId;
  subjectLabel: string;
  difficulty: ChallengeDifficulty;
  duration: string;
  xpReward: number;
  description: string;
  shortDesc: string;
  questions: ChallengeQuestion[];
}

export interface GameAchievementDef {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
}

export type ProgressSubjectName = string;

export type LearningActivityType =
  | 'challenge_completed'
  | 'quiz_submitted'
  | 'study_session';

export interface LearningActivityEvent {
  id: string;
  dedupeKey?: string;
  type: LearningActivityType;
  title: string;
  subject: ProgressSubjectName;
  sourceModule: 'Game Learning' | 'Study Locker' | 'Learn Explorer' | 'AI Teacher';
  timestamp: string;
  durationMinutes?: number;
  xpEarned?: number;
  isCorrect?: boolean;
  completed: boolean;
}

export type ProgressPeriod = 'week' | 'month' | 'all';

export interface DocumentExcerptPayload {
  resourceId: string;
  fileName: string;
  sourceKind: 'pdf' | 'note';
  pageNumber?: number;
  text: string;
}

export interface GroundedCitation {
  resourceId: string;
  fileName: string;
  sourceKind: 'pdf' | 'note';
  pageNumber?: number;
  citationLabel: string;
  snippet: string;
}

export interface AiTeacherMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mode: TeachingModeId;
  language: TeachingLanguage;
  isDemo?: boolean;
  provider?: string;
  model?: string;
  citations?: GroundedCitation[];
  groundedUsed?: boolean;
  noRelevantPassageFound?: boolean;
}

export interface AiTeacherApiResponse {
  reply: string;
  mode: TeachingModeId;
  language: TeachingLanguage;
  provider: string;
  model?: string;
  isDemo: boolean;
  notice?: string;
  citations?: GroundedCitation[];
  groundedUsed?: boolean;
  noRelevantPassageFound?: boolean;
}

export interface AiTeacherProviderStatus {
  provider: string;
  isDemo: boolean;
  configured?: boolean;
  ready: boolean;
  model: string;
}

export type StudyDocumentSummary = Omit<StoredStudyDocument, 'pages'>;

export interface AiTeacherDocumentCandidate {
  id: string;
  title: string;
  sourceKind: 'pdf' | 'note';
  subjectName: string;
  pageCount: number;
  charCount: number;
  extractionStatus: Exclude<DocumentExtractionStatus, 'extracting'> | 'note_ready';
  privacySpace: LockerSpace;
  eligible: boolean;
  statusLabel: string;
  ineligibleReason?: string;
}
