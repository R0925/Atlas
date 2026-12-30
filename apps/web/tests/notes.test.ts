import { describe, expect, it } from "vitest";
import { parseNotes, serializeNotes, toggleNoteChecklist } from "../lib/notes";

describe("notes blocks", () => {
  it("treats legacy plain-text notes as paragraphs and preserves line breaks", () => {
    expect(parseNotes("First line\nSecond line\n\nAnother thought")).toEqual([
      { type: "paragraph", text: "First line\nSecond line" },
      { type: "paragraph", text: "Another thought" },
    ]);
  });

  it("parses titles, headings, lists, checklists and quotes", () => {
    const notes = [
      "# Kyoto in spring",
      "",
      "## Day one",
      "",
      "Walked along the river at dawn.",
      "",
      "- Pack light",
      "- Bring a notebook",
      "",
      "1. Tea",
      "2. Temple",
      "",
      "- [x] Book train",
      "- [ ] Reserve ryokan",
      "",
      "> Slow down and look up.",
    ].join("\n");

    expect(parseNotes(notes)).toEqual([
      { type: "title", text: "Kyoto in spring" },
      { type: "heading", text: "Day one" },
      { type: "paragraph", text: "Walked along the river at dawn." },
      { type: "bullet", text: "Pack light" },
      { type: "bullet", text: "Bring a notebook" },
      { type: "numbered", text: "Tea" },
      { type: "numbered", text: "Temple" },
      { type: "checklist", text: "Book train", checked: true },
      { type: "checklist", text: "Reserve ryokan", checked: false },
      { type: "quote", text: "Slow down and look up." },
    ]);
  });

  it("round-trips blocks and keeps list items compact", () => {
    const blocks = [
      { type: "title" as const, text: "Lisbon" },
      { type: "paragraph" as const, text: "Tram 28 at sunrise." },
      { type: "bullet" as const, text: "Pastel de nata" },
      { type: "bullet" as const, text: "Miradouro" },
      { type: "checklist" as const, text: "Buy tickets", checked: true },
      { type: "quote" as const, text: "Stay for the light." },
    ];
    const serialized = serializeNotes(blocks);
    expect(serialized).toContain("# Lisbon\n\nTram 28 at sunrise.");
    expect(serialized).toContain("- Pastel de nata\n- Miradouro\n- [x] Buy tickets");
    expect(parseNotes(serialized)).toEqual(blocks);
  });

  it("drops empty blocks when serializing", () => {
    expect(
      serializeNotes([
        { type: "paragraph", text: "  " },
        { type: "heading", text: "" },
      ]),
    ).toBe("");
  });

  it("toggles the requested checklist item only", () => {
    const notes = "- [ ] First\n- [x] Second\n- [ ] Third";
    expect(toggleNoteChecklist(notes, 1)).toBe("- [ ] First\n- [ ] Second\n- [ ] Third");
    expect(toggleNoteChecklist("- [x] First\n- [ ] Second", 1)).toBe("- [x] First\n- [x] Second");
    expect(toggleNoteChecklist("- [x] First\n- [ ] Second", 0)).toBe("- [ ] First\n- [ ] Second");
  });
});
