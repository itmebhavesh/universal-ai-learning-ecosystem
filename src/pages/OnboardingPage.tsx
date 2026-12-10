import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LearnovaBrandMark } from '../components/brand/LearnovaBrandMark';
import { AI_TEACHER_LANGUAGES } from '../data/mockData';
import type {
  EducationLevel,
  StudentProfile,
  TeachingLanguage,
} from '../types/learning';
import {
  computeInitials,
  SEMESTER_OPTIONS,
} from '../utils/studentProfileStore';
import {
  EDUCATION_LEVEL_OPTIONS,
  formatCanonicalSubjectLabel,
  POPULAR_SUBJECT_CHOICES,
  subjectsMatch,
} from '../utils/subjectCatalog';

interface OnboardingPageProps {
  initialName: string;
  email: string;
  existingProfile: StudentProfile;
  onComplete: (profile: StudentProfile) => void;
}

export function OnboardingPage({
  initialName,
  email,
  existingProfile,
  onComplete,
}: OnboardingPageProps) {
  const [name, setName] = useState(
    initialName.trim() || (existingProfile.name !== 'Student' ? existingProfile.name : '') || 'Student'
  );
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>(
    existingProfile.educationLevel ?? ''
  );
  const [mainSubject, setMainSubject] = useState(
    existingProfile.mainSubject ?? ''
  );
  const [college, setCollege] = useState(existingProfile.college ?? '');
  const [courseBranch, setCourseBranch] = useState(
    existingProfile.branch
      ? `${existingProfile.course} · ${existingProfile.branch}`
      : existingProfile.course ?? ''
  );
  const [semester, setSemester] = useState(existingProfile.semester ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<TeachingLanguage>(
    existingProfile.preferredLanguage ?? 'English'
  );
  const [goalsInput, setGoalsInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildProfilePayload = (skipOptional: boolean): StudentProfile => {
    const cleanName = name.trim() || initialName.trim() || 'Student';
    const rawCourseBranch = courseBranch.trim();
    let course = '';
    let branch = '';

    if (!skipOptional && rawCourseBranch) {
      const splitParts = rawCourseBranch.split(/·|\/|-/).map((s) => s.trim());
      course = splitParts[0] || rawCourseBranch;
      branch = splitParts.slice(1).join(' · ');
    }

    const parsedGoals =
      !skipOptional && goalsInput.trim()
        ? goalsInput
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean)
            .slice(0, 5)
        : [];

    const cleanMainSubject = !skipOptional && mainSubject.trim()
      ? formatCanonicalSubjectLabel(mainSubject)
      : '';

    return {
      ...existingProfile,
      name: cleanName,
      initials: computeInitials(cleanName),
      educationLevel:
        !skipOptional && educationLevel ? educationLevel : undefined,
      college: !skipOptional && college.trim() ? college.trim() : '',
      course,
      branch,
      semester: !skipOptional && semester.trim() ? semester.trim() : '',
      mainSubject: cleanMainSubject,
      selectedSubjects: cleanMainSubject ? [cleanMainSubject] : [],
      preferredLanguage,
      learningGoals: parsedGoals,
    };
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your name (at least 2 characters).');
      return;
    }
    onComplete(buildProfilePayload(false));
  };

  return (
    <div className="ln-auth-shell">
      <main className="ln-auth-card-wrap">
        <section className="ln-onboarding-card" aria-labelledby="onboarding-title">
          <div className="ln-auth-header">
            <LearnovaBrandMark size="lg" />
            <div>
              <span className="ln-auth-brand">Welcome to Learnova AI</span>
              <p className="ln-auth-tagline">{email || 'Personalize your study workspace'}</p>
            </div>
          </div>

          <h1 id="onboarding-title" className="ln-auth-title">
            Let&apos;s tailor your learning space
          </h1>
          <p className="ln-auth-sub">
            Whether you are a school student, college learner (BCA, BSc, BCom, BA, BTech, MSc, MCA), diploma learner, or self-learner — pick your focus subject and preferred language. Optional fields can be skipped anytime.
          </p>

          {errorMsg && (
            <div className="ln-auth-alert error" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          <form className="ln-auth-form" onSubmit={handleSubmit}>
            <div className="ln-field">
              <label htmlFor="onb-name">Student Name *</label>
              <div className="ln-input-wrap">
                <Sparkles size={16} className="ln-input-icon" aria-hidden="true" />
                <input
                  id="onb-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your display name"
                  required
                />
              </div>
            </div>

            <div className="ln-onb-row">
              <div className="ln-field">
                <label htmlFor="onb-level">Learning Background (Optional)</label>
                <select
                  id="onb-level"
                  className="ln-plain-input"
                  value={educationLevel}
                  onChange={(e) =>
                    setEducationLevel(e.target.value as EducationLevel | '')
                  }
                >
                  <option value="">Select background (optional)</option>
                  {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ln-field">
                <label htmlFor="onb-main-subject">Main Learning Subject (Optional)</label>
                <div className="ln-input-wrap">
                  <BookOpen size={16} className="ln-input-icon" aria-hidden="true" />
                  <input
                    id="onb-main-subject"
                    type="text"
                    value={mainSubject}
                    onChange={(e) => setMainSubject(e.target.value)}
                    placeholder="e.g. Python, Mathematics, Biology, Accounting"
                  />
                </div>
              </div>
            </div>

            <div className="subj-chooser-grid" aria-label="Quick main subject choices">
              {POPULAR_SUBJECT_CHOICES.slice(0, 8).map((subj) => {
                const isSelected = subjectsMatch(mainSubject, subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    className={`subj-choice-chip ${isSelected ? 'active' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => setMainSubject(subj)}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>

            <div className="ln-onb-row">
              <div className="ln-field">
                <label htmlFor="onb-college">School / College / Institute (Optional)</label>
                <div className="ln-input-wrap">
                  <GraduationCap size={16} className="ln-input-icon" aria-hidden="true" />
                  <input
                    id="onb-college"
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g. City High School, State University"
                  />
                </div>
              </div>

              <div className="ln-field">
                <label htmlFor="onb-course">Class / Degree / Track (Optional)</label>
                <input
                  id="onb-course"
                  className="ln-plain-input"
                  type="text"
                  value={courseBranch}
                  onChange={(e) => setCourseBranch(e.target.value)}
                  placeholder="e.g. Class 12, BSc, BCom, BTech, Self-Taught"
                />
              </div>
            </div>

            <div className="ln-onb-row">
              <div className="ln-field">
                <label htmlFor="onb-semester">Class / Semester / Pace (Optional)</label>
                <select
                  id="onb-semester"
                  className="ln-plain-input"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                >
                  <option value="">Not specified</option>
                  {SEMESTER_OPTIONS.filter(Boolean).map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ln-field">
                <label>Preferred Learning Language</label>
                <div className="ln-lang-pills" role="group" aria-label="Preferred language">
                  {AI_TEACHER_LANGUAGES.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      className={`ln-lang-pill ${preferredLanguage === lang ? 'active' : ''}`}
                      onClick={() => setPreferredLanguage(lang)}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="ln-field">
              <label htmlFor="onb-goals">Learning Goals (Optional, comma separated)</label>
              <input
                id="onb-goals"
                className="ln-plain-input"
                type="text"
                value={goalsInput}
                onChange={(e) => setGoalsInput(e.target.value)}
                placeholder="e.g. Learn Python loops, Practice calculus, Prepare for final exams"
              />
            </div>

            <div className="ln-onb-actions">
              <button
                type="button"
                className="ln-btn ln-btn-outline"
                onClick={() => onComplete(buildProfilePayload(true))}
              >
                <SkipForward size={15} aria-hidden="true" />
                <span>Skip Optional</span>
              </button>
              <button type="submit" className="ln-btn ln-btn-primary">
                <span>Save &amp; Open Dashboard</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
