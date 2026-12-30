export type NoteBlockType = "title" | "heading" | "paragraph" | "bullet" | "numbered" | "checklist" | "quote";

export interface NoteBlock {
  type: NoteBlockType;
  text: string;
  checked?: boolean;
}

export const NOTE_BLOCK_TYPES: NoteBlockType[] = [
  "title",
  "heading",
  "paragraph",
  "bullet",
  "numbered",
  "checklist",
  "quote",
];

export function isListBlock(type: NoteBlockType): boolean {
  return type === "bullet" || type === "numbered" || type === "checklist";
}

const CHECKLIST_RE = /^[-*]\s+\[([ xX])\]\s?(.*)$/;
const BULLET_RE = /^[-*]\s+(.*)$/;
const NUMBERED_RE = /^\d+[.)]\s+(.*)$/;
const QUOTE_RE = /^>\s?(.*)$/;
const TITLE_RE = /^#\s+(.*)$/;
const HEADING_RE = /^##\s+(.*)$/;

function markerBlock(line: string): NoteBlock | null {
  const trimmed = line.trimStart();
  let match = CHECKLIST_RE.exec(trimmed);
  if (match) return { type: "checklist", text: match[2] ?? "", checked: match[1]?.toLowerCase() === "x" };
  match = TITLE_RE.exec(trimmed);
  if (match) return { type: "title", text: match[1] ?? "" };
  match = HEADING_RE.exec(trimmed);
  if (match) return { type: "heading", text: match[1] ?? "" };
  match = QUOTE_RE.exec(trimmed);
  if (match) return { type: "quote", text: match[1] ?? "" };
  match = NUMBERED_RE.exec(trimmed);
  if (match) return { type: "numbered", text: match[1] ?? "" };
  match = BULLET_RE.exec(trimmed);
  if (match) return { type: "bullet", text: match[1] ?? "" };
  return null;
}

/**
 * Parses stored notes into editor/viewer blocks.
 * Supports a small markdown subset (title, heading, lists, checklist, quote) and treats
 * legacy plain-text notes as paragraphs, preserving their line breaks.
 */
export function parseNotes(notes: string): NoteBlock[] {
  const normalized = notes.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) return [];

  const blocks: NoteBlock[] = [];
  let paragraph: string[] = [];

  function flushParagraph() {
    if (paragraph.length === 0) return;
    const text = paragraph.join("\n").replace(/\s+$/, "");
    if (text.trim()) blocks.push({ type: "paragraph", text });
    paragraph = [];
  }

  for (const line of normalized.split("\n")) {
    if (!line.trim()) {
      flushParagraph();
      continue;
    }
    const marker = markerBlock(line);
    if (marker) {
      flushParagraph();
      blocks.push(marker);
      continue;
    }
    paragraph.push(line);
  }
  flushParagraph();
  return blocks;
}

function blockPrefix(block: NoteBlock): string {
  switch (block.type) {
    case "title":
      return "# ";
    case "heading":
      return "## ";
    case "bullet":
      return "- ";
    case "numbered":
      return "1. ";
    case "checklist":
      return block.checked ? "- [x] " : "- [ ] ";
    case "quote":
      return "> ";
    default:
      return "";
  }
}

/** Serializes blocks back into the stored markdown-style notes string. */
export function serializeNotes(blocks: NoteBlock[]): string {
  const cleaned = blocks
    .map((block) => ({ ...block, text: block.text.replace(/\s+$/, "") }))
    .filter((block) => block.text.trim().length > 0);
  if (cleaned.length === 0) return "";

  let output = "";
  cleaned.forEach((block, index) => {
    if (index > 0) {
      const previous = cleaned[index - 1]!;
      const compact = isListBlock(previous.type) && isListBlock(block.type);
      output += compact ? "\n" : "\n\n";
    }
    output += blockPrefix(block) + block.text;
  });
  return output.trim();
}

/** Toggles the checkbox on the nth checklist block, leaving all other blocks untouched. */
export function toggleNoteChecklist(notes: string, checklistIndex: number): string {
  let seen = 0;
  const blocks = parseNotes(notes).map((block) => {
    if (block.type !== "checklist") return block;
    const current = seen;
    seen += 1;
    return current === checklistIndex ? { ...block, checked: !block.checked } : block;
  });
  return serializeNotes(blocks);
}
