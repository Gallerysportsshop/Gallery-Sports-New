import {
  ArrowDown,
  ArrowUp,
  Clock,
  Eye,
  EyeOff,
  Images,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_HERO_SLIDE_DURATION_SECONDS,
  DEFAULT_SITE_CONTENT,
  type HeroContent,
  MAX_HERO_SLIDES,
  MAX_HERO_SLIDE_DURATION_SECONDS,
  MIN_HERO_SLIDE_DURATION_SECONDS,
  addHeroSlide,
  clampHeroDurationSeconds,
  deleteHeroSlide,
  moveHeroSlide,
  resolveHeroSlides,
  toggleHeroSlideActive,
  updateHeroSlide,
} from '../data/cmsData';
import { CmsImageField } from './CmsFieldControls';

interface CmsHeroSliderManagerProps {
  hero: HeroContent;
  onUpdateHero: (nextHero: HeroContent) => void;
  onEditHeroCopy?: () => void;
  compact?: boolean;
  embedded?: boolean;
}

const DURATION_PRESETS = [5, 10, 15] as const;

export function CmsHeroSliderManager({
  hero,
  onUpdateHero,
  onEditHeroCopy,
  compact = false,
  embedded = false,
}: CmsHeroSliderManagerProps) {
  const slides = resolveHeroSlides(hero);
  const activeCount = slides.filter((s) => s.active && s.image.trim().length > 0).length;
  const durationSeconds = clampHeroDurationSeconds(
    hero.slideDurationSeconds ?? DEFAULT_HERO_SLIDE_DURATION_SECONDS
  );
  const autoPlayEnabled = hero.autoPlaySlider !== false;
  const isVideoMode = hero.backgroundMediaType === 'video';
  const canAddSlide = slides.length < MAX_HERO_SLIDES;

  return (
    <section
      aria-label="Hero Cover Slider"
      data-testid={compact ? 'hero-slider-drawer-manager' : 'hero-slider-manager'}
      className={
        embedded
          ? 'space-y-4'
          : compact
          ? 'rounded-[12px] border border-[#E3E3E3] bg-white p-4 space-y-4'
          : 'rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4'
      }
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="w-9 h-9 rounded-[10px] bg-[#E3F5EE] border border-[#B7E1D2] text-[#008060] flex items-center justify-center shrink-0">
            <Images className="w-4 h-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                Hero Cover Slider
              </h2>
              <span
                data-testid="hero-slider-count-badge"
                className="px-2 py-0.5 rounded-full bg-[#D1F7C4] border border-[#A7E6BE] text-[11px] font-semibold text-[#008060] tabular-nums"
              >
                {activeCount} active · {slides.length}/{MAX_HERO_SLIDES} slides
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F5F5F5] border border-[#E3E3E3] text-[11px] font-medium text-[#4A4A4A] tabular-nums">
                {autoPlayEnabled ? `${durationSeconds}s auto-play` : 'Auto-play paused'}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-[#616161]">
              Upload or paste up to 5 full-bleed hero cover banners. Active slides rotate smoothly every {durationSeconds} seconds ({durationSeconds * 1000}ms).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onEditHeroCopy && (
            <button
              type="button"
              data-testid="hero-slider-edit-copy-btn"
              onClick={onEditHeroCopy}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12px] font-medium cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-[#4A4A4A]" />
              <span>Edit Headline &amp; CTAs</span>
            </button>
          )}
          <button
            type="button"
            data-testid="hero-slider-add-btn"
            disabled={!canAddSlide}
            onClick={() =>
              onUpdateHero(
                addHeroSlide(
                  hero,
                  '',
                  `Gallery Sports hero banner ${slides.length + 1}`
                )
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
              {canAddSlide ? 'Add Banner Slide' : `${MAX_HERO_SLIDES}/${MAX_HERO_SLIDES} Max Slides`}
            </span>
          </button>
        </div>
      </div>

      {/* Video Mode Notice (if admin toggled video banner previously) */}
      {isVideoMode && (
        <div className="rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-amber-900">
            <strong>Video Banner mode</strong> is currently active on the live hero. Switch back to Photo Slider to display these {activeCount} cover slide{activeCount === 1 ? '' : 's'}.
          </p>
          <button
            type="button"
            onClick={() =>
              onUpdateHero({
                ...hero,
                backgroundMediaType: 'image',
              })
            }
            className="h-7 px-2.5 rounded-[6px] bg-amber-900 hover:bg-amber-950 text-white text-[11.5px] font-medium cursor-pointer"
          >
            Switch to Photo Slider
          </button>
        </div>
      )}

      {/* Playback Controls Bar */}
      <div className="rounded-[10px] border border-[#E6E6E6] bg-[#FAFAFA] p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <label className="flex items-center justify-between gap-3 rounded-[8px] border border-[#E3E3E3] bg-white px-3.5 py-2.5 cursor-pointer">
          <div>
            <span className="block text-[12.5px] font-semibold text-[#1A1A1A]">
              Auto-play Slider
            </span>
            <span className="block text-[11px] text-[#616161]">
              Rotate active slides automatically on the storefront
            </span>
          </div>
          <input
            type="checkbox"
            data-testid="hero-slider-autoplay-toggle"
            checked={autoPlayEnabled}
            onChange={(e) =>
              onUpdateHero({
                ...hero,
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
                htmlFor="hero-slide-duration-input"
                className="block text-[12.5px] font-semibold text-[#1A1A1A]"
              >
                Slide Duration
              </label>
              <span className="block text-[11px] text-[#616161] tabular-nums">
                {durationSeconds}s ({durationSeconds * 1000}ms per slide)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  onUpdateHero({
                    ...hero,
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
            <div className="flex items-center gap-1 ml-1">
              <input
                id="hero-slide-duration-input"
                type="number"
                data-testid="hero-slider-duration-input"
                min={MIN_HERO_SLIDE_DURATION_SECONDS}
                max={MAX_HERO_SLIDE_DURATION_SECONDS}
                value={durationSeconds}
                onChange={(e) =>
                  onUpdateHero({
                    ...hero,
                    slideDurationSeconds: clampHeroDurationSeconds(e.target.value),
                  })
                }
                className="w-14 h-7 rounded-[6px] border border-[#D4D4D4] bg-[#FAFAFA] px-2 text-[12px] font-medium text-[#1A1A1A] text-center tabular-nums focus:bg-white focus:outline-none focus:border-[#1A1A1A]"
              />
              <span className="text-[11px] text-[#616161]">sec</span>
            </div>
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
              data-testid={`hero-slide-card-${idx + 1}`}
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
                  {idx === 0 && (
                    <span className="text-[11px] text-[#616161]">
                      Primary default cover
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`hero-slide-up-${idx + 1}`}
                    disabled={isFirst}
                    onClick={() => onUpdateHero(moveHeroSlide(hero, slide.id, 'up'))}
                    aria-label={`Move Slide ${idx + 1} up`}
                    title="Move Up"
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
                    data-testid={`hero-slide-down-${idx + 1}`}
                    disabled={isLast}
                    onClick={() => onUpdateHero(moveHeroSlide(hero, slide.id, 'down'))}
                    aria-label={`Move Slide ${idx + 1} down`}
                    title="Move Down"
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
                    data-testid={`hero-slide-toggle-${idx + 1}`}
                    onClick={() => onUpdateHero(toggleHeroSlideActive(hero, slide.id))}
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
                    data-testid={`hero-slide-delete-${idx + 1}`}
                    disabled={!canDelete}
                    onClick={() => onUpdateHero(deleteHeroSlide(hero, slide.id))}
                    aria-label={`Delete Slide ${idx + 1}`}
                    title={
                      canDelete
                        ? `Delete Slide ${idx + 1}`
                        : 'Keep at least 1 hero cover slide'
                    }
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
                label={`Slide ${idx + 1} Cover Banner`}
                recommendedSize="1920 × 1080px"
                value={slide.image}
                defaultUrl={
                  idx === 0 ? DEFAULT_SITE_CONTENT.hero.backgroundImage : undefined
                }
                onChange={(url) =>
                  onUpdateHero(updateHeroSlide(hero, slide.id, { image: url }))
                }
              />

              <div>
                <label
                  htmlFor={`hero-slide-alt-${slide.id}`}
                  className="block text-[11.5px] font-medium text-[#4A4A4A] mb-1"
                >
                  Banner Alt Text (Accessibility &amp; SEO)
                </label>
                <input
                  id={`hero-slide-alt-${slide.id}`}
                  type="text"
                  value={slide.alt ?? ''}
                  onChange={(e) =>
                    onUpdateHero(
                      updateHeroSlide(hero, slide.id, { alt: e.target.value })
                    )
                  }
                  placeholder={`Gallery Sports hero banner ${idx + 1}`}
                  className="w-full h-8 rounded-[7px] border border-[#D4D4D4] bg-[#FAFAFA] px-2.5 text-[12px] text-[#1A1A1A] focus:bg-white focus:outline-none focus:border-[#1A1A1A]"
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
