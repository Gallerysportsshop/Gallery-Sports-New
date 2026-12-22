import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { ScrollReveal, StaggerGroup, StaggerItem } from './ScrollReveal';

export function HowToJoinSection() {
  const { content } = useCms();
  const { howToJoinHeader, joinSteps } = content;
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const currentStep = joinSteps[activeStepIndex] ?? joinSteps[0];

  return (
    <section className="w-full bg-white py-20 md:py-28 px-6 md:px-10">
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Column: Heading + Interactive 4-Step Accordion List */}
        <div className="lg:col-span-6">
          <ScrollReveal>
            <span className="inline-block px-3.5 py-1 rounded-full border border-black/12 text-[12px] font-normal text-[#0A0A0A]/80">
              {howToJoinHeader.badge}
            </span>
            <h2 className="mt-4 text-[38px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A] max-w-[440px] text-balance">
              {howToJoinHeader.title}
            </h2>
          </ScrollReveal>

          <StaggerGroup staggerDelay={0.06} className="mt-10 divide-y divide-black/10 border-b border-black/10">
            {joinSteps.map((step, index) => {
              const isActive = index === activeStepIndex;
              return (
                <StaggerItem key={step.number} y={14}>
                <button
                  type="button"
                  aria-expanded={isActive}
                  onClick={() => setActiveStepIndex(index)}
                  className="w-full text-left py-5 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01233E] rounded-md transition-colors"
                >
                  <div className="flex items-baseline gap-5">
                    <span
                      className={`text-[13px] font-medium tabular-nums transition-colors ${
                        isActive ? 'text-[#0A0A0A]' : 'text-[#0A0A0A]/45 group-hover:text-[#0A0A0A]/75'
                      }`}
                    >
                      {step.number}
                    </span>
                    <div className="flex-1">
                      <h4
                        className={`text-[22px] md:text-[26px] font-normal tracking-[-0.02em] transition-colors ${
                          isActive
                            ? 'text-[#0A0A0A]'
                            : 'text-[#0A0A0A]/65 group-hover:text-[#0A0A0A]'
                        }`}
                      >
                        {step.title}
                      </h4>

                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                            className="overflow-hidden"
                          >
                            <p className="pt-2.5 text-[14px] leading-[1.55] text-[#0A0A0A]/65 max-w-[400px]">
                              {step.description}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </button>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>

        {/* Right Column: Cross-fading Showcase Image */}
        <ScrollReveal delay={0.1} className="lg:col-span-6">
          <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[520px] rounded-2xl overflow-hidden bg-[#01233E]">
            <AnimatePresence mode="wait">
              <motion.img
                key={currentStep.number}
                src={currentStep.image}
                alt={currentStep.title}
                referrerPolicy="no-referrer"
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                style={{ objectPosition: currentStep.objectPosition }}
                className="w-full h-full object-cover"
              />
            </AnimatePresence>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
