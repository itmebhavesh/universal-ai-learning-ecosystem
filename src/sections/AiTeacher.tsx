import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  FileSearch,
  FileText,
  FileWarning,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  Loader2,
  Lock,
  Mic,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DocumentConsentModal } from '../components/ai/DocumentConsentModal';
import { SageMarkdown } from '../components/ai/SageMarkdown';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  AI_TEACHER_ASSIST_ACTIONS,
  AI_TEACHER_CONTEXT_MATERIALS,
  AI_TEACHER_LANGUAGES,
  AI_TEACHER_MODES,
} from '../data/mockData';
import type {
  AiTeacherApiResponse,
  AiTeacherDocumentCandidate,
  AiTeacherMessage,
  AiTeacherProviderStatus,
  StudentProfile,
  TeachingLanguage,
  TeachingModeId,
} from '../types/learning';
import { retrieveRelevantExcerpts } from '../utils/documentRetrieval';
import { formatCourseBranch } from '../utils/studentProfileStore';
import { loadStudyLockerDocumentCatalog } from '../utils/studyContextCatalog';
import { scopedGetItem, scopedSetItem } from '../utils/userStorage';

const AI_TEACHER_STORAGE_KEY = 'uale_ai_teacher_v1';
const MAX_CLIENT_PROMPT_PREVIEW = 1000;

function getProviderDisplayName(provider: string): string {
  if (provider === 'gemini') return 'Gemini';
  if (provider === 'openrouter') return 'OpenRouter';
  return provider || 'AI Provider';
}

function isLiveRemoteProvider(provider: string, isDemo: boolean): boolean {
  return !isDemo && (provider === 'gemini' || provider === 'openrouter');
}

const STARTER_PROMPTS = [
  'Explain the difference between &x and *ptr in C.',
  'Walk me through Lab_04_Pointer_Swap.c step by step.',
  'Ask me one beginner question about C pointers.',
];

interface PersistedAiTeacherState {
  messages: AiTeacherMessage[];
  selectedLanguage: TeachingLanguage;
  selectedMode: TeachingModeId;
  selectedMaterialId: string;
}

function loadAiTeacherState(
  defaultLanguage: TeachingLanguage
): PersistedAiTeacherState {
  try {
    const raw = scopedGetItem(AI_TEACHER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedAiTeacherState>;
      const validMessages = Array.isArray(parsed.messages)
        ? parsed.messages.filter(
            (m): m is AiTeacherMessage =>
              Boolean(m) &&
              typeof m.id === 'string' &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              typeof m.timestamp === 'string'
          )
        : [];
      const lang: TeachingLanguage =
        parsed.selectedLanguage === 'English' ||
        parsed.selectedLanguage === 'हिंदी' ||
        parsed.selectedLanguage === 'ગુજરાતી'
          ? parsed.selectedLanguage
          : defaultLanguage;
      const mode: TeachingModeId =
        parsed.selectedMode === 'concept' ||
        parsed.selectedMode === 'socratic' ||
        parsed.selectedMode === 'quiz'
          ? parsed.selectedMode
          : 'concept';
      const materialId =
        typeof parsed.selectedMaterialId === 'string' &&
        AI_TEACHER_CONTEXT_MATERIALS.some(
          (m) => m.id === parsed.selectedMaterialId
        )
          ? parsed.selectedMaterialId
          : AI_TEACHER_CONTEXT_MATERIALS[0].id;

      return {
        messages: validMessages,
        selectedLanguage: lang,
        selectedMode: mode,
        selectedMaterialId: materialId,
      };
    }
  } catch {
    // Fallback cleanly if localStorage is unavailable or malformed
  }

  return {
    messages: [],
    selectedLanguage: defaultLanguage,
    selectedMode: 'concept',
    selectedMaterialId: AI_TEACHER_CONTEXT_MATERIALS[0].id,
  };
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

interface AiTeacherProps {
  profile: StudentProfile;
  getAuthToken?: () => Promise<string | null>;
}

export function AiTeacher({ profile, getAuthToken }: AiTeacherProps) {
  const profileLang = profile.preferredLanguage ?? 'English';
  const initialState = useState(() => loadAiTeacherState(profileLang))[0];

  const [messages, setMessages] = useState<AiTeacherMessage[]>(
    initialState.messages
  );
  const [selectedLanguage, setSelectedLanguage] = useState<TeachingLanguage>(
    initialState.selectedLanguage
  );
  const prevProfileLangRef = useRef<TeachingLanguage>(profileLang);

  useEffect(() => {
    if (prevProfileLangRef.current !== profileLang) {
      prevProfileLangRef.current = profileLang;
      setSelectedLanguage(profileLang);
    }
  }, [profileLang]);
  const [selectedMode, setSelectedMode] = useState<TeachingModeId>(
    initialState.selectedMode
  );
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    initialState.selectedMaterialId
  );
  const [draftMessage, setDraftMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedMessages, setLastFailedMessages] = useState<
    AiTeacherMessage[] | null
  >(null);
  const [providerStatus, setProviderStatus] = useState<AiTeacherProviderStatus>({
    provider: 'local-demo',
    isDemo: true,
    ready: true,
    model: 'local-demo',
  });

  // Step 9C: Document selection & explicit consent remain strictly in-memory (disabled by default on refresh)
  const [lockerDocuments, setLockerDocuments] = useState<
    AiTeacherDocumentCandidate[]
  >([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [consentedDocumentIds, setConsentedDocumentIds] = useState<string[]>([]);
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [isDocPickerOpen, setIsDocPickerOpen] = useState(false);
  const [consentFeedback, setConsentFeedback] = useState<string | null>(null);

  const composerInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const refreshStudyDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    try {
      const catalog = await loadStudyLockerDocumentCatalog();
      setLockerDocuments(catalog);
      const validIds = new Set(
        catalog.filter((doc) => doc.eligible).map((doc) => doc.id)
      );
      setSelectedDocumentIds((prev) => prev.filter((id) => validIds.has(id)));
      setConsentedDocumentIds((prev) => prev.filter((id) => validIds.has(id)));
    } finally {
      setIsLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    void refreshStudyDocuments();
  }, [refreshStudyDocuments]);

  useEffect(() => {
    let active = true;
    fetch('/api/ai-teacher/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AiTeacherProviderStatus | null) => {
        if (!active || !data || typeof data.provider !== 'string') return;
        setProviderStatus(data);
      })
      .catch(() => {
        // Keep conservative Safe Demo status fallback if status endpoint is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const payload: PersistedAiTeacherState = {
        messages,
        selectedLanguage,
        selectedMode,
        selectedMaterialId,
      };
      scopedSetItem(AI_TEACHER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  }, [messages, selectedLanguage, selectedMode, selectedMaterialId]);

  const activeMode =
    AI_TEACHER_MODES.find((mode) => mode.id === selectedMode) ??
    AI_TEACHER_MODES[0];

  const selectedMaterial =
    AI_TEACHER_CONTEXT_MATERIALS.find((m) => m.id === selectedMaterialId) ??
    AI_TEACHER_CONTEXT_MATERIALS[0];

  const renderModeIcon = (id: TeachingModeId) => {
    switch (id) {
      case 'concept':
        return <BookOpen size={17} />;
      case 'socratic':
        return <Lightbulb size={17} />;
      case 'quiz':
        return <HelpCircle size={17} />;
    }
  };

  const requestTeacherReply = async (conversationToSend: AiTeacherMessage[]) => {
    setIsLoading(true);
    setErrorMessage(null);
    setLastFailedMessages(null);

    try {
      const latestUserMessage =
        [...conversationToSend]
          .reverse()
          .find((m) => m.role === 'user')?.content ?? '';

      const canAttachDocuments = consentedDocs.length > 0;
      const retrieval = canAttachDocuments
        ? await retrieveRelevantExcerpts({
            query: latestUserMessage,
            consentedDocuments: consentedDocs,
          })
        : null;

      const requestBody: Record<string, unknown> = {
        messages: conversationToSend.slice(-12).map((m) => ({
          role: m.role,
          content: m.content,
        })),
        mode: selectedMode,
        language: selectedLanguage,
        context: {
          subject: selectedMaterial.subject,
          topic: selectedMaterial.topic,
          materialTitle: selectedMaterial.title,
        },
      };

      if (canAttachDocuments && retrieval) {
        requestBody.documentConsentConfirmed = true;
        requestBody.documentExcerpts = retrieval.excerpts;
        requestBody.noRelevantPassageFound = retrieval.noRelevantPassageFound;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (typeof getAuthToken === 'function') {
        try {
          const token = await getAuthToken();
          if (token) {
            headers.Authorization = `Bearer ${token}`;
          }
        } catch {
          // Proceed without bearer header if token lookup fails
        }
      }

      const response = await fetch('/api/ai-teacher', {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      });

      let data: Partial<AiTeacherApiResponse> & { error?: string } = {};
      try {
        data = (await response.json()) as Partial<AiTeacherApiResponse> & {
          error?: string;
        };
      } catch {
        data = {};
      }

      if (!response.ok || typeof data.reply !== 'string') {
        throw new Error(
          data.error ||
            `Request failed with status ${response.status}. Please try again.`
        );
      }

      const assistantReply: AiTeacherMessage = {
        id: `msg-assistant-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toISOString(),
        mode: data.mode ?? selectedMode,
        language: data.language ?? selectedLanguage,
        isDemo: data.isDemo ?? true,
        provider: data.provider ?? 'local-demo',
        model: data.model,
        citations: Array.isArray(data.citations) ? data.citations : undefined,
        groundedUsed: Boolean(data.groundedUsed),
        noRelevantPassageFound: Boolean(data.noRelevantPassageFound),
      };

      setProviderStatus({
        provider: assistantReply.provider ?? 'local-demo',
        isDemo: Boolean(assistantReply.isDemo),
        ready: true,
        model: assistantReply.model ?? 'local-demo',
      });

      setMessages((prev) => [...prev, assistantReply]);
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 30);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reach /api/ai-teacher. Check that the local server is running.';
      setErrorMessage(msg);
      setLastFailedMessages(conversationToSend);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssistClick = (promptTemplate: string) => {
    setDraftMessage(promptTemplate);
    composerInputRef.current?.focus();
  };

  const handleClearDraft = () => {
    setDraftMessage('');
    composerInputRef.current?.focus();
  };

  const handleClearConversation = () => {
    setMessages([]);
    setErrorMessage(null);
    setLastFailedMessages(null);
    composerInputRef.current?.focus();
  };

  const handleComposerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftMessage.trim();
    if (!trimmed || isLoading) return;

    const userMsg: AiTeacherMessage = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
      mode: selectedMode,
      language: selectedLanguage,
    };

    const nextConversation = [...messages, userMsg];
    setMessages(nextConversation);
    setDraftMessage('');
    await requestTeacherReply(nextConversation);
  };

  const handleRetry = async () => {
    if (!lastFailedMessages || isLoading) return;
    await requestTeacherReply(lastFailedMessages);
  };

  const selectedDocs = lockerDocuments.filter((doc) =>
    selectedDocumentIds.includes(doc.id)
  );
  const consentedDocs = lockerDocuments.filter((doc) =>
    consentedDocumentIds.includes(doc.id)
  );
  const hasActiveSharingConsent = consentedDocs.length > 0;
  const hasUnconsentedSelections = selectedDocumentIds.some(
    (id) => !consentedDocumentIds.includes(id)
  );

  const handleToggleDocumentSelection = (docId: string) => {
    setConsentFeedback(null);
    setSelectedDocumentIds((prev) => {
      const exists = prev.includes(docId);
      if (exists) {
        // Deselecting immediately revokes consent for that document
        setConsentedDocumentIds((cPrev) => cPrev.filter((id) => id !== docId));
        return prev.filter((id) => id !== docId);
      }
      return [...prev, docId];
    });
  };

  const handleOpenConsentDialog = () => {
    if (selectedDocs.length === 0) return;
    setConsentFeedback(null);
    setIsConsentModalOpen(true);
  };

  const handleAcceptConsent = () => {
    setConsentedDocumentIds(selectedDocs.map((doc) => doc.id));
    setIsConsentModalOpen(false);
    setConsentFeedback(null);
  };

  const handleDeclineConsent = () => {
    setIsConsentModalOpen(false);
    setConsentFeedback(
      'Sharing declined — your selected Study Locker documents remain strictly private on this device.'
    );
  };

  const handleStopSharing = () => {
    setConsentedDocumentIds([]);
    setConsentFeedback(
      'Sharing stopped — no Study Locker document content will be included in subsequent requests.'
    );
  };

  const handleRemoveContext = () => {
    setConsentedDocumentIds([]);
    setSelectedDocumentIds([]);
    setConsentFeedback(
      'Study Locker document context removed. All files remain private on your device.'
    );
  };

  const renderStudyLockerSelector = (compact = false) => (
    <div className={`ait-doc-picker ${compact ? 'compact' : ''}`}>
      <div className="ait-doc-picker-head">
        <div className="ait-doc-picker-title-wrap">
          <span className="ait-field-label">
            Study Locker Documents (Optional Context)
          </span>
          <span
            className={`ait-share-state-pill ${
              hasActiveSharingConsent ? 'active' : 'off'
            }`}
          >
            {hasActiveSharingConsent ? (
              <>
                <CheckCircle2 size={12} aria-hidden="true" />
                <span>Sharing Active ({consentedDocs.length})</span>
              </>
            ) : (
              <>
                <Lock size={12} aria-hidden="true" />
                <span>Sharing Off (Private)</span>
              </>
            )}
          </span>
        </div>

        <button
          type="button"
          className="ait-refresh-docs-btn"
          onClick={() => {
            void refreshStudyDocuments();
          }}
          disabled={isLoadingDocs}
          title="Reload indexed PDFs and notes from Study Locker"
        >
          <RefreshCw
            size={13}
            className={isLoadingDocs ? 'ait-spin' : ''}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {lockerDocuments.length === 0 ? (
        <p className="ait-doc-empty">
          No indexed PDFs or private notes found yet. Upload a selectable-text PDF or create a note in <strong>My Study Locker</strong> first.
        </p>
      ) : (
        <ul className="ait-doc-list" aria-label="Study Locker documents">
          {lockerDocuments.map((doc) => {
            const isChecked = selectedDocumentIds.includes(doc.id);
            const isConsented = consentedDocumentIds.includes(doc.id);
            return (
              <li
                key={doc.id}
                className={`ait-doc-item ${isChecked ? 'selected' : ''} ${
                  !doc.eligible ? 'disabled' : ''
                }`}
              >
                <label className="ait-doc-label">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={!doc.eligible}
                    onChange={() => handleToggleDocumentSelection(doc.id)}
                  />
                  <div className="ait-doc-info">
                    <div className="ait-doc-name-row">
                      <span className="ait-doc-name">{doc.title}</span>
                      <span className="hd-space-badge space-private">
                        <Lock size={10} aria-hidden="true" />
                        <span>{doc.privacySpace}</span>
                      </span>
                    </div>
                    <div className="ait-doc-meta-row">
                      <span
                        className={`ait-doc-status ${
                          doc.eligible ? 'ready' : 'unavailable'
                        }`}
                      >
                        {!doc.eligible && (
                          <FileWarning size={12} aria-hidden="true" />
                        )}
                        <span>{doc.statusLabel}</span>
                      </span>
                      {doc.sourceKind === 'pdf' && doc.eligible && (
                        <span>
                          · {doc.pageCount}{' '}
                          {doc.pageCount === 1 ? 'page' : 'pages'}
                        </span>
                      )}
                      {isConsented && (
                        <span className="ait-doc-consented-tag">
                          · Consent Active
                        </span>
                      )}
                    </div>
                    {doc.ineligibleReason && (
                      <span className="ait-doc-ineligible-note">
                        {doc.ineligibleReason}
                      </span>
                    )}
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {selectedDocs.length > 0 && hasUnconsentedSelections && (
        <div className="ait-doc-consent-prompt">
          <span className="ait-doc-consent-prompt-copy">
            {selectedDocs.length}{' '}
            {selectedDocs.length === 1 ? 'document' : 'documents'} selected locally — explicit consent is required before excerpts can be used.
          </span>
          <button
            type="button"
            className="btn btn-primary ait-doc-consent-btn"
            onClick={handleOpenConsentDialog}
          >
            Review &amp; Enable Sharing
          </button>
        </div>
      )}

      {(hasActiveSharingConsent || selectedDocs.length > 0) && (
        <div className="ait-doc-controls-row">
          {hasActiveSharingConsent && (
            <button
              type="button"
              className="btn btn-secondary-outline ait-stop-share-btn"
              onClick={handleStopSharing}
            >
              <ShieldOff size={14} aria-hidden="true" />
              <span>Stop Sharing</span>
            </button>
          )}
          <button
            type="button"
            className="hd-clear-btn"
            onClick={handleRemoveContext}
          >
            Remove Context
          </button>
        </div>
      )}

      {consentFeedback && (
        <p className="ait-consent-feedback" role="status">
          {consentFeedback}
        </p>
      )}
    </div>
  );

  const canSend = draftMessage.trim().length > 0 && !isLoading;
  const isNearOrOverLimit = draftMessage.trim().length > 850;
  const isLiveAiProvider = isLiveRemoteProvider(
    providerStatus.provider,
    providerStatus.isDemo
  );
  const providerLabel = getProviderDisplayName(providerStatus.provider);
  const isProviderConfigured = Boolean(
    providerStatus.configured ?? providerStatus.ready
  );

  return (
    <div className="ait-root">
      {/* Workspace Header: Sage Identity + Teaching Modes + Language Selection */}
      <header className="ait-header-card">
        <div className="ait-header-top">
          <div className="ait-identity">
            <div className="ait-sage-avatar" aria-hidden="true">
              <Sparkles size={24} />
            </div>
            <div className="ait-identity-copy">
              <div className="ait-identity-title-row">
                <h1 className="ait-title">Sage · AI Teacher</h1>
                <span className="ait-values-pill">
                  <span className="nav-dot" aria-hidden="true" />
                  <span>Patient · Humble · Respectful</span>
                </span>
              </div>
              <p className="ait-intro-quote">
                &ldquo;I&apos;m here to help you understand, not just memorize. Ask as many questions as you need.&rdquo;
              </p>
            </div>
          </div>

          <div className="ait-lang-group" role="group" aria-label="Teaching language">
            <span className="ait-lang-label">Language:</span>
            {AI_TEACHER_LANGUAGES.map((lang) => {
              const isSelected = lang === selectedLanguage;
              return (
                <button
                  key={lang}
                  type="button"
                  className={`ait-lang-btn ${isSelected ? 'active' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedLanguage(lang)}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </div>

        {/* Teaching Modes Selector */}
        <div className="ait-modes-wrap">
          <div
            className="ait-modes-grid"
            role="radiogroup"
            aria-label="Teaching mode"
          >
            {AI_TEACHER_MODES.map((mode) => {
              const isSelected = mode.id === selectedMode;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`ait-mode-btn ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedMode(mode.id)}
                >
                  <div className="ait-mode-head">
                    <span className="ait-mode-label">{mode.label}</span>
                    <span className="ait-mode-icon" aria-hidden="true">
                      {renderModeIcon(mode.id)}
                    </span>
                  </div>
                  <span className="ait-mode-desc">{mode.description}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 2-Column Workspace: Conversation (8 cols) + Context & Promise (4 cols) */}
      <div className="ait-workspace-grid">
        {/* Central Conversation Area */}
        <section aria-label="AI Teacher Conversation" className="ait-chat-panel">
          <div className="ait-chat-subheader">
            <div className="ait-chat-topic">
              <Code2 size={18} className="ait-primary-icon" aria-hidden="true" />
              <span className="ait-chat-topic-title">
                {selectedMaterial.subject} · {selectedMaterial.topic}
              </span>
            </div>
            <div className="ait-chat-badges">
              <span className="ait-mode-lang-badge">
                {activeMode.label} · {selectedLanguage}
              </span>
              {isLiveAiProvider ? (
                isProviderConfigured ? (
                  <StatusBadge
                    status="interactive"
                    label={`${providerLabel} Active · ${providerStatus.model}`}
                  />
                ) : (
                  <StatusBadge
                    status="placeholder"
                    label={`${providerLabel} Key Missing (.env.local)`}
                  />
                )
              ) : (
                <StatusBadge status="demo" label="Safe Demo Mode (No API Key)" />
              )}
              {messages.length > 0 && (
                <button
                  type="button"
                  className="gl-reset-btn"
                  onClick={handleClearConversation}
                  title="Clear conversation history"
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Clear Chat</span>
                </button>
              )}
            </div>
          </div>

          <div className="ait-chat-history" aria-live="polite">
            {messages.length === 0 ? (
              <div className="ait-empty-state">
                <div className="ait-sage-avatar" aria-hidden="true">
                  <Sparkles size={22} />
                </div>
                <h2 className="hd-card-title">
                  Start a study conversation with Sage
                </h2>
                <p className="ait-empty-desc">
                  Ask a question below in <strong>{selectedLanguage}</strong> using{' '}
                  <strong>{activeMode.label}</strong>.{' '}
                  {isLiveAiProvider ? (
                    isProviderConfigured ? (
                      <>
                        Replies are powered by <strong>{providerLabel} ({providerStatus.model})</strong> via server-side <code>/api/ai-teacher</code>. Study Locker files stay private on your device.
                      </>
                    ) : (
                      <>
                        {providerLabel} mode is selected on the server, but a server-side API key is not configured in <code>.env.local</code> yet.
                      </>
                    )
                  ) : (
                    <>
                      Safe Demo Mode is active on the server, so replies run locally on your device and are clearly labelled.
                    </>
                  )}
                </p>
                <div className="ait-starter-list">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="ait-starter-btn"
                      onClick={() => handleAssistClick(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="ait-msg-student-wrap">
                    <div className="ait-msg-student-col">
                      <span className="ait-msg-meta">
                        You · {formatMessageTime(msg.timestamp)}
                      </span>
                      <div className="ait-msg-student-bubble">
                        <p>{msg.content}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <article key={msg.id} className="ait-msg-teacher-row">
                    <div
                      className="ait-sage-avatar ait-sage-avatar-sm"
                      aria-hidden="true"
                    >
                      <Sparkles size={16} />
                    </div>
                    <div className="ait-msg-teacher-col">
                      <div className="ait-msg-teacher-meta">
                        <span className="ait-msg-author">Sage</span>
                        <span className="ait-msg-meta">
                          {formatMessageTime(msg.timestamp)} ·{' '}
                          {AI_TEACHER_MODES.find((m) => m.id === msg.mode)?.label ??
                            'Concept Mode'}
                        </span>
                        {msg.isDemo ? (
                          <span className="ait-demo-reply-pill">
                            Local Demo Response
                          </span>
                        ) : (
                          (msg.provider === 'gemini' ||
                            msg.provider === 'openrouter') && (
                            <span className="ait-gemini-reply-pill">
                              {getProviderDisplayName(msg.provider)} ·{' '}
                              {msg.model ?? msg.provider}
                            </span>
                          )
                        )}
                      </div>
                      <div className="ait-msg-teacher-bubble">
                        <SageMarkdown content={msg.content} />
                        {msg.citations && msg.citations.length > 0 && (
                          <div className="ait-msg-citations">
                            <span className="ait-msg-citations-label">
                              Cited sources:
                            </span>
                            <div className="ait-msg-citation-pills">
                              {msg.citations.map((cit) => (
                                <span
                                  key={`${msg.id}-${cit.citationLabel}`}
                                  className="ait-citation-pill"
                                >
                                  {cit.citationLabel}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {(!msg.citations || msg.citations.length === 0) &&
                          msg.noRelevantPassageFound && (
                            <span className="ait-msg-no-match">
                              No supporting passage found in the selected Study Locker documents.
                            </span>
                          )}
                      </div>
                    </div>
                  </article>
                )
              )
            )}

            {isLoading && (
              <div className="ait-loading-row" role="status">
                <Loader2 size={16} className="ait-spin" aria-hidden="true" />
                <span>
                  {isLiveAiProvider && isProviderConfigured
                    ? `Sage is thinking in ${activeMode.label.toLowerCase()} via ${providerLabel}...`
                    : `Sage is preparing a ${activeMode.label.toLowerCase()} demo response...`}
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="ait-error-box" role="alert">
                <div className="ait-error-main">
                  <AlertCircle size={17} aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
                <div className="ait-error-actions">
                  {lastFailedMessages && (
                    <button
                      type="button"
                      className="btn btn-secondary-outline"
                      onClick={handleRetry}
                      disabled={isLoading}
                    >
                      <RotateCcw size={14} />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="hd-clear-btn"
                    onClick={() => {
                      setErrorMessage(null);
                      setLastFailedMessages(null);
                    }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Learning Assistance Quick Actions + Active Sharing Status + Composer */}
          <div className="ait-composer-panel">
            {hasActiveSharingConsent && (
              <div className="ait-sharing-active-bar" role="status">
                <div className="ait-sharing-active-copy">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>
                    <strong>Document Sharing Active (Session):</strong>{' '}
                    {consentedDocs
                      .map((d) =>
                        d.sourceKind === 'pdf'
                          ? `${d.title} (${d.pageCount}p)`
                          : d.title
                      )
                      .join(', ')}
                    {' · '}
                    <span>Only relevant excerpts matching your question are shared</span>
                  </span>
                </div>
                <div className="ait-sharing-active-actions">
                  <button
                    type="button"
                    className="ait-stop-inline-btn"
                    onClick={handleStopSharing}
                  >
                    <ShieldOff size={13} aria-hidden="true" />
                    <span>Stop Sharing</span>
                  </button>
                  <button
                    type="button"
                    className="hd-clear-btn"
                    onClick={handleRemoveContext}
                  >
                    Remove Context
                  </button>
                </div>
              </div>
            )}

            {isDocPickerOpen && (
              <div className="ait-composer-doc-drawer">
                <div className="ait-composer-doc-drawer-head">
                  <strong>Select Study Locker Context (Optional)</strong>
                  <button
                    type="button"
                    className="icon-ghost-btn"
                    onClick={() => setIsDocPickerOpen(false)}
                    aria-label="Close document picker"
                  >
                    <X size={15} />
                  </button>
                </div>
                {renderStudyLockerSelector(true)}
              </div>
            )}

            <div
              className="ait-assist-row"
              role="group"
              aria-label="Learning assistance actions"
            >
              {AI_TEACHER_ASSIST_ACTIONS.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className="ait-assist-btn"
                  onClick={() => handleAssistClick(action.promptTemplate)}
                >
                  {action.label}
                </button>
              ))}
            </div>

            <form className="ait-composer-form" onSubmit={handleComposerSubmit}>
              <button
                type="button"
                className={`ait-composer-icon-btn ${
                  isDocPickerOpen || hasActiveSharingConsent ? 'active' : ''
                }`}
                onClick={() => {
                  const next = !isDocPickerOpen;
                  setIsDocPickerOpen(next);
                  if (next) void refreshStudyDocuments();
                }}
                aria-expanded={isDocPickerOpen}
                aria-label="Select Study Locker documents"
                title="Select indexed Study Locker PDFs or notes as optional context"
              >
                <Paperclip size={18} />
              </button>

              <input
                ref={composerInputRef}
                type="text"
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                placeholder="Ask Sage a question, or pick a prompt above..."
                aria-label="Ask Sage a question"
                className="ait-composer-input"
              />

              {isNearOrOverLimit && (
                <span
                  className={`ait-char-count ${
                    draftMessage.trim().length > MAX_CLIENT_PROMPT_PREVIEW
                      ? 'over'
                      : ''
                  }`}
                >
                  {draftMessage.trim().length}/{MAX_CLIENT_PROMPT_PREVIEW}
                </span>
              )}

              {draftMessage && (
                <button
                  type="button"
                  className="hd-clear-btn"
                  onClick={handleClearDraft}
                >
                  Clear
                </button>
              )}

              <button
                type="button"
                className="ait-composer-icon-btn"
                disabled
                aria-label="Voice input (coming soon)"
                title="Coming soon: Voice interaction is not connected yet"
              >
                <Mic size={18} />
              </button>

              <button
                type="submit"
                className="btn btn-primary ait-send-btn"
                disabled={!canSend}
                title={
                  canSend
                    ? 'Send message to /api/ai-teacher'
                    : 'Enter a message first'
                }
              >
                <span>{isLoading ? 'Sending' : 'Send'}</span>
                <Send size={15} />
              </button>
            </form>

            <div className="ait-composer-note">
              {isLiveAiProvider ? (
                isProviderConfigured ? (
                  <>
                    <StatusBadge status="interactive" label={`${providerLabel} Active`} />
                    <span>
                      Connected via server-side <code>/api/ai-teacher</code> ({providerStatus.model}). API keys stay on the server; Study Locker files stay private unless explicitly consented. Voice input is coming soon.
                    </span>
                  </>
                ) : (
                  <>
                    <StatusBadge status="placeholder" label={`${providerLabel} Setup Needed`} />
                    <span>
                      {providerLabel} mode is selected on the server without an API key in <code>.env.local</code>. Add a server-side key or switch back to demo mode.
                    </span>
                  </>
                )
              ) : (
                <>
                  <StatusBadge status="demo" label="Safe Demo Mode" />
                  <span>
                    Connected to local <code>/api/ai-teacher</code> in Safe Demo Mode—no messages or Study Locker files are sent externally. Voice input is coming soon.
                  </span>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Learning Context Panel + Our Teaching Promise */}
        <aside
          aria-label="Learning Context and Teaching Promise"
          className="ait-aside"
        >
          {/* Learning Context Panel */}
          <section aria-labelledby="context-heading" className="ait-context-card">
            <header className="ait-context-header">
              <h2 id="context-heading" className="hd-section-title">
                Learning context
              </h2>
              <GraduationCap size={20} className="ait-primary-icon" aria-hidden="true" />
            </header>

            <dl className="ait-context-dl">
              <div className="ait-context-box">
                <dt>Course</dt>
                <dd>{formatCourseBranch(profile)}</dd>
              </div>
              <div className="ait-context-box">
                <dt>Semester</dt>
                <dd>{profile.semester}</dd>
              </div>
            </dl>

            <div className="ait-context-details">
              <div className="ait-context-field">
                <span className="ait-field-label">Current Subject</span>
                <span className="ait-field-value">{selectedMaterial.subject}</span>
              </div>
              <div className="ait-context-field">
                <span className="ait-field-label">Relevant Topic</span>
                <span className="ait-field-value-plain">{selectedMaterial.topic}</span>
              </div>
              <div className="ait-context-field">
                <span className="ait-field-label">Active Mode &amp; Language</span>
                <span className="ait-field-value-plain">
                  {activeMode.label} · {selectedLanguage}
                </span>
              </div>
            </div>

            <div className="ait-materials-section">
              <span className="ait-field-label">
                Selected Study Material (click to switch context)
              </span>
              <div className="ait-materials-list">
                {AI_TEACHER_CONTEXT_MATERIALS.map((material) => {
                  const isActive = material.id === selectedMaterial.id;
                  return (
                    <button
                      key={material.id}
                      type="button"
                      className={`ait-material-row ${isActive ? 'active' : ''}`}
                      onClick={() => setSelectedMaterialId(material.id)}
                      aria-pressed={isActive}
                    >
                      <span className="ait-material-left">
                        {material.kind === 'code' ? (
                          <Terminal size={17} className="ait-primary-icon" aria-hidden="true" />
                        ) : (
                          <FileText size={17} className="ait-secondary-icon" aria-hidden="true" />
                        )}
                        <span className="ait-material-name">{material.title}</span>
                      </span>
                      {material.isPrivate ? (
                        <span className="hd-space-badge space-private">
                          <Lock size={12} aria-hidden="true" />
                          <span>{material.badgeLabel}</span>
                        </span>
                      ) : (
                        <span className="ait-page-pill">{material.badgeLabel}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {renderStudyLockerSelector(false)}

            {/* Source Reference Area (Grounded Citations) */}
            {(() => {
              const latestAssistant = [...messages]
                .reverse()
                .find((m) => m.role === 'assistant');
              const activeCitations = latestAssistant?.citations ?? [];

              return (
                <div className="ait-source-box">
                  <div className="ait-source-head">
                    <div className="ait-source-title-wrap">
                      <FileSearch
                        size={16}
                        className="ait-tertiary-icon"
                        aria-hidden="true"
                      />
                      <span className="ait-source-title">
                        Source Reference Area
                      </span>
                    </div>
                    {activeCitations.length > 0 ? (
                      <StatusBadge
                        status="interactive"
                        label={`${activeCitations.length} Cited ${
                          activeCitations.length === 1 ? 'Source' : 'Sources'
                        }`}
                      />
                    ) : latestAssistant?.noRelevantPassageFound ? (
                      <StatusBadge status="demo" label="No Match Found" />
                    ) : hasActiveSharingConsent ? (
                      <StatusBadge status="interactive" label="Context Ready" />
                    ) : (
                      <StatusBadge status="demo" label="Private · Off" />
                    )}
                  </div>

                  {activeCitations.length > 0 ? (
                    <ul
                      className="ait-source-list"
                      aria-label="Cited Study Locker sources"
                    >
                      {activeCitations.map((cit) => (
                        <li
                          key={`${latestAssistant?.id}-${cit.citationLabel}`}
                          className="ait-source-item"
                        >
                          <div className="ait-source-item-head">
                            <strong>{cit.fileName}</strong>
                            <span className="ait-page-pill">
                              {cit.sourceKind === 'pdf' &&
                              typeof cit.pageNumber === 'number'
                                ? `Page ${cit.pageNumber}`
                                : 'Local Note'}
                            </span>
                          </div>
                          <p className="ait-source-snippet">
                            &ldquo;{cit.snippet}&rdquo;
                          </p>
                          <span className="ait-source-cite-tag">
                            Supports claims cited as {cit.citationLabel}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : latestAssistant?.noRelevantPassageFound ? (
                    <p className="ait-source-copy">
                      No supporting passage matching your last question was retrieved from the selected Study Locker documents.
                    </p>
                  ) : hasActiveSharingConsent ? (
                    <p className="ait-source-copy">
                      Sharing is active for {consentedDocs.length} Study Locker{' '}
                      {consentedDocs.length === 1 ? 'document' : 'documents'}. Ask a question to view the exact cited filename, page number, and supporting excerpt.
                    </p>
                  ) : (
                    <p className="ait-source-copy">
                      No Study Locker documents are shared. Select an indexed PDF or private note above and confirm consent to enable page-cited answers.
                    </p>
                  )}
                </div>
              );
            })()}
          </section>

          {/* Our Teaching Promise */}
          <section aria-labelledby="promise-heading" className="ait-promise-card">
            <header className="ait-promise-header">
              <ShieldCheck size={20} className="ait-secondary-icon" aria-hidden="true" />
              <h2 id="promise-heading" className="ait-promise-title">
                Our Teaching Promise
              </h2>
            </header>
            <ul className="ait-promise-list">
              <li>
                <Check size={16} className="ait-promise-check" aria-hidden="true" />
                <span>
                  Patient, humble, and gender-neutral — no judgment for repeated questions.
                </span>
              </li>
              <li>
                <Check size={16} className="ait-promise-check" aria-hidden="true" />
                <span>
                  Changes teaching strategy and offers different explanations whenever you struggle.
                </span>
              </li>
              <li>
                <Check size={16} className="ait-promise-check" aria-hidden="true" />
                <span>
                  Strict about learning discipline, never rude — encourages independent thinking over memorization.
                </span>
              </li>
              <li>
                <Check size={16} className="ait-promise-check" aria-hidden="true" />
                <span>
                  Respectful, age-appropriate guidance in English, हिंदी, and ગુજરાતી.
                </span>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      <DocumentConsentModal
        isOpen={isConsentModalOpen}
        selectedDocuments={selectedDocs}
        isLiveProviderActive={isLiveAiProvider && isProviderConfigured}
        providerLabel={providerLabel}
        onAccept={handleAcceptConsent}
        onDecline={handleDeclineConsent}
      />
    </div>
  );
}
