"use client";

import React, { useEffect, useRef } from "react";

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  maxAlpha: number;
}

interface InteractiveGridCanvasProps {
  intensity?: number; // 0 to 1
  gridSpacing?: number; // default 40px
  spotlightRadius?: number; // default 160px
  glowRadius?: number; // default 135px
}

/**
 * InteractiveGridCanvas
 * High-performance, GPU-accelerated HTML5 Canvas background implementing:
 * 1. Base digital square grid (Charcoal-grey in dark mode, warm pale-peach in light mode).
 * 2. Interactive glowing grid: Individual cells illuminate in burnt orange (#F97316/#EA580C)
 *    and intersections glow with amber crosshairs as the cursor moves across.
 * 3. Smooth cursor-following radial spotlight with interpolation.
 * 4. Subtle expanding circular ripples spreading gently on cursor movement.
 *
 * Designed with zero DOM bloat, zero React re-renders on mousemove,
 * pointer-events: none, and full support for dark/light themes and reduced motion.
 */
export function InteractiveGridCanvas({
  intensity = 0.65,
  gridSpacing = 40,
  spotlightRadius = 160,
  glowRadius = 135,
}: InteractiveGridCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    // Check reduced motion preference
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let animationFrameId: number;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Cursor position and interpolation
    const cursor = {
      targetX: -1000,
      targetY: -1000,
      currentX: -1000,
      currentY: -1000,
      isHovering: false,
      hoverAlpha: 0,
      lastRippleX: -1000,
      lastRippleY: -1000,
      lastRippleTime: 0,
    };

    // Expanding ripples list (max 3 at a time)
    const ripples: Ripple[] = [];

    // Theme tracking
    let isDark = document.documentElement.classList.contains("dark");
    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    // Resize handler
    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    window.addEventListener("resize", handleResize, { passive: true });

    // Pointer and mouse event listeners
    const handlePointerMove = (e: PointerEvent | MouseEvent) => {
      if (prefersReducedMotion) return;

      cursor.targetX = e.clientX;
      cursor.targetY = e.clientY;

      if (!cursor.isHovering) {
        cursor.isHovering = true;
        cursor.currentX = e.clientX;
        cursor.currentY = e.clientY;
      }

      // Generate subtle ripple if moved sufficient distance and throttled interval
      const now = performance.now();
      const distFromLastRipple = Math.hypot(
        e.clientX - cursor.lastRippleX,
        e.clientY - cursor.lastRippleY
      );

      if (distFromLastRipple > 70 && now - cursor.lastRippleTime > 280 && ripples.length < 3) {
        ripples.push({
          x: e.clientX,
          y: e.clientY,
          radius: 8,
          maxRadius: 165,
          alpha: 0.55,
          maxAlpha: 0.55,
        });
        cursor.lastRippleX = e.clientX;
        cursor.lastRippleY = e.clientY;
        cursor.lastRippleTime = now;
      }
    };

    const handlePointerLeave = () => {
      cursor.isHovering = false;
    };

    if (!prefersReducedMotion) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      window.addEventListener("pointerleave", handlePointerLeave, { passive: true });
      window.addEventListener("mousemove", handlePointerMove, { passive: true });
    }

    // Main render loop
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Interpolate cursor movement for smooth glide
      if (cursor.isHovering) {
        cursor.currentX += (cursor.targetX - cursor.currentX) * 0.14;
        cursor.currentY += (cursor.targetY - cursor.currentY) * 0.14;
        cursor.hoverAlpha += (1 - cursor.hoverAlpha) * 0.1;
      } else {
        cursor.hoverAlpha += (0 - cursor.hoverAlpha) * 0.06;
      }

      const effIntensity = intensity * (prefersReducedMotion ? 0.3 : 1);
      const activeAlpha = cursor.hoverAlpha * effIntensity;

      // 1. Draw Base Square Grid (charcoal-grey in dark mode, warm peach in light mode)
      ctx.beginPath();
      ctx.lineWidth = 1;
      ctx.strokeStyle = isDark
        ? "rgba(255, 255, 255, 0.085)"
        : "rgba(160, 110, 90, 0.16)";

      // Vertical lines
      for (let x = 0; x <= width; x += gridSpacing) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }

      // Horizontal lines
      for (let y = 0; y <= height; y += gridSpacing) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();

      // 2. Interactive Glowing Grid Cells, Intersections & Spotlight
      if (activeAlpha > 0.01 && !prefersReducedMotion) {
        const curX = cursor.currentX;
        const curY = cursor.currentY;

        // A. Cursor-Following Radial Spotlight
        const spotRadius = spotlightRadius;
        const spotGrad = ctx.createRadialGradient(curX, curY, 0, curX, curY, spotRadius);
        if (isDark) {
          spotGrad.addColorStop(0, `rgba(249, 115, 22, ${0.18 * activeAlpha})`);
          spotGrad.addColorStop(0.35, `rgba(253, 186, 116, ${0.08 * activeAlpha})`);
          spotGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        } else {
          spotGrad.addColorStop(0, `rgba(234, 88, 12, ${0.12 * activeAlpha})`);
          spotGrad.addColorStop(0.35, `rgba(253, 186, 116, ${0.06 * activeAlpha})`);
          spotGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        }

        ctx.fillStyle = spotGrad;
        ctx.beginPath();
        ctx.arc(curX, curY, spotRadius, 0, Math.PI * 2);
        ctx.fill();

        // B. Interactive Grid Cells Illumination (Active cells react individually)
        const minCol = Math.max(0, Math.floor((curX - glowRadius) / gridSpacing));
        const maxCol = Math.min(Math.floor(width / gridSpacing), Math.floor((curX + glowRadius) / gridSpacing));
        const minRow = Math.max(0, Math.floor((curY - glowRadius) / gridSpacing));
        const maxRow = Math.min(Math.floor(height / gridSpacing), Math.floor((curY + glowRadius) / gridSpacing));

        for (let col = minCol; col <= maxCol; col++) {
          for (let row = minRow; row <= maxRow; row++) {
            const cellCenterX = col * gridSpacing + gridSpacing / 2;
            const cellCenterY = row * gridSpacing + gridSpacing / 2;
            const dist = Math.hypot(cellCenterX - curX, cellCenterY - curY);

            if (dist < glowRadius) {
              // Non-linear falloff for natural distance-based illumination
              const normDist = 1 - dist / glowRadius;
              const cellFactor = Math.pow(normDist, 1.35) * activeAlpha;

              // Fill individual grid cell with burnt orange / amber illumination
              ctx.fillStyle = isDark
                ? `rgba(249, 115, 22, ${cellFactor * 0.35})`
                : `rgba(234, 88, 12, ${cellFactor * 0.22})`;
              ctx.fillRect(
                col * gridSpacing + 1,
                row * gridSpacing + 1,
                gridSpacing - 1,
                gridSpacing - 1
              );

              // Highlight illuminated cell borders
              ctx.strokeStyle = isDark
                ? `rgba(253, 186, 116, ${cellFactor * 0.75})`
                : `rgba(234, 88, 12, ${cellFactor * 0.55})`;
              ctx.lineWidth = 1;
              ctx.strokeRect(
                col * gridSpacing + 0.5,
                row * gridSpacing + 0.5,
                gridSpacing,
                gridSpacing
              );
            }
          }
        }

        // C. Bright Glowing Grid Intersections (High-tech digital crosshairs)
        const interRadius = glowRadius * 0.88;
        const minInterCol = Math.max(0, Math.floor((curX - interRadius) / gridSpacing));
        const maxInterCol = Math.min(Math.ceil(width / gridSpacing), Math.ceil((curX + interRadius) / gridSpacing));
        const minInterRow = Math.max(0, Math.floor((curY - interRadius) / gridSpacing));
        const maxInterRow = Math.min(Math.ceil(height / gridSpacing), Math.ceil((curY + interRadius) / gridSpacing));

        for (let col = minInterCol; col <= maxInterCol; col++) {
          for (let row = minInterRow; row <= maxInterRow; row++) {
            const ix = col * gridSpacing;
            const iy = row * gridSpacing;
            const distInter = Math.hypot(ix - curX, iy - curY);

            if (distInter < interRadius) {
              const interFactor = Math.pow(1 - distInter / interRadius, 1.4) * activeAlpha;
              const crossSize = 4.5;

              ctx.strokeStyle = isDark
                ? `rgba(253, 186, 116, ${interFactor * 0.95})`
                : `rgba(234, 88, 12, ${interFactor * 0.85})`;
              ctx.lineWidth = 1.25;

              ctx.beginPath();
              ctx.moveTo(ix - crossSize, iy);
              ctx.lineTo(ix + crossSize, iy);
              ctx.moveTo(ix, iy - crossSize);
              ctx.lineTo(ix, iy + crossSize);
              ctx.stroke();

              // Central intersection luminous highlight point
              ctx.fillStyle = isDark
                ? `rgba(255, 241, 230, ${interFactor * 0.95})`
                : `rgba(234, 88, 12, ${interFactor * 0.90})`;
              ctx.fillRect(ix - 1, iy - 1, 2, 2);
            }
          }
        }
      }

      // 3. Subtle Expanding Circular Ripples
      if (ripples.length > 0 && !prefersReducedMotion) {
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.radius += (r.maxRadius - r.radius) * 0.055 + 1.2;
          const progress = r.radius / r.maxRadius;
          r.alpha = Math.max(0, (1 - progress) * r.maxAlpha * effIntensity);

          if (r.alpha > 0.01 && r.radius < r.maxRadius) {
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
            ctx.strokeStyle = isDark
              ? `rgba(249, 115, 22, ${r.alpha * 0.55})`
              : `rgba(234, 88, 12, ${r.alpha * 0.40})`;
            ctx.lineWidth = 1.25;
            ctx.stroke();
          } else {
            ripples.splice(i, 1);
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("mousemove", handlePointerMove);
      themeObserver.disconnect();
    };
  }, [intensity, gridSpacing, spotlightRadius, glowRadius]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none w-full h-full select-none"
    />
  );
}
