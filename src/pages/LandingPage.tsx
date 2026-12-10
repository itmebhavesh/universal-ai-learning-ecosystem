import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  FolderLock,
  Gamepad2,
  Globe2,
  Layers,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { LearnovaBrandMark } from '../components/brand/LearnovaBrandMark';
import type { PublicRoutePath } from '../utils/router';

interface LandingPageProps {
  onNavigate: (path: PublicRoutePath) => void;
}

const FEATURES = [
  {
    icon: <Bot size={22} />,
    tone: 'indigo',
    title: 'AI Teacher',
    description:
      'Get patient, step-by-step explanations in English, हिंदी, and ગુજરાતી across Concept, Socratic, and Quiz modes.',
  },
  {
    icon: <FolderLock size={22} />,
    tone: 'violet',
    title: 'Study Locker',
    description:
      'Organize PDFs, PPTs, practical files, and notes in a College → Course → Semester → Subject hierarchy kept private to you.',
  },
  {
    icon: <Compass size={22} />,
    tone: 'blue',
    title: 'Learn Explorer',
    description:
      'Browse structured programming roadmaps, core subjects, books, GitHub repositories, and curated YouTube study playlists.',
  },
  {
    icon: <Gamepad2 size={22} />,
    tone: 'indigo',
    title: 'Game Learning',
    description:
      'Build real mastery through interactive quizzes, respectful hints, XP levels, daily brain boosters, and concept achievements.',
  },
  {
    icon: <TrendingUp size={22} />,
    tone: 'violet',
    title: 'Progress Dashboard',
    description:
      'Track quiz accuracy, learning history, study streaks, and subject strengths backed by your actual study activity.',
  },
  {
    icon: <Globe2 size={22} />,
    tone: 'blue',
    title: 'Multilingual Learning',
    description:
      'Switch effortlessly between English, हिंदी, and ગુજરાતી so complex concepts click in the language you think best in.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Create your account',
    desc: 'Sign up with email or Google and set up your academic profile and preferred language in seconds.',
  },
  {
    num: '02',
    title: 'Choose what you want to learn',
    desc: 'Organize subjects in your private Study Locker or explore guided roadmaps across Computer Science & core courses.',
  },
  {
    num: '03',
    title: 'Learn, practice and track progress',
    desc: 'Study with Sage AI Teacher using explicit page-cited consent, sharpen skills with challenges, and monitor mastery.',
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [legalDialog, setLegalDialog] = useState<'privacy' | 'terms' | 'contact' | null>(null);
  const currentYear = new Date().getFullYear();

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="ln-landing">
      {/* Public Top Navbar */}
      <header className="ln-navbar">
        <div className="ln-container ln-navbar-inner">
          <a
            href="/"
            className="ln-brand-anchor"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('top');
            }}
          >
            <LearnovaBrandMark size="md" />
            <span className="ln-brand-stack">
              <span className="ln-brand-name">Learnova AI</span>
              <span className="ln-brand-tag">Learn smarter. Grow further.</span>
            </span>
          </a>

          <nav className="ln-nav-links" aria-label="Landing Navigation">
            <button
              type="button"
              className="ln-nav-link"
              onClick={() => scrollToSection('top')}
            >
              Home
            </button>
            <button
              type="button"
              className="ln-nav-link"
              onClick={() => scrollToSection('features')}
            >
              Features
            </button>
            <button
              type="button"
              className="ln-nav-link"
              onClick={() => scrollToSection('about')}
            >
              About
            </button>
          </nav>

          <div className="ln-nav-actions">
            <button
              type="button"
              className="ln-btn ln-btn-ghost"
              onClick={() => onNavigate('/login')}
            >
              Log In
            </button>
            <button
              type="button"
              className="ln-btn ln-btn-primary"
              onClick={() => onNavigate('/signup')}
            >
              Get Started
            </button>
          </div>

          <button
            type="button"
            className="ln-mobile-toggle"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {mobileNavOpen && (
          <div className="ln-mobile-menu">
            <button
              type="button"
              className="ln-mobile-link"
              onClick={() => scrollToSection('top')}
            >
              Home
            </button>
            <button
              type="button"
              className="ln-mobile-link"
              onClick={() => scrollToSection('features')}
            >
              Features
            </button>
            <button
              type="button"
              className="ln-mobile-link"
              onClick={() => scrollToSection('about')}
            >
              About
            </button>
            <div className="ln-mobile-cta-group">
              <button
                type="button"
                className="ln-btn ln-btn-outline"
                onClick={() => {
                  setMobileNavOpen(false);
                  onNavigate('/login');
                }}
              >
                Log In
              </button>
              <button
                type="button"
                className="ln-btn ln-btn-primary"
                onClick={() => {
                  setMobileNavOpen(false);
                  onNavigate('/signup');
                }}
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="ln-hero">
          <div className="ln-hero-glow" aria-hidden="true" />
          <div className="ln-container ln-hero-grid">
            <div className="ln-hero-copy">
              <div className="ln-pill-badge">
                <Sparkles size={14} aria-hidden="true" />
                <span>Learnova AI · Student Learning Workspace</span>
              </div>
              <h1 className="ln-hero-title">
                Your Personal AI Learning Universe
              </h1>
              <p className="ln-hero-subtitle">
                Learn anything, understand everything, and grow every day with
                your personal AI-powered learning companion.
              </p>

              <div className="ln-hero-ctas">
                <button
                  type="button"
                  className="ln-btn ln-btn-primary ln-btn-lg"
                  onClick={() => onNavigate('/signup')}
                >
                  <span>Get Started</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="ln-btn ln-btn-outline ln-btn-lg"
                  onClick={() => scrollToSection('features')}
                >
                  Explore Features
                </button>
              </div>

              <ul className="ln-trust-points">
                <li>
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>Private Study Locker with explicit document consent</span>
                </li>
                <li>
                  <Globe2 size={15} aria-hidden="true" />
                  <span>English, हिंदी &amp; ગુજરાતી support</span>
                </li>
                <li>
                  <Lock size={15} aria-hidden="true" />
                  <span>Zero third-party ad tracking</span>
                </li>
              </ul>
            </div>

            {/* Lightweight CSS / Icon Educational Illustration */}
            <div className="ln-hero-visual" aria-hidden="true">
              <div className="ln-showcase-card">
                <div className="ln-showcase-head">
                  <div className="ln-showcase-brand">
                    <LearnovaBrandMark size="sm" />
                    <span>Sage · AI Teacher</span>
                  </div>
                  <span className="ln-status-dot">Concept Mode</span>
                </div>

                <div className="ln-showcase-bubble">
                  <p className="ln-showcase-q">
                    &ldquo;Explain how pointers work using my C notes.&rdquo;
                  </p>
                  <div className="ln-showcase-a">
                    <span className="ln-showcase-cite">
                      [Unit_1_Pointers.pdf, p. 2]
                    </span>
                    <p>
                      A pointer stores the memory address of another variable.
                      Use <code>&amp;x</code> for the address and{' '}
                      <code>*ptr</code> to read its value safely.
                    </p>
                  </div>
                </div>

                <div className="ln-showcase-stats">
                  <div className="ln-mini-stat">
                    <FolderLock size={15} />
                    <div>
                      <strong>Study Locker</strong>
                      <span>Private Indexed PDFs</span>
                    </div>
                  </div>
                  <div className="ln-mini-stat">
                    <Gamepad2 size={15} />
                    <div>
                      <strong>Mastery Arena</strong>
                      <span>XP &amp; Challenges</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="ln-section">
          <div className="ln-container">
            <div className="ln-section-head">
              <span className="ln-eyebrow">Everything You Need to Study</span>
              <h2 className="ln-section-title">
                One Unified Space for Understanding, Organization &amp; Practice
              </h2>
              <p className="ln-section-sub">
                Designed for university students and self-learners who want real
                mastery—not just quick answers.
              </p>
            </div>

            <div className="ln-features-grid">
              {FEATURES.map((feat) => (
                <article key={feat.title} className="ln-feature-card">
                  <div className={`ln-feature-icon tone-${feat.tone}`} aria-hidden="true">
                    {feat.icon}
                  </div>
                  <h3 className="ln-feature-title">{feat.title}</h3>
                  <p className="ln-feature-desc">{feat.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="ln-section ln-section-alt">
          <div className="ln-container">
            <div className="ln-section-head">
              <span className="ln-eyebrow">Simple Workflow</span>
              <h2 className="ln-section-title">How Learnova AI Works</h2>
            </div>

            <div className="ln-steps-grid">
              {STEPS.map((step) => (
                <div key={step.num} className="ln-step-card">
                  <span className="ln-step-num">{step.num}</span>
                  <h3 className="ln-step-title">{step.title}</h3>
                  <p className="ln-step-desc">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* About / Teaching Philosophy */}
        <section id="about" className="ln-section">
          <div className="ln-container ln-about-grid">
            <div className="ln-about-card">
              <div className="ln-about-badge">
                <Layers size={16} aria-hidden="true" />
                <span>Our Educational Promise</span>
              </div>
              <h2 className="ln-section-title">
                Built Around Learning Discipline, Respect, and Privacy
              </h2>
              <p className="ln-about-copy">
                Learnova AI grew out of a clear belief: students never deserve to
                feel judged for asking foundational questions twice. Sage teaches
                with patience, encourages step-by-step independent thinking, and
                keeps your Study Locker documents private unless you explicitly
                consent to share specific pages.
              </p>
            </div>

            <ul className="ln-about-pillars">
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <div>
                  <strong>Zero-Judgment Guidance</strong>
                  <span>Calm, structured mentoring across Concept, Socratic, and Quiz modes.</span>
                </div>
              </li>
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <div>
                  <strong>Private Study Materials</strong>
                  <span>Student files remain isolated per account with explicit session consent.</span>
                </div>
              </li>
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <div>
                  <strong>Lightweight Performance</strong>
                  <span>Fast and responsive across everyday laptops, tablets, and phones.</span>
                </div>
              </li>
            </ul>
          </div>
        </section>

        {/* Final CTA */}
        <section className="ln-final-cta">
          <div className="ln-container ln-cta-box">
            <div className="ln-cta-copy">
              <BookOpen size={24} className="ln-cta-icon" aria-hidden="true" />
              <h2>Your learning journey starts here.</h2>
              <p>
                Create your personal student space and explore AI-assisted
                studying at your own pace.
              </p>
            </div>
            <div className="ln-cta-buttons">
              <button
                type="button"
                className="ln-btn ln-btn-white ln-btn-lg"
                onClick={() => onNavigate('/signup')}
              >
                <span>Start Learning Free</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ln-btn ln-btn-glass ln-btn-lg"
                onClick={() => onNavigate('/login')}
              >
                Log In
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="ln-footer">
        <div className="ln-container ln-footer-inner">
          <div className="ln-footer-brand">
            <div className="ln-footer-brand-row">
              <LearnovaBrandMark size="sm" />
              <strong>Learnova AI</strong>
            </div>
            <p>Learn smarter. Grow further. Your personal AI-powered learning universe.</p>
          </div>

          <div className="ln-footer-links">
            <button type="button" onClick={() => scrollToSection('about')}>
              About
            </button>
            <button type="button" onClick={() => scrollToSection('features')}>
              Features
            </button>
            <button type="button" onClick={() => setLegalDialog('privacy')}>
              Privacy Policy
            </button>
            <button type="button" onClick={() => setLegalDialog('terms')}>
              Terms of Service
            </button>
            <button type="button" onClick={() => setLegalDialog('contact')}>
              Contact
            </button>
          </div>

          <div className="ln-footer-bottom">
            <span>&copy; {currentYear} Learnova AI. Built for students and self-learners.</span>
          </div>
        </div>
      </footer>

      {legalDialog && (
        <div
          className="ln-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLegalDialog(null);
          }}
        >
          <section
            className="ln-legal-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ln-legal-title"
          >
            <header className="ln-legal-head">
              <h2 id="ln-legal-title">
                {legalDialog === 'privacy'
                  ? 'Privacy Policy Summary'
                  : legalDialog === 'terms'
                    ? 'Terms of Service Summary'
                    : 'Contact Learnova AI'}
              </h2>
              <button
                type="button"
                className="icon-ghost-btn"
                onClick={() => setLegalDialog(null)}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </header>
            <div className="ln-legal-body">
              {legalDialog === 'privacy' && (
                <>
                  <p>
                    Each student account&apos;s profile, Study Locker files, extracted
                    PDF text, and AI conversation history are kept isolated per user.
                  </p>
                  <p>
                    Study Locker files are never automatically shared publicly and
                    document excerpts are sent to the configured AI provider only
                    when you explicitly confirm sharing consent in that session.
                  </p>
                </>
              )}
              {legalDialog === 'terms' && (
                <>
                  <p>
                    Learnova AI is an educational study companion designed to aid
                    understanding, practice, and organization. AI responses depend
                    on provider availability and configured free-tier quotas.
                  </p>
                  <p>
                    Please do not upload sensitive personal identity documents,
                    passwords, or confidential third-party records.
                  </p>
                </>
              )}
              {legalDialog === 'contact' && (
                <p>
                  For support, feedback, or academic collaboration inquiries, reach
                  out through your project repository or local administrator contact
                  channel (support@learnova-ai.example).
                </p>
              )}
            </div>
            <div className="ln-legal-foot">
              <button
                type="button"
                className="ln-btn ln-btn-primary"
                onClick={() => setLegalDialog(null)}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
