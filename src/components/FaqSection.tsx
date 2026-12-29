import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { normalizeFaqHeaderCopy } from '../data/cmsData';
import { toggleFaqItem } from '../data/padelonData';
import { ScrollReveal, StaggerGroup, StaggerItem } from './ScrollReveal';

export function FaqSection() {
  const { content } = useCms();
  const { faqHeader, faqs } = content;
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  return (
    <section id="faq" className="w-full bg-white py-20 md:py-24 px-6 md:px-10">
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Column: Heading + Community Photo Card */}
        <ScrollReveal className="lg:col-span-5">
          <span className="inline-block px-3.5 py-1 rounded-full border border-black/12 text-[12px] font-normal text-[#0A0A0A]/80">
            {faqHeader.badge}
          </span>
          <h2 className="mt-4 text-[36px] md:text-[46px] font-medium leading-[1.1] tracking-[-0.03em] text-[#0A0A0A] text-balance">
            {faqHeader.title}
          </h2>

          <div className="mt-8 relative rounded-2xl overflow-hidden h-[260px] sm:h-[300px] bg-[#01233E]">
            <img
              src={faqHeader.cardImage}
              alt="Athlete wearing Gallery Sports match gear"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
            />

            <div className="absolute left-5 right-5 bottom-5 text-white">
              {(() => {
                const heading = normalizeFaqHeaderCopy(
                  faqHeader.cardTitlePrefix,
                  faqHeader.cardTitleHighlight
                );
                return (
                  <h5 className="text-[21px] font-medium leading-[1.2] tracking-[-0.02em]">
                    {heading.cardTitleHighlight ? (
                      <>
                        {`${heading.cardTitlePrefix} `}
                        <span className="text-[#FFFE54]">{heading.cardTitleHighlight}</span>
                      </>
                    ) : (
                      heading.cardTitlePrefix
                    )}
                  </h5>
                );
              })()}
              <p className="mt-1.5 text-[12px] text-white/85">{faqHeader.cardSubtitle}</p>
            </div>
          </div>
        </ScrollReveal>

        {/* Right Column: Animated FAQ Accordion Cards */}
        <StaggerGroup staggerDelay={0.055} className="lg:col-span-7 flex flex-col gap-3.5">
          {faqs.map((item) => {
            const isOpen = openId === item.id;
            return (
              <StaggerItem key={item.id} y={14}>
              <div
                className="rounded-2xl bg-[#F4F6F8] px-6 py-5 transition-colors hover:bg-[#EDF0F3]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId((prev) => toggleFaqItem(prev, item.id))}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-none"
                >
                  <h5
                    className={`text-[17px] sm:text-[19px] font-medium tracking-[-0.015em] transition-colors ${
                      isOpen ? 'text-[#0A0A0A]' : 'text-[#0A0A0A]/75 hover:text-[#0A0A0A]'
                    }`}
                  >
                    {item.question}
                  </h5>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isOpen
                        ? 'bg-[#0A0A0A] text-white'
                        : 'bg-[#C4C8CE] text-white'
                    }`}
                  >
                    {isOpen ? (
                      <Minus className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="pt-3 pr-8 text-[14px] leading-[1.55] text-[#0A0A0A]/65">
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </section>
  );
}
