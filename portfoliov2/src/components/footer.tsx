import { Link } from "react-router";
import { profile } from "../lib/profile";
import { Grid, Panel } from "./grid";

export function Footer() {
	return (
		<footer>
			<Grid>
				<Panel lg={6}>
					<div className="footer-row">
						<a href={`mailto:${profile.email}`}>{profile.email}</a>
						<a href={profile.github}>GitHub</a>
						<Link to="/subscribe">Get emails</Link>
						<a href="/llms.txt">llms.txt</a>
					</div>
				</Panel>
			</Grid>
		</footer>
	);
}
