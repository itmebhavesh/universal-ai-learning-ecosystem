import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  FilePlus2,
  FileText,
  FileWarning,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderTree,
  Globe,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { STUDY_LOCKER_SUBJECTS } from '../data/mockData';
import type {
  LockerResourceKind,
  LockerSpace,
  StoredStudyDocument,
  StudentProfile,
  StudyLockerFolder,
  StudyLockerResource,
} from '../types/learning';
import {
  deleteStudyDocument,
  deleteStudyFile,
  getStudyDocument,
  getStudyFile,
  listOwnedStudyFileIds,
  saveStudyDocument,
  saveStudyFile,
  toDownloadableBlob,
} from '../utils/documentStore';
import {
  extractPdfTextByPage,
  MAX_PDF_FILE_BYTES,
} from '../utils/pdfExtractor';
import {
  formatAcademicSummary,
  formatCourseBranch,
} from '../utils/studentProfileStore';
import { formatCanonicalSubjectLabel, subjectsMatch } from '../utils/subjectCatalog';
import {
  getActiveUserUid,
  scopedGetItem,
  scopedSetItem,
} from '../utils/userStorage';

const LOCKER_STORAGE_KEY = 'uale_study_locker_v1';
const MAX_GENERAL_FILE_BYTES = 10 * 1024 * 1024; // 10 MB cap for non-PDF local storage

interface PersistedLockerState {
  folders: StudyLockerFolder[];
  resources: StudyLockerResource[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUploadTimestamp(uploadedAt?: string, fallback?: string): string {
  if (uploadedAt) {
    const ms = Date.parse(uploadedAt);
    if (!Number.isNaN(ms)) {
      return new Date(ms).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    }
  }
  return fallback || 'Unknown';
}

function inferMimeType(fileName: string, kind: LockerResourceKind): string {
  const lower = fileName.toLowerCase();
  if (kind === 'pdf' || lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.md')) return 'text/markdown;charset=utf-8';
  if (kind === 'txt' || kind === 'note' || kind === 'code') {
    return 'text/plain;charset=utf-8';
  }
  if (lower.endsWith('.pptx')) {
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  }
  if (lower.endsWith('.ppt')) return 'application/vnd.ms-powerpoint';
  return 'application/octet-stream';
}

function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}

function inferKindAndType(fileName: string): {
  kind: LockerResourceKind;
  fileType: string;
  supported: boolean;
} {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return { kind: 'pdf', fileType: 'PDF', supported: true };
  if (lower.endsWith('.ppt') || lower.endsWith('.pptx'))
    return { kind: 'ppt', fileType: 'PPT', supported: true };
  if (
    lower.endsWith('.c') ||
    lower.endsWith('.cpp') ||
    lower.endsWith('.h') ||
    lower.endsWith('.py') ||
    lower.endsWith('.js') ||
    lower.endsWith('.ts')
  ) {
    return { kind: 'code', fileType: 'Code', supported: true };
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md'))
    return { kind: 'txt', fileType: 'TXT', supported: true };
  return { kind: 'other', fileType: 'File', supported: false };
}

function loadInitialLockerState(): PersistedLockerState {
  try {
    const raw = scopedGetItem(LOCKER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedLockerState>;
      if (Array.isArray(parsed.folders) && Array.isArray(parsed.resources)) {
        return {
          folders: parsed.folders,
          resources: parsed.resources,
        };
      }
    }
  } catch {
    // Fallback cleanly to default mock data if localStorage is unavailable or invalid
  }
  return {
    folders: [],
    resources: [],
  };
}

export function StudyLocker({
  profile,
  onEditProfile,
}: {
  profile: StudentProfile;
  onEditProfile?: () => void;
}) {
  const initialState = useMemo(() => loadInitialLockerState(), []);

  const [folders, setFolders] = useState<StudyLockerFolder[]>(initialState.folders);
  const [resources, setResources] = useState<StudyLockerResource[]>(
    initialState.resources
  );

  // Navigation & filter state
  const [selectedSpace, setSelectedSpace] = useState<LockerSpace>('Private');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    () =>
      initialState.folders.length > 0 || initialState.resources.length > 0
        ? STUDY_LOCKER_SUBJECTS[0].id
        : null
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // Tree expand/collapse state
  const [isCollegeExpanded, setIsCollegeExpanded] = useState(true);
  const [isSemesterExpanded, setIsSemesterExpanded] = useState(true);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});

  const displayCollege =
    profile.college && profile.college.trim()
      ? profile.college.trim()
      : 'Personal Workspace';
  const displayCourse =
    formatCourseBranch(profile) ||
    profile.educationLevel ||
    (profile.mainSubject ? `Focus: ${profile.mainSubject}` : 'Custom Workspace');
  const displaySemester = profile.semester?.trim() || 'All Levels';
  const hasDefaultAcademicContext = !profile.college?.trim() && !profile.course?.trim();

  // Inline creation panels & preview state
  const [activeDrawerPanel, setActiveDrawerPanel] = useState<
    null | 'folder' | 'note' | 'collection'
  >(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<StoredStudyDocument | null>(null);
  const [isLoadingDocPreview, setIsLoadingDocPreview] = useState(false);

  // Full in-app file viewer modal & safe delete confirmation state
  const [previewModalItem, setPreviewModalItem] =
    useState<StudyLockerResource | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [previewTextContent, setPreviewTextContent] = useState<string | null>(null);
  const [previewExtractedDoc, setPreviewExtractedDoc] =
    useState<StoredStudyDocument | null>(null);
  const [previewModalError, setPreviewModalError] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<'viewer' | 'extracted'>('viewer');
  const [isLoadingPreviewModal, setIsLoadingPreviewModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  const [extractionProgress, setExtractionProgress] = useState<{
    fileName: string;
    currentPage: number;
    totalPages: number;
  } | null>(null);
  const [extractionFeedback, setExtractionFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const [recentActivity, setRecentActivity] = useState<string[]>([]);
  const [storedBinaryIds, setStoredBinaryIds] = useState<Set<string>>(
    () => new Set()
  );
  const [binaryInventoryLoaded, setBinaryInventoryLoaded] = useState(false);
  const [reattachTargetItem, setReattachTargetItem] =
    useState<StudyLockerResource | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const reattachInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    const requestUid = getActiveUserUid();
    listOwnedStudyFileIds()
      .then((ids) => {
        if (cancelled || getActiveUserUid() !== requestUid) return;
        setStoredBinaryIds(ids);
        setBinaryInventoryLoaded(true);
      })
      .catch(() => {
        if (cancelled || getActiveUserUid() !== requestUid) return;
        setBinaryInventoryLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  useEffect(() => {
    if (!previewModalItem) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewModalItem(null);
        setPreviewObjectUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [previewModalItem]);

  useEffect(() => {
    try {
      const payload: PersistedLockerState = { folders, resources };
      scopedSetItem(LOCKER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors on restricted environments
    }
  }, [folders, resources]);

  const lockerSubjects = useMemo(() => {
    const base = [...STUDY_LOCKER_SUBJECTS];
    const customNames = [
      profile.mainSubject,
      ...(profile.selectedSubjects ?? []),
    ]
      .filter((s): s is string => Boolean(s && s.trim()))
      .map((s) => formatCanonicalSubjectLabel(s));

    for (const cname of customNames.reverse()) {
      if (!base.some((item) => subjectsMatch(item.name, cname))) {
        base.unshift({
          id: `subj-custom-${cname.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: cname,
          code: 'Main',
          college: profile.college || 'Personal Workspace',
          course: formatCourseBranch(profile) || 'Self-Paced',
          semester: profile.semester || 'Personal',
        });
      }
    }
    return base;
  }, [profile]);

  const activeSubject = useMemo(
    () =>
      lockerSubjects.find((s) => s.id === selectedSubjectId) ??
      lockerSubjects[0],
    [selectedSubjectId, lockerSubjects]
  );

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === selectedFolderId) ?? null,
    [folders, selectedFolderId]
  );

  const activeSubjectFolders = useMemo(() => {
    const targetSubjectId = selectedSubjectId ?? lockerSubjects[0].id;
    return folders.filter((f) => f.subjectId === targetSubjectId);
  }, [folders, selectedSubjectId, lockerSubjects]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources.filter((item) => {
      if (item.space !== selectedSpace) return false;
      if (selectedSubjectId && item.subjectId !== selectedSubjectId) return false;
      if (selectedFolderId && item.folderId !== selectedFolderId) return false;
      if (q) {
        const folderName =
          folders.find((f) => f.id === item.folderId)?.name.toLowerCase() ?? '';
        const subjectName =
          lockerSubjects.find((s) => s.id === item.subjectId)?.name.toLowerCase() ??
          '';
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.fileType.toLowerCase().includes(q) ||
          folderName.includes(q) ||
          subjectName.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [resources, selectedSpace, selectedSubjectId, selectedFolderId, searchQuery, folders, lockerSubjects]);

  const totalBytes = useMemo(
    () => resources.reduce((sum, item) => sum + item.sizeBytes, 0),
    [resources]
  );

  const storagePercent =
    totalBytes === 0
      ? 0
      : Math.max(
          1,
          Math.min(100, Math.round((totalBytes / (2 * 1024 * 1024 * 1024)) * 100) || 1)
        );

  const getSubjectCount = (subjectId: string) =>
    resources.filter((r) => r.subjectId === subjectId && r.space === selectedSpace)
      .length;

  const getFolderCount = (folderId: string) =>
    resources.filter((r) => r.folderId === folderId && r.space === selectedSpace)
      .length;

  const toggleSubjectExpand = (subjectId: string) => {
    setExpandedSubjects((prev) => ({ ...prev, [subjectId]: !prev[subjectId] }));
  };

  const handleSelectSubject = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedFolderId(null);
    setExpandedSubjects((prev) => ({ ...prev, [subjectId]: true }));
  };

  const handleSelectFolder = (subjectId: string, folderId: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedFolderId(folderId);
    setExpandedSubjects((prev) => ({ ...prev, [subjectId]: true }));
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const targetSubjectId = selectedSubjectId ?? lockerSubjects[0].id;

    const existing = folders.find(
      (f) =>
        f.subjectId === targetSubjectId &&
        f.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setSelectedSubjectId(targetSubjectId);
      setSelectedFolderId(existing.id);
      setNewFolderName('');
      setActiveDrawerPanel(null);
      return;
    }

    const created: StudyLockerFolder = {
      id: `fld-custom-${Date.now()}`,
      subjectId: targetSubjectId,
      name: trimmed,
      isCustom: true,
    };

    setFolders((prev) => [...prev, created]);
    setSelectedSubjectId(targetSubjectId);
    setSelectedFolderId(created.id);
    setExpandedSubjects((prev) => ({ ...prev, [targetSubjectId]: true }));
    setRecentActivity((prev) => [
      `Created folder "${trimmed}" · Just now`,
      ...prev.slice(0, 2),
    ]);
    setNewFolderName('');
    setActiveDrawerPanel(null);
  };

  const ensureTargetFolderId = (targetSubjectId: string): string => {
    if (selectedFolderId) {
      const activeMatch = folders.find((f) => f.id === selectedFolderId);
      if (activeMatch) return activeMatch.id;
    }
    const existing = folders.find((f) => f.subjectId === targetSubjectId);
    if (existing) return existing.id;

    const created: StudyLockerFolder = {
      id: `fld-${targetSubjectId}-notes-${Date.now()}`,
      subjectId: targetSubjectId,
      name: 'Notes',
      isCustom: true,
    };
    setFolders((prev) =>
      prev.some((f) => f.id === created.id) ? prev : [...prev, created]
    );
    setExpandedSubjects((prev) => ({ ...prev, [targetSubjectId]: true }));
    return created.id;
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = noteTitle.trim();
    const cleanBody = noteBody.trim();
    if (!cleanTitle) return;

    const targetSubjectId = selectedSubjectId ?? lockerSubjects[0].id;
    const targetFolderId = ensureTargetFolderId(targetSubjectId);

    const finalTitle = cleanTitle.endsWith('.txt') ? cleanTitle : `${cleanTitle}.txt`;
    const byteLength = new Blob([cleanBody || cleanTitle]).size;
    const createdIso = new Date().toISOString();

    const newResource: StudyLockerResource = {
      id: `note-${Date.now()}`,
      subjectId: targetSubjectId,
      folderId: targetFolderId,
      title: finalTitle,
      fileType: 'Note',
      kind: 'note',
      sizeLabel: formatFileSize(byteLength),
      sizeBytes: byteLength,
      updatedAt: formatUploadTimestamp(createdIso),
      uploadedAt: createdIso,
      mimeType: 'text/plain;charset=utf-8',
      space: 'Private',
      noteContent: cleanBody || '(Empty private note)',
    };

    setResources((prev) => [newResource, ...prev]);
    setSelectedSpace('Private');
    setSelectedSubjectId(targetSubjectId);
    setSelectedFolderId(targetFolderId);
    setExpandedNoteId(newResource.id);
    setRecentActivity((prev) => [
      `Added private note ${finalTitle} · Just now`,
      ...prev.slice(0, 2),
    ]);
    setNoteTitle('');
    setNoteBody('');
    setActiveDrawerPanel(null);
  };

  const handleFileUploadChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const uploadUid = getActiveUserUid();
    const files = Array.from(fileList);

    const targetSubjectId = selectedSubjectId ?? lockerSubjects[0].id;
    const targetFolderId = ensureTargetFolderId(targetSubjectId);

    setExtractionFeedback(null);

    // Read file bytes before resetting the <input> so browser file handles remain valid
    const preparedFiles: Array<{
      file: File;
      kind: LockerResourceKind;
      fileType: string;
      isPdf: boolean;
      bytes: ArrayBuffer;
    }> = [];

    for (const file of files) {
      const { kind, fileType, supported } = inferKindAndType(file.name);

      if (!supported) {
        setExtractionFeedback({
          tone: 'error',
          message: `Unsupported file type for "${file.name}". Please upload a PDF (.pdf), note (.txt/.md), slides (.ppt/.pptx), or code file.`,
        });
        continue;
      }

      const isPdf = kind === 'pdf';
      if (isPdf && file.size > MAX_PDF_FILE_BYTES) {
        setExtractionFeedback({
          tone: 'error',
          message: `${file.name}: PDF exceeds the 15 MB limit (${formatFileSize(file.size)}).`,
        });
        setRecentActivity((prev) => [
          `Skipped oversized PDF ${file.name} (${formatFileSize(file.size)})`,
          ...prev.slice(0, 2),
        ]);
        continue;
      }

      if (!isPdf && file.size > MAX_GENERAL_FILE_BYTES) {
        setExtractionFeedback({
          tone: 'error',
          message: `${file.name}: File exceeds the 10 MB local browser storage limit (${formatFileSize(file.size)}).`,
        });
        continue;
      }

      try {
        const bytes = await file.arrayBuffer();
        preparedFiles.push({ file, kind, fileType, isPdf, bytes });
      } catch {
        setExtractionFeedback({
          tone: 'error',
          message: `Could not read "${file.name}" from your device. Please try selecting the file again.`,
        });
      }
    }

    e.target.value = '';
    if (getActiveUserUid() !== uploadUid || preparedFiles.length === 0) return;

    for (let idx = 0; idx < preparedFiles.length; idx++) {
      const { file, kind, fileType, isPdf, bytes } = preparedFiles[idx];
      const resourceId = `upload-${Date.now()}-${idx}`;
      const uploadedIso = new Date().toISOString();
      const safeMimeType = file.type || inferMimeType(file.name, kind);

      // Persist original raw binary bytes in IndexedDB BEFORE committing metadata to localStorage
      const rawFileSaved = await saveStudyFile({
        resourceId,
        ownerUid: uploadUid ?? undefined,
        fileName: file.name,
        mimeType: safeMimeType,
        sizeBytes: bytes.byteLength,
        uploadedAt: uploadedIso,
        data: bytes,
      });
      if (getActiveUserUid() !== uploadUid) return;

      if (!rawFileSaved) {
        setExtractionFeedback({
          tone: 'error',
          message: `Cannot save "${file.name}": browser IndexedDB could not store original file bytes. No incomplete entry was added.`,
        });
        continue;
      }

      const baseResource: StudyLockerResource = {
        id: resourceId,
        subjectId: targetSubjectId,
        folderId: targetFolderId,
        title: file.name,
        fileType,
        kind,
        sizeLabel: formatFileSize(bytes.byteLength),
        sizeBytes: bytes.byteLength,
        updatedAt: formatUploadTimestamp(uploadedIso),
        uploadedAt: uploadedIso,
        mimeType: safeMimeType,
        space: 'Private',
        isLocalUpload: true,
        ...(isPdf ? { extractionStatus: 'extracting' as const } : {}),
      };

      setStoredBinaryIds((prev) => {
        const next = new Set(prev);
        next.add(resourceId);
        return next;
      });
      setResources((prev) => [baseResource, ...prev]);
      setSelectedSpace('Private');
      setSelectedSubjectId(targetSubjectId);
      setSelectedFolderId(targetFolderId);

      if (!isPdf) {
        setExtractionFeedback({
          tone: 'success',
          message: `${file.name}: Saved privately in browser IndexedDB (${formatFileSize(bytes.byteLength)}). Ready for preview and download.`,
        });
        setRecentActivity((prev) => [
          `Added ${file.name} (${formatFileSize(bytes.byteLength)}) · Just now`,
          ...prev.slice(0, 2),
        ]);
        continue;
      }

      setExtractionProgress({
        fileName: file.name,
        currentPage: 0,
        totalPages: 0,
      });

      const stablePdfFile = new File([bytes], file.name, {
        type: safeMimeType,
      });
      const result = await extractPdfTextByPage(stablePdfFile, {
        onProgress: ({ currentPage, totalPages }) => {
          if (getActiveUserUid() !== uploadUid) return;
          setExtractionProgress({
            fileName: file.name,
            currentPage,
            totalPages,
          });
        },
      });

      if (getActiveUserUid() !== uploadUid) return;
      setExtractionProgress(null);

      if (result.status === 'ready') {
        const storedDoc: StoredStudyDocument = {
          resourceId,
          ownerUid: uploadUid ?? undefined,
          fileName: file.name,
          pageCount: result.pageCount,
          extractedPageCount: result.extractedPageCount,
          totalChars: result.totalChars,
          extractionStatus: 'ready',
          truncated: result.truncated,
          extractionNote: result.note,
          extractedAt: new Date().toISOString(),
          pages: result.pages,
        };

        const saved = await saveStudyDocument(storedDoc);
        if (getActiveUserUid() !== uploadUid) return;
        if (!saved) {
          setResources((prev) =>
            prev.map((item) =>
              item.id === resourceId
                ? {
                    ...item,
                    extractionStatus: 'error',
                    extractionNote:
                      'Extracted text could not be saved to browser IndexedDB.',
                  }
                : item
            )
          );
          setExtractionFeedback({
            tone: 'error',
            message: `${file.name}: Could not save extracted text to browser storage (IndexedDB unavailable or full).`,
          });
          continue;
        }

        setResources((prev) =>
          prev.map((item) =>
            item.id === resourceId
              ? {
                  ...item,
                  extractionStatus: 'ready',
                  pageCount: result.extractedPageCount,
                  indexedCharCount: result.totalChars,
                  extractionNote: result.note,
                }
              : item
          )
        );
        setExtractionFeedback({
          tone: result.truncated ? 'warning' : 'success',
          message: `${file.name}: ${result.note}`,
        });
        setRecentActivity((prev) => [
          `Indexed ${file.name} (${result.extractedPageCount} pages) · Just now`,
          ...prev.slice(0, 2),
        ]);
      } else if (result.status === 'scanned_or_empty') {
        await saveStudyDocument({
          resourceId,
          ownerUid: uploadUid ?? undefined,
          fileName: file.name,
          pageCount: result.pageCount,
          extractedPageCount: result.extractedPageCount,
          totalChars: 0,
          extractionStatus: 'scanned_or_empty',
          extractionNote: result.note,
          extractedAt: new Date().toISOString(),
          pages: result.pages,
        });
        if (getActiveUserUid() !== uploadUid) return;

        setResources((prev) =>
          prev.map((item) =>
            item.id === resourceId
              ? {
                  ...item,
                  extractionStatus: 'scanned_or_empty',
                  pageCount: result.pageCount,
                  indexedCharCount: 0,
                  extractionNote: result.note,
                }
              : item
          )
        );
        setExtractionFeedback({
          tone: 'warning',
          message: `${file.name}: ${result.note}`,
        });
        setRecentActivity((prev) => [
          `Scanned PDF ${file.name} (no selectable text) · Just now`,
          ...prev.slice(0, 2),
        ]);
      } else {
        setResources((prev) =>
          prev.map((item) =>
            item.id === resourceId
              ? {
                  ...item,
                  extractionStatus: 'error',
                  extractionNote: result.note,
                }
              : item
          )
        );
        setExtractionFeedback({
          tone: 'error',
          message: `${file.name}: ${result.note}`,
        });
        setRecentActivity((prev) => [
          `Could not index ${file.name} · Just now`,
          ...prev.slice(0, 2),
        ]);
      }
    }
  };

  const handleRequestReattach = (item: StudyLockerResource) => {
    setReattachTargetItem(item);
    reattachInputRef.current?.click();
  };

  const handleReattachFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const target = reattachTargetItem;
    if (!file || !target) {
      e.target.value = '';
      setReattachTargetItem(null);
      return;
    }

    const uploadUid = getActiveUserUid();
    const { kind, supported } = inferKindAndType(file.name);

    if (!supported) {
      e.target.value = '';
      setReattachTargetItem(null);
      setExtractionFeedback({
        tone: 'error',
        message: `Unsupported file type for "${file.name}". Please select the original PDF, note, slides, or code file.`,
      });
      return;
    }

    if (target.kind === 'pdf' && kind !== 'pdf') {
      e.target.value = '';
      setReattachTargetItem(null);
      setExtractionFeedback({
        tone: 'error',
        message: `Please select a PDF (.pdf) file to reattach to "${target.title}".`,
      });
      return;
    }

    const maxBytes = kind === 'pdf' ? MAX_PDF_FILE_BYTES : MAX_GENERAL_FILE_BYTES;
    if (file.size > maxBytes) {
      e.target.value = '';
      setReattachTargetItem(null);
      setExtractionFeedback({
        tone: 'error',
        message: `${file.name}: Exceeds the ${kind === 'pdf' ? '15 MB' : '10 MB'} local browser storage limit.`,
      });
      return;
    }

    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      e.target.value = '';
      setReattachTargetItem(null);
      setExtractionFeedback({
        tone: 'error',
        message: `Could not read "${file.name}" from your device. Please try again.`,
      });
      return;
    }

    e.target.value = '';
    setReattachTargetItem(null);
    if (getActiveUserUid() !== uploadUid) return;

    const updatedIso = new Date().toISOString();
    const safeMimeType = file.type || inferMimeType(file.name, kind);
    const saved = await saveStudyFile({
      resourceId: target.id,
      ownerUid: uploadUid ?? undefined,
      fileName: target.title || file.name,
      mimeType: safeMimeType,
      sizeBytes: bytes.byteLength,
      uploadedAt: target.uploadedAt ?? updatedIso,
      data: bytes,
    });
    if (getActiveUserUid() !== uploadUid) return;

    if (!saved) {
      setExtractionFeedback({
        tone: 'error',
        message: `Could not reattach original bytes for "${target.title}" in browser IndexedDB.`,
      });
      return;
    }

    setStoredBinaryIds((prev) => {
      const next = new Set(prev);
      next.add(target.id);
      return next;
    });

    const updatedItem: StudyLockerResource = {
      ...target,
      sizeBytes: bytes.byteLength,
      sizeLabel: formatFileSize(bytes.byteLength),
      mimeType: safeMimeType,
      updatedAt: formatUploadTimestamp(target.uploadedAt, updatedIso),
    };

    setResources((prev) =>
      prev.map((res) => (res.id === target.id ? updatedItem : res))
    );
    setExtractionFeedback({
      tone: 'success',
      message: `Reattached original file for "${target.title}" (${formatFileSize(bytes.byteLength)}). Download and preview are now ready.`,
    });
    setRecentActivity((prev) => [
      `Reattached original ${target.title} · Just now`,
      ...prev.slice(0, 2),
    ]);

    if (previewModalItem?.id === target.id) {
      void handleOpenFilePreview(updatedItem);
    }
  };

  const handleClosePreviewModal = () => {
    setPreviewModalItem(null);
    setPreviewTextContent(null);
    setPreviewExtractedDoc(null);
    setPreviewModalError(null);
    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const handleOpenFilePreview = async (item: StudyLockerResource) => {
    const requestUid = getActiveUserUid();
    handleClosePreviewModal();
    setPreviewModalItem(item);
    setPreviewTab('viewer');

    if (item.noteContent !== undefined) {
      setPreviewTextContent(item.noteContent);
      return;
    }

    setIsLoadingPreviewModal(true);
    try {
      const [fileRecord, docRecord] = await Promise.all([
        getStudyFile(item.id),
        item.kind === 'pdf' ? getStudyDocument(item.id) : Promise.resolve(null),
      ]);
      if (getActiveUserUid() !== requestUid) return;

      setPreviewExtractedDoc(docRecord);

      if (item.kind === 'pdf') {
        if (!fileRecord) {
          setPreviewModalError(
            'Original PDF binary is unavailable in this browser (storage may have been cleared, or it was saved before raw file storage). Extracted text is still shown if available.'
          );
          if (docRecord) setPreviewTab('extracted');
          return;
        }
        const blob = toDownloadableBlob(fileRecord);
        if (!blob || blob.size === 0) {
          setPreviewModalError(
            'The stored PDF file appears empty or unreadable.'
          );
          if (docRecord) setPreviewTab('extracted');
          return;
        }
        const headerText = await blob.slice(0, 5).text();
        if (getActiveUserUid() !== requestUid) return;
        if (!headerText.startsWith('%PDF-')) {
          setPreviewModalError(
            `"${item.title}" does not start with a valid %PDF- signature and appears corrupted. You can still inspect any extracted pages or delete it.`
          );
          if (docRecord) setPreviewTab('extracted');
          return;
        }
        const url = URL.createObjectURL(blob);
        setPreviewObjectUrl(url);
        return;
      }

      if (item.kind === 'txt' || item.kind === 'code') {
        if (!fileRecord) {
          setPreviewModalError(
            'Original text file is unavailable in this browser’s IndexedDB. Please re-upload the file to preview or download it.'
          );
          return;
        }
        const blob = toDownloadableBlob(fileRecord);
        if (!blob) {
          setPreviewModalError('Stored file content is unreadable.');
          return;
        }
        const text = await blob.text();
        if (getActiveUserUid() !== requestUid) return;
        setPreviewTextContent(text);
        return;
      }

      setPreviewModalError(
        `In-app preview is unavailable for ${item.fileType} files in this lightweight workspace. Click Download to open the original file on your device.`
      );
    } catch {
      if (getActiveUserUid() !== requestUid) return;
      setPreviewModalError(
        'Could not open file from local browser storage. Browser storage may be restricted.'
      );
    } finally {
      if (getActiveUserUid() === requestUid) {
        setIsLoadingPreviewModal(false);
      }
    }
  };

  const handleDownloadResource = async (item: StudyLockerResource) => {
    const requestUid = getActiveUserUid();

    if (item.noteContent !== undefined) {
      const noteBlob = new Blob([item.noteContent], {
        type: item.mimeType || 'text/plain;charset=utf-8',
      });
      triggerBrowserDownload(noteBlob, item.title);
      setRecentActivity((prev) => [
        `Downloaded ${item.title} · Just now`,
        ...prev.slice(0, 2),
      ]);
      return;
    }

    const fileRecord = await getStudyFile(item.id);
    if (getActiveUserUid() !== requestUid) return;

    if (!fileRecord) {
      setStoredBinaryIds((prev) => {
        if (!prev.has(item.id)) return prev;
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      setExtractionFeedback({
        tone: 'error',
        message: `Cannot download "${item.title}": original file bytes are unavailable in this browser's IndexedDB. Original files cannot be recovered from extracted text alone—use Reattach Original to restore it.`,
      });
      return;
    }

    const blob = toDownloadableBlob(fileRecord);
    if (!blob) {
      setExtractionFeedback({
        tone: 'error',
        message: `Cannot download "${item.title}": stored file data is corrupted.`,
      });
      return;
    }

    triggerBrowserDownload(blob, fileRecord.fileName || item.title);
    setRecentActivity((prev) => [
      `Downloaded ${fileRecord.fileName || item.title} · Just now`,
      ...prev.slice(0, 2),
    ]);
  };

  const handleToggleDocPreview = async (item: StudyLockerResource) => {
    if (expandedNoteId === item.id) {
      setExpandedNoteId(null);
      setPreviewDoc(null);
      return;
    }

    setExpandedNoteId(item.id);
    if (item.noteContent !== undefined) {
      setPreviewDoc(null);
      return;
    }

    if (item.kind === 'pdf' && item.extractionStatus === 'ready') {
      setIsLoadingDocPreview(true);
      const doc = await getStudyDocument(item.id);
      setIsLoadingDocPreview(false);
      setPreviewDoc(doc);
    }
  };

  const handleConfirmDeleteResource = async (item: StudyLockerResource) => {
    const requestUid = getActiveUserUid();
    setIsDeletingId(item.id);
    try {
      const [fileDeleted, docDeleted] = await Promise.all([
        deleteStudyFile(item.id),
        deleteStudyDocument(item.id),
      ]);
      if (getActiveUserUid() !== requestUid) return;

      if (!fileDeleted || !docDeleted) {
        setExtractionFeedback({
          tone: 'error',
          message: `Could not delete "${item.title}" from browser storage (storage unavailable or unauthorized).`,
        });
        setConfirmDeleteId(null);
        return;
      }

      setResources((prev) => prev.filter((res) => res.id !== item.id));
      setStoredBinaryIds((prev) => {
        if (!prev.has(item.id)) return prev;
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      if (expandedNoteId === item.id) {
        setExpandedNoteId(null);
        setPreviewDoc(null);
      }
      if (previewModalItem?.id === item.id) {
        handleClosePreviewModal();
      }
      setConfirmDeleteId(null);
      setExtractionFeedback({
        tone: 'success',
        message: `Deleted "${item.title}" from your local Study Locker.`,
      });
      setRecentActivity((prev) => [
        `Deleted ${item.title} · Just now`,
        ...prev.slice(0, 2),
      ]);
    } finally {
      if (getActiveUserUid() === requestUid) {
        setIsDeletingId(null);
      }
    }
  };

  const renderResourceIcon = (kind: LockerResourceKind) => {
    switch (kind) {
      case 'pdf':
        return <FileText size={19} />;
      case 'code':
        return <FileCode2 size={19} />;
      default:
        return <FileText size={19} />;
    }
  };

  const getIconToneClass = (kind: LockerResourceKind) => {
    if (kind === 'pdf') return 'variant-peach';
    if (kind === 'code') return 'variant-sage';
    return 'tone-neutral';
  };

  const currentHeading = activeFolder
    ? `${selectedSubjectId ? activeSubject.name : 'All Subjects'} · ${activeFolder.name}`
    : selectedSubjectId
      ? activeSubject.name
      : 'All Subjects';

  return (
    <div className="sl-root">
      {/* Hidden browser file picker — processes locally (PDF text stored in IndexedDB, never uploaded externally) */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileUploadChange}
        className="sl-hidden-input"
        aria-label="Choose local files to add to Study Locker"
      />
      <input
        ref={reattachInputRef}
        type="file"
        accept={reattachTargetItem?.kind === 'pdf' ? '.pdf,application/pdf' : undefined}
        onChange={handleReattachFileChange}
        className="sl-hidden-input"
        aria-label="Reattach original file to existing Study Locker record"
      />

      {/* 1. Locker Header: Title, Subtitle, Search, Add Material */}
      <header className="sl-header">
        <div className="sl-header-top">
          <div className="sl-header-copy">
            <div className="hd-title-with-badge">
              <h1 className="sl-title">My Study Locker</h1>
              <StatusBadge status="interactive" label="Local Workspace" />
            </div>
            <p className="sl-subtitle">Your personal space for organized learning</p>
          </div>

          <div className="sl-header-actions">
            <div className="sl-search-wrap">
              <Search size={17} className="sl-search-icon" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search materials..."
                aria-label="Search study materials"
                className="sl-search-input"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="sl-search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary sl-add-btn"
              onClick={() =>
                setActiveDrawerPanel((prev) => (prev === 'note' ? null : 'note'))
              }
            >
              <Plus size={17} />
              <span>Add Material</span>
            </button>
          </div>
        </div>

        {/* Breadcrumb + Privacy Space Tabs */}
        <div className="sl-subbar">
          <nav aria-label="Academic Breadcrumb" className="sl-breadcrumb">
            <button
              type="button"
              className="sl-crumb-btn sl-crumb-root"
              onClick={() => {
                setSelectedSubjectId(null);
                setSelectedFolderId(null);
              }}
            >
              <Building2 size={15} aria-hidden="true" />
              <span>{displayCollege}</span>
            </button>
            <ChevronRight size={14} className="sl-crumb-sep" aria-hidden="true" />
            <button
              type="button"
              className="sl-crumb-btn"
              onClick={() => {
                setSelectedSubjectId(null);
                setSelectedFolderId(null);
              }}
            >
              {displayCourse}
            </button>
            <ChevronRight size={14} className="sl-crumb-sep" aria-hidden="true" />
            <button
              type="button"
              className="sl-crumb-btn"
              onClick={() => {
                setSelectedSubjectId(null);
                setSelectedFolderId(null);
              }}
            >
              {displaySemester}
            </button>
            {selectedSubjectId && (
              <>
                <ChevronRight size={14} className="sl-crumb-sep" aria-hidden="true" />
                <button
                  type="button"
                  className={`sl-crumb-btn ${!selectedFolderId ? 'active' : ''}`}
                  onClick={() => setSelectedFolderId(null)}
                >
                  {activeSubject.name}
                </button>
              </>
            )}
            {activeFolder && (
              <>
                <ChevronRight size={14} className="sl-crumb-sep" aria-hidden="true" />
                <span className="sl-crumb-current">{activeFolder.name}</span>
              </>
            )}
          </nav>

          <div
            className="sl-space-tabs"
            role="tablist"
            aria-label="Locker privacy spaces"
          >
            {(['Private', 'Shared', 'Public'] as LockerSpace[]).map((space) => {
              const isSelected = selectedSpace === space;
              return (
                <button
                  key={space}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`sl-space-tab ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedSpace(space)}
                >
                  {space === 'Private' && <Lock size={13} aria-hidden="true" />}
                  {space === 'Shared' && <Users size={13} aria-hidden="true" />}
                  {space === 'Public' && <Globe size={13} aria-hidden="true" />}
                  <span>{space}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Mobile Subject & Folder Quick Switcher (Visible below 1024px, matching Stitch Mobile) */}
      <section aria-label="Mobile folder navigation" className="sl-mobile-folders-section">
        <div className="sl-mobile-subject-row">
          <label htmlFor="sl-mobile-subject-select" className="sl-mobile-select-label">
            Subject:
          </label>
          <select
            id="sl-mobile-subject-select"
            className="select"
            value={selectedSubjectId ?? 'all'}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedSubjectId(val === 'all' ? null : val);
              setSelectedFolderId(null);
            }}
          >
            <option value="all">All Subjects</option>
            {lockerSubjects.map((subj) => (
              <option key={subj.id} value={subj.id}>
                {subj.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sl-mobile-folders-head">
          <h2 className="hd-section-title">Folders</h2>
          <span className="hd-muted-sm">{activeSubjectFolders.length} folders</span>
        </div>

        {activeSubjectFolders.length === 0 ? (
          <p className="hd-muted-sm" style={{ margin: '0.25rem 0 0' }}>
            No folders yet. Upload a file or tap Create Folder to start organizing.
          </p>
        ) : (
          <div className="sl-mobile-folders-grid">
            {activeSubjectFolders.map((folder) => {
              const isSelected = selectedFolderId === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  className={`sl-mobile-folder-card ${isSelected ? 'active' : ''}`}
                  onClick={() =>
                    isSelected
                      ? setSelectedFolderId(null)
                      : handleSelectFolder(folder.subjectId, folder.id)
                  }
                >
                  <span className="sl-mobile-folder-left">
                    {isSelected ? (
                      <FolderOpen size={17} aria-hidden="true" />
                    ) : (
                      <Folder size={17} aria-hidden="true" />
                    )}
                    <span className="sl-mobile-folder-name">{folder.name}</span>
                  </span>
                  <span className="sl-folder-count">{getFolderCount(folder.id)}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. 3-Column Desktop Grid: Academic Tree (3) + Center Workspace (6) + Context Summary (3) */}
      <div className="sl-grid">
        {/* Left: Academic Folder Hierarchy */}
        <section aria-label="Academic Folder Tree" className="sl-tree-card">
          <div className="sl-tree-header">
            <h2 className="sl-card-heading">Academic Tree</h2>
            <span className="hd-muted-sm">{displaySemester}</span>
          </div>

          <div className="sl-tree-body">
            {/* College Level */}
            <button
              type="button"
              className="sl-tree-toggle"
              aria-expanded={isCollegeExpanded}
              onClick={() => setIsCollegeExpanded((prev) => !prev)}
            >
              {isCollegeExpanded ? (
                <ChevronDown size={15} aria-hidden="true" />
              ) : (
                <ChevronRight size={15} aria-hidden="true" />
              )}
              <Building2 size={15} aria-hidden="true" />
              <span>{displayCollege}</span>
            </button>

            {isCollegeExpanded && (
              <div className="sl-tree-indent">
                {/* Course / Semester Level */}
                <button
                  type="button"
                  className="sl-tree-toggle"
                  aria-expanded={isSemesterExpanded}
                  onClick={() => setIsSemesterExpanded((prev) => !prev)}
                >
                  {isSemesterExpanded ? (
                    <ChevronDown size={15} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={15} aria-hidden="true" />
                  )}
                  <span>{formatAcademicSummary(profile)}</span>
                </button>

                {isSemesterExpanded && (
                  <div className="sl-tree-indent-sm">
                    {lockerSubjects.map((subject) => {
                      const isSubjSelected = selectedSubjectId === subject.id;
                      const isExpanded = !!expandedSubjects[subject.id];
                      const subjectFolders = folders.filter(
                        (f) => f.subjectId === subject.id
                      );

                      return (
                        <div key={subject.id} className="sl-subject-group">
                          <div className="sl-subject-row">
                            <button
                              type="button"
                              className="sl-expand-caret"
                              aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${subject.name}`}
                              aria-expanded={isExpanded}
                              onClick={() => toggleSubjectExpand(subject.id)}
                            >
                              {isExpanded ? (
                                <ChevronDown size={14} />
                              ) : (
                                <ChevronRight size={14} />
                              )}
                            </button>

                            <button
                              type="button"
                              className={`sl-subject-btn ${isSubjSelected ? 'active' : ''}`}
                              onClick={() => handleSelectSubject(subject.id)}
                            >
                              <span className="sl-subject-btn-left">
                                {isSubjSelected ? (
                                  <FolderOpen size={15} aria-hidden="true" />
                                ) : (
                                  <Folder size={15} aria-hidden="true" />
                                )}
                                <span className="sl-truncate">{subject.name}</span>
                              </span>
                              <span className="sl-count-num">
                                {getSubjectCount(subject.id)}
                              </span>
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="sl-folder-list">
                              {subjectFolders.map((folder) => {
                                const isFldActive = selectedFolderId === folder.id;
                                return (
                                  <button
                                    key={folder.id}
                                    type="button"
                                    className={`sl-folder-btn ${isFldActive ? 'active' : ''}`}
                                    onClick={() =>
                                      handleSelectFolder(subject.id, folder.id)
                                    }
                                  >
                                    <span className="sl-truncate">{folder.name}</span>
                                    <span className="sl-count-num">
                                      {getFolderCount(folder.id)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {isCollegeExpanded && hasDefaultAcademicContext && onEditProfile && (
              <div style={{ marginTop: '0.6rem' }}>
                <button
                  type="button"
                  className="hd-text-link"
                  onClick={onEditProfile}
                >
                  Add college &amp; course details
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Center: Quick Actions + Inline Forms + Resource List */}
        <div className="sl-center-col">
          {/* Quick Actions Strip */}
          <section aria-label="Quick locker actions" className="sl-quick-actions">
            <button
              type="button"
              className="sl-quick-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="sl-quick-icon variant-sage" aria-hidden="true">
                <Upload size={17} />
              </span>
              <span className="sl-quick-label">Upload File</span>
            </button>

            <button
              type="button"
              className={`sl-quick-btn ${activeDrawerPanel === 'folder' ? 'active' : ''}`}
              onClick={() =>
                setActiveDrawerPanel((prev) => (prev === 'folder' ? null : 'folder'))
              }
            >
              <span className="sl-quick-icon" aria-hidden="true">
                <FolderPlus size={17} />
              </span>
              <span className="sl-quick-label">Create Folder</span>
            </button>

            <button
              type="button"
              className={`sl-quick-btn ${activeDrawerPanel === 'note' ? 'active' : ''}`}
              onClick={() =>
                setActiveDrawerPanel((prev) => (prev === 'note' ? null : 'note'))
              }
            >
              <span className="sl-quick-icon" aria-hidden="true">
                <FilePlus2 size={17} />
              </span>
              <span className="sl-quick-label">Add Note</span>
            </button>

            <button
              type="button"
              className={`sl-quick-btn ${activeDrawerPanel === 'collection' ? 'active' : ''}`}
              onClick={() =>
                setActiveDrawerPanel((prev) =>
                  prev === 'collection' ? null : 'collection'
                )
              }
            >
              <span className="sl-quick-icon" aria-hidden="true">
                <FolderTree size={17} />
              </span>
              <span className="sl-quick-label">Create Collection</span>
            </button>
          </section>

          {/* Inline Create Folder / Collection Form */}
          {(activeDrawerPanel === 'folder' || activeDrawerPanel === 'collection') && (
            <form className="sl-inline-form" onSubmit={handleCreateFolder}>
              <div className="sl-inline-form-head">
                <strong>
                  {activeDrawerPanel === 'collection'
                    ? `Create Study Collection Folder in ${activeSubject.name}`
                    : `Create New Folder in ${activeSubject.name}`}
                </strong>
                <button
                  type="button"
                  className="sl-link-muted"
                  onClick={() => setActiveDrawerPanel(null)}
                >
                  Cancel
                </button>
              </div>
              <div className="sl-inline-form-row">
                <input
                  type="text"
                  className="input"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={
                    activeDrawerPanel === 'collection'
                      ? 'Collection name (e.g. Midterm Revision)'
                      : 'Folder name (e.g. Lab Viva Notes)'
                  }
                  aria-label="New folder name"
                  autoFocus
                />
                <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>
                  Save Folder
                </button>
              </div>
            </form>
          )}

          {/* Inline Add Text Note Form */}
          {activeDrawerPanel === 'note' && (
            <form className="sl-inline-form" onSubmit={handleCreateNote}>
              <div className="sl-inline-form-head">
                <strong>
                  Add Private Note ({activeSubject.name}
                  {activeFolder ? ` · ${activeFolder.name}` : ''})
                </strong>
                <button
                  type="button"
                  className="sl-link-muted"
                  onClick={() => setActiveDrawerPanel(null)}
                >
                  Cancel
                </button>
              </div>
              <input
                type="text"
                className="input"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title (e.g. Pointer Revision Summary)"
                aria-label="Private note title"
                autoFocus
              />
              <textarea
                rows={3}
                className="input"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write key points or formulas (saved locally in this browser, Private by default)..."
                aria-label="Private note content"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="hd-muted-sm">
                  Saved locally as Private. Never shared automatically.
                </span>
                <button type="submit" className="btn btn-primary">
                  Save Private Note
                </button>
              </div>
            </form>
          )}

          {/* Extraction Progress & Feedback Banners */}
          {extractionProgress && (
            <div className="sl-status-banner info" role="status">
              <div className="sl-status-banner-main">
                <Loader2 size={16} className="ait-spin" aria-hidden="true" />
                <span>
                  Extracting <strong>{extractionProgress.fileName}</strong>
                  {extractionProgress.totalPages > 0
                    ? ` — Page ${extractionProgress.currentPage} of ${extractionProgress.totalPages}...`
                    : ' locally in browser...'}
                </span>
              </div>
            </div>
          )}

          {extractionFeedback && (
            <div
              className={`sl-status-banner ${extractionFeedback.tone}`}
              role={extractionFeedback.tone === 'error' ? 'alert' : 'status'}
            >
              <div className="sl-status-banner-main">
                {extractionFeedback.tone === 'success' ? (
                  <CheckCircle2 size={16} aria-hidden="true" />
                ) : extractionFeedback.tone === 'warning' ? (
                  <FileWarning size={16} aria-hidden="true" />
                ) : (
                  <AlertCircle size={16} aria-hidden="true" />
                )}
                <span>{extractionFeedback.message}</span>
              </div>
              <button
                type="button"
                className="hd-clear-btn"
                onClick={() => setExtractionFeedback(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Resource List / Grid Card */}
          <section aria-labelledby="resources-heading" className="sl-resources-card">
            <header className="sl-resources-header">
              <div style={{ minWidth: 0 }}>
                <h2 id="resources-heading" className="sl-resources-title">
                  {currentHeading}
                </h2>
                <p className="sl-resources-sub">
                  Showing {filteredResources.length} {selectedSpace.toLowerCase()} material
                  {filteredResources.length === 1 ? '' : 's'}
                  {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
                </p>
              </div>

              <div className="sl-resources-controls">
                <div className="sl-view-toggle" role="group" aria-label="Resource layout">
                  <button
                    type="button"
                    className={`sl-view-btn ${viewMode === 'list' ? 'active' : ''}`}
                    onClick={() => setViewMode('list')}
                    aria-pressed={viewMode === 'list'}
                    aria-label="List view"
                    title="List view"
                  >
                    <List size={16} />
                  </button>
                  <button
                    type="button"
                    className={`sl-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                    onClick={() => setViewMode('grid')}
                    aria-pressed={viewMode === 'grid'}
                    aria-label="Grid view"
                    title="Grid view"
                  >
                    <LayoutGrid size={16} />
                  </button>
                </div>

                <span className="sl-space-pill">{selectedSpace} Space</span>
              </div>
            </header>

            {filteredResources.length === 0 ? (
              <div className="sl-empty-state">
                <p className="sl-empty-title">
                  {selectedSpace !== 'Private'
                    ? `No ${selectedSpace.toLowerCase()} materials yet`
                    : resources.length === 0
                      ? 'Your Study Locker has no uploaded files yet'
                      : 'No matching materials in this view'}
                </p>
                <p className="sl-empty-desc">
                  {selectedSpace !== 'Private'
                    ? 'All uploaded files and notes remain Private by default and are never shared automatically.'
                    : resources.length === 0
                      ? 'Upload PDF lecture notes, code files, or create a private text note for your subjects.'
                      : 'Try clearing your search, switching folders, or adding a file or private note.'}
                </p>
                <div className="sl-empty-actions">
                  {selectedSpace !== 'Private' ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setSelectedSpace('Private')}
                    >
                      Back to Private Space
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={15} />
                        <span>Upload Notes / PDF</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary-outline"
                        onClick={() => {
                          if (resources.length === 0) {
                            setActiveDrawerPanel('note');
                          } else {
                            setSearchQuery('');
                            setSelectedFolderId(null);
                          }
                        }}
                      >
                        {resources.length === 0 ? 'Add Private Note' : 'Reset Filters'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'grid' ? 'sl-resource-grid' : 'sl-resource-list'
                }
              >
                {filteredResources.map((item) => {
                  const folderName =
                    folders.find((f) => f.id === item.folderId)?.name ?? 'Folder';
                  const isNoteExpanded = expandedNoteId === item.id;
                  const canManageLocal =
                    Boolean(item.isLocalUpload) || item.noteContent !== undefined;
                  const canInlineTextPreview =
                    item.noteContent !== undefined ||
                    (item.kind === 'pdf' && item.extractionStatus === 'ready');
                  const isConfirmingThisDelete = confirmDeleteId === item.id;
                  const isDeletingThis = isDeletingId === item.id;
                  const isMissingBinary = Boolean(
                    binaryInventoryLoaded &&
                      item.isLocalUpload &&
                      item.noteContent === undefined &&
                      !storedBinaryIds.has(item.id)
                  );

                  return (
                    <article
                      key={item.id}
                      className={`sl-resource-item ${viewMode === 'grid' ? 'grid-item' : ''}`}
                    >
                      <div className="sl-resource-main">
                        <span
                          className={`sl-file-icon ${getIconToneClass(item.kind)}`}
                          aria-hidden="true"
                        >
                          {renderResourceIcon(item.kind)}
                        </span>
                        <div className="sl-resource-text">
                          <h3 className="sl-resource-name">{item.title}</h3>
                          <p className="sl-resource-meta">
                            {item.fileType} · {item.sizeLabel} · {folderName} ·{' '}
                            {formatUploadTimestamp(item.uploadedAt, item.updatedAt)}
                          </p>
                          {(item.extractionStatus || isMissingBinary) && (
                            <div className="sl-extraction-row">
                              {item.extractionStatus === 'extracting' && (
                                <span className="sl-extract-pill extracting">
                                  <Loader2 size={12} className="ait-spin" aria-hidden="true" />
                                  <span>Extracting...</span>
                                </span>
                              )}
                              {item.extractionStatus === 'ready' && (
                                <span className="sl-extract-pill ready">
                                  <CheckCircle2 size={12} aria-hidden="true" />
                                  <span>
                                    Indexed · {item.pageCount ?? 0}{' '}
                                    {(item.pageCount ?? 0) === 1 ? 'page' : 'pages'}
                                  </span>
                                </span>
                              )}
                              {item.extractionStatus === 'scanned_or_empty' && (
                                <span className="sl-extract-pill scanned">
                                  <FileWarning size={12} aria-hidden="true" />
                                  <span>Scanned PDF / No selectable text</span>
                                </span>
                              )}
                              {item.extractionStatus === 'error' && (
                                <span className="sl-extract-pill error">
                                  <AlertCircle size={12} aria-hidden="true" />
                                  <span>Extraction failed</span>
                                </span>
                              )}
                              {isMissingBinary && (
                                <span className="sl-extract-pill scanned">
                                  <FileWarning size={12} aria-hidden="true" />
                                  <span>Legacy · Text/Metadata Only (No Binary)</span>
                                </span>
                              )}
                              {item.extractionNote &&
                                (item.extractionStatus === 'error' ||
                                  item.extractionStatus === 'scanned_or_empty') && (
                                  <span className="sl-extract-note">
                                    {item.extractionNote}
                                  </span>
                                )}
                              {isMissingBinary && (
                                <span className="sl-extract-note">
                                  Original file cannot be recovered from extracted text alone. Reattach Original to restore preview &amp; download.
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="sl-resource-right">
                        <span className="hd-space-badge space-private">
                          <Lock size={12} aria-hidden="true" />
                          <span>{item.space}</span>
                        </span>

                        {canManageLocal && (
                          <button
                            type="button"
                            className="btn btn-secondary-outline sl-action-btn"
                            onClick={() => {
                              void handleOpenFilePreview(item);
                            }}
                            title={`Open ${item.title}`}
                          >
                            <ExternalLink size={14} aria-hidden="true" />
                            <span>Preview</span>
                          </button>
                        )}

                        {canManageLocal && isMissingBinary && (
                          <button
                            type="button"
                            className="btn btn-primary sl-action-btn"
                            onClick={() => handleRequestReattach(item)}
                            title={`Reattach original file for ${item.title}`}
                          >
                            <Upload size={14} aria-hidden="true" />
                            <span>Reattach Original</span>
                          </button>
                        )}

                        {canManageLocal && !isMissingBinary && (
                          <button
                            type="button"
                            className="btn btn-secondary-outline sl-action-btn"
                            onClick={() => {
                              void handleDownloadResource(item);
                            }}
                            title={`Download original ${item.title}`}
                          >
                            <Download size={14} aria-hidden="true" />
                            <span>Download</span>
                          </button>
                        )}

                        {canInlineTextPreview && (
                          <button
                            type="button"
                            className="icon-ghost-btn"
                            onClick={() => {
                              void handleToggleDocPreview(item);
                            }}
                            aria-label={
                              isNoteExpanded
                                ? 'Hide quick text preview'
                                : item.kind === 'pdf'
                                  ? 'Toggle extracted PDF text summary'
                                  : 'Read private note'
                            }
                            title={
                              isNoteExpanded
                                ? 'Hide inline summary'
                                : 'Toggle inline text summary'
                            }
                          >
                            {isNoteExpanded ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        )}

                        {canManageLocal && (
                          <button
                            type="button"
                            className="icon-ghost-btn"
                            onClick={() =>
                              setConfirmDeleteId(
                                isConfirmingThisDelete ? null : item.id
                              )
                            }
                            aria-label={`Delete ${item.title}`}
                            title="Delete from local locker"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>

                      {isConfirmingThisDelete && (
                        <div
                          className="sl-delete-confirm"
                          role="alertdialog"
                          aria-label={`Confirm deletion of ${item.title}`}
                        >
                          <span>
                            Delete <strong>{item.title}</strong> permanently from your local browser Study Locker?
                          </span>
                          <div className="sl-delete-confirm-actions">
                            <button
                              type="button"
                              className="btn btn-secondary-outline"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isDeletingThis}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="btn pm-danger-btn"
                              onClick={() => {
                                void handleConfirmDeleteResource(item);
                              }}
                              disabled={isDeletingThis}
                            >
                              {isDeletingThis ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                          </div>
                        </div>
                      )}

                      {isNoteExpanded && item.noteContent !== undefined && (
                        <div className="sl-note-preview">{item.noteContent}</div>
                      )}

                      {isNoteExpanded &&
                        item.kind === 'pdf' &&
                        item.extractionStatus === 'ready' && (
                          <div className="sl-note-preview sl-pdf-preview">
                            {isLoadingDocPreview ? (
                              <span>Loading extracted pages from IndexedDB...</span>
                            ) : previewDoc && previewDoc.resourceId === item.id ? (
                              <div className="sl-pdf-pages-list">
                                <div className="sl-pdf-preview-head">
                                  <span>
                                    Stored privately in IndexedDB ·{' '}
                                    {previewDoc.extractedPageCount}{' '}
                                    {previewDoc.extractedPageCount === 1
                                      ? 'page'
                                      : 'pages'}{' '}
                                    · {previewDoc.totalChars.toLocaleString()} chars
                                  </span>
                                </div>
                                {previewDoc.pages.slice(0, 12).map((pg) => (
                                  <div
                                    key={pg.pageNumber}
                                    className="sl-pdf-page-block"
                                  >
                                    <strong>Page {pg.pageNumber}</strong>
                                    <p>
                                      {pg.text
                                        ? pg.text.slice(0, 400) +
                                          (pg.text.length > 400 ? '...' : '')
                                        : '(No selectable text on this page)'}
                                    </p>
                                  </div>
                                ))}
                                {previewDoc.pages.length > 12 && (
                                  <span className="hd-muted-sm">
                                    Showing first 12 of {previewDoc.pages.length} stored pages.
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span>
                                Extracted text was not found in browser IndexedDB.
                              </span>
                            )}
                          </div>
                        )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Context Panel: Locker Summary + Privacy Reminder */}
        <aside aria-label="Locker Context and Privacy" className="sl-aside">
          <section className="sl-summary-card">
            <header className="sl-summary-header">
              <h2 className="sl-card-heading">Locker summary</h2>
              <FolderOpen size={18} className="ait-secondary-icon" aria-hidden="true" />
            </header>

            <div className="sl-summary-subject">
              <span className="ait-field-label">Selected Subject</span>
              <span className="ait-field-value">
                {selectedSubjectId ? activeSubject.name : 'All Subjects'}
              </span>
            </div>

            <div className="sl-summary-stats">
              <div className="sl-stat-box">
                <span className="ait-field-label">Resources</span>
                <strong className="sl-stat-num">{filteredResources.length}</strong>
              </div>
              <div className="sl-stat-box">
                <span className="ait-field-label">Folders</span>
                <strong className="sl-stat-num">{folders.length}</strong>
              </div>
            </div>

            <div className="sl-storage-block">
              <div className="sl-storage-row">
                <span className="ait-field-label">Local storage</span>
                <span className="sl-storage-val">
                  {resources.length === 0
                    ? '0 B stored locally'
                    : `${formatFileSize(totalBytes)} stored locally`}
                </span>
              </div>
              <div className="hd-progress-track">
                <div
                  className="hd-progress-fill secondary"
                  style={{ width: `${storagePercent}%` }}
                />
              </div>
            </div>

            <div className="sl-activity-block">
              <span className="ait-field-label">Recent activity</span>
              {recentActivity.length === 0 ? (
                <p className="hd-muted-sm">No uploads or notes in this session yet.</p>
              ) : (
                <ul className="sl-activity-list">
                  {recentActivity.map((entry, idx) => (
                    <li key={`${entry}-${idx}`}>{entry}</li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="sl-privacy-card">
            <div className="sl-privacy-head">
              <ShieldCheck size={19} className="ait-secondary-icon" aria-hidden="true" />
              <h2 className="sl-card-heading">Private by default</h2>
            </div>
            <p className="sl-privacy-copy">
              Your study materials are private by default and stay on this device (no cloud upload). Nothing is shared with groups or the public library without your explicit action.
            </p>
          </section>
        </aside>
      </div>

      {/* In-App File Preview Modal */}
      {previewModalItem && (
        <div
          className="ait-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClosePreviewModal();
          }}
        >
          <section
            className="sl-preview-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sl-preview-modal-title"
          >
            <header className="sl-preview-modal-head">
              <div style={{ minWidth: 0 }}>
                <h2 id="sl-preview-modal-title" className="sl-preview-modal-title">
                  {previewModalItem.title}
                </h2>
                <p className="sl-preview-modal-meta">
                  {previewModalItem.fileType}
                  {previewModalItem.mimeType ? ` (${previewModalItem.mimeType})` : ''} ·{' '}
                  {previewModalItem.sizeLabel} · Uploaded{' '}
                  {formatUploadTimestamp(
                    previewModalItem.uploadedAt,
                    previewModalItem.updatedAt
                  )}{' '}
                  · {previewModalItem.space} (Local IndexedDB)
                </p>
              </div>
              <div className="sl-preview-modal-actions">
                {binaryInventoryLoaded &&
                previewModalItem.isLocalUpload &&
                previewModalItem.noteContent === undefined &&
                !storedBinaryIds.has(previewModalItem.id) ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleRequestReattach(previewModalItem)}
                  >
                    <Upload size={15} aria-hidden="true" />
                    <span>Reattach Original</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      void handleDownloadResource(previewModalItem);
                    }}
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>Download Original</span>
                  </button>
                )}
                <button
                  type="button"
                  className="icon-ghost-btn"
                  onClick={handleClosePreviewModal}
                  aria-label="Close file preview"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            {previewModalItem.kind === 'pdf' && previewExtractedDoc && (
              <div className="sl-preview-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewTab === 'viewer'}
                  className={`le-filter-tab ${previewTab === 'viewer' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('viewer')}
                >
                  PDF Document Viewer
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewTab === 'extracted'}
                  className={`le-filter-tab ${previewTab === 'extracted' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('extracted')}
                >
                  Extracted Text ({previewExtractedDoc.extractedPageCount} pages)
                </button>
              </div>
            )}

            <div className="sl-preview-modal-body">
              {isLoadingPreviewModal ? (
                <div className="sl-preview-state">
                  <Loader2 size={20} className="ait-spin" aria-hidden="true" />
                  <span>Loading private file from IndexedDB...</span>
                </div>
              ) : previewTab === 'extracted' && previewExtractedDoc ? (
                <div className="sl-pdf-pages-list">
                  {previewExtractedDoc.pages.map((pg) => (
                    <div key={pg.pageNumber} className="sl-pdf-page-block">
                      <strong>Page {pg.pageNumber}</strong>
                      <p>
                        {pg.text || '(No selectable text on this page)'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : previewModalError ? (
                <div className="sl-status-banner warning" role="alert">
                  <div className="sl-status-banner-main">
                    <FileWarning size={17} aria-hidden="true" />
                    <span>{previewModalError}</span>
                  </div>
                </div>
              ) : previewObjectUrl && previewModalItem.kind === 'pdf' ? (
                <iframe
                  src={previewObjectUrl}
                  title={`PDF preview of ${previewModalItem.title}`}
                  className="sl-pdf-iframe"
                />
              ) : previewTextContent !== null ? (
                <pre className="sl-text-viewer">{previewTextContent}</pre>
              ) : (
                <div className="sl-preview-state">
                  <span>No preview content available. Use Download Original above.</span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
