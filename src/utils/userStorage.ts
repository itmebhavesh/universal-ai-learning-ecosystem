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

/**
 * Safely copies legacy pre-auth localStorage keys into the first signed-in
 * user's isolated namespace once without overwriting existing user data and
 * without sharing those files with any subsequent account.
 */
export function migrateLegacyLocalDataForUser(uid: string): {
  migratedCount: number;
  migratedOwnerUid: string | null;
} {
  if (!uid) return { migratedCount: 0, migratedOwnerUid: null };
  try {
    const existingClaim = window.localStorage.getItem(LEGACY_MIGRATION_SENTINEL);
    if (existingClaim) {
      return { migratedCount: 0, migratedOwnerUid: existingClaim };
    }

    let migratedCount = 0;
    for (const baseKey of LEGACY_STORAGE_KEYS) {
      const legacyVal = window.localStorage.getItem(baseKey);
      if (legacyVal === null) continue;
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
