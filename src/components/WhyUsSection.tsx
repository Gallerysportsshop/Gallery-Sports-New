import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { AnimatedCounter } from './AnimatedCounter';
import { ScrollReveal, StaggerGroup, StaggerItem } from './ScrollReveal';

export function WhyUsSection() {
  const { content } = useCms();
  const { whyUs } = content;
  const [slideIndex, setSlideIndex] = useState(0);

  const activeSlide = whyUs.slides[slideIndex] ?? whyUs.slides[0];

  return (
    <section id="experience" className="w-full bg-white py-16 md:py-24 px-6 md:px-10">
      <div className="max-w-[1200px] mx-auto">
        {/* Centered Header */}
        <ScrollReveal className="text-center max-w-[600px] mx-auto">
          <span className="inline-block px-3.5 py-1 rounded-full border border-black/12 text-[12px] font-normal text-[#0A0A0A]/80">
            {whyUs.badge}
          </span>
          <h2 className="mt-4 text-[38px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A] text-balance">
            {whyUs.title}
          </h2>
        </ScrollReveal>

        {/* Top Asymmetric Row: Slideshow (7 cols) + 2 Stat Cards (5 cols) */}
        <StaggerGroup staggerDelay={0.08} className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive Photo Slideshow */}
          <StaggerItem className="lg:col-span-7 relative h-[340px] sm:h-[400px] lg:h-[430px] rounded-2xl overflow-hidden bg-[#01233E]">
            {activeSlide && (
              <AnimatePresence mode="wait">
                <motion.img
                  key={activeSlide.id}
                  src={activeSlide.image}
                  alt={activeSlide.alt}
                  referrerPolicy="no-referrer"
                  initial={{ opacity: 0.35, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0.35 }}
                  transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                  style={{ objectPosition: activeSlide.objectPosition }}
                  className="w-full h-full object-cover"
                />
              </AnimatePresence>
            )}

            {/* Pagination Dots */}
            <div
              role="group"
              aria-label="Why us gallery pagination"
              className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-10"
            >
              {whyUs.slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Scroll to page ${idx + 1}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                    idx === slideIndex
                      ? 'w-2.5 bg-white shadow-sm'
                      : 'w-2.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </StaggerItem>

          {/* Right Stacked Bento Stat Cards */}
          <StaggerItem className="lg:col-span-5 flex flex-col gap-5">
            {/* Deep Navy Tournaments Card */}
            <div className="relative flex-1 min-h-[200px] rounded-2xl bg-[#01233E] text-white p-7 flex flex-col items-center justify-center text-center overflow-hidden transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 320 200"
                className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
                fill="none"
              >
                <circle cx="80" cy="180" r="140" stroke="white" strokeWidth="6" />
                <circle cx="290" cy="20" r="110" stroke="white" strokeWidth="6" />
              </svg>

              <div className="relative z-10 flex flex-col items-center">
                <img
                  src={whyUs.trophyImage}
                  alt="Championship trophy for custom team drops"
                  className="w-[74px] h-[71px] object-contain mb-3 select-none"
                />
                <div className="text-[40px] md:text-[48px] font-medium leading-none tracking-[-0.03em]">
                  <AnimatedCounter target={whyUs.trophyTarget} suffix={whyUs.trophySuffix} />
                </div>
                <p className="mt-2 text-[14px] text-white/85">{whyUs.trophyLabel}</p>
              </div>
            </div>

            {/* Brand Yellow Active Members Card */}
            <div className="relative flex-1 min-h-[200px] rounded-2xl bg-[#FFFE54] text-[#0A0A0A] p-7 flex flex-col items-center justify-center text-center overflow-hidden transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 240 240"
                className="absolute -left-10 -top-10 w-44 h-44 opacity-25 pointer-events-none"
                fill="none"
              >
                <circle cx="110" cy="110" r="95" fill="white" />
                <path
                  d="M45 55 C85 95, 85 135, 45 175"
                  stroke="#FFFE54"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
              </svg>

              <div className="relative z-10 flex flex-col items-center">
                <div className="flex items-center -space-x-2 mb-3">
                  {whyUs.membersAvatars.map((avatarUrl, idx) => (
                    <img
                      key={idx}
                      src={avatarUrl}
                      alt={`Active member ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      style={{ objectPosition: '50% 18%' }}
                      className="w-8 h-8 rounded-full object-cover border-2 border-[#FFFE54]"
                    />
                  ))}
                </div>
                <div className="text-[40px] md:text-[44px] font-medium leading-none tracking-[-0.03em]">
                  <AnimatedCounter target={whyUs.membersTarget} suffix={whyUs.membersSuffix} />
                </div>
                <p className="mt-2 text-[13px] text-[#0A0A0A]/75">{whyUs.membersLabel}</p>
              </div>
            </div>
          </StaggerItem>
        </StaggerGroup>

        {/* Bottom Asymmetric Row: Social Play (4 cols) + Expert Coaching (8 cols) */}
        <StaggerGroup staggerDelay={0.08} className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <StaggerItem className="lg:col-span-4 relative h-[210px] rounded-2xl overflow-hidden flex items-center justify-center text-center text-white bg-[#01233E] group transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
            <img
              src={whyUs.socialPlayImage}
              alt={whyUs.socialPlayTitle}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-black/40" />
            <div className="relative z-10 px-4">
              <h4 className="text-[24px] font-medium tracking-[-0.02em]">
                {whyUs.socialPlayTitle}
              </h4>
              <p className="mt-1 text-[13px] text-white/90">{whyUs.socialPlaySubtitle}</p>
            </div>
          </StaggerItem>

          <StaggerItem className="lg:col-span-8 relative h-[210px] rounded-2xl overflow-hidden flex items-center justify-center text-center text-white bg-[#01233E] group transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
            <img
              src={whyUs.coachingImage}
              alt={whyUs.coachingTitle}
              referrerPolicy="no-referrer"
              style={{ objectPosition: 'center 25%' }}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-black/45" />
            <div className="relative z-10 px-4">
              <h3 className="text-[32px] md:text-[38px] font-medium tracking-[-0.025em]">
                {whyUs.coachingTitle}
              </h3>
              <p className="mt-1 text-[14px] text-white/90">{whyUs.coachingSubtitle}</p>
            </div>
          </StaggerItem>
        </StaggerGroup>
      </div>
    </section>
  );
}
