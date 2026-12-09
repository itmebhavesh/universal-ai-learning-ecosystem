export function formatCitationLabel(excerpt) {
  if (excerpt.sourceKind === 'pdf' && typeof excerpt.pageNumber === 'number') {
    return `[${excerpt.fileName}, p. ${excerpt.pageNumber}]`;
  }
  return `[${excerpt.fileName}]`;
}

function makeSnippet(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= 220) return clean;
  return `${clean.slice(0, 217).trimEnd()}...`;
}

function toGroundedCitation(excerpt) {
  return {
    resourceId: excerpt.resourceId || '',
    fileName: excerpt.fileName,
    sourceKind: excerpt.sourceKind,
    ...(excerpt.sourceKind === 'pdf' && typeof excerpt.pageNumber === 'number'
      ? { pageNumber: excerpt.pageNumber }
      : {}),
    citationLabel: formatCitationLabel(excerpt),
    snippet: makeSnippet(excerpt.text),
  };
}

const UNSUPPORTED_ANSWER_PHRASES = [
  'does not contain',
  'do not contain',
  'not mentioned in the',
  'not found in the',
  'not covered in the',
  'no supporting passage',
  'provided excerpts do not',
  'selected material does not',
  'उपलब्ध अंशों में नहीं',
  'દસ્તાવેજમાં આ માહિતી નથી',
];

/**
 * Selects only the excerpts actually cited by the reply so uncited documents
 * are never falsely shown as supporting sources.
 */
export function selectCitedSources(replyText, documentExcerpts = []) {
  if (!Array.isArray(documentExcerpts) || documentExcerpts.length === 0) {
    return [];
  }

  const lowerReply = String(replyText || '').toLowerCase();

  // 1. Prefer explicit bracket citations [filename, p. N] or [filename]
  const exactBracketMatches = documentExcerpts.filter((excerpt) =>
    lowerReply.includes(formatCitationLabel(excerpt).toLowerCase())
  );

  if (exactBracketMatches.length > 0) {
    return deduplicateCitations(exactBracketMatches);
  }

  // 2. If the answer explicitly states the documents do not cover the topic, return no citations
  if (UNSUPPORTED_ANSWER_PHRASES.some((phrase) => lowerReply.includes(phrase))) {
    return [];
  }

  // 3. Fallback: match filename (+ page number mention for PDFs) if reply skipped brackets
  const looseMatches = documentExcerpts.filter((excerpt) => {
    const fileLower = excerpt.fileName.toLowerCase();
    if (!lowerReply.includes(fileLower)) return false;
    if (excerpt.sourceKind === 'pdf' && typeof excerpt.pageNumber === 'number') {
      const p = excerpt.pageNumber;
      return (
        lowerReply.includes(`p. ${p}`) ||
        lowerReply.includes(`page ${p}`) ||
        lowerReply.includes(`p.${p}`)
      );
    }
    return true;
  });

  if (looseMatches.length > 0) {
    return deduplicateCitations(looseMatches);
  }

  return [];
}

function deduplicateCitations(excerpts) {
  const seen = new Set();
  const citations = [];
  for (const ex of excerpts) {
    const key = formatCitationLabel(ex);
    if (seen.has(key)) continue;
    seen.add(key);
    citations.push(toGroundedCitation(ex));
  }
  return citations;
}
