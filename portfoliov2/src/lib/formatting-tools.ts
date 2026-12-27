import { BoldIcon, CodeIcon, Heading2Icon, Heading3Icon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, type LucideIcon, SquareCodeIcon, StrikethroughIcon, TextQuoteIcon } from "lucide-react";
import { block, codeBlock, type Format, inline, link } from "./markdown-format";

type Tool = { name: string; icon: LucideIcon; format: Format; key?: string };

export const groups: Tool[][] = [
	[
		{ name: "Bold", icon: BoldIcon, format: inline("**"), key: "B" },
		{ name: "Italic", icon: ItalicIcon, format: inline("*"), key: "I" },
		{ name: "Strikethrough", icon: StrikethroughIcon, format: inline("~~") },
	],
	[
		{ name: "Heading", icon: Heading2Icon, format: block("heading") },
		{ name: "Small heading", icon: Heading3Icon, format: block("smallHeading") },
	],
	[
		{ name: "Bullet list", icon: ListIcon, format: block("bullets") },
		{ name: "Numbered list", icon: ListOrderedIcon, format: block("numbers") },
		{ name: "Quote", icon: TextQuoteIcon, format: block("quote") },
	],
	[
		{ name: "Link", icon: LinkIcon, format: link, key: "K" },
		{ name: "Code", icon: CodeIcon, format: inline("`"), key: "E" },
		{ name: "Code block", icon: SquareCodeIcon, format: codeBlock },
	],
];

export function shortcut(event: React.KeyboardEvent): Format | undefined {
	if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
	return groups.flat().find(({ key }) => key === event.key.toUpperCase())?.format;
}
