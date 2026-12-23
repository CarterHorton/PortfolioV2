import { cn } from "cn";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type ConfirmButtonProps = {
	children: string;
	label?: string;
	title: string;
	description: string;
	destructive?: boolean;
	disabled?: boolean;
	className?: string;
	onConfirm: () => void;
};

export function ConfirmButton({ children, label, title, description, destructive = false, disabled, className, onConfirm }: ConfirmButtonProps) {
	return (
		<AlertDialog>
			<AlertDialogTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className={cn(destructive && "text-destructive hover:text-destructive", className)}
					aria-label={label}
					disabled={disabled}
				>
					{children}
				</Button>
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>Cancel</AlertDialogCancel>
					<AlertDialogAction variant={destructive ? "destructive" : "default"} onClick={onConfirm}>
						{children}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
