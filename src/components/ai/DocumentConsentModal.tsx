import { AlertTriangle, FileText, Lock, ShieldAlert, X } from 'lucide-react';
import type { AiTeacherDocumentCandidate } from '../../types/learning';

interface DocumentConsentModalProps {
  isOpen: boolean;
  selectedDocuments: AiTeacherDocumentCandidate[];
  isLiveProviderActive: boolean;
  providerLabel: string;
  onAccept: () => void;
  onDecline: () => void;
}

export function DocumentConsentModal({
  isOpen,
  selectedDocuments,
  isLiveProviderActive,
  providerLabel,
  onAccept,
  onDecline,
}: DocumentConsentModalProps) {
  if (!isOpen || selectedDocuments.length === 0) return null;

  return (
    <div
      className="ait-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDecline();
      }}
    >
      <section
        className="ait-consent-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-dialog-title"
      >
        <header className="ait-consent-head">
          <div className="ait-consent-title-wrap">
            <ShieldAlert size={20} className="ait-tertiary-icon" aria-hidden="true" />
            <h2 id="consent-dialog-title" className="ait-consent-title">
              Confirm Study Document Sharing Consent
            </h2>
          </div>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={onDecline}
            aria-label="Close consent dialog"
          >
            <X size={18} />
          </button>
        </header>

        <div className="ait-consent-body">
          <p className="ait-consent-copy">
            You are about to allow Sage AI Teacher to reference excerpts from the following local Study Locker{' '}
            {selectedDocuments.length === 1 ? 'document' : 'documents'} during this browser session:
          </p>

          <ul className="ait-consent-doc-list">
            {selectedDocuments.map((doc) => (
              <li key={doc.id} className="ait-consent-doc-item">
                <span className="ait-consent-doc-main">
                  <FileText size={15} className="ait-primary-icon" aria-hidden="true" />
                  <strong>{doc.title}</strong>
                  <span className="ait-consent-doc-meta">
                    {doc.statusLabel}
                  </span>
                </span>
                <span className="hd-space-badge space-private">
                  <Lock size={11} aria-hidden="true" />
                  <span>{doc.privacySpace}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="ait-consent-warning" role="note">
            <AlertTriangle size={17} aria-hidden="true" />
            <div>
              <strong>Important Privacy Notice:</strong>
              <p>
                {isLiveProviderActive
                  ? `When ${providerLabel} integration uses document context, selected document excerpts will be sent to the configured AI provider (${providerLabel} via server-side /api/ai-teacher). Complete PDFs are not uploaded.`
                  : "When connected to a configured AI provider (currently in Safe Demo Mode), selected document excerpts will be sent via server-side /api/ai-teacher. Complete PDFs are not uploaded."}
              </p>
              <p>
                Do not share sensitive personal information (ID numbers, passwords, phone numbers, financial data, or confidential records). Sharing resets automatically on browser refresh, and you can click <strong>Stop Sharing</strong> anytime.
              </p>
            </div>
          </div>

          <p className="ait-consent-step-note">
            Only up to 5 relevant passages (max 4,000 characters total) matching your question will be included while sharing is active. Click <strong>Stop Sharing</strong> anytime to revoke consent immediately.
          </p>
        </div>

        <footer className="ait-consent-actions">
          <button
            type="button"
            className="btn btn-secondary-outline"
            onClick={onDecline}
          >
            Decline &amp; Keep Private
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onAccept}
          >
            Accept &amp; Enable Sharing
          </button>
        </footer>
      </section>
    </div>
  );
}
