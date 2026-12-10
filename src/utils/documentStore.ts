import type {
  StoredStudyDocument,
  StudyDocumentSummary,
} from '../types/learning';
import {
  getActiveUserUid,
  getLegacyMigratedOwnerUid,
} from './userStorage';

export const DOCUMENT_DB_NAME = 'uale_document_store_v1';
const DOCUMENT_DB_VERSION = 1;
const DOCUMENT_STORE_NAME = 'study_documents';

export function canAccessStoredDocument(
  doc: Pick<StoredStudyDocument, 'ownerUid'>,
  activeUid: string | null
): boolean {
  if (!activeUid) {
    return !doc.ownerUid;
  }
  if (doc.ownerUid) {
    return doc.ownerUid === activeUid;
  }
  // Never expose unowned legacy records to a new account that did not claim legacy data
  const migratedOwner = getLegacyMigratedOwnerUid();
  return Boolean(migratedOwner && migratedOwner === activeUid);
}

function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDocumentDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DOCUMENT_DB_NAME, DOCUMENT_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(DOCUMENT_STORE_NAME)) {
          db.createObjectStore(DOCUMENT_STORE_NAME, { keyPath: 'resourceId' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
        };
        resolve(db);
      };

      request.onerror = () => {
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<{ ok: boolean; value?: T }> {
  return openDocumentDb().then((db) => {
    if (!db) return { ok: false };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DOCUMENT_STORE_NAME, mode);
        const store = tx.objectStore(DOCUMENT_STORE_NAME);
        const req = executor(store);
        let settledValue: T | undefined;

        req.onsuccess = () => {
          settledValue = req.result;
        };

        tx.oncomplete = () => {
          db.close();
          resolve({ ok: true, value: settledValue });
        };

        tx.onerror = () => {
          db.close();
          resolve({ ok: false });
        };

        tx.onabort = () => {
          db.close();
          resolve({ ok: false });
        };
      } catch {
        db.close();
        resolve({ ok: false });
      }
    });
  });
}

/**
 * Saves or replaces extracted PDF text pages for a Study Locker resource in IndexedDB.
 * Never writes extracted document text into localStorage.
 */
export async function saveStudyDocument(
  doc: StoredStudyDocument
): Promise<boolean> {
  const activeUid = getActiveUserUid();
  const scopedDoc: StoredStudyDocument = {
    ...doc,
    ...(activeUid ? { ownerUid: doc.ownerUid || activeUid } : {}),
  };
  const result = await runTransaction('readwrite', (store) => store.put(scopedDoc));
  return result.ok;
}

/**
 * Reads an extracted document record by Study Locker resource ID.
 */
export async function getStudyDocument(
  resourceId: string
): Promise<StoredStudyDocument | null> {
  if (!resourceId) return null;
  const result = await runTransaction<StoredStudyDocument | undefined>(
    'readonly',
    (store) => store.get(resourceId)
  );
  if (!result.ok || !result.value) return null;
  if (!canAccessStoredDocument(result.value, getActiveUserUid())) {
    return null;
  }
  return result.value;
}

/**
 * Updates an existing stored document record atomically inside IndexedDB.
 */
export async function updateStudyDocument(
  resourceId: string,
  updater: (current: StoredStudyDocument) => StoredStudyDocument
): Promise<StoredStudyDocument | null> {
  const existing = await getStudyDocument(resourceId);
  if (!existing) return null;
  const updated = updater(existing);
  const saved = await saveStudyDocument(updated);
  return saved ? updated : null;
}

/**
 * Deletes the stored document pages for a Study Locker resource ID.
 */
export async function deleteStudyDocument(resourceId: string): Promise<boolean> {
  if (!resourceId) return false;
  const existing = await getStudyDocument(resourceId);
  if (!existing) return false;
  const result = await runTransaction('readwrite', (store) =>
    store.delete(resourceId)
  );
  return result.ok;
}

/**
 * Lists stored document metadata summaries from IndexedDB without keeping
 * full page text arrays in React state memory.
 */
export async function listStudyDocumentSummaries(): Promise<
  StudyDocumentSummary[]
> {
  const result = await runTransaction<StoredStudyDocument[]>(
    'readonly',
    (store) => store.getAll()
  );
  if (!result.ok || !Array.isArray(result.value)) return [];

  const activeUid = getActiveUserUid();

  return result.value
    .filter(
      (doc) =>
        doc &&
        typeof doc.resourceId === 'string' &&
        canAccessStoredDocument(doc, activeUid)
    )
    .map((doc) => ({
      resourceId: doc.resourceId,
      ownerUid: doc.ownerUid,
      fileName: doc.fileName,
      pageCount: doc.pageCount,
      extractedPageCount: doc.extractedPageCount,
      totalChars: doc.totalChars,
      extractionStatus: doc.extractionStatus,
      truncated: doc.truncated,
      extractionNote: doc.extractionNote,
      extractedAt: doc.extractedAt,
    }));
}
