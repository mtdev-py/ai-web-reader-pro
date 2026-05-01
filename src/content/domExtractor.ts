/* ============================================================
 * DOM Extractor — Intelligent content extraction from web pages
 *
 * Hybrid algorithm combining:
 * 1. Semantic tag analysis
 * 2. Text density scoring
 * 3. Link density penalization
 * 4. CSS class/id heuristics
 * 5. DOM depth analysis
 * ============================================================ */

/** CSS classes and IDs commonly associated with non-content elements */
const NOISE_PATTERNS = [
  'footer', 'header', 'nav', 'sidebar', 'menu', 'ads', 'ad-', 'advert',
  'banner', 'popup', 'modal', 'overlay', 'cookie', 'consent', 'social',
  'share', 'sharing', 'comment', 'comments', 'disqus', 'related',
  'recommend', 'widget', 'newsletter', 'subscribe', 'signup', 'sign-up',
  'breadcrumb', 'pagination', 'pager', 'toolbar', 'toolbox',
  'sponsored', 'promo', 'promotion', 'cta', 'callout',
  'masthead', 'topbar', 'bottombar', 'flyout', 'drawer',
  'search-form', 'login', 'auth', 'account', 'cart',
  'skip-link', 'screen-reader', 'sr-only', 'visually-hidden',
];

/** Tags to completely remove from consideration */
const REMOVE_TAGS = new Set([
  'script', 'style', 'noscript', 'iframe', 'object', 'embed',
  'svg', 'canvas', 'video', 'audio', 'map', 'form', 'input',
  'textarea', 'select', 'button', 'label', 'fieldset', 'legend',
  'dialog', 'template', 'slot',
]);

/** Tags that define structural noise */
const NOISE_TAGS = new Set([
  'nav', 'footer', 'header', 'aside', 'menu', 'menuitem',
]);

/** Tags that typically contain main content */
const CONTENT_TAGS = new Set([
  'article', 'main', 'section',
]);

/** Tags for preserved inline/block content */
const PRIORITY_TAGS = new Set([
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
  'blockquote', 'pre', 'code', 'figure', 'figcaption', 'dl', 'dt', 'dd',
]);

interface ScoredNode {
  element: Element;
  score: number;
  textLength: number;
  linkDensity: number;
  depth: number;
}

/** Check if element's class or id matches noise patterns */
function isNoiseByClassId(element: Element): boolean {
  const className = (element.className ?? '').toString().toLowerCase();
  const id = (element.id ?? '').toLowerCase();
  const role = (element.getAttribute('role') ?? '').toLowerCase();
  const combined = `${className} ${id} ${role}`;

  return NOISE_PATTERNS.some((pattern) => combined.includes(pattern));
}

/** Check if element is hidden via inline style */
function isHiddenElement(element: Element): boolean {
  const style = (element as HTMLElement).style;
  if (!style) return false;
  return (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    style.opacity === '0'
  );
}

/** Calculate the ratio of link text to total text within an element */
function computeLinkDensity(element: Element): number {
  const textLength = (element.textContent ?? '').length;
  if (textLength === 0) return 1;

  let linkTextLength = 0;
  const links = element.querySelectorAll('a');
  links.forEach((link) => {
    linkTextLength += (link.textContent ?? '').length;
  });

  return linkTextLength / textLength;
}

/** Calculate text density (text chars vs total HTML chars) */
function computeTextDensity(element: Element): number {
  const text = (element.textContent ?? '').trim().length;
  const html = element.innerHTML?.length ?? 0;
  if (html === 0) return 0;
  return text / html;
}

/** Get DOM depth of an element */
function getDepth(element: Element): number {
  let depth = 0;
  let current: Element | null = element;
  while (current?.parentElement) {
    depth++;
    current = current.parentElement;
  }
  return depth;
}

/** Score a candidate content block */
function scoreElement(element: Element): ScoredNode {
  const tag = element.tagName.toLowerCase();
  const textContent = (element.textContent ?? '').trim();
  const textLength = textContent.length;
  const linkDensity = computeLinkDensity(element);
  const textDensity = computeTextDensity(element);
  const depth = getDepth(element);

  let score = 0;

  /* Base score from text length */
  score += Math.min(textLength / 100, 30);

  /* Bonus for content-bearing tags */
  if (CONTENT_TAGS.has(tag)) score += 25;
  if (tag === 'article') score += 15;
  if (tag === 'main') score += 20;

  /* Bonus for good text density (lots of text relative to HTML) */
  score += textDensity * 15;

  /* Penalize high link density (navigation-heavy blocks) */
  if (linkDensity > 0.4) score -= 30;
  if (linkDensity > 0.6) score -= 40;

  /* Penalize noise patterns */
  if (isNoiseByClassId(element)) score -= 50;
  if (NOISE_TAGS.has(tag)) score -= 40;

  /* Penalize very short blocks (likely UI elements) */
  if (textLength < 50) score -= 10;

  /* Bonus for paragraphs within the element */
  const paragraphs = element.querySelectorAll('p');
  score += Math.min(paragraphs.length * 3, 20);

  /* Bonus for headings within the element */
  const headings = element.querySelectorAll('h1, h2, h3, h4, h5, h6');
  score += Math.min(headings.length * 5, 15);

  /* Moderate depth is good (not too shallow like body, not too deep like nested widgets) */
  if (depth >= 2 && depth <= 8) score += 5;
  if (depth > 12) score -= 10;

  return { element, score, textLength, linkDensity, depth };
}

/** Find the best content container in the document */
function findBestContentNode(doc: Document): Element | null {
  /* Try explicit content selectors first */
  const explicitSelectors = [
    'article[role="main"]',
    'main article',
    '[role="main"]',
    'main',
    'article',
    '.post-content',
    '.article-content',
    '.entry-content',
    '.content-body',
    '#content',
    '.content',
  ];

  for (const selector of explicitSelectors) {
    const el = doc.querySelector(selector);
    if (el && (el.textContent ?? '').trim().length > 200) {
      return el;
    }
  }

  /* Fallback: score all block-level candidates */
  const candidates = doc.querySelectorAll(
    'div, section, article, main, td, [role="main"], [role="article"]'
  );

  const scored: ScoredNode[] = [];

  candidates.forEach((el) => {
    if (REMOVE_TAGS.has(el.tagName.toLowerCase())) return;
    if (isHiddenElement(el)) return;

    const node = scoreElement(el);
    if (node.textLength > 100 && node.score > 0) {
      scored.push(node);
    }
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.length > 0 ? scored[0].element : doc.body;
}

/** Extract clean text from a content element */
function extractText(element: Element): string {
  const clone = element.cloneNode(true) as Element;

  /* Remove noise elements from the clone */
  const toRemove: Element[] = [];

  clone.querySelectorAll('*').forEach((child) => {
    const tag = child.tagName.toLowerCase();
    if (REMOVE_TAGS.has(tag) || NOISE_TAGS.has(tag)) {
      toRemove.push(child);
      return;
    }
    if (isNoiseByClassId(child)) {
      toRemove.push(child);
      return;
    }
    if (isHiddenElement(child)) {
      toRemove.push(child);
    }
  });

  toRemove.forEach((el) => el.remove());

  /* Build structured text output */
  const lines: string[] = [];
  const processedTexts = new Set<string>();

  function walk(node: Node, depth: number): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').trim();
      if (text.length > 0 && !processedTexts.has(text)) {
        processedTexts.add(text);
        lines.push(text);
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    /* Add structural markers for headings */
    if (/^h[1-6]$/.test(tag)) {
      const headingText = (el.textContent ?? '').trim();
      if (headingText && !processedTexts.has(headingText)) {
        processedTexts.add(headingText);
        const level = parseInt(tag.charAt(1));
        lines.push(`${'#'.repeat(level)} ${headingText}`);
      }
      return;
    }

    /* Preserve list items */
    if (tag === 'li') {
      const itemText = (el.textContent ?? '').trim();
      if (itemText && !processedTexts.has(itemText)) {
        processedTexts.add(itemText);
        lines.push(`• ${itemText}`);
      }
      return;
    }

    /* Preserve code blocks */
    if (tag === 'pre' || tag === 'code') {
      const codeText = (el.textContent ?? '').trim();
      if (codeText) {
        lines.push(`\`\`\`\n${codeText}\n\`\`\``);
      }
      return;
    }

    /* Preserve blockquotes */
    if (tag === 'blockquote') {
      const quoteText = (el.textContent ?? '').trim();
      if (quoteText && !processedTexts.has(quoteText)) {
        processedTexts.add(quoteText);
        lines.push(`> ${quoteText}`);
      }
      return;
    }

    /* Preserve table rows */
    if (tag === 'tr') {
      const cells = Array.from(el.querySelectorAll('td, th'));
      const rowText = cells.map((c) => (c.textContent ?? '').trim()).join(' | ');
      if (rowText.trim() && !processedTexts.has(rowText)) {
        processedTexts.add(rowText);
        lines.push(rowText);
      }
      return;
    }

    /* Recurse into children */
    for (const child of Array.from(node.childNodes)) {
      walk(child, depth + 1);
    }
  }

  walk(clone, 0);

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Extract headings from content */
function extractHeadings(element: Element): string[] {
  const headings: string[] = [];
  element.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((h) => {
    const text = (h.textContent ?? '').trim();
    if (text && !headings.includes(text)) {
      headings.push(text);
    }
  });
  return headings;
}

/** Detect the language of content using meta tags or html lang */
function detectLanguage(doc: Document): string {
  const htmlLang = doc.documentElement.getAttribute('lang');
  if (htmlLang) return htmlLang.substring(0, 2).toLowerCase();

  const metaLang = doc.querySelector('meta[http-equiv="content-language"]');
  if (metaLang) return (metaLang.getAttribute('content') ?? 'en').substring(0, 2).toLowerCase();

  return 'en';
}

/** Calculate estimated reading time in minutes */
function calculateReadingTime(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 230));
}

/** Main extraction function — entry point for content script */
export function extractPageContent(): {
  title: string;
  url: string;
  content: string;
  headings: string[];
  metadata: {
    wordCount: number;
    readingTime: number;
    language: string;
  };
} {
  const doc = document;
  const title = doc.title || doc.querySelector('h1')?.textContent?.trim() || 'Untitled Page';
  const url = window.location.href;

  const contentNode = findBestContentNode(doc);

  if (!contentNode) {
    return {
      title,
      url,
      content: '',
      headings: [],
      metadata: { wordCount: 0, readingTime: 0, language: detectLanguage(doc) },
    };
  }

  const content = extractText(contentNode);
  const headings = extractHeadings(contentNode);
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const readingTime = calculateReadingTime(wordCount);
  const language = detectLanguage(doc);

  return {
    title,
    url,
    content,
    headings,
    metadata: { wordCount, readingTime, language },
  };
}
