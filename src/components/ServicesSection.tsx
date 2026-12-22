import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { nextSlideIndex, prevSlideIndex } from '../data/padelonData';
import { ScrollReveal } from './ScrollReveal';

export function ServicesSection() {
  const { content } = useCms();
  const { servicesHeader, services } = content;
  const [activeIndex, setActiveIndex] = useState(0);

  const handleNext = () => {
    setActiveIndex((prev) => nextSlideIndex(prev, services.length));
  };

  const handlePrev = () => {
    setActiveIndex((prev) => prevSlideIndex(prev, services.length));
  };

  return (
    <section
      id="service"
      className="w-full bg-[#FFFE54] text-[#0A0A0A] py-20 md:py-24 px-6 md:px-10 overflow-hidden"
    >
      <div className="max-w-[1200px] mx-auto">
        {/* Top Split Header */}
        <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full border border-black/15 text-[11px] font-medium tracking-[0.06em] uppercase text-[#0A0A0A]">
              {servicesHeader.badge}
            </span>
            <h2 className="mt-4 text-[38px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] max-w-[460px] text-balance">
              {servicesHeader.title}
            </h2>
          </div>

          <p className="max-w-[330px] text-[14px] md:text-[15px] leading-[1.55] text-[#0A0A0A]/80">
            {servicesHeader.subtitle}
          </p>
        </ScrollReveal>

        {/* Bottom Counter + Controls + Horizontal Carousel */}
        <ScrollReveal delay={0.08} className="mt-12 md:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Index Counter & Prev/Next Arrows */}
          <div className="lg:col-span-4 flex flex-row lg:flex-col justify-between items-center lg:items-start lg:min-h-[410px]">
            <div className="flex items-baseline">
              <span
                data-testid="services-counter"
                className="text-[46px] md:text-[54px] font-medium leading-none tracking-[-0.03em] tabular-nums"
              >
                0{activeIndex + 1}
              </span>
              <span className="text-[16px] text-[#0A0A0A]/65 ml-1 tabular-nums">
                /{services.length}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Previous service"
                onClick={handlePrev}
                className="w-11 h-11 rounded-full bg-white text-[#0A0A0A] hover:scale-105 transition-transform duration-200 flex items-center justify-center shadow-xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next service"
                onClick={handleNext}
                className="w-11 h-11 rounded-full border border-black/25 bg-transparent text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors duration-200 flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Column: Sliding 2-Up Card Track */}
          <div className="lg:col-span-8 overflow-hidden [--slide-step:calc(85%+20px)] sm:[--slide-step:calc(50%+10px)]">
            <motion.div
              className="flex gap-5"
              animate={{
                x: `calc(-${activeIndex} * var(--slide-step))`,
              }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            >
              {services.concat(services.slice(0, 2)).map((service, idx) => (
                <div
                  key={`${service.id}-${idx}`}
                  onClick={() => setActiveIndex(idx % services.length)}
                  className="relative shrink-0 w-[85%] sm:w-[calc(50%-10px)] h-[380px] md:h-[410px] rounded-2xl overflow-hidden bg-[#01233E] cursor-pointer group"
                >
                  <img
                    src={service.image}
                    alt={service.title}
                    referrerPolicy="no-referrer"
                    style={{ objectPosition: service.objectPosition }}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
                  />

                  <div className="absolute left-3.5 right-3.5 bottom-3.5 rounded-xl bg-black/35 backdrop-blur-md border border-white/20 p-4 md:p-5 text-white">
                    <h5 className="text-[20px] font-medium tracking-[-0.02em] leading-[1.2]">
                      {service.title}
                    </h5>
                    <p className="mt-1.5 text-[13px] leading-[1.45] text-white/85">
                      {service.description}
                    </p>
                  </div>
                </div>
              ))}
            </motion.div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
