import { profile } from "../lib/profile";

export function OfflineNotice() {
	return (
		<section className="card">
			<h2>Projects and articles are offline</h2>
			<p>The server that stores them is not answering right now. It usually comes back within a few minutes.</p>
			<p>
				Until then, you can <a href={profile.github}>see my code on GitHub</a> or <a href={`mailto:${profile.email}`}>send me an email</a>.
			</p>
		</section>
	);
}
