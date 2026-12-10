import {
  AlertCircle,
  Lock,
  Plus,
  RotateCcw,
  Save,
  UserCog,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AI_TEACHER_LANGUAGES } from '../../data/mockData';
import type {
  EducationLevel,
  ProfileAvatarId,
  StudentProfile,
  TeachingLanguage,
} from '../../types/learning';
import {
  computeInitials,
  formatAcademicSummary,
  PROFILE_AVATARS,
  SEMESTER_OPTIONS,
} from '../../utils/studentProfileStore';
import {
  EDUCATION_LEVEL_OPTIONS,
  formatCanonicalSubjectLabel,
  POPULAR_SUBJECT_CHOICES,
  subjectsMatch,
} from '../../utils/subjectCatalog';
import { StudentAvatar } from './StudentAvatar';

interface EditProfileModalProps {
  isOpen: boolean;
  profile: StudentProfile;
  onSave: (updated: StudentProfile) => void;
  onReset: () => void;
  onClose: () => void;
}

interface FieldErrors {
  name?: string;
}

export function EditProfileModal({
  isOpen,
  profile,
  onSave,
  onReset,
  onClose,
}: EditProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [avatarId, setAvatarId] = useState<ProfileAvatarId>(
    profile.avatarId ?? 'initials'
  );
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>(
    profile.educationLevel ?? ''
  );
  const [college, setCollege] = useState(profile.college ?? '');
  const [course, setCourse] = useState(profile.course ?? '');
  const [branch, setBranch] = useState(profile.branch ?? '');
  const [semester, setSemester] = useState(profile.semester ?? '');
  const [mainSubject, setMainSubject] = useState(profile.mainSubject ?? '');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    profile.selectedSubjects ?? []
  );
  const [preferredLanguage, setPreferredLanguage] = useState<TeachingLanguage>(
    profile.preferredLanguage ?? 'English'
  );
  const [learningGoals, setLearningGoals] = useState<string[]>(
    profile.learningGoals ?? []
  );
  const [goalDraft, setGoalDraft] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(profile.name);
    setAvatarId(profile.avatarId ?? 'initials');
    setEducationLevel(profile.educationLevel ?? '');
    setCollege(profile.college ?? '');
    setCourse(profile.course ?? '');
    setBranch(profile.branch ?? '');
    setSemester(profile.semester ?? '');
    setMainSubject(profile.mainSubject ?? '');
    setSelectedSubjects([...(profile.selectedSubjects ?? [])]);
    setPreferredLanguage(profile.preferredLanguage ?? 'English');
    setLearningGoals([...(profile.learningGoals ?? [])]);
    setGoalDraft('');
    setErrors({});
    setIsConfirmingReset(false);

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 20);
    return () => clearTimeout(timer);
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isConfirmingReset) {
          setIsConfirmingReset(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isConfirmingReset, onClose]);

  if (!isOpen) return null;

  const liveInitials = computeInitials(name || profile.name);

  const handleAddGoal = () => {
    const trimmed = goalDraft.trim().slice(0, 80);
    if (!trimmed || learningGoals.length >= 5) return;
    if (learningGoals.some((g) => g.toLowerCase() === trimmed.toLowerCase())) {
      setGoalDraft('');
      return;
    }
    setLearningGoals((prev) => [...prev, trimmed]);
    setGoalDraft('');
  };

  const handleRemoveGoal = (goalToRemove: string) => {
    setLearningGoals((prev) => prev.filter((g) => g !== goalToRemove));
  };

  const handleRemoveSelectedSubject = (subjToRemove: string) => {
    setSelectedSubjects((prev) =>
      prev.filter((s) => !subjectsMatch(s, subjToRemove))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FieldErrors = {};

    if (name.trim().length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const cleanMain = mainSubject.trim()
      ? formatCanonicalSubjectLabel(mainSubject)
      : '';

    onSave({
      ...profile,
      name: name.trim(),
      initials: computeInitials(name.trim()),
      avatarId,
      educationLevel: educationLevel || undefined,
      college: college.trim(),
      course: course.trim(),
      branch: branch.trim(),
      semester: semester.trim(),
      mainSubject: cleanMain,
      selectedSubjects: selectedSubjects.filter(Boolean),
      preferredLanguage,
      learningGoals: learningGoals.slice(0, 5),
    });
  };

  const handleConfirmReset = () => {
    setIsConfirmingReset(false);
    onReset();
  };

  const previewSummary = formatAcademicSummary({
    ...profile,
    educationLevel: educationLevel || undefined,
    course,
    branch,
    semester,
    mainSubject,
  });

  return (
    <div
      className="ait-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="pm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-profile-title"
      >
        <header className="pm-header">
          <div className="pm-header-title-wrap">
            <UserCog size={20} className="ait-primary-icon" aria-hidden="true" />
            <div>
              <h2 id="edit-profile-title" className="pm-title">
                Edit Student Profile
              </h2>
              <p className="pm-subtitle">
                Personalize your background, main subject, and preferred language
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={onClose}
            aria-label="Close Edit Profile"
          >
            <X size={18} />
          </button>
        </header>

        <form className="pm-form" onSubmit={handleSubmit} noValidate>
          <div className="pm-body">
            {/* Avatar Preview + Preset Picker */}
            <div className="pm-avatar-section">
              <div className="pm-avatar-preview">
                <StudentAvatar
                  name={name || profile.name}
                  initials={liveInitials}
                  avatarId={avatarId}
                  size="lg"
                />
                <div className="pm-avatar-preview-copy">
                  <strong>{name.trim() || 'Student Name'}</strong>
                  <span>{previewSummary}</span>
                </div>
              </div>

              <div className="pm-field">
                <span className="pm-label">Profile Avatar</span>
                <div
                  className="pm-avatar-grid"
                  role="radiogroup"
                  aria-label="Select profile avatar"
                >
                  {PROFILE_AVATARS.map((preset) => {
                    const isSelected = avatarId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`pm-avatar-option ${isSelected ? 'active' : ''}`}
                        onClick={() => setAvatarId(preset.id)}
                      >
                        <StudentAvatar
                          name={name || profile.name}
                          initials={liveInitials}
                          avatarId={preset.id}
                          size="sm"
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Identity & Background */}
            <div className="pm-grid-2">
              <div className="pm-field">
                <label htmlFor="profile-full-name" className="pm-label">
                  Full Name <span aria-hidden="true">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="profile-full-name"
                  type="text"
                  className={`input ${errors.name ? 'pm-input-error' : ''}`}
                  value={name}
                  maxLength={60}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) {
                      setErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  placeholder="Your display name"
                  aria-invalid={Boolean(errors.name)}
                />
                {errors.name && (
                  <span className="pm-error-msg" role="alert">
                    <AlertCircle size={13} aria-hidden="true" />
                    <span>{errors.name}</span>
                  </span>
                )}
              </div>

              <div className="pm-field">
                <label htmlFor="profile-education-level" className="pm-label">
                  Learning Background (Optional)
                </label>
                <select
                  id="profile-education-level"
                  className="input"
                  value={educationLevel}
                  onChange={(e) =>
                    setEducationLevel(e.target.value as EducationLevel | '')
                  }
                >
                  <option value="">Not specified</option>
                  {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Main Subject Focus */}
            <div className="pm-field">
              <label htmlFor="profile-main-subject" className="pm-label">
                Main Learning Subject
              </label>
              <input
                id="profile-main-subject"
                type="text"
                className="input"
                value={mainSubject}
                maxLength={60}
                onChange={(e) => setMainSubject(e.target.value)}
                placeholder="e.g. Python, Mathematics, Biology, Accounting, C Programming"
              />
              <div className="subj-chooser-grid" style={{ marginTop: '0.45rem' }}>
                {POPULAR_SUBJECT_CHOICES.slice(0, 8).map((subj) => {
                  const isCurrent = subjectsMatch(mainSubject, subj);
                  return (
                    <button
                      key={subj}
                      type="button"
                      className={`subj-choice-chip ${isCurrent ? 'active' : ''}`}
                      onClick={() => setMainSubject(subj)}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* School / Institution, Course/Class, Branch/Stream & Semester */}
            <div className="pm-grid-2">
              <div className="pm-field">
                <label htmlFor="profile-college" className="pm-label">
                  School / College / Institute (Optional)
                </label>
                <input
                  id="profile-college"
                  type="text"
                  className="input"
                  value={college}
                  maxLength={80}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="Leave blank if self-learning"
                />
              </div>

              <div className="pm-field">
                <label htmlFor="profile-course" className="pm-label">
                  Class / Degree / Track (Optional)
                </label>
                <input
                  id="profile-course"
                  type="text"
                  className="input"
                  value={course}
                  maxLength={40}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="e.g. Class 12, BSc, BCom, BTech, Diploma, Self-Paced"
                />
              </div>
            </div>

            <div className="pm-grid-2">
              <div className="pm-field">
                <label htmlFor="profile-branch" className="pm-label">
                  Branch / Stream / Focus (Optional)
                </label>
                <input
                  id="profile-branch"
                  type="text"
                  className="input"
                  value={branch}
                  maxLength={60}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g. Commerce, Biology, Computer Science"
                />
              </div>

              <div className="pm-field">
                <label htmlFor="profile-semester" className="pm-label">
                  Class / Semester / Pace (Optional)
                </label>
                <select
                  id="profile-semester"
                  className="input"
                  value={
                    SEMESTER_OPTIONS.includes(semester) ? semester : '__custom__'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val !== '__custom__') {
                      setSemester(val);
                    }
                  }}
                >
                  <option value="">Not specified</option>
                  {SEMESTER_OPTIONS.filter(Boolean).map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                  {semester && !SEMESTER_OPTIONS.includes(semester) && (
                    <option value="__custom__">{semester}</option>
                  )}
                </select>
              </div>
            </div>

            {selectedSubjects.length > 0 && (
              <div className="pm-field">
                <span className="pm-label">Additional Selected Subjects</span>
                <ul className="pm-goals-list" aria-label="Additional selected subjects">
                  {selectedSubjects.map((subj) => (
                    <li key={subj} className="pm-goal-chip">
                      <span>{subj}</span>
                      <button
                        type="button"
                        className="pm-goal-remove"
                        onClick={() => handleRemoveSelectedSubject(subj)}
                        aria-label={`Remove subject: ${subj}`}
                      >
                        <X size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Preferred Teaching Language */}
            <div className="pm-field">
              <span className="pm-label">Preferred Language</span>
              <div
                className="pm-lang-row"
                role="radiogroup"
                aria-label="Preferred learning language"
              >
                {AI_TEACHER_LANGUAGES.map((lang) => {
                  const isActive = preferredLanguage === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      className={`ait-lang-btn ${isActive ? 'active' : ''}`}
                      onClick={() => setPreferredLanguage(lang)}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Learning Goals */}
            <div className="pm-field">
              <div className="pm-label-row">
                <label htmlFor="profile-goal-input" className="pm-label">
                  Learning Goals
                </label>
                <span className="pm-goal-count">{learningGoals.length} / 5</span>
              </div>

              <div className="pm-goal-add-row">
                <input
                  id="profile-goal-input"
                  type="text"
                  className="input"
                  value={goalDraft}
                  maxLength={80}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddGoal();
                    }
                  }}
                  placeholder={
                    learningGoals.length >= 5
                      ? 'Maximum 5 goals reached'
                      : 'Add a study goal (e.g. Master Python functions)'
                  }
                  disabled={learningGoals.length >= 5}
                />
                <button
                  type="button"
                  className="btn btn-secondary-outline pm-add-goal-btn"
                  onClick={handleAddGoal}
                  disabled={!goalDraft.trim() || learningGoals.length >= 5}
                >
                  <Plus size={15} />
                  <span>Add</span>
                </button>
              </div>

              {learningGoals.length > 0 && (
                <ul className="pm-goals-list" aria-label="Your learning goals">
                  {learningGoals.map((goal) => (
                    <li key={goal} className="pm-goal-chip">
                      <span>{goal}</span>
                      <button
                        type="button"
                        className="pm-goal-remove"
                        onClick={() => handleRemoveGoal(goal)}
                        aria-label={`Remove goal: ${goal}`}
                      >
                        <X size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Local Privacy Note */}
            <div className="pm-privacy-note" role="note">
              <Lock size={14} aria-hidden="true" />
              <span>
                Saved locally in this browser only. Profile details stay private per user account and Study Locker files are never sent externally without your explicit consent.
              </span>
            </div>
          </div>

          <footer className="pm-footer">
            {isConfirmingReset && (
              <div
                className="pm-reset-confirm"
                role="alertdialog"
                aria-label="Confirm profile reset"
              >
                <span>
                  Restore blank default profile settings? Your Study Locker files and learning progress will not be changed.
                </span>
                <div className="pm-reset-confirm-actions">
                  <button
                    type="button"
                    className="btn btn-secondary-outline"
                    onClick={() => setIsConfirmingReset(false)}
                  >
                    Keep Editing
                  </button>
                  <button
                    type="button"
                    className="btn pm-danger-btn"
                    onClick={handleConfirmReset}
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}

            <div className="pm-footer-row">
              <button
                type="button"
                className="btn btn-secondary-outline pm-reset-btn"
                onClick={() => setIsConfirmingReset(true)}
                disabled={isConfirmingReset}
              >
                <RotateCcw size={15} />
                <span>Reset to Default</span>
              </button>

              <div className="pm-footer-right">
                <button
                  type="button"
                  className="btn btn-secondary-outline"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  <Save size={15} />
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
