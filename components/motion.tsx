"use client";

import { animate, motion, MotionConfig, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const rise = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const } },
};

/** Root motion settings: honor the OS reduced-motion setting everywhere (transforms off, fades kept short). */
export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Children marked with <RevealItem> fade up in sequence, 40ms apart. */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={rise}>
      {children}
    </motion.div>
  );
}

/** Card with a small hover lift. */
export function Lift({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={cn("h-full", className)}
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up to `text`'s number once in view; the final text is server-rendered, so no layout shift. */
export function CountUp({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    const match = /^(-?)([\d,]*\.?\d+)(.*)$/.exec(text);
    if (!match || !inView || reduce) return;
    const [, sign, digits, suffix] = match;
    const target = Number(digits.replace(/,/g, ""));
    const decimals = digits.includes(".") ? digits.split(".")[1].length : 0;
    const grouped = digits.includes(",");
    const controls = animate(0, target, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        const n = grouped
          ? Math.round(v).toLocaleString("en-US")
          : v.toFixed(decimals);
        setDisplay(`${sign}${n}${suffix}`);
      },
    });
    return () => controls.stop();
  }, [inView, reduce, text]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}
