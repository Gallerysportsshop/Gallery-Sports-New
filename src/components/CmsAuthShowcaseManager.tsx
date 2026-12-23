import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Eye,
  EyeOff,
  Monitor,
  Plus,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import {
  type AuthPortalShowcaseConfig,
  type AuthShowcaseConfig,
  MAX_AUTH_SLIDES,
  MAX_AUTH_SLIDE_DURATION_SECONDS,
  MIN_AUTH_SLIDE_DURATION_SECONDS,
  addAuthSlide,
  clampAuthSlideDurationSeconds,
  deleteAuthSlide,
  mergeAuthShowcaseConfig,
  moveAuthSlide,
  toggleAuthSlideActive,
  updateAuthSlide,
} from '../data/authShowcaseData';
import { CmsImageField } from './CmsFieldControls';

interface CmsAuthShowcaseManagerProps {
  authShowcase?: AuthShowcaseConfig;
  onUpdateAuthShowcase: (next: AuthShowcaseConfig) => void;
  embedded?: boolean;
}

const DURATION_PRESETS = [5, 10, 15] as const;

export function CmsAuthShowcaseManager({
  authShowcase,
  onUpdateAuthShowcase,
  embedded = false,
}: CmsAuthShowcaseManagerProps) {
  const [activePortal, setActivePortal] = useState<'customer' | 'admin'>('customer');
  const merged = mergeAuthShowcaseConfig(authShowcase);
  const portalConfig: AuthPortalShowcaseConfig = merged[activePortal];

  const updatePortal = (nextPortal: AuthPortalShowcaseConfig) => {
    onUpdateAuthShowcase({
      ...merged,
      [activePortal]: nextPortal,
    });
  };

  const slides = portalConfig.slides;
  const activeCount = slides.filter((s) => s.active).length;
  const durationSeconds = clampAuthSlideDurationSeconds(
    portalConfig.slideDurationSeconds
  );
  const autoPlayEnabled = portalConfig.autoPlaySlider !== false;
  const canAddSlide = slides.length < MAX_AUTH_SLIDES;

  return (
    <section
      aria-label="Login Screen Sliders"
      data-testid="auth-showcase-manager"
      className={
        embedded
          ? 'space-y-4'
          : 'rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4'
      }
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="w-9 h-9 rounded-[10px] bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] flex items-center justify-center shrink-0">
            <Monitor className="w-4 h-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                Login Screen Sliders (Customer &amp; Admin)
              </h2>
              <span
                data-testid="auth-showcase-count-badge"
                className="px-2 py-0.5 rounded-full bg-[#D1F7C4] border border-[#A7E6BE] text-[11px] font-semibold text-[#008060] tabular-nums"
              >
                {activeCount} active · {slides.length}/{MAX_AUTH_SLIDES} slides
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-[#616161]">
              Customize background slide images, headlines, descriptions, and form titles separately for Customer Login and Studio Admin Login.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="auth-showcase-add-slide-btn"
          disabled={!canAddSlide}
          onClick={() =>
            updatePortal(
              addAuthSlide(portalConfig, activePortal === 'customer' ? 'cust' : 'admin')
            )
          }
          className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] text-[12px] font-medium transition-colors ${
            canAddSlide
              ? 'bg-[#1A1A1A] hover:bg-[#303030] text-white cursor-pointer'
              : 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>
            {canAddSlide ? 'Add Login Slide' : `${MAX_AUTH_SLIDES}/${MAX_AUTH_SLIDES} Max Slides`}
          </span>
        </button>
      </div>

      {/* Portal Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Choose login screen to customize"
        className="inline-flex items-center p-0.5 rounded-[8px] bg-[#F5F5F5] border border-[#E3E3E3]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activePortal === 'customer'}
          data-testid="auth-showcase-tab-customer"
          onClick={() => setActivePortal('customer')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer ${
            activePortal === 'customer'
              ? 'bg-[#1A1A1A] text-white'
              : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
          }`}
        >
          <UserCircle2 className="w-3.5 h-3.5" />
          <span>Customer Login</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activePortal === 'admin'}
          data-testid="auth-showcase-tab-admin"
          onClick={() => setActivePortal('admin')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer ${
            activePortal === 'admin'
              ? 'bg-[#1A1A1A] text-white'
              : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Studio Admin Login</span>
        </button>
      </div>

      {/* Card Heading & Subtitle Controls */}
      <div className="rounded-[10px] border border-[#E6E6E6] bg-[#FAFAFA] p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div>
          <label
            htmlFor={`auth-card-title-${activePortal}`}
            className="block text-[11.5px] font-semibold text-[#1A1A1A] mb-1"
          >
            Form Card Heading ({activePortal === 'customer' ? 'Customer' : 'Admin'})
          </label>
          <input
            id={`auth-card-title-${activePortal}`}
            type="text"
            data-testid={`auth-card-title-input-${activePortal}`}
            value={portalConfig.cardTitle}
            onChange={(e) => updatePortal({ ...portalConfig, cardTitle: e.target.value })}
            placeholder={activePortal === 'customer' ? 'Welcome Back!' : 'Studio Admin'}
            className="w-full h-8 rounded-[7px] border border-[#D4D4D4] bg-white px-2.5 text-[12px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
          />
        </div>
        <div>
          <label
            htmlFor={`auth-card-subtitle-${activePortal}`}
            className="block text-[11.5px] font-semibold text-[#1A1A1A] mb-1"
          >
            Form Card Subtitle
          </label>
          <input
            id={`auth-card-subtitle-${activePortal}`}
            type="text"
            data-testid={`auth-card-subtitle-input-${activePortal}`}
            value={portalConfig.cardSubtitle}
            onChange={(e) => updatePortal({ ...portalConfig, cardSubtitle: e.target.value })}
            placeholder="Short message under the login title"
            className="w-full h-8 rounded-[7px] border border-[#D4D4D4] bg-white px-2.5 text-[12px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
          />
        </div>
      </div>

      {/* Playback Controls Bar */}
      <div className="rounded-[10px] border border-[#E6E6E6] bg-[#FAFAFA] p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <label className="flex items-center justify-between gap-3 rounded-[8px] border border-[#E3E3E3] bg-white px-3.5 py-2.5 cursor-pointer">
          <div>
            <span className="block text-[12.5px] font-semibold text-[#1A1A1A]">
              Auto-play Slider
            </span>
            <span className="block text-[11px] text-[#616161]">
              Rotate active {activePortal === 'customer' ? 'Customer' : 'Admin'} login slides automatically
            </span>
          </div>
          <input
            type="checkbox"
            checked={autoPlayEnabled}
            onChange={(e) =>
              updatePortal({
                ...portalConfig,
                autoPlaySlider: e.target.checked,
              })
            }
            className="w-4 h-4 accent-[#1A1A1A] cursor-pointer shrink-0"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[8px] border border-[#E3E3E3] bg-white px-3.5 py-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#4A4A4A] shrink-0" />
            <div>
              <label
                htmlFor={`auth-slide-duration-${activePortal}`}
                className="block text-[12.5px] font-semibold text-[#1A1A1A]"
              >
                Slide Duration
              </label>
              <span className="block text-[11px] text-[#616161] tabular-nums">
                {durationSeconds}s per slide
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  updatePortal({
                    ...portalConfig,
                    slideDurationSeconds: preset,
                  })
                }
                className={`h-7 px-2 rounded-[6px] text-[11.5px] font-medium border transition-colors cursor-pointer tabular-nums ${
                  durationSeconds === preset
                    ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                    : 'bg-[#FAFAFA] text-[#4A4A4A] border-[#D4D4D4] hover:text-[#1A1A1A]'
                }`}
              >
                {preset}s
              </button>
            ))}
            <input
              id={`auth-slide-duration-${activePortal}`}
              type="number"
              min={MIN_AUTH_SLIDE_DURATION_SECONDS}
              max={MAX_AUTH_SLIDE_DURATION_SECONDS}
              value={durationSeconds}
              onChange={(e) =>
                updatePortal({
                  ...portalConfig,
                  slideDurationSeconds: clampAuthSlideDurationSeconds(e.target.value),
                })
              }
              className="w-14 h-7 rounded-[6px] border border-[#D4D4D4] bg-[#FAFAFA] px-2 text-[12px] font-medium text-[#1A1A1A] text-center tabular-nums focus:bg-white focus:outline-none focus:border-[#1A1A1A]"
            />
          </div>
        </div>
      </div>

      {/* Slides List */}
      <div className="space-y-3">
        {slides.map((slide, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === slides.length - 1;
          const canDelete = slides.length > 1;
          return (
            <div
              key={slide.id}
              data-testid={`auth-slide-card-${activePortal}-${idx + 1}`}
              className={`rounded-[10px] border p-3.5 transition-colors space-y-3 ${
                slide.active
                  ? 'border-[#E3E3E3] bg-white'
                  : 'border-[#E5E7EB] bg-[#FAFAFA] opacity-85'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-[6px] bg-[#1A1A1A] text-white text-[11px] font-semibold tabular-nums">
                    Slide {idx + 1}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      slide.active
                        ? 'bg-[#D1F7C4] text-[#008060]'
                        : 'bg-[#EFEFEF] text-[#616161]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        slide.active ? 'bg-[#008060]' : 'bg-[#616161]'
                      }`}
                    />
                    {slide.active ? 'Active' : 'Hidden'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isFirst}
                    onClick={() => updatePortal(moveAuthSlide(portalConfig, slide.id, 'up'))}
                    aria-label={`Move Slide ${idx + 1} up`}
                    className={`inline-flex items-center gap-1 h-7 px-2 rounded-[6px] border text-[11.5px] font-medium transition-colors ${
                      isFirst
                        ? 'border-[#EAEAEA] text-[#BDBDBD] bg-[#FAFAFA] cursor-not-allowed'
                        : 'border-[#D4D4D4] text-[#303030] bg-white hover:bg-[#F5F5F5] cursor-pointer'
                    }`}
                  >
                    <ArrowUp className="w-3 h-3" />
                    <span className="hidden sm:inline">Up</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLast}
                    onClick={() => updatePortal(moveAuthSlide(portalConfig, slide.id, 'down'))}
                    aria-label={`Move Slide ${idx + 1} down`}
                    className={`inline-flex items-center gap-1 h-7 px-2 rounded-[6px] border text-[11.5px] font-medium transition-colors ${
                      isLast
                        ? 'border-[#EAEAEA] text-[#BDBDBD] bg-[#FAFAFA] cursor-not-allowed'
                        : 'border-[#D4D4D4] text-[#303030] bg-white hover:bg-[#F5F5F5] cursor-pointer'
                    }`}
                  >
                    <ArrowDown className="w-3 h-3" />
                    <span className="hidden sm:inline">Down</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updatePortal(toggleAuthSlideActive(portalConfig, slide.id))}
                    className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-[6px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                      slide.active
                        ? 'border-[#A7E6BE] bg-[#E3F5EE] text-[#008060] hover:bg-[#D1F7C4]'
                        : 'border-[#D4D4D4] bg-white text-[#4A4A4A] hover:bg-[#F5F5F5]'
                    }`}
                  >
                    {slide.active ? (
                      <>
                        <Eye className="w-3 h-3" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>Hidden</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!canDelete}
                    onClick={() => updatePortal(deleteAuthSlide(portalConfig, slide.id))}
                    aria-label={`Delete Slide ${idx + 1}`}
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-[6px] border transition-colors ${
                      canDelete
                        ? 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer'
                        : 'border-[#EAEAEA] bg-[#FAFAFA] text-[#BDBDBD] cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <CmsImageField
                label={`Slide ${idx + 1} Background Image (leave blank to reuse Hero Cover)`}
                recommendedSize="1920 × 1080px"
                value={slide.image}
                onChange={(url) =>
                  updatePortal(updateAuthSlide(portalConfig, slide.id, { image: url }))
                }
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`auth-slide-headline-${slide.id}`}
                    className="block text-[11.5px] font-medium text-[#4A4A4A] mb-1"
                  >
                    Headline (new line = stacked line)
                  </label>
                  <textarea
                    id={`auth-slide-headline-${slide.id}`}
                    rows={3}
                    data-testid={`auth-slide-headline-${activePortal}-${idx + 1}`}
                    value={slide.headline}
                    onChange={(e) =>
                      updatePortal(
                        updateAuthSlide(portalConfig, slide.id, {
                          headline: e.target.value,
                        })
                      )
                    }
                    placeholder={'Play Bold.\nGear Up.\nPerform Anywhere.'}
                    className="w-full rounded-[7px] border border-[#D4D4D4] bg-[#FAFAFA] px-2.5 py-2 text-[12px] text-[#1A1A1A] focus:bg-white focus:outline-none focus:border-[#1A1A1A]"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`auth-slide-desc-${slide.id}`}
                    className="block text-[11.5px] font-medium text-[#4A4A4A] mb-1"
                  >
                    Supporting Description
                  </label>
                  <textarea
                    id={`auth-slide-desc-${slide.id}`}
                    rows={3}
                    data-testid={`auth-slide-desc-${activePortal}-${idx + 1}`}
                    value={slide.description}
                    onChange={(e) =>
                      updatePortal(
                        updateAuthSlide(portalConfig, slide.id, {
                          description: e.target.value,
                        })
                      )
                    }
                    placeholder="Short copy under the big login headline"
                    className="w-full rounded-[7px] border border-[#D4D4D4] bg-[#FAFAFA] px-2.5 py-2 text-[12px] text-[#1A1A1A] focus:bg-white focus:outline-none focus:border-[#1A1A1A]"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
