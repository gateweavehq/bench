import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
export const run = (input) => twMerge(clsx(input));
