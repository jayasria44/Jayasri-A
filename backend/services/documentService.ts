import path from 'node:path';
import mammoth from 'mammoth';
import type { DocumentChunk } from './aiService.ts';

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface ExtractedDocumentData {
  filename: string;
  fileType: 'pdf' | 'docx' | 'txt';
  pageCount: number;
  extractedText: string;
  pages: ExtractedPage[];
  chunks: DocumentChunk[];
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'document.txt');
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  return cleaned || 'uploaded_document.txt';
}

export function validateFileType(filename: string, mimetype: string): 'pdf' | 'docx' | 'txt' {
  const ext = path.extname(filename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error('Unsupported file format. Please upload a PDF, DOCX, or TXT file.');
  }
  if (ext === '.pdf') {
    if (mimetype && !mimetype.includes('pdf') && mimetype !== 'application/octet-stream') {
      throw new Error('Invalid MIME type for PDF file.');
    }
    return 'pdf';
  }
  if (ext === '.docx') {
    if (
      mimetype &&
      !mimetype.includes('wordprocessingml') &&
      !mimetype.includes('msword') &&
      mimetype !== 'application/octet-stream' &&
      !mimetype.includes('zip')
    ) {
      throw new Error('Invalid MIME type for DOCX file.');
    }
    return 'docx';
  }
  if (mimetype && !mimetype.startsWith('text/') && mimetype !== 'application/octet-stream') {
    throw new Error('Invalid MIME type for TXT file.');
  }
  return 'txt';
}

async function extractPdfPages(buffer: Buffer): Promise<ExtractedPage[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const uint8 = new Uint8Array(buffer);
  const loadingTask = pdfjs.getDocument({
    data: uint8,
    useSystemFonts: true,
  });
  const pdfDoc = await loadingTask.promise;
  const pages: ExtractedPage[] = [];

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();
    pages.push({
      pageNumber: i,
      text: pageText || '[No extractable text found on this page]',
    });
  }

  return pages.length > 0 ? pages : [{ pageNumber: 1, text: '[Empty PDF document]' }];
}

function segmentTextIntoPages(text: string, charsPerPage = 2400): ExtractedPage[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [{ pageNumber: 1, text: '' }];
  }
  const paragraphs = normalized.split(/\n{2,}/);
  const pages: ExtractedPage[] = [];
  let current = '';
  let pageNum = 1;

  for (const para of paragraphs) {
    if (current.length + para.length + 2 > charsPerPage && current.trim().length > 0) {
      pages.push({ pageNumber: pageNum++, text: current.trim() });
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current.trim().length > 0) {
    pages.push({ pageNumber: pageNum, text: current.trim() });
  }
  return pages.length > 0 ? pages : [{ pageNumber: 1, text: normalized }];
}

export function buildDocumentChunks(pages: ExtractedPage[], chunkSize = 1100, overlap = 180): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let idx = 1;

  for (const page of pages) {
    const text = page.text.trim();
    if (!text) continue;
    if (text.length <= chunkSize) {
      chunks.push({
        chunkId: `C${idx++}`,
        pageNumber: page.pageNumber,
        text,
      });
      continue;
    }
    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + chunkSize, text.length);
      chunks.push({
        chunkId: `C${idx++}`,
        pageNumber: page.pageNumber,
        text: text.slice(start, end),
      });
      if (end >= text.length) break;
      start = Math.max(0, end - overlap);
    }
  }
  return chunks;
}

export function retrieveRelevantChunks(
  chunks: DocumentChunk[],
  question: string,
  topK = 5
): DocumentChunk[] {
  if (chunks.length <= topK) return chunks;

  const stopWords = new Set([
    'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'how',
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'does',
    'about', 'mean', 'explain', 'please', 'could', 'would', 'should', 'my',
    'your', 'into', 'under', 'are', 'was', 'were', 'can', 'will',
  ]);

  const queryTokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  // Detect explicit clause or page numbers in the question (e.g. "clause 5", "page 3")
  const numberMatches = question.match(/\b\d+\b/g) ?? [];

  const scored = chunks.map((chunk, index) => {
    const lower = chunk.text.toLowerCase();
    let score = 0;

    for (const token of queryTokens) {
      const occurrences = lower.split(token).length - 1;
      if (occurrences > 0) {
        score += 2 + Math.min(occurrences, 4);
      }
    }

    for (const num of numberMatches) {
      if (
        lower.includes(`clause ${num}`) ||
        lower.includes(`section ${num}`) ||
        lower.includes(`article ${num}`) ||
        lower.includes(`${num}.`) ||
        chunk.pageNumber === Number(num)
      ) {
        score += 6;
      }
    }

    // Small prior for earlier chunks (title/parties/definitions)
    if (index === 0) score += 0.5;

    return { chunk, score, index };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  const selected = scored.slice(0, topK).map((s) => s.chunk);
  // Sort back in natural reading order
  return selected.sort((a, b) => a.pageNumber - b.pageNumber);
}

export async function extractDocumentContent(
  buffer: Buffer,
  originalName: string,
  mimetype: string
): Promise<ExtractedDocumentData> {
  const filename = sanitizeFilename(originalName);
  const fileType = validateFileType(filename, mimetype);

  let pages: ExtractedPage[] = [];

  if (fileType === 'pdf') {
    pages = await extractPdfPages(buffer);
  } else if (fileType === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    pages = segmentTextIntoPages(result.value || '');
  } else {
    const raw = buffer.toString('utf8');
    pages = segmentTextIntoPages(raw);
  }

  const extractedText = pages
    .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
    .join('\n\n');

  if (!extractedText.replace(/\[Page \d+\]/g, '').trim()) {
    throw new Error('No readable text could be extracted from this file. Please ensure the document is not scanned image-only or empty.');
  }

  const chunks = buildDocumentChunks(pages);

  return {
    filename,
    fileType,
    pageCount: pages.length,
    extractedText,
    pages,
    chunks,
  };
}
