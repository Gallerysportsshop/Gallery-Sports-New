import { ArrowRight, BarChart2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { AnimatedCounter } from './AnimatedCounter';
import { MOTION_EASE_OUT, REVEAL_VIEWPORT, StaggerGroup, StaggerItem } from './ScrollReveal';

interface AboutImpactSectionProps {
  onNavigateToCoaches: () => void;
  onNavigateToTestimonials: () => void;
}

const TOTAL_BARS = 20;
const ACTIVE_BARS = 13;

export function AboutImpactSection({
  onNavigateToCoaches,
  onNavigateToTestimonials,
}: AboutImpactSectionProps) {
  const { content } = useCms();
  const { impact } = content;
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section id="about" className="w-full bg-white pt-4 md:pt-6 pb-20 md:pb-24 px-6 md:px-10">
      <div className="max-w-[1160px] mx-auto">
        {/* Big Editorial Statement with Cutout Player & Inline Pills */}
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.55, ease: MOTION_EASE_OUT }}
          className="max-w-[960px] mx-auto pt-8 sm:pt-11 text-center text-[30px] sm:text-[42px] lg:text-[52px] font-medium leading-[1.2] tracking-[-0.03em] text-[#0A0A0A]"
        >
          {impact.statementPart1}{' '}
          <span className="relative inline-block">
            <img
              src={impact.believeCutoutImage}
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute -top-[28px] sm:-top-[40px] lg:-top-[46px] left-[2px] sm:left-[6px] lg:left-[8px] w-[46px] sm:w-[62px] lg:w-[75px] h-auto z-10"
            />
            {impact.statementPart2.split(' ')[0]}
          </span>{' '}
          {impact.statementPart2.split(' ').slice(1).join(' ')}{' '}
          <span className="relative inline-block align-baseline mx-1 sm:mx-2 w-[78px] sm:w-[104px] lg:w-[124px] h-[32px] sm:h-[43px] lg:h-[51px]">
            <img
              src={impact.playerPillImage}
              alt="Athlete in performance sportswear"
              className="pointer-events-none select-none absolute -bottom-[2px] sm:-bottom-[3px] left-0 w-full h-auto"
            />
          </span>{' '}
          {impact.statementPart3}{' '}
          <img
            src={impact.racketPillImage}
            alt="Sports gear and match equipment"
            className="inline-block align-middle mx-1 sm:mx-2 w-[82px] sm:w-[108px] lg:w-[131px] h-[32px] sm:h-[42px] lg:h-[51px] object-cover rounded-full -translate-y-[2px] select-none"
          />{' '}
          {impact.statementPart4}
        </motion.h2>

        {/* 3-Card Bento Grid */}
        <div className="mt-14 md:mt-16 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Deep Navy OUR PEOPLE */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.5, ease: MOTION_EASE_OUT }}
            className="bg-[#01233E] text-white rounded-3xl p-7 flex flex-col justify-between min-h-[360px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1"
          >
            <div>
              <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[#FFFE54]">
                {impact.ourPeopleLabel}
              </p>
              <h4 className="mt-3 text-[23px] leading-[1.28] font-normal tracking-[-0.02em] text-white">
                {impact.ourPeopleTitle}
              </h4>
            </div>

            <div className="mt-10 flex items-end justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center -space-x-2.5 shrink-0">
                  {impact.peopleCardAvatars.map((avatarUrl, idx) => (
                    <img
                      key={idx}
                      src={avatarUrl}
                      alt={`Gallery Sports athlete ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover object-top border-2 border-[#01233E]"
                    />
                  ))}
                  <span className="w-9 h-9 rounded-full bg-[#133A5A] border-2 border-[#01233E] text-[11px] font-medium flex items-center justify-center text-white">
                    {impact.peopleCountBadge}
                  </span>
                </div>
                <div className="text-[11px] leading-[1.35] text-white/75">
                  <p>{impact.ourPeopleSubLine1}</p>
                  <p>{impact.ourPeopleSubLine2}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onNavigateToCoaches}
                className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium tracking-[0.03em] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {impact.ourPeopleButtonLabel}
              </button>
            </div>
          </motion.div>

          {/* Card 2: Full-bleed Photo with Floating Glass Stat Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.5, delay: 0.07, ease: MOTION_EASE_OUT }}
            className="relative rounded-3xl overflow-hidden min-h-[360px] p-6 flex flex-col justify-between text-white bg-[#042644] group transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1"
          >
            <img
              src={impact.middleCardImage}
              alt="Gallery Sports authentic athletic gear"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/25"
            />

            <div className="relative z-10">
              <motion.span
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.94 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.12, ease: MOTION_EASE_OUT }}
                className="inline-block px-3.5 py-1.5 rounded-full bg-black/30 backdrop-blur-md border border-white/15 text-[12px] text-white/95"
              >
                {impact.middleCardBadge}
              </motion.span>
            </div>

            <div className="relative z-10 flex flex-col gap-4 mt-8">
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.95 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={REVEAL_VIEWPORT}
                animate={prefersReducedMotion ? undefined : { y: [0, -4, 0] }}
                transition={{
                  duration: 0.65,
                  delay: 0.18,
                  ease: [0.16, 1, 0.3, 1],
                  y: { duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.9 },
                }}
                className="self-end bg-black/35 backdrop-blur-md border border-white/20 rounded-2xl p-4 w-[148px] shadow-[0_12px_28px_rgba(0,0,0,0.22)]"
              >
                <span className="w-7 h-7 rounded-full border border-white/40 flex items-center justify-center mb-3">
                  <span className="w-3 h-3 rounded-full bg-[#FFFE54]" />
                </span>
                <div className="text-[32px] font-medium leading-none tracking-[-0.03em]">
                  <AnimatedCounter
                    target={impact.middleCardStatTarget}
                    decimals={impact.middleCardStatDecimals}
                    suffix={impact.middleCardStatSuffix}
                  />
                </div>
                <p className="text-[11px] text-white/80 mt-1.5">{impact.middleCardStatLabel}</p>
              </motion.div>

              <div className="text-[22px] leading-[1.2] font-normal tracking-[-0.02em]">
                <p>{impact.middleCardTitleLine1}</p>
                <p>{impact.middleCardTitleLine2}</p>
              </div>
            </div>
          </motion.div>

          {/* Card 3: Light Neutral OUR IMPACT with 20-bar animated chart */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.5, delay: 0.14, ease: MOTION_EASE_OUT }}
            className="bg-[#F4F6F8] text-[#0A0A0A] rounded-3xl p-7 flex flex-col justify-between min-h-[360px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[#0A0A0A]/75">
                  {impact.impactCardLabel}
                </p>
                <div className="mt-2 text-[44px] font-medium leading-none tracking-[-0.03em]">
                  <AnimatedCounter
                    target={impact.impactCardTarget}
                    suffix={impact.impactCardSuffix}
                  />
                </div>
                <p className="mt-1.5 text-[13px] text-[#0A0A0A]/65">{impact.impactCardSubtitle}</p>
              </div>
              <div
                aria-hidden="true"
                className="w-11 h-11 rounded-full bg-white flex items-center justify-center text-[#0A0A0A] shadow-xs"
              >
                <BarChart2 className="w-5 h-5" />
              </div>
            </div>

            {/* 20-Bar Segmented Progress Visualization */}
            <div className="my-6">
              <div className="grid grid-cols-20 gap-[4px] h-[54px] items-end">
                {Array.from({ length: TOTAL_BARS }).map((_, index) => {
                  const isActive = index < ACTIVE_BARS;
                  return (
                    <motion.span
                      key={index}
                      initial={{ scaleY: 0.25, opacity: 0.4 }}
                      whileInView={{ scaleY: 1, opacity: 1 }}
                      viewport={REVEAL_VIEWPORT}
                      transition={{
                        duration: 0.45,
                        delay: index * 0.025,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      style={{ transformOrigin: 'bottom' }}
                      className={`h-full rounded-full ${
                        isActive ? 'bg-[#FFFE54]' : 'bg-[#E2E6EA]'
                      }`}
                    />
                  );
                })}
              </div>
              <div className="mt-2 flex items-center justify-between text-[12px] text-[#0A0A0A]/60 tabular-nums">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>

            <div className="flex items-end justify-between gap-4">
              <p className="text-[13px] leading-[1.4] text-[#0A0A0A]/80 max-w-[195px]">
                {impact.impactCardBottomCopy}
              </p>
              <button
                type="button"
                aria-label="Read member testimonials"
                onClick={onNavigateToTestimonials}
                className="w-10 h-10 rounded-full bg-white hover:bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center transition-colors shrink-0 shadow-xs cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>

        {/* Our Impact in Numbers 4-Column Row */}
        <div className="mt-16 md:mt-20 text-center">
          <h4 className="text-[22px] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            {impact.numbersHeading}
          </h4>

          <StaggerGroup
            staggerDelay={0.07}
            className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-8"
          >
            {impact.numbersMetrics.map((metric, idx) => (
              <StaggerItem key={idx} y={18}>
                <div className="text-[40px] md:text-[48px] font-medium leading-none tracking-[-0.03em]">
                  <AnimatedCounter
                    target={metric.target}
                    decimals={metric.decimals}
                    suffix={metric.suffix}
                  />
                </div>
                <p className="mt-2.5 text-[13px] text-[#0A0A0A]/65">{metric.label}</p>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </div>
    </section>
  );
}
