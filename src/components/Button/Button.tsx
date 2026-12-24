import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import styles from "./Button.module.css";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "dangerOutline"
  | "ghostDanger"
  | "iconClose"
  | "iconDanger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  isLoading?: boolean;
  leftIcon?: ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      type = "button",
      variant = "primary",
      size = "md",
      fullWidth = false,
      isLoading = false,
      disabled,
      leftIcon,
      className,
      children,
      ...rest
    },
    ref
  ) {
    const isIconOnly = variant === "iconClose" || variant === "iconDanger";

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={clsx(
          styles.button,
          styles[variant],
          !isIconOnly && SIZE_CLASSES[size],
          fullWidth && styles.fullWidth,
          className
        )}
        {...rest}
      >
        {isLoading ? (
          <Loader2
            size={size === "sm" ? 14 : 17}
            strokeWidth={2.2}
            className={styles.spinner}
            aria-hidden="true"
          />
        ) : (
          leftIcon
        )}
        {children}
      </button>
    );
  }
);
