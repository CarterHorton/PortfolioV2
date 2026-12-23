import { useState } from "react";
import { useLocation, useNavigation } from "react-router";
import { animatesBetween } from "../lib/transition";

export function PageTransition() {
	const navigation = useNavigation();
	const location = useLocation();
	const [hasMoved, setHasMoved] = useState(false);
	const covering = navigation.state === "loading" && animatesBetween(location.pathname, navigation.location.pathname);
	if (covering && !hasMoved) setHasMoved(true);

	return (
		<div className="transition" data-phase={covering ? "cover" : hasMoved ? "reveal" : "idle"}>
			<div className="transition-panel" aria-hidden="true">
				<div className="transition-lines" />
				<svg className="transition-triangle" viewBox="0 0 100 100">
					<polygon points="50,10 84.64,70 15.36,70" />
				</svg>
			</div>
			<p className="transition-status" role="status">
				{covering ? "Loading…" : ""}
			</p>
		</div>
	);
}
