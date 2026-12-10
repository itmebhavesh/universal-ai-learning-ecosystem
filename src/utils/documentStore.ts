import type {
  StoredStudyDocument,
  StoredStudyFile,
  StudyDocumentSummary,
} from '../types/learning';
import {
  getActiveUserUid,
  getLegacyMigratedOwnerUid,
} from './userStorage';

export const DOCUMENT_DB_NAME = 'uale_document_store_v1';
export const DOCUMENT_DB_VERSION = 2;
export const DOCUMENT_STORE_NAME = 'study_documents';
export const FILE_STORE_NAME = 'study_files';

export function canAccessStoredDocument(
  doc: Pick<StoredStudyDocument, 'ownerUid'> | Pick<StoredStudyFile, 'ownerUid'>,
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
        if (!db.objectStoreNames.contains(FILE_STORE_NAME)) {
          db.createObjectStore(FILE_STORE_NAME, { keyPath: 'resourceId' });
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
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<{ ok: boolean; value?: T }> {
  return openDocumentDb().then((db) => {
    if (!db || !db.objectStoreNames.contains(storeName)) {
      db?.close();
      return { ok: false };
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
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
  const result = await runTransaction(DOCUMENT_STORE_NAME, 'readwrite', (store) =>
    store.put(scopedDoc)
  );
  return result.ok;
}

/**
 * Reads an extracted document record by Study Locker resource ID (UID-verified).
 */
export async function getStudyDocument(
  resourceId: string
): Promise<StoredStudyDocument | null> {
  if (!resourceId) return null;
  const result = await runTransaction<StoredStudyDocument | undefined>(
    DOCUMENT_STORE_NAME,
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
 * Deletes the stored document pages for a Study Locker resource ID after verifying UID ownership.
 * Returns true if deleted or absent; false if DB failed or owned by another user.
 */
export async function deleteStudyDocument(resourceId: string): Promise<boolean> {
  if (!resourceId) return false;
  const lookup = await runTransaction<StoredStudyDocument | undefined>(
    DOCUMENT_STORE_NAME,
    'readonly',
    (store) => store.get(resourceId)
  );
  if (!lookup.ok) return false;
  if (!lookup.value) return true;
  if (!canAccessStoredDocument(lookup.value, getActiveUserUid())) {
    return false;
  }
  const result = await runTransaction(DOCUMENT_STORE_NAME, 'readwrite', (store) =>
    store.delete(resourceId)
  );
  return result.ok;
}

/**
 * Saves original uploaded binary file bytes + MIME metadata in IndexedDB scoped to the active UID.
 * Reads into an independent ArrayBuffer when given a Blob/File so browser file handles never go stale.
 */
export async function saveStudyFile(fileRecord: StoredStudyFile): Promise<boolean> {
  if (!fileRecord.resourceId) return false;
  let binaryData: ArrayBuffer | undefined = fileRecord.data;

  if (!binaryData && fileRecord.blob) {
    if (fileRecord.blob instanceof ArrayBuffer) {
      binaryData = fileRecord.blob;
    } else if (ArrayBuffer.isView(fileRecord.blob)) {
      const view = fileRecord.blob;
      binaryData = view.buffer.slice(
        view.byteOffset,
        view.byteOffset + view.byteLength
      ) as ArrayBuffer;
    } else if (typeof fileRecord.blob.arrayBuffer === 'function') {
      try {
        binaryData = await fileRecord.blob.arrayBuffer();
      } catch {
        return false;
      }
    }
  }

  if (!binaryData || binaryData.byteLength !== fileRecord.sizeBytes) {
    if (!binaryData && fileRecord.sizeBytes > 0) return false;
  }

  const activeUid = getActiveUserUid();
  const scopedFile: StoredStudyFile = {
    resourceId: fileRecord.resourceId,
    ...(activeUid ? { ownerUid: fileRecord.ownerUid || activeUid } : {}),
    fileName: fileRecord.fileName,
    mimeType: fileRecord.mimeType || 'application/octet-stream',
    sizeBytes: binaryData ? binaryData.byteLength : fileRecord.sizeBytes,
    uploadedAt: fileRecord.uploadedAt,
    data: binaryData,
  };
  const result = await runTransaction(FILE_STORE_NAME, 'readwrite', (store) =>
    store.put(scopedFile)
  );
  return result.ok;
}

/**
 * Retrieves an original uploaded file from IndexedDB strictly verifying UID ownership.
 */
export async function getStudyFile(
  resourceId: string
): Promise<StoredStudyFile | null> {
  if (!resourceId) return null;
  const result = await runTransaction<StoredStudyFile | undefined>(
    FILE_STORE_NAME,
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
 * Lists resourceIds that actually have stored binary bytes for the active UID,
 * enabling honest detection of legacy metadata-only records without retaining file bytes in state.
 */
export async function listOwnedStudyFileIds(): Promise<Set<string>> {
  const db = await openDocumentDb();
  if (!db || !db.objectStoreNames.contains(FILE_STORE_NAME)) {
    db?.close();
    return new Set();
  }

  const activeUid = getActiveUserUid();
  return new Promise((resolve) => {
    const ownedIds = new Set<string>();
    try {
      const tx = db.transaction(FILE_STORE_NAME, 'readonly');
      const store = tx.objectStore(FILE_STORE_NAME);

      if (typeof store.openCursor === 'function') {
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) return;
          const val = cursor.value as StoredStudyFile | undefined;
          if (
            val &&
            typeof val.resourceId === 'string' &&
            canAccessStoredDocument(val, activeUid) &&
            (val.data instanceof ArrayBuffer ||
              Boolean(val.blob))
          ) {
            ownedIds.add(val.resourceId);
          }
          cursor.continue();
        };
      } else {
        const allReq = store.getAll();
        allReq.onsuccess = () => {
          const rows = Array.isArray(allReq.result)
            ? (allReq.result as StoredStudyFile[])
            : [];
          for (const val of rows) {
            if (
              val &&
              typeof val.resourceId === 'string' &&
              canAccessStoredDocument(val, activeUid) &&
              (val.data instanceof ArrayBuffer || Boolean(val.blob))
            ) {
              ownedIds.add(val.resourceId);
            }
          }
        };
      }

      tx.oncomplete = () => {
        db.close();
        resolve(ownedIds);
      };
      tx.onerror = () => {
        db.close();
        resolve(new Set());
      };
      tx.onabort = () => {
        db.close();
        resolve(new Set());
      };
    } catch {
      db.close();
      resolve(new Set());
    }
  });
}

/**
 * Converts StoredStudyFile data/blob payload into a safe typed Blob without altering bytes.
 */
export function toDownloadableBlob(fileRecord: StoredStudyFile): Blob | null {
  const mime = fileRecord.mimeType || 'application/octet-stream';
  if (fileRecord.data instanceof ArrayBuffer || ArrayBuffer.isView(fileRecord.data)) {
    return new Blob([fileRecord.data as BlobPart], { type: mime });
  }
  if (typeof Blob !== 'undefined' && fileRecord.blob instanceof Blob) {
    if (fileRecord.blob.type === mime) return fileRecord.blob;
    return new Blob([fileRecord.blob], { type: mime });
  }
  if (fileRecord.blob instanceof ArrayBuffer || ArrayBuffer.isView(fileRecord.blob)) {
    return new Blob([fileRecord.blob as BlobPart], { type: mime });
  }
  return null;
}

/**
 * Deletes the stored original file binary from IndexedDB strictly verifying UID ownership.
 */
export async function deleteStudyFile(resourceId: string): Promise<boolean> {
  if (!resourceId) return false;
  const lookup = await runTransaction<StoredStudyFile | undefined>(
    FILE_STORE_NAME,
    'readonly',
    (store) => store.get(resourceId)
  );
  if (!lookup.ok) return false;
  if (!lookup.value) return true;
  if (!canAccessStoredDocument(lookup.value, getActiveUserUid())) {
    return false;
  }
  const result = await runTransaction(FILE_STORE_NAME, 'readwrite', (store) =>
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
    DOCUMENT_STORE_NAME,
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
