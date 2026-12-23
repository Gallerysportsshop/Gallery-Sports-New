import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SELVO_EASE } from './CmsMotionPrimitives';

export interface CmsAccordionBadge {
  label: string;
  tone?: 'green' | 'amber' | 'neutral' | 'blue';
}

interface CmsAccordionCardProps {
  id: string;
  icon: ReactNode;
  iconClassName?: string;
  title: string;
  summary: string;
  badges?: CmsAccordionBadge[];
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
  testId?: string;
}

const BADGE_CLASSES: Record<NonNullable<CmsAccordionBadge['tone']>, string> = {
  green: 'bg-[#D1F7C4] border-[#A7E6BE] text-[#008060]',
  amber: 'bg-[#FFF5D6] border-[#F6D58E] text-[#8A5A00]',
  blue: 'bg-[#EBF3FE] border-[#C6DDFD] text-[#005BD3]',
  neutral: 'bg-[#F5F5F5] border-[#E3E3E3] text-[#4A4A4A]',
};

export function CmsAccordionCard({
  id,
  icon,
  iconClassName = 'bg-[#F5F5F5] border-[#E3E3E3] text-[#1A1A1A]',
  title,
  summary,
  badges = [],
  isOpen,
  onToggle,
  children,
  testId,
}: CmsAccordionCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const panelId = `cms-accordion-panel-${id}`;

  return (
    <section
      data-testid={testId ?? `cms-accordion-${id}`}
      className="rounded-[12px] border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden transition-colors hover:border-gray-300"
    >
      <button
        type="button"
        data-testid={`cms-accordion-toggle-${id}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#FAFAFA] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#005BD3]"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span
            className={`w-9 h-9 rounded-[9px] border flex items-center justify-center shrink-0 ${iconClassName}`}
          >
            {icon}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-semibold tracking-[-0.01em] text-[#1A1A1A]">
                {title}
              </span>
              {badges.map((badge, idx) => (
                <span
                  key={`${badge.label}-${idx}`}
                  className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                    BADGE_CLASSES[badge.tone ?? 'neutral']
                  }`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
            <p className="mt-0.5 text-[12px] text-[#616161] truncate">{summary}</p>
          </div>
        </div>

        <span
          className={`w-7 h-7 rounded-full border border-transparent flex items-center justify-center shrink-0 text-[#4A4A4A] transition-all duration-200 ${
            isOpen ? 'bg-[#F1F1F1] text-[#1A1A1A] rotate-180' : 'rotate-0'
          }`}
          aria-hidden="true"
        >
          <ChevronDown className="w-4 h-4" />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={panelId}
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: SELVO_EASE }
            }
            className="overflow-hidden border-t border-gray-200"
          >
            <div className="p-4 sm:p-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
