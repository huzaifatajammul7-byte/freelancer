import React from 'react';
import { motion } from 'motion/react';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function FadeInView({
  children,
  delay = 0,
  y = 16,
  className = '',
  onMount = false,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  onMount?: boolean;
}) {
  if (onMount) {
    return (
      <motion.div
        initial={{ opacity: 0, y }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: EASE_OUT, delay }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.42, ease: EASE_OUT, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.065,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.38,
      ease: EASE_OUT,
    },
  },
};

export function StaggerGrid({
  children,
  className = '',
  onMount = false,
}: {
  children: React.ReactNode;
  className?: string;
  onMount?: boolean;
}) {
  if (onMount) {
    return (
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerCard({
  children,
  className = '',
  hoverLift = false,
}: {
  children: React.ReactNode;
  className?: string;
  hoverLift?: boolean;
}) {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={hoverLift ? { y: -4 } : undefined}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedProgressBar({
  percent,
  tone = 'purple',
  heightClass = 'h-2',
  label,
}: {
  percent: number;
  tone?: 'purple' | 'emerald' | 'amber';
  heightClass?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const barColor =
    tone === 'emerald'
      ? 'bg-emerald-600'
      : tone === 'amber'
        ? 'bg-amber-500'
        : 'bg-purple-700';

  return (
    <div
      className={`w-full ${heightClass} rounded-full bg-neutral-100 overflow-hidden`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${clamped}%`}
    >
      <motion.div
        initial={{ width: 0 }}
        whileInView={{ width: `${clamped}%` }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.65, ease: EASE_OUT }}
        className={`h-full rounded-full ${barColor}`}
      />
    </div>
  );
}
