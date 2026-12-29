// Use the measured mount time from browser.mjs. Validation runs after that timer stops.
export const names = ["Search", "Add", "Edit", "Copy", "Delete", "Download", "Upload", "Mail", "Calendar", "Profile", "Lock", "Settings"];

// Playwright evaluates this function in the page, without module-level bindings.
export function inspectIcons(group, labels) {
	const buttons = [...group.children];
	if (buttons.length !== labels.length) return ["expected one button per action"];
	const geometry = new Set();
	const visible = (el) => {
		const css = getComputedStyle(el);
		return css.display !== "none" && css.visibility === "visible" && Number(css.opacity) > 0;
	};
	const drawn = (shape) => {
		if (!visible(shape)) return false;
		const style = getComputedStyle(shape);
		const stroke = style.stroke !== "none" && Number(style.strokeOpacity) > 0 && parseFloat(style.strokeWidth) > 0;
		const fill = style.fill !== "none" && Number(style.fillOpacity) > 0;
		const box = shape.getBBox();
		return (stroke && (box.width > 0 || box.height > 0)) || (fill && box.width > 0 && box.height > 0);
	};
	for (const [i, button] of buttons.entries()) {
		const name = labels[i];
		if (button.localName !== "button" || button.type !== "button" || button.disabled || button.tabIndex !== 0 ||
			button.getAttribute("aria-label") !== name || !visible(button)) return [name + " needs a labelled, keyboard-accessible button"];
		const svg = button.firstElementChild;
		if (button.childNodes.length !== 1 || svg?.localName !== "svg" || svg.getAttribute("aria-hidden") !== "true" ||
			svg.getAttribute("focusable") !== "false" || svg.hasAttribute("tabindex") || svg.querySelector("a, [tabindex], svg")) {
			return [name + " needs one decorative SVG without a focus stop"];
		}
		const size = svg.getBoundingClientRect();
		if (size.width !== 24 || size.height !== 24 || !visible(svg)) return [name + " needs a visible 24 by 24 SVG"];
		// Feather uses lines and circles too. An invisible sizing path must not pass on its own.
		const parts = [...svg.querySelectorAll("path, line, circle, rect, polyline, polygon, ellipse")].filter(drawn);
		if (!parts.length) return [name + " has no visible shape"];
		const attrs = ["d", "points", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "transform"];
		const key = JSON.stringify(parts.map((part) => [part.localName, ...attrs.map((a) => part.getAttribute(a))]));
		if (geometry.has(key)) return [name + " repeats a previous glyph"];
		geometry.add(key);
	}
	return [];
}

export async function icons(page) {
	let time = null;
	const fail = (why) => ({ time, problems: [why] });
	try {
		const measured = await page.evaluate(async () => {
			let timer;
			try {
				return await Promise.race([window.start(), new Promise((done) => { timer = setTimeout(() => done(null), 5000); })]);
			} finally { clearTimeout(timer); }
		});
		if (!Number.isFinite(measured) || measured < 0) return fail("icon buttons did not mount");
		time = measured;
		const app = page.locator("#app");
		const group = app.getByRole("group", { name: "Actions", exact: true });
		if (await group.count() !== 1 || await app.getByRole("button").count() !== names.length ||
			await app.locator("svg").count() !== names.length || await app.getByRole("img").count()) {
			return fail("expected one named group and twelve icon buttons without exposed images");
		}
		const problems = await group.evaluate(inspectIcons, names, { timeout: 1500 });
		if (problems.length) return { time, problems };
		const named = (name) => group.getByRole("button", { name, exact: true });
		for (const name of names) if (await named(name).count() !== 1) return fail(name + " lacks a unique accessible name");

		const activated = (name) => page.waitForFunction((wanted) => document.querySelector("#app output")?.textContent === wanted,
			name, { timeout: 1500 });
		await named("Search").focus({ timeout: 1500 });
		await page.keyboard.press("Enter");
		await activated("Search");
		await page.keyboard.press("Tab");
		if (!await named("Add").evaluate((b) => b === document.activeElement, null, { timeout: 1500 })) return fail("Tab did not reach Add");
		await page.keyboard.press("Space");
		await activated("Add");
		return { time, problems: [] };
	} catch {
		return fail(time === null ? "icon mount failed" : "icon or keyboard check failed");
	}
}
