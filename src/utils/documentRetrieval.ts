import type {
  AiTeacherDocumentCandidate,
  DocumentExcerptPayload,
  StudyLockerResource,
} from '../types/learning';
import { getStudyDocument } from './documentStore';
import { scopedGetItem } from './userStorage';

export const MAX_EXCERPTS = 5;
export const MAX_EXCERPT_CHARS = 1200;
export const MAX_TOTAL_EXCERPT_CHARS = 4000;

const CHUNK_TARGET_CHARS = 850;
const CHUNK_OVERLAP_CHARS = 150;
const LOCKER_STORAGE_KEY = 'uale_study_locker_v1';

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'do',
  'does',
  'explain',
  'for',
  'from',
  'give',
  'how',
  'i',
  'in',
  'is',
  'it',
  'me',
  'my',
  'of',
  'on',
  'or',
  'please',
  'tell',
  'that',
  'the',
  'their',
  'this',
  'to',
  'understand',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'with',
  'you',
  'your',
]);

const SUMMARY_HINT_PATTERN =
  /\b(summar(y|ize|ise)|overview|outline|main points|key takeaways|topics covered|what is this (pdf|document|note) about)\b/i;

interface TextChunk {
  resourceId: string;
  fileName: string;
  sourceKind: 'pdf' | 'note';
  pageNumber?: number;
  text: string;
}

interface ScoredChunk {
  chunk: TextChunk;
  score: number;
}

function readLocalNoteContent(resourceId: string): string | null {
  try {
    const raw = scopedGetItem(LOCKER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { resources?: StudyLockerResource[] };
    if (!Array.isArray(parsed.resources)) return null;
    const match = parsed.resources.find((r) => r.id === resourceId);
    if (!match || typeof match.noteContent !== 'string') return null;
    const trimmed = match.noteContent.trim();
    if (!trimmed || trimmed === '(Empty private note)') return null;
    return trimmed;
  } catch {
    return null;
  }
}

function splitIntoChunks(
  text: string,
  meta: Omit<TextChunk, 'text'>
): TextChunk[] {
  const clean = text.trim();
  if (!clean) return [];

  if (clean.length <= CHUNK_TARGET_CHARS) {
    return [{ ...meta, text: clean.slice(0, MAX_EXCERPT_CHARS) }];
  }

  const chunks: TextChunk[] = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + CHUNK_TARGET_CHARS, clean.length);
    if (end < clean.length) {
      const boundary = clean.lastIndexOf(' ', end);
      if (boundary > start + 250) {
        end = boundary;
      }
    }

    const slice = clean.slice(start, end).trim();
    if (slice) {
      chunks.push({
        ...meta,
        text: slice.slice(0, MAX_EXCERPT_CHARS),
      });
    }

    if (end >= clean.length) break;
    start = Math.max(end - CHUNK_OVERLAP_CHARS, start + 1);
  }

  return chunks;
}

function tokenize(text: string): string[] {
  const rawTokens = text.toLowerCase().match(/[\p{L}\p{N}_*&]+/gu) ?? [];
  const filtered = rawTokens.filter(
    (tok) => tok.length >= 2 && !STOP_WORDS.has(tok)
  );
  return filtered.length > 0 ? filtered : rawTokens.filter((t) => t.length >= 2);
}

function scoreChunk(chunk: TextChunk, query: string, queryTerms: string[]): number {
  const lowerText = chunk.text.toLowerCase();
  const lowerFile = chunk.fileName.toLowerCase();
  const normalizedQuery = query.trim().toLowerCase();

  let score = 0;

  if (normalizedQuery.length >= 4 && lowerText.includes(normalizedQuery)) {
    score += 8;
  }

  if (queryTerms.length === 0) return score;

  let matchedTermCount = 0;
  for (const term of queryTerms) {
    if (lowerFile.includes(term)) {
      score += 1.5;
    }

    let occurrences = 0;
    let searchIdx = 0;
    while (occurrences < 10) {
      const idx = lowerText.indexOf(term, searchIdx);
      if (idx === -1) break;
      occurrences += 1;
      searchIdx = idx + term.length;
    }

    if (occurrences > 0) {
      matchedTermCount += 1;
      score += 1 + Math.log(occurrences);
    }
  }

  if (matchedTermCount > 0) {
    score += (matchedTermCount / queryTerms.length) * 6;
  }

  return score;
}

/**
 * Retrieves up to 5 relevant local excerpts (<= 1,200 chars each, <= 4,000 chars total)
 * exclusively from explicitly consented, eligible Study Locker PDFs & notes.
 */
export async function retrieveRelevantExcerpts({
  query,
  consentedDocuments,
}: {
  query: string;
  consentedDocuments: AiTeacherDocumentCandidate[];
}): Promise<{
  excerpts: DocumentExcerptPayload[];
  noRelevantPassageFound: boolean;
}> {
  const eligibleConsented = consentedDocuments.filter((doc) => doc.eligible);
  if (eligibleConsented.length === 0) {
    return { excerpts: [], noRelevantPassageFound: false };
  }

  const allChunks: TextChunk[] = [];

  for (const doc of eligibleConsented) {
    if (doc.sourceKind === 'pdf') {
      const stored = await getStudyDocument(doc.id);
      if (
        !stored ||
        stored.extractionStatus !== 'ready' ||
        !Array.isArray(stored.pages)
      ) {
        continue;
      }

      for (const page of stored.pages) {
        if (
          typeof page.pageNumber !== 'number' ||
          page.pageNumber < 1 ||
          typeof page.text !== 'string' ||
          !page.text.trim()
        ) {
          continue;
        }
        allChunks.push(
          ...splitIntoChunks(page.text, {
            resourceId: doc.id,
            fileName: doc.title,
            sourceKind: 'pdf',
            pageNumber: page.pageNumber,
          })
        );
      }
    } else if (doc.sourceKind === 'note') {
      const noteText = readLocalNoteContent(doc.id);
      if (!noteText) continue;
      allChunks.push(
        ...splitIntoChunks(noteText, {
          resourceId: doc.id,
          fileName: doc.title,
          sourceKind: 'note',
        })
      );
    }
  }

  if (allChunks.length === 0) {
    return { excerpts: [], noRelevantPassageFound: true };
  }

  const queryTerms = Array.from(new Set(tokenize(query)));
  const scored: ScoredChunk[] = allChunks
    .map((chunk) => ({
      chunk,
      score: scoreChunk(chunk, query, queryTerms),
    }))
    .filter((entry) => entry.score > 0);

  let selectedEntries = scored.sort((a, b) => b.score - a.score);

  // If the student asked a broad summary question and lexical keywords didn't match directly,
  // provide opening passages from page 1 / note start (never for arbitrary unrelated questions).
  if (selectedEntries.length === 0 && SUMMARY_HINT_PATTERN.test(query)) {
    selectedEntries = allChunks
      .filter((c) => c.sourceKind === 'note' || c.pageNumber === 1)
      .slice(0, 2)
      .map((chunk) => ({ chunk, score: 1 }));
  }

  if (selectedEntries.length === 0) {
    return { excerpts: [], noRelevantPassageFound: true };
  }

  const excerpts: DocumentExcerptPayload[] = [];
  let totalChars = 0;

  for (const { chunk } of selectedEntries) {
    if (excerpts.length >= MAX_EXCERPTS) break;

    const remainingBudget = MAX_TOTAL_EXCERPT_CHARS - totalChars;
    if (remainingBudget < 80) break;

    const text = chunk.text
      .slice(0, Math.min(MAX_EXCERPT_CHARS, remainingBudget))
      .trim();
    if (!text) continue;

    excerpts.push({
      resourceId: chunk.resourceId,
      fileName: chunk.fileName,
      sourceKind: chunk.sourceKind,
      ...(chunk.sourceKind === 'pdf' && chunk.pageNumber !== undefined
        ? { pageNumber: chunk.pageNumber }
        : {}),
      text,
    });
    totalChars += text.length;
  }

  return {
    excerpts,
    noRelevantPassageFound: excerpts.length === 0,
  };
}
