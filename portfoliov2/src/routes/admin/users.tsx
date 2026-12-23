import { useSubmit } from "react-router";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmButton } from "../../components/confirm-button";
import { Notice } from "../../components/field";
import { Grid, Panel } from "../../components/grid";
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
	const post = useSubmit();
	return (
		<Grid>
			<PageTitle title="Users" path={[{ label: "admin", to: "/admin" }, { label: "users" }]} />
			<Panel>
				<div className="table-scroll">
					<Notice result={actionData?.ok ? { message: "Subscriber deleted." } : actionData} />
					{subscribers.length === 0 ? (
						<p>Nobody has confirmed a subscription yet.</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Email</TableHead>
									<TableHead>Name</TableHead>
									<TableHead>Gets</TableHead>
									<TableHead>Since</TableHead>
									<TableHead>
										<span className="sr-only">Actions</span>
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{subscribers.map((subscriber) => (
									<TableRow key={subscriber.id}>
										<TableCell>{subscriber.email}</TableCell>
										<TableCell>{subscriber.name}</TableCell>
										<TableCell className="min-w-48 whitespace-normal">{[...(subscriber.wantsArticles ? ["Articles"] : []), ...subscriber.following].join(", ")}</TableCell>
										<TableCell>{formatDate(subscriber.createdAt)}</TableCell>
										<TableCell>
											<ConfirmButton
												destructive
												label={`Delete ${subscriber.email}`}
												title={`Delete ${subscriber.email}?`}
												description="The address and everything it follows are removed for good."
												onConfirm={() => post({ id: subscriber.id }, { method: "post" })}
											>
												Delete
											</ConfirmButton>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</div>
			</Panel>
		</Grid>
	);
}
