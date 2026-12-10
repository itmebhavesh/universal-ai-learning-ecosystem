import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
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
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  INITIAL_STUDY_LOCKER_FOLDERS,
  INITIAL_STUDY_LOCKER_RESOURCES,
  STUDY_LOCKER_SUBJECTS,
} from '../data/mockData';
import type {
  LockerResourceKind,
  LockerSpace,
  StoredStudyDocument,
  StudyLockerFolder,
  StudyLockerResource,
} from '../types/learning';
import {
  deleteStudyDocument,
  getStudyDocument,
  saveStudyDocument,
} from '../utils/documentStore';
import {
  extractPdfTextByPage,
  MAX_PDF_FILE_BYTES,
} from '../utils/pdfExtractor';
import { scopedGetItem, scopedSetItem } from '../utils/userStorage';

const LOCKER_STORAGE_KEY = 'uale_study_locker_v1';

interface PersistedLockerState {
  folders: StudyLockerFolder[];
  resources: StudyLockerResource[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
    folders: INITIAL_STUDY_LOCKER_FOLDERS,
    resources: INITIAL_STUDY_LOCKER_RESOURCES,
  };
}

export function StudyLocker() {
  const initialState = useMemo(() => loadInitialLockerState(), []);

  const [folders, setFolders] = useState<StudyLockerFolder[]>(initialState.folders);
  const [resources, setResources] = useState<StudyLockerResource[]>(
    initialState.resources
  );

  // Navigation & filter state
  const [selectedSpace, setSelectedSpace] = useState<LockerSpace>('Private');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    STUDY_LOCKER_SUBJECTS[0].id
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // Tree expand/collapse state
  const [isCollegeExpanded, setIsCollegeExpanded] = useState(true);
  const [isSemesterExpanded, setIsSemesterExpanded] = useState(true);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({
    'subj-c': true,
    'subj-math': false,
    'subj-cf': false,
  });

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
  const [extractionProgress, setExtractionProgress] = useState<{
    fileName: string;
    currentPage: number;
    totalPages: number;
  } | null>(null);
  const [extractionFeedback, setExtractionFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const [recentActivity, setRecentActivity] = useState<string[]>([
    'Edited Lab_04_Pointer_Swap.c · 2h ago',
    'Opened C Programming Notes.pdf · Yesterday',
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const payload: PersistedLockerState = { folders, resources };
      scopedSetItem(LOCKER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors on restricted environments
    }
  }, [folders, resources]);

  const activeSubject = useMemo(
    () =>
      STUDY_LOCKER_SUBJECTS.find((s) => s.id === selectedSubjectId) ??
      STUDY_LOCKER_SUBJECTS[0],
    [selectedSubjectId]
  );

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === selectedFolderId) ?? null,
    [folders, selectedFolderId]
  );

  const activeSubjectFolders = useMemo(() => {
    const targetSubjectId = selectedSubjectId ?? STUDY_LOCKER_SUBJECTS[0].id;
    return folders.filter((f) => f.subjectId === targetSubjectId);
  }, [folders, selectedSubjectId]);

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
          STUDY_LOCKER_SUBJECTS.find((s) => s.id === item.subjectId)?.name.toLowerCase() ??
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
  }, [resources, selectedSpace, selectedSubjectId, selectedFolderId, searchQuery, folders]);

  const totalBytes = useMemo(
    () => resources.reduce((sum, item) => sum + item.sizeBytes, 0),
    [resources]
  );

  const storagePercent = Math.max(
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
    const targetSubjectId = selectedSubjectId ?? STUDY_LOCKER_SUBJECTS[0].id;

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

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = noteTitle.trim();
    const cleanBody = noteBody.trim();
    if (!cleanTitle) return;

    const targetSubjectId = selectedSubjectId ?? STUDY_LOCKER_SUBJECTS[0].id;
    const targetFolderId =
      selectedFolderId ??
      folders.find((f) => f.subjectId === targetSubjectId)?.id ??
      folders[0].id;

    const finalTitle = cleanTitle.endsWith('.txt') ? cleanTitle : `${cleanTitle}.txt`;
    const byteLength = new Blob([cleanBody || cleanTitle]).size;

    const newResource: StudyLockerResource = {
      id: `note-${Date.now()}`,
      subjectId: targetSubjectId,
      folderId: targetFolderId,
      title: finalTitle,
      fileType: 'Note',
      kind: 'note',
      sizeLabel: formatFileSize(byteLength),
      sizeBytes: byteLength,
      updatedAt: 'Just now',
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

    const files = Array.from(fileList);
    e.target.value = '';

    const targetSubjectId = selectedSubjectId ?? STUDY_LOCKER_SUBJECTS[0].id;
    const targetFolderId =
      selectedFolderId ??
      folders.find((f) => f.subjectId === targetSubjectId)?.id ??
      folders[0].id;

    setExtractionFeedback(null);

    for (let idx = 0; idx < files.length; idx++) {
      const file = files[idx];
      const { kind, fileType, supported } = inferKindAndType(file.name);

      if (!supported) {
        setExtractionFeedback({
          tone: 'error',
          message: `Unsupported file type for "${file.name}". Please upload a PDF (.pdf), note (.txt/.md), slides (.ppt/.pptx), or code file.`,
        });
        continue;
      }

      const isPdf = kind === 'pdf';
      const resourceId = `upload-${Date.now()}-${idx}`;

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

      const baseResource: StudyLockerResource = {
        id: resourceId,
        subjectId: targetSubjectId,
        folderId: targetFolderId,
        title: file.name,
        fileType,
        kind,
        sizeLabel: formatFileSize(file.size),
        sizeBytes: file.size,
        updatedAt: 'Just now (Local)',
        space: 'Private',
        isLocalUpload: true,
        ...(isPdf ? { extractionStatus: 'extracting' as const } : {}),
      };

      setResources((prev) => [baseResource, ...prev]);
      setSelectedSpace('Private');
      setSelectedSubjectId(targetSubjectId);
      setSelectedFolderId(targetFolderId);

      if (!isPdf) {
        setRecentActivity((prev) => [
          `Added ${file.name} (${formatFileSize(file.size)}) · Just now`,
          ...prev.slice(0, 2),
        ]);
        continue;
      }

      setExtractionProgress({
        fileName: file.name,
        currentPage: 0,
        totalPages: 0,
      });

      const result = await extractPdfTextByPage(file, {
        onProgress: ({ currentPage, totalPages }) => {
          setExtractionProgress({
            fileName: file.name,
            currentPage,
            totalPages,
          });
        },
      });

      setExtractionProgress(null);

      if (result.status === 'ready') {
        const storedDoc: StoredStudyDocument = {
          resourceId,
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
          fileName: file.name,
          pageCount: result.pageCount,
          extractedPageCount: result.extractedPageCount,
          totalChars: 0,
          extractionStatus: 'scanned_or_empty',
          extractionNote: result.note,
          extractedAt: new Date().toISOString(),
          pages: result.pages,
        });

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

  const handleRemoveResource = (id: string, title: string) => {
    setResources((prev) => prev.filter((item) => item.id !== id));
    if (expandedNoteId === id) {
      setExpandedNoteId(null);
      setPreviewDoc(null);
    }
    void deleteStudyDocument(id);
    setRecentActivity((prev) => [
      `Removed ${title} from local locker · Just now`,
      ...prev.slice(0, 2),
    ]);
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
      : 'All Semester 1 Subjects';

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
              <span>ABC College</span>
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
              BCA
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
              Semester 1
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
            <option value="all">All Semester 1 Subjects</option>
            {STUDY_LOCKER_SUBJECTS.map((subj) => (
              <option key={subj.id} value={subj.id}>
                {subj.name} ({subj.code})
              </option>
            ))}
          </select>
        </div>

        <div className="sl-mobile-folders-head">
          <h2 className="hd-section-title">Folders</h2>
          <span className="hd-muted-sm">{activeSubjectFolders.length} folders</span>
        </div>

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
      </section>

      {/* 2. 3-Column Desktop Grid: Academic Tree (3) + Center Workspace (6) + Context Summary (3) */}
      <div className="sl-grid">
        {/* Left: Academic Folder Hierarchy */}
        <section aria-label="Academic Folder Tree" className="sl-tree-card">
          <div className="sl-tree-header">
            <h2 className="sl-card-heading">Academic Tree</h2>
            <span className="hd-muted-sm">Sem 1</span>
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
              <span>ABC College</span>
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
                  <span>BCA · Semester 1</span>
                </button>

                {isSemesterExpanded && (
                  <div className="sl-tree-indent-sm">
                    {STUDY_LOCKER_SUBJECTS.map((subject) => {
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
                    : 'No matching materials in this view'}
                </p>
                <p className="sl-empty-desc">
                  {selectedSpace !== 'Private'
                    ? 'All uploaded files and notes remain Private by default and are never shared automatically.'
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
                        <span>Upload File</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary-outline"
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedFolderId(null);
                        }}
                      >
                        Reset Filters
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
                  const canPreview =
                    item.noteContent !== undefined ||
                    (item.kind === 'pdf' && item.extractionStatus === 'ready');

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
                            {item.updatedAt}
                          </p>
                          {item.extractionStatus && (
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
                              {item.extractionNote &&
                                (item.extractionStatus === 'error' ||
                                  item.extractionStatus === 'scanned_or_empty') && (
                                  <span className="sl-extract-note">
                                    {item.extractionNote}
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

                        {canPreview && (
                          <button
                            type="button"
                            className="icon-ghost-btn"
                            onClick={() => {
                              void handleToggleDocPreview(item);
                            }}
                            aria-label={
                              isNoteExpanded
                                ? 'Hide local preview'
                                : item.kind === 'pdf'
                                  ? 'View extracted PDF pages'
                                  : 'Read private note'
                            }
                            title={
                              isNoteExpanded
                                ? 'Hide preview'
                                : item.kind === 'pdf'
                                  ? 'Preview extracted pages (IndexedDB)'
                                  : 'View local note'
                            }
                          >
                            {isNoteExpanded ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        )}

                        {(item.isLocalUpload || item.noteContent !== undefined) && (
                          <button
                            type="button"
                            className="icon-ghost-btn"
                            onClick={() => handleRemoveResource(item.id, item.title)}
                            aria-label={`Remove ${item.title}`}
                            title="Remove from local locker"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>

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
                {selectedSubjectId
                  ? `${activeSubject.name} (${activeSubject.code})`
                  : 'All Semester 1 Subjects'}
              </span>
            </div>

            <div className="sl-summary-stats">
              <div className="sl-stat-box">
                <span className="ait-field-label">Resources</span>
                <strong className="sl-stat-num">{filteredResources.length}</strong>
              </div>
              <div className="sl-stat-box">
                <span className="ait-field-label">Folders</span>
                <strong className="sl-stat-num">{activeSubjectFolders.length}</strong>
              </div>
            </div>

            <div className="sl-storage-block">
              <div className="sl-storage-row">
                <span className="ait-field-label">Local metadata</span>
                <span className="sl-storage-val">
                  {formatFileSize(totalBytes)} / 2 GB (Demo)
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
              <ul className="sl-activity-list">
                {recentActivity.map((entry, idx) => (
                  <li key={`${entry}-${idx}`}>{entry}</li>
                ))}
              </ul>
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
    </div>
  );
}
