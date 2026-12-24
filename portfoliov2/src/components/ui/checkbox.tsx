import * as React from "react"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"

/** A native input, unlike the stock shadcn one, so forms work before scripts load. */
function Checkbox({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <span className="relative inline-flex size-5 shrink-0">
      <input
        type="checkbox"
        data-slot="checkbox"
        className={cn(
          "peer size-5 cursor-pointer appearance-none rounded-sm border border-input bg-transparent transition-colors outline-none checked:border-primary checked:bg-primary focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-background dark:checked:bg-primary",
          className
        )}
        {...props}
      />
      <CheckIcon
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto size-4 text-primary-foreground opacity-0 peer-checked:opacity-100"
      />
    </span>
  )
}

export { Checkbox }
