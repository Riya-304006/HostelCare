"use client";

import React, { useMemo } from "react";

interface Particle {
  id: number;
  size: number;
  left: number;
  top: number;
  duration: number;
  delay: number;
  color: string;
}

export function FloatingParticles({ count = 18 }: { count?: number }) {
  // Deterministic set of particles for hydration stability
  const particles: Particle[] = useMemo(() => {
    const colors = [
      "rgba(249, 115, 22, 0.45)",  // burnt orange
      "rgba(253, 186, 116, 0.5)",  // soft amber
      "rgba(234, 88, 12, 0.35)",   // deep orange
      "rgba(254, 215, 170, 0.4)",  // warm peach
    ];

    return Array.from({ length: count }, (_, i) => {
      // Semi-random seeded values
      const seed = (i * 9301 + 49297) % 233280;
      const rnd1 = (seed / 233280);
      const rnd2 = ((seed * 2) % 233280) / 233280;
      const rnd3 = ((seed * 3) % 233280) / 233280;

      return {
        id: i,
        size: Math.floor(rnd1 * 4) + 3, // 3px - 7px
        left: Math.floor(rnd2 * 96) + 2, // 2% - 98%
        top: Math.floor(rnd3 * 90) + 5,  // 5% - 95%
        duration: Math.floor(rnd1 * 8) + 14, // 14s - 22s
        delay: Math.floor(rnd2 * 10),    // 0s - 10s
        color: colors[i % colors.length],
      };
    });
  }, [count]);

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none overflow-hidden select-none -z-1"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute rounded-full blur-[0.5px]"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            left: `${p.left}%`,
            top: `${p.top}%`,
            backgroundColor: p.color,
            boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
            animation: `particleDrift ${p.duration}s ease-in-out infinite`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
