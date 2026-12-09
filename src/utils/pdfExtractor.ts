import type {
  DocumentExtractionStatus,
  DocumentPageText,
} from '../types/learning';

export const MAX_PDF_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_PDF_PAGES = 120;
export const MAX_EXTRACTED_CHARS = 500_000;

export interface PdfExtractionProgress {
  currentPage: number;
  totalPages: number;
}

export interface PdfExtractionResult {
  status: Exclude<DocumentExtractionStatus, 'extracting'>;
  pageCount: number;
  extractedPageCount: number;
  totalChars: number;
  truncated: boolean;
  pages: DocumentPageText[];
  note: string;
  errorCode?:
    | 'INVALID_EXTENSION'
    | 'FILE_TOO_LARGE'
    | 'EMPTY_FILE'
    | 'INVALID_HEADER'
    | 'PASSWORD_PROTECTED'
    | 'CORRUPT_PDF'
    | 'NO_PAGES'
    | 'EXTRACTION_FAILED';
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function normalizePageText(items: unknown[]): string {
  const chunks: string[] = [];

  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as { str?: unknown; hasEOL?: unknown };
    if (typeof item.str !== 'string') continue;

    chunks.push(item.str);
    if (item.hasEOL === true) {
      chunks.push('\n');
    } else if (item.str.length > 0 && !item.str.endsWith(' ')) {
      chunks.push(' ');
    }
  }

  return chunks
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function hasPdfMagicHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 5) return false;
  // Standard PDF files start with "%PDF-" (allow tiny leading BOM/whitespace within first 16 bytes)
  const sliceLen = Math.min(16, buffer.byteLength);
  const bytes = new Uint8Array(buffer, 0, sliceLen);
  const header = new TextDecoder('latin1').decode(bytes);
  return header.trimStart().startsWith('%PDF-');
}

function classifyPdfError(err: unknown): {
  errorCode: PdfExtractionResult['errorCode'];
  note: string;
} {
  const errName =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  const errMessage =
    err instanceof Error ? err.message.toLowerCase() : '';

  if (errName === 'PasswordException' || errMessage.includes('password')) {
    return {
      errorCode: 'PASSWORD_PROTECTED',
      note: 'This PDF is password-protected. Unlock or export an unprotected copy before adding it.',
    };
  }

  if (
    errName === 'InvalidPDFException' ||
    errName === 'FormatError' ||
    errMessage.includes('invalid pdf') ||
    errMessage.includes('corrupt')
  ) {
    return {
      errorCode: 'CORRUPT_PDF',
      note: 'This file appears corrupted or is not a valid PDF document.',
    };
  }

  return {
    errorCode: 'EXTRACTION_FAILED',
    note: 'Could not extract text from this PDF on this device.',
  };
}

/**
 * Extracts text page-by-page from a local PDF File using a lazy-loaded PDF.js worker.
 * Never uploads the file to any server or logs extracted text.
 */
export async function extractPdfTextByPage(
  file: File,
  options?: {
    onProgress?: (progress: PdfExtractionProgress) => void;
  }
): Promise<PdfExtractionResult> {
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    return {
      status: 'error',
      pageCount: 0,
      extractedPageCount: 0,
      totalChars: 0,
      truncated: false,
      pages: [],
      errorCode: 'INVALID_EXTENSION',
      note: 'Only .pdf files can be indexed for Document AI.',
    };
  }

  if (file.size === 0) {
    return {
      status: 'error',
      pageCount: 0,
      extractedPageCount: 0,
      totalChars: 0,
      truncated: false,
      pages: [],
      errorCode: 'EMPTY_FILE',
      note: 'The selected PDF file is empty (0 bytes).',
    };
  }

  if (file.size > MAX_PDF_FILE_BYTES) {
    return {
      status: 'error',
      pageCount: 0,
      extractedPageCount: 0,
      totalChars: 0,
      truncated: false,
      pages: [],
      errorCode: 'FILE_TOO_LARGE',
      note: `PDF exceeds the 15 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  const buffer = await file.arrayBuffer();
  if (!hasPdfMagicHeader(buffer)) {
    return {
      status: 'error',
      pageCount: 0,
      extractedPageCount: 0,
      totalChars: 0,
      truncated: false,
      pages: [],
      errorCode: 'INVALID_HEADER',
      note: 'Invalid PDF file: missing %PDF- header signature.',
    };
  }

  // Lazy-load PDF.js and its Vite-bundled worker only when extracting a valid PDF
  const [pdfjsLib, workerUrlMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;

  const worker = new pdfjsLib.PDFWorker();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    worker,
    verbosity: 0,
  });

  let pdfDoc: Awaited<typeof loadingTask.promise> | null = null;

  try {
    pdfDoc = await loadingTask.promise;
    const totalPdfPages = pdfDoc.numPages;

    if (totalPdfPages <= 0) {
      return {
        status: 'error',
        pageCount: 0,
        extractedPageCount: 0,
        totalChars: 0,
        truncated: false,
        pages: [],
        errorCode: 'NO_PAGES',
        note: 'This PDF contains zero pages.',
      };
    }

    const pagesToProcess = Math.min(totalPdfPages, MAX_PDF_PAGES);
    let hitPageLimit = totalPdfPages > MAX_PDF_PAGES;
    let hitCharLimit = false;
    let totalChars = 0;
    const pages: DocumentPageText[] = [];

    for (let pageNumber = 1; pageNumber <= pagesToProcess; pageNumber++) {
      options?.onProgress?.({
        currentPage: pageNumber,
        totalPages: pagesToProcess,
      });

      const page = await pdfDoc.getPage(pageNumber);
      try {
        const textContent = await page.getTextContent();
        let pageText = normalizePageText(textContent.items as unknown[]);

        const remainingBudget = MAX_EXTRACTED_CHARS - totalChars;
        if (remainingBudget <= 0) {
          hitCharLimit = true;
          break;
        }

        if (pageText.length > remainingBudget) {
          pageText = pageText.slice(0, remainingBudget).trimEnd();
          hitCharLimit = true;
        }

        totalChars += pageText.length;
        pages.push({
          pageNumber,
          text: pageText,
          charCount: pageText.length,
        });

        if (hitCharLimit) {
          break;
        }
      } finally {
        page.cleanup();
      }

      if (pageNumber % 2 === 0) {
        await yieldToMainThread();
      }
    }

    if (totalChars === 0) {
      return {
        status: 'scanned_or_empty',
        pageCount: totalPdfPages,
        extractedPageCount: pages.length,
        totalChars: 0,
        truncated: false,
        pages,
        note: 'Scanned PDF / No selectable text detected. Paid OCR is not enabled; paste key excerpts as a private Study Locker note instead.',
      };
    }

    const truncated = hitPageLimit || hitCharLimit;
    const notes: string[] = [];
    if (hitPageLimit) {
      notes.push(`indexed first ${MAX_PDF_PAGES} of ${totalPdfPages} pages`);
    }
    if (hitCharLimit) {
      notes.push(`text capped at ${MAX_EXTRACTED_CHARS.toLocaleString()} chars`);
    }

    return {
      status: 'ready',
      pageCount: totalPdfPages,
      extractedPageCount: pages.length,
      totalChars,
      truncated,
      pages,
      note: truncated
        ? `Indexed locally (${notes.join('; ')}).`
        : `Indexed locally · ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}.`,
    };
  } catch (err) {
    const classified = classifyPdfError(err);
    return {
      status: 'error',
      pageCount: 0,
      extractedPageCount: 0,
      totalChars: 0,
      truncated: false,
      pages: [],
      errorCode: classified.errorCode,
      note: classified.note,
    };
  } finally {
    try {
      await pdfDoc?.cleanup();
    } catch {
      // Ignore cleanup errors
    }
    try {
      await loadingTask.destroy();
    } catch {
      // Ignore loading task destroy errors
    }
    try {
      worker.destroy();
    } catch {
      // Ignore worker destroy errors
    }
  }
}
