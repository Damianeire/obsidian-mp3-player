/** Reading and writing times, embed aliases and `loops` blocks. No Obsidian imports, so it can be tested on its own. */

/** One A–B range. Either end may be unset while the user is still marking it. */
export interface LoopSection {
	name: string;
	start: number | null;
	end: number | null;
}

export function formatTime(seconds: number): string {
	if (!isFinite(seconds) || seconds < 0) return "0:00";
	const m = Math.floor(seconds / 60);
	const s = Math.floor(seconds % 60)
		.toString()
		.padStart(2, "0");
	return `${m}:${s}`;
}

// Formats with one decimal place of seconds (e.g. "1:05.5") so loop points can be typed precisely.
export function formatTimeInput(seconds: number): string {
	if (!isFinite(seconds) || seconds < 0) return "0:00.0";
	// Round before splitting, or 59.96 would come out as "0:60.0".
	const tenths = Math.round(seconds * 10);
	const m = Math.floor(tenths / 600);
	const s = ((tenths % 600) / 10).toFixed(1).padStart(4, "0");
	return `${m}:${s}`;
}

// Accepts "M:SS", "M:SS.s", "H:MM:SS(.s)" or a plain number of seconds.
export function parseTimeInput(value: string): number | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	const match = trimmed.match(/^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/);
	if (match) return parseInt(match[1] ?? "0", 10) * 3600 + parseInt(match[2], 10) * 60 + parseFloat(match[3]);
	if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return null;
	return parseFloat(trimmed);
}

/** A start time, or a start and end, given in an embed's alias: `![[tune.mp3|1:23-1:45]]`. */
export interface EmbedSpec {
	start: number;
	end: number | null;
}

const EMBED_TIME = String.raw`\d+(?::\d+){0,2}(?:\.\d+)?`;
const EMBED_SPEC_RE = new RegExp(`^(?:t=)?(${EMBED_TIME})(?:\\s*(?:-|\u2013|to)\\s*(${EMBED_TIME}))?$`, "i");

/**
 * Reads an embed alias as a time: `1:23`, `83`, `t=1:23`, `1:23-1:45`, `1:23 to 1:45`.
 * Anything else (an ordinary alias such as a file name) gives null, so it is ignored.
 */
export function parseEmbedSpec(raw: string | null | undefined): EmbedSpec | null {
	if (!raw) return null;
	const match = EMBED_SPEC_RE.exec(raw.trim());
	if (!match) return null;
	const start = parseTimeInput(match[1]);
	if (start === null) return null;
	const end = match[2] ? parseTimeInput(match[2]) : null;
	if (match[2] && (end === null || end <= start)) return null;
	return { start, end };
}

/** Identity of a section list, for telling whether two lists are the same. */
export function sectionsKey(sections: LoopSection[]): string {
	return JSON.stringify(sections.map((s) => [s.name, s.start, s.end]));
}

export function copySections(sections: LoopSection[]): LoopSection[] {
	return sections.map((s) => ({ name: s.name, start: s.start, end: s.end }));
}

/**
 * What happens when a note-selected section reaches its end:
 * - once: pause and go back to its start;
 * - loop: repeat it (Loop on);
 * - continue: play on into the rest of the file.
 */
export type SelectMode = "once" | "loop" | "continue";

export interface NoteSelection {
	/** Zero-based section index. */
	index: number;
	mode: SelectMode;
}

export interface LoopsBlock {
	/** Vault-relative path from the `file:` line, if there was one. */
	file: string | null;
	/** From a `select:` line: the section the note is about. */
	select: NoteSelection | null;
	sections: LoopSection[];
	errors: string[];
}

/**
 * Parses a `loops` code block:
 *
 *     file: Sessions/Set 1.m4a
 *     select: 2 loop
 *     0:00 - 2:18 | Tune 1
 *     2:18 - 4:34.3 | Tune 2 ?
 *
 * The name (after `|`) and the end time are optional. `select:` takes a section
 * number and optionally `once` (the default), `loop` or `continue`.
 */
export function parseLoopsBlock(source: string): LoopsBlock {
	const block: LoopsBlock = { file: null, select: null, sections: [], errors: [] };
	let selectLine = 0;
	source.split("\n").forEach((raw, i) => {
		const line = raw.trim();
		if (!line) return;
		const fileMatch = line.match(/^file\s*:\s*(.+)$/i);
		if (fileMatch) {
			block.file = fileMatch[1].trim();
			return;
		}
		if (/^select\s*:/i.test(line)) {
			const selectMatch = line.match(/^select\s*:\s*(\d+)(?:\s+(once|loop|continue))?$/i);
			if (!selectMatch || parseInt(selectMatch[1], 10) < 1) {
				block.errors.push(`Line ${i + 1}: can't read "${line}" (use e.g. "select: 2", "select: 2 loop" or "select: 2 continue")`);
				return;
			}
			block.select = {
				index: parseInt(selectMatch[1], 10) - 1,
				mode: (selectMatch[2]?.toLowerCase() ?? "once") as SelectMode,
			};
			selectLine = i + 1;
			return;
		}
		const match = line.match(/^([\d:.]+)\s*[-–—]\s*([\d:.]*)\s*(?:\|(.*))?$/);
		const start = match ? parseTimeInput(match[1]) : null;
		const end = match && match[2] ? parseTimeInput(match[2]) : null;
		if (!match || start === null || (match[2] && end === null)) {
			block.errors.push(`Line ${i + 1}: can't read "${line}"`);
			return;
		}
		if (end !== null && end <= start) {
			block.errors.push(`Line ${i + 1}: end is not after start`);
			return;
		}
		block.sections.push({ name: (match[3] ?? "").trim(), start, end });
	});
	if (block.select) {
		const section = block.sections[block.select.index];
		if (!section) {
			block.errors.push(`Line ${selectLine}: there is no section ${block.select.index + 1}`);
			block.select = null;
		} else if (block.select.mode !== "continue" && section.end === null) {
			block.errors.push(`Line ${selectLine}: section ${block.select.index + 1} needs an end time to play once or loop`);
			block.select = null;
		}
	}
	return block;
}
