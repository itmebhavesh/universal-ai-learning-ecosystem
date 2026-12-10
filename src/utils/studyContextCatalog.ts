import {
  INITIAL_STUDY_LOCKER_RESOURCES,
  STUDY_LOCKER_SUBJECTS,
} from '../data/mockData';
import type {
  AiTeacherDocumentCandidate,
  StudyLockerResource,
} from '../types/learning';
import { listStudyDocumentSummaries } from './documentStore';
import { scopedGetItem } from './userStorage';

const LOCKER_STORAGE_KEY = 'uale_study_locker_v1';

function readLockerResourcesMetadata(): StudyLockerResource[] {
  try {
    const raw = scopedGetItem(LOCKER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { resources?: unknown };
      if (Array.isArray(parsed.resources)) {
        return parsed.resources as StudyLockerResource[];
      }
    }
  } catch {
    // Fallback cleanly to initial mock metadata if localStorage is unavailable
  }
  return INITIAL_STUDY_LOCKER_RESOURCES;
}

function resolveSubjectName(subjectId?: string): string {
  if (!subjectId) return 'Study Locker';
  return (
    STUDY_LOCKER_SUBJECTS.find((s) => s.id === subjectId)?.name ??
    'Study Locker'
  );
}

/**
 * Loads eligible & status-tracked Study Locker PDFs (from IndexedDB summaries)
 * and Study Locker text notes without loading full document text into React state.
 */
export async function loadStudyLockerDocumentCatalog(): Promise<
  AiTeacherDocumentCandidate[]
> {
  const [summaries, lockerResources] = await Promise.all([
    listStudyDocumentSummaries(),
    Promise.resolve(readLockerResourcesMetadata()),
  ]);

  const resourceById = new Map(lockerResources.map((r) => [r.id, r]));
  const items: AiTeacherDocumentCandidate[] = [];
  const seenIds = new Set<string>();

  for (const summary of summaries) {
    seenIds.add(summary.resourceId);
    const meta = resourceById.get(summary.resourceId);
    const title = meta?.title || summary.fileName;
    const privacySpace = meta?.space || 'Private';
    const subjectName = resolveSubjectName(meta?.subjectId);

    if (summary.extractionStatus === 'ready') {
      items.push({
        id: summary.resourceId,
        title,
        sourceKind: 'pdf',
        subjectName,
        pageCount: summary.extractedPageCount,
        charCount: summary.totalChars,
        extractionStatus: 'ready',
        privacySpace,
        eligible: true,
        statusLabel: `Indexed · ${summary.extractedPageCount} ${
          summary.extractedPageCount === 1 ? 'page' : 'pages'
        }`,
      });
    } else if (summary.extractionStatus === 'scanned_or_empty') {
      items.push({
        id: summary.resourceId,
        title,
        sourceKind: 'pdf',
        subjectName,
        pageCount: summary.pageCount,
        charCount: 0,
        extractionStatus: 'scanned_or_empty',
        privacySpace,
        eligible: false,
        statusLabel: 'Scanned PDF / No selectable text',
        ineligibleReason:
          'This PDF has no selectable text. Paid OCR is disabled.',
      });
    } else {
      items.push({
        id: summary.resourceId,
        title,
        sourceKind: 'pdf',
        subjectName,
        pageCount: summary.pageCount,
        charCount: 0,
        extractionStatus: 'error',
        privacySpace,
        eligible: false,
        statusLabel: 'Extraction failed',
        ineligibleReason:
          summary.extractionNote || 'Could not index this PDF.',
      });
    }
  }

  for (const res of lockerResources) {
    if (seenIds.has(res.id)) continue;

    // Include Study Locker notes when non-empty content exists (read length only, never store note body in catalog)
    if (
      res.noteContent !== undefined &&
      res.noteContent.trim().length > 0 &&
      res.noteContent.trim() !== '(Empty private note)'
    ) {
      items.push({
        id: res.id,
        title: res.title,
        sourceKind: 'note',
        subjectName: resolveSubjectName(res.subjectId),
        pageCount: 1,
        charCount: res.noteContent.trim().length,
        extractionStatus: 'note_ready',
        privacySpace: res.space,
        eligible: true,
        statusLabel: `Local Note · ${res.noteContent.trim().length} chars`,
      });
    } else if (
      res.kind === 'pdf' &&
      (res.extractionStatus === 'error' ||
        res.extractionStatus === 'scanned_or_empty')
    ) {
      items.push({
        id: res.id,
        title: res.title,
        sourceKind: 'pdf',
        subjectName: resolveSubjectName(res.subjectId),
        pageCount: res.pageCount ?? 0,
        charCount: 0,
        extractionStatus: res.extractionStatus,
        privacySpace: res.space,
        eligible: false,
        statusLabel:
          res.extractionStatus === 'scanned_or_empty'
            ? 'Scanned PDF / No selectable text'
            : 'Extraction failed',
        ineligibleReason: res.extractionNote,
      });
    }
  }

  return items;
}
