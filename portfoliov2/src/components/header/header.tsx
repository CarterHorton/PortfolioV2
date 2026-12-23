import { Link, NavLink } from "react-router";
import { Button } from "@/components/ui/button";
import { profile } from "../../lib/profile";
import { Grid } from "../grid";

const links = [
	{ to: "/projects", label: "Projects" },
	{ to: "/articles", label: "Articles" },
	{ to: "/hire", label: "Hire me" },
];

export function Header() {
	return (
		<header className="site-header">
			<Grid>
				<div className="header-row">
					<Link className="wordmark" to="/">
						{profile.name}
					</Link>
					<nav aria-label="Main">
						{links.map((link) => (
							<NavLink key={link.to} to={link.to}>
								{link.label}
							</NavLink>
						))}
					</nav>
					<Button asChild>
						<Link to="/subscribe">
							Get emails
						</Link>
					</Button>
				</div>
			</Grid>
		</header>
	);
}
