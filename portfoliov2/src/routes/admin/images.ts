import { load, submit } from "../../lib/api.server";
import type { FormResult, Image } from "../../lib/types";
import type { Route } from "./+types/images";

export const loader = ({ request }: Route.LoaderArgs) => load<Image[]>("/api/admin/images", request);

export async function action({ request }: Route.ActionArgs): Promise<FormResult & Partial<Image>> {
	const body = await request.formData();
	return request.method === "DELETE"
		? submit(`/api/admin/images/${Number(body.get("id"))}`, request, { method: "DELETE" })
		: submit("/api/admin/images", request, { method: "POST", body });
}
