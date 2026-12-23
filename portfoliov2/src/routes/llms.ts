import { overview, plainText } from "../lib/llms.server";
import { SITE_URL } from "../lib/profile";
import type { Route } from "./+types/llms";

export async function loader({ request }: Route.LoaderArgs) {
	const { text } = await overview(request);
	return plainText(`${text}\n## Optional\n\n- [Full text](${SITE_URL}/llms-full.txt): the same overview with every article in full\n`);
}
