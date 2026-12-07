import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CartItem,
  CheckoutFormErrors,
  CheckoutFormValues,
  FREE_SHIPPING_THRESHOLD,
  OrderConfirmation,
  calculateCartTotals,
  validateCheckoutForm,
} from '../data/shopData';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  initialContact?: Partial<CheckoutFormValues>;
  onClose: () => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderComplete?: (confirmation: OrderConfirmation) => void;
  onBrowseShop?: () => void;
  onOpenSearch?: () => void;
  onOpenCustomerPortal?: () => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmed';

export function CartDrawer({
  isOpen,
  items,
  initialContact,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOrderComplete,
  onBrowseShop,
  onOpenSearch,
  onOpenCustomerPortal,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [formValues, setFormValues] = useState<CheckoutFormValues>({
    fullName: initialContact?.fullName ?? '',
    email: initialContact?.email ?? '',
    phone: initialContact?.phone ?? '',
    address: initialContact?.address ?? '',
    city: initialContact?.city ?? '',
    paymentMethod: 'card',
  });
  const [errors, setErrors] = useState<CheckoutFormErrors>({});

  const totals = calculateCartTotals(items);

  useEffect(() => {
    if (!isOpen || !initialContact) return;
    setFormValues((prev) => ({
      ...prev,
      fullName: prev.fullName || initialContact.fullName || '',
      email: prev.email || initialContact.email || '',
      phone: prev.phone || initialContact.phone || '',
      address: prev.address || initialContact.address || '',
      city: prev.city || initialContact.city || '',
    }));
  }, [isOpen, initialContact]);

  useEffect(() => {
    if (!isOpen) {
      // Reset back to cart step if reopening after confirmation
      if (step === 'confirmed') {
        const t = setTimeout(() => {
          setStep('cart');
          setConfirmation(null);
        }, 250);
        return () => clearTimeout(t);
      }
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, step, onClose]);

  const handleFieldChange = (field: keyof CheckoutFormValues, value: string) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof CheckoutFormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutForm(formValues);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    const orderNum = Math.floor(1000 + Math.random() * 9000);
    const nextConfirmation: OrderConfirmation = {
      orderId: `PDL-${orderNum}`,
      customerName: formValues.fullName.trim(),
      email: formValues.email.trim(),
      phone: formValues.phone.trim(),
      address: formValues.address.trim(),
      city: formValues.city.trim(),
      paymentMethod: formValues.paymentMethod,
      items: [...items],
      subtotal: totals.subtotal,
      shipping: totals.shipping,
      total: totals.total,
      placedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setConfirmation(nextConfirmation);
    onOrderComplete?.(nextConfirmation);
    setErrors({});
    onClearCart();
    setStep('confirmed');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag and Checkout">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55"
          />

          {/* Slide-over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[460px] h-full bg-white text-[#0A0A0A] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-black/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {step === 'checkout' && (
                  <button
                    type="button"
                    aria-label="Back to shopping bag"
                    onClick={() => setStep('cart')}
                    className="w-9 h-9 rounded-full bg-[#F4F6F8] hover:bg-[#FFFE54] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h2 className="text-[22px] font-medium tracking-[-0.025em]">
                  {step === 'cart' && `Your Bag (${totals.itemCount})`}
                  {step === 'checkout' && 'Checkout Details'}
                  {step === 'confirmed' && 'Order Confirmed'}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close bag drawer"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F6F8] hover:bg-black/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {step === 'confirmed' && confirmation ? (
                <div className="py-6">
                  <div className="w-14 h-14 rounded-full bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <p className="mt-5 text-[12px] font-medium uppercase tracking-[0.06em] text-[#0A0A0A]/55 tabular-nums">
                    Order #{confirmation.orderId} · {confirmation.placedAt}
                  </p>
                  <h3 className="mt-2 text-[28px] font-medium leading-[1.15] tracking-[-0.025em]">
                    Thank you, {confirmation.customerName}.
                  </h3>
                  <p className="mt-2.5 text-[14px] leading-[1.55] text-[#0A0A0A]/70">
                    Your order receipt has been prepared for{' '}
                    <span className="font-medium text-[#0A0A0A]">{confirmation.email}</span> and will ship to{' '}
                    <span className="font-medium text-[#0A0A0A]">
                      {confirmation.address}, {confirmation.city}
                    </span>
                    .
                  </p>

                  <div className="mt-6 rounded-2xl bg-[#F4F6F8] p-5 space-y-3">
                    <p className="text-[13px] font-medium text-[#0A0A0A]">Order Summary</p>
                    {confirmation.items.map((item) => (
                      <div key={item.key} className="flex items-center justify-between text-[13px] gap-4">
                        <span className="text-[#0A0A0A]/80 truncate">
                          {item.quantity}x {item.name} ({item.variant})
                        </span>
                        <span className="font-medium tabular-nums shrink-0">
                          ৳{item.price * item.quantity}
                        </span>
                      </div>
                    ))}
                    <div className="pt-3 border-t border-black/10 flex items-center justify-between text-[15px] font-medium tabular-nums">
                      <span>Total Paid ({confirmation.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card'})</span>
                      <span>৳{confirmation.total}</span>
                    </div>
                  </div>

                  {onOpenCustomerPortal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCustomerPortal();
                      }}
                      className="mt-4 text-[13px] font-medium text-[#01233E] underline cursor-pointer"
                    >
                      Track this order in Customer Portal
                    </button>
                  )}
                </div>
              ) : items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <div className="w-14 h-14 rounded-full bg-[#F4F6F8] flex items-center justify-center text-[#0A0A0A]/60">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <h3 className="mt-4 text-[20px] font-medium tracking-[-0.02em]">
                    Your bag is empty
                  </h3>
                  <p className="mt-1.5 text-[14px] text-[#0A0A0A]/60 max-w-[260px]">
                    Explore jerseys, court accessories, indoor sets, and outdoor match gear.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => (onBrowseShop ? onBrowseShop() : onClose())}
                      className="px-5 py-2.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
                    >
                      Browse products
                    </button>
                    {onOpenSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSearch();
                        }}
                        className="px-5 py-2.5 rounded-full bg-[#F4F6F8] hover:bg-black/10 text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
                      >
                        Quick Search
                      </button>
                    )}
                  </div>
                </div>
              ) : step === 'cart' ? (
                <div className="space-y-5">
                  {/* Free Shipping Progress Strip */}
                  <div className="rounded-2xl bg-[#F4F6F8] p-4">
                    <p className="text-[13px] text-[#0A0A0A]/80 tabular-nums">
                      {totals.freeShippingRemaining === 0
                        ? 'Complimentary express club shipping unlocked.'
                        : `Add ৳${totals.freeShippingRemaining} more for free express shipping (over ৳${FREE_SHIPPING_THRESHOLD}).`}
                    </p>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                      <div
                        className="h-full bg-[#FFFE54] rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="divide-y divide-black/10">
                    {items.map((item) => (
                      <div key={item.key} className="py-4 flex gap-4">
                        <div className="w-20 h-20 rounded-xl bg-[#F4F6F8] overflow-hidden shrink-0">
                          <img
                            src={item.image}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-[15px] font-medium tracking-[-0.01em] truncate">
                                {item.name}
                              </h4>
                              <p className="text-[12px] text-[#0A0A0A]/60 mt-0.5">
                                Option: {item.variant}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${item.name} (${item.variant})`}
                              onClick={() => onRemoveItem(item.key)}
                              className="text-[#0A0A0A]/45 hover:text-red-600 p-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-full border border-black/15 bg-white">
                              <button
                                type="button"
                                aria-label={`Decrease quantity of ${item.name}`}
                                onClick={() => onUpdateQuantity(item.key, -1)}
                                className="w-7 h-7 flex items-center justify-center text-[#0A0A0A] hover:bg-black/5 rounded-l-full cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2.5 text-[13px] font-medium tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity of ${item.name}`}
                                onClick={() => onUpdateQuantity(item.key, 1)}
                                className="w-7 h-7 flex items-center justify-center text-[#0A0A0A] hover:bg-black/5 rounded-r-full cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <span className="text-[15px] font-medium tabular-nums">
                              ৳{item.price * item.quantity}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <form id="shop-checkout-form" onSubmit={handlePlaceOrder} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="checkout-name" className="block text-[13px] font-medium mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      placeholder="Enter your full name"
                      value={formValues.fullName}
                      onChange={(e) => handleFieldChange('fullName', e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                    />
                    {errors.fullName && (
                      <p className="mt-1 text-[12px] text-red-600">{errors.fullName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="checkout-email" className="block text-[13px] font-medium mb-1.5">
                        Email
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        placeholder="you@example.com"
                        value={formValues.email}
                        onChange={(e) => handleFieldChange('email', e.target.value)}
                        className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                      />
                      {errors.email && (
                        <p className="mt-1 text-[12px] text-red-600">{errors.email}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="checkout-phone" className="block text-[13px] font-medium mb-1.5">
                        Phone Number
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        placeholder="+880 1711 000000"
                        value={formValues.phone}
                        onChange={(e) => handleFieldChange('phone', e.target.value)}
                        className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                      />
                      {errors.phone && (
                        <p className="mt-1 text-[12px] text-red-600">{errors.phone}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-address" className="block text-[13px] font-medium mb-1.5">
                      Delivery Address
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      placeholder="Street, apartment or club locker"
                      value={formValues.address}
                      onChange={(e) => handleFieldChange('address', e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                    />
                    {errors.address && (
                      <p className="mt-1 text-[12px] text-red-600">{errors.address}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="checkout-city" className="block text-[13px] font-medium mb-1.5">
                      City
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      placeholder="Enter your city"
                      value={formValues.city}
                      onChange={(e) => handleFieldChange('city', e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                    />
                    {errors.city && (
                      <p className="mt-1 text-[12px] text-red-600">{errors.city}</p>
                    )}
                  </div>

                  <div>
                    <span className="block text-[13px] font-medium mb-2">Payment Method</span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleFieldChange('paymentMethod', 'card')}
                        className={`h-11 rounded-xl text-[13px] font-medium border transition-colors cursor-pointer ${
                          formValues.paymentMethod === 'card'
                            ? 'bg-[#01233E] text-white border-[#01233E]'
                            : 'bg-[#F4F6F8] text-[#0A0A0A] border-black/10 hover:bg-black/5'
                        }`}
                      >
                        Online Card
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFieldChange('paymentMethod', 'cod')}
                        className={`h-11 rounded-xl text-[13px] font-medium border transition-colors cursor-pointer ${
                          formValues.paymentMethod === 'cod'
                            ? 'bg-[#01233E] text-white border-[#01233E]'
                            : 'bg-[#F4F6F8] text-[#0A0A0A] border-black/10 hover:bg-black/5'
                        }`}
                      >
                        Cash on Delivery
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Footer Totals & Primary CTA */}
            {step === 'confirmed' ? (
              <div className="p-6 border-t border-black/10">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full h-12 rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            ) : (
              items.length > 0 && (
                <div className="p-6 border-t border-black/10 bg-[#F4F6F8]/60 space-y-4">
                  <div className="space-y-1.5 text-[14px] tabular-nums">
                    <div className="flex items-center justify-between text-[#0A0A0A]/70">
                      <span>Subtotal</span>
                      <span>৳{totals.subtotal}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#0A0A0A]/70">
                      <span>Shipping</span>
                      <span>{totals.shipping === 0 ? 'Free' : `৳${totals.shipping}`}</span>
                    </div>
                    <div className="pt-2 border-t border-black/10 flex items-center justify-between text-[16px] font-medium text-[#0A0A0A]">
                      <span>Total</span>
                      <span>৳{totals.total}</span>
                    </div>
                  </div>

                  {step === 'cart' ? (
                    <button
                      type="button"
                      onClick={() => setStep('checkout')}
                      className="group w-full h-[52px] pl-5 pr-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span>Proceed to Checkout</span>
                      <span className="w-10 h-10 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </button>
                  ) : (
                    <button
                      type="submit"
                      form="shop-checkout-form"
                      className="group w-full h-[52px] pl-5 pr-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span>Complete Order · ৳{totals.total}</span>
                      <span className="w-10 h-10 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </button>
                  )}
                </div>
              )
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
