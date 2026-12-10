import { ChangeEvent, useId, useState } from 'react';
import { Film, ImagePlus, RotateCcw } from 'lucide-react';
import { ASSETS } from '../data/padelonData';
import { sanitizeMediaUrl } from '../data/shopData';

const QUICK_IMAGE_PRESETS = [
  { label: 'Hero Player', url: ASSETS.heroPlayer },
  { label: 'Racket & Court', url: ASSETS.racketCourt },
  { label: 'Action Serve', url: ASSETS.actionBlur },
  { label: 'Female Player', url: ASSETS.femalePlayer },
  { label: 'Overhead Court', url: ASSETS.overheadCourt },
  { label: 'Coach Studio', url: ASSETS.coachPortrait },
  {
    label: 'Founder Portrait',
    url: '/src/assets/images/about_founder_portrait_1796314174437.jpg',
  },
  {
    label: 'Director & CMO',
    url: '/src/assets/images/about_partner_ops_1796314175163.jpg',
  },
];

async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or SVG).');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl || file.type === 'image/svg+xml') {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputType =
          file.type === 'image/png' || file.type === 'image/webp'
            ? 'image/png'
            : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, 0.86));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

interface CmsTextFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  placeholder?: string;
}

export function CmsTextField({
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
}: CmsTextFieldProps) {
  const inputId = useId();
  return (
    <div>
      <label
        htmlFor={inputId}
        className="block text-[12px] font-medium text-[#374151] mb-1.5"
      >
        {label}
      </label>
      {multiline ? (
        <textarea
          id={inputId}
          rows={3}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-3 py-2 text-[13px] leading-[1.5] text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
        />
      ) : (
        <input
          id={inputId}
          type="text"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-9 rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-3 text-[13px] text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
        />
      )}
    </div>
  );
}

interface CmsNumberFieldProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  step?: number;
}

export function CmsNumberField({
  label,
  value,
  onChange,
  step = 1,
}: CmsNumberFieldProps) {
  const inputId = useId();
  return (
    <div>
      <label
        htmlFor={inputId}
        className="block text-[12px] font-medium text-[#374151] mb-1.5"
      >
        {label}
      </label>
      <input
        id={inputId}
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className="w-full h-9 rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-3 text-[13px] text-[#111111] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
      />
    </div>
  );
}

interface CmsToggleFieldProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  hint?: string;
}

export function CmsToggleField({ label, checked, onChange, hint }: CmsToggleFieldProps) {
  const toggleId = useId();
  return (
    <label
      htmlFor={toggleId}
      className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] bg-[#FAFAFB] px-3 py-2.5 cursor-pointer"
    >
      <div className="min-w-0">
        <span className="block text-[12.5px] font-medium text-[#111111]">{label}</span>
        {hint && <span className="block text-[11px] text-[#6B7280]">{hint}</span>}
      </div>
      <input
        id={toggleId}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[#111111] cursor-pointer shrink-0"
      />
    </label>
  );
}

interface CmsImageFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  defaultUrl?: string;
  isLogo?: boolean;
  allowClear?: boolean;
  previewBg?: 'light' | 'dark' | 'yellow';
  recommendedSize?: string;
}

export function CmsImageField({
  label,
  value,
  onChange,
  defaultUrl,
  isLogo = false,
  allowClear = false,
  previewBg = 'light',
  recommendedSize,
}: CmsImageFieldProps) {
  const inputId = useId();
  const fileId = useId();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file);
      if (compressed) {
        onChange(compressed);
      } else {
        setUploadError('Unable to read image data from the selected file.');
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const previewSurfaceClass =
    previewBg === 'yellow'
      ? 'bg-[#FFFE54] p-1.5'
      : previewBg === 'dark'
      ? 'bg-[#01182c] p-1.5'
      : isLogo
      ? 'bg-[#111111]/5 p-1.5'
      : 'bg-[#ECEEF1]';

  return (
    <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
          <span className="text-[12px] font-medium text-[#374151]">{label}</span>
          {recommendedSize && (
            <span
              data-testid="image-recommended-size"
              className="text-[11px] font-normal text-[#6B7280] tabular-nums"
            >
              ({recommendedSize})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          {allowClear && value && (
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                onChange('');
              }}
              className="text-[11px] font-medium text-red-600 hover:text-red-700 cursor-pointer"
            >
              Remove logo
            </button>
          )}
          {defaultUrl !== undefined && value !== defaultUrl && (
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                onChange(defaultUrl);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#555555] hover:text-[#111111] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset image
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`w-16 h-16 rounded-lg overflow-hidden border border-black/[0.08] shrink-0 flex items-center justify-center ${previewSurfaceClass}`}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className={`w-full h-full ${isLogo ? 'object-contain' : 'object-cover'}`}
            />
          ) : (
            <span
              className={`text-[10.5px] text-center px-1 leading-tight ${
                previewBg === 'dark' ? 'text-white/75' : 'text-[#6B7280]'
              }`}
            >
              Default
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={fileId}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-[#FFFE54] text-white hover:text-[#111111] text-[12px] font-medium transition-colors cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{uploading ? 'Processing...' : isLogo ? 'Upload Logo' : 'Upload Image'}</span>
            </label>
            <input
              id={fileId}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          <input
            id={inputId}
            type="text"
            aria-label={`${label} URL`}
            value={value}
            onChange={(e) => {
              setUploadError(null);
              onChange(e.target.value);
            }}
            placeholder={
              isLogo
                ? 'Paste logo URL (PNG/SVG) or upload file...'
                : 'Paste image URL or upload file...'
            }
            className="w-full h-8 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
          />
        </div>
      </div>

      {uploadError && (
        <p role="alert" className="text-[11.5px] font-medium text-red-600">
          {uploadError}
        </p>
      )}

      {!isLogo && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-[#6B7280] mr-1">Library:</span>
          {QUICK_IMAGE_PRESETS.slice(0, 6).map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.url)}
              className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors cursor-pointer ${
                value === preset.url
                  ? 'bg-[#FFFE54] border-[#111111]/25 text-[#111111] font-medium'
                  : 'bg-white border-black/[0.08] text-[#4B5563] hover:text-[#111111]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface CmsVideoFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  posterUrl?: string;
}

const MAX_VIDEO_FILE_BYTES = 15 * 1024 * 1024;

export function CmsVideoField({
  label,
  value,
  onChange,
  posterUrl,
}: CmsVideoFieldProps) {
  const inputId = useId();
  const fileId = useId();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const safePreviewUrl = sanitizeMediaUrl(value, true);

  const handleVideoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setUploadError('Please select a valid video file (MP4, WebM, or OGG).');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_VIDEO_FILE_BYTES) {
      setUploadError('Video file exceeds 15MB browser upload limit. Paste a hosted MP4/WebM URL instead.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    setUploadError(null);
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError('Failed to read the selected video file.');
      setUploading(false);
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const clean = sanitizeMediaUrl(dataUrl, true);
      if (clean) {
        onChange(clean);
      } else {
        setUploadError('Unable to use the selected video file.');
      }
      setUploading(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-[12px] font-medium text-[#374151]">{label}</span>
          <span className="text-[11px] text-[#6B7280]">(MP4 / WebM loop, muted)</span>
        </div>
        {value && (
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              onChange('');
            }}
            className="text-[11px] font-medium text-red-600 hover:text-red-700 cursor-pointer"
          >
            Clear video
          </button>
        )}
      </div>

      {safePreviewUrl && (
        <div className="relative rounded-lg overflow-hidden border border-black/[0.08] bg-[#01182c] h-36">
          <video
            key={safePreviewUrl}
            src={safePreviewUrl}
            poster={posterUrl}
            autoPlay
            muted
            loop
            playsInline
            className="w-full h-full object-cover"
          />
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10.5px] font-medium">
            Video Preview (Muted Loop)
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={fileId}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-[#FFFE54] text-white hover:text-[#111111] text-[12px] font-medium transition-colors cursor-pointer"
        >
          <Film className="w-3.5 h-3.5" />
          <span>{uploading ? 'Loading video...' : 'Upload Video'}</span>
        </label>
        <input
          id={fileId}
          data-testid="cms-hero-video-file-input"
          type="file"
          accept="video/mp4,video/webm,video/ogg"
          onChange={handleVideoFileChange}
          className="sr-only"
        />
        <span className="text-[11px] text-[#6B7280]">or paste direct MP4/WebM URL below</span>
      </div>

      <input
        id={inputId}
        type="text"
        data-testid="cms-hero-video-url-input"
        aria-label={`${label} URL`}
        value={value}
        onChange={(e) => {
          const raw = e.target.value;
          if (!raw.trim()) {
            setUploadError(null);
            onChange('');
            return;
          }
          const lower = raw.trim().toLowerCase();
          if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
            setUploadError('Unsafe URL scheme rejected. Use https://, /assets/..., or upload a video.');
            return;
          }
          setUploadError(null);
          onChange(raw);
        }}
        placeholder="https://example.com/hero-banner.mp4"
        className="w-full h-8 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
      />

      {uploadError && (
        <p role="alert" className="text-[11.5px] font-medium text-red-600">
          {uploadError}
        </p>
      )}
    </div>
  );
}

