import type { NavSectionId } from '../types/learning';

export type PublicRoutePath = '/' | '/login' | '/signup' | '/forgot-password';
export type ProtectedRoutePath =
  | '/dashboard'
  | '/ai-teacher'
  | '/study-locker'
  | '/learn-explorer'
  | '/game-learning'
  | '/progress'
  | '/community'
  | '/onboarding';

export type AppRoutePath = PublicRoutePath | ProtectedRoutePath;

export const SECTION_TO_PATH: Record<NavSectionId, ProtectedRoutePath> = {
  home: '/dashboard',
  'ai-teacher': '/ai-teacher',
  'study-locker': '/study-locker',
  learn: '/learn-explorer',
  'game-learning': '/game-learning',
  progress: '/progress',
  community: '/community',
};

export const PATH_TO_SECTION: Record<string, NavSectionId> = {
  '/dashboard': 'home',
  '/ai-teacher': 'ai-teacher',
  '/study-locker': 'study-locker',
  '/learn-explorer': 'learn',
  '/game-learning': 'game-learning',
  '/progress': 'progress',
  '/community': 'community',
};

const PUBLIC_PATHS = new Set<string>([
  '/',
  '/login',
  '/signup',
  '/forgot-password',
]);

const PROTECTED_PATHS = new Set<string>([
  '/dashboard',
  '/ai-teacher',
  '/study-locker',
  '/learn-explorer',
  '/game-learning',
  '/progress',
  '/community',
  '/onboarding',
]);

export function normalizeRoutePath(rawPath: string): AppRoutePath {
  const clean = (rawPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  if (PUBLIC_PATHS.has(clean) || PROTECTED_PATHS.has(clean)) {
    return clean as AppRoutePath;
  }
  return '/';
}

export function isPublicRoute(path: string): path is PublicRoutePath {
  return PUBLIC_PATHS.has(normalizeRoutePath(path));
}

export function isProtectedRoute(path: string): path is ProtectedRoutePath {
  return PROTECTED_PATHS.has(normalizeRoutePath(path));
}

export function getCurrentPathname(): AppRoutePath {
  if (typeof window === 'undefined') return '/';
  return normalizeRoutePath(window.location.pathname);
}

export function navigateTo(
  path: AppRoutePath,
  options: { replace?: boolean } = {}
): void {
  if (typeof window === 'undefined') return;
  const target = normalizeRoutePath(path);
  const current = normalizeRoutePath(window.location.pathname);
  if (current !== target) {
    if (options.replace) {
      window.history.replaceState(null, '', target);
    } else {
      window.history.pushState(null, '', target);
    }
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}
