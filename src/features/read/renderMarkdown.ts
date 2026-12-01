import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { taskChange } from './taskLines';

/** Minimal hast shapes for the tree walk below (avoids depending on @types/hast directly). */
type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
  /** Where the node came from in the Markdown (kept through sanitizing). */
  position?: { start: { line: number } };
};

const ALERTS: Record<string, string> = {
  NOTE: 'Note',
  TIP: 'Tip',
  IMPORTANT: 'Important',
  WARNING: 'Warning',
  CAUTION: 'Caution',
};

/**
 * GitHub alerts: a quote starting with "[!NOTE]" (TIP, IMPORTANT, WARNING, CAUTION) becomes a
 * callout with a title. Returns false for an ordinary quote.
 */
function toCallout(quote: HastNode): boolean {
  const paragraph = quote.children?.find((child) => child.type === 'element');
  const first = paragraph?.tagName === 'p' ? paragraph.children?.[0] : undefined;
  const marker =
    first?.type === 'text' ? /^\[!(\w+)\][ \t]*(?:\n|$)/.exec(first.value ?? '') : null;
  const kind = marker?.[1]?.toUpperCase();
  if (!paragraph || !first || !marker || !kind || !ALERTS[kind]) return false;
  first.value = first.value!.slice(marker[0].length);
  if (!first.value && paragraph.children!.length === 1) {
    quote.children = quote.children!.filter((child) => child !== paragraph);
  } else if (!first.value) {
    paragraph.children!.shift();
  }
  quote.tagName = 'div';
  quote.properties = { className: ['callout', `callout--${kind.toLowerCase()}`] };
  quote.children!.unshift({
    type: 'element',
    tagName: 'p',
    properties: { className: ['callout__title'] },
    children: [{ type: 'text', value: ALERTS[kind] }],
  });
  return true;
}

/** Text of a node, leaving out nested lists (a task's own words, not its sub-tasks). */
function ownText(node: HastNode): string {
  if (node.type === 'text') return node.value ?? '';
  if (node.tagName === 'ul' || node.tagName === 'ol') return '';
  return (node.children ?? []).map(ownText).join('');
}

/**
 * A task item's checkbox becomes clickable: enabled, named by the task's text, and tagged with the
 * source line (`data-line`) so a click can tick that line in the Markdown. In a loose list the box
 * sits inside the item's first paragraph. Only when that line holds the "[ ]" a click can change
 * (`taskChange`); odd forms such as "- - [ ] x" or a task in a footnote stay read-only.
 */
function enableTask(item: HastNode, source: string) {
  const line = item.position?.start.line;
  const first = item.children?.find((child) => child.type === 'element');
  const holder = first?.tagName === 'p' ? first : item;
  const box = holder.children?.find(
    (child) => child.tagName === 'input' && child.properties?.type === 'checkbox',
  );
  if (!box || !line || !taskChange(source, line, true)) return;
  const props = (box.properties ??= {});
  delete props.disabled;
  props.dataLine = line;
  // The words beside the box: the item's own text, or its first paragraph in a loose list.
  props.ariaLabel = ownText(holder).replace(/\s+/g, ' ').trim() || 'Task';
}

const REMOTE = /^(https?:)?\/\//i;

/** In place of a remote image that is not loaded: its alt text, so the reader knows what is there. */
function blockedImage(img: HastNode): HastNode {
  const alt = typeof img.properties?.alt === 'string' ? img.properties.alt.trim() : '';
  return {
    type: 'element',
    tagName: 'span',
    properties: { className: ['remote-image'] },
    children: [{ type: 'text', value: alt ? `Image: ${alt}` : 'Image' }],
  };
}

type PolishOptions = {
  /**
   * Shared notes: images from other sites are not loaded until the reader asks, so opening a link
   * does not tell the sender's chosen servers who opened it and when.
   */
  blockRemoteImages?: boolean;
};

/**
 * Runs after sanitizing, so it only adds safe attributes:
 * external links open in a new tab, images load lazily without a referrer,
 * tables get a scroll wrapper for narrow screens, GitHub alerts become callouts, and task
 * checkboxes become clickable.
 */
function rehypeReadPolish({ blockRemoteImages = false }: PolishOptions = {}) {
  return (tree: HastNode, file: { value: unknown }) => {
    const source = String(file.value);
    const walk = (node: HastNode) => {
      const children = node.children;
      if (!children) return;
      children.forEach((child, index) => {
        if (child.type !== 'element') return;
        const props = (child.properties ??= {});
        if (
          child.tagName === 'a' &&
          typeof props.href === 'string' &&
          /^https?:/i.test(props.href)
        ) {
          props.target = '_blank';
          props.rel = ['noopener', 'noreferrer'];
        }
        if (child.tagName === 'img') {
          if (blockRemoteImages && typeof props.src === 'string' && REMOTE.test(props.src)) {
            children[index] = blockedImage(child);
            return;
          }
          props.loading = 'lazy';
          props.referrerPolicy = 'no-referrer';
        }
        if (child.tagName === 'blockquote') toCallout(child);
        if (child.tagName === 'li') enableTask(child, source);
        if (child.tagName === 'table') {
          children[index] = {
            type: 'element',
            tagName: 'div',
            properties: { className: ['table-wrap'] },
            children: [child],
          };
        }
        walk(child);
      });
    };
    walk(tree);
  };
}

// Raw HTML in Markdown is dropped (remark-rehype default); GitHub-style sanitizing covers the rest.
// remark-rehype already prefixes the only ids it creates (footnotes) with "user-content-", so the
// sanitizer must not prefix again or footnote links break. Revisit if raw HTML is ever allowed.
const schema = { ...defaultSchema, clobberPrefix: '' };

function makeProcessor(options: PolishOptions) {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSanitize, schema)
    .use(rehypeReadPolish, options)
    .use(rehypeStringify);
}

const processor = makeProcessor({});
const blockingProcessor = makeProcessor({ blockRemoteImages: true });

/** Markdown → sanitized HTML string, safe for innerHTML. */
export function renderMarkdown(markdown: string, options: PolishOptions = {}): string {
  const chosen = options.blockRemoteImages ? blockingProcessor : processor;
  return String(chosen.processSync(markdown));
}
