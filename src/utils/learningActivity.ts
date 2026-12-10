import type {
  LearningActivityEvent,
  ProgressSubjectName,
} from '../types/learning';
import { scopedGetItem, scopedRemoveItem, scopedSetItem } from './userStorage';

export const LEARNING_ACTIVITY_STORAGE_KEY = 'uale_learning_activity_v1';

const MAX_ACTIVITY_EVENTS = 250;

function isValidEvent(item: unknown): item is LearningActivityEvent {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<LearningActivityEvent>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.type === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.subject === 'string' &&
    typeof candidate.timestamp === 'string' &&
    !Number.isNaN(Date.parse(candidate.timestamp))
  );
}

export function loadLearningActivity(): LearningActivityEvent[] {
  try {
    const raw = scopedGetItem(LEARNING_ACTIVITY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEvent);
  } catch {
    return [];
  }
}

export function saveLearningActivity(events: LearningActivityEvent[]): void {
  try {
    scopedSetItem(
      LEARNING_ACTIVITY_STORAGE_KEY,
      JSON.stringify(events.slice(0, MAX_ACTIVITY_EVENTS))
    );
  } catch {
    // Ignore storage quota or restricted-mode failures
  }
}

export function recordLearningActivity(
  input: Omit<LearningActivityEvent, 'id' | 'timestamp'> & {
    timestamp?: string;
  }
): LearningActivityEvent[] {
  const existing = loadLearningActivity();

  if (
    input.dedupeKey &&
    existing.some((event) => event.dedupeKey === input.dedupeKey)
  ) {
    return existing;
  }

  const nextEvent: LearningActivityEvent = {
    ...input,
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
  };

  const updated = [nextEvent, ...existing].slice(0, MAX_ACTIVITY_EVENTS);
  saveLearningActivity(updated);
  return updated;
}

export function clearLearningActivity(): void {
  try {
    scopedRemoveItem(LEARNING_ACTIVITY_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}

export function mapChallengeToProgressSubject(
  challengeId: string
): ProgressSubjectName {
  if (challengeId.startsWith('ch-py-')) {
    return 'Python';
  }
  switch (challengeId) {
    case 'ch-math':
      return 'Mathematics';
    case 'ch-biology':
      return 'Biology';
    case 'ch-accounting':
      return 'Accounting';
    case 'ch-logic':
      return 'Computer Fundamentals';
    case 'ch-dsa':
      return 'Data Structures';
    case 'ch-science':
      return 'Science';
    case 'ch-debug':
    case 'ch-pointers':
    case 'daily-pointers-1':
    default:
      return 'C Programming';
  }
}
