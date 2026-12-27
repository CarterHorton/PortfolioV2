import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { CheckField } from "./field";

type EmailChoicesProps = { projects: { id: number; title: string }[]; articles: boolean; followed: number[] };

export function EmailChoices({ projects, articles, followed }: EmailChoicesProps) {
	return (
		<FieldSet>
			<FieldLegend variant="label">Send me</FieldLegend>
			<FieldGroup className="gap-0">
				<CheckField id="articles" name="articles" label="New articles" defaultChecked={articles} />
				{projects.map((project) => (
					<CheckField
						key={project.id}
						id={`project-${project.id}`}
						name="project"
						value={project.id}
						label={`Journals from ${project.title}`}
						defaultChecked={followed.includes(project.id)}
					/>
				))}
			</FieldGroup>
		</FieldSet>
	);
}
