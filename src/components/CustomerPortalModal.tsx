import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Gift,
  Loader2,
  LogOut,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { mergeAuthShowcaseConfig } from '../data/authShowcaseData';
import {
  CustomerAuthFormErrors,
  CustomerOrderRecord,
  CustomerProfile,
  CustomerProfileFormErrors,
  formatOrderStageLabel,
  normalizeOrderId,
  validateCustomerProfileUpdate,
  validateCustomerSignIn,
  validateCustomerSignUp,
} from '../data/customerPortalData';
import { CartItem, calculateCartTotals, formatTakaPrice } from '../data/shopData';
import { useGoogleSignIn } from '../hooks/useGoogleSignIn';
import {
  type LoyaltyBalanceSummary,
  formatLoyaltyEarnStatusLabel,
  formatLoyaltyEntryTypeLabel,
  formatPointsLabel,
} from '../data/loyaltyLogic';
import { OrderInvoiceModal } from './CmsPrintableDocuments';
import { OrderStatusTrackerCard } from './OrderStatusTrackerCard';
import {
  ContinueWithGoogleButton,
  GooglePreviewAccountPicker,
  ShopifyAuthDivider,
  ShopifyPasswordInput,
} from './ShopifyAuthUI';
import { SplitAuthShowcase } from './SplitAuthShowcase';

interface CustomerPortalModalProps {
  isOpen: boolean;
  customer: CustomerProfile | null;
  orders: CustomerOrderRecord[];
  cart: CartItem[];
  loyaltySummary?: LoyaltyBalanceSummary | null;
  onRefreshLoyalty?: () => Promise<void> | void;
  onClose: () => void;
  onSignIn: (profile: CustomerProfile, token: string) => void;
  onSignOut: () => void;
  onUpdateProfile: (
    updates: Pick<CustomerProfile, 'fullName' | 'email' | 'phone' | 'address' | 'city'>
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onReorderOrder: (order: CustomerOrderRecord) => void;
  onOpenCart: () => void;
  onBrowseShop: () => void;
  onRefreshOrders?: (profile: CustomerProfile) => Promise<void> | void;
  onTrackOrderById?: (
    orderId: string
  ) => Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }>;
}

type AuthTab = 'signin' | 'signup';
type PortalTab = 'profile' | 'loyalty' | 'status' | 'bag' | 'orders';

export function CustomerPortalModal({
  isOpen,
  customer,
  orders,
  cart,
  loyaltySummary,
  onRefreshLoyalty,
  onClose,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onReorderOrder,
  onOpenCart,
  onBrowseShop,
  onRefreshOrders,
  onTrackOrderById,
}: CustomerPortalModalProps) {
  const { content } = useCms();
  const { global } = content;
  const customerShowcase = mergeAuthShowcaseConfig(content.authShowcase).customer;
  const [authTab, setAuthTab] = useState<AuthTab>('signin');
  const [activeTab, setActiveTab] = useState<PortalTab>('profile');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [trackOrderInput, setTrackOrderInput] = useState<string>('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<CustomerOrderRecord | null>(null);

  // Sign-In / Sign-Up Form State
  const [fullName, setFullName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authErrors, setAuthErrors] = useState<CustomerAuthFormErrors>({});
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authServerError, setAuthServerError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [errorKey, setErrorKey] = useState(0);

  const handleCustomerGoogleSuccess = useCallback(
    (payload: Record<string, unknown>) => {
      if (
        typeof payload.token !== 'string' ||
        !payload.customer ||
        typeof payload.customer !== 'object'
      ) {
        setAuthServerError('Unable to complete Google sign-in.');
        return;
      }
      setAuthServerError(null);
      setPassword('');
      onSignIn(payload.customer as CustomerProfile, payload.token);
      setActiveTab('profile');
    },
    [onSignIn]
  );

  const handleCustomerGoogleError = useCallback((message: string) => {
    setAuthServerError(message);
    setErrorKey((k) => k + 1);
  }, []);

  const googleAuth = useGoogleSignIn({
    portal: 'customer',
    onSuccess: handleCustomerGoogleSuccess,
    onError: handleCustomerGoogleError,
  });

  // Profile Edit State
  const [profileForm, setProfileForm] = useState({
    fullName: customer?.fullName ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
    address: customer?.address ?? '',
    city: customer?.city ?? '',
  });
  const [profileErrors, setProfileErrors] = useState<CustomerProfileFormErrors>({});
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileServerError, setProfileServerError] = useState<string | null>(null);

  useEffect(() => {
    if (customer) {
      setProfileForm({
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        city: customer.city,
      });
    }
  }, [customer]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !customer) return;
    if (onRefreshOrders && (activeTab === 'status' || activeTab === 'orders' || activeTab === 'profile')) {
      void onRefreshOrders(customer);
    }
    if (onRefreshLoyalty && (activeTab === 'profile' || activeTab === 'loyalty' || activeTab === 'orders')) {
      void onRefreshLoyalty();
    }
  }, [isOpen, customer, activeTab, onRefreshOrders, onRefreshLoyalty]);

  useEffect(() => {
    if (orders.length === 0) {
      setSelectedOrderId('');
      return;
    }
    const stillPresent = orders.some(
      (o) => normalizeOrderId(o.orderId) === normalizeOrderId(selectedOrderId)
    );
    if (!stillPresent) {
      setSelectedOrderId(normalizeOrderId(orders[0].orderId));
    }
  }, [orders, selectedOrderId]);

  const activeTrackedOrder =
    orders.find((o) => normalizeOrderId(o.orderId) === normalizeOrderId(selectedOrderId)) ??
    orders[0] ??
    null;

  const handleManualRefreshOrders = async () => {
    if (!customer || !onRefreshOrders) return;
    setRefreshingOrders(true);
    try {
      await onRefreshOrders(customer);
    } finally {
      setRefreshingOrders(false);
    }
  };

  const handleTrackByOrderId = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeOrderId(trackOrderInput);
    if (!cleaned) {
      setTrackError('Please enter your Order ID (for example: GS-XXXXX).');
      return;
    }

    setTrackError(null);

    if (onTrackOrderById) {
      setTrackLoading(true);
      try {
        const res = await onTrackOrderById(cleaned);
        if (res.ok) {
          setSelectedOrderId(normalizeOrderId(res.order.orderId));
          setTrackOrderInput('');
          return;
        }
        const localMatch = orders.find((o) => normalizeOrderId(o.orderId) === cleaned);
        if (localMatch) {
          setSelectedOrderId(cleaned);
          setTrackOrderInput('');
        } else {
          setTrackError(res.error);
        }
      } finally {
        setTrackLoading(false);
      }
      return;
    }

    const localMatch = orders.find((o) => normalizeOrderId(o.orderId) === cleaned);
    if (localMatch) {
      setSelectedOrderId(cleaned);
      setTrackOrderInput('');
    } else {
      setTrackError(`Order #${cleaned} was not found.`);
    }
  };

  const totals = calculateCartTotals(cart);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthServerError(null);

    if (authTab === 'signin') {
      const validation = validateCustomerSignIn(emailOrPhone, password);
      if (!validation.isValid) {
        setAuthErrors(validation.errors);
        return;
      }
      setAuthErrors({});
      setAuthSubmitting(true);
      try {
        const response = await fetch('/api/customers/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emailOrPhone: emailOrPhone.trim(),
            password,
          }),
        });
        const data = (await response.json()) as {
          token?: string;
          customer?: CustomerProfile;
          error?: string;
        };
        if (!response.ok || !data.customer || !data.token) {
          setAuthServerError(data.error || 'Invalid email/phone or password.');
          setErrorKey((k) => k + 1);
          return;
        }
        setPassword('');
        onSignIn(data.customer, data.token);
        setActiveTab('profile');
      } catch {
        setAuthServerError('Unable to reach server. Please try again.');
        setErrorKey((k) => k + 1);
      } finally {
        setAuthSubmitting(false);
      }
      return;
    }

    const validation = validateCustomerSignUp(fullName, emailOrPhone, password);
    if (!validation.isValid) {
      setAuthErrors(validation.errors);
      return;
    }

    setAuthErrors({});
    setAuthSubmitting(true);
    try {
      const response = await fetch('/api/customers/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          emailOrPhone: emailOrPhone.trim(),
          password,
        }),
      });
      const data = (await response.json()) as {
        token?: string;
        customer?: CustomerProfile;
        error?: string;
      };
      if (!response.ok || !data.customer || !data.token) {
        setAuthServerError(data.error || 'Unable to create customer account.');
        return;
      }
      setPassword('');
      onSignIn(data.customer, data.token);
      setActiveTab('profile');
    } catch {
      setAuthServerError('Unable to reach server. Please try again.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    setProfileServerError(null);
    const validation = validateCustomerProfileUpdate(profileForm);
    if (!validation.isValid) {
      setProfileErrors(validation.errors);
      return;
    }
    setProfileErrors({});
    setProfileSaving(true);
    try {
      const result = await onUpdateProfile({
        fullName: profileForm.fullName.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
        address: profileForm.address.trim(),
        city: profileForm.city.trim(),
      });
      if (!result.ok) {
        setProfileServerError(result.error);
        return;
      }
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2200);
    } finally {
      setProfileSaving(false);
    }
  };

  const initials = (customer?.fullName || global.brandName || 'GS')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <AnimatePresence>
      {isOpen && !customer && (
        <div
          className="fixed inset-0 z-[75] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Customer Portal"
          data-testid="customer-portal-modal"
        >
          <SplitAuthShowcase portal="customer" onBackToWebsite={onClose}>
            <AnimatePresence mode="wait">
              <motion.div
                key={`cust-header-${authTab}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="mb-7"
              >
                <h1 className="font-sans text-[30px] sm:text-[32px] font-bold tracking-[-0.03em] leading-[1.15] text-[#0A0A0A]">
                  {authTab === 'signin' ? customerShowcase.cardTitle : 'Create Account'}
                </h1>
                <p className="mt-2 text-[14px] leading-[1.45] text-[#6B7280]">
                  {authTab === 'signin'
                    ? customerShowcase.cardSubtitle
                    : `Sign up to save shipping details and track every order live.`}
                </p>
              </motion.div>
            </AnimatePresence>

            <form onSubmit={handleAuthSubmit} noValidate className="space-y-4">
              <AnimatePresence initial={false}>
                {authTab === 'signup' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -6 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <label
                      htmlFor="customer-auth-fullname"
                      className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                    >
                      Full Name
                    </label>
                    <input
                      id="customer-auth-fullname"
                      type="text"
                      placeholder="Input your full name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        setAuthErrors((prev) => ({ ...prev, fullName: undefined }));
                      }}
                      className="w-full h-12 px-4 rounded-[10px] bg-white text-[14px] text-[#111111] placeholder:text-[#A1A1AA] border border-[#E5E7EB] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/8 transition-all"
                    />
                    {authErrors.fullName && (
                      <p className="mt-1 text-[12px] text-red-700">{authErrors.fullName}</p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label
                  htmlFor="customer-auth-email"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="customer-auth-email"
                  type="text"
                  placeholder="Input your email or phone"
                  value={emailOrPhone}
                  onChange={(e) => {
                    setEmailOrPhone(e.target.value);
                    setAuthErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  className="w-full h-12 px-4 rounded-[10px] bg-white text-[14px] text-[#111111] placeholder:text-[#A1A1AA] border border-[#E5E7EB] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/8 transition-all"
                />
                {authErrors.email && (
                  <p className="mt-1 text-[12px] text-red-700">{authErrors.email}</p>
                )}
              </div>

              <ShopifyPasswordInput
                id="customer-auth-password"
                label="Password"
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  setAuthErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder={authTab === 'signin' ? 'Input your password' : 'Minimum 6 characters'}
                autoComplete={authTab === 'signin' ? 'current-password' : 'new-password'}
                error={authErrors.password}
              />

              {authTab === 'signin' && (
                <div className="flex items-center justify-between gap-2 pt-0.5 text-[12.5px]">
                  <label className="inline-flex items-center gap-2 text-[#6B7280] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[#D1D5DB] text-[#0A0A0A] accent-[#0A0A0A] cursor-pointer"
                    />
                    <span>Remember Me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotHint((v) => !v)}
                    className="text-[#6B7280] hover:text-[#111111] transition-colors cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <AnimatePresence>
                {authTab === 'signin' && showForgotHint && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="text-[12px] text-[#4B5563] bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 leading-[1.45] overflow-hidden"
                  >
                    Use <span className="font-medium text-[#111111]">Continue with Google</span> for instant access, or reach out via Contact Us for password help.
                  </motion.p>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {authServerError && (
                  <motion.div
                    key={`cust-err-${errorKey}`}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.32 }}
                    role="alert"
                    data-testid="customer-auth-error"
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-[12.5px] text-red-700"
                  >
                    {authServerError}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={authSubmitting || googleAuth.connecting}
                data-testid="customer-auth-submit"
                whileHover={authSubmitting || googleAuth.connecting ? undefined : { scale: 1.01 }}
                whileTap={authSubmitting || googleAuth.connecting ? undefined : { scale: 0.985 }}
                className="w-full h-12 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] disabled:opacity-60 text-white text-[14.5px] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {authSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{authTab === 'signin' ? 'Logging in...' : 'Creating account...'}</span>
                  </>
                ) : authTab === 'signin' ? (
                  'Login'
                ) : (
                  'Create Account'
                )}
              </motion.button>
            </form>

            <ShopifyAuthDivider label="Or continue with:" />

            <ContinueWithGoogleButton
              loading={googleAuth.connecting}
              disabled={authSubmitting}
              testId="customer-google-signin-btn"
              onClick={() => {
                setAuthServerError(null);
                setAuthErrors({});
                void googleAuth.startGoogleSignIn();
              }}
            />

            <AnimatePresence>
              {googleAuth.showPreviewPicker && (
                <GooglePreviewAccountPicker
                  portal="customer"
                  loading={googleAuth.connecting}
                  onCancel={() => googleAuth.setShowPreviewPicker(false)}
                  onSelectAccount={(selectedEmail, selectedName) => {
                    setAuthServerError(null);
                    void googleAuth.submitPreviewGoogleAccount(selectedEmail, selectedName);
                  }}
                />
              )}
            </AnimatePresence>

            <p className="mt-6 text-[13px] text-[#6B7280] text-center">
              {authTab === 'signin' ? (
                <>
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    data-testid="toggle-auth-mode-btn"
                    onClick={() => {
                      setAuthTab('signup');
                      setAuthErrors({});
                      setAuthServerError(null);
                      setShowForgotHint(false);
                    }}
                    className="font-semibold text-[#111111] hover:underline underline-offset-2 cursor-pointer"
                  >
                    Sign up here
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    data-testid="toggle-auth-mode-btn"
                    onClick={() => {
                      setAuthTab('signin');
                      setAuthErrors({});
                      setAuthServerError(null);
                    }}
                    className="font-semibold text-[#111111] hover:underline underline-offset-2 cursor-pointer"
                  >
                    Log in here
                  </button>
                </>
              )}
            </p>

            {totals.itemCount > 0 && (
              <div className="mt-5 pt-4 border-t border-[#F0F0F0]">
                <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[12.5px] text-[#4B5563] tabular-nums">
                    {totals.itemCount} item{totals.itemCount > 1 ? 's' : ''} in bag ({formatTakaPrice(totals.subtotal)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCart();
                    }}
                    className="text-[12.5px] font-semibold text-[#111111] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    View Bag
                  </button>
                </div>
              </div>
            )}
          </SplitAuthShowcase>
        </div>
      )}

      {isOpen && customer && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Customer Portal"
          data-testid="customer-portal-modal"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#011729]/65"
          />
          {true && (
            /* Signed-In Member Portal matching Yellow + Gray + Font System */
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-[820px] max-h-[88vh] rounded-[24px] bg-[#ECEEEF] text-[#0A0A0A] shadow-[0_28px_72px_rgba(1,23,41,0.38)] border border-black/10 flex flex-col overflow-hidden"
            >
              {/* Yellow Brand Header */}
              <div className="px-6 py-5 bg-gradient-to-r from-[#FFFF7A] via-[#FFFE54] to-[#EFE628] border-b border-black/10 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#0A0A0A] text-[#FFFE54] flex items-center justify-center text-[13px] font-bold shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-[20px] font-bold tracking-[-0.025em] text-[#0A0A0A] truncate">
                      {customer.fullName}
                    </h2>
                    <p className="text-[12px] text-[#0A0A0A]/75 truncate">
                      {customer.email || customer.phone} · {customer.membershipTier}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="customer-signout-btn"
                    onClick={() => {
                      setEmailOrPhone('');
                      setPassword('');
                      setFullName('');
                      setAuthErrors({});
                      onSignOut();
                    }}
                    className="h-9 px-3.5 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Close customer portal"
                    onClick={onClose}
                    className="w-9 h-9 rounded-full bg-black/10 hover:bg-black/18 text-[#0A0A0A] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Signed-in Navigation Tabs */}
              <div className="px-6 pt-3 border-b border-black/10 bg-[#E4E6E9]">
                <div
                  role="tablist"
                  aria-label="Customer portal sections"
                  className="flex items-center gap-2 overflow-x-auto pb-3"
                >
                  {(
                    [
                      { id: 'profile', label: 'Profile & Shipping' },
                      { id: 'loyalty', label: `Loyalty (${loyaltySummary?.availablePoints ?? 0})` },
                      { id: 'status', label: 'Order Status' },
                      { id: 'bag', label: `Current Cart (${totals.itemCount})` },
                      { id: 'orders', label: `Orders (${orders.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      data-testid={`portal-tab-${tab.id}`}
                      onClick={() => setActiveTab(tab.id)}
                      className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeTab === tab.id
                          ? 'bg-[#0A0A0A] text-[#FFFE54]'
                          : 'bg-white text-[#0A0A0A]/80 border border-black/10 hover:text-[#0A0A0A]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Portal Tab Content */}
              <div className="flex-1 overflow-y-auto p-6 bg-[#ECEEEF]">
                {activeTab === 'profile' && (
                  <div className="space-y-6">
                    {/* Summary Metrics Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12.5px] text-[#0A0A0A]/70">Member Tier</p>
                        <p className="mt-1 font-display text-[16px] font-bold text-[#0A0A0A]">
                          {customer.membershipTier}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#0A0A0A]/70">
                          Since {customer.memberSince}
                        </p>
                      </div>
                      <div
                        data-testid="portal-profile-loyalty-card"
                        className="rounded-2xl bg-white p-4 border border-black/6 cursor-pointer hover:border-black/20 transition-colors"
                        onClick={() => setActiveTab('loyalty')}
                      >
                        <p className="text-[12.5px] text-[#0A0A0A]/70">Available Points</p>
                        <p className="mt-1 font-display text-[22px] font-bold text-[#0A0A0A] tabular-nums">
                          {loyaltySummary?.availablePoints ?? 0}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#0A0A0A]/70 tabular-nums">
                          Value: {formatTakaPrice(loyaltySummary?.takaValue ?? 0)}
                          {(loyaltySummary?.pendingPoints ?? 0) > 0
                            ? ` · ${loyaltySummary?.pendingPoints} pending`
                            : ''}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12.5px] text-[#0A0A0A]/70">Past Orders</p>
                        <p className="mt-1 font-display text-[22px] font-bold text-[#0A0A0A] tabular-nums">
                          {orders.length}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12.5px] text-[#0A0A0A]/70">Products in Cart</p>
                        <p className="mt-1 font-display text-[22px] font-bold text-[#0A0A0A] tabular-nums">
                          {totals.itemCount}
                        </p>
                      </div>
                    </div>

                    <form
                      onSubmit={handleSaveProfile}
                      noValidate
                      className="space-y-4 rounded-2xl bg-white p-5 border border-black/6"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-[17px] font-bold">
                          Saved Contact & Delivery Address
                        </h3>
                        {profileSaved && (
                          <span className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-700">
                            <Check className="w-4 h-4" />
                            Saved
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label
                            htmlFor="portal-profile-name"
                            className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1"
                          >
                            Full Name
                          </label>
                          <input
                            id="portal-profile-name"
                            type="text"
                            value={profileForm.fullName}
                            onChange={(e) => {
                              setProfileForm((p) => ({ ...p, fullName: e.target.value }));
                              setProfileErrors((p) => ({ ...p, fullName: undefined }));
                            }}
                            className="w-full h-10 px-3.5 rounded-xl bg-[#ECEEEF] text-[14px] border border-black/8 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
                          />
                          {profileErrors.fullName && (
                            <p className="mt-1 text-[12px] text-red-600">{profileErrors.fullName}</p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="portal-profile-email"
                            className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1"
                          >
                            Email
                          </label>
                          <input
                            id="portal-profile-email"
                            type="email"
                            placeholder="you@email.com"
                            value={profileForm.email}
                            onChange={(e) => {
                              setProfileForm((p) => ({ ...p, email: e.target.value }));
                              setProfileErrors((p) => ({ ...p, email: undefined }));
                            }}
                            className="w-full h-10 px-3.5 rounded-xl bg-[#ECEEEF] text-[14px] border border-black/8 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
                          />
                          {profileErrors.email && (
                            <p className="mt-1 text-[12px] text-red-600">{profileErrors.email}</p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="portal-profile-phone"
                            className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1"
                          >
                            Phone Number
                          </label>
                          <input
                            id="portal-profile-phone"
                            type="tel"
                            placeholder="+880 1711 000000"
                            value={profileForm.phone}
                            onChange={(e) => {
                              setProfileForm((p) => ({ ...p, phone: e.target.value }));
                              setProfileErrors((p) => ({ ...p, phone: undefined }));
                            }}
                            className="w-full h-10 px-3.5 rounded-xl bg-[#ECEEEF] text-[14px] border border-black/8 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
                          />
                          {profileErrors.phone && (
                            <p className="mt-1 text-[12px] text-red-600">{profileErrors.phone}</p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="portal-profile-city"
                            className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1"
                          >
                            City
                          </label>
                          <input
                            id="portal-profile-city"
                            type="text"
                            placeholder="Enter your city"
                            value={profileForm.city}
                            onChange={(e) =>
                              setProfileForm((p) => ({ ...p, city: e.target.value }))
                            }
                            className="w-full h-10 px-3.5 rounded-xl bg-[#ECEEEF] text-[14px] border border-black/8 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="portal-profile-address"
                          className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1"
                        >
                          Default Shipping Address
                        </label>
                        <input
                          id="portal-profile-address"
                          type="text"
                          placeholder="Street, apartment, or club locker"
                          value={profileForm.address}
                          onChange={(e) =>
                            setProfileForm((p) => ({ ...p, address: e.target.value }))
                          }
                          className="w-full h-10 px-3.5 rounded-xl bg-[#ECEEEF] text-[14px] border border-black/8 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
                        />
                      </div>

                      {profileServerError && (
                        <p className="text-[12.5px] text-red-700" role="alert">
                          {profileServerError}
                        </p>
                      )}

                      <div className="pt-1 flex justify-end">
                        <button
                          type="submit"
                          disabled={profileSaving}
                          data-testid="save-customer-profile-btn"
                          className="h-10 px-5 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] disabled:opacity-60 text-white text-[13px] font-medium transition-colors cursor-pointer"
                        >
                          {profileSaving ? 'Saving...' : 'Save Customer Details'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {activeTab === 'loyalty' && (
                  <div className="space-y-4" data-testid="portal-loyalty-panel">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12.5px] text-[#0A0A0A]/70">Available Balance</p>
                        <p
                          data-testid="portal-loyalty-available"
                          className="mt-1 font-display text-[24px] font-bold text-[#0A0A0A] tabular-nums"
                        >
                          {formatPointsLabel(loyaltySummary?.availablePoints ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12.5px] text-[#0A0A0A]/70">Pending Points</p>
                        <p
                          data-testid="portal-loyalty-pending"
                          className="mt-1 font-display text-[24px] font-bold text-[#0A0A0A] tabular-nums"
                        >
                          {formatPointsLabel(loyaltySummary?.pendingPoints ?? 0)}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#0A0A0A]/60">
                          Credited when delivered
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12.5px] text-[#0A0A0A]/70">Discount Value</p>
                        <p
                          data-testid="portal-loyalty-value"
                          className="mt-1 font-display text-[24px] font-bold text-[#008060] tabular-nums"
                        >
                          {formatTakaPrice(loyaltySummary?.takaValue ?? 0)}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#0A0A0A]/60">
                          1 point = ৳1 · Earn 1% on products
                        </p>
                      </div>
                    </div>

                    {loyaltySummary && !loyaltySummary.storageReady && (
                      <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-[12.5px] text-amber-900">
                        Loyalty history is temporarily unavailable. Please try again later.
                      </div>
                    )}

                    <div className="rounded-2xl bg-white p-5 border border-black/6 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-[17px] font-bold text-[#0A0A0A]">
                          Loyalty History
                        </h3>
                        {onRefreshLoyalty && (
                          <button
                            type="button"
                            onClick={() => void onRefreshLoyalty()}
                            className="h-8 px-3 rounded-full bg-[#ECEEEF] hover:bg-[#FFFE54] text-[#0A0A0A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Refresh</span>
                          </button>
                        )}
                      </div>

                      {!loyaltySummary || loyaltySummary.history.length === 0 ? (
                        <div className="py-10 text-center">
                          <div className="w-11 h-11 rounded-full bg-[#ECEEEF] mx-auto flex items-center justify-center text-[#0A0A0A]/65">
                            <Gift className="w-5 h-5" />
                          </div>
                          <p className="mt-3 text-[14px] font-medium text-[#0A0A0A]">
                            No loyalty activity yet
                          </p>
                          <p className="mt-1 text-[12.5px] text-[#0A0A0A]/65">
                            Place an order to earn 1% back in loyalty points (excluding delivery).
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-black/8">
                          {loyaltySummary.history.map((entry) => {
                            const deltaText =
                              entry.pointsDelta > 0
                                ? `+${entry.pointsDelta}`
                                : `${entry.pointsDelta}`;
                            const deltaClass =
                              entry.status === 'pending'
                                ? 'text-[#616161]'
                                : entry.pointsDelta > 0
                                ? 'text-[#008060]'
                                : entry.pointsDelta < 0
                                ? 'text-[#B91C1C]'
                                : 'text-[#616161]';
                            return (
                              <div
                                key={entry.id}
                                className="py-3 flex items-start justify-between gap-4 text-[13px]"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="font-medium text-[#0A0A0A]">
                                    {formatLoyaltyEntryTypeLabel(entry.type)}
                                    {entry.orderId ? ` · #${entry.orderId}` : ''}
                                  </p>
                                  <p className="text-[12px] text-[#0A0A0A]/70">{entry.note}</p>
                                  <p className="text-[11px] text-[#0A0A0A]/55">
                                    {new Date(entry.createdAt).toLocaleString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                      hour: 'numeric',
                                      minute: '2-digit',
                                    })}{' '}
                                    · Status: {entry.status}
                                  </p>
                                </div>
                                <div className="text-right shrink-0 tabular-nums">
                                  <p className={`font-semibold ${deltaClass}`}>
                                    {deltaText} {Math.abs(entry.pointsDelta) === 1 ? 'pt' : 'pts'}
                                  </p>
                                  <p className="text-[11.5px] text-[#0A0A0A]/60">
                                    Bal: {entry.resultingBalance}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'status' && (
                  <div className="space-y-4">
                    {/* Locate by Order ID + Live Refresh */}
                    <div className="rounded-2xl bg-white p-4 sm:p-5 border border-black/6 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-[16px] font-bold text-[#0A0A0A]">
                            Track by Order ID
                          </h3>
                          <p className="text-[12.5px] text-[#0A0A0A]/60">
                            Enter an Order ID or select one of your placed orders below.
                          </p>
                        </div>

                        {onRefreshOrders && (
                          <button
                            type="button"
                            data-testid="refresh-order-status-btn"
                            onClick={handleManualRefreshOrders}
                            disabled={refreshingOrders}
                            className="h-9 px-3.5 rounded-full bg-[#ECEEEF] hover:bg-[#FFFE54] text-[#0A0A0A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`}
                            />
                            <span>Refresh Status</span>
                          </button>
                        )}
                      </div>

                      <form onSubmit={handleTrackByOrderId} className="flex flex-col sm:flex-row gap-2.5">
                        <div className="relative flex-1">
                          <Search className="w-4 h-4 text-[#0A0A0A]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            data-testid="track-order-id-input"
                            placeholder="GS-XXXXX"
                            value={trackOrderInput}
                            onChange={(e) => {
                              setTrackOrderInput(e.target.value);
                              setTrackError(null);
                            }}
                            className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#ECEEEF] text-[13.5px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/60 border border-black/8 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
                          />
                        </div>
                        <button
                          type="submit"
                          data-testid="track-order-id-submit"
                          disabled={trackLoading}
                          className="h-10 px-5 rounded-xl bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                        >
                          {trackLoading ? 'Checking...' : 'Check Status'}
                        </button>
                      </form>

                      {trackError && (
                        <p className="text-[12.5px] text-red-700" role="alert">
                          {trackError}
                        </p>
                      )}

                      {orders.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-[12px] text-[#0A0A0A]/70">Your orders:</span>
                          {orders.map((ord) => {
                            const ordId = normalizeOrderId(ord.orderId);
                            const isSelected =
                              activeTrackedOrder &&
                              normalizeOrderId(activeTrackedOrder.orderId) === ordId;
                            return (
                              <button
                                key={ordId}
                                type="button"
                                onClick={() => {
                                  setSelectedOrderId(ordId);
                                  setTrackError(null);
                                }}
                                className={`h-8 px-3 rounded-full text-[12px] font-medium transition-colors tabular-nums cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#FFFE54] text-[#0A0A0A] border border-black/15'
                                    : 'bg-[#ECEEEF] text-[#0A0A0A]/75 hover:text-[#0A0A0A]'
                                }`}
                              >
                                #{ordId} · {formatOrderStageLabel(ord.status)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {activeTrackedOrder ? (
                      <>
                        <OrderStatusTrackerCard order={activeTrackedOrder} />

                        <div className="rounded-2xl bg-white px-5 py-4 border border-black/6 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-[12.5px] text-[#0A0A0A]/65">
                            <span className="font-medium text-[#0A0A0A]">Delivery Destination:</span>{' '}
                            {activeTrackedOrder.address
                              ? `${activeTrackedOrder.address}, ${activeTrackedOrder.city}`
                              : activeTrackedOrder.city}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onReorderOrder(activeTrackedOrder);
                              onClose();
                              onOpenCart();
                            }}
                            className="h-8 px-3.5 rounded-full bg-[#ECEEEF] hover:bg-[#FFFE54] text-[#0A0A0A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reorder Items</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="py-12 px-5 text-center rounded-2xl bg-white border border-black/6">
                        <div className="w-12 h-12 rounded-full bg-[#ECEEEF] mx-auto flex items-center justify-center text-[#0A0A0A]/70">
                          <Truck className="w-5 h-5" />
                        </div>
                        <h3 className="mt-4 font-display text-[18px] font-bold">
                          No orders to track yet
                        </h3>
                        <p className="mt-1 text-[13.5px] text-[#0A0A0A]/60 max-w-[360px] mx-auto">
                          Place an order from our Shop or enter your Order ID above to view your live delivery progress.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onBrowseShop();
                          }}
                          className="mt-5 h-10 px-5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13px] font-medium cursor-pointer"
                        >
                          Browse Shop
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'bag' && (
                  <div className="rounded-2xl bg-white p-5 border border-black/6">
                    {cart.length === 0 ? (
                      <div className="py-10 text-center">
                        <div className="w-12 h-12 rounded-full bg-[#ECEEEF] mx-auto flex items-center justify-center text-[#0A0A0A]/70">
                          <ShoppingBag className="w-5 h-5" />
                        </div>
                        <h3 className="mt-4 font-display text-[18px] font-bold">
                          Your cart is empty
                        </h3>
                        <p className="mt-1 text-[14px] text-[#0A0A0A]/60">
                          Add products from Search or the Shop page to keep them ready here.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onBrowseShop();
                          }}
                          className="mt-5 h-10 px-5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13px] font-medium cursor-pointer"
                        >
                          Browse Shop
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="divide-y divide-black/10">
                          {cart.map((item) => (
                            <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-12 rounded-lg object-cover bg-[#ECEAE2] shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-[14px] font-medium truncate">{item.name}</p>
                                  <p className="text-[12px] text-[#0A0A0A]/60 tabular-nums">
                                    {`Option: ${item.variant.trim()} · Qty ${item.quantity}`}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[14px] font-medium tabular-nums shrink-0">
                                {formatTakaPrice(item.price * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-black/10">
                          <div className="text-[14px] tabular-nums">
                            <span className="text-[#0A0A0A]/70">Subtotal: </span>
                            <span className="font-semibold">{formatTakaPrice(totals.subtotal)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenCart();
                            }}
                            className="h-10 px-5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            <span>Open Cart & Checkout</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'orders' && (
                  <div className="space-y-4">
                    {orders.length === 0 ? (
                      <div className="py-12 text-center rounded-2xl bg-white border border-black/6">
                        <div className="w-12 h-12 rounded-full bg-[#ECEEEF] mx-auto flex items-center justify-center text-[#0A0A0A]/70">
                          <Package className="w-5 h-5" />
                        </div>
                        <h3 className="mt-4 font-display text-[18px] font-bold">
                          No orders placed yet
                        </h3>
                        <p className="mt-1 text-[14px] text-[#0A0A0A]/70">
                          Completed bag checkouts appear here automatically.
                        </p>
                      </div>
                    ) : (
                      orders.map((order) => (
                        <article
                          key={order.orderId}
                          data-testid={`portal-order-${order.orderId}`}
                          className="rounded-2xl bg-white border border-black/8 p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/8">
                            <div className="text-[13px] text-[#0A0A0A]/75 tabular-nums">
                              <span className="font-semibold text-[#0A0A0A]">
                                Order #{order.orderId}
                              </span>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span>{order.placedAt}</span>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="font-medium text-[#01233E]">{order.status}</span>
                            </div>
                            <span className="text-[15px] font-semibold tabular-nums">
                              {formatTakaPrice(order.total)}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {order.items.map((item) => (
                              <div
                                key={`${order.orderId}-${item.key}`}
                                className="flex items-center justify-between text-[13px] gap-4"
                              >
                                <span className="text-[#0A0A0A]/80 truncate">
                                  {item.quantity}x {item.name} ({item.variant})
                                </span>
                                <span className="tabular-nums shrink-0">
                                  {formatTakaPrice(item.price * item.quantity)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="rounded-xl bg-[#F7F7F7] border border-black/6 px-3.5 py-2.5 text-[12px] text-[#0A0A0A]/80 space-y-0.5">
                            <p>
                              Points earned from this order:{' '}
                              <span className="font-semibold text-[#0A0A0A] tabular-nums">
                                +{Math.max(0, Math.floor(order.loyaltyPointsEarned ?? 0))}{' '}
                                {(order.loyaltyPointsEarned ?? 0) === 1 ? 'point' : 'points'}
                              </span>{' '}
                              <span className="text-[#0A0A0A]/60">
                                ({formatLoyaltyEarnStatusLabel(order.loyaltyEarnStatus)})
                              </span>
                            </p>
                            {(order.loyaltyPointsRedeemed ?? 0) > 0 && (
                              <p>
                                Points redeemed:{' '}
                                <span className="font-semibold text-[#008060] tabular-nums">
                                  -{order.loyaltyPointsRedeemed}{' '}
                                  {order.loyaltyPointsRedeemed === 1 ? 'point' : 'points'}
                                </span>{' '}
                                <span className="text-[#0A0A0A]/60">
                                  ({formatTakaPrice(order.loyaltyDiscount ?? order.loyaltyPointsRedeemed ?? 0)} discount)
                                </span>
                              </p>
                            )}
                            <p>
                              Total loyalty balance:{' '}
                              <span className="font-semibold text-[#0A0A0A] tabular-nums">
                                {formatPointsLabel(
                                  typeof order.loyaltyBalanceAfterOrder === 'number'
                                    ? order.loyaltyBalanceAfterOrder
                                    : loyaltySummary?.availablePoints ?? 0
                                )}
                              </span>
                            </p>
                          </div>

                          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-[12.5px] text-[#0A0A0A]/70">
                              {order.address ? `${order.address}, ${order.city}` : order.city} ·{' '}
                              {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Card'}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                data-testid={`invoice-order-shortcut-${normalizeOrderId(order.orderId)}`}
                                onClick={() => setInvoiceOrder(order)}
                                className="h-8 px-3.5 rounded-full bg-white border border-black/15 hover:bg-[#F5F5F5] text-[#0A0A0A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Invoice</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`track-order-shortcut-${normalizeOrderId(order.orderId)}`}
                                onClick={() => {
                                  setSelectedOrderId(normalizeOrderId(order.orderId));
                                  setActiveTab('status');
                                }}
                                className="h-8 px-3.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Truck className="w-3.5 h-3.5" />
                                <span>Track Status</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onReorderOrder(order);
                                  onClose();
                                  onOpenCart();
                                }}
                                className="h-8 px-3.5 rounded-full bg-[#ECEEEF] hover:bg-[#FFFE54] text-[#0A0A0A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reorder to Cart</span>
                              </button>
                            </div>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                )}

              </div>
            </motion.div>
          )}
          {invoiceOrder && (
            <OrderInvoiceModal
              order={invoiceOrder}
              fallbackLoyaltyBalance={loyaltySummary?.availablePoints}
              onClose={() => setInvoiceOrder(null)}
            />
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
