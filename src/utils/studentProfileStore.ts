import { STUDENT_PROFILE } from '../data/mockData';
import type {
  EducationLevel,
  ProfileAvatarId,
  StudentProfile,
  TeachingLanguage,
} from '../types/learning';
import { EDUCATION_LEVEL_OPTIONS } from './subjectCatalog';
import { scopedGetItem, scopedRemoveItem, scopedSetItem } from './userStorage';

export const STUDENT_PROFILE_STORAGE_KEY = 'uale_student_profile_v1';

export const PROFILE_AVATARS: Array<{
  id: ProfileAvatarId;
  label: string;
}> = [
  { id: 'initials', label: 'Initials' },
  { id: 'scholar', label: 'Scholar' },
  { id: 'coder', label: 'Coder' },
  { id: 'explorer', label: 'Explorer' },
  { id: 'scientist', label: 'Scientist' },
  { id: 'mentor', label: 'Mentor' },
];

export const SEMESTER_OPTIONS = [
  '',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
  'Year 1',
  'Year 2',
  'Year 3',
  'Self-Paced',
];

const VALID_AVATAR_IDS = new Set<ProfileAvatarId>([
  'initials',
  'scholar',
  'coder',
  'explorer',
  'scientist',
  'mentor',
]);

const VALID_LANGUAGES = new Set<TeachingLanguage>([
  'English',
  'हिंदी',
  'ગુજરાતી',
]);

export function computeInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getShortSemesterLabel(
  semester: string,
  fallbackSubject?: string
): string {
  const trimmed = semester.trim();
  if (!trimmed) {
    return fallbackSubject?.trim() ? fallbackSubject.trim().slice(0, 12) : 'Personal';
  }
  const match = trimmed.match(/^semester\s+(\d+)$/i);
  if (match) return `Sem ${match[1]}`;
  if (trimmed.length <= 12) return trimmed;
  return `${trimmed.slice(0, 11)}…`;
}

export function formatCourseBranch(profile: StudentProfile): string {
  const course = (profile.course || '').trim();
  const branch = (profile.branch || '').trim();
  if (course && branch) return `${course} · ${branch}`;
  return course || branch;
}

export function formatAcademicSummary(profile: StudentProfile): string {
  const parts = [
    profile.educationLevel?.trim(),
    formatCourseBranch(profile),
    profile.semester?.trim(),
  ].filter((part): part is string => Boolean(part));

  if (parts.length > 0) return parts.join(' · ');
  if (profile.mainSubject?.trim()) return `Main Subject: ${profile.mainSubject.trim()}`;
  return 'Personal Learning Workspace';
}

export function loadStudentProfile(uid?: string | null): StudentProfile {
  try {
    const raw = scopedGetItem(STUDENT_PROFILE_STORAGE_KEY, uid);
    if (!raw) return STUDENT_PROFILE;

    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    if (!parsed || typeof parsed !== 'object') return STUDENT_PROFILE;

    const name =
      typeof parsed.name === 'string' && parsed.name.trim().length >= 2
        ? parsed.name.trim().slice(0, 60)
        : STUDENT_PROFILE.name;
    const educationLevel: EducationLevel | undefined =
      parsed.educationLevel && EDUCATION_LEVEL_OPTIONS.includes(parsed.educationLevel)
        ? parsed.educationLevel
        : undefined;
    const college =
      typeof parsed.college === 'string' &&
      parsed.college.trim() !== 'My Workspace'
        ? parsed.college.trim().slice(0, 80)
        : '';
    const course =
      typeof parsed.course === 'string'
        ? parsed.course.trim().slice(0, 40)
        : '';
    const branch =
      typeof parsed.branch === 'string'
        ? parsed.branch.trim().slice(0, 60)
        : '';
    const semester =
      typeof parsed.semester === 'string'
        ? parsed.semester.trim().slice(0, 30)
        : '';
    const mainSubject =
      typeof parsed.mainSubject === 'string'
        ? parsed.mainSubject.trim().slice(0, 60)
        : '';
    const selectedSubjects = Array.isArray(parsed.selectedSubjects)
      ? parsed.selectedSubjects
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, 60))
          .slice(0, 12)
      : [];
    const avatarId: ProfileAvatarId =
      parsed.avatarId && VALID_AVATAR_IDS.has(parsed.avatarId)
        ? parsed.avatarId
        : 'initials';
    const preferredLanguage: TeachingLanguage =
      parsed.preferredLanguage && VALID_LANGUAGES.has(parsed.preferredLanguage)
        ? parsed.preferredLanguage
        : STUDENT_PROFILE.preferredLanguage ?? 'English';
    const learningGoals = Array.isArray(parsed.learningGoals)
      ? parsed.learningGoals
          .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
          .map((g) => g.trim().slice(0, 80))
          .slice(0, 5)
      : [];

    return {
      ...STUDENT_PROFILE,
      name,
      initials: computeInitials(name),
      avatarId,
      educationLevel,
      college,
      course,
      branch,
      semester,
      mainSubject,
      selectedSubjects,
      preferredLanguage,
      learningGoals,
    };
  } catch {
    return STUDENT_PROFILE;
  }
}

export function saveStudentProfile(
  profile: StudentProfile,
  uid?: string | null
): boolean {
  try {
    const cleanProfile: StudentProfile = {
      ...STUDENT_PROFILE,
      ...profile,
      name: profile.name.trim().slice(0, 60),
      initials: computeInitials(profile.name),
      avatarId: profile.avatarId ?? 'initials',
      educationLevel: profile.educationLevel,
      college: (profile.college || '').trim().slice(0, 80),
      course: (profile.course || '').trim().slice(0, 40),
      branch: (profile.branch || '').trim().slice(0, 60),
      semester: (profile.semester || '').trim().slice(0, 30),
      mainSubject: (profile.mainSubject || '').trim().slice(0, 60),
      selectedSubjects: (profile.selectedSubjects ?? [])
        .map((s) => s.trim().slice(0, 60))
        .filter((s) => s.length > 0)
        .slice(0, 12),
      preferredLanguage: profile.preferredLanguage ?? 'English',
      learningGoals: (profile.learningGoals ?? [])
        .map((g) => g.trim().slice(0, 80))
        .filter((g) => g.length > 0)
        .slice(0, 5),
    };
    scopedSetItem(
      STUDENT_PROFILE_STORAGE_KEY,
      JSON.stringify(cleanProfile),
      uid
    );
    return true;
  } catch {
    return false;
  }
}

export function resetStudentProfile(): StudentProfile {
  try {
    scopedRemoveItem(STUDENT_PROFILE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  return {
    ...STUDENT_PROFILE,
    selectedSubjects: [],
    learningGoals: [],
  };
}
