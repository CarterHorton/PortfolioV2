type FieldProps = { label: string; name: string; hint?: string; error?: string; children?: React.ReactNode } & React.ComponentProps<"input">;

export function Field({ label, name, hint, error, children, ...input }: FieldProps) {
	const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
	return (
		<div className="field">
			<label htmlFor={name}>{label}</label>
			{children ?? <input id={name} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />}
			{hint && !error && (
				<p className="hint" id={`${name}-hint`}>
					{hint}
				</p>
			)}
			{error && (
				<p className="error" id={`${name}-error`}>
					{error}
				</p>
			)}
		</div>
	);
}

export function Notice({ result }: { result?: { error?: string; message?: string } }) {
	const text = result?.error ?? result?.message;
	return (
		<p className={result?.error ? "error" : "notice"} role="status">
			{text}
		</p>
	);
}
