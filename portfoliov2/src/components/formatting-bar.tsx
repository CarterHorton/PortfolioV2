import { Toolbar } from "radix-ui";
import { Button } from "@/components/ui/button";
import { groups } from "../lib/formatting-tools";
import type { Format } from "../lib/markdown-format";

export function FormattingBar({ onFormat, children }: { onFormat: (format: Format) => void; children?: React.ReactNode }) {
	return (
		<div className="formatting-bar">
			<Toolbar.Root className="contents" aria-label="Formatting">
				{groups.map((tools) => (
					<div key={tools[0].name} className="flex">
						{tools.map(({ name, icon: Icon, format, key }) => (
							<Toolbar.Button key={name} asChild>
								<Button
									type="button"
									variant="ghost"
									size="icon-lg"
									aria-label={name}
									aria-keyshortcuts={key && `Control+${key}`}
									title={key ? `${name} (Ctrl+${key})` : name}
									onClick={() => onFormat(format)}
								>
									<Icon aria-hidden="true" />
								</Button>
							</Toolbar.Button>
						))}
					</div>
				))}
			</Toolbar.Root>
			{children}
		</div>
	);
}
