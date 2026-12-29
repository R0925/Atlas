import type { PlaceStatus } from "@atlas/shared";

export const STATUS_STYLES: Record<PlaceStatus, { pill: string; dot: string; soft: string; text: string }> = {
  visited: {
    pill: "bg-[#E2EFE8] text-[#245F49]",
    dot: "bg-[#3C8A6A]",
    soft: "bg-[#E2EFE8]",
    text: "text-[#245F49]",
  },
  planned: {
    pill: "bg-[#FAEFD8] text-[#8E5C16]",
    dot: "bg-[#D59A2E]",
    soft: "bg-[#FAEFD8]",
    text: "text-[#8E5C16]",
  },
  dreaming: {
    pill: "bg-[#E8EEF6] text-[#46618A]",
    dot: "bg-[#6B89B3]",
    soft: "bg-[#E8EEF6]",
    text: "text-[#46618A]",
  },
};
