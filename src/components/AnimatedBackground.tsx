"use client";

import React, { useMemo } from "react";
import { usePathname } from "next/navigation";
import { InteractiveGridCanvas } from "@/components/InteractiveGridCanvas";

interface Particle {
  id: number;
  size: number;
  left: number;
  top: number;
  duration: number;
  delay: number;
  color: string;
}

/**
 * AnimatedBackground
 * Integrates Option E: Premium Interactive Cursor-Reactive Grid Background across HostelCare.
 * Combines three cohesive effects:
 * 1. Interactive glowing grid (dominant effect with individual reactive cells & illuminated intersections).
 * 2. Smooth cursor-following radial spotlight with interpolation.
 * 3. Subtle expanding circular ripples spreading gently on cursor movement.
 *
 * Page-wise intensity is dynamically tailored:
 * - Landing Page: Strongest (1.0)
 * - Student Login: Prominent (0.9)
 * - Authority Login: Medium-strength (0.75)
 * - Student Dashboard: Subtle-to-medium (0.65)
 * - Warden Dashboard: Subtle (0.55)
 * - Maintenance Dashboard: Subtle-to-medium (0.65)
 * - Help & FAQs / Directory: Very subtle (0.45)
 */
export function AnimatedBackground() {
  const pathname = usePathname() || "/";

  // Route identification for tailored effect intensity
  const isLanding = pathname === "/";
  const isStudentLogin = pathname === "/login";
  const isStaffLogin = pathname === "/staff-login";
  const isStudentDashboard = pathname === "/student/dashboard";
  const isStudentSection = pathname.startsWith("/student");
  const isWardenSection = pathname.startsWith("/warden");
  const isTechnicianSection = pathname.startsWith("/technician");
  const isFaq = pathname === "/faq";
  const isDirectory = pathname === "/directory";

  // Page-wise grid intensity per requirements table
  let gridIntensity = 0.65;
  if (isLanding) {
    gridIntensity = 1.0;
  } else if (isStudentLogin) {
    gridIntensity = 0.9;
  } else if (isStaffLogin) {
    gridIntensity = 0.75;
  } else if (isStudentDashboard) {
    gridIntensity = 0.65;
  } else if (isWardenSection) {
    gridIntensity = 0.55;
  } else if (isTechnicianSection) {
    gridIntensity = 0.65;
  } else if (isFaq || isDirectory) {
    gridIntensity = 0.45;
  }

  // Supporting ambient orbs configuration
  const showOrbs =
    isStudentLogin ||
    isStaffLogin ||
    isStudentSection ||
    isTechnicianSection ||
    isFaq ||
    isDirectory ||
    isLanding;

  // Floating particles density
  const showParticles = isStudentLogin || isStudentDashboard || isTechnicianSection;
  const particleCount = isStudentLogin ? 18 : isTechnicianSection ? 14 : 10;

  // Deterministic floating particles for hydration safety
  const particles: Particle[] = useMemo(() => {
    if (!showParticles) return [];

    const colors = [
      "rgba(249, 115, 22, 0.4)",
      "rgba(253, 186, 116, 0.45)",
      "rgba(234, 88, 12, 0.35)",
      "rgba(254, 215, 170, 0.35)",
    ];

    return Array.from({ length: particleCount }, (_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const rnd1 = seed / 233280;
      const rnd2 = ((seed * 2) % 233280) / 233280;
      const rnd3 = ((seed * 3) % 233280) / 233280;

      return {
        id: i,
        size: Math.floor(rnd1 * 3) + 3,
        left: Math.floor(rnd2 * 94) + 3,
        top: Math.floor(rnd3 * 88) + 6,
        duration: Math.floor(rnd1 * 8) + 14,
        delay: Math.floor(rnd2 * 8),
        color: colors[i % colors.length],
      };
    });
  }, [showParticles, particleCount]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none transition-opacity duration-700"
    >
      {/* 1. SUPPORTING AMBIENT LAYER: Soft Gradient Orbs for Warm Depth (Placed behind the grid) */}
      {showOrbs && (
        <>
          {/* Light Mode Gradient Orbs */}
          <div className="dark:hidden absolute inset-0 pointer-events-none">
            <div className="absolute -top-[14%] -left-[12%] w-[520px] h-[520px] md:w-[780px] md:h-[780px] rounded-full bg-gradient-to-br from-[#FED7AA]/45 via-[#FDBA74]/25 to-transparent blur-[100px] animate-mesh-1 animate-orb-breathe" />
            <div className="absolute top-[26%] -right-[14%] w-[480px] h-[480px] md:w-[720px] md:h-[720px] rounded-full bg-gradient-to-bl from-[#FFEDD5]/50 via-[#FED7AA]/30 to-transparent blur-[115px] animate-mesh-2" />
            <div className="absolute -bottom-[16%] left-[18%] w-[540px] h-[540px] md:w-[800px] md:h-[800px] rounded-full bg-gradient-to-tr from-[#FFF1E6]/60 via-[#FED7AA]/25 to-transparent blur-[105px] animate-mesh-3" />
          </div>

          {/* Dark Mode Gradient Orbs */}
          <div className="hidden dark:block absolute inset-0 pointer-events-none">
            <div className="absolute -top-[14%] -left-[12%] w-[520px] h-[520px] md:w-[780px] md:h-[780px] rounded-full bg-gradient-to-br from-[#F97316]/18 via-[#EA580C]/10 to-transparent blur-[110px] animate-mesh-1 animate-orb-breathe" />
            <div className="absolute top-[26%] -right-[14%] w-[480px] h-[480px] md:w-[720px] md:h-[720px] rounded-full bg-gradient-to-bl from-[#EA580C]/14 via-[#FDBA74]/8 to-transparent blur-[120px] animate-mesh-2" />
            <div className="absolute -bottom-[16%] left-[18%] w-[540px] h-[540px] md:w-[800px] md:h-[800px] rounded-full bg-gradient-to-tr from-[#F97316]/12 via-[#C2410C]/6 to-transparent blur-[110px] animate-mesh-3" />
          </div>
        </>
      )}

      {/* 2. DOMINANT EFFECT: Interactive Cursor-Reactive Digital Grid Canvas (Rendered crisp on top of ambient orbs) */}
      <InteractiveGridCanvas
        intensity={gridIntensity}
        gridSpacing={40}
        spotlightRadius={160}
        glowRadius={135}
      />

      {/* 3. Floating Ambient Particles */}
      {showParticles && (
        <div className="absolute inset-0 pointer-events-none">
          {particles.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full blur-[0.4px]"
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
      )}
    </div>
  );
}
