import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] border border-transparent font-medium outline-none transition-[scale,opacity,background-color,border-color,color] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hit",
  {
    variants: {
      variant: {
        // Ink on light grounds, mint on dark (the tokens decide). Disabled reads as plainly inactive.
        primary:
          "bg-primary text-on-primary hover:opacity-90 disabled:bg-sage disabled:text-muted disabled:opacity-100",
        ink: "bg-ink text-paper hover:opacity-90",
        outline: "border-line bg-surface text-ink hover:border-[color-mix(in_oklab,var(--ink)_35%,var(--line))] hover:bg-sage",
        ghost: "text-ink hover:bg-sage",
        quiet: "text-muted hover:bg-sage hover:text-ink",
        danger: "text-live hover:bg-live-soft",
      },
      size: {
        sm: "h-8 px-3 text-[0.8125rem]",
        md: "h-9 px-4 text-sm",
        lg: "h-12 px-6 text-base font-semibold",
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
