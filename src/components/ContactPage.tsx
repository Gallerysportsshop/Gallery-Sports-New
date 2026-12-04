import { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  ContactFormErrors,
  ContactFormValues,
  validateContactForm,
} from '../data/padelonData';

interface ContactPageProps {
  selectedPlan?: string;
  onBackHome: () => void;
}

export function ContactPage({ selectedPlan, onBackHome }: ContactPageProps) {
  const { content } = useCms();
  const { contactPage } = content;
  const [values, setValues] = useState<ContactFormValues>({
    fullName: '',
    email: '',
    phone: '',
    message: selectedPlan
      ? `Hi Padelon team, I would like to inquire about the ${selectedPlan} membership and book an introductory session.`
      : '',
    plan: selectedPlan,
  });

  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (field: keyof ContactFormValues, nextValue: string) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field as keyof ContactFormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateContactForm(values);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    setSubmitted(true);
  };

  return (
    <main className="w-full bg-white pt-28 md:pt-36 pb-20 md:pb-28 px-6 md:px-10">
      <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Column: Title + Portrait Action Image */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6"
        >
          <h1 className="text-[42px] sm:text-[52px] md:text-[58px] font-normal leading-[1.08] tracking-[-0.03em] text-[#0A0A0A] max-w-[460px] text-balance">
            {contactPage.title}
          </h1>

          <div className="mt-8 w-full max-w-[460px] h-[380px] sm:h-[460px] rounded-2xl overflow-hidden bg-[#01233E]">
            <img
              src={contactPage.image}
              alt="Focused padel player preparing to serve"
              referrerPolicy="no-referrer"
              style={{ objectPosition: 'center 15%' }}
              className="w-full h-full object-cover"
            />
          </div>
        </motion.div>

        {/* Right Column: Contact / Booking Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 bg-[#F4F6F8] rounded-3xl p-7 sm:p-9"
        >
          {submitted ? (
            <div className="py-12 text-center">
              <div className="w-14 h-14 rounded-full bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="mt-5 text-[28px] font-medium tracking-[-0.02em] text-[#0A0A0A]">
                Message Received
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.55] text-[#0A0A0A]/70 max-w-[380px] mx-auto">
                Thank you, {values.fullName}. Our club concierge will reach out to{' '}
                <span className="font-medium text-[#0A0A0A]">{values.email}</span> shortly to confirm your court or membership details.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setValues({ fullName: '', email: '', phone: '', message: '' });
                  }}
                  className="px-5 py-2.5 rounded-full bg-white text-[#0A0A0A] text-[14px] font-medium border border-black/10 hover:bg-black/5 transition-colors cursor-pointer"
                >
                  Send another message
                </button>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="px-5 py-2.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
                >
                  Back to Home
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <h2 className="text-[22px] font-medium tracking-[-0.02em] text-[#0A0A0A]">
                {contactPage.formTitle}
              </h2>

              <div>
                <label
                  htmlFor="contact-fullName"
                  className="block text-[13px] font-medium text-[#0A0A0A] mb-2"
                >
                  Full Name
                </label>
                <input
                  id="contact-fullName"
                  type="text"
                  placeholder="Enter your full name"
                  value={values.fullName}
                  onChange={(e) => handleChange('fullName', e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-white text-[14px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/40 border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-[12px] text-red-600">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-[13px] font-medium text-[#0A0A0A] mb-2"
                >
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  placeholder="Enter your email"
                  value={values.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-white text-[14px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/40 border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                />
                {errors.email && (
                  <p className="mt-1.5 text-[12px] text-red-600">{errors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-phone"
                  className="block text-[13px] font-medium text-[#0A0A0A] mb-2"
                >
                  Phone Number
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  placeholder="Enter your Phone Number"
                  value={values.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-white text-[14px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/40 border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                />
                {errors.phone && (
                  <p className="mt-1.5 text-[12px] text-red-600">{errors.phone}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-[13px] font-medium text-[#0A0A0A] mb-2"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  placeholder="Type your message here"
                  value={values.message}
                  onChange={(e) => handleChange('message', e.target.value)}
                  className="w-full p-4 rounded-xl bg-white text-[14px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/40 border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E] resize-none"
                />
                {errors.message && (
                  <p className="mt-1.5 text-[12px] text-red-600">{errors.message}</p>
                )}
              </div>

              <button
                type="submit"
                className="group relative w-full h-[52px] rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium flex items-center justify-center transition-colors cursor-pointer"
              >
                <span>Send Message</span>
                <span className="absolute right-1.5 w-10 h-10 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </main>
  );
}
