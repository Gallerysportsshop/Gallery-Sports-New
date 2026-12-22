import { ArrowUpRight, Check } from 'lucide-react';
import { motion } from 'motion/react';
import { useCms } from '../context/CmsContext';

interface PricingSectionProps {
  onSelectPlan: (planName: string) => void;
}

export function PricingSection({ onSelectPlan }: PricingSectionProps) {
  const { content } = useCms();
  const { pricingHeader, pricingPlans } = content;

  return (
    <section id="pricing" className="w-full bg-white py-20 md:py-24 px-6 md:px-10">
      <div className="max-w-[1200px] mx-auto">
        {/* Centered Header */}
        <div className="text-center max-w-[600px] mx-auto">
          <span className="inline-block px-3.5 py-1 rounded-full border border-black/12 text-[12px] font-normal text-[#0A0A0A]/80">
            {pricingHeader.badge}
          </span>
          <h2 className="mt-4 text-[36px] sm:text-[44px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A] text-balance">
            {pricingHeader.title}
          </h2>
        </div>

        {/* 3 Membership Tier Cards */}
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {pricingPlans.map((plan, index) => {
            const isLight = plan.variant === 'light';
            const isPhoto = plan.variant === 'photo';

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{
                  duration: 0.5,
                  delay: index * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`relative rounded-3xl p-7 flex flex-col justify-between overflow-hidden ${
                  isLight
                    ? 'bg-[#F7F8FA] text-[#0A0A0A] border border-black/5'
                    : 'bg-[#01233E] text-white'
                }`}
              >
                {/* Background Texture / Photo */}
                {isPhoto ? (
                  <>
                    <img
                      src={content.impact.middleCardImage}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-[#01182c]/65"
                    />
                  </>
                ) : (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 360 480"
                    className={`absolute inset-0 w-full h-full pointer-events-none ${
                      isLight ? 'opacity-[0.04]' : 'opacity-[0.06]'
                    }`}
                    fill="none"
                  >
                    <circle
                      cx="220"
                      cy="260"
                      r="170"
                      stroke={isLight ? '#0A0A0A' : '#FFFFFF'}
                      strokeWidth="12"
                    />
                    <path
                      d="M110 130 C210 210, 210 310, 110 390"
                      stroke={isLight ? '#0A0A0A' : '#FFFFFF'}
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                  </svg>
                )}

                <div className="relative z-10">
                  {/* Top Row: Badges + Trust Indicator */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-md bg-[#FFFE54] text-[#0A0A0A] text-[11px] font-medium whitespace-nowrap">
                        {plan.badge}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-md text-[11px] font-normal whitespace-nowrap border ${
                          isLight
                            ? 'border-black/15 text-[#0A0A0A]/75 bg-white/80'
                            : 'border-white/20 text-white/85 bg-white/5'
                        }`}
                      >
                        {plan.term}
                      </span>
                    </div>

                    <div className="flex flex-col items-end text-right shrink-0">
                      <div className="flex items-center -space-x-1.5 mb-1">
                        <img
                          src={content.hero.avatarImages[0] ?? ''}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          style={{ objectPosition: '52% 18%' }}
                          className="w-6 h-6 rounded-full object-cover border border-white/60"
                        />
                        <img
                          src={content.hero.avatarImages[3] ?? content.hero.avatarImages[1] ?? ''}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          style={{ objectPosition: '50% 15%' }}
                          className="w-6 h-6 rounded-full object-cover border border-white/60"
                        />
                      </div>
                      <span
                        className={`text-[10px] leading-[1.25] max-w-[100px] ${
                          isLight ? 'text-[#0A0A0A]/65' : 'text-white/75'
                        }`}
                      >
                        {plan.trustText}
                      </span>
                    </div>
                  </div>

                  {/* Plan Title & Subtitle */}
                  <div className="mt-7">
                    <p className="text-[20px] font-medium tracking-[-0.02em]">{plan.name}</p>
                    <p
                      className={`mt-1.5 text-[13px] leading-[1.45] max-w-[260px] ${
                        isLight ? 'text-[#0A0A0A]/65' : 'text-white/75'
                      }`}
                    >
                      {plan.subtitle}
                    </p>
                  </div>

                  {/* Price Box */}
                  <div
                    className={`mt-5 inline-flex items-baseline gap-1.5 px-4 py-2.5 rounded-xl border ${
                      isLight
                        ? 'bg-[#ECEEF1] border-black/5'
                        : 'bg-white/10 backdrop-blur-sm border-white/15'
                    }`}
                  >
                    <h5 className="text-[28px] font-medium tracking-[-0.03em] leading-none tabular-nums">
                      {plan.price}
                    </h5>
                    <span
                      className={`text-[12px] ${
                        isLight ? 'text-[#0A0A0A]/65' : 'text-white/75'
                      }`}
                    >
                      {plan.period}
                    </span>
                  </div>

                  {/* What's Included List */}
                  <div className="mt-7">
                    <p className="text-[14px] font-medium mb-3.5">What’s included</p>
                    <ul className="space-y-2.5">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-center gap-2.5">
                          <span className="w-4.5 h-4.5 rounded-full bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                          </span>
                          <span
                            className={`text-[13px] ${
                              isLight ? 'text-[#0A0A0A]/75' : 'text-white/85'
                            }`}
                          >
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Card Footer CTA */}
                <div className="relative z-10 mt-9 pt-4 flex items-center justify-between gap-4">
                  <p
                    className={`text-[13px] ${
                      isLight ? 'text-[#0A0A0A]/75' : 'text-white/85'
                    }`}
                  >
                    {plan.footerNote}
                  </p>
                  <button
                    type="button"
                    aria-label={`Choose ${plan.name} membership`}
                    onClick={() => onSelectPlan(`${plan.name} (${plan.price}/month)`)}
                    className="w-10 h-10 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] flex items-center justify-center transition-transform duration-200 hover:scale-105 shrink-0 cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
