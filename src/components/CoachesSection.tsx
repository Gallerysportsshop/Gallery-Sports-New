import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { nextSlideIndex, prevSlideIndex } from '../data/padelonData';

export function CoachesSection() {
  const { content } = useCms();
  const { coachesHeader, coaches } = content;
  const [startIndex, setStartIndex] = useState(0);

  const handleNext = () => {
    setStartIndex((prev) => nextSlideIndex(prev, coaches.length));
  };

  const handlePrev = () => {
    setStartIndex((prev) => prevSlideIndex(prev, coaches.length));
  };

  const extendedCoaches = [...coaches, ...coaches.slice(0, 3)];

  return (
    <section id="coaches" className="w-full bg-white py-20 md:py-24 px-6 md:px-10 overflow-hidden">
      <div className="max-w-[1200px] mx-auto">
        {/* Centered Header */}
        <div className="text-center max-w-[540px] mx-auto">
          <span className="inline-block px-3.5 py-1 rounded-full border border-black/12 text-[12px] font-normal text-[#0A0A0A]/80">
            {coachesHeader.badge}
          </span>
          <h2 className="mt-4 text-[38px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A]">
            {coachesHeader.title}
          </h2>
        </div>

        {/* Carousel Track */}
        <div className="mt-12 overflow-hidden [--coach-step:calc(84%+20px)] sm:[--coach-step:calc(50%+10px)] lg:[--coach-step:calc(33.3333%+6.67px)]">
          <motion.div
            className="flex gap-5"
            animate={{
              x: `calc(-${startIndex} * var(--coach-step))`,
            }}
            transition={{ type: 'spring', stiffness: 240, damping: 28 }}
          >
            {extendedCoaches.map((coach, idx) => (
              <div
                key={`${coach.id}-${idx}`}
                className="relative shrink-0 w-[84%] sm:w-[calc(50%-10px)] lg:w-[calc(33.3333%-13.33px)] h-[400px] md:h-[430px] rounded-2xl overflow-hidden bg-[#01233E] group"
              >
                <img
                  src={coach.image}
                  alt={coach.name}
                  referrerPolicy="no-referrer"
                  style={{ objectPosition: coach.objectPosition }}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
                />

                <div className="absolute left-4 right-4 bottom-4 rounded-xl bg-black/35 backdrop-blur-md border border-white/20 px-4 py-3.5 text-center text-white">
                  <h5 className="text-[19px] font-medium tracking-[-0.02em] leading-[1.2]">
                    {coach.name}
                  </h5>
                  <p className="mt-1 text-[13px] text-white/80">{coach.role}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Clean Carousel Arrow Controls */}
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Previous coach"
            onClick={handlePrev}
            className="w-11 h-11 rounded-full bg-white border border-black/15 hover:bg-black/5 text-[#0A0A0A] transition-colors flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next coach"
            onClick={handleNext}
            className="w-11 h-11 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] transition-colors flex items-center justify-center cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
