import { Cell } from "../components/grid";
import { Grid } from "../components/grid";
import { Header } from "../components/header/header";

export default function Home() {
	return (
		<>
			<Grid>
				<Cell>
					<Header />
				</Cell>
			</Grid>
		</>
	);
}

