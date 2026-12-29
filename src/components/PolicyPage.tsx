import { ArrowLeft, Mail } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  DEFAULT_POLICIES,
  PolicySlug,
  normalizePoliciesList,
  parsePolicyArticleBlocks,
} from '../data/policyData';

type PolicyNavRoute =
  | 'home'
  | 'about'
  | 'shop'
  | 'contact'
  | 'cms'
  | 'privacy-policy'
  | 'delivery-policy'
  | 'return-policy';

interface PolicyPageProps {
  slug: PolicySlug;
  onNavigate: (route: PolicyNavRoute, hash?: string) => void;
}

export function PolicyPage({ slug, onNavigate }: PolicyPageProps) {
  const { content } = useCms();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const policies = normalizePoliciesList(content.policies, DEFAULT_POLICIES);
  const activePolicy = policies.find((p) => p.id === slug) ?? policies[0];

  const blocks = parsePolicyArticleBlocks(activePolicy.articleContent);

  return (
    <main data-testid={`policy-page-${activePolicy.id}`} className="w-full bg-white text-[#0A0A0A]">
      {/* Architectural White Header matching website typography + reference clean blog page header */}
      <section className="w-full bg-white border-b border-black/[0.08] pt-20 sm:pt-24 md:pt-28 pb-10 sm:pb-12 px-6 md:px-10">
        <motion.div
          key={`header-${activePolicy.id}`}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.45, ease: [0.16, 1, 0.3, 1] }
          }
          className="max-w-[780px] mx-auto text-left sm:text-center"
        >
          <p className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-[#01233E]">
            {activePolicy.eyebrow || 'PAGE'}
          </p>
          <h1
            data-testid="policy-page-title"
            className="mt-2.5 text-[36px] sm:text-[46px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A] text-balance"
          >
            {activePolicy.title}
          </h1>
          <p className="mt-3.5 text-[12.5px] font-medium uppercase tracking-[0.12em] text-[#0A0A0A]/70 tabular-nums">
            LAST UPDATED · {activePolicy.lastUpdated}
          </p>
        </motion.div>
      </section>

      {/* Editorial Article Body + Attached Documents */}
      <section className="w-full bg-white py-11 sm:py-14 md:py-16 px-6 md:px-10">
        <motion.article
          key={`body-${activePolicy.id}`}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.5, delay: 0.06, ease: [0.16, 1, 0.3, 1] }
          }
          className="max-w-[760px] mx-auto"
        >
          <p className="text-[14px] font-normal text-[#0A0A0A]/70 mb-5">
            Last updated: {activePolicy.lastUpdated}
          </p>

          {activePolicy.summary.trim() && (
            <p className="text-[16.5px] sm:text-[17.5px] leading-[1.7] text-[#0A0A0A]/90 mb-8 font-normal">
              {activePolicy.summary}
            </p>
          )}

          <div data-testid="policy-article-body" className="space-y-4">
            {blocks.map((block, idx) => {
              if (block.type === 'h2') {
                return (
                  <h2
                    key={`h2-${idx}`}
                    className="text-[22px] sm:text-[25px] font-medium leading-[1.22] tracking-[-0.02em] text-[#0A0A0A] pt-5 first:pt-0"
                  >
                    {block.text}
                  </h2>
                );
              }
              if (block.type === 'h3') {
                return (
                  <h3
                    key={`h3-${idx}`}
                    className="text-[17px] sm:text-[18.5px] font-medium leading-[1.3] tracking-[-0.015em] text-[#0A0A0A] pt-2"
                  >
                    {block.text}
                  </h3>
                );
              }
              if (block.type === 'ul') {
                return (
                  <ul
                    key={`ul-${idx}`}
                    className="my-3 space-y-2 pl-5 list-disc marker:text-[#01233E]/80 text-[16px] leading-[1.75] text-[#0A0A0A]/90"
                  >
                    {block.items.map((item, itemIdx) => (
                      <li key={`li-${idx}-${itemIdx}`}>{item}</li>
                    ))}
                  </ul>
                );
              }
              return (
                <p
                  key={`p-${idx}`}
                  className="text-[16px] leading-[1.75] text-[#0A0A0A]/90"
                >
                  {block.text}
                </p>
              );
            })}
          </div>

          {/* Policy Switcher & Quick Support Footer Navigation */}
          <div className="mt-12 pt-8 border-t border-black/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {policies.map((item) => {
                const isActive = item.id === activePolicy.id;
                return (
                  <a
                    key={item.id}
                    href={`/${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.id);
                    }}
                    className={`px-4 py-2 rounded-full text-[13px] font-medium transition-colors border ${
                      isActive
                        ? 'bg-[#01233E] text-white border-[#01233E]'
                        : 'bg-[#F4F6F8] hover:bg-[#E8ECF0] text-[#0A0A0A]/80 border-black/[0.06]'
                    }`}
                  >
                    {item.navLabel}
                  </a>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#F4F6F8] border border-black/[0.12] text-[13px] font-medium text-[#0A0A0A] transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Contact Us</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[13px] font-medium text-[#0A0A0A] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
            </div>
          </div>
        </motion.article>
      </section>
    </main>
  );
}
