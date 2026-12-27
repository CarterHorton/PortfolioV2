import rehypeHighlight from "rehype-highlight";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

const schema = { ...defaultSchema, clobberPrefix: "" };
const processor = unified().use(remarkParse).use(remarkGfm).use(remarkBreaks).use(remarkRehype).use(rehypeSanitize, schema).use(rehypeHighlight).use(rehypeStringify).freeze();

export async function renderMarkdown(source: string): Promise<string> {
	return String(await processor.process(source));
}
