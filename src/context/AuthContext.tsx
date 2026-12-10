import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  firebaseAuthAdapter,
  mapFirebaseAuthError,
  type AuthServiceAdapter,
  type AuthUser,
} from '../lib/firebase';
import {
  isUserOnboardingComplete,
  markUserOnboardingComplete,
  migrateLegacyLocalDataForUser,
  scopedGetItem,
  setActiveUserUid,
} from '../utils/userStorage';
import { STUDENT_PROFILE_STORAGE_KEY } from '../utils/studentProfileStore';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  isAuthConfigured: boolean;
  needsOnboarding: boolean;
  signUp: (name: string, email: string, password: string) => Promise<AuthUser>;
  logIn: (email: string, password: string) => Promise<AuthUser>;
  logInWithGoogle: () => Promise<AuthUser>;
  requestPasswordReset: (email: string) => Promise<void>;
  logOut: () => Promise<void>;
  completeOnboarding: () => void;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  adapter?: AuthServiceAdapter;
}

export function AuthProvider({
  children,
  adapter = firebaseAuthAdapter,
}: AuthProviderProps) {
  const isAuthConfigured = adapter.isConfigured();
  const [status, setStatus] = useState<AuthStatus>(() =>
    isAuthConfigured ? 'loading' : 'unauthenticated'
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const syncAuthenticatedUser = useCallback(
    (nextUser: AuthUser | null, fromFreshSignup = false) => {
      if (!nextUser) {
        setActiveUserUid(null);
        setUser(null);
        setNeedsOnboarding(false);
        setStatus('unauthenticated');
        return;
      }

      setActiveUserUid(nextUser.uid);
      migrateLegacyLocalDataForUser(nextUser.uid, nextUser.displayName);

      const alreadyCompletedOnboarding = isUserOnboardingComplete(nextUser.uid);
      const hasExistingProfile =
        scopedGetItem(STUDENT_PROFILE_STORAGE_KEY, nextUser.uid) !== null;

      if (fromFreshSignup) {
        setNeedsOnboarding(true);
      } else if (alreadyCompletedOnboarding || hasExistingProfile) {
        if (!alreadyCompletedOnboarding) {
          markUserOnboardingComplete(nextUser.uid);
        }
        setNeedsOnboarding(false);
      } else {
        setNeedsOnboarding(true);
      }

      setUser(nextUser);
      setStatus('authenticated');
    },
    []
  );

  useEffect(() => {
    const unsubscribe = adapter.subscribe((fbUser) => {
      syncAuthenticatedUser(fbUser, false);
    });
    return unsubscribe;
  }, [adapter, syncAuthenticatedUser]);

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const created = await adapter.signUpWithEmail(name, email, password);
        syncAuthenticatedUser(created, true);
        return created;
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [adapter, syncAuthenticatedUser]
  );

  const logIn = useCallback(
    async (email: string, password: string) => {
      try {
        const logged = await adapter.signInWithEmail(email, password);
        syncAuthenticatedUser(logged, false);
        return logged;
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [adapter, syncAuthenticatedUser]
  );

  const logInWithGoogle = useCallback(async () => {
    try {
      const logged = await adapter.signInWithGoogle();
      syncAuthenticatedUser(logged, false);
      return logged;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, [adapter, syncAuthenticatedUser]);

  const requestPasswordReset = useCallback(
    async (email: string) => {
      try {
        await adapter.sendPasswordReset(email);
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [adapter]
  );

  const logOut = useCallback(async () => {
    try {
      await adapter.signOut();
    } finally {
      syncAuthenticatedUser(null, false);
    }
  }, [adapter, syncAuthenticatedUser]);

  const completeOnboarding = useCallback(() => {
    if (user?.uid) {
      markUserOnboardingComplete(user.uid);
    }
    setNeedsOnboarding(false);
  }, [user]);

  const getIdToken = useCallback(() => adapter.getIdToken(), [adapter]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isAuthConfigured,
      needsOnboarding,
      signUp,
      logIn,
      logInWithGoogle,
      requestPasswordReset,
      logOut,
      completeOnboarding,
      getIdToken,
    }),
    [
      status,
      user,
      isAuthConfigured,
      needsOnboarding,
      signUp,
      logIn,
      logInWithGoogle,
      requestPasswordReset,
      logOut,
      completeOnboarding,
      getIdToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
