import { data, Form, redirect, useNavigation } from "react-router";
import { Button } from "@/components/ui/button";
import { FormField, Notice } from "../../components/field";
import { Grid, Panel } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { send } from "../../lib/api.server";
import { privatePage } from "../../lib/seo";
import type { FormResult } from "../../lib/types";
import type { Route } from "./+types/login";

export const meta: Route.MetaFunction = () => privatePage("Sign in");

export async function action({ request }: Route.ActionArgs) {
	const form = await request.formData();
	const response = await send("/api/admin/login", request, {
		method: "POST",
		body: { username: form.get("username"), password: form.get("password") },
	}).catch(() => null);
	if (!response) return data<FormResult>({ error: "The server is not answering right now. Please try again in a minute." }, { status: 503 });
	if (!response.ok) return data((await response.json()) as FormResult, { status: response.status });
	throw redirect("/admin", { headers: { "Set-Cookie": response.headers.get("set-cookie") ?? "" } });
}

export default function Login({ actionData }: Route.ComponentProps) {
	const busy = useNavigation().state !== "idle";
	return (
		<Grid>
			<PageTitle title="Sign in" path={[{ label: "admin" }]} />
			<Panel lg={6}>
				<Form method="post" className="form-block stack">
					<FormField label="Username" name="username" autoComplete="username" required />
					<FormField label="Password" name="password" type="password" autoComplete="current-password" required />
					<Button disabled={busy}>
						Sign in
					</Button>
					<Notice result={actionData} />
				</Form>
			</Panel>
		</Grid>
	);
}
