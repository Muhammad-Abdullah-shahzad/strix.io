"use client";

import { useEffect } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";

/** A number that counts up to its value (and jumps there with reduced motion). */
export function Count({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const spring = useSpring(0, { stiffness: 70, damping: 20 });
  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [spring, value, reduce]);
  const text = useTransform(spring, (v) => String(Math.round(v)));
  return <motion.span className="tabular-nums">{text}</motion.span>;
}
