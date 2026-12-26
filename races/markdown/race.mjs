const text = "# Day one\n\nMeet at the **pier** at _08:30_. See [the map](https://example.com/map).\n\n- water\n- sun cream\n\n> Bring cash.\n\n`code`\n";
// White space between blocks differs from one writer to the next and does not change the page.
const flat = (html) => html.replace(/\n/g, "").trim();
const want = '<h1>Day one</h1><p>Meet at the <strong>pier</strong> at <em>08:30</em>. See <a href="https://example.com/map">the map</a>.</p><ul><li>water</li><li>sun cream</li></ul><blockquote><p>Bring cash.</p></blockquote><p><code>code</code></p>';
export default { title: "Turn Markdown into HTML", kind: "function", normalise: flat, cases: [{ input: text, expect: want }] };
