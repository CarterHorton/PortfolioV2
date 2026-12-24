import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profile } from "../lib/profile";
import { Panel } from "./grid";

export function OfflineNotice({ beside = false }: { beside?: boolean }) {
	return (
		<Panel lg={beside ? 4 : 8} tall={beside}>
			<Card>
				<CardHeader>
					<CardTitle>
						<h2>Projects and articles are offline</h2>
					</CardTitle>
				</CardHeader>
				<CardContent className="grid gap-3">
					<p>The server that stores them is not answering right now. It usually comes back within a few minutes.</p>
					<p>
						Until then, you can <a href={profile.github}>see my code on GitHub</a> or <a href={`mailto:${profile.email}`}>send me an email</a>.
					</p>
				</CardContent>
			</Card>
		</Panel>
	);
}
