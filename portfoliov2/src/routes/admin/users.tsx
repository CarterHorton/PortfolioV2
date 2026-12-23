import { Form } from "react-router";
import { Notice } from "../../components/field";
import { Grid } from "../../components/grid";
import { PageTitle } from "../../components/page-title";
import { load, submit } from "../../lib/api.server";
import { formatDate } from "../../lib/format";
import type { Route } from "./+types/users";

type Subscriber = { id: number; email: string; name: string | null; wantsArticles: boolean; createdAt: string; following: string[] };

export const loader = ({ request }: Route.LoaderArgs) => load<Subscriber[]>("/api/admin/subscribers", request);

export async function action({ request }: Route.ActionArgs) {
	const id = Number((await request.formData()).get("id"));
	return submit(`/api/admin/subscribers/${id}`, request, { method: "DELETE" });
}

export default function Users({ loaderData: subscribers, actionData }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title="Users" path={[{ label: "admin", to: "/admin" }, { label: "users" }]} />
			<div className="table-scroll">
				<Notice result={actionData?.ok ? { message: "Subscriber deleted." } : actionData} />
				{subscribers.length === 0 ? (
					<p>Nobody has confirmed a subscription yet.</p>
				) : (
					<table>
						<thead>
							<tr>
								<th>Email</th>
								<th>Name</th>
								<th>Gets</th>
								<th>Since</th>
								<th>
									<span className="visually-hidden">Actions</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{subscribers.map((subscriber) => (
								<tr key={subscriber.id}>
									<td>{subscriber.email}</td>
									<td>{subscriber.name}</td>
									<td>{[...(subscriber.wantsArticles ? ["Articles"] : []), ...subscriber.following].join(", ")}</td>
									<td>{formatDate(subscriber.createdAt)}</td>
									<td>
										<Form
											method="post"
											onSubmit={(event) => {
												if (!confirm(`Delete ${subscriber.email} from the email list?`)) event.preventDefault();
											}}
										>
											<input type="hidden" name="id" value={subscriber.id} />
											<button className="link-button danger" aria-label={`Delete ${subscriber.email}`}>
												Delete
											</button>
										</Form>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				)}
			</div>
		</Grid>
	);
}
