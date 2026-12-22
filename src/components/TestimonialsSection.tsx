import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { ScrollReveal } from './ScrollReveal';

export function TestimonialsSection() {
  const { content } = useCms();
  const { testimonials } = content;
  const [activeIndex, setActiveIndex] = useState(1);
  const current = testimonials[activeIndex] ?? testimonials[0];

  if (!current) return null;

  return (
    <section id="testimonials" className="w-full bg-white py-20 md:py-24 px-6 md:px-10">
      <ScrollReveal className="max-w-[920px] mx-auto text-center">
        <div className="min-h-[140px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.h4
              key={current.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="text-[24px] sm:text-[30px] md:text-[34px] font-medium leading-[1.3] tracking-[-0.025em] text-[#0A0A0A] text-balance"
            >
              {current.quote}
            </motion.h4>
          </AnimatePresence>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-8 sm:gap-12 md:gap-16">
          {testimonials.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveIndex(idx)}
                className={`flex flex-col items-center text-center transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01233E] rounded-xl p-2 ${
                  isActive ? 'opacity-100 scale-100' : 'opacity-45 hover:opacity-80 hover:-translate-y-0.5'
                }`}
              >
                <img
                  src={item.avatar}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  style={{ objectPosition: item.avatarPosition }}
                  className="w-12 h-12 rounded-full object-cover shadow-xs"
                />
                <p className="mt-2.5 text-[15px] font-medium tracking-[-0.01em] text-[#0A0A0A]">
                  {item.name}
                </p>
                <p className="mt-0.5 text-[12px] text-[#0A0A0A]/60">{item.role}</p>
              </button>
            );
          })}
        </div>
      </ScrollReveal>
    </section>
  );
}
