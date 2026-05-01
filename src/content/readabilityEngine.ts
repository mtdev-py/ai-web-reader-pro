/* ============================================================
 * Readability Engine — Post-extraction content cleaning and normalization
 * ============================================================ */

/** Remove excessive whitespace and normalize line breaks */
function normalizeWhitespace(text: string): string {
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Remove inline URLs that add noise without useful text */
function removeInlineUrls(text: string): string {
  return text.replace(
    /https?:\/\/[^\s)>\]]+/g,
    (match) => {
      /* Keep URLs in code blocks */
      const idx = text.indexOf(match);
      const before = text.substring(Math.max(0, idx - 10), idx);
      if (before.includes('```') || before.includes('`')) return match;
      return '';
    }
  ).replace(/\(\s*\)/g, '').trim();
}

/** Remove duplicate lines and near-duplicate content */
function removeDuplicates(text: string): string {
  const lines = text.split('\n');
  const seen = new Set<string>();
  const result: string[] = [];

  for (const line of lines) {
    const normalized = line.trim().toLowerCase().replace(/\s+/g, ' ');

    /* Allow empty lines for paragraph spacing */
    if (normalized === '') {
      if (result.length > 0 && result[result.length - 1] !== '') {
        result.push('');
      }
      continue;
    }

    /* Skip short duplicate fragments */
    if (normalized.length > 20 && seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    result.push(line);
  }

  return result.join('\n');
}

/** Remove common boilerplate phrases */
function removeBoilerplate(text: string): string {
  const boilerplatePatterns = [
    /^(copyright|©|all rights reserved).*/gim,
    /^(share this|share on|follow us).*/gim,
    /^(subscribe|sign up|newsletter).*/gim,
    /^(cookie|privacy|terms of).*/gim,
    /^(advertisement|sponsored|promoted).*/gim,
    /^(loading|please wait|page \d+).*/gim,
    /^(read more|continue reading|see also).*/gim,
    /^(previous|next|back to top).*/gim,
    /^(table of contents)$/gim,
  ];

  let cleaned = text;
  for (const pattern of boilerplatePatterns) {
    cleaned = cleaned.replace(pattern, '');
  }

  return cleaned;
}

/** Clean and normalize extracted content */
export function cleanContent(raw: string): string {
  let content = raw;

  content = removeBoilerplate(content);
  content = removeInlineUrls(content);
  content = removeDuplicates(content);
  content = normalizeWhitespace(content);

  return content;
}

/** Compute a text quality score (0-100) to determine if extraction was successful */
export function computeQualityScore(content: string): number {
  if (!content || content.trim().length === 0) return 0;

  let score = 0;
  const words = content.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  /* Minimum viable content */
  if (wordCount < 10) return 5;
  if (wordCount < 50) return 15;

  /* Word count bonus (up to 30 points) */
  score += Math.min(wordCount / 50, 30);

  /* Sentence structure (presence of periods) */
  const sentences = content.split(/[.!?]+/).filter((s) => s.trim().length > 10);
  score += Math.min(sentences.length * 2, 20);

  /* Heading structure */
  const headings = (content.match(/^#{1,6}\s/gm) ?? []).length;
  score += Math.min(headings * 5, 15);

  /* Paragraph breaks indicate well-structured content */
  const paragraphs = content.split(/\n\n+/).filter((p) => p.trim().length > 20);
  score += Math.min(paragraphs.length * 3, 15);

  /* Average word length (too short = noise, too long = code/urls) */
  const avgWordLength = words.reduce((sum, w) => sum + w.length, 0) / wordCount;
  if (avgWordLength >= 3 && avgWordLength <= 10) score += 10;

  /* Lists add structure */
  const listItems = (content.match(/^[•\-\*]\s/gm) ?? []).length;
  score += Math.min(listItems * 2, 10);

  return Math.min(Math.round(score), 100);
}

/** Split long content into processable chunks for AI services */
export function splitIntoChunks(content: string, maxChunkSize: number = 15000): string[] {
  if (content.length <= maxChunkSize) return [content];

  const chunks: string[] = [];
  const paragraphs = content.split('\n\n');
  let current = '';

  for (const para of paragraphs) {
    if ((current + '\n\n' + para).length > maxChunkSize && current.length > 0) {
      chunks.push(current.trim());
      current = para;
    } else {
      current = current ? current + '\n\n' + para : para;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}
