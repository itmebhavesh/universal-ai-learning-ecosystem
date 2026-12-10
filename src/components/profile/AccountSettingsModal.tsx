import {
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserCog,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { StudentProfile } from '../../types/learning';
import { StudentAvatar } from './StudentAvatar';

interface AccountSettingsModalProps {
  isOpen: boolean;
  profile: StudentProfile;
  onEditProfile: () => void;
  onLogout: () => Promise<void>;
  onClose: () => void;
}

export function AccountSettingsModal({
  isOpen,
  profile,
  onEditProfile,
  onLogout,
  onClose,
}: AccountSettingsModalProps) {
  const { user, requestPasswordReset, isAuthConfigured } = useAuth();
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!isOpen || !user) return null;

  const isPasswordProvider = user.providerId === 'password';

  const handleSendReset = async () => {
    setResetNotice(null);
    setResetError(null);
    if (!user.email || !isAuthConfigured) {
      setResetError('Password reset requires a configured Firebase email account.');
      return;
    }
    setIsSendingReset(true);
    try {
      await requestPasswordReset(user.email);
      setResetNotice(`Password reset link sent to ${user.email}.`);
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : 'Unable to send password reset email.'
      );
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleLogoutClick = async () => {
    setIsLoggingOut(true);
    try {
      await onLogout();
      onClose();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div
      className="ln-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="ln-account-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-settings-title"
      >
        <header className="ln-legal-head">
          <div className="ln-account-title-wrap">
            <StudentAvatar
              name={profile.name}
              initials={profile.initials}
              avatarId={profile.avatarId}
              size="md"
            />
            <div>
              <h2 id="account-settings-title">{profile.name}</h2>
              <p className="ln-account-email">{user.email || 'Authenticated Student'}</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={onClose}
            aria-label="Close account settings"
          >
            <X size={18} />
          </button>
        </header>

        <div className="ln-account-body">
          <div className="ln-account-meta-box">
            <div className="ln-account-meta-row">
              <Mail size={15} aria-hidden="true" />
              <span>
                Signed in via{' '}
                <strong>
                  {user.providerId === 'google.com' ? 'Google Sign-In' : 'Email & Password'}
                </strong>
              </span>
            </div>
            <div className="ln-account-meta-row">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                Private Study Locker &amp; AI Teacher history isolated to your account (
                <code>{user.uid.slice(0, 8)}...</code>)
              </span>
            </div>
          </div>

          {resetNotice && (
            <div className="ln-auth-alert success" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{resetNotice}</span>
            </div>
          )}

          {resetError && (
            <div className="ln-auth-alert error" role="alert">
              <span>{resetError}</span>
            </div>
          )}

          <div className="ln-account-actions">
            <button
              type="button"
              className="ln-btn ln-btn-outline ln-btn-full"
              onClick={() => {
                onClose();
                onEditProfile();
              }}
            >
              <UserCog size={16} aria-hidden="true" />
              <span>Edit Academic Profile &amp; Preferences</span>
            </button>

            {isPasswordProvider && user.email && (
              <button
                type="button"
                className="ln-btn ln-btn-outline ln-btn-full"
                onClick={handleSendReset}
                disabled={isSendingReset}
              >
                <KeyRound size={16} aria-hidden="true" />
                <span>
                  {isSendingReset
                    ? 'Sending reset email...'
                    : 'Send Password Reset Email'}
                </span>
              </button>
            )}

            <button
              type="button"
              className="ln-btn ln-btn-danger ln-btn-full"
              onClick={handleLogoutClick}
              disabled={isLoggingOut}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>{isLoggingOut ? 'Logging out...' : 'Log Out'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
