import { Form, NavLink, Outlet } from "react-router";
import { Button } from "@/components/ui/button";
import { Grid, Panel } from "../../components/grid";
import { load } from "../../lib/api.server";
import { privatePage } from "../../lib/seo";
import type { Route } from "./+types/layout";

export const meta: Route.MetaFunction = () => privatePage("Admin");

export const loader = ({ request }: Route.LoaderArgs) => load("/api/admin/me", request);

export default function AdminLayout() {
	return (
		<>
			<Grid>
				<Panel>
					<nav className="admin-nav" aria-label="Admin">
						<NavLink to="/admin" end>
							Statistics
						</NavLink>
						<NavLink to="/admin/postings">Postings</NavLink>
						<NavLink to="/admin/users">Users</NavLink>
						<Form method="post" action="/admin/logout">
							<Button variant="ghost" size="sm" className="-mr-3">Sign out</Button>
						</Form>
					</nav>
				</Panel>
			</Grid>
			<Outlet />
		</>
	);
}
