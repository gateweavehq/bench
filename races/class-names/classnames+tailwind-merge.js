import classNames from "classnames";
import { twMerge } from "tailwind-merge";

export const run = (input) => twMerge(classNames(input));
