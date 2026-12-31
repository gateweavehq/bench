// How long a command takes and how much memory it and the programs it starts hold at most.
import { spawn, execFile } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { promisify } from "node:util";

const run = promisify(execFile);

/** Every process with its parent and the memory it holds now, in bytes. */
async function processes() {
	if (process.platform === "win32") {
		const { stdout } = await run("powershell", ["-NoProfile", "-Command",
			"Get-CimInstance Win32_Process | ForEach-Object { \"$($_.ProcessId) $($_.ParentProcessId) $($_.WorkingSetSize)\" }"],
			{ maxBuffer: 1e7, windowsHide: true });
		return stdout.trim().split(/\r?\n/).map((l) => l.split(" ").map(Number));
	}
	return readdirSync("/proc").filter((n) => /^\d+$/.test(n)).flatMap((n) => {
		try {
			const s = readFileSync(`/proc/${n}/status`, "utf8");
			return [[Number(n), Number(/PPid:\s+(\d+)/.exec(s)?.[1]), Number(/VmRSS:\s+(\d+)/.exec(s)?.[1] ?? 0) * 1024]];
		} catch {
			return [];
		}
	});
}

/** @returns {Promise<{ code: number, seconds: number, peakMB: number, stdout: string, stderr: string }>} */
export async function measure(command, args, options = {}) {
	const started = performance.now();
	const child = spawn(command, args, { windowsHide: true, ...options });
	let stdout = "", stderr = "", peak = 0, going = true;
	child.stdout.on("data", (d) => { stdout += d; });
	child.stderr.on("data", (d) => { stderr += d; });
	const ended = new Promise((resolve, reject) => { child.on("close", resolve); child.on("error", reject); });
	const watch = (async () => {
		while (going) {
			const all = await processes().catch(() => []);
			const family = new Set([child.pid]);
			for (let size = 0; size !== family.size;) {
				size = family.size;
				for (const [pid, parent] of all) if (family.has(parent)) family.add(pid);
			}
			peak = Math.max(peak, all.reduce((sum, [pid, , bytes]) => sum + (family.has(pid) ? bytes : 0), 0));
			await new Promise((r) => setTimeout(r, 200));
		}
	})();
	const code = await ended;
	const seconds = (performance.now() - started) / 1000;
	going = false;
	await watch;
	return { code, seconds: Math.round(seconds * 10) / 10, peakMB: Math.round(peak / 1e6), stdout, stderr };
}
