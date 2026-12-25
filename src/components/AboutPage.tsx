import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { toggleLeaderBio } from '../data/aboutData';

interface AboutPageProps {
  onBookTour: () => void;
  onExploreShop: () => void;
}

export function AboutPage({ onBookTour, onExploreShop }: AboutPageProps) {
  const { content } = useCms();
  const { aboutPage } = content;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  return (
    <main className="bg-white text-[#0A0A0A]">
      {/* Top White + Brand Yellow Frosted Glass Leadership Stage */}
      <section
        aria-label="Founder and Director Showcase"
        className="relative w-full overflow-hidden bg-white text-[#0A0A0A] pt-20 sm:pt-24 md:pt-28 pb-20 md:pb-24"
      >
        {/* Soft brand-yellow ambient glassmorphic glow orbs over pure white canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-24 left-1/2 -translate-x-[62%] w-[420px] h-[420px] rounded-full bg-[#FFFE54]/55 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-1/2 translate-x-[12%] w-[400px] h-[360px] rounded-full bg-[#FFFE54]/45 blur-[100px]"
        />

        <div className="relative z-10 max-w-[1140px] mx-auto px-5 sm:px-8 xl:px-0">
          {/* Top Centered Editorial Heading */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="text-center max-w-[740px] mx-auto"
          >
            <p className="text-[12.5px] tracking-[0.08em] text-[#0A0A0A]/70 mb-3">
              {aboutPage.eyebrow}
            </p>
            <h1 className="text-[36px] sm:text-[46px] md:text-[54px] leading-[1.08] tracking-[-0.03em] text-balance">
              <span className="font-normal text-[#0A0A0A]/70">{aboutPage.headingMuted} </span>
              <span className="font-medium text-[#0A0A0A] block">
                {aboutPage.headingStrong}
                <sup className="text-[19px] ml-0.5 font-normal">®</sup>
              </span>
            </h1>
          </motion.div>

          {/* 2-Card Centered Frosted Yellow-White Glass Showcase */}
          <div className="relative mt-11 md:mt-14 max-w-[760px] mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8">
              {aboutPage.leaders.map((member, idx) => {
                const isRevealed = hoveredId === member.id || pinnedId === member.id;

                return (
                  <motion.div
                    key={member.id}
                    initial={{ opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.55,
                      delay: 0.08 + idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`rounded-[24px] p-2.5 backdrop-blur-xl transition-all duration-500 border ${
                      isRevealed
                        ? 'bg-[#FFFE54]/45 border-[#FFFE54] shadow-[0_24px_60px_-14px_rgba(255,254,84,0.65),0_16px_40px_-16px_rgba(10,10,10,0.14)]'
                        : 'bg-white/70 border-white/90 ring-1 ring-[#0A0A0A]/[0.07] shadow-[0_20px_50px_-15px_rgba(10,10,10,0.1)]'
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isRevealed}
                      aria-label={`${member.name} — ${member.role}. Toggle introduction bio`}
                      onMouseEnter={() => setHoveredId(member.id)}
                      onMouseLeave={() => setHoveredId((prev) => (prev === member.id ? null : prev))}
                      onClick={() => setPinnedId((prev) => toggleLeaderBio(prev, member.id))}
                      className="group relative w-full h-[410px] sm:h-[420px] md:h-[440px] rounded-[16px] overflow-hidden bg-[#F4F6F8] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
                    >
                      {/* Studio Portrait — blurs & softens smoothly on hover/tap */}
                      <img
                        src={member.image}
                        alt={`${member.name} — ${member.role}`}
                        referrerPolicy="no-referrer"
                        style={{ objectPosition: member.objectPosition }}
                        className={`absolute inset-0 w-full h-full object-cover transition-[transform,filter] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isRevealed
                            ? 'scale-[1.06] blur-[8px] brightness-[0.95]'
                            : 'scale-100 blur-0 brightness-100'
                        }`}
                      />

                      {/* Resting state bottom gradient scrim so resting Name & Role stay crisp */}
                      <div
                        aria-hidden="true"
                        className={`absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/85 via-[#0A0A0A]/20 to-transparent transition-opacity duration-400 ${
                          isRevealed ? 'opacity-0' : 'opacity-100'
                        }`}
                      />

                      {/* Active White + Brand Yellow Frosted Glass Overlay */}
                      <div
                        aria-hidden="true"
                        className={`absolute inset-0 transition-opacity duration-400 backdrop-blur-md bg-gradient-to-br from-white/92 via-[#FFFEE2]/90 to-[#FFFE54]/78 ${
                          isRevealed ? 'opacity-100' : 'opacity-0'
                        }`}
                      />

                      {/* Subtle top specular glass reflection edge on active state */}
                      <div
                        aria-hidden="true"
                        className={`absolute inset-0 rounded-[16px] border transition-opacity duration-400 pointer-events-none ${
                          isRevealed ? 'border-white/90 opacity-100' : 'border-transparent opacity-0'
                        }`}
                      />

                      {/* Name + Role glides smoothly upward as Bio expands underneath */}
                      <div className="relative z-10 h-full p-6 flex flex-col justify-end">
                        <div
                          className={`transition-[padding] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                            isRevealed ? 'pb-8 md:pb-10' : 'pb-0'
                          }`}
                        >
                          <h2
                            className={`text-[22px] font-medium leading-[1.2] tracking-[-0.02em] transition-colors duration-300 ${
                              isRevealed ? 'text-[#0A0A0A]' : 'text-white'
                            }`}
                          >
                            {member.name}
                          </h2>
                          <p
                            className={`mt-1 text-[13px] font-medium transition-colors duration-300 ${
                              isRevealed ? 'text-[#0A0A0A]/75' : 'text-[#FFFE54]'
                            }`}
                          >
                            {member.role}
                          </p>

                          {/* Expanding Bio Copy inside White + Yellow Glass Card */}
                          <div
                            className={`grid transition-[grid-template-rows,opacity,margin] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                              isRevealed
                                ? 'grid-rows-[1fr] opacity-100 mt-4'
                                : 'grid-rows-[0fr] opacity-0 mt-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div className="w-9 h-[2px] bg-[#0A0A0A] mb-3.5" />
                              <p className="text-[13.5px] leading-[1.55] text-[#0A0A0A]/85">
                                {member.bio}
                              </p>
                              <p className="mt-3.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A]/60">
                                Focus — {member.focusArea}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: PADELON® Story & Partnership Philosophy */}
      <section className="relative bg-white py-20 md:py-24 border-t border-[#0A0A0A]/[0.06]">
        <div className="max-w-[1140px] mx-auto px-6 md:px-10 xl:px-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-4">
              <p className="text-[12px] tracking-[0.04em] text-[#0A0A0A]/70">
                {aboutPage.storyEyebrow}
              </p>
              <h2 className="mt-4 text-[30px] sm:text-[36px] font-medium leading-[1.12] tracking-[-0.03em] text-[#0A0A0A]">
                {aboutPage.storyTitle}
              </h2>
              <p className="mt-4 text-[15px] leading-[1.6] text-[#0A0A0A]/70">
                {aboutPage.storyDescription}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Frosted White + Brand Yellow Glass Founder Quote Card */}
              <div className="md:col-span-6 relative overflow-hidden rounded-[20px] bg-gradient-to-br from-white via-[#FFFEE8] to-[#FFFE54]/45 border border-[#0A0A0A]/10 text-[#0A0A0A] p-7 md:p-8 flex flex-col justify-between shadow-[0_20px_50px_-18px_rgba(10,10,10,0.08)]">
                <div>
                  <div className="flex items-center gap-3.5">
                    <img
                      src={aboutPage.leaders[0]?.image}
                      alt={aboutPage.leaders[0]?.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover object-top border border-[#0A0A0A]/15"
                    />
                    <div>
                      <p className="text-[15px] font-medium text-[#0A0A0A]">
                        {aboutPage.leaders[0]?.name}
                      </p>
                      <p className="text-[12.5px] font-medium text-[#0A0A0A]/65">
                        {aboutPage.leaders[0]?.role}
                      </p>
                    </div>
                  </div>

                  <p className="mt-6 text-[18px] sm:text-[20px] font-normal leading-[1.45] tracking-[-0.015em] text-[#0A0A0A]/90">
                    {aboutPage.founderQuote}
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-[#0A0A0A]/10 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onBookTour}
                    className="group inline-flex items-center gap-3 pl-4 pr-1.5 py-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] border border-[#0A0A0A]/15 text-[#0A0A0A] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{aboutPage.bookTourButtonLabel}</span>
                    <span className="w-8 h-8 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onExploreShop}
                    className="px-4 py-2.5 rounded-full bg-white/80 hover:bg-white border border-[#0A0A0A]/12 text-[#0A0A0A] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {aboutPage.visitShopButtonLabel}
                  </button>
                </div>
              </div>

              {/* Numbered Partnership Pillars */}
              <div className="md:col-span-6 flex flex-col gap-4">
                {aboutPage.storyPillars.map((pillar) => (
                  <div
                    key={pillar.number}
                    className="rounded-[16px] bg-[#F4F6F8] border border-[#0A0A0A]/[0.06] p-5 md:p-6"
                  >
                    <div className="flex items-baseline gap-3">
                      <span className="text-[12.5px] font-medium text-[#0A0A0A]/70">
                        {pillar.number}
                      </span>
                      <h3 className="text-[17px] font-medium tracking-[-0.02em] text-[#0A0A0A]">
                        {pillar.title}
                      </h3>
                    </div>
                    <p className="mt-2 text-[14px] leading-[1.55] text-[#0A0A0A]/70">
                      {pillar.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Shared Club Metrics Strip */}
      <section className="bg-[#F4F6F8] py-16 md:py-20 border-t border-[#0A0A0A]/[0.06]">
        <div className="max-w-[1140px] mx-auto px-6 md:px-10 xl:px-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {aboutPage.highlights.map((item, idx) => (
              <div
                key={idx}
                className={`rounded-[18px] p-7 md:p-8 flex flex-col justify-between min-h-[168px] border ${
                  idx === 1
                    ? 'bg-gradient-to-br from-[#FFFE54]/90 via-[#FFFEE0] to-white/95 border-[#FFFE54] text-[#0A0A0A] shadow-[0_18px_40px_-16px_rgba(255,254,84,0.6)]'
                    : 'bg-white text-[#0A0A0A] border-[#0A0A0A]/[0.06]'
                }`}
              >
                <span className="text-[44px] md:text-[50px] font-medium leading-none tracking-[-0.03em] text-[#0A0A0A]">
                  {item.value}
                </span>
                <p className="mt-5 text-[14.5px] leading-[1.45] text-[#0A0A0A]/75">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
