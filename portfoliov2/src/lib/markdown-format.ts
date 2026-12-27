/** Replace the text between `from` and `to`, then select from `start` to `end`. */
export type Edit = { from: number; to: number; text: string; start: number; end: number };
export type Format = (value: string, start: number, end: number) => Edit;

const LINE_START = /^(\s*(?:(?:[-*+]|\d+\.) (?:\[[ xX]\] )?|> ?|#{1,6} )*)(.*)$/;

function runBefore(text: string, mark: string) {
	return text.length - text.replace(new RegExp(`\\${mark}+$`), "").length;
}

function runAfter(text: string, mark: string) {
	return runBefore([...text].reverse().join(""), mark);
}

/** Bold and italic share the asterisk: two mean bold, one means italic, three mean both. */
function isMarked(count: number, marker: string) {
	return marker === "*" ? count % 2 === 1 : count >= marker.length;
}

function toggleWords(text: string, marker: string, remove: boolean) {
	const [, space, words, after] = /^(\s*)(.*?)(\s*)$/s.exec(text)!;
	if (!words) return text;
	return space + (remove ? words.slice(marker.length, -marker.length) : marker + words + marker) + after;
}

export function inline(marker: string): Format {
	const mark = marker[0];
	const size = marker.length;
	const markedText = (text: string) => {
		const words = text.trim();
		const count = Math.min(runAfter(words, mark), runBefore(words, mark));
		return words.length > count * 2 && isMarked(count, marker);
	};

	return (value, start, end) => {
		if (start === end) {
			const isLetter = (character = "") => /[\p{L}\p{N}]/u.test(character);
			if (isLetter(value[start - 1]) && isLetter(value[start])) {
				while (isLetter(value[start - 1])) start--;
				while (isLetter(value[end])) end++;
			}
		}
		const before = value.slice(0, start);
		const after = value.slice(end);
		const selected = value.slice(start, end);

		if (selected.includes("\n")) {
			const lines = selected.split("\n").map((line) => LINE_START.exec(line)!.slice(1));
			const remove = lines.every(([, words]) => !words.trim() || markedText(words));
			const text = lines.map(([prefix, words]) => prefix + toggleWords(words, marker, remove)).join("\n");
			return { from: start, to: end, text, start, end: start + text.length };
		}

		const around = Math.min(runBefore(before, mark), runAfter(after, mark));
		if (isMarked(around, marker)) return { from: start - size, to: end + size, text: selected, start: start - size, end: end - size };

		if (!selected && isMarked(runAfter(after, mark), marker)) {
			const spaces = before.length - before.trimEnd().length;
			const next = end + size;
			return { from: start - spaces, to: next, text: marker + before.slice(start - spaces), start: next, end: next };
		}
		if (!selected) return { from: start, to: end, text: marker + marker, start: start + size, end: start + size };

		const remove = markedText(selected);
		const text = toggleWords(selected, marker, remove);
		if (remove) return { from: start, to: end, text, start, end: start + text.length };
		const first = start + selected.length - selected.trimStart().length + size;
		return { from: start, to: end, text, start: first, end: first + selected.trim().length };
	};
}

function wholeLines(value: string, start: number, end: number) {
	const from = value.slice(0, start).lastIndexOf("\n") + 1;
	const lineEnd = value.indexOf("\n", end);
	return { from, to: lineEnd < 0 ? value.length : lineEnd };
}

const blocks = {
	heading: { found: /^## /, prefix: () => "## " },
	smallHeading: { found: /^### /, prefix: () => "### " },
	bullets: { found: /^[-*+] /, prefix: () => "- " },
	numbers: { found: /^\d+\. /, prefix: (index: number) => `${index + 1}. ` },
	quote: { found: /^> ?/, prefix: () => "> " },
};

export function block(kind: keyof typeof blocks): Format {
	const { found, prefix } = blocks[kind];
	return (value, start, end) => {
		const { from, to } = wholeLines(value, start, end);
		const lines = value.slice(from, to).split("\n");
		const used = lines.filter((line) => line.trim());
		const remove = used.length > 0 && used.every((line) => found.test(line));
		let index = 0;
		const text = lines
			.map((line) => {
				if (!line.trim() && lines.length > 1) return line;
				const words = line.replace(remove ? found : /^(#{1,6} |[-*+] |\d+\. |> ?)/, "");
				return remove ? words : prefix(index++) + words;
			})
			.join("\n");
		const last = from + text.length;
		return { from, to, text, start: start === end ? last : from, end: last };
	};
}

export const codeBlock: Format = (value, start, end) => {
	const { from, to } = wholeLines(value, start, end);
	const code = value.slice(from, to);
	return { from, to, text: `\`\`\`\n${code}\n\`\`\``, start: from + 4, end: from + 4 + code.length };
};

export const link: Format = (value, start, end) => {
	const words = value.slice(start, end);
	const text = `[${words}](https://)`;
	const address = start + words.length + 3;
	return words
		? { from: start, to: end, text, start: address, end: address + "https://".length }
		: { from: start, to: end, text, start: start + 1, end: start + 1 };
};

/** The next line of a list or quote, or its end when the current line is empty. Null when Enter should act as usual. */
export function continueList(value: string, start: number, end: number): Edit | null {
	const { from } = wholeLines(value, start, start);
	const [, marker, words] = /^(\s*(?:[-*+] (?:\[[ xX]\] )?|\d+\. |> ?))(.*)$/.exec(value.slice(from, start)) ?? [];
	if (!marker) return null;
	if (!words.trim()) return { from, to: end, text: "\n", start: from + 1, end: from + 1 };
	const next = marker.replace(/\d+/, (number) => String(Number(number) + 1)).replace(/\[[xX]\]/, "[ ]");
	const caret = start + 1 + next.length;
	return { from: start, to: end, text: `\n${next}`, start: caret, end: caret };
}
