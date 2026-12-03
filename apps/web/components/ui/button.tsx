import { Slot } from "@radix-ui/react-slot";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger";
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { asChild = false, variant = "primary", className, ...props },
  ref,
) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      data-variant={variant}
      className={twMerge(clsx("button", className))}
      ref={ref}
      {...props}
    />
  );
});
