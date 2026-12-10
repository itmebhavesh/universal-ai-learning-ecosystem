/**
 * Per-user storage isolation utilities for Learnova AI.
 * Ensures every student's localStorage state and IndexedDB study documents
 * stay strictly partitioned by authenticated user UID on shared devices.
 */

export const LEGACY_STORAGE_KEYS = [
  'uale_student_profile_v1',
  'uale_study_locker_v1',
  'uale_ai_teacher_v1',
  'uale_learn_explorer_v1',
  'uale_game_learning_v1',
  'uale_learning_activity_v1',
] as const;

export const LEGACY_MIGRATION_SENTINEL = 'learnova_legacy_migrated_v1';
const ONBOARDING_KEY_PREFIX = 'learnova_onboarding_done_v1';

let activeUserUid: string | null = null;

export function setActiveUserUid(uid: string | null): void {
  activeUserUid = uid && uid.trim() ? uid.trim() : null;
}

export function getActiveUserUid(): string | null {
  return activeUserUid;
}

export function getScopedStorageKey(baseKey: string, uid: string | null = activeUserUid): string {
  if (!uid) return baseKey;
  return `${baseKey}__uid_${uid}`;
}

export function scopedGetItem(baseKey: string, uid: string | null = activeUserUid): string | null {
  try {
    return window.localStorage.getItem(getScopedStorageKey(baseKey, uid));
  } catch {
    return null;
  }
}

export function scopedSetItem(
  baseKey: string,
  value: string,
  uid: string | null = activeUserUid
): void {
  try {
    window.localStorage.setItem(getScopedStorageKey(baseKey, uid), value);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function scopedRemoveItem(
  baseKey: string,
  uid: string | null = activeUserUid
): void {
  try {
    window.localStorage.removeItem(getScopedStorageKey(baseKey, uid));
  } catch {
    // Ignore errors
  }
}

export function isUserOnboardingComplete(uid: string): boolean {
  if (!uid) return true;
  try {
    return (
      window.localStorage.getItem(getScopedStorageKey(ONBOARDING_KEY_PREFIX, uid)) ===
      'true'
    );
  } catch {
    return false;
  }
}

export function markUserOnboardingComplete(uid: string): void {
  if (!uid) return;
  try {
    window.localStorage.setItem(
      getScopedStorageKey(ONBOARDING_KEY_PREFIX, uid),
      'true'
    );
  } catch {
    // Ignore errors
  }
}

function isRealLegacyValue(baseKey: string, rawVal: string): boolean {
  try {
    const parsed = JSON.parse(rawVal) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return false;

    if (baseKey === 'uale_student_profile_v1') {
      const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
      return name.length >= 2 && name !== 'Aarav Sharma' && name !== 'Student';
    }
    if (baseKey === 'uale_study_locker_v1') {
      const resources = Array.isArray(parsed.resources) ? parsed.resources : [];
      return resources.some(
        (r) =>
          r &&
          typeof r === 'object' &&
          typeof (r as { id?: unknown }).id === 'string' &&
          !String((r as { id: string }).id).startsWith('slr-')
      );
    }
    if (baseKey === 'uale_ai_teacher_v1') {
      const messages = Array.isArray(parsed.messages) ? parsed.messages : [];
      return messages.length > 0;
    }
    if (baseKey === 'uale_game_learning_v1') {
      const completed = Array.isArray(parsed.completedChallengeIds)
        ? parsed.completedChallengeIds
        : [];
      const submitted =
        typeof parsed.totalSubmitted === 'number' ? parsed.totalSubmitted : 0;
      return completed.length > 0 || submitted > 0;
    }
    if (baseKey === 'uale_learn_explorer_v1') {
      const customPaths = Array.isArray(parsed.customPaths)
        ? parsed.customPaths
        : [];
      return customPaths.length > 0;
    }
    if (baseKey === 'uale_learning_activity_v1') {
      return Array.isArray(parsed) && parsed.length > 0;
    }
    return false;
  } catch {
    return false;
  }
}

function normalizeIdentityName(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Safely preserves genuine non-demo pre-auth user data into the matching
 * signed-in account once, only when a real non-demo profile owner matches
 * the authenticated identity. Ambiguous unscoped keys without matching
 * ownership or demo records are never assigned to a new UID.
 */
export function migrateLegacyLocalDataForUser(
  uid: string,
  userDisplayName?: string | null
): {
  migratedCount: number;
  migratedOwnerUid: string | null;
} {
  if (!uid) return { migratedCount: 0, migratedOwnerUid: null };
  try {
    const existingClaim = window.localStorage.getItem(LEGACY_MIGRATION_SENTINEL);
    if (existingClaim) {
      return { migratedCount: 0, migratedOwnerUid: existingClaim };
    }

    const legacyProfileRaw = window.localStorage.getItem('uale_student_profile_v1');
    if (!legacyProfileRaw || !isRealLegacyValue('uale_student_profile_v1', legacyProfileRaw)) {
      return { migratedCount: 0, migratedOwnerUid: null };
    }

    const legacyProfile = JSON.parse(legacyProfileRaw) as { name?: unknown };
    const legacyOwnerName =
      typeof legacyProfile?.name === 'string'
        ? normalizeIdentityName(legacyProfile.name)
        : '';
    const candidateName = normalizeIdentityName(userDisplayName);

    // Require explicit matching owner identity so ambiguous local keys never leak across accounts.
    if (!legacyOwnerName || !candidateName || legacyOwnerName !== candidateName) {
      return { migratedCount: 0, migratedOwnerUid: null };
    }

    let migratedCount = 0;
    for (const baseKey of LEGACY_STORAGE_KEYS) {
      const legacyVal = window.localStorage.getItem(baseKey);
      if (legacyVal === null || !isRealLegacyValue(baseKey, legacyVal)) continue;
      const targetKey = getScopedStorageKey(baseKey, uid);
      if (window.localStorage.getItem(targetKey) === null) {
        window.localStorage.setItem(targetKey, legacyVal);
        migratedCount += 1;
      }
    }

    if (migratedCount > 0) {
      window.localStorage.setItem(LEGACY_MIGRATION_SENTINEL, uid);
      return { migratedCount, migratedOwnerUid: uid };
    }

    return { migratedCount: 0, migratedOwnerUid: null };
  } catch {
    return { migratedCount: 0, migratedOwnerUid: null };
  }
}

export function getLegacyMigratedOwnerUid(): string | null {
  try {
    return window.localStorage.getItem(LEGACY_MIGRATION_SENTINEL);
  } catch {
    return null;
  }
}
