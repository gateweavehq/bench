import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
export const run = (input) => renderToStaticMarkup(createElement(Markdown, null, input));
