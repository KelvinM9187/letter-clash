"use client";
import { motion, type HTMLMotionProps } from "framer-motion";
import { forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "success" | "danger";
type Size = "md" | "lg" | "xl";

interface Props extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

const variants: Record<Variant, string> = {
  primary:
    "btn-primary-bg text-white shadow-[0_10px_40px_-10px_rgba(139,92,246,0.9),inset_0_1px_0_rgba(255,255,255,0.35)] border border-white/20",
  success:
    "bg-[linear-gradient(135deg,#34f5c5,#22d3ee_60%,#3b82f6)] text-ink-900 shadow-[0_10px_40px_-10px_rgba(52,245,197,0.8),inset_0_1px_0_rgba(255,255,255,0.5)] border border-white/30",
  secondary: "bg-white/10 text-white border border-white/15 hover:bg-white/15",
  ghost: "bg-transparent text-white/70 hover:text-white hover:bg-white/5 border border-transparent",
  danger: "bg-rose-500/15 text-rose-200 border border-rose-400/30 hover:bg-rose-500/25",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-4 text-sm rounded-xl gap-2",
  lg: "h-14 px-6 text-base rounded-2xl gap-2.5",
  xl: "h-16 px-8 text-lg rounded-2xl gap-3 tracking-wide",
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "lg", loading, icon, className = "", children, disabled, ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      whileHover={disabled || loading ? undefined : { y: -1 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      disabled={disabled || loading}
      className={`relative inline-flex select-none items-center justify-center font-bold uppercase transition-[background,opacity,box-shadow] duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </motion.button>
  );
});
