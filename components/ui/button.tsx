import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] border border-transparent font-medium outline-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Disabled reads as plainly inactive (grey) instead of a washed-out version of the accent.
        primary:
          "btn-glow bg-accent text-on-accent hover:brightness-105 disabled:bg-sage disabled:bg-none disabled:text-muted disabled:opacity-100 disabled:shadow-none",
        ink: "bg-ink text-paper hover:opacity-90",
        outline: "border-line bg-surface text-ink hover:border-[color-mix(in_oklab,var(--ink)_28%,var(--line))] hover:bg-sage",
        ghost: "text-ink hover:bg-sage",
        quiet: "text-muted hover:bg-sage hover:text-ink",
        danger: "text-live hover:bg-live/10",
      },
      size: {
        sm: "h-8 px-3 text-[0.8125rem]",
        md: "h-9 px-4 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "size-9",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  }
);

export function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
