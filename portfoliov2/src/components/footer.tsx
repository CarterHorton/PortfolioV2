import { Link } from "react-router";
import { profile } from "../lib/profile";
import { Grid } from "./grid";

export function Footer() {
	return (
		<footer className="site-footer">
			<Grid>
				<div className="footer-row">
					<a href={`mailto:${profile.email}`}>{profile.email}</a>
					<a href={profile.github}>GitHub</a>
					<Link to="/subscribe">Get emails</Link>
				</div>
			</Grid>
		</footer>
	);
}
