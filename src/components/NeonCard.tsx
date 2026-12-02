"use client";

import React from "react";

interface NeonCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  rounded?: "xl" | "2xl";
  as?: React.ElementType;
}

/**
 * NeonCard
 * Renders an interactive card featuring a rotating neon border highlight in Charcoal & Burnt Orange.
 * When hovered:
 * - A bright orange/amber light streak continuously circulates around the perimeter.
 * - The card interior, text, icons, and buttons remain completely stationary and interactive.
 * - Emits a soft burnt-orange neon glow.
 * - When cursor leaves, resets smoothly.
 * Supports prefers-reduced-motion with static high-contrast burnt orange highlight.
 */
export function NeonCard({
  children,
  className = "",
  rounded = "2xl",
  as: Component = "div",
  ...props
}: NeonCardProps) {
  const roundedClass = rounded === "xl" ? "neon-border-card-xl" : "";

  return (
    <Component
      className={`neon-border-card ${roundedClass} ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
