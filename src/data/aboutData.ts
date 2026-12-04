export interface LeaderProfile {
  id: string;
  name: string;
  role: string;
  bio: string;
  focusArea: string;
  image: string;
  objectPosition: string;
}

export interface StoryPillar {
  number: string;
  title: string;
  description: string;
}

export const LEADERSHIP_TEAM: LeaderProfile[] = [
  {
    id: 'founder',
    name: 'Tariq Rahman',
    role: 'Founder',
    bio: 'Built PADELON® from the first court blueprint to unite panoramic championship courts, structured coaching, and authentic sports equipment under one roof. Leads long-term vision, venue standards, and club growth.',
    focusArea: 'Club Vision & Architecture',
    image: '/src/assets/images/about_founder_portrait_1796314174437.jpg',
    objectPosition: '50% 14%',
  },
  {
    id: 'director-cmo',
    name: 'Rohan Chowdhury',
    role: 'Director & CMO',
    bio: 'Directs brand strategy, partner alliances with Nike, Adidas, Speedo, Wilson, and Kookaburra, and community marketing across our Pro Shop and club leagues—shaping every touchpoint players experience.',
    focusArea: 'Brand, Partnerships & Marketing',
    image: '/src/assets/images/about_partner_ops_1796314175163.jpg',
    objectPosition: '50% 14%',
  },
];

export const STORY_PILLARS: StoryPillar[] = [
  {
    number: '01',
    title: 'Started on court, built for longevity',
    description:
      'What began as two partners sketching ideal glass-wall court acoustics grew into a full-service athletic club where lighting, turf bounce, and recovery lounges meet tour specs.',
  },
  {
    number: '02',
    title: 'Curated Pro Shop with global brands',
    description:
      'We partner directly with leading athletic houses—Nike, Adidas, Speedo, Kookaburra, Yonex, and Wilson—so every player steps on court with verified match gear.',
  },
  {
    number: '03',
    title: 'A community where every match counts',
    description:
      'Whether you arrive for an early morning drill or a Friday night league tiebreak, our team stays on court to pair balanced foursomes and welcome new players.',
  },
];

export const ABOUT_HIGHLIGHTS = [
  {
    value: '10+',
    label: 'Direct global sports brand partners in our Pro Shop',
  },
  {
    value: '20,000+',
    label: 'Members, academy athletes, and shop players served',
  },
  {
    value: '24+',
    label: 'Sanctioned club tournaments and mixers hosted yearly',
  },
];

export function getMaxCarouselOffset(totalItems: number, visibleCount: number): number {
  if (totalItems <= 0 || visibleCount <= 0) return 0;
  return Math.max(0, totalItems - visibleCount);
}

export function stepCarouselOffset(
  currentOffset: number,
  totalItems: number,
  visibleCount: number,
  direction: 'next' | 'prev'
): number {
  const maxOffset = getMaxCarouselOffset(totalItems, visibleCount);
  if (maxOffset === 0) return 0;

  if (direction === 'next') {
    return currentOffset >= maxOffset ? 0 : currentOffset + 1;
  }
  return currentOffset <= 0 ? maxOffset : currentOffset - 1;
}

export function toggleLeaderBio(currentPinnedId: string | null, clickedId: string): string | null {
  return currentPinnedId === clickedId ? null : clickedId;
}

export function getCarouselProgressRatio(
  currentOffset: number,
  totalItems: number,
  visibleCount: number
): { thumbWidthPercent: number; thumbLeftPercent: number } {
  if (totalItems <= 0) {
    return { thumbWidthPercent: 100, thumbLeftPercent: 0 };
  }
  const safeVisible = Math.min(Math.max(visibleCount, 1), totalItems);
  const thumbWidthPercent = (safeVisible / totalItems) * 100;
  const clampedOffset = Math.min(
    Math.max(currentOffset, 0),
    getMaxCarouselOffset(totalItems, safeVisible)
  );
  const thumbLeftPercent = (clampedOffset / totalItems) * 100;
  return { thumbWidthPercent, thumbLeftPercent };
}
