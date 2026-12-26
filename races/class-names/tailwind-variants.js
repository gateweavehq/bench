import { cn } from "tailwind-variants";
export const run = (input) => String(cn(...input) ?? "");
