"use client";

import { LoaderCircle } from "lucide-react";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { parseNotes, toggleNoteChecklist, type NoteBlock } from "@/lib/notes";

interface NotesViewProps {
  notes: string;
  onToggleChecklist?: (notes: string) => Promise<void>;
  pending?: boolean;
}

interface BlockWithIndex extends NoteBlock {
  index: number;
}

function checklistPositions(blocks: BlockWithIndex[]): Map<number, number> {
  const positions = new Map<number, number>();
  let current = 0;
  for (const block of blocks) {
    if (block.type === "checklist") {
      positions.set(block.index, current);
      current += 1;
    }
  }
  return positions;
}

export function NotesView({ notes, onToggleChecklist, pending }: NotesViewProps) {
  const { t } = useI18n();
  const blocks: BlockWithIndex[] = parseNotes(notes).map((block, index) => ({ ...block, index }));
  if (blocks.length === 0) {
    return <p className="mt-2 text-[13px] italic leading-relaxed text-muted/70">{t("detail.noNotes")}</p>;
  }

  const groups: Array<
    | { kind: "single"; block: BlockWithIndex }
    | { kind: "bullet"; blocks: BlockWithIndex[] }
    | { kind: "numbered"; blocks: BlockWithIndex[] }
    | { kind: "checklist"; blocks: BlockWithIndex[] }
  > = [];

  for (const block of blocks) {
    const previous = groups[groups.length - 1];
    if (block.type === "bullet" || block.type === "numbered" || block.type === "checklist") {
      if (previous && previous.kind === block.type) previous.blocks.push(block);
      else groups.push({ kind: block.type, blocks: [block] });
    } else {
      groups.push({ kind: "single", block });
    }
  }

  function toggle(checklistIndex: number) {
    if (!onToggleChecklist || pending) return;
    void onToggleChecklist(toggleNoteChecklist(notes, checklistIndex));
  }

  const checklistIndexes = checklistPositions(blocks);

  return (
    <div className="mt-2.5 space-y-2.5">
      {groups.map((group, groupIndex) => {
        if (group.kind === "single") {
          const { block } = group;
          if (block.type === "title") {
            return (
              <h3
                key={groupIndex}
                dir="auto"
                className="font-display text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink"
              >
                {block.text}
              </h3>
            );
          }
          if (block.type === "heading") {
            return (
              <h4 key={groupIndex} dir="auto" className="text-[13.5px] font-extrabold leading-snug text-ink">
                {block.text}
              </h4>
            );
          }
          if (block.type === "quote") {
            return (
              <blockquote
                key={groupIndex}
                dir="auto"
                className="border-s-2 border-coral/55 ps-3 text-[13px] font-medium italic leading-[1.7] text-ink/80"
              >
                {block.text}
              </blockquote>
            );
          }
          return (
            <p key={groupIndex} dir="auto" className="whitespace-pre-line text-[13px] leading-[1.72] text-ink/85">
              {block.text}
            </p>
          );
        }

        if (group.kind === "bullet") {
          return (
            <ul key={groupIndex} className="space-y-1 ps-4">
              {group.blocks.map((block) => (
                <li
                  key={block.index}
                  dir="auto"
                  className="relative text-[13px] leading-[1.7] text-ink/85 before:absolute before:-ms-3.5 before:text-coral before:content-['•']"
                >
                  <span className="whitespace-pre-line">{block.text}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (group.kind === "numbered") {
          return (
            <ol key={groupIndex} className="space-y-1 ps-5">
              {group.blocks.map((block, position) => (
                <li
                  key={block.index}
                  dir="auto"
                  value={position + 1}
                  className="list-decimal text-[13px] leading-[1.7] text-ink/85 marker:font-bold marker:text-coral"
                >
                  <span className="whitespace-pre-line">{block.text}</span>
                </li>
              ))}
            </ol>
          );
        }

        return (
          <div key={groupIndex} className="space-y-1.5">
            {group.blocks.map((block) => {
              const currentIndex = checklistIndexes.get(block.index) ?? 0;
              const done = Boolean(block.checked);
              const interactive = Boolean(onToggleChecklist);
              return (
                <div key={block.index} dir="auto" className="flex items-start gap-2">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={t("notes.toggleTask")}
                    disabled={!interactive || pending}
                    onClick={() => toggle(currentIndex)}
                    className={cx(
                      "mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-default",
                      done ? "border-forest bg-forest text-white" : "border-line-strong bg-white",
                      interactive && "hover:border-forest/50",
                    )}
                  >
                    {done ? (
                      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" aria-hidden="true">
                        <path d="M2.5 6.2 5 8.7 9.5 3.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </button>
                  <span
                    className={cx(
                      "whitespace-pre-line text-[13px] leading-[1.65]",
                      done ? "text-muted line-through" : "text-ink/85",
                    )}
                  >
                    {block.text}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
      {pending ? (
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-muted/70" role="status">
          <LoaderCircle className="h-3 w-3 animate-spin" />
          {t("detail.saving")}
        </span>
      ) : null}
    </div>
  );
}
