import type {
  EducationLevel,
  GameCategoryId,
  LearnExplorerCategoryId,
  StudentProfile,
} from '../types/learning';

export const EDUCATION_LEVEL_OPTIONS: EducationLevel[] = [
  'School',
  'College / University',
  'Diploma / Vocational',
  'Self-Learner',
];

export const POPULAR_SUBJECT_CHOICES: string[] = [
  'Python',
  'Mathematics',
  'C Programming',
  'Biology',
  'Accounting',
  'Data Structures',
  'Web Development',
  'Computer Fundamentals',
  'SQL',
  'Java',
  'Physics',
  'Chemistry',
];

export interface RelatedSubjectSuggestion {
  name: string;
  reason: string;
  learnCategoryId: LearnExplorerCategoryId;
}

export interface SubjectSyllabusUnit {
  id: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  title: string;
  explanation: string;
  practicalExample: string;
  practiceExercise: string;
}

export interface SubjectLearningPlan {
  subject: string;
  learnCategoryId: LearnExplorerCategoryId;
  gameCategoryId: GameCategoryId | null;
  overview: string;
  units: SubjectSyllabusUnit[];
}

export function normalizeSubjectKey(raw: string): string {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (clean === 'python' || clean === 'python programming') return 'python';
  if (clean === 'c' || clean === 'c programming' || clean === 'c language') {
    return 'c-programming';
  }
  if (clean === 'math' || clean === 'maths' || clean === 'mathematics') {
    return 'mathematics';
  }
  if (clean === 'biology' || clean === 'bio' || clean === 'life sciences') {
    return 'biology';
  }
  if (clean === 'accounting' || clean === 'accounts' || clean === 'accountancy') {
    return 'accounting';
  }
  if (clean === 'data structures' || clean === 'dsa' || clean === 'data structures & algorithms') {
    return 'data-structures';
  }
  if (
    clean === 'web development' ||
    clean === 'web dev' ||
    clean === 'html css js' ||
    clean === 'javascript'
  ) {
    return 'web-development';
  }
  if (clean === 'computer fundamentals' || clean === 'computer science') {
    return 'computer-fundamentals';
  }
  if (clean === 'sql' || clean === 'databases' || clean === 'dbms') {
    return 'sql';
  }
  if (clean === 'java' || clean === 'java programming') return 'java';
  if (clean === 'physics') return 'physics';
  if (clean === 'chemistry') return 'chemistry';
  return clean;
}

export function subjectsMatch(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const keyA = normalizeSubjectKey(a);
  const keyB = normalizeSubjectKey(b);
  if (!keyA || !keyB) return false;
  if (keyA === keyB) return true;

  // Match clear label extensions like "Python" <-> "Python Basics"
  const rawA = a.trim().toLowerCase();
  const rawB = b.trim().toLowerCase();
  if (keyA === 'python' && rawB.includes('python')) return true;
  if (keyB === 'python' && rawA.includes('python')) return true;
  if (keyA === 'biology' && rawB.includes('biology')) return true;
  if (keyB === 'biology' && rawA.includes('biology')) return true;
  if (keyA === 'accounting' && rawB.includes('account')) return true;
  if (keyB === 'accounting' && rawA.includes('account')) return true;
  if (keyA === 'mathematics' && rawB.includes('math')) return true;
  if (keyB === 'mathematics' && rawA.includes('math')) return true;
  if (keyA === 'data-structures' && (rawB.includes('data structure') || rawB.includes('algorithm'))) {
    return true;
  }
  if (keyB === 'data-structures' && (rawA.includes('data structure') || rawA.includes('algorithm'))) {
    return true;
  }
  if (keyA === 'web-development' && (rawB.includes('web') || rawB.includes('javascript') || rawB.includes('html'))) {
    return true;
  }
  if (keyB === 'web-development' && (rawA.includes('web') || rawA.includes('javascript') || rawA.includes('html'))) {
    return true;
  }
  return false;
}

export function formatCanonicalSubjectLabel(subject: string): string {
  const trimmed = subject.trim();
  if (!trimmed) return '';
  const key = normalizeSubjectKey(trimmed);
  switch (key) {
    case 'python':
      return trimmed.toLowerCase() === 'python programming'
        ? 'Python Programming'
        : 'Python';
    case 'c-programming':
      return 'C Programming';
    case 'mathematics':
      return 'Mathematics';
    case 'biology':
      return 'Biology';
    case 'accounting':
      return 'Accounting';
    case 'data-structures':
      return 'Data Structures';
    case 'web-development':
      return 'Web Development';
    case 'computer-fundamentals':
      return 'Computer Fundamentals';
    case 'sql':
      return 'SQL';
    case 'java':
      return 'Java';
    case 'physics':
      return 'Physics';
    case 'chemistry':
      return 'Chemistry';
    default:
      return trimmed;
  }
}

export function mapSubjectToLearnCategory(subject: string): LearnExplorerCategoryId {
  const key = normalizeSubjectKey(subject);
  if (key === 'python' || key === 'c-programming' || key === 'java' || key === 'sql') {
    return 'programming';
  }
  if (key === 'data-structures' || key === 'computer-fundamentals') {
    return 'computer-science';
  }
  if (key === 'mathematics') {
    return 'mathematics';
  }
  if (key === 'biology' || key === 'physics' || key === 'chemistry') {
    return 'science';
  }
  if (key === 'accounting') {
    return 'business-finance';
  }
  if (key === 'web-development') {
    return 'creative-skills';
  }
  const lower = subject.toLowerCase();
  if (/(finance|econom|business|market|commerce|tax|audit)/.test(lower)) {
    return 'business-finance';
  }
  if (/(english|hindi|gujarati|writing|grammar|literature|language)/.test(lower)) {
    return 'languages';
  }
  if (/(exam|aptitude|upsc|jee|neet|gate|cat)/.test(lower)) {
    return 'competitive-exams';
  }
  if (/(bio|chem|phys|enviro|anatomy|botany|zoology)/.test(lower)) {
    return 'science';
  }
  if (/(math|calc|algebra|stat|geometry|trig)/.test(lower)) {
    return 'mathematics';
  }
  return 'programming';
}

export function mapSubjectToGameCategory(
  subject: string
): GameCategoryId | null {
  const key = normalizeSubjectKey(subject);
  if (key === 'python') return 'python';
  if (key === 'c-programming') return 'programming';
  if (key === 'mathematics') return 'mathematics';
  if (key === 'data-structures' || key === 'computer-fundamentals') {
    return 'computer-science';
  }
  if (key === 'biology' || key === 'physics' || key === 'chemistry') {
    return 'science';
  }
  if (key === 'accounting') return 'business';
  return null;
}

const RELATED_MAP: Record<string, RelatedSubjectSuggestion[]> = {
  python: [
    {
      name: 'C Programming',
      reason: 'Strengthens memory layout, pointers, and low-level execution intuition.',
      learnCategoryId: 'programming',
    },
    {
      name: 'Java',
      reason: 'Reinforces strong static typing and object-oriented architecture.',
      learnCategoryId: 'programming',
    },
    {
      name: 'JavaScript',
      reason: 'Pairs Python backends cleanly with interactive browser frontends.',
      learnCategoryId: 'creative-skills',
    },
    {
      name: 'Data Structures',
      reason: 'Builds algorithmic problem-solving speed with trees, stacks, and graphs.',
      learnCategoryId: 'computer-science',
    },
    {
      name: 'SQL',
      reason: 'Essential for querying and persisting structured data in Python apps.',
      learnCategoryId: 'programming',
    },
    {
      name: 'Web Development',
      reason: 'Turn Python logic into full web APIs and user-facing applications.',
      learnCategoryId: 'creative-skills',
    },
    {
      name: 'Automation',
      reason: 'Apply Python scripts to file workflows, reports, and repetitive tasks.',
      learnCategoryId: 'programming',
    },
  ],
  'c-programming': [
    {
      name: 'Data Structures',
      reason: 'Directly applies pointers and structs to linked lists, stacks, and trees.',
      learnCategoryId: 'computer-science',
    },
    {
      name: 'Python',
      reason: 'Great high-level companion for rapid prototyping and scripting.',
      learnCategoryId: 'programming',
    },
    {
      name: 'Computer Fundamentals',
      reason: 'Connects C compilation and memory to CPU architecture and binary.',
      learnCategoryId: 'computer-science',
    },
    {
      name: 'SQL',
      reason: 'Adds structured database storage alongside systems programming.',
      learnCategoryId: 'programming',
    },
  ],
  mathematics: [
    {
      name: 'Statistics',
      reason: 'Applies algebra and probability to real-world data interpretation.',
      learnCategoryId: 'mathematics',
    },
    {
      name: 'Python',
      reason: 'Compute, plot, and test formulas programmatically.',
      learnCategoryId: 'programming',
    },
    {
      name: 'Physics',
      reason: 'Uses calculus, vectors, and equations to model physical systems.',
      learnCategoryId: 'science',
    },
    {
      name: 'Data Structures',
      reason: 'Applies discrete logic, sets, and recurrence relations.',
      learnCategoryId: 'computer-science',
    },
    {
      name: 'Accounting',
      reason: 'Transfers quantitative rigor into balance sheets and financial ratios.',
      learnCategoryId: 'business-finance',
    },
  ],
  biology: [
    {
      name: 'Chemistry',
      reason: 'Explains cellular reactions, enzymes, pH, and molecular bonding.',
      learnCategoryId: 'science',
    },
    {
      name: 'Biochemistry',
      reason: 'Bridges organic molecules directly with metabolism and DNA.',
      learnCategoryId: 'science',
    },
    {
      name: 'Statistics',
      reason: 'Helps design experiments and interpret biological sample results.',
      learnCategoryId: 'mathematics',
    },
    {
      name: 'Environmental Science',
      reason: 'Connects ecosystems, biodiversity, and conservation biology.',
      learnCategoryId: 'science',
    },
  ],
  accounting: [
    {
      name: 'Business Economics',
      reason: 'Explains pricing, demand elasticity, and market forces behind numbers.',
      learnCategoryId: 'business-finance',
    },
    {
      name: 'Mathematics',
      reason: 'Sharpens compounding, ratios, depreciation, and variance math.',
      learnCategoryId: 'mathematics',
    },
    {
      name: 'SQL',
      reason: 'Queries ledger tables and financial records directly from databases.',
      learnCategoryId: 'programming',
    },
    {
      name: 'Financial Literacy',
      reason: 'Builds cash-flow, budgeting, and balance-sheet interpretation skills.',
      learnCategoryId: 'business-finance',
    },
  ],
};

export function getRelatedSubjectSuggestions(
  mainSubject?: string | null,
  enrolledSubjects: string[] = []
): RelatedSubjectSuggestion[] {
  if (!mainSubject || !mainSubject.trim()) return [];
  const key = normalizeSubjectKey(mainSubject);
  const candidates: RelatedSubjectSuggestion[] = RELATED_MAP[key] ?? [
    {
      name: 'Mathematics',
      reason: `Builds quantitative and analytical confidence alongside ${mainSubject.trim()}.`,
      learnCategoryId: 'mathematics',
    },
    {
      name: 'Python',
      reason: `Useful for automating notes, calculations, or analysis in ${mainSubject.trim()}.`,
      learnCategoryId: 'programming',
    },
    {
      name: 'Technical Writing',
      reason: 'Helps summarize complex concepts into crisp revision notes.',
      learnCategoryId: 'languages',
    },
    {
      name: 'Critical Reasoning',
      reason: 'Strengthens structured problem breakdown and exam accuracy.',
      learnCategoryId: 'competitive-exams',
    },
  ];

  const excluded = [mainSubject, ...enrolledSubjects];
  return candidates
    .filter((sug) => !excluded.some((item) => subjectsMatch(item, sug.name)))
    .slice(0, 6);
}

const SUBJECT_PLANS: Record<string, Omit<SubjectLearningPlan, 'subject'>> = {
  python: {
    learnCategoryId: 'programming',
    gameCategoryId: 'python',
    overview:
      'Step-by-step progression from variables and Python loops to data structures, functions, OOP, and exception handling.',
    units: [
      {
        id: 'py-u1',
        level: 'Beginner',
        title: 'Variables, Types, Conditionals & Python Loops',
        explanation:
          'Learn dynamic typing (`int`, `float`, `str`, `bool`), `if / elif / else` branching, and clean `for` / `while` iteration using `range()`.',
        practicalExample:
          '`for i in range(1, 6): print(i * i)` prints squares 1, 4, 9, 16, 25 cleanly without manual index counters.',
        practiceExercise:
          'Write a Python loop that sums all even numbers between 1 and 20 and prints the total.',
      },
      {
        id: 'py-u2',
        level: 'Intermediate',
        title: 'Strings, Lists, Tuples, Sets, Dictionaries & Functions',
        explanation:
          'Organize data with slicing, key-value dictionaries, unique sets, and reusable `def` functions with return values.',
        practicalExample:
          '`def count_words(text): return len(text.split())` converts a string into a token count.',
        practiceExercise:
          'Create a dictionary mapping 3 subjects to scores, then write a function that returns the highest-scoring subject.',
      },
      {
        id: 'py-u3',
        level: 'Advanced',
        title: 'Recursion, Object-Oriented Programming & Exceptions',
        explanation:
          'Solve nested problems cleanly using base-case recursion, design reusable `class` models with `__init__`, and guard failures using `try / except / finally`.',
        practicalExample:
          '`try: val = int(user_text) except ValueError: print("Enter digits only")` prevents crashes on bad input.',
        practiceExercise:
          'Build a small `BankAccount` class that raises a friendly message when withdrawal exceeds balance.',
      },
    ],
  },
  mathematics: {
    learnCategoryId: 'mathematics',
    gameCategoryId: 'mathematics',
    overview:
      'Build conceptual clarity across foundational arithmetic/algebra, sets & matrices, and analytical reasoning.',
    units: [
      {
        id: 'math-u1',
        level: 'Beginner',
        title: 'Sets, Relations & Number Logic',
        explanation:
          'Master union, intersection, complements, Venn diagrams, and modular arithmetic step by step.',
        practicalExample:
          'If A = {1, 2, 3} and B = {3, 4}, A ∩ B = {3} and |P(A)| = 2³ = 8 subsets.',
        practiceExercise:
          'List all subsets of {2, 5, 9} and verify the formula 2^n.',
      },
      {
        id: 'math-u2',
        level: 'Intermediate',
        title: 'Matrices, Determinants & Linear Systems',
        explanation:
          'Compute matrix addition, multiplication, transpose, and 2×2 / 3×3 determinants to solve simultaneous equations.',
        practicalExample:
          'For [[3, 2], [1, 4]], det = (3 × 4) - (2 × 1) = 10.',
        practiceExercise:
          'Compute the inverse of a 2×2 matrix where ad - bc ≠ 0 and multiply it back by the original.',
      },
      {
        id: 'math-u3',
        level: 'Advanced',
        title: 'Functions, Limits & Applied Probability',
        explanation:
          'Connect graphs, rates of change, permutations, combinations, and conditional probability cleanly.',
        practicalExample:
          'Bayes reasoning updates event probability cleanly as new evidence arrives.',
        practiceExercise:
          'Solve 3 multi-step probability problems and check edge cases (0 and 1 bounds).',
      },
    ],
  },
  biology: {
    learnCategoryId: 'science',
    gameCategoryId: 'science',
    overview:
      'Structured study path covering cellular organization, genetics & physiology, and ecological systems.',
    units: [
      {
        id: 'bio-u1',
        level: 'Beginner',
        title: 'Cell Structure, Organelles & Membrane Transport',
        explanation:
          'Understand prokaryotic vs eukaryotic cells, mitochondria, chloroplasts, diffusion, osmosis, and active transport.',
        practicalExample:
          'Red blood cells swell in pure water because water enters down the osmotic gradient.',
        practiceExercise:
          'Compare diffusion and active transport using a 3-row table (energy required, direction, membrane protein).',
      },
      {
        id: 'bio-u2',
        level: 'Intermediate',
        title: 'Enzymes, Photosynthesis & Cellular Respiration',
        explanation:
          'Trace ATP production through glycolysis, the Krebs cycle, and light/Calvin reactions alongside enzyme specificity.',
        practicalExample:
          'High fever alters an enzyme active site shape, slowing biochemical catalysis (denaturation).',
        practiceExercise:
          'Trace input and output molecules for aerobic respiration vs photosynthesis.',
      },
      {
        id: 'bio-u3',
        level: 'Advanced',
        title: 'DNA Replication, Gene Expression & Inheritance',
        explanation:
          'Follow DNA -> mRNA -> protein translation, Mendelian ratios, and feedback regulation in living organisms.',
        practicalExample:
          'Base pairing rules (A-T/U, G-C) preserve genetic code fidelity during transcription.',
        practiceExercise:
          'Transcribe the DNA template strand TAC-GGC-ATT into its mRNA sequence.',
      },
    ],
  },
  accounting: {
    learnCategoryId: 'business-finance',
    gameCategoryId: 'business',
    overview:
      'Clear progression from double-entry fundamentals and journal posting to financial statements and ratio analysis.',
    units: [
      {
        id: 'acc-u1',
        level: 'Beginner',
        title: 'Accounting Equation & Double-Entry Rules',
        explanation:
          'Anchor every transaction around Assets = Liabilities + Equity, with clear debit and credit rules.',
        practicalExample:
          'Purchasing equipment for $500 cash increases Equipment (+Asset) and decreases Cash (-Asset) equally.',
        practiceExercise:
          'Record 4 sample starter transactions and verify that Assets still equal Liabilities + Equity.',
      },
      {
        id: 'acc-u2',
        level: 'Intermediate',
        title: 'Ledgers, Trial Balance & Adjusting Entries',
        explanation:
          'Post journal entries into T-accounts, prepare a trial balance, and handle accruals, prepayments, and depreciation.',
        practicalExample:
          'Straight-line depreciation spreads an asset cost evenly across its useful life.',
        practiceExercise:
          'Prepare an adjusted trial balance given one prepaid rent adjustment and accrued salaries.',
      },
      {
        id: 'acc-u3',
        level: 'Advanced',
        title: 'Income Statement, Balance Sheet & Cash Flow Ratios',
        explanation:
          'Connect net profit to retained earnings and evaluate liquidity, solvency, and operating margins.',
        practicalExample:
          'Current Ratio = Current Assets / Current Liabilities measures short-term obligation readiness.',
        practiceExercise:
          'Calculate gross margin and current ratio from a sample 6-line financial summary.',
      },
    ],
  },
  'c-programming': {
    learnCategoryId: 'programming',
    gameCategoryId: 'programming',
    overview:
      'Build from C syntax, control flow, and arrays to pointers, functions, structures, and dynamic memory.',
    units: [
      {
        id: 'c-u1',
        level: 'Beginner',
        title: 'C Syntax, Data Types, Loops & Arrays',
        explanation:
          'Trace variable sizes, `printf`/`scanf`, `for`/`while` loops, and zero-indexed arrays safely.',
        practicalExample:
          '`for (int i = 0; i < n; i++)` processes array elements from `0` to `n - 1`.',
        practiceExercise:
          'Write a C loop that finds the maximum integer in a 5-element array.',
      },
      {
        id: 'c-u2',
        level: 'Intermediate',
        title: 'Functions, Strings & Pointer Basics',
        explanation:
          'Distinguish values from memory addresses using `&` (address-of) and `*` (dereference) cleanly.',
        practicalExample:
          '`void swap(int *a, int *b)` modifies the caller variables directly through addresses.',
        practiceExercise:
          'Trace `int x = 10; int *p = &x; *p += 5;` and explain the final value of `x`.',
      },
      {
        id: 'c-u3',
        level: 'Advanced',
        title: 'Structures, File I/O & Dynamic Memory (`malloc`)',
        explanation:
          'Manage heap allocation with `malloc`/`free`, design `struct` records, and avoid leaks or dangling pointers.',
        practicalExample:
          'Always pair `int *buf = malloc(n * sizeof(int));` with `NULL` checks and `free(buf);`.',
        practiceExercise:
          'Define a `struct Book` and write a helper that prints all books stored in an array of structs.',
      },
    ],
  },
};

export function getSubjectLearningPlan(subjectName: string): SubjectLearningPlan {
  const cleanName = formatCanonicalSubjectLabel(subjectName) || 'Your Subject';
  const key = normalizeSubjectKey(cleanName);
  const preset = SUBJECT_PLANS[key];
  if (preset) {
    return { subject: cleanName, ...preset };
  }

  return {
    subject: cleanName,
    learnCategoryId: mapSubjectToLearnCategory(cleanName),
    gameCategoryId: mapSubjectToGameCategory(cleanName),
    overview: `Structured beginner-to-advanced study plan tailored to ${cleanName}.`,
    units: [
      {
        id: `${key || 'custom'}-u1`,
        level: 'Beginner',
        title: `Core Foundations & Terminology in ${cleanName}`,
        explanation: `Master the essential vocabulary, core principles, and foundational mental models used throughout ${cleanName}.`,
        practicalExample: `Work through one small worked example in ${cleanName} from inputs to conclusion in plain steps.`,
        practiceExercise: `Ask Sage AI Teacher in Concept Mode to summarize 5 foundational concepts in ${cleanName}.`,
      },
      {
        id: `${key || 'custom'}-u2`,
        level: 'Intermediate',
        title: `Problem Solving & Applied Methods in ${cleanName}`,
        explanation: `Connect core principles to multi-step exercises, comparisons, and structured workflows in ${cleanName}.`,
        practicalExample: `Break a realistic ${cleanName} problem into inputs, rules, edge cases, and verification.`,
        practiceExercise: `Switch Sage to Socratic Mode or Quiz Mode and solve 3 practice questions on ${cleanName}.`,
      },
      {
        id: `${key || 'custom'}-u3`,
        level: 'Advanced',
        title: `Synthesis, Revision & Study Notes for ${cleanName}`,
        explanation: `Upload your own PDFs or write personal summary notes in Study Locker to test mastery and catch blind spots.`,
        practicalExample: `Create a one-page cheat sheet in Study Locker and quiz yourself with grounded page citations.`,
        practiceExercise: `Complete an open-ended explanation or mock test covering real ${cleanName} scenarios.`,
      },
    ],
  };
}

export function getProfileActiveSubjects(
  profile: StudentProfile,
  startedSubjects: string[] = []
): Array<{ name: string; role: 'main' | 'selected' | 'started' }> {
  const result: Array<{ name: string; role: 'main' | 'selected' | 'started' }> = [];
  const pushUnique = (name: string, role: 'main' | 'selected' | 'started') => {
    const clean = name.trim();
    if (!clean) return;
    if (result.some((item) => subjectsMatch(item.name, clean))) return;
    result.push({ name: clean, role });
  };

  if (profile.mainSubject?.trim()) {
    pushUnique(profile.mainSubject, 'main');
  }
  for (const subj of profile.selectedSubjects ?? []) {
    pushUnique(subj, 'selected');
  }
  for (const started of startedSubjects) {
    pushUnique(started, 'started');
  }
  return result;
}
