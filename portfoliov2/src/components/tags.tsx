import { Badge } from "@/components/ui/badge";

export function Tags({ names, label }: { names: string[]; label: string }) {
	return (
		<ul className="flex flex-wrap gap-2" aria-label={label}>
			{names.map((name) => (
				<li key={name}>
					<Badge variant="secondary">{name}</Badge>
				</li>
			))}
		</ul>
	);
}
