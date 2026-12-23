import { Cell, Grid } from "../components/grid";
import { profile } from "../lib/profile";
import { person, seo } from "../lib/seo";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () =>
	seo({ description: `${profile.name}: ${profile.role}. ${profile.intro}`, path: "/", jsonLd: person });

export default function Home() {
	return (
		<Grid>
			<section className="hero">
				<h1>{profile.role}</h1>
				<p>{profile.intro}</p>
			</section>
			<Cell sm={4} md={8} lg={8}>
				<section className="prose-block">
					<h2>A little about me</h2>
					{profile.about.map((paragraph) => (
						<p key={paragraph}>{paragraph}</p>
					))}
				</section>
			</Cell>
		</Grid>
	);
}
