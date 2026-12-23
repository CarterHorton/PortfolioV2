import { Form, NavLink, Outlet } from "react-router";
import { Grid } from "../../components/grid";
import { load } from "../../lib/api.server";
import { privatePage } from "../../lib/seo";
import type { Route } from "./+types/layout";

export const meta: Route.MetaFunction = () => privatePage("Admin");

export const loader = ({ request }: Route.LoaderArgs) => load("/api/admin/me", request);

export default function AdminLayout() {
	return (
		<>
			<Grid>
				<nav className="admin-nav" aria-label="Admin">
					<NavLink to="/admin" end>
						Statistics
					</NavLink>
					<NavLink to="/admin/postings">Postings</NavLink>
					<NavLink to="/admin/users">Users</NavLink>
					<Form method="post" action="/admin/logout">
						<button className="link-button">Sign out</button>
					</Form>
				</nav>
			</Grid>
			<Outlet />
		</>
	);
}
