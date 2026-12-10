import type {
  Achievement,
  ContinueLearningItem,
  DiscoveryResource,
  FeaturedLearningPath,
  GameAchievementDef,
  GameChallenge,
  GameChallengeCategory,
  GameMission,
  HomeContinueCardData,
  HomeRecentResource,
  LearnExplorerCategory,
  LearningGoal,
  LearnResource,
  LockerItem,
  NavSectionId,
  PracticeResult,
  PublicLibraryItem,
  RecentResourceItem,
  StudentProfile,
  StudyGroup,
  StudyLockerFolder,
  StudyLockerResource,
  StudyLockerSubject,
  SubjectProgressItem,
  TeacherAssistAction,
  TeacherContextMaterial,
  TeachingLanguage,
  TeachingModeOption,
  TopicMastery,
} from '../types/learning';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  shortDesc: string;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'home', label: 'Home Dashboard', shortDesc: 'Overview & universal search' },
  { id: 'ai-teacher', label: 'AI Teacher', shortDesc: 'Guided tutoring workspace' },
  { id: 'study-locker', label: 'My Study Locker', shortDesc: 'Academic folders & files' },
  { id: 'learn', label: 'Learn', shortDesc: 'Courses, videos, repos & books' },
  { id: 'game-learning', label: 'Game Learning', shortDesc: 'Missions, XP & levels' },
  { id: 'progress', label: 'Progress', shortDesc: 'History, mastery & goals' },
  { id: 'community', label: 'Community', shortDesc: 'Study groups & open library' },
];

export const CONTINUE_LEARNING: ContinueLearningItem[] = [
  {
    id: 'cl-1',
    title: 'C Programming: Pointers & Arrays Basics',
    context: 'BCA Semester 1 • Problem Solving Using C',
    progressPercent: 68,
    targetSection: 'learn',
    lastStudied: 'Yesterday, 7:40 PM',
  },
  {
    id: 'cl-2',
    title: 'Number Systems: Binary, Octal & Hexadecimal',
    context: 'BCA Semester 1 • Computer Fundamentals',
    progressPercent: 85,
    targetSection: 'study-locker',
    lastStudied: '2 days ago',
  },
  {
    id: 'cl-3',
    title: 'Matrices & Determinants Practice Set',
    context: 'BCA Semester 1 • Discrete Mathematics',
    progressPercent: 45,
    targetSection: 'progress',
    lastStudied: '3 days ago',
  },
];

export const RECENT_RESOURCES: RecentResourceItem[] = [
  {
    id: 'rr-1',
    title: 'Unit 2 - Control Loops & Functions.pdf',
    kind: 'PDF',
    location: 'BCA Sem 1 / C Programming',
    openedAt: 'Today, 10:15 AM',
    targetSection: 'study-locker',
  },
  {
    id: 'rr-2',
    title: 'Lab 04 - Pattern Printing & Recursion',
    kind: 'Practicals',
    location: 'BCA Sem 1 / C Lab',
    openedAt: 'Yesterday',
    targetSection: 'study-locker',
  },
  {
    id: 'rr-3',
    title: 'Logic Gates Visual Walkthrough (YouTube)',
    kind: 'Video',
    location: 'Learn / Computer Fundamentals',
    openedAt: '2 days ago',
    targetSection: 'learn',
  },
  {
    id: 'rr-4',
    title: 'HTML5 Semantic Layout Starter Repo',
    kind: 'GitHub',
    location: 'Learn / Web Foundations',
    openedAt: '4 days ago',
    targetSection: 'learn',
  },
];

export const INITIAL_LOCKER_ITEMS: LockerItem[] = [
  {
    id: 'lk-1',
    title: 'Unit 1 - Introduction to Computers & Memory.pdf',
    college: 'City Degree College',
    course: 'BCA',
    semester: 'Semester 1',
    subject: 'Computer Fundamentals',
    folder: 'Exam Revision',
    type: 'PDF',
    space: 'Private',
    updatedAt: 'Nov 28',
    sizeLabel: '1.4 MB',
  },
  {
    id: 'lk-2',
    title: 'Logic Gates & Boolean Algebra Slides.pptx',
    college: 'City Degree College',
    course: 'BCA',
    semester: 'Semester 1',
    subject: 'Computer Fundamentals',
    folder: 'Lecture Decks',
    type: 'PPT',
    space: 'Shared',
    updatedAt: 'Nov 26',
    sizeLabel: '2.1 MB',
  },
  {
    id: 'lk-3',
    title: 'Unit 2 - Loops, Switch & Functions Notes.md',
    college: 'City Degree College',
    course: 'BCA',
    semester: 'Semester 1',
    subject: 'Problem Solving Using C',
    folder: 'Class Notes',
    type: 'Notes',
    space: 'Private',
    updatedAt: 'Nov 30',
    sizeLabel: '42 KB',
  },
  {
    id: 'lk-4',
    title: 'Assignment 02 - Conditional Statements & Loops',
    college: 'City Degree College',
    course: 'BCA',
    semester: 'Semester 1',
    subject: 'Problem Solving Using C',
    folder: 'Submissions',
    type: 'Assignments',
    space: 'Private',
    updatedAt: 'Nov 29',
    sizeLabel: '310 KB',
  },
  {
    id: 'lk-5',
    title: 'Practical 04 - Factorial & Fibonacci in C',
    college: 'City Degree College',
    course: 'BCA',
    semester: 'Semester 1',
    subject: 'Problem Solving Using C',
    folder: 'Lab Journal',
    type: 'Practicals',
    space: 'Shared',
    updatedAt: 'Dec 01',
    sizeLabel: '18 KB',
  },
  {
    id: 'lk-6',
    title: 'Set Theory & Venn Diagrams Cheat Sheet.pdf',
    college: 'City Degree College',
    course: 'BCA',
    semester: 'Semester 1',
    subject: 'Discrete Mathematics',
    folder: 'Quick Reference',
    type: 'PDF',
    space: 'Public',
    updatedAt: 'Nov 24',
    sizeLabel: '640 KB',
  },
  {
    id: 'lk-7',
    title: 'HTML & CSS Lab Worksheet 01',
    college: 'City Degree College',
    course: 'BCA',
    semester: 'Semester 1',
    subject: 'Web Foundations',
    folder: 'Lab Journal',
    type: 'Practicals',
    space: 'Public',
    updatedAt: 'Nov 22',
    sizeLabel: '125 KB',
  },
];

export const INITIAL_CUSTOM_FOLDERS: string[] = [
  'Exam Revision',
  'Class Notes',
  'Lab Journal',
  'Submissions',
  'Lecture Decks',
  'Quick Reference',
];

export const INITIAL_LEARN_RESOURCES: LearnResource[] = [
  {
    id: 'lr-1',
    title: 'C Programming from Scratch',
    category: 'Programming',
    level: 'Beginner',
    source: 'Open Track',
    durationOrFormat: '14 Modules',
    description: 'Variables, loops, functions, arrays, and memory basics tailored for BCA Semester 1.',
    tags: ['C', 'BCA Sem 1', 'Foundations'],
  },
  {
    id: 'lr-2',
    title: 'Python Problem Solving Starter',
    category: 'Programming',
    level: 'Beginner',
    source: 'Open Track',
    durationOrFormat: '10 Modules',
    description: 'Clean syntax, lists, dictionaries, and beginner algorithmic thinking.',
    tags: ['Python', 'Logic'],
  },
  {
    id: 'lr-3',
    title: 'Computer Fundamentals & Architecture (BCA Sem 1)',
    category: 'Academic',
    level: 'Foundation',
    source: 'University Syllabus',
    durationOrFormat: '5 Units',
    description: 'CPU organization, primary/secondary memory, number systems, and OS basics.',
    tags: ['BCA Sem 1', 'Theory'],
  },
  {
    id: 'lr-4',
    title: 'Discrete Mathematics: Sets, Relations & Matrices',
    category: 'Academic',
    level: 'Foundation',
    source: 'University Syllabus',
    durationOrFormat: '4 Units',
    description: 'Step-by-step solved examples with beginner-friendly notation guides.',
    tags: ['Math', 'BCA Sem 1'],
  },
  {
    id: 'lr-5',
    title: 'Think C & Structured Programming (Open Textbook)',
    category: 'Books & PDFs',
    level: 'Beginner',
    source: 'Open Educational Resource',
    durationOrFormat: 'PDF • 210 pages',
    description: 'Free, lightweight textbook covering structured design and debugging habits.',
    tags: ['Book', 'PDF', 'Free'],
  },
  {
    id: 'lr-6',
    title: 'How Logic Gates Build a Simple Adder',
    category: 'YouTube',
    level: 'Beginner',
    source: 'Curated Video Playlist',
    durationOrFormat: '18 min • 3 videos',
    description: 'Visual explanation of AND, OR, XOR gates and half-adder circuits.',
    tags: ['Video', 'Hardware'],
  },
  {
    id: 'lr-7',
    title: 'ossu/computer-science (Open Curriculum)',
    category: 'GitHub',
    level: 'Intermediate',
    source: 'GitHub Repository',
    durationOrFormat: 'Open Source Repo',
    description: 'Community-maintained roadmap to a complete self-taught computer science education.',
    tags: ['GitHub', 'Roadmap', 'Open Source'],
  },
  {
    id: 'lr-8',
    title: 'Exam Writing & Note-Taking Workflow',
    category: 'Custom Topics',
    level: 'Beginner',
    source: 'Personal Study Plan',
    durationOrFormat: 'Custom Topic',
    description: 'Organizing semester notes, practical records, and weekly revision checklists.',
    tags: ['Study Skills', 'Custom'],
  },
];

export const AI_LANGUAGES = [
  'English (Simple & Clear)',
  'English + Hindi (Hinglish)',
  'Hindi',
  'Tamil',
  'Bengali',
  'Spanish',
];

export const AI_PERSONALITIES = [
  {
    id: 'patient-mentor',
    name: 'Patient Mentor (Default)',
    description: 'Warm, step-by-step explanations. Encourages questions without judgment and sets steady study milestones.',
  },
  {
    id: 'structured-coach',
    name: 'Structured Study Coach',
    description: 'Focuses on syllabus checklists, daily practice discipline, and clear concept verification.',
  },
  {
    id: 'socratic-guide',
    name: 'Socratic Question Guide',
    description: 'Asks gentle guiding questions so you discover the logic yourself instead of memorizing.',
  },
];

export const GAME_MISSIONS: GameMission[] = [
  {
    id: 'gm-1',
    title: 'Binary Conversion Warmup',
    subject: 'Computer Fundamentals',
    xpReward: 120,
    progress: 5,
    total: 5,
    status: 'Completed',
  },
  {
    id: 'gm-2',
    title: 'Loop Debugger: Fix 4 C Snippets',
    subject: 'Problem Solving Using C',
    xpReward: 180,
    progress: 2,
    total: 4,
    status: 'Active',
  },
  {
    id: 'gm-3',
    title: 'Set Operations Streak',
    subject: 'Discrete Mathematics',
    xpReward: 150,
    progress: 1,
    total: 3,
    status: 'Active',
  },
  {
    id: 'gm-4',
    title: 'Build a Semantic HTML Bio Page',
    subject: 'Web Foundations',
    xpReward: 220,
    progress: 0,
    total: 3,
    status: 'Locked',
  },
];

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach-1',
    title: 'First Step Taken',
    description: 'Opened your first BCA Semester 1 study resource.',
    earned: true,
    xpBonus: 50,
  },
  {
    id: 'ach-2',
    title: 'Curious Mind',
    description: 'Revisited a concept 3 times until it clicked—never rushed.',
    earned: true,
    xpBonus: 75,
  },
  {
    id: 'ach-3',
    title: 'Organized Scholar',
    description: 'Sorted notes, practicals, and PDFs into Study Locker folders.',
    earned: false,
    xpBonus: 100,
  },
];

export const TOPIC_MASTERY: TopicMastery[] = [
  {
    id: 'tm-1',
    topic: 'Number Systems & Binary Arithmetic',
    courseContext: 'Computer Fundamentals',
    masteryPercent: 84,
    sessionsCount: 6,
  },
  {
    id: 'tm-2',
    topic: 'C Control Flow (if/else, loops, switch)',
    courseContext: 'Problem Solving Using C',
    masteryPercent: 72,
    sessionsCount: 8,
  },
  {
    id: 'tm-3',
    topic: 'Functions & Recursion Basics',
    courseContext: 'Problem Solving Using C',
    masteryPercent: 54,
    sessionsCount: 4,
  },
  {
    id: 'tm-4',
    topic: 'Sets, Relations & Truth Tables',
    courseContext: 'Discrete Mathematics',
    masteryPercent: 61,
    sessionsCount: 5,
  },
];

export const PRACTICE_RESULTS: PracticeResult[] = [
  {
    id: 'pr-1',
    title: 'Quiz: Binary & Hexadecimal Conversions',
    subject: 'Computer Fundamentals',
    score: '9 / 10',
    date: 'Nov 30',
    feedback: 'Strong accuracy on 2s complement; review fractional binary once.',
  },
  {
    id: 'pr-2',
    title: 'Dry Run Drill: Nested for Loops in C',
    subject: 'Problem Solving Using C',
    score: '7 / 10',
    date: 'Nov 28',
    feedback: 'Good trace discipline. Watch off-by-one loop bounds.',
  },
  {
    id: 'pr-3',
    title: 'Worksheet: Propositional Logic',
    subject: 'Discrete Mathematics',
    score: '8 / 10',
    date: 'Nov 25',
    feedback: 'Clear truth tables; practice De Morgan laws.',
  },
];

export const INITIAL_GOALS: LearningGoal[] = [
  {
    id: 'gl-1',
    title: 'Complete Unit 2 C Loops & Functions lab exercises',
    targetDate: 'This Friday',
    completed: true,
  },
  {
    id: 'gl-2',
    title: 'Revise Computer Fundamentals Unit 1 PDF before Monday quiz',
    targetDate: 'Sunday',
    completed: false,
  },
  {
    id: 'gl-3',
    title: 'Solve 5 Discrete Math matrix problems without hints',
    targetDate: 'Next Wednesday',
    completed: false,
  },
];

export const STUDY_GROUPS: StudyGroup[] = [
  {
    id: 'sg-1',
    name: 'BCA Sem 1 Peer Circle',
    focus: 'C Programming labs & exam revision',
    membersCount: 24,
    schedule: 'Tue & Thu • 7:00 PM',
    isJoinedDemo: true,
  },
  {
    id: 'sg-2',
    name: 'Zero-Pressure Math Help',
    focus: 'Discrete Math fundamentals & step-by-step practice',
    membersCount: 18,
    schedule: 'Sat • 5:00 PM',
    isJoinedDemo: false,
  },
  {
    id: 'sg-3',
    name: 'First-Time Coders Guild',
    focus: 'Logic building, dry runs, and debugging habits',
    membersCount: 41,
    schedule: 'Sun • 11:00 AM',
    isJoinedDemo: false,
  },
];

export const PUBLIC_LIBRARY_ITEMS: PublicLibraryItem[] = [
  {
    id: 'pl-1',
    title: 'BCA Semester 1 Complete Practical Record Template',
    author: 'Open Student Collective',
    category: 'Practicals',
    savesCount: 312,
    license: 'CC BY-SA 4.0',
  },
  {
    id: 'pl-2',
    title: 'Beginner Guide to Reading C Compiler Errors',
    author: 'Community Contributors',
    category: 'Programming',
    savesCount: 248,
    license: 'MIT / Open',
  },
  {
    id: 'pl-3',
    title: 'Visual Cheat Sheet: Logic Gates & Truth Tables',
    author: 'Open CS Notes',
    category: 'Academic PDF',
    savesCount: 405,
    license: 'CC BY 4.0',
  },
];

export const STUDENT_PROFILE: StudentProfile = {
  name: 'Student',
  initials: 'ST',
  avatarId: 'initials',
  educationLevel: undefined,
  college: '',
  course: '',
  branch: '',
  semester: '',
  mainSubject: '',
  selectedSubjects: [],
  preferredLanguage: 'English',
  learningGoals: [],
  weekLabel: 'Getting Started',
  streakDays: 0,
  languagesLabel: 'English, हिंदी & ગુજરાતી',
  overallMasteryPercent: 0,
};

export const SUGGESTED_TOPICS: Array<{ label: string; query: string }> = [
  { label: 'Pointers in C', query: 'Pointers' },
  { label: 'Binary & Logic', query: 'Binary' },
  { label: 'Karnaugh Maps', query: 'Karnaugh' },
  { label: 'Matrix Rank', query: 'Matrices' },
  { label: 'GitHub Repos', query: 'GitHub' },
];

export const HOME_CONTINUE_CARDS: HomeContinueCardData[] = [
  {
    id: 'hc-1',
    code: 'BCA-101 · C Programming',
    title: 'Pointers & Arrays',
    description:
      'Walk through memory addresses, dereferencing, and array traversal with guided examples.',
    unitLabel: 'Unit 3 of 5 · 18 mins left',
    progressPercent: 64,
    lastStudied: '2h ago',
    actionLabel: 'Resume',
    accent: 'primary',
    iconKey: 'code',
    targetSection: 'learn',
  },
  {
    id: 'hc-2',
    code: 'BCA-103 · Digital Logic',
    title: 'Karnaugh Map Logic',
    description:
      'Practice grouping 3-variable and 4-variable minterms into minimal boolean expressions.',
    unitLabel: 'Unit 2 of 4 · 25 mins left',
    progressPercent: 42,
    lastStudied: 'Yesterday',
    actionLabel: 'Continue',
    accent: 'secondary',
    iconKey: 'memory',
    targetSection: 'study-locker',
  },
];

export const HOME_SUBJECT_PROGRESS: SubjectProgressItem[] = [
  {
    id: 'sp-1',
    label: 'C Programming (BCA-101)',
    percent: 76,
    fractionLabel: '11/14',
    accent: 'secondary',
  },
  {
    id: 'sp-2',
    label: 'Comp. Fundamentals (BCA-102)',
    percent: 81,
    fractionLabel: '13/16',
    accent: 'secondary',
  },
  {
    id: 'sp-3',
    label: 'Digital Electronics (BCA-103)',
    percent: 62,
    fractionLabel: '8/13',
    accent: 'primary',
  },
  {
    id: 'sp-4',
    label: 'Mathematics I (BCA-104)',
    percent: 54,
    fractionLabel: '7/13',
    accent: 'primary',
  },
];

export const HOME_RECENT_RESOURCES: HomeRecentResource[] = [
  {
    id: 'hr-1',
    title: 'Lab_04_Pointer_Swap.c',
    subjectAndKind: 'C Programming · Practical',
    openedAt: 'Opened 2h ago',
    space: 'Private',
    iconKey: 'terminal',
    targetSection: 'study-locker',
  },
  {
    id: 'hr-2',
    title: 'Karnaugh_Maps_Notes.pdf',
    subjectAndKind: 'Digital Logic · PDF',
    openedAt: 'Opened yesterday',
    space: 'Shared',
    iconKey: 'pdf',
    targetSection: 'study-locker',
  },
  {
    id: 'hr-3',
    title: 'CPU_Architecture_Deck.pptx',
    subjectAndKind: 'Comp. Fundamentals · PPT',
    openedAt: 'Opened 3d ago',
    space: 'Public',
    iconKey: 'ppt',
    targetSection: 'study-locker',
  },
];

export const AI_TEACHER_LANGUAGES: TeachingLanguage[] = [
  'English',
  'हिंदी',
  'ગુજરાતી',
];

export const AI_TEACHER_MODES: TeachingModeOption[] = [
  {
    id: 'concept',
    label: 'Concept Mode',
    description: 'Explain concepts step by step',
  },
  {
    id: 'socratic',
    label: 'Socratic Mode',
    description: 'Guide with questions and hints',
  },
  {
    id: 'quiz',
    label: 'Quiz Mode',
    description: 'Test understanding with questions',
  },
];

export const AI_TEACHER_ASSIST_ACTIONS: TeacherAssistAction[] = [
  {
    id: 'explain-differently',
    label: 'Explain Differently',
    promptTemplate:
      'Explain Differently: Please explain this concept using a different analogy.',
  },
  {
    id: 'simplify',
    label: 'Simplify',
    promptTemplate:
      'Simplify: Break this explanation down into smaller, beginner-friendly steps.',
  },
  {
    id: 'everyday-example',
    label: 'Everyday Example',
    promptTemplate:
      'Everyday Example: Connect this concept to a real-world everyday example.',
  },
  {
    id: 'give-hint',
    label: 'Give Me a Hint',
    promptTemplate:
      'Give Me a Hint: Give me one guiding hint without revealing the final answer.',
  },
  {
    id: 'test-understanding',
    label: 'Test My Understanding',
    promptTemplate:
      'Test My Understanding: Ask me a short practice question to verify I understood.',
  },
];

export const AI_TEACHER_CONTEXT_MATERIALS: TeacherContextMaterial[] = [
  {
    id: 'tcm-1',
    title: 'Lab_04_Pointer_Swap.c',
    subject: 'C Programming',
    topic: 'Unit 3 · Pointers & Memory Addressing',
    kind: 'code',
    badgeLabel: 'Private',
    isPrivate: true,
    sourcePreview:
      'Selected source context: Lab_04_Pointer_Swap.c (Private Study Locker file). Grounded line-by-line references will appear here once AI & file parsing are connected.',
  },
  {
    id: 'tcm-2',
    title: 'Unit3_Pointers_Handout.pdf',
    subject: 'C Programming',
    topic: 'Unit 3 · Address-of (&) & Dereference (*)',
    kind: 'pdf',
    badgeLabel: 'p. 14',
    isPrivate: false,
    sourcePreview:
      'Citations from Unit3_Pointers_Handout.pdf (e.g., Section 3.2, p. 14: Address-of & Dereference) will appear here to ground Sage’s answers once PDF indexing is connected.',
  },
];

export const STUDY_LOCKER_SUBJECTS: StudyLockerSubject[] = [
  {
    id: 'subj-py',
    name: 'Python Programming',
    code: 'PY-101',
    college: 'Personal Workspace',
    course: 'Self-Paced',
    semester: 'Semester 1',
  },
  {
    id: 'subj-c',
    name: 'C Programming',
    code: 'CS-101',
    college: 'Personal Workspace',
    course: 'Self-Paced',
    semester: 'Semester 1',
  },
  {
    id: 'subj-math',
    name: 'Mathematics',
    code: 'MATH-101',
    college: 'Personal Workspace',
    course: 'Self-Paced',
    semester: 'Semester 1',
  },
  {
    id: 'subj-cf',
    name: 'Computer Fundamentals',
    code: 'CS-102',
    college: 'Personal Workspace',
    course: 'Self-Paced',
    semester: 'Semester 1',
  },
];

export const INITIAL_STUDY_LOCKER_FOLDERS: StudyLockerFolder[] = [
  { id: 'fld-c-notes', subjectId: 'subj-c', name: 'Notes' },
  { id: 'fld-c-assign', subjectId: 'subj-c', name: 'Assignments' },
  { id: 'fld-c-prac', subjectId: 'subj-c', name: 'Practical Files' },
  { id: 'fld-c-papers', subjectId: 'subj-c', name: 'Question Papers' },
  { id: 'fld-m-notes', subjectId: 'subj-math', name: 'Notes' },
  { id: 'fld-m-assign', subjectId: 'subj-math', name: 'Assignments' },
  { id: 'fld-m-papers', subjectId: 'subj-math', name: 'Question Papers' },
  { id: 'fld-cf-notes', subjectId: 'subj-cf', name: 'Notes' },
  { id: 'fld-cf-prac', subjectId: 'subj-cf', name: 'Practical Files' },
];

export const INITIAL_STUDY_LOCKER_RESOURCES: StudyLockerResource[] = [
  {
    id: 'slr-1',
    subjectId: 'subj-c',
    folderId: 'fld-c-notes',
    title: 'Unit 1 Introduction.pdf',
    fileType: 'PDF',
    kind: 'pdf',
    sizeLabel: '1.4 MB',
    sizeBytes: 1468006,
    updatedAt: 'Nov 28, 2026',
    space: 'Private',
  },
  {
    id: 'slr-2',
    subjectId: 'subj-c',
    folderId: 'fld-c-notes',
    title: 'C Programming Notes.pdf',
    fileType: 'PDF',
    kind: 'pdf',
    sizeLabel: '2.8 MB',
    sizeBytes: 2936012,
    updatedAt: 'Nov 30, 2026',
    space: 'Private',
  },
  {
    id: 'slr-3',
    subjectId: 'subj-c',
    folderId: 'fld-c-prac',
    title: 'Lab_04_Pointer_Swap.c',
    fileType: 'C Source',
    kind: 'code',
    sizeLabel: '4.2 KB',
    sizeBytes: 4300,
    updatedAt: 'Today, 09:40 AM',
    space: 'Private',
  },
  {
    id: 'slr-4',
    subjectId: 'subj-c',
    folderId: 'fld-c-papers',
    title: 'Important Questions.txt',
    fileType: 'TXT',
    kind: 'txt',
    sizeLabel: '18 KB',
    sizeBytes: 18432,
    updatedAt: 'Yesterday',
    space: 'Private',
  },
  {
    id: 'slr-5',
    subjectId: 'subj-c',
    folderId: 'fld-c-assign',
    title: 'Assignment_02_Loops_Arrays.pdf',
    fileType: 'PDF',
    kind: 'pdf',
    sizeLabel: '420 KB',
    sizeBytes: 430080,
    updatedAt: 'Nov 29, 2026',
    space: 'Private',
  },
  {
    id: 'slr-6',
    subjectId: 'subj-math',
    folderId: 'fld-m-notes',
    title: 'Matrices_Determinants_Summary.pdf',
    fileType: 'PDF',
    kind: 'pdf',
    sizeLabel: '1.1 MB',
    sizeBytes: 1153433,
    updatedAt: 'Nov 27, 2026',
    space: 'Private',
  },
  {
    id: 'slr-7',
    subjectId: 'subj-math',
    folderId: 'fld-m-assign',
    title: 'Set_Theory_Practice_Set.txt',
    fileType: 'TXT',
    kind: 'txt',
    sizeLabel: '12 KB',
    sizeBytes: 12288,
    updatedAt: 'Nov 25, 2026',
    space: 'Private',
  },
  {
    id: 'slr-8',
    subjectId: 'subj-cf',
    folderId: 'fld-cf-notes',
    title: 'Number_Systems_Binary_Guide.pdf',
    fileType: 'PDF',
    kind: 'pdf',
    sizeLabel: '950 KB',
    sizeBytes: 972800,
    updatedAt: 'Nov 26, 2026',
    space: 'Private',
  },
  {
    id: 'slr-9',
    subjectId: 'subj-cf',
    folderId: 'fld-cf-prac',
    title: 'Logic_Gates_Lab_Sheet.txt',
    fileType: 'TXT',
    kind: 'txt',
    sizeLabel: '24 KB',
    sizeBytes: 24576,
    updatedAt: 'Nov 24, 2026',
    space: 'Private',
  },
];

export const LEARN_EXPLORER_CATEGORIES: LearnExplorerCategory[] = [
  {
    id: 'programming',
    name: 'Programming',
    subtitle: 'C, Python & problem solving',
    count: 42,
    tone: 'sage',
  },
  {
    id: 'computer-science',
    name: 'Computer Science',
    subtitle: 'Architecture, OS & logic',
    count: 36,
    tone: 'primary',
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    subtitle: 'Matrices & discrete math',
    count: 28,
    tone: 'sage',
  },
  {
    id: 'science',
    name: 'Science',
    subtitle: 'Physics & core principles',
    count: 24,
    tone: 'tertiary',
  },
  {
    id: 'languages',
    name: 'Languages',
    subtitle: 'English, हिंदी & ગુજરાતી',
    count: 19,
    tone: 'primary',
  },
  {
    id: 'business-finance',
    name: 'Business & Finance',
    subtitle: 'Communication & accounts',
    count: 16,
    tone: 'sage',
  },
  {
    id: 'competitive-exams',
    name: 'Competitive Exams',
    subtitle: 'Aptitude & placement prep',
    count: 31,
    tone: 'tertiary',
  },
  {
    id: 'creative-skills',
    name: 'Creative Skills',
    subtitle: 'UI thinking & writing',
    count: 15,
    tone: 'neutral',
  },
];

export const FEATURED_LEARNING_PATHS: FeaturedLearningPath[] = [
  {
    id: 'path-python',
    title: 'Python for Beginners',
    categoryId: 'programming',
    categoryName: 'Programming',
    difficulty: 'Beginner',
    duration: '12 hrs',
    description:
      'Variables, loops, functions, and clean beginner scripts guided step by step.',
    progressPercent: 0,
  },
  {
    id: 'path-c',
    title: 'C Programming Fundamentals',
    categoryId: 'programming',
    categoryName: 'Programming',
    difficulty: 'Beginner',
    duration: '16 hrs',
    description:
      'Core syntax, arrays, pointers, and memory fundamentals for computer science beginners.',
    progressPercent: 0,
  },
  {
    id: 'path-web',
    title: 'Web Development Roadmap',
    categoryId: 'creative-skills',
    categoryName: 'Creative Skills',
    difficulty: 'Intermediate',
    duration: '20 hrs',
    description:
      'Semantic HTML, responsive CSS, and practical TypeScript fundamentals.',
    progressPercent: 0,
  },
  {
    id: 'path-dsa',
    title: 'Data Structures & Algorithms',
    categoryId: 'computer-science',
    categoryName: 'Computer Science',
    difficulty: 'Intermediate',
    duration: '24 hrs',
    description:
      'Linked lists, stacks, queues, trees, and sorting traced visually.',
    progressPercent: 0,
  },
  {
    id: 'path-ai',
    title: 'Artificial Intelligence Basics',
    categoryId: 'computer-science',
    categoryName: 'Computer Science',
    difficulty: 'Beginner',
    duration: '10 hrs',
    description:
      'Search, logic, machine learning intuition, and responsible AI use.',
    progressPercent: 0,
  },
  {
    id: 'path-math',
    title: 'Mathematics for Computer Science',
    categoryId: 'mathematics',
    categoryName: 'Mathematics',
    difficulty: 'Beginner',
    duration: '14 hrs',
    description:
      'Sets, relations, matrices, and boolean logic for first-year computing.',
    progressPercent: 0,
  },
];

export const LEARN_DISCOVERY_RESOURCES: DiscoveryResource[] = [
  {
    id: 'disc-1',
    title: 'The C Programming Language Notes',
    description:
      'Clear reference chapters on pointers, structures, and standard I/O.',
    resourceType: 'Books & PDFs',
    categoryId: 'programming',
    difficulty: 'Beginner',
    source: 'Open Textbook Library',
  },
  {
    id: 'disc-2',
    title: 'Pointers in C — Full Visual Guide',
    description:
      'Step-by-step memory diagrams explaining stack frames and pointer arithmetic.',
    resourceType: 'YouTube',
    categoryId: 'programming',
    difficulty: 'Beginner',
    source: 'freeCodeCamp (YouTube)',
  },
  {
    id: 'disc-3',
    title: 'BCA-Sem1-C-Lab-Exercises',
    description:
      'Open-source repository of 30+ commented C practical programs and tests.',
    resourceType: 'GitHub',
    categoryId: 'programming',
    difficulty: 'Intermediate',
    source: 'GitHub · Open Source',
  },
  {
    id: 'disc-4',
    title: 'Karnaugh Map Grouping Rules',
    description:
      'Concise guide to simplifying 3-variable and 4-variable boolean functions.',
    resourceType: 'Articles',
    categoryId: 'computer-science',
    difficulty: 'Beginner',
    source: 'GeeksforGeeks',
  },
  {
    id: 'disc-5',
    title: 'Introduction to Computer Architecture',
    description:
      'Structured self-paced course covering CPU registers, ALU, and memory hierarchy.',
    resourceType: 'Courses',
    categoryId: 'computer-science',
    difficulty: 'Beginner',
    source: 'NPTEL Open Courseware',
  },
  {
    id: 'disc-6',
    title: 'Discrete Math & Matrices Workbook',
    description:
      'Printable PDF practice sheets for set operations, truth tables, and determinants.',
    resourceType: 'Books & PDFs',
    categoryId: 'mathematics',
    difficulty: 'Beginner',
    source: 'Open Educational Archive',
  },
  {
    id: 'disc-7',
    title: 'Technical Writing for First-Year Students',
    description:
      'Practical tips for writing clear lab reports, documentation, and exam answers.',
    resourceType: 'Articles',
    categoryId: 'languages',
    difficulty: 'Beginner',
    source: 'Open Study Guides',
  },
  {
    id: 'disc-8',
    title: 'Aptitude & Number Puzzles Starter',
    description:
      'Timed reasoning and percentage drills for foundational placement readiness.',
    resourceType: 'Courses',
    categoryId: 'competitive-exams',
    difficulty: 'Intermediate',
    source: 'Open Practice Track',
  },
];

export const SUGGESTED_NEXT_TOPICS = [
  'Dynamic Memory (malloc)',
  "De Morgan's Laws",
  'Matrix Rank',
  'Pointers in C',
];

export const DAILY_BRAIN_BOOSTER = {
  id: 'daily-pointers-1',
  subjectTag: 'C Programming · Pointers',
  xpReward: 50,
  prompt: 'What is the value of x after these statements run?',
  codeSnippet: `int x = 12;\nint *p = &x;\n*p = 25;`,
  options: [
    { id: '12', label: '12' },
    { id: '25', label: '25' },
    { id: 'address', label: 'Memory address of x' },
    { id: 'error', label: 'Compile-time error' },
  ],
  correctOptionId: '25',
  hint: 'Think about what &x stores inside p, and what assigning to *p changes.',
  explanation:
    'Since p stores the memory address of x (&x), *p = 25 follows that address and updates x directly to 25.',
};

export const GAME_CHALLENGE_CATEGORIES: GameChallengeCategory[] = [
  {
    id: 'python',
    title: 'Python Challenges',
    shortTitle: 'Python',
    description:
      'Variables, conditionals, loops, strings, collections, functions, recursion, OOP, and exceptions.',
    shortDesc: 'Python basics to OOP.',
    difficultyRange: 'Easy – Hard · 3 featured',
    xpRange: '+60–110 XP',
    countLabel: '+60–110 XP · 3 quests',
    tone: 'secondary',
  },
  {
    id: 'programming',
    title: 'C & Core Programming',
    shortTitle: 'Programming',
    description: 'Trace memory, fix syntax bugs, and practice C pointer fundamentals.',
    shortDesc: 'C & core logic drills.',
    difficultyRange: 'Easy – Medium · 2 featured',
    xpRange: '+50–80 XP',
    countLabel: '+50–80 XP · 2 quests',
    tone: 'primary',
  },
  {
    id: 'mathematics',
    title: 'Mathematics Puzzles',
    shortTitle: 'Mathematics',
    description: 'Discrete sets, matrices, and quick mental calculation rounds.',
    shortDesc: 'Sets & matrix puzzles.',
    difficultyRange: 'Easy – Medium · 1 featured',
    xpRange: '+45 XP',
    countLabel: '+35–80 XP · 9',
    tone: 'secondary',
  },
  {
    id: 'computer-science',
    title: 'Computer Science Quiz',
    shortTitle: 'Computer Science',
    description: 'Binary systems, CPU cycles, and data structure fundamentals.',
    shortDesc: 'Binary & OS concepts.',
    difficultyRange: 'Medium – Hard · 1 featured',
    xpRange: '+120 XP',
    countLabel: '+30–60 XP · 15',
    tone: 'tertiary',
  },
  {
    id: 'science',
    title: 'Science & Biology Challenges',
    shortTitle: 'Science',
    description: 'Cell biology, genetics, applied physics, and scientific reasoning.',
    shortDesc: 'Biology & applied science.',
    difficultyRange: 'Easy – Medium · 2 featured',
    xpRange: '+50–65 XP',
    countLabel: '+50–65 XP · 2 quests',
    tone: 'secondary',
  },
  {
    id: 'business',
    title: 'Accounting & Finance',
    shortTitle: 'Accounting',
    description: 'Double-entry rules, financial statements, and practical ratios.',
    shortDesc: 'Ledgers, statements & ratios.',
    difficultyRange: 'Easy – Medium · 1 featured',
    xpRange: '+65 XP',
    countLabel: '+65 XP · 1 quest',
    tone: 'primary',
  },
  {
    id: 'logic',
    title: 'Logic & Reasoning',
    shortTitle: 'Logic & Reasoning',
    description: 'Truth tables, deductive sequences, and algorithmic thinking.',
    shortDesc: 'Deductive sequences.',
    difficultyRange: 'Medium – Hard · 1 featured',
    xpRange: '+70 XP',
    countLabel: '+45–90 XP · 10',
    tone: 'primary',
  },
  {
    id: 'daily',
    title: 'Daily Knowledge Challenge',
    shortTitle: 'Daily Knowledge',
    description: 'A calm 5-minute mixed warm-up refreshed every morning.',
    shortDesc: '5-minute warm-up.',
    difficultyRange: 'Easy · 1 daily',
    xpRange: '+50 XP',
    countLabel: '+50 XP · 1 daily',
    tone: 'tertiary',
  },
];

export const GAME_CHALLENGES: GameChallenge[] = [
  {
    id: 'ch-py-basics',
    title: 'Python Foundations',
    categoryId: 'python',
    subjectLabel: 'Python Programming',
    difficulty: 'Easy',
    duration: '10 min',
    xpReward: 60,
    description:
      'Practice variables, data types, operators, conditional branches, and loops in Python.',
    shortDesc: 'Python · Types, operators, conditionals & loops.',
    questions: [
      {
        id: 'py-b1',
        prompt: 'What is the output of `type(7 / 2)` in Python 3?',
        options: [
          { id: 'a', label: "<class 'int'>" },
          { id: 'b', label: "<class 'float'>" },
          { id: 'c', label: "<class 'str'>" },
          { id: 'd', label: "<class 'bool'>" },
        ],
        correctOptionId: 'b',
        hint: 'Single-slash `/` always performs true division in Python 3.',
        explanation:
          'In Python 3, `7 / 2` evaluates to `3.5`, whose data type is `float`. Use `//` for floor division.',
      },
      {
        id: 'py-b2',
        prompt: 'What does `17 // 5 + 17 % 5` evaluate to in Python?',
        options: [
          { id: 'a', label: '5' },
          { id: 'b', label: '7' },
          { id: 'c', label: '6.4' },
          { id: 'd', label: '2' },
        ],
        correctOptionId: 'a',
        hint: '`//` gives the whole-number quotient and `%` gives the remainder.',
        explanation:
          '17 // 5 equals 3 and 17 % 5 equals 2, so 3 + 2 = 5.',
      },
      {
        id: 'py-b3',
        prompt: 'What will this `if / elif / else` snippet print?',
        codeSnippet: `score = 78\nif score >= 90:\n    print("A")\nelif score >= 75:\n    print("B")\nelse:\n    print("C")`,
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
          { id: 'c', label: 'B and C' },
          { id: 'd', label: 'C' },
        ],
        correctOptionId: 'b',
        hint: 'Python runs only the first matching branch in an if/elif/else chain.',
        explanation:
          '78 is not >= 90, so it checks `elif score >= 75`, prints "B", and skips the `else` block.',
      },
      {
        id: 'py-b4',
        prompt: 'How many numbers does `for n in range(2, 10, 3):` produce?',
        options: [
          { id: 'a', label: '2 numbers' },
          { id: 'b', label: '3 numbers' },
          { id: 'c', label: '4 numbers' },
          { id: 'd', label: '8 numbers' },
        ],
        correctOptionId: 'b',
        hint: 'Start at 2 and step by 3 while remaining strictly less than 10.',
        explanation:
          '`range(2, 10, 3)` yields 2, 5, and 8 — that is 3 iterations (11 exceeds stop=10).',
      },
    ],
  },
  {
    id: 'ch-py-collections',
    title: 'Python Strings, Collections & Functions',
    categoryId: 'python',
    subjectLabel: 'Python Programming',
    difficulty: 'Medium',
    duration: '12 min',
    xpReward: 85,
    description:
      'Master string slicing, lists, tuples, sets, dictionaries, and clean Python functions.',
    shortDesc: 'Python · Strings, lists/dicts/sets & functions.',
    questions: [
      {
        id: 'py-c1',
        prompt: 'What does `"Learnova"[1:5]` evaluate to?',
        options: [
          { id: 'a', label: '"Lear"' },
          { id: 'b', label: '"earn"' },
          { id: 'c', label: '"earno"' },
          { id: 'd', label: '"arno"' },
        ],
        correctOptionId: 'b',
        hint: 'Index 0 is "L"; slicing `s[start:stop]` includes `start` and excludes `stop`.',
        explanation:
          'Characters at indices 1, 2, 3, 4 are "e", "a", "r", "n", forming "earn".',
      },
      {
        id: 'py-c2',
        prompt: 'Which Python data structure is immutable (cannot have elements reassigned in place) once created?',
        options: [
          { id: 'a', label: 'list (`[1, 2, 3]`)' },
          { id: 'b', label: 'tuple (`(1, 2, 3)`)' },
          { id: 'c', label: 'set (`{1, 2, 3}`)' },
          { id: 'd', label: 'dict (`{"a": 1}`)' },
        ],
        correctOptionId: 'b',
        hint: 'Lists, sets, and dictionaries allow updates; think of parentheses for fixed records.',
        explanation:
          'A `tuple` is immutable, whereas lists, sets, and dictionaries are mutable. Sets also enforce unique elements.',
      },
      {
        id: 'py-c3',
        prompt: 'What is printed by this Python function?',
        codeSnippet: `def greet(name="Learner"):\n    return f"Hi, {name}"\n\nprint(greet())`,
        options: [
          { id: 'a', label: 'TypeError: missing argument' },
          { id: 'b', label: 'Hi, Learner' },
          { id: 'c', label: 'Hi, name' },
          { id: 'd', label: 'None' },
        ],
        correctOptionId: 'b',
        hint: 'Look at the default parameter `name="Learner"`.',
        explanation:
          'When called with no arguments, `greet()` uses the default value `"Learner"` and returns `"Hi, Learner"`.',
      },
    ],
  },
  {
    id: 'ch-py-advanced',
    title: 'Python Recursion, OOP & Exceptions',
    categoryId: 'python',
    subjectLabel: 'Python Programming',
    difficulty: 'Hard',
    duration: '15 min',
    xpReward: 110,
    description:
      'Tackle recursive call tracing, classes & objects, and safe try/except error handling.',
    shortDesc: 'Python · Recursion, classes (OOP) & exceptions.',
    questions: [
      {
        id: 'py-a1',
        prompt: 'Why is a base case mandatory in a recursive Python function?',
        codeSnippet: `def countdown(n):\n    if n <= 0:\n        return\n    print(n)\n    countdown(n - 1)`,
        options: [
          { id: 'a', label: 'To stop further recursive calls so it does not hit RecursionError' },
          { id: 'b', label: 'To convert integers into floats automatically' },
          { id: 'c', label: 'Because Python forbids `if` statements inside classes' },
          { id: 'd', label: 'To double execution speed of `for` loops' },
        ],
        correctOptionId: 'a',
        hint: 'Consider what happens if `countdown(n - 1)` never hits a stopping condition.',
        explanation:
          'Without a base case (`n <= 0`), the function calls itself indefinitely until Python raises `RecursionError`.',
      },
      {
        id: 'py-a2',
        prompt: 'In Python OOP, what does `self` inside `class Student:` represent?',
        codeSnippet: `class Student:\n    def __init__(self, name):\n        self.name = name`,
        options: [
          { id: 'a', label: 'A global variable shared by unrelated modules' },
          { id: 'b', label: 'The specific object instance being initialized or called' },
          { id: 'c', label: 'A built-in exception class' },
          { id: 'd', label: 'The total count of classes in the file' },
        ],
        correctOptionId: 'b',
        hint: 'Think of `s1 = Student("Asha")` — which object stores `s1.name`?',
        explanation:
          '`self` refers to the current class instance so attributes like `self.name` belong to that individual object.',
      },
      {
        id: 'py-a3',
        prompt: 'What does this `try / except / finally` block output?',
        codeSnippet: `try:\n    res = 10 // 0\nexcept ZeroDivisionError:\n    print("Cannot divide by zero")\nfinally:\n    print("Done")`,
        options: [
          { id: 'a', label: 'Only "Cannot divide by zero"' },
          { id: 'b', label: 'Only "Done"' },
          { id: 'c', label: '"Cannot divide by zero" followed by "Done"' },
          { id: 'd', label: 'Crashes with an unhandled exception' },
        ],
        correctOptionId: 'c',
        hint: '`except` catches the matching error, and `finally` always runs afterward.',
        explanation:
          '`10 // 0` raises `ZeroDivisionError`, caught by `except` (printing the friendly message), and `finally` executes cleanup ("Done").',
      },
    ],
  },
  {
    id: 'ch-debug',
    title: 'Debug the Code',
    categoryId: 'programming',
    subjectLabel: 'C Programming',
    difficulty: 'Easy',
    duration: '10 min',
    xpReward: 50,
    description: 'Spot off-by-one loop errors and missing semicolons in C snippets.',
    shortDesc: 'C Programming · Spot loop and syntax bugs.',
    questions: [
      {
        id: 'dbg-q1',
        prompt: 'How many times does this C loop print "Hi"?',
        codeSnippet: `for (int i = 0; i <= 3; i++) {\n  printf("Hi\\n");\n}`,
        options: [
          { id: 'a', label: '3 times' },
          { id: 'b', label: '4 times' },
          { id: 'c', label: '2 times' },
          { id: 'd', label: 'Infinite loop' },
        ],
        correctOptionId: 'b',
        hint: 'Count every integer from 0 up to and including 3.',
        explanation:
          'Starting at i = 0 with i <= 3 runs for i = 0, 1, 2, and 3—that is 4 iterations total.',
      },
      {
        id: 'dbg-q2',
        prompt: 'Why does this loop condition cause an unexpected result in C?',
        codeSnippet: `int n = 5;\nif (n = 0) {\n  printf("Zero");\n}`,
        options: [
          { id: 'a', label: 'Uses = (assignment) instead of == (comparison)' },
          { id: 'b', label: 'printf needs two arguments' },
          { id: 'c', label: 'int n cannot hold 5' },
          { id: 'd', label: 'Curly braces are invalid on if' },
        ],
        correctOptionId: 'a',
        hint: 'Check the operator inside the if(...) condition.',
        explanation:
          'Single = assigns 0 to n (evaluating to false) instead of comparing n == 0.',
      },
      {
        id: 'dbg-q3',
        prompt: 'Which index accesses the last element of `int arr[5];`?',
        options: [
          { id: 'a', label: 'arr[5]' },
          { id: 'b', label: 'arr[4]' },
          { id: 'c', label: 'arr[1]' },
          { id: 'd', label: 'arr[-1]' },
        ],
        correctOptionId: 'b',
        hint: 'C arrays use 0-based indexing.',
        explanation:
          'A 5-element array uses indices 0, 1, 2, 3, and 4—so arr[4] is the last valid element.',
      },
    ],
  },
  {
    id: 'ch-pointers',
    title: 'Master the Pointers',
    categoryId: 'programming',
    subjectLabel: 'C Programming',
    difficulty: 'Medium',
    duration: '15 min',
    xpReward: 80,
    description: 'Step through address-of, dereferencing, and swap-by-reference missions.',
    shortDesc: 'C Programming · Dereferencing & swap missions.',
    questions: [
      {
        id: 'ptr-q1',
        prompt: 'What does `&score` evaluate to in C?',
        options: [
          { id: 'a', label: 'The value stored inside score' },
          { id: 'b', label: 'The memory address of score' },
          { id: 'c', label: 'Twice the value of score' },
          { id: 'd', label: 'A copy of score set to 0' },
        ],
        correctOptionId: 'b',
        hint: '& is called the address-of operator.',
        explanation:
          'The unary & operator returns the memory address where the variable score is stored.',
      },
      {
        id: 'ptr-q2',
        prompt: 'What is printed by this pointer snippet?',
        codeSnippet: `int a = 10, b = 20;\nint *p = &a;\n*p = b;\nprintf("%d", a);`,
        options: [
          { id: 'a', label: '10' },
          { id: 'b', label: '20' },
          { id: 'c', label: 'Address of b' },
          { id: 'd', label: '0' },
        ],
        correctOptionId: 'b',
        hint: 'p points to a, and *p = b writes b into what p points to.',
        explanation:
          'Since p holds &a, *p = b copies 20 into a, so printf prints 20.',
      },
      {
        id: 'ptr-q3',
        prompt: 'Why must a `swap(int *x, int *y)` function take pointers in C?',
        options: [
          { id: 'a', label: 'Because C passes regular arguments by value (copies)' },
          { id: 'b', label: 'Because int cannot be used in functions' },
          { id: 'c', label: 'Because pointers run without memory' },
          { id: 'd', label: 'Because swap only works for floats otherwise' },
        ],
        correctOptionId: 'a',
        hint: 'Without pointers, a function only swaps local copies of the arguments.',
        explanation:
          'Passing addresses lets the function modify the caller’s original variables in memory.',
      },
    ],
  },
  {
    id: 'ch-math',
    title: 'Mathematics Speed Round',
    categoryId: 'mathematics',
    subjectLabel: 'Mathematics',
    difficulty: 'Easy',
    duration: '8 min',
    xpReward: 45,
    description: 'Evaluate set unions, modular arithmetic, and matrix determinants.',
    shortDesc: 'Mathematics · Sets and matrix determinants.',
    questions: [
      {
        id: 'math-q1',
        prompt: 'If A = {1, 2, 3} and B = {3, 4}, what is A ∩ B (intersection)?',
        options: [
          { id: 'a', label: '{1, 2, 3, 4}' },
          { id: 'b', label: '{3}' },
          { id: 'c', label: '{1, 2}' },
          { id: 'd', label: '{} (Empty set)' },
        ],
        correctOptionId: 'b',
        hint: 'Intersection keeps only elements present in BOTH sets.',
        explanation: '3 is the only element shared by both A and B, so A ∩ B = {3}.',
      },
      {
        id: 'math-q2',
        prompt: 'What is the determinant of the 2×2 matrix [[3, 2], [1, 4]]?',
        options: [
          { id: 'a', label: '10' },
          { id: 'b', label: '14' },
          { id: 'c', label: '6' },
          { id: 'd', label: '2' },
        ],
        correctOptionId: 'a',
        hint: 'For [[a, b], [c, d]], compute (a × d) - (b × c).',
        explanation: '(3 × 4) - (2 × 1) = 12 - 2 = 10.',
      },
      {
        id: 'math-q3',
        prompt: 'How many subsets does a set with 3 elements have?',
        options: [
          { id: 'a', label: '6' },
          { id: 'b', label: '8' },
          { id: 'c', label: '9' },
          { id: 'd', label: '3' },
        ],
        correctOptionId: 'b',
        hint: 'Each element can either be included or excluded (2 choices per element).',
        explanation: 'The power set of an n-element set has 2^n subsets: 2^3 = 8.',
      },
    ],
  },
  {
    id: 'ch-logic',
    title: 'Logic Detective',
    categoryId: 'logic',
    subjectLabel: 'Logic & Reasoning',
    difficulty: 'Medium',
    duration: '12 min',
    xpReward: 70,
    description: 'Solve boolean gate puzzles and deduce valid conclusions from clues.',
    shortDesc: 'Logic & Reasoning · Boolean gates & deduction.',
    questions: [
      {
        id: 'log-q1',
        prompt: 'For inputs A = 1 and B = 0, what is the output of `(A AND B) OR (NOT B)`?',
        options: [
          { id: 'a', label: '0' },
          { id: 'b', label: '1' },
          { id: 'c', label: 'Undefined' },
          { id: 'd', label: '2' },
        ],
        correctOptionId: 'b',
        hint: 'Evaluate (1 AND 0) first, then (NOT 0), then combine with OR.',
        explanation: '(1 AND 0) = 0, (NOT 0) = 1, and (0 OR 1) = 1.',
      },
      {
        id: 'log-q2',
        prompt: 'By De Morgan’s Law, `NOT (P AND Q)` is logically equivalent to:',
        options: [
          { id: 'a', label: '(NOT P) AND (NOT Q)' },
          { id: 'b', label: '(NOT P) OR (NOT Q)' },
          { id: 'c', label: 'P OR Q' },
          { id: 'd', label: 'P AND (NOT Q)' },
        ],
        correctOptionId: 'b',
        hint: 'Negating an AND flips it to an OR of the negated parts.',
        explanation:
          'NOT (P AND Q) ≡ (NOT P) OR (NOT Q): if both aren’t true together, at least one must be false.',
      },
      {
        id: 'log-q3',
        prompt: 'Which gate outputs 1 ONLY when its two inputs are different?',
        options: [
          { id: 'a', label: 'AND' },
          { id: 'b', label: 'OR' },
          { id: 'c', label: 'XOR' },
          { id: 'd', label: 'NAND' },
        ],
        correctOptionId: 'c',
        hint: 'Think "exclusive OR".',
        explanation:
          'XOR outputs 1 when one input is 1 and the other is 0, and 0 when both inputs match.',
      },
    ],
  },
  {
    id: 'ch-dsa',
    title: 'Data Structures Quest',
    categoryId: 'computer-science',
    subjectLabel: 'Computer Science',
    difficulty: 'Hard',
    duration: '20 min',
    xpReward: 120,
    description: 'Navigate stacks, queues, and linked list pointer reversals step by step.',
    shortDesc: 'Computer Science · Stacks, queues & linked lists.',
    questions: [
      {
        id: 'dsa-q1',
        prompt: 'You push 10, push 20, pop once, then push 30 onto an empty stack. What is at the top?',
        options: [
          { id: 'a', label: '10' },
          { id: 'b', label: '20' },
          { id: 'c', label: '30' },
          { id: 'd', label: 'Stack is empty' },
        ],
        correctOptionId: 'c',
        hint: 'A stack follows LIFO (Last In, First Out).',
        explanation:
          'Push 10 -> [10], Push 20 -> [10, 20], Pop -> [10], Push 30 -> [10, 30]. Top is 30.',
      },
      {
        id: 'dsa-q2',
        prompt: 'Which data structure follows FIFO (First In, First Out)?',
        options: [
          { id: 'a', label: 'Stack' },
          { id: 'b', label: 'Queue' },
          { id: 'c', label: 'Binary Tree' },
          { id: 'd', label: 'Hash Table' },
        ],
        correctOptionId: 'b',
        hint: 'Think of a line at a ticket counter.',
        explanation:
          'A queue removes elements in the exact order they arrived (First In, First Out).',
      },
      {
        id: 'dsa-q3',
        prompt: 'What is the time complexity to access `arr[i]` by index in a contiguous array?',
        options: [
          { id: 'a', label: 'O(1)' },
          { id: 'b', label: 'O(log n)' },
          { id: 'c', label: 'O(n)' },
          { id: 'd', label: 'O(n²)' },
        ],
        correctOptionId: 'a',
        hint: 'The address is computed directly as base + i × element_size.',
        explanation:
          'Direct index arithmetic gives constant-time O(1) random access in arrays.',
      },
    ],
  },
  {
    id: 'ch-science',
    title: 'Science Explorer',
    categoryId: 'science',
    subjectLabel: 'Applied Science',
    difficulty: 'Easy',
    duration: '10 min',
    xpReward: 50,
    description: 'Connect basic circuit laws and digital hardware to everyday devices.',
    shortDesc: 'Applied Science · Circuits & digital hardware.',
    questions: [
      {
        id: 'sci-q1',
        prompt: 'In binary (base 2), what decimal value does `1010` represent?',
        options: [
          { id: 'a', label: '8' },
          { id: 'b', label: '10' },
          { id: 'c', label: '12' },
          { id: 'd', label: '6' },
        ],
        correctOptionId: 'b',
        hint: 'Place values from left to right are 8, 4, 2, 1.',
        explanation: '(1×8) + (0×4) + (1×2) + (0×1) = 8 + 2 = 10.',
      },
      {
        id: 'sci-q2',
        prompt: 'Which component holds the instruction currently being executed by the CPU?',
        options: [
          { id: 'a', label: 'Hard Disk Drive' },
          { id: 'b', label: 'Instruction Register (IR)' },
          { id: 'c', label: 'Power Supply Unit' },
          { id: 'd', label: 'Cooling Fan' },
        ],
        correctOptionId: 'b',
        hint: 'Look for the fast internal CPU register named after instructions.',
        explanation:
          'During the fetch-decode-execute cycle, the fetched instruction is placed in the Instruction Register.',
      },
      {
        id: 'sci-q3',
        prompt: 'How many bits make 1 byte?',
        options: [
          { id: 'a', label: '4 bits' },
          { id: 'b', label: '8 bits' },
          { id: 'c', label: '16 bits' },
          { id: 'd', label: '32 bits' },
        ],
        correctOptionId: 'b',
        hint: 'A nibble is 4 bits; a byte is twice a nibble.',
        explanation: 'One standard byte consists of 8 binary bits (capable of 256 values).',
      },
    ],
  },
  {
    id: 'ch-biology',
    title: 'Cellular Biology Essentials',
    categoryId: 'science',
    subjectLabel: 'Biology',
    difficulty: 'Easy',
    duration: '10 min',
    xpReward: 65,
    description: 'Check your grasp of cell organelles, osmosis, enzymes, and DNA transcription.',
    shortDesc: 'Biology · Cells, osmosis & DNA basics.',
    questions: [
      {
        id: 'bio-q1',
        prompt: 'Which organelle produces most of the cell’s usable ATP energy through aerobic respiration?',
        options: [
          { id: 'a', label: 'Golgi apparatus' },
          { id: 'b', label: 'Mitochondrion' },
          { id: 'c', label: 'Ribosome' },
          { id: 'd', label: 'Lysosome' },
        ],
        correctOptionId: 'b',
        hint: 'Often called the powerhouse of eukaryotic cells.',
        explanation: 'Mitochondria carry out oxidative phosphorylation to generate ATP.',
      },
      {
        id: 'bio-q2',
        prompt: 'During osmosis across a semipermeable membrane, water molecules move:',
        options: [
          { id: 'a', label: 'From higher solute concentration to lower solute concentration' },
          { id: 'b', label: 'From lower solute concentration to higher solute concentration' },
          { id: 'c', label: 'Only when ATP is hydrolyzed' },
          { id: 'd', label: 'Only out of plant cells' },
        ],
        correctOptionId: 'b',
        hint: 'Water diffuses toward the side that has less free water (more dissolved solute).',
        explanation: 'Water moves passively down its own water-potential gradient toward higher solute concentration.',
      },
      {
        id: 'bio-q3',
        prompt: 'In mRNA synthesized from DNA template `ATC`, which RNA base pairs with DNA `A`?',
        options: [
          { id: 'a', label: 'Thymine (T)' },
          { id: 'b', label: 'Uracil (U)' },
          { id: 'c', label: 'Cytosine (C)' },
          { id: 'd', label: 'Guanine (G)' },
        ],
        correctOptionId: 'b',
        hint: 'RNA uses Uracil in place of Thymine.',
        explanation: 'During transcription, DNA adenine (A) pairs with RNA uracil (U).',
      },
    ],
  },
  {
    id: 'ch-accounting',
    title: 'Accounting Equation & Ledgers',
    categoryId: 'business',
    subjectLabel: 'Accounting',
    difficulty: 'Medium',
    duration: '10 min',
    xpReward: 65,
    description: 'Apply Assets = Liabilities + Equity, debits/credits, and liquidity ratios.',
    shortDesc: 'Accounting · Equation, debits & ratios.',
    questions: [
      {
        id: 'acc-q1',
        prompt: 'In the fundamental accounting equation, Assets always equal:',
        options: [
          { id: 'a', label: 'Revenue - Expenses' },
          { id: 'b', label: 'Liabilities + Owner’s Equity' },
          { id: 'c', label: 'Cash + Inventory' },
          { id: 'd', label: 'Liabilities - Equity' },
        ],
        correctOptionId: 'b',
        hint: 'Every resource owned is funded either by creditors or owners.',
        explanation: 'The balance sheet balances because Assets = Liabilities + Equity.',
      },
      {
        id: 'acc-q2',
        prompt: 'When a business buys supplies for $300 in cash, which entry keeps both sides balanced?',
        options: [
          { id: 'a', label: 'Debit Supplies $300, Credit Cash $300' },
          { id: 'b', label: 'Debit Cash $300, Credit Equity $300' },
          { id: 'c', label: 'Debit Liabilities $300, Credit Supplies $300' },
          { id: 'd', label: 'Credit Supplies $300, Credit Cash $300' },
        ],
        correctOptionId: 'a',
        hint: 'Both Supplies and Cash are asset accounts; one increases and one decreases.',
        explanation: 'Assets increase with a debit (Supplies) and decrease with a credit (Cash).',
      },
      {
        id: 'acc-q3',
        prompt: 'Which financial ratio is calculated as `Current Assets ÷ Current Liabilities`?',
        options: [
          { id: 'a', label: 'Gross Profit Margin' },
          { id: 'b', label: 'Current Ratio' },
          { id: 'c', label: 'Debt-to-Equity Ratio' },
          { id: 'd', label: 'Return on Assets' },
        ],
        correctOptionId: 'b',
        hint: 'It measures short-term liquidity with "Current" in its name.',
        explanation: 'Current Ratio compares short-term assets available against obligations due within a year.',
      },
    ],
  },
];

export const GAME_ACHIEVEMENT_DEFS: GameAchievementDef[] = [
  {
    id: 'ach-first',
    title: 'First Challenge',
    shortTitle: 'First Challenge',
    description: 'Complete your first featured learning challenge.',
  },
  {
    id: 'ach-daily',
    title: 'Quick Thinker',
    shortTitle: 'Quick Thinker',
    description: "Solve Today's Brain Booster correctly.",
  },
  {
    id: 'ach-debug',
    title: 'Debugging Hero',
    shortTitle: 'Debugging Hero',
    description: 'Complete Debug the Code or Master the Pointers.',
  },
  {
    id: 'ach-streak',
    title: '5-Day Learning Streak',
    shortTitle: '5-Day Streak',
    description: 'Practiced steadily for 5 days.',
  },
  {
    id: 'ach-explorer',
    title: 'Knowledge Explorer',
    shortTitle: 'Knowledge Explorer',
    description: 'Explore all challenge categories.',
  },
];

export const STUDY_CIRCLE_DEMO = [
  { id: 'sc-1', name: 'Meera K.', xp: 1420 },
  { id: 'sc-3', name: 'Rohan P.', xp: 1180 },
];
