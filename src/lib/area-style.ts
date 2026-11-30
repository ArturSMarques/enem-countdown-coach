import {
  BookOpen,
  Calculator,
  FlaskConical,
  Landmark,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import type { Area } from "./data";

/** Icon and strong tile color of each area (phase 17–19), used by the map and the screens. */
export const AREA_ICON: Record<Area, LucideIcon> = {
  mat: Calculator,
  nat: FlaskConical,
  ling: BookOpen,
  hum: Landmark,
  red: PenLine,
};

/** Tile colors defined in src/styles.css (white text above 6:1 in both themes). */
export const AREA_TILE: Record<Area, string> = {
  mat: "var(--tile-mat)",
  nat: "var(--tile-nat)",
  ling: "var(--tile-ling)",
  hum: "var(--tile-hum)",
  red: "var(--tile-red)",
};
