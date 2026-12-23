const dateFormat = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const relativeFormat = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
const DAY = 24 * 60 * 60 * 1000;

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

export function formatAge(iso: string, now: number): string {
	const days = Math.max(0, Math.floor((now - Date.parse(iso)) / DAY));
	if (days < 14) return relativeFormat.format(-days, "day");
	if (days < 60) return relativeFormat.format(-Math.floor(days / 7), "week");
	if (days < 730) return relativeFormat.format(-Math.floor(days / 30), "month");
	return relativeFormat.format(-Math.floor(days / 365), "year");
}
