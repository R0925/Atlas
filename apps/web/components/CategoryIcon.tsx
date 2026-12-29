import {
  Building2,
  Landmark,
  Mountain,
  Trees,
  UtensilsCrossed,
  Waves,
  type LucideIcon,
} from "lucide-react";
import type { PlaceCategory } from "@atlas/shared";

export const CATEGORY_ICONS: Record<PlaceCategory, LucideIcon> = {
  beach: Waves,
  mountain: Mountain,
  city: Building2,
  culture: Landmark,
  nature: Trees,
  food: UtensilsCrossed,
};

interface CategoryIconProps {
  category: PlaceCategory;
  className?: string;
  strokeWidth?: number;
}

export function CategoryIcon({ category, className, strokeWidth = 2 }: CategoryIconProps) {
  const Icon = CATEGORY_ICONS[category];
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
