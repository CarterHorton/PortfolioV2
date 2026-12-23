import { CheckIcon, CircleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type FormFieldProps = { label: string; name: string; hint?: string; error?: string; children?: React.ReactNode } & React.ComponentProps<"input">;

export function FormField({ label, name, hint, error, children, ...input }: FormFieldProps) {
	const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
	return (
		<Field data-invalid={error ? true : undefined}>
			<FieldLabel htmlFor={name}>{label}</FieldLabel>
			{children ?? <Input id={name} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />}
			{hint && !error && <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>}
			{error && <FieldError id={`${name}-error`}>{error}</FieldError>}
		</Field>
	);
}

export function CheckField({ label, id, ...input }: { label: string; id: string } & Omit<React.ComponentProps<"input">, "type">) {
	return (
		<Field orientation="horizontal" className="min-h-9">
			<Checkbox id={id} {...input} />
			<FieldLabel htmlFor={id} className="cursor-pointer font-normal">
				{label}
			</FieldLabel>
		</Field>
	);
}

/** Always on the page, even when empty, because screen readers only announce changes to a region they already know. */
export function Notice({ result }: { result?: { error?: string; message?: string } }) {
	const text = result?.error ?? result?.message;
	return (
		<div role="status" className="w-full empty:hidden">
			{text && (
				<Alert role={undefined} variant={result?.error ? "destructive" : "default"}>
					{result?.error ? <CircleAlertIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />}
					<AlertDescription>{text}</AlertDescription>
				</Alert>
			)}
		</div>
	);
}
