"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Squad", match: (p: string) => p === "/" || p.startsWith("/player") || p.startsWith("/match") },
  { href: "/compare", label: "Compare", match: (p: string) => p.startsWith("/compare") },
];

export function NavLinks() {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  return (
    <nav aria-label="Main" className="flex items-center gap-1">
      {LINKS.map((link) => {
        const active = link.match(pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative px-2.5 py-2 text-sm font-medium transition-colors sm:px-3",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {link.label}
            {active && (
              <motion.span
                layoutId="nav-underline"
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }}
                className="absolute inset-x-2.5 -bottom-[9px] h-0.5 rounded-full bg-gradient-to-r from-boost to-boost-soft shadow-[0_0_12px] shadow-boost/70 sm:inset-x-3"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
