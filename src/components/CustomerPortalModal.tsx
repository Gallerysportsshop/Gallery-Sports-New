import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LogOut,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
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
import { CartItem, calculateCartTotals } from '../data/shopData';
import { OrderStatusTrackerCard } from './OrderStatusTrackerCard';

interface CustomerPortalModalProps {
  isOpen: boolean;
  customer: CustomerProfile | null;
  orders: CustomerOrderRecord[];
  cart: CartItem[];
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
type PortalTab = 'profile' | 'status' | 'bag' | 'orders';

export function CustomerPortalModal({
  isOpen,
  customer,
  orders,
  cart,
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
  const [authTab, setAuthTab] = useState<AuthTab>('signin');
  const [activeTab, setActiveTab] = useState<PortalTab>('profile');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [trackOrderInput, setTrackOrderInput] = useState<string>('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  // Sign-In / Sign-Up Form State
  const [fullName, setFullName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authErrors, setAuthErrors] = useState<CustomerAuthFormErrors>({});
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authServerError, setAuthServerError] = useState<string | null>(null);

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
    if (!isOpen || !customer || !onRefreshOrders) return;
    if (activeTab !== 'status' && activeTab !== 'orders' && activeTab !== 'profile') return;
    void onRefreshOrders(customer);
  }, [isOpen, customer, activeTab, onRefreshOrders]);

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
      setTrackError('Please enter your Order ID (for example: PDL-1042).');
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
      {isOpen && (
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

          {!customer ? (
            /* Split Yellow + Light Gray Popup matching design reference & Gallery Sports palette */
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-[920px] max-h-[90vh] overflow-y-auto md:overflow-hidden rounded-[24px] shadow-[0_28px_72px_rgba(1,23,41,0.38)] grid grid-cols-1 md:grid-cols-2"
            >
              <button
                type="button"
                aria-label="Close customer portal"
                onClick={onClose}
                className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#E0E1E4] hover:bg-[#D2D4D8] text-[#0A0A0A] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Left Side: Brand Yellow Panel */}
              <div className="bg-[radial-gradient(120%_110%_at_18%_12%,#FEFC64_0%,#F6F42E_52%,#E5D915_100%)] text-[#0A0A0A] p-6 sm:p-8 md:px-10 md:py-9 flex flex-col justify-between gap-6">
                <div>
                  {/* Brand Mark Header */}
                  <div className="flex items-center gap-3.5 pr-10 md:pr-0">
                    {global.brandLogoUrl ? (
                      <span className="h-9 min-w-[54px] px-3 rounded-full bg-[#070707] inline-flex items-center justify-center shrink-0">
                        <img
                          src={global.brandLogoUrl}
                          alt={global.brandName}
                          referrerPolicy="no-referrer"
                          className="h-5 w-auto max-w-[78px] object-contain"
                        />
                      </span>
                    ) : (
                      <span className="h-9 min-w-[54px] px-3 rounded-full bg-[#070707] text-[#FFFE54] inline-flex items-center justify-center text-[13px] font-bold shrink-0">
                        {global.brandName.trim().slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <span className="font-sans text-[17px] font-medium tracking-[-0.005em] text-[#0A0A0A] truncate">
                      {global.brandName}
                    </span>
                  </div>

                  {/* Kicker + Main Headline */}
                  <p className="mt-6 md:mt-7 text-[11px] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]/80">
                    Welcome to {global.brandName}
                  </p>
                  <h2 className="mt-2.5 font-sans text-[28px] sm:text-[31px] md:text-[34px] font-bold leading-[1.1] tracking-[-0.012em] text-[#0A0A0A] max-w-[335px]">
                    Your account for gear, orders, and fast checkout.
                  </h2>
                  <p className="mt-3 md:mt-3.5 text-[14px] leading-[1.52] text-[#0A0A0A]/80 max-w-[360px]">
                    Sign in or create your customer account to track deliveries and save shipping details for faster checkout.
                  </p>

                  <div className="hidden sm:block">
                    <hr className="my-5 border-black/15" />

                    <ul className="space-y-2.5 text-[14px] font-normal text-[#0A0A0A]/90 list-disc pl-4">
                      <li>Track gear orders and live delivery updates</li>
                      <li>Faster checkout with saved shipping details</li>
                      <li>View past orders and reorder in one click</li>
                    </ul>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBrowseShop();
                    }}
                    className="inline-flex items-center gap-2 text-[14px] font-semibold tracking-[-0.005em] text-[#0A0A0A] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>Continue shopping</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Right Side: Light Gray Sign-In / Create Account Panel */}
              <div className="relative bg-[#F1F1F2] text-[#0A0A0A] p-6 sm:p-9 md:pt-14 md:pb-10 md:px-11 flex flex-col justify-start">
                <div className="w-full">
                  <h3 className="font-sans text-[28px] sm:text-[32px] font-bold tracking-[-0.012em] leading-[1.12] text-[#0A0A0A] pr-10">
                    {authTab === 'signin' ? 'Welcome back' : 'Create account'}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-[1.45] text-[#0A0A0A]/65">
                    {authTab === 'signin'
                      ? 'Sign in with your email or phone number to continue.'
                      : `Join ${global.brandName} for faster checkout and order tracking.`}
                  </p>

                  <form onSubmit={handleAuthSubmit} noValidate className="mt-6 space-y-4">
                    {authTab === 'signup' && (
                      <div>
                        <label
                          htmlFor="customer-auth-fullname"
                          className="block text-[13.5px] font-medium text-[#0A0A0A] mb-1.5"
                        >
                          Full Name
                        </label>
                        <input
                          id="customer-auth-fullname"
                          type="text"
                          placeholder="Enter your full name"
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value);
                            setAuthErrors((prev) => ({ ...prev, fullName: undefined }));
                          }}
                          className="w-full h-12 px-4 rounded-xl bg-[#E1E2E5] text-[14.5px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/45 border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A] focus:bg-[#E7E8EA] transition-colors"
                        />
                        {authErrors.fullName && (
                          <p className="mt-1 text-[12px] text-red-700">{authErrors.fullName}</p>
                        )}
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="customer-auth-email"
                        className="block text-[13.5px] font-medium text-[#0A0A0A] mb-1.5"
                      >
                        Email or Phone
                      </label>
                      <input
                        id="customer-auth-email"
                        type="text"
                        placeholder="you@email.com or 017XXXXXXXX"
                        value={emailOrPhone}
                        onChange={(e) => {
                          setEmailOrPhone(e.target.value);
                          setAuthErrors((prev) => ({ ...prev, email: undefined }));
                        }}
                        className="w-full h-12 px-4 rounded-xl bg-[#E1E2E5] text-[14.5px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/45 border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A] focus:bg-[#E7E8EA] transition-colors"
                      />
                      {authErrors.email && (
                        <p className="mt-1 text-[12px] text-red-700">{authErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="customer-auth-password"
                        className="block text-[13.5px] font-medium text-[#0A0A0A] mb-1.5"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="customer-auth-password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setAuthErrors((prev) => ({ ...prev, password: undefined }));
                          }}
                          className="w-full h-12 pl-4 pr-11 rounded-xl bg-[#E1E2E5] text-[14.5px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/45 border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A] focus:bg-[#E7E8EA] transition-colors"
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-[#0A0A0A]/60 hover:text-[#0A0A0A] flex items-center justify-center cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-[18px] h-[18px]" />
                          ) : (
                            <Eye className="w-[18px] h-[18px]" />
                          )}
                        </button>
                      </div>
                      {authErrors.password && (
                        <p className="mt-1 text-[12px] text-red-700">{authErrors.password}</p>
                      )}
                    </div>

                    {authServerError && (
                      <div
                        role="alert"
                        data-testid="customer-auth-error"
                        className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-[12.5px] text-red-700"
                      >
                        {authServerError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authSubmitting}
                      data-testid="customer-auth-submit"
                      className="w-full h-12 rounded-xl bg-[#070707] hover:bg-[#01233E] disabled:opacity-60 text-white text-[15px] font-semibold transition-colors cursor-pointer"
                    >
                      {authSubmitting
                        ? authTab === 'signin'
                          ? 'Signing in...'
                          : 'Creating account...'
                        : authTab === 'signin'
                        ? 'Sign in'
                        : 'Create account'}
                    </button>
                  </form>

                  <p className="mt-5 text-[13.5px] text-[#0A0A0A]/65">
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
                          }}
                          className="font-semibold text-[#01233E] hover:underline underline-offset-2 cursor-pointer"
                        >
                          Create one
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
                          className="font-semibold text-[#01233E] hover:underline underline-offset-2 cursor-pointer"
                        >
                          Sign in
                        </button>
                      </>
                    )}
                  </p>
                </div>

                {/* Saved Cart Strip */}
                {totals.itemCount > 0 && (
                  <div className="mt-6 pt-4 border-t border-black/10">
                    <div className="rounded-xl bg-white/85 border border-black/8 px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-[12.5px] text-[#0A0A0A]/75 tabular-nums">
                        {totals.itemCount} item{totals.itemCount > 1 ? 's' : ''} in bag (৳{totals.subtotal})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCart();
                        }}
                        className="text-[12.5px] font-semibold text-[#01233E] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        View Bag
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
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
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12px] text-[#0A0A0A]/55">Member Tier</p>
                        <p className="mt-1 font-display text-[16px] font-bold text-[#0A0A0A]">
                          {customer.membershipTier}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#0A0A0A]/55">
                          Since {customer.memberSince}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12px] text-[#0A0A0A]/55">Past Orders</p>
                        <p className="mt-1 font-display text-[22px] font-bold text-[#0A0A0A] tabular-nums">
                          {orders.length}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 border border-black/6">
                        <p className="text-[12px] text-[#0A0A0A]/55">Products in Cart</p>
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
                          <Search className="w-4 h-4 text-[#0A0A0A]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            data-testid="track-order-id-input"
                            placeholder="Enter Order ID (e.g. #PDL-1042)"
                            value={trackOrderInput}
                            onChange={(e) => {
                              setTrackOrderInput(e.target.value);
                              setTrackError(null);
                            }}
                            className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#ECEEEF] text-[13.5px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/45 border border-black/8 focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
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
                          <span className="text-[12px] text-[#0A0A0A]/55">Your orders:</span>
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
                        <div className="w-12 h-12 rounded-full bg-[#ECEEEF] mx-auto flex items-center justify-center text-[#0A0A0A]/55">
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
                        <div className="w-12 h-12 rounded-full bg-[#ECEEEF] mx-auto flex items-center justify-center text-[#0A0A0A]/55">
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
                                    Option: {item.variant} · Qty {item.quantity}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[14px] font-medium tabular-nums shrink-0">
                                ৳{item.price * item.quantity}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-black/10">
                          <div className="text-[14px] tabular-nums">
                            <span className="text-[#0A0A0A]/65">Subtotal: </span>
                            <span className="font-semibold">৳{totals.subtotal}</span>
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
                        <div className="w-12 h-12 rounded-full bg-[#ECEEEF] mx-auto flex items-center justify-center text-[#0A0A0A]/55">
                          <Package className="w-5 h-5" />
                        </div>
                        <h3 className="mt-4 font-display text-[18px] font-bold">
                          No orders placed yet
                        </h3>
                        <p className="mt-1 text-[14px] text-[#0A0A0A]/60">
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
                            <div className="text-[13px] text-[#0A0A0A]/70 tabular-nums">
                              <span className="font-semibold text-[#0A0A0A]">
                                Order #{order.orderId}
                              </span>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span>{order.placedAt}</span>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="font-medium text-[#01233E]">{order.status}</span>
                            </div>
                            <span className="text-[15px] font-semibold tabular-nums">
                              ৳{order.total}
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
                                  ৳{item.price * item.quantity}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-[12px] text-[#0A0A0A]/55">
                              {order.address ? `${order.address}, ${order.city}` : order.city} ·{' '}
                              {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Card'}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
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
        </div>
      )}
    </AnimatePresence>
  );
}
