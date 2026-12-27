import { data, Form, Link, useNavigation } from "react-router";
import { Button } from "@/components/ui/button";
import { EmailChoices } from "../components/email-choices";
import { Notice } from "../components/field";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { loadIfOnline, submit } from "../lib/api.server";
import { privatePage } from "../lib/seo";
import type { Project } from "../lib/types";
import type { Route } from "./+types/unsubscribe";

export const meta: Route.MetaFunction = () => privatePage("Your emails");

export async function loader({ request }: Route.LoaderArgs) {
	const token = new URL(request.url).searchParams.get("token") ?? "";
	const [projects, choices] = await Promise.all([
		loadIfOnline<Project[]>("/api/projects", request),
		token ? loadIfOnline<{ articles: boolean; projectIds: number[] }>(`/api/preferences?token=${encodeURIComponent(token)}`, request) : null,
	]);
	return { token, online: projects !== null, projects: projects?.map(({ id, title }) => ({ id, title })) ?? [], choices };
}

export async function action({ request }: Route.ActionArgs) {
	const form = await request.formData();
	const token = form.get("token");
	const deleting = form.get("intent") === "delete";
	const result = deleting
		? await submit("/api/unsubscribe", request, { method: "POST", body: { token } })
		: await submit("/api/preferences", request, {
				method: "PUT",
				body: { token, articles: form.has("articles"), projectIds: form.getAll("project").map(Number) },
			});
	return data({ ...result, deleting }, { status: result.ok ? 200 : 400 });
}

function problem(token: string, online: boolean) {
	if (!token) return "This link is incomplete. Open it again from the email.";
	if (!online) return "The server is not answering right now. Please try again in a minute.";
	return "This link no longer works. Your email address was probably deleted already.";
}

/** A button press is required because email scanners open every link in a message. */
export default function Unsubscribe({ loaderData: { token, online, projects, choices }, actionData }: Route.ComponentProps) {
	const busy = useNavigation().state === "submitting";
	const saved = actionData?.ok ? { message: "Your choices are saved." } : actionData;

	if (actionData?.ok && actionData.deleting) {
		return (
			<Grid>
				<PageTitle title="Unsubscribed" path={[{ label: "Unsubscribe" }]} />
				<Panel lg={6}>
					<div className="form-block stack">
						<Notice result={{ message: "Your email address has been deleted. You will not hear from this site again." }} />
						<Button asChild variant="outline">
							<Link to="/articles">
								Read the articles
							</Link>
						</Button>
					</div>
				</Panel>
			</Grid>
		);
	}

	return (
		<Grid>
			<PageTitle title="Your emails" path={[{ label: "Unsubscribe" }]} />
			{choices ? (
				<>
					<Panel lg={6}>
						<h2>Choose what you get</h2>
						<div className="form-block">
							<Form method="post" className="stack">
								<input type="hidden" name="token" value={token} />
								<EmailChoices projects={projects} articles={choices.articles} followed={choices.projectIds} />
								<Button disabled={busy}>
									Save my choices
								</Button>
								<Notice result={actionData?.deleting ? undefined : saved} />
							</Form>
						</div>
					</Panel>
					<Panel lg={6}>
						<h2>Unsubscribe from everything</h2>
						<div className="form-block">
							<Form method="post" className="stack">
								<p>This deletes your email address and everything you follow.</p>
								<input type="hidden" name="token" value={token} />
								<Button name="intent" value="delete" variant="destructive" disabled={busy}>
									Delete my email
								</Button>
								<Notice result={actionData?.deleting ? actionData : undefined} />
							</Form>
						</div>
					</Panel>
				</>
			) : (
				<Panel lg={6}>
					<div className="form-block">
						<Notice result={{ error: problem(token, online) }} />
					</div>
				</Panel>
			)}
		</Grid>
	);
}
