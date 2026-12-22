import { useState } from 'react';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import type { GooglePortal } from '../hooks/useGoogleSignIn';

export function GoogleLogoIcon({ className = 'w-[18px] h-[18px]' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.17 7.17 0 0 1 0-4.58v-3.1H1.26a12 12 0 0 0 0 10.78l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.18 15.23 0 12 0A12 12 0 0 0 1.26 6.61l4.01 3.1C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

interface ContinueWithGoogleButtonProps {
  loading?: boolean;
  disabled?: boolean;
  label?: string;
  onClick: () => void;
  testId?: string;
}

export function ContinueWithGoogleButton({
  loading = false,
  disabled = false,
  label = 'Continue with Google',
  onClick,
  testId,
}: ContinueWithGoogleButtonProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      data-testid={testId}
      whileHover={disabled || loading ? undefined : { y: -1, boxShadow: '0 6px 18px rgba(0,0,0,0.06)' }}
      whileTap={disabled || loading ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.16 }}
      className="w-full h-12 px-5 rounded-full bg-white hover:bg-[#F9FAFB] disabled:opacity-60 border border-[#E5E7EB] text-[#111111] text-[14px] font-medium transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-[#4B5563]" />
          <span>Connecting to Google...</span>
        </>
      ) : (
        <>
          <GoogleLogoIcon className="w-[18px] h-[18px] shrink-0" />
          <span>{label}</span>
        </>
      )}
    </motion.button>
  );
}

export function ShopifyAuthDivider({ label = 'Or continue with:' }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3" aria-hidden="true">
      <div className="flex-1 h-px bg-[#EFEFEF]" />
      <span className="text-[12px] font-normal text-[#9CA3AF] select-none whitespace-nowrap">
        {label}
      </span>
      <div className="flex-1 h-px bg-[#EFEFEF]" />
    </div>
  );
}

interface ShopifyPasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  error?: string;
  required?: boolean;
}

export function ShopifyPasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = 'Input your password',
  autoComplete = 'current-password',
  error,
  required = true,
}: ShopifyPasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          className="w-full h-12 pl-4 pr-11 rounded-[10px] bg-white border border-[#E5E7EB] text-[14px] text-[#111111] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/8 transition-all"
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-[#9CA3AF] hover:text-[#111111] hover:bg-[#F3F4F6] flex items-center justify-center transition-colors cursor-pointer"
        >
          {visible ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
        </button>
      </div>
      {error && <p className="mt-1 text-[12px] text-red-700">{error}</p>}
    </div>
  );
}

interface GooglePreviewAccountPickerProps {
  portal: GooglePortal;
  loading: boolean;
  onCancel: () => void;
  onSelectAccount: (email: string, fullName?: string) => void;
}

export function GooglePreviewAccountPicker({
  portal,
  loading,
  onCancel,
  onSelectAccount,
}: GooglePreviewAccountPickerProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('Please enter a valid Google email address.');
      return;
    }
    setLocalError(null);
    onSelectAccount(cleanEmail, name.trim() || undefined);
  };

  return (
    <motion.div
      data-testid={`${portal}-google-preview-picker`}
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.22 }}
      className="mt-3 rounded-2xl bg-[#F9FAFB] border border-[#E5E7EB] p-3.5 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[12.5px] font-semibold text-[#111111] flex items-center gap-1.5">
            <GoogleLogoIcon className="w-3.5 h-3.5" />
            <span>Preview Google Sign-In</span>
          </p>
          <p className="text-[11.5px] text-[#6B7280] leading-[1.4] mt-0.5">
            Demo mode while Google OAuth keys aren&apos;t connected yet.{' '}
            {portal === 'admin'
              ? 'Only authorized allowlist emails can enter Studio.'
              : 'Creates a real customer record linked to People → Customers.'}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close Google preview picker"
          onClick={onCancel}
          className="w-6 h-6 rounded-full text-[#6B7280] hover:text-[#111111] hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <input
          type="email"
          data-testid={`${portal}-google-preview-email`}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setLocalError(null);
          }}
          placeholder="name@gmail.com"
          className="w-full h-10 px-3.5 rounded-[10px] bg-white border border-[#E5E7EB] text-[13px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/8"
        />
        {portal === 'customer' && (
          <input
            type="text"
            data-testid="customer-google-preview-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name (optional)"
            className="w-full h-10 px-3.5 rounded-[10px] bg-white border border-[#E5E7EB] text-[13px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/8"
          />
        )}
        {localError && <p className="text-[11.5px] text-red-700">{localError}</p>}
        <button
          type="submit"
          disabled={loading}
          data-testid={`${portal}-google-preview-submit`}
          className="w-full h-10 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] disabled:opacity-60 text-white text-[12.5px] font-medium transition-colors cursor-pointer"
        >
          {loading ? 'Verifying...' : 'Continue with this Google account'}
        </button>
      </form>
    </motion.div>
  );
}
