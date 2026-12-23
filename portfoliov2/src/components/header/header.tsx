import { Link } from "react-router";
import { profile } from "../../lib/profile";
import { Grid } from "../grid";

export function Header() {
	return (
		<header className="site-header">
			<Grid>
				<div className="header-row">
					<Link className="wordmark" to="/">
						{profile.name}
					</Link>
				</div>
			</Grid>
		</header>
	);
}
