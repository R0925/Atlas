"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Heading1, Heading2, List, ListOrdered, ListTodo, Pilcrow, Plus, Quote, Trash2 } from "lucide-react";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { isListBlock, parseNotes, serializeNotes, type NoteBlock, type NoteBlockType } from "@/lib/notes";

interface EditableBlock extends NoteBlock {
  id: string;
}

let blockSequence = 0;
function nextBlockId(): string {
  blockSequence += 1;
  return `note-block-${blockSequence}`;
}

function makeBlock(type: NoteBlockType, text = "", checked = false): EditableBlock {
  return { id: nextBlockId(), type, text, checked: type === "checklist" ? checked : undefined };
}

function listNumbers(blocks: EditableBlock[]): number[] {
  let current = 0;
  return blocks.map((block) => {
    if (block.type !== "numbered") {
      current = 0;
      return 0;
    }
    current += 1;
    return current;
  });
}

const TOOLBAR_TYPES: NoteBlockType[] = ["title", "heading", "paragraph", "bullet", "numbered", "checklist", "quote"];

const TOOLBAR_ICONS: Record<NoteBlockType, typeof Heading1> = {
  title: Heading1,
  heading: Heading2,
  paragraph: Pilcrow,
  bullet: List,
  numbered: ListOrdered,
  checklist: ListTodo,
  quote: Quote,
};

const TYPE_LABEL_KEYS: Record<NoteBlockType, "notes.title" | "notes.heading" | "notes.paragraph" | "notes.bullet" | "notes.numbered" | "notes.checklist" | "notes.quote"> = {
  title: "notes.title",
  heading: "notes.heading",
  paragraph: "notes.paragraph",
  bullet: "notes.bullet",
  numbered: "notes.numbered",
  checklist: "notes.checklist",
  quote: "notes.quote",
};

const PLACEHOLDER_KEYS: Record<
  NoteBlockType,
  | "notes.placeholder.title"
  | "notes.placeholder.heading"
  | "notes.placeholder.paragraph"
  | "notes.placeholder.bullet"
  | "notes.placeholder.numbered"
  | "notes.placeholder.checklist"
  | "notes.placeholder.quote"
> = {
  title: "notes.placeholder.title",
  heading: "notes.placeholder.heading",
  paragraph: "notes.placeholder.paragraph",
  bullet: "notes.placeholder.bullet",
  numbered: "notes.placeholder.numbered",
  checklist: "notes.placeholder.checklist",
  quote: "notes.placeholder.quote",
};

const TEXT_CLASSES: Record<NoteBlockType, string> = {
  title: "font-display text-[21px] font-semibold leading-snug tracking-[-0.015em] text-ink",
  heading: "text-[14.5px] font-extrabold leading-snug text-ink",
  paragraph: "text-[13.5px] font-medium leading-[1.75] text-ink/90",
  bullet: "text-[13.5px] font-medium leading-[1.7] text-ink/90",
  numbered: "text-[13.5px] font-medium leading-[1.7] text-ink/90",
  checklist: "text-[13.5px] font-medium leading-[1.65] text-ink/90",
  quote: "border-s-2 border-coral/55 ps-3 text-[13px] font-medium italic leading-[1.7] text-ink/80",
};

interface RichNotesEditorProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}

/**
 * Block-style notes editor. Enter creates a new block, Shift+Enter inserts a line break,
 * and Backspace on an empty block removes it. Values are stored as markdown-style text.
 */
export function RichNotesEditor({ id, value, onChange, invalid }: RichNotesEditorProps) {
  const { t, dir } = useI18n();
  const [blocks, setBlocks] = useState<EditableBlock[]>(() => {
    const parsed = parseNotes(value);
    return parsed.length > 0 ? parsed.map((block) => makeBlock(block.type, block.text, block.checked)) : [makeBlock("paragraph")];
  });
  const [activeId, setActiveId] = useState<string | null>(() => blocks[0]?.id ?? null);
  const textareas = useRef(new Map<string, HTMLTextAreaElement>());
  const pendingFocus = useRef<{ id: string; caret: "start" | "end" } | null>(null);

  useEffect(() => {
    const request = pendingFocus.current;
    if (!request) return;
    const element = textareas.current.get(request.id);
    if (!element) return;
    pendingFocus.current = null;
    element.focus();
    const position = request.caret === "start" ? 0 : element.value.length;
    element.setSelectionRange(position, position);
  }, [blocks]);

  function commit(next: EditableBlock[]) {
    setBlocks(next);
    onChange(serializeNotes(next));
  }

  const activeBlock = blocks.find((block) => block.id === activeId) ?? blocks[0];

  function applyType(type: NoteBlockType) {
    if (!activeBlock) return;
    pendingFocus.current = { id: activeBlock.id, caret: "end" };
    commit(
      blocks.map((block) =>
        block.id === activeBlock.id
          ? { ...block, type, checked: type === "checklist" ? (block.checked ?? false) : undefined }
          : block,
      ),
    );
  }

  function updateText(blockId: string, text: string) {
    commit(blocks.map((block) => (block.id === blockId ? { ...block, text } : block)));
  }

  function toggleChecked(blockId: string) {
    commit(blocks.map((block) => (block.id === blockId ? { ...block, checked: !block.checked } : block)));
  }

  function removeBlock(index: number) {
    if (blocks.length === 1) {
      const reset = makeBlock("paragraph");
      pendingFocus.current = { id: reset.id, caret: "start" };
      commit([reset]);
      setActiveId(reset.id);
      return;
    }
    const neighbour = blocks[index - 1] ?? blocks[index + 1];
    if (neighbour) pendingFocus.current = { id: neighbour.id, caret: "end" };
    commit(blocks.filter((_, position) => position !== index));
    if (neighbour) setActiveId(neighbour.id);
  }

  function addBlock() {
    const previous = blocks[blocks.length - 1];
    const type: NoteBlockType = previous && isListBlock(previous.type) ? previous.type : "paragraph";
    const block = makeBlock(type);
    pendingFocus.current = { id: block.id, caret: "start" };
    commit([...blocks, block]);
    setActiveId(block.id);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, index: number) {
    const block = blocks[index];
    if (!block) return;

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const element = event.currentTarget;
      const start = element.selectionStart;
      const end = element.selectionEnd;
      const before = block.text.slice(0, start);
      const after = block.text.slice(end);

      if (block.text.trim() === "" && isListBlock(block.type)) {
        pendingFocus.current = { id: block.id, caret: "start" };
        commit(blocks.map((item, position) => (position === index ? { ...item, type: "paragraph", checked: undefined } : item)));
        return;
      }

      const nextType: NoteBlockType = isListBlock(block.type) ? block.type : "paragraph";
      const created = makeBlock(nextType, after, false);
      pendingFocus.current = { id: created.id, caret: "start" };
      commit([
        ...blocks.slice(0, index),
        { ...block, text: before },
        created,
        ...blocks.slice(index + 1),
      ]);
      setActiveId(created.id);
      return;
    }

    if (event.key === "Backspace" && event.currentTarget.selectionStart === 0 && event.currentTarget.selectionEnd === 0) {
      if (block.text === "") {
        if (blocks.length === 1) return;
        event.preventDefault();
        removeBlock(index);
        return;
      }
      if (block.type !== "paragraph") {
        event.preventDefault();
        pendingFocus.current = { id: block.id, caret: "start" };
        commit(blocks.map((item, position) => (position === index ? { ...item, type: "paragraph", checked: undefined } : item)));
      }
    }
  }

  const stepNumbers = listNumbers(blocks);

  return (
    <div>
      <div
        className={cx(
          "overflow-hidden rounded-2xl border bg-white/75 transition-colors focus-within:border-forest/40 focus-within:bg-white focus-within:ring-2 focus-within:ring-forest/10",
          invalid ? "border-coral/60" : "border-line",
        )}
      >
        <div
          role="toolbar"
          aria-label={t("notes.toolbar")}
          className="flex flex-wrap items-center gap-1 border-b border-line/80 bg-paper/55 px-2.5 py-2"
        >
          {TOOLBAR_TYPES.map((type) => {
            const Icon = TOOLBAR_ICONS[type];
            const active = activeBlock?.type === type;
            return (
              <button
                key={type}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyType(type)}
                aria-pressed={active}
                title={t(TYPE_LABEL_KEYS[type])}
                className={cx(
                  "inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[10.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                  active ? "bg-sage text-forest" : "text-muted hover:bg-white hover:text-ink",
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span className="hidden sm:inline">{t(TYPE_LABEL_KEYS[type])}</span>
                <span className="sr-only sm:hidden">{t(TYPE_LABEL_KEYS[type])}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-0.5 px-3 py-3 sm:px-4" aria-describedby={`${id}-hint`}>
          {blocks.map((block, index) => {
            const placeholder = t(PLACEHOLDER_KEYS[block.type]);
            const isChecklist = block.type === "checklist";

            return (
              <div key={block.id} className="group flex items-start gap-2 rounded-xl px-1 py-1 transition-colors focus-within:bg-paper/45">
                <div className="flex h-6 w-5 shrink-0 items-center justify-center">
                  {block.type === "bullet" ? (
                    <span className="text-[16px] font-bold leading-none text-coral" aria-hidden="true">
                      •
                    </span>
                  ) : block.type === "numbered" ? (
                    <span className="text-[11px] font-extrabold tabular-nums text-coral" aria-hidden="true">
                      {stepNumbers[index] ?? 1}.
                    </span>
                  ) : block.type === "quote" ? (
                    <Quote className="h-3 w-3 text-coral/70" strokeWidth={2.4} aria-hidden="true" />
                  ) : isChecklist ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={Boolean(block.checked)}
                      aria-label={t("notes.toggleTask")}
                      onClick={() => toggleChecked(block.id)}
                      className={cx(
                        "flex h-4 w-4 items-center justify-center rounded-[5px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
                        block.checked ? "border-forest bg-forest text-white" : "border-line-strong bg-white hover:border-forest/50",
                      )}
                    >
                      {block.checked ? (
                        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" aria-hidden="true">
                          <path d="M2.5 6.2 5 8.7 9.5 3.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : null}
                    </button>
                  ) : null}
                </div>

                <textarea
                  ref={(element) => {
                    if (element) textareas.current.set(block.id, element);
                    else textareas.current.delete(block.id);
                  }}
                  id={index === 0 ? id : undefined}
                  rows={1}
                  dir={block.text.trim() ? "auto" : dir}
                  value={block.text}
                  placeholder={index === 0 && blocks.length === 1 ? t("modal.notesPlaceholder") : placeholder}
                  aria-label={placeholder}
                  onFocus={() => setActiveId(block.id)}
                  onChange={(event) => updateText(block.id, event.target.value)}
                  onKeyDown={(event) => handleKeyDown(event, index)}
                  className={cx(
                    "min-h-[24px] w-full resize-none overflow-hidden bg-transparent p-0 outline-none [field-sizing:content] placeholder:font-medium placeholder:text-muted/45",
                    block.type === "paragraph" && "min-h-[72px] sm:min-h-[48px]",
                    TEXT_CLASSES[block.type],
                    isChecklist && block.checked && "text-muted line-through",
                  )}
                />

                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => removeBlock(index)}
                  aria-label={t("notes.removeBlock")}
                  title={t("notes.removeBlock")}
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-muted/45 opacity-0 transition-colors hover:bg-coral/10 hover:text-coral focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 group-focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={2.1} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="border-t border-line/70 bg-paper/35 px-3 py-2 sm:px-4">
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={addBlock}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-bold text-forest transition-colors hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            {t("notes.addBlock")}
          </button>
        </div>
      </div>
      <p id={`${id}-hint`} className="mt-1.5 text-[10.5px] font-medium text-muted/65">
        {t("modal.notesHint")}
      </p>
    </div>
  );
}
