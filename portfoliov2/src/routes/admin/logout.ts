import { redirect } from "react-router";
import { send } from "../../lib/api.server";
import type { Route } from "./+types/logout";

export async function action({ request }: Route.ActionArgs) {
	const response = await send("/api/admin/logout", request, { method: "POST" });
	return redirect("/admin/login", { headers: { "Set-Cookie": response.headers.get("set-cookie") ?? "" } });
}
