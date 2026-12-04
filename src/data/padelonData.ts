export const ASSETS = {
  heroPlayer: '/src/assets/images/hero_padel_player_1796308796653.jpg',
  racketCourt: '/src/assets/images/padel_racket_court_1796308796639.jpg',
  actionBlur: '/src/assets/images/padel_action_blur_1796308796512.jpg',
  femalePlayer: '/src/assets/images/padel_female_player_1796308797166.jpg',
  overheadCourt: '/src/assets/images/padel_overhead_court_1796308797197.jpg',
  coachPortrait: '/src/assets/images/padel_coach_portrait_1796308798566.jpg',
} as const;

export interface ServiceItem {
  id: string;
  title: string;
  description: string;
  image: string;
  objectPosition?: string;
}

export interface JoinStep {
  number: string;
  title: string;
  description: string;
  image: string;
  objectPosition?: string;
}

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  quote: string;
  avatar: string;
  avatarPosition?: string;
}

export interface CoachItem {
  id: string;
  name: string;
  role: string;
  image: string;
  objectPosition?: string;
}

export interface MembershipPlan {
  id: string;
  badge: string;
  term: string;
  trustText: string;
  name: string;
  subtitle: string;
  price: string;
  period: string;
  features: string[];
  footerNote: string;
  variant: 'navy' | 'photo' | 'light';
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ContactFormValues {
  fullName: string;
  email: string;
  phone: string;
  message: string;
  plan?: string;
}

export interface ContactFormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  message?: string;
}

export const SERVICES: ServiceItem[] = [
  {
    id: 'court-booking',
    title: 'Court booking',
    description:
      'Reserve indoor or outdoor panoramic courts effortlessly with flexible hourly slots.',
    image: ASSETS.racketCourt,
    objectPosition: 'center center',
  },
  {
    id: 'padel-coaching',
    title: 'Padel coaching',
    description:
      'Expert coaching to sharpen your technique, build confidence, and play smarter.',
    image: ASSETS.heroPlayer,
    objectPosition: '60% 35%',
  },
  {
    id: 'events-leagues',
    title: 'Events & leagues',
    description:
      'Tournaments, social matches, and competitive leagues for every skill level.',
    image: ASSETS.femalePlayer,
    objectPosition: 'center center',
  },
  {
    id: 'membership',
    title: 'Membership',
    description:
      'Priority booking, exclusive perks, and more ways to stay connected.',
    image: ASSETS.actionBlur,
    objectPosition: 'center top',
  },
  {
    id: 'pro-shop',
    title: 'Pro shop',
    description:
      'Quality rackets, balls, apparel, and essential gear to stay match-ready.',
    image: ASSETS.overheadCourt,
    objectPosition: '65% center',
  },
];

export const JOIN_STEPS: JoinStep[] = [
  {
    number: '01',
    title: 'Choose your court',
    description:
      'Select from championship panoramic indoor or sunlit outdoor courts suited to your match style.',
    image: ASSETS.actionBlur,
    objectPosition: 'center 20%',
  },
  {
    number: '02',
    title: 'Book your session',
    description:
      'Pick your preferred date, time slot, and coaching add-ons in seconds with instant confirmation.',
    image: ASSETS.racketCourt,
    objectPosition: 'center center',
  },
  {
    number: '03',
    title: 'Arrive & get ready',
    description:
      'Check in at the clubhouse lounge, grab fresh balls or a pro racket rental, and warm up court-side.',
    image: ASSETS.coachPortrait,
    objectPosition: 'center 15%',
  },
  {
    number: '04',
    title: 'Play & improve',
    description:
      'Hit the court with friends or coaches, track your rally progress, and unwind at our social terrace.',
    image: ASSETS.femalePlayer,
    objectPosition: 'center center',
  },
];

export const WHY_US_SLIDES = [
  {
    id: 'slide-1',
    image: ASSETS.overheadCourt,
    alt: 'Overhead view of championship blue padel court',
    objectPosition: 'center center',
  },
  {
    id: 'slide-2',
    image: ASSETS.femalePlayer,
    alt: 'Padel player returning a high-speed forehand',
    objectPosition: 'center 30%',
  },
  {
    id: 'slide-3',
    image: ASSETS.racketCourt,
    alt: 'Carbon padel racket and balls beside the net',
    objectPosition: 'center center',
  },
];

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'jordan',
    name: 'Jordan Smith',
    role: 'Academy player, PADELON®',
    quote:
      '“The courts are always in great condition, the booking process is effortless, and the atmosphere is exactly what I was looking for. PADELON® makes every session better.”',
    avatar: ASSETS.heroPlayer,
    avatarPosition: '52% 18%',
  },
  {
    id: 'alex',
    name: 'Alex Johnson',
    role: 'Club member, PADELON®',
    quote:
      '“The courts are always spotless, the booking process is super smooth, and every session feels amazing. PADELON® has completely changed the way I enjoy padel.”',
    avatar: ASSETS.actionBlur,
    avatarPosition: '58% 18%',
  },
  {
    id: 'taylor',
    name: 'Taylor Brown',
    role: 'Community player, PADELON®',
    quote:
      '“From the premium courts to the welcoming atmosphere, everything is perfectly designed for an incredible game. PADELON® makes every visit something to look forward to.”',
    avatar: ASSETS.coachPortrait,
    avatarPosition: '50% 15%',
  },
];

export const COACHES: CoachItem[] = [
  {
    id: 'alex-carter',
    name: 'Alex Carter',
    role: 'Head coaching specialist',
    image: ASSETS.heroPlayer,
    objectPosition: '52% 15%',
  },
  {
    id: 'maya-bennett',
    name: 'Maya Bennett',
    role: 'Technical skills coach',
    image: ASSETS.femalePlayer,
    objectPosition: '46% 22%',
  },
  {
    id: 'liam-parker',
    name: 'Liam Parker',
    role: 'Performance coach',
    image: ASSETS.actionBlur,
    objectPosition: '58% 15%',
  },
  {
    id: 'noah-williams',
    name: 'Noah Williams',
    role: 'Padel strategy coach',
    image: ASSETS.overheadCourt,
    objectPosition: '82% 20%',
  },
  {
    id: 'sofia-martinez',
    name: 'Sofia Martinez',
    role: 'Beginner & group coach',
    image: ASSETS.coachPortrait,
    objectPosition: '50% 12%',
  },
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: 'starter',
    badge: 'Popular',
    term: '1 Year Membership',
    trustText: 'Trusted by 1,000+ Players',
    name: 'Starter',
    subtitle: 'For players who want to make padel part of their week.',
    price: '€29',
    period: '/ month only',
    features: [
      '2 court hours every week',
      'Access to social matches',
      'Weekly group sessions',
      'Member-only events',
      'Easy online booking',
    ],
    footerNote: 'A simple way to play more.',
    variant: 'navy',
  },
  {
    id: 'club',
    badge: 'Most popular',
    term: '1 Year Membership',
    trustText: 'Chosen by Our Community',
    name: 'Club',
    subtitle: 'For regular players ready to play more and improve faster.',
    price: '€59',
    period: '/ month only',
    features: [
      '6 court hours every week',
      'Priority court booking',
      'Group coaching sessions',
      'Access to club tournaments',
      'Social events & mixers',
    ],
    footerNote: 'Train more. Connect deeper.',
    variant: 'photo',
  },
  {
    id: 'performance',
    badge: 'Premium',
    term: '1 Year Membership',
    trustText: 'Recommended by Expert Coaches',
    name: 'Performance',
    subtitle: 'For ambitious players focused on progress and performance.',
    price: '€99',
    period: '/ month only',
    features: [
      'Unlimited court booking',
      'Private coaching sessions',
      'Performance assessments',
      'Tournament preparation',
      'Exclusive training sessions',
    ],
    footerNote: 'A stronger you on court.',
    variant: 'light',
  },
];

export const FAQS: FaqItem[] = [
  {
    id: 'book-court',
    question: 'How do I book a court?',
    answer:
      'You can easily book a court through our website. Choose your preferred date, time, and court, then confirm your booking in just a few clicks.',
  },
  {
    id: 'need-membership',
    question: 'Do I need a membership to play?',
    answer:
      'Not at all. Casual players are always welcome to book single court sessions online, while memberships unlock weekly court hours, priority windows, and club tournaments.',
  },
  {
    id: 'bring-equipment',
    question: 'Can I bring my own equipment?',
    answer:
      'Yes, you are welcome to bring your own racket and gear. If you need anything on-site, our Pro Shop offers premium carbon rackets, balls, grips, and apparel for rent or purchase.',
  },
  {
    id: 'coaching-sessions',
    question: 'Do you offer coaching sessions?',
    answer:
      'Yes. We offer 1-on-1 private clinics, semi-private partner drills, and weekly group coaching led by our certified padel specialists for beginner through tournament levels.',
  },
  {
    id: 'events-tournaments',
    question: 'Are there group events or tournaments?',
    answer:
      'We host 18+ club tournaments, Friday Americano mixers, seasonal ladders, and community social nights every month so you can always find great matches.',
  },
  {
    id: 'cancellation-policy',
    question: 'What is your cancellation policy?',
    answer:
      'Court reservations and coaching sessions can be rescheduled or canceled free of charge up to 12 hours before your start time directly from your confirmation email.',
  },
];

export function nextSlideIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return (current + 1) % total;
}

export function prevSlideIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return (current - 1 + total) % total;
}

export function toggleFaqItem(currentOpenId: string | null, clickedId: string): string | null {
  return currentOpenId === clickedId ? null : clickedId;
}

export function validateContactForm(values: ContactFormValues): {
  isValid: boolean;
  errors: ContactFormErrors;
} {
  const errors: ContactFormErrors = {};

  if (!values.fullName.trim() || values.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!values.email.trim() || !emailPattern.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  const digitsOnly = values.phone.replace(/[^0-9]/g, '');
  if (!values.phone.trim() || digitsOnly.length < 7) {
    errors.phone = 'Please enter a valid phone number.';
  }

  if (!values.message.trim() || values.message.trim().length < 8) {
    errors.message = 'Please share a brief message (at least 8 characters).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
