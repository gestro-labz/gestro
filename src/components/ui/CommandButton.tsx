import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-accent-orbital text-accent-orbital-fg hover:opacity-90 border border-transparent shadow-sm",
  secondary:
    "bg-surface-elevated text-text-primary border border-border-subtle hover:border-accent-orbital/60",
  ghost:
    "bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-elevated border border-transparent",
};

const BASE_CLASSES =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

interface CommandButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  children: ReactNode;
}

export function CommandButton({
  variant = "primary",
  className = "",
  type = "button",
  children,
  ...props
}: CommandButtonProps) {
  return (
    <button
      type={type}
      className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface CommandLinkProps {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}

export function CommandLink({
  href,
  variant = "primary",
  className = "",
  children,
}: CommandLinkProps) {
  return (
    <Link
      href={href}
      className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}
