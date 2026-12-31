import assert from "node:assert/strict";
import { test } from "node:test";
import {
	copySections,
	formatTime,
	formatTimeInput,
	parseEmbedSpec,
	parseLoopsBlock,
	parseTimeInput,
	sectionsKey,
} from "../parse.ts";
import { formatPitch } from "../pitch.ts";

test("formatTime gives whole seconds, rounding down", () => {
	assert.equal(formatTime(0), "0:00");
	assert.equal(formatTime(65.9), "1:05");
	assert.equal(formatTime(3723), "62:03");
	assert.equal(formatTime(NaN), "0:00");
	assert.equal(formatTime(-1), "0:00");
});

test("formatTimeInput keeps a tenth of a second and carries into minutes", () => {
	assert.equal(formatTimeInput(65.5), "1:05.5");
	assert.equal(formatTimeInput(59.96), "1:00.0");
	assert.equal(formatTimeInput(59.94), "0:59.9");
	assert.equal(formatTimeInput(Infinity), "0:00.0");
});

test("parseTimeInput reads seconds, M:SS and H:MM:SS", () => {
	assert.equal(parseTimeInput("83"), 83);
	assert.equal(parseTimeInput("59.96"), 59.96);
	assert.equal(parseTimeInput(" 1:05.5 "), 65.5);
	assert.equal(parseTimeInput("1:02:03"), 3723);
	for (const bad of ["", "  ", "abc", "1:", ":30", "1:2:3:4", "-5", "1.2.3"]) {
		assert.equal(parseTimeInput(bad), null, bad);
	}
});

test("typed times survive a round trip", () => {
	for (const text of ["0:00.0", "1:05.5", "62:03.0"]) assert.equal(formatTimeInput(parseTimeInput(text)!), text);
});

test("parseEmbedSpec reads a start time", () => {
	assert.deepEqual(parseEmbedSpec("1:23"), { start: 83, end: null });
	assert.deepEqual(parseEmbedSpec("t=1:23"), { start: 83, end: null });
	assert.deepEqual(parseEmbedSpec("83"), { start: 83, end: null });
});

test("parseEmbedSpec reads a range with a hyphen, an en dash or \"to\"", () => {
	for (const text of ["1:23-1:45", "1:23 - 1:45", "1:23\u20131:45", "1:23 to 1:45", "1:23 TO 1:45"]) {
		assert.deepEqual(parseEmbedSpec(text), { start: 83, end: 105 }, text);
	}
});

test("parseEmbedSpec ignores ordinary aliases and backward ranges", () => {
	for (const text of [null, undefined, "", "The Morning Dew", "Tune 2", "tune.mp3", "1:45-1:23", "1:23-1:23"]) {
		assert.equal(parseEmbedSpec(text), null, String(text));
	}
});

test("parseLoopsBlock reads file, select and sections", () => {
	const block = parseLoopsBlock(
		["file: Sessions/Set 1.m4a", "select: 2 loop", "", "0:00 - 2:18 | Tune 1", "2:18 \u2013 4:34.3 | Tune 2 ?"].join("\n")
	);
	assert.deepEqual(block, {
		file: "Sessions/Set 1.m4a",
		select: { index: 1, mode: "loop" },
		sections: [
			{ name: "Tune 1", start: 0, end: 138 },
			{ name: "Tune 2 ?", start: 138, end: 274.3 },
		],
		errors: [],
	});
});

test("parseLoopsBlock reads each select mode, once being the default", () => {
	const mode = (line: string) => parseLoopsBlock(`${line}\n0:00 - 0:10`).select?.mode;
	assert.equal(mode("select: 1"), "once");
	assert.equal(mode("select: 1 once"), "once");
	assert.equal(mode("select: 1 loop"), "loop");
	assert.equal(mode("select: 1 Continue"), "continue");
});

test("a section may lack a name and an end time", () => {
	const block = parseLoopsBlock("1:00 -");
	assert.deepEqual(block.sections, [{ name: "", start: 60, end: null }]);
	assert.deepEqual(block.errors, []);
});

test("only continue can select a section with no end time", () => {
	assert.deepEqual(parseLoopsBlock("select: 1 continue\n1:00 -").select, { index: 0, mode: "continue" });
	for (const line of ["select: 1", "select: 1 loop"]) {
		const block = parseLoopsBlock(`1:00 -\n${line}`);
		assert.equal(block.select, null);
		assert.deepEqual(block.errors, ["Line 2: section 1 needs an end time to play once or loop"]);
	}
});

test("a section that ends before it starts is reported and left out", () => {
	const block = parseLoopsBlock("0:10 - 0:05 | Backwards\n0:10 - 0:20 | Fine");
	assert.deepEqual(block.sections, [{ name: "Fine", start: 10, end: 20 }]);
	assert.deepEqual(block.errors, ["Line 1: end is not after start"]);
});

test("a select out of range is reported and dropped", () => {
	const high = parseLoopsBlock("select: 3\n0:00 - 0:10");
	assert.equal(high.select, null);
	assert.deepEqual(high.errors, ["Line 1: there is no section 3"]);
	const zero = parseLoopsBlock("select: 0\n0:00 - 0:10");
	assert.equal(zero.select, null);
	assert.equal(zero.errors.length, 1);
	assert.match(zero.errors[0], /^Line 1: can't read "select: 0"/);
});

test("an unreadable line is reported with its number", () => {
	assert.deepEqual(parseLoopsBlock("0:00 - 0:10\nnonsense").errors, ['Line 2: can\'t read "nonsense"']);
});

test("sectionsKey compares name, start and end only", () => {
	const section = { name: "A", start: 1, end: 2 };
	assert.equal(sectionsKey([section]), sectionsKey([{ ...section }]));
	assert.notEqual(sectionsKey([section]), sectionsKey([{ ...section, name: "B" }]));
	assert.notEqual(sectionsKey([section]), sectionsKey([{ ...section, end: null }]));
});

test("copySections gives independent sections", () => {
	const original = [{ name: "A", start: 1, end: null }];
	const copy = copySections(original);
	assert.deepEqual(copy, original);
	copy[0].start = 5;
	assert.equal(original[0].start, 1);
});

test("formatPitch labels tones, half tones and cents", () => {
	assert.equal(formatPitch(0), "0¢");
	assert.equal(formatPitch(100), "+½ tone");
	assert.equal(formatPitch(-35), "−35¢");
	assert.equal(formatPitch(200), "+1 tone");
	assert.equal(formatPitch(320), "+1½ tones 20¢");
	assert.equal(formatPitch(-1200), "−6 tones");
});
