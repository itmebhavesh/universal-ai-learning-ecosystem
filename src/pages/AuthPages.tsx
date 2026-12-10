import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LearnovaBrandMark } from '../components/brand/LearnovaBrandMark';
import { useAuth } from '../context/AuthContext';
import type { PublicRoutePath } from '../utils/router';

type AuthMode = 'login' | 'signup' | 'forgot-password';

interface AuthPagesProps {
  mode: AuthMode;
  onNavigate: (path: PublicRoutePath) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
} {
  if (!password) return { score: 0, label: '' };
  let points = 0;
  if (password.length >= 6) points += 1;
  if (password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password)) {
    points += 1;
  }
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) {
    points += 1;
  } else if (password.length >= 10 && /\d/.test(password)) {
    points += 1;
  }
  if (points <= 1) return { score: 1, label: 'Weak — add 8+ chars, numbers, or symbols' };
  if (points === 2) return { score: 2, label: 'Good — strong enough for study use' };
  return { score: 3, label: 'Strong password' };
}

export function AuthPages({ mode, onNavigate }: AuthPagesProps) {
  const { isAuthConfigured, signUp, logIn, logInWithGoogle, requestPasswordReset } =
    useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGooglePending, setIsGooglePending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);

  const strength = evaluatePasswordStrength(password);
  const anyBusy = isSubmitting || isGooglePending;

  const switchMode = (target: 'login' | 'signup' | 'forgot-password') => {
    setErrorMsg(null);
    setResetSentMsg(null);
    onNavigate(`/${target}` as PublicRoutePath);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSentMsg(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot-password') {
      if (!isAuthConfigured) {
        setErrorMsg(
          'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* keys to .env to enable password reset emails.'
        );
        return;
      }
      setIsSubmitting(true);
      try {
        await requestPasswordReset(trimmedEmail);
        setResetSentMsg(
          `Password reset link sent to ${trimmedEmail}. Check your inbox and spam folder, then log in with your new password.`
        );
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to send reset email.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      const trimmedName = fullName.trim();
      if (trimmedName.length < 2) {
        setErrorMsg('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match. Please re-enter them.');
        return;
      }
      if (!acceptedTerms) {
        setErrorMsg(
          'Please accept the Terms of Service and Privacy Policy to create your account.'
        );
        return;
      }
      if (!isAuthConfigured) {
        setErrorMsg(
          'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* environment variables before creating accounts.'
        );
        return;
      }

      setIsSubmitting(true);
      try {
        await signUp(trimmedName, trimmedEmail, password);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not create your account.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    if (!isAuthConfigured) {
      setErrorMsg(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* environment variables before logging in.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await logIn(trimmedEmail, password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setResetSentMsg(null);
    if (!isAuthConfigured) {
      setErrorMsg(
        'Configure Firebase Authentication (VITE_FIREBASE_*) to enable Google Sign-In.'
      );
      return;
    }
    setIsGooglePending(true);
    try {
      await logInWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Google Sign-In failed.'
      );
    } finally {
      setIsGooglePending(false);
    }
  };

  return (
    <div className="ln-auth-shell">
      <div className="ln-auth-topbar">
        <button
          type="button"
          className="ln-back-link"
          onClick={() => onNavigate('/')}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Learnova AI</span>
        </button>
      </div>

      <main className="ln-auth-card-wrap">
        <section className="ln-auth-card" aria-labelledby="auth-page-heading">
          <div className="ln-auth-header">
            <LearnovaBrandMark size="lg" />
            <div>
              <span className="ln-auth-brand">Learnova AI</span>
              <p className="ln-auth-tagline">Learn smarter. Grow further.</p>
            </div>
          </div>

          <h1 id="auth-page-heading" className="ln-auth-title">
            {mode === 'signup'
              ? 'Create your student account'
              : mode === 'forgot-password'
                ? 'Reset your password'
                : 'Welcome back'}
          </h1>
          <p className="ln-auth-sub">
            {mode === 'signup'
              ? 'Start organizing your Study Locker and studying with Sage AI Teacher.'
              : mode === 'forgot-password'
                ? 'Enter your account email and we will send a secure password reset link.'
                : 'Log in to access your private Study Locker, AI Teacher, and progress.'}
          </p>

          {!isAuthConfigured && (
            <div className="ln-auth-config-banner" role="note">
              <ShieldCheck size={17} aria-hidden="true" />
              <div>
                <strong>Firebase Setup Required</strong>
                <p>
                  Add your free Firebase Spark Web App config keys (
                  <code>VITE_FIREBASE_API_KEY</code>, <code>VITE_FIREBASE_AUTH_DOMAIN</code>,{' '}
                  <code>VITE_FIREBASE_PROJECT_ID</code>, <code>VITE_FIREBASE_APP_ID</code>) to{' '}
                  <code>.env</code> and restart the server to enable live Sign Up, Log In, Google Sign-In, and Password Reset.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="ln-auth-alert error" role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resetSentMsg && (
            <div className="ln-auth-alert success" role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{resetSentMsg}</span>
            </div>
          )}

          <form className="ln-auth-form" onSubmit={handleSubmit} noValidate>
            {mode === 'signup' && (
              <div className="ln-field">
                <label htmlFor="auth-fullname">Full Name</label>
                <div className="ln-input-wrap">
                  <User size={16} className="ln-input-icon" aria-hidden="true" />
                  <input
                    id="auth-fullname"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Aarav Sharma"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={anyBusy}
                    required
                  />
                </div>
              </div>
            )}

            <div className="ln-field">
              <label htmlFor="auth-email">Email Address</label>
              <div className="ln-input-wrap">
                <Mail size={16} className="ln-input-icon" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="student@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={anyBusy}
                  required
                />
              </div>
            </div>

            {mode !== 'forgot-password' && (
              <div className="ln-field">
                <div className="ln-field-head">
                  <label htmlFor="auth-password">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      className="ln-text-btn"
                      onClick={() => switchMode('forgot-password')}
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <div className="ln-input-wrap">
                  <Lock size={16} className="ln-input-icon" aria-hidden="true" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    placeholder={
                      mode === 'signup' ? 'At least 6 characters' : 'Enter your password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={anyBusy}
                    required
                  />
                  <button
                    type="button"
                    className="ln-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {mode === 'signup' && password.length > 0 && (
                  <div className="ln-strength" aria-live="polite">
                    <div className="ln-strength-bars">
                      <span className={strength.score >= 1 ? `fill s${strength.score}` : ''} />
                      <span className={strength.score >= 2 ? `fill s${strength.score}` : ''} />
                      <span className={strength.score >= 3 ? `fill s${strength.score}` : ''} />
                    </div>
                    <span className="ln-strength-label">{strength.label}</span>
                  </div>
                )}
              </div>
            )}

            {mode === 'signup' && (
              <>
                <div className="ln-field">
                  <label htmlFor="auth-confirm-password">Confirm Password</label>
                  <div className="ln-input-wrap">
                    <Lock size={16} className="ln-input-icon" aria-hidden="true" />
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={anyBusy}
                      required
                    />
                    <button
                      type="button"
                      className="ln-eye-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <label className="ln-terms-row">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    disabled={anyBusy}
                  />
                  <span>
                    I accept the Terms of Service and Privacy Policy (student data stays isolated per account).
                  </span>
                </label>
              </>
            )}

            <button
              type="submit"
              className="ln-btn ln-btn-primary ln-btn-full"
              disabled={anyBusy}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="ait-spin" aria-hidden="true" />
                  <span>Please wait...</span>
                </>
              ) : mode === 'signup' ? (
                'Create Account'
              ) : mode === 'forgot-password' ? (
                'Send Reset Link'
              ) : (
                'Log In'
              )}
            </button>
          </form>

          {mode !== 'forgot-password' && (
            <>
              <div className="ln-divider">
                <span>or</span>
              </div>

              <button
                type="button"
                className="ln-btn ln-btn-outline ln-btn-full"
                onClick={handleGoogleSignIn}
                disabled={anyBusy || !isAuthConfigured}
                title={
                  isAuthConfigured
                    ? 'Continue with Google'
                    : 'Configure Firebase env variables to enable Google Sign-In'
                }
              >
                {isGooglePending ? (
                  <>
                    <Loader2 size={16} className="ait-spin" aria-hidden="true" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <span className="ln-google-g" aria-hidden="true">G</span>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>
            </>
          )}

          <div className="ln-auth-footer">
            {mode === 'login' ? (
              <p>
                New to Learnova AI?{' '}
                <button
                  type="button"
                  className="ln-text-btn"
                  onClick={() => switchMode('signup')}
                >
                  Create an account
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button
                  type="button"
                  className="ln-text-btn"
                  onClick={() => switchMode('login')}
                >
                  Log In
                </button>
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
