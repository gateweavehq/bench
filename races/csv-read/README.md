# Reading an uploaded CSV file

`bun run race csv-read`. The cases and their right answers are in `race.mjs`.

Every reader is told the separator and gets the same text or the same bytes. Parts of a file go into each library's
Node stream; d3-dsv and our reader have none, so the platform's `TextDecoder` joins the parts first. Papa Parse turns
each part of bytes into text by itself and breaks a character that is cut in two. It keeps the character whole when the
bytes are decoded before it gets them, for example with `setEncoding("utf8")` on the stream.

Decoding with `TextDecoder` or `Blob.text()` removes a byte order mark before any reader sees it. The case here is
text that still has one, as Node's `readFile` gives it.

The time of one run is the average over the cases, so the file with 50,000 rows decides it. Sizes leave out Node's
own modules, which csv-parse and fast-csv need (`nodejs_compat` on Workers).

Our reader was written together with these cases, so passing them says less about it than about the others.

Not measured: guessing the separator; rows of different lengths; a header turned into object keys; blank lines in the
middle of a file; a quote inside a cell that is not quoted; mixed line endings; UTF-16 or Windows code pages; memory;
files too large to hold at once; the browser builds of these libraries; typed values.
