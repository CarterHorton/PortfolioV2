import { Cell, Grid } from "../grid"
import './header.css'


export function Header() {
	return (
		<header className="header">
			<Grid>
				<Cell sm={3} md={3} lg={3}>
					<h1>Carter Horton </h1>
				</Cell>
				<Cell sm={1} md={3} lg={6}>
					<div className="navigation">
						<h3>
							Projects
						</h3>
						<h3>
							Articles
						</h3>
					</div>
				</Cell>
			</Grid>
		</header>
	)
}


