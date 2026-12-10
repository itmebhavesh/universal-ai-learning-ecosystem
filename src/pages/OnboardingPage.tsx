import {
  ArrowRight,
  GraduationCap,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LearnovaBrandMark } from '../components/brand/LearnovaBrandMark';
import { AI_TEACHER_LANGUAGES } from '../data/mockData';
import type { StudentProfile, TeachingLanguage } from '../types/learning';
import {
  computeInitials,
  SEMESTER_OPTIONS,
} from '../utils/studentProfileStore';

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
    initialName.trim() || existingProfile.name || 'Student'
  );
  const [college, setCollege] = useState('');
  const [courseBranch, setCourseBranch] = useState('');
  const [semester, setSemester] = useState(existingProfile.semester || 'Semester 1');
  const [preferredLanguage, setPreferredLanguage] = useState<TeachingLanguage>(
    existingProfile.preferredLanguage ?? 'English'
  );
  const [goalsInput, setGoalsInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildProfilePayload = (skipOptional: boolean): StudentProfile => {
    const cleanName = name.trim() || initialName.trim() || 'Student';
    const rawCourseBranch = courseBranch.trim();
    let course = existingProfile.course || 'Self-Paced';
    let branch = existingProfile.branch || '';

    if (!skipOptional && rawCourseBranch) {
      const splitParts = rawCourseBranch.split(/·|\/|-/).map((s) => s.trim());
      course = splitParts[0] || rawCourseBranch;
      branch = splitParts.slice(1).join(' · ');
    } else if (skipOptional) {
      course = 'General Studies';
      branch = '';
    }

    const parsedGoals =
      !skipOptional && goalsInput.trim()
        ? goalsInput
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean)
            .slice(0, 5)
        : ['Build strong conceptual foundations'];

    return {
      ...existingProfile,
      name: cleanName,
      initials: computeInitials(cleanName),
      college: !skipOptional && college.trim() ? college.trim() : 'Independent Learner',
      course,
      branch,
      semester: !skipOptional && semester ? semester : 'Self-Paced',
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
            Tell us a little about your studies so Sage AI Teacher and your Study Locker match your goals. Optional fields can be skipped anytime.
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
                <label htmlFor="onb-college">College / School (Optional)</label>
                <div className="ln-input-wrap">
                  <GraduationCap size={16} className="ln-input-icon" aria-hidden="true" />
                  <input
                    id="onb-college"
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g. St. Xavier's College"
                  />
                </div>
              </div>

              <div className="ln-field">
                <label htmlFor="onb-course">Course or Branch (Optional)</label>
                <input
                  id="onb-course"
                  className="ln-plain-input"
                  type="text"
                  value={courseBranch}
                  onChange={(e) => setCourseBranch(e.target.value)}
                  placeholder="e.g. BCA · Computer Applications"
                />
              </div>
            </div>

            <div className="ln-onb-row">
              <div className="ln-field">
                <label htmlFor="onb-semester">Semester (Optional)</label>
                <select
                  id="onb-semester"
                  className="ln-plain-input"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                >
                  {SEMESTER_OPTIONS.map((sem) => (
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
                placeholder="e.g. Master C pointers, Prepare for Semester 1 exams"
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
