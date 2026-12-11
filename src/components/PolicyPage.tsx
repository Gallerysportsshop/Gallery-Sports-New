import { ArrowLeft, Download, ExternalLink, FileText, Mail } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  DEFAULT_POLICIES,
  PolicySlug,
  normalizePoliciesList,
  parsePolicyArticleBlocks,
  sanitizeDocumentUrl,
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
  const validAttachments = activePolicy.attachments
    .map((att) => ({
      ...att,
      safeUrl: sanitizeDocumentUrl(att.url),
    }))
    .filter((att) => Boolean(att.safeUrl));

  return (
    <main data-testid={`policy-page-${activePolicy.id}`} className="w-full bg-white text-[#0A0A0A]">
      {/* Architectural White Header matching website typography + reference clean blog page header */}
      <section className="w-full bg-white border-b border-black/[0.08] pt-32 sm:pt-36 md:pt-40 pb-10 sm:pb-12 px-6 md:px-10">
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
          <p className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-[#01233E]/70">
            {activePolicy.eyebrow || 'PAGE'}
          </p>
          <h1
            data-testid="policy-page-title"
            className="mt-2.5 text-[36px] sm:text-[46px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A] text-balance"
          >
            {activePolicy.title}
          </h1>
          <p className="mt-3.5 text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#0A0A0A]/45 tabular-nums">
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
          <p className="text-[14px] font-normal text-[#0A0A0A]/55 mb-5">
            Last updated: {activePolicy.lastUpdated}
          </p>

          {activePolicy.summary.trim() && (
            <p className="text-[16px] sm:text-[17px] leading-[1.7] text-[#0A0A0A]/85 mb-8 font-normal">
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
                    className="my-3 space-y-2 pl-5 list-disc marker:text-[#01233E]/60 text-[15.5px] leading-[1.72] text-[#0A0A0A]/80"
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
                  className="text-[15.5px] leading-[1.75] text-[#0A0A0A]/80"
                >
                  {block.text}
                </p>
              );
            })}
          </div>

          {/* Attached Documents at End of Article */}
          {validAttachments.length > 0 && (
            <div
              data-testid="policy-attached-documents"
              className="mt-14 pt-8 border-t border-black/[0.08]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-[20px] font-medium tracking-[-0.02em] text-[#0A0A0A]">
                    Attached Documents
                  </h2>
                  <p className="mt-1 text-[13.5px] text-[#0A0A0A]/60">
                    Official downloadable policy documentation and reference files.
                  </p>
                </div>
                <span className="text-[12px] font-medium text-[#01233E]/70 tabular-nums">
                  {validAttachments.length} {validAttachments.length === 1 ? 'Document' : 'Documents'}
                </span>
              </div>

              <div className="space-y-3">
                {validAttachments.map((doc) => {
                  const isDataUrl = doc.safeUrl.startsWith('data:');
                  return (
                    <div
                      key={doc.id}
                      data-testid={`policy-attachment-${doc.id}`}
                      className="rounded-2xl bg-[#F4F6F8] hover:bg-[#ECEFF3] border border-black/[0.07] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors duration-200"
                    >
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-[#01233E] text-[#FFFE54] flex flex-col items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" strokeWidth={2} />
                          <span className="text-[9px] font-bold uppercase tracking-wider leading-none mt-0.5">
                            {(doc.fileType || 'PDF').slice(0, 4)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-[#0A0A0A] truncate">
                            {doc.title}
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[#0A0A0A]/55 truncate">
                            {doc.fileName || 'policy-document.pdf'}
                            {doc.fileSizeLabel ? ` · ${doc.fileSizeLabel}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isDataUrl && (
                          <a
                            href={doc.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white hover:bg-[#F7F7F5] border border-black/[0.1] text-[#0A0A0A] text-[13px] font-medium transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>View</span>
                          </a>
                        )}
                        <a
                          href={doc.safeUrl}
                          download={doc.fileName || `${activePolicy.id}.pdf`}
                          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13px] font-medium border border-black/10 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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
