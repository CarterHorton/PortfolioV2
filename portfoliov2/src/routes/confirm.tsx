import { Form, Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Notice } from "../components/field";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { submit } from "../lib/api.server";
import { privatePage } from "../lib/seo";
import type { Route } from "./+types/confirm";

export const meta: Route.MetaFunction = () => privatePage("Confirm your email");

export const loader = ({ request }: Route.LoaderArgs) => ({ token: new URL(request.url).searchParams.get("token") ?? "" });

export async function action({ request }: Route.ActionArgs) {
	const token = (await request.formData()).get("token");
	return submit("/api/subscribers/confirm", request, { method: "POST", body: { token } });
}

/** A button press is required because email scanners open every link in a message. */
export default function Confirm({ loaderData: { token }, actionData }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title="Confirm your email" path={[{ label: "Confirm" }]} />
			<Panel lg={6}>
				<div className="form-block stack">
					{actionData?.ok ? (
						<>
							<Notice result={{ message: "You're subscribed. The next update will come to your inbox." }} />
							<Button asChild variant="outline">
								<Link to="/articles">
									Read the articles
								</Link>
							</Button>
						</>
					) : (
						<Form method="post" className="stack">
							<p>One click and the emails you chose will start.</p>
							<input type="hidden" name="token" value={token} />
							<Button disabled={!token}>
								Confirm my email
							</Button>
							<Notice result={token ? actionData : { error: "This link is incomplete. Open it again from the email." }} />
						</Form>
					)}
				</div>
			</Panel>
		</Grid>
	);
}
