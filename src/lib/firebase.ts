import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  providerId: string;
  emailVerified: boolean;
}

export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export function getFirebasePublicConfig(): FirebasePublicConfig | null {
  const env =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env
      : ({} as Record<string, string | undefined>);
  const apiKey = (env.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = (env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const projectId = (env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const appId = (env.VITE_FIREBASE_APP_ID || '').trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET || '').trim() || undefined,
    messagingSenderId:
      (env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim() || undefined,
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebasePublicConfig() !== null;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let persistencePromise: Promise<void> | null = null;

export function getFirebaseAuthInstance(): Auth | null {
  const cfg = getFirebasePublicConfig();
  if (!cfg) return null;

  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
    persistencePromise = setPersistence(cachedAuth, browserLocalPersistence).catch(
      () => {
        // Fallback silently if browser restricts IndexedDB/local persistence
      }
    );
  }
  return cachedAuth;
}

export async function ensureAuthPersistence(): Promise<void> {
  getFirebaseAuthInstance();
  if (persistencePromise) {
    await persistencePromise;
  }
}

export function toAuthUser(fbUser: User): AuthUser {
  const providerDataId = fbUser.providerData?.[0]?.providerId || 'password';
  return {
    uid: fbUser.uid,
    email: fbUser.email || '',
    displayName:
      fbUser.displayName?.trim() ||
      (fbUser.email ? fbUser.email.split('@')[0] : 'Student'),
    providerId: providerDataId,
    emailVerified: fbUser.emailVerified,
  };
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please double-check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please log in or reset your password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Your password is too weak. Use at least 6 characters with a mix of letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching authentication servers. Check your connection and retry.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google Sign-In was closed before finishing. Try again whenever you are ready.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and retry.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication settings yet. Add it under Authorized Domains in Firebase Console.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication Console yet.';
    case 'auth/user-token-expired':
    case 'auth/requires-recent-login':
      return 'Your session has expired. Please log in again to continue.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return 'Authentication request failed. Please try again.';
  }
}

export interface AuthServiceAdapter {
  isConfigured: () => boolean;
  subscribe: (callback: (user: AuthUser | null) => void) => () => void;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<AuthUser>;
  signInWithEmail: (email: string, password: string) => Promise<AuthUser>;
  signInWithGoogle: () => Promise<AuthUser>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

export const firebaseAuthAdapter: AuthServiceAdapter = {
  isConfigured: isFirebaseConfigured,

  subscribe(callback) {
    const auth = getFirebaseAuthInstance();
    if (!auth) {
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(auth, (fbUser) => {
      callback(fbUser ? toAuthUser(fbUser) : null);
    });
  },

  async signUpWithEmail(name, email, password) {
    const auth = getFirebaseAuthInstance();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* variables to .env.'
      );
    }
    await ensureAuthPersistence();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const trimmedName = name.trim();
    if (trimmedName) {
      await updateProfile(cred.user, { displayName: trimmedName });
    }
    return {
      ...toAuthUser(cred.user),
      displayName: trimmedName || toAuthUser(cred.user).displayName,
    };
  },

  async signInWithEmail(email, password) {
    const auth = getFirebaseAuthInstance();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* variables to .env.'
      );
    }
    await ensureAuthPersistence();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return toAuthUser(cred.user);
  },

  async signInWithGoogle() {
    const auth = getFirebaseAuthInstance();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* variables to .env.'
      );
    }
    await ensureAuthPersistence();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return toAuthUser(cred.user);
  },

  async sendPasswordReset(email) {
    const auth = getFirebaseAuthInstance();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* variables to .env.'
      );
    }
    await sendPasswordResetEmail(auth, email.trim());
  },

  async signOut() {
    const auth = getFirebaseAuthInstance();
    if (!auth) return;
    await firebaseSignOut(auth);
  },

  async getIdToken() {
    const auth = getFirebaseAuthInstance();
    if (!auth?.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  },
};
