import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

// Square-cornered buttons, as on the marketing site. Lime is reserved for the
// one primary action per screen.
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 active:translate-y-px cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-lime text-lime-ink font-semibold hover:bg-lime-hover",
        secondary: "bg-bg3 text-ink border border-line2 hover:border-ink3",
        ghost: "text-ink2 hover:text-ink hover:bg-bg3",
        danger: "border border-red/40 text-red hover:bg-red/10",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-5 text-[15px]",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
