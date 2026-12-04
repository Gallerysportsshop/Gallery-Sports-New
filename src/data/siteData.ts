import type { SiteContent } from './cmsData';

// Single source of truth for live site content.
// Published automatically from the Admin Portal or pasted manually via Copy Updated Code.
export const SITE_DATA: SiteContent = {
  "global": {
    "brandName": "PADELON",
    "brandLogoUrl": "",
    "showBrandTextWithLogo": true,
    "navbarJoinLabel": "Join Now",
    "navHomeLabel": "Home",
    "navAboutLabel": "About",
    "navShopLabel": "Shop",
    "navMembershipLabel": "Membership",
    "navContactLabel": "Contact",
    "ctaTitle": "Ready to hit the court?",
    "ctaSubtitle": "Join our padel community, book your court, and elevate every game.",
    "ctaPrimaryLabel": "Book a court",
    "ctaSecondaryLabel": "Become a member",
    "ctaBackgroundImage": "/src/assets/images/padel_overhead_court_1796308797197.jpg",
    "ctaCardImagePoster": "/src/assets/images/padel_female_player_1796308797166.jpg",
    "ctaCardCopy": "Get the latest club updates, exclusive offers, and event invites.",
    "ctaCardButtonLabel": "Join the club",
    "footerDescription": "Join our padel community, book your court, and elevate every game.",
    "copyrightText": "© PADELON® Club. All rights reserved.",
    "socialLinks": [
      {
        "id": "instagram",
        "label": "Instagram",
        "href": "https://instagram.com"
      },
      {
        "id": "twitter",
        "label": "Twitter",
        "href": "https://x.com"
      },
      {
        "id": "facebook",
        "label": "Facebook",
        "href": "https://facebook.com"
      },
      {
        "id": "linkedin",
        "label": "LinkedIn",
        "href": "https://linkedin.com"
      }
    ]
  },
  "brandMarquee": {
    "sectionLabel": "OFFICIAL BRANDS WE CARRY",
    "brands": [
      {
        "id": "nike",
        "name": "Nike",
        "logoUrl": "",
        "builtinKey": "nike"
      },
      {
        "id": "adidas",
        "name": "adidas",
        "logoUrl": "",
        "builtinKey": "adidas"
      },
      {
        "id": "speedo",
        "name": "speedo",
        "logoUrl": "",
        "builtinKey": "speedo"
      },
      {
        "id": "kookaburra",
        "name": "Kookaburra",
        "logoUrl": "",
        "builtinKey": "kookaburra"
      },
      {
        "id": "yonex",
        "name": "Yonex",
        "logoUrl": "",
        "builtinKey": "yonex"
      },
      {
        "id": "wilson",
        "name": "Wilson",
        "logoUrl": "",
        "builtinKey": "wilson"
      },
      {
        "id": "puma",
        "name": "PUMA",
        "logoUrl": "",
        "builtinKey": "puma"
      },
      {
        "id": "babolat",
        "name": "Babolat",
        "logoUrl": "",
        "builtinKey": "babolat"
      },
      {
        "id": "head",
        "name": "HEAD",
        "logoUrl": "",
        "builtinKey": "head"
      },
      {
        "id": "under-armour",
        "name": "Under Armour",
        "logoUrl": "",
        "builtinKey": "under-armour"
      }
    ]
  },
  "hero": {
    "topBlurb": "Join 20,000+ players and coaches enjoying modern courts and thrilling games.",
    "headline": "Play Padel. Elevate Your Game.",
    "subtitle": "Welcome to your space for energy, connection, and unforgettable rallies. Come play with us.",
    "primaryCtaLabel": "Book a court",
    "secondaryCtaLabel": "Explore the club",
    "backgroundImage": "/src/assets/images/hero_padel_player_1796308796653.jpg",
    "avatarImages": [
      "/src/assets/images/hero_padel_player_1796308796653.jpg",
      "/src/assets/images/padel_female_player_1796308797166.jpg",
      "/src/assets/images/padel_action_blur_1796308796512.jpg",
      "/src/assets/images/padel_coach_portrait_1796308798566.jpg"
    ]
  },
  "impact": {
    "statementPart1": "We",
    "statementPart2": "believe padel is more than a sport",
    "statementPart3": "It’s where energy meets",
    "statementPart4": "community and progress.",
    "believeCutoutImage": "/assets/padel/player-believe.png",
    "playerPillImage": "/assets/padel/player-pill.png",
    "racketPillImage": "/assets/padel/racket-pill.png",
    "ourPeopleLabel": "OUR PEOPLE",
    "ourPeopleTitle": "Driven by passion, connected through padel.",
    "ourPeopleSubLine1": "Led by passion",
    "ourPeopleSubLine2": "United by game",
    "ourPeopleButtonLabel": "MEET COACHES",
    "peopleCardAvatars": [
      "/src/assets/images/hero_padel_player_1796308796653.jpg",
      "/src/assets/images/padel_female_player_1796308797166.jpg",
      "/src/assets/images/padel_action_blur_1796308796512.jpg"
    ],
    "peopleCountBadge": "8+",
    "middleCardBadge": "Sport & Club",
    "middleCardImage": "/src/assets/images/padel_racket_court_1796308796639.jpg",
    "middleCardStatTarget": 2.6,
    "middleCardStatDecimals": 1,
    "middleCardStatSuffix": "M",
    "middleCardStatLabel": "Yearly rallies",
    "middleCardTitleLine1": "Built for energy.",
    "middleCardTitleLine2": "Designed for padel.",
    "impactCardLabel": "OUR IMPACT",
    "impactCardTarget": 67,
    "impactCardSuffix": "%",
    "impactCardSubtitle": "Player retention rate",
    "impactCardBottomCopy": "What our members love about playing with us",
    "numbersHeading": "Our impact in numbers",
    "numbersMetrics": [
      {
        "target": 2.2,
        "decimals": 1,
        "suffix": "M",
        "label": "Hours of court play"
      },
      {
        "target": 140,
        "decimals": 0,
        "suffix": "+",
        "label": "Tournaments & events"
      },
      {
        "target": 5,
        "decimals": 0,
        "suffix": "k+",
        "label": "Active club members"
      },
      {
        "target": 58,
        "decimals": 0,
        "suffix": "+",
        "label": "Certified coaches"
      }
    ]
  },
  "servicesHeader": {
    "badge": "OUR SERVICES",
    "title": "Everything you need for the game",
    "subtitle": "From court reservations and private coaching to leagues and club gear, experience everything PADELON® has to offer."
  },
  "services": [
    {
      "id": "court-booking",
      "title": "Court booking",
      "description": "Reserve indoor or outdoor panoramic courts effortlessly with flexible hourly slots.",
      "image": "/src/assets/images/padel_racket_court_1796308796639.jpg",
      "objectPosition": "center center"
    },
    {
      "id": "padel-coaching",
      "title": "Padel coaching",
      "description": "Expert coaching to sharpen your technique, build confidence, and play smarter.",
      "image": "/src/assets/images/hero_padel_player_1796308796653.jpg",
      "objectPosition": "60% 35%"
    },
    {
      "id": "events-leagues",
      "title": "Events & leagues",
      "description": "Tournaments, social matches, and competitive leagues for every skill level.",
      "image": "/src/assets/images/padel_female_player_1796308797166.jpg",
      "objectPosition": "center center"
    },
    {
      "id": "membership",
      "title": "Membership",
      "description": "Priority booking, exclusive perks, and more ways to stay connected.",
      "image": "/src/assets/images/padel_action_blur_1796308796512.jpg",
      "objectPosition": "center top"
    },
    {
      "id": "pro-shop",
      "title": "Pro shop",
      "description": "Quality rackets, balls, apparel, and essential gear to stay match-ready.",
      "image": "/src/assets/images/padel_overhead_court_1796308797197.jpg",
      "objectPosition": "65% center"
    }
  ],
  "howToJoinHeader": {
    "badge": "How to join",
    "title": "Simple steps to get on court"
  },
  "joinSteps": [
    {
      "number": "01",
      "title": "Choose your court",
      "description": "Select from championship panoramic indoor or sunlit outdoor courts suited to your match style.",
      "image": "/src/assets/images/padel_action_blur_1796308796512.jpg",
      "objectPosition": "center 20%"
    },
    {
      "number": "02",
      "title": "Book your session",
      "description": "Pick your preferred date, time slot, and coaching add-ons in seconds with instant confirmation.",
      "image": "/src/assets/images/padel_racket_court_1796308796639.jpg",
      "objectPosition": "center center"
    },
    {
      "number": "03",
      "title": "Arrive & get ready",
      "description": "Check in at the clubhouse lounge, grab fresh balls or a pro racket rental, and warm up court-side.",
      "image": "/src/assets/images/padel_coach_portrait_1796308798566.jpg",
      "objectPosition": "center 15%"
    },
    {
      "number": "04",
      "title": "Play & improve",
      "description": "Hit the court with friends or coaches, track your rally progress, and unwind at our social terrace.",
      "image": "/src/assets/images/padel_female_player_1796308797166.jpg",
      "objectPosition": "center center"
    }
  ],
  "whyUs": {
    "badge": "Why choose us",
    "title": "Beyond courts, an experience",
    "slides": [
      {
        "id": "slide-1",
        "image": "/src/assets/images/padel_overhead_court_1796308797197.jpg",
        "alt": "Overhead view of championship blue padel court",
        "objectPosition": "center center"
      },
      {
        "id": "slide-2",
        "image": "/src/assets/images/padel_female_player_1796308797166.jpg",
        "alt": "Padel player returning a high-speed forehand",
        "objectPosition": "center 30%"
      },
      {
        "id": "slide-3",
        "image": "/src/assets/images/padel_racket_court_1796308796639.jpg",
        "alt": "Carbon padel racket and balls beside the net",
        "objectPosition": "center center"
      }
    ],
    "trophyImage": "/assets/padel/trophy.png",
    "trophyTarget": 24,
    "trophySuffix": "+",
    "trophyLabel": "Tournaments hosted",
    "membersTarget": 3850,
    "membersSuffix": "+",
    "membersLabel": "Active members",
    "membersAvatars": [
      "/src/assets/images/hero_padel_player_1796308796653.jpg",
      "/src/assets/images/padel_female_player_1796308797166.jpg",
      "/src/assets/images/padel_action_blur_1796308796512.jpg",
      "/src/assets/images/padel_coach_portrait_1796308798566.jpg"
    ],
    "socialPlayTitle": "Social play",
    "socialPlaySubtitle": "Friendly matches every week",
    "socialPlayImage": "/src/assets/images/padel_female_player_1796308797166.jpg",
    "coachingTitle": "Expert coaching",
    "coachingSubtitle": "Tailored guidance for every level",
    "coachingImage": "/src/assets/images/padel_coach_portrait_1796308798566.jpg"
  },
  "testimonials": [
    {
      "id": "jordan",
      "name": "Jordan Smith",
      "role": "Academy player, PADELON®",
      "quote": "“The courts are always in great condition, the booking process is effortless, and the atmosphere is exactly what I was looking for. PADELON® makes every session better.”",
      "avatar": "/src/assets/images/hero_padel_player_1796308796653.jpg",
      "avatarPosition": "52% 18%"
    },
    {
      "id": "alex",
      "name": "Alex Johnson",
      "role": "Club member, PADELON®",
      "quote": "“The courts are always spotless, the booking process is super smooth, and every session feels amazing. PADELON® has completely changed the way I enjoy padel.”",
      "avatar": "/src/assets/images/padel_action_blur_1796308796512.jpg",
      "avatarPosition": "58% 18%"
    },
    {
      "id": "taylor",
      "name": "Taylor Brown",
      "role": "Community player, PADELON®",
      "quote": "“From the premium courts to the welcoming atmosphere, everything is perfectly designed for an incredible game. PADELON® makes every visit something to look forward to.”",
      "avatar": "/src/assets/images/padel_coach_portrait_1796308798566.jpg",
      "avatarPosition": "50% 15%"
    }
  ],
  "coachesHeader": {
    "badge": "Meet our coaches",
    "title": "Guided by padel pros"
  },
  "coaches": [
    {
      "id": "alex-carter",
      "name": "Alex Carter",
      "role": "Head coaching specialist",
      "image": "/src/assets/images/hero_padel_player_1796308796653.jpg",
      "objectPosition": "52% 15%"
    },
    {
      "id": "maya-bennett",
      "name": "Maya Bennett",
      "role": "Technical skills coach",
      "image": "/src/assets/images/padel_female_player_1796308797166.jpg",
      "objectPosition": "46% 22%"
    },
    {
      "id": "liam-parker",
      "name": "Liam Parker",
      "role": "Performance coach",
      "image": "/src/assets/images/padel_action_blur_1796308796512.jpg",
      "objectPosition": "58% 15%"
    },
    {
      "id": "noah-williams",
      "name": "Noah Williams",
      "role": "Padel strategy coach",
      "image": "/src/assets/images/padel_overhead_court_1796308797197.jpg",
      "objectPosition": "82% 20%"
    },
    {
      "id": "sofia-martinez",
      "name": "Sofia Martinez",
      "role": "Beginner & group coach",
      "image": "/src/assets/images/padel_coach_portrait_1796308798566.jpg",
      "objectPosition": "50% 12%"
    }
  ],
  "pricingHeader": {
    "badge": "Membership",
    "title": "Simple plans for every player"
  },
  "pricingPlans": [
    {
      "id": "starter",
      "badge": "Popular",
      "term": "1 Year Membership",
      "trustText": "Trusted by 1,000+ Players",
      "name": "Starter",
      "subtitle": "For players who want to make padel part of their week.",
      "price": "€29",
      "period": "/ month only",
      "features": [
        "2 court hours every week",
        "Access to social matches",
        "Weekly group sessions",
        "Member-only events",
        "Easy online booking"
      ],
      "footerNote": "A simple way to play more.",
      "variant": "navy"
    },
    {
      "id": "club",
      "badge": "Most popular",
      "term": "1 Year Membership",
      "trustText": "Chosen by Our Community",
      "name": "Club",
      "subtitle": "For regular players ready to play more and improve faster.",
      "price": "€59",
      "period": "/ month only",
      "features": [
        "6 court hours every week",
        "Priority court booking",
        "Group coaching sessions",
        "Access to club tournaments",
        "Social events & mixers"
      ],
      "footerNote": "Train more. Connect deeper.",
      "variant": "photo"
    },
    {
      "id": "performance",
      "badge": "Premium",
      "term": "1 Year Membership",
      "trustText": "Recommended by Expert Coaches",
      "name": "Performance",
      "subtitle": "For ambitious players focused on progress and performance.",
      "price": "€99",
      "period": "/ month only",
      "features": [
        "Unlimited court booking",
        "Private coaching sessions",
        "Performance assessments",
        "Tournament preparation",
        "Exclusive training sessions"
      ],
      "footerNote": "A stronger you on court.",
      "variant": "light"
    }
  ],
  "faqHeader": {
    "badge": "Need help?",
    "title": "Frequently asked questions",
    "cardImage": "/src/assets/images/padel_action_blur_1796308796512.jpg",
    "cardTitlePrefix": "Join the",
    "cardTitleHighlight": "PADELON® club",
    "cardSubtitle": "Ask about courts, coaching, memberships, or upcoming events."
  },
  "faqs": [
    {
      "id": "book-court",
      "question": "How do I book a court?",
      "answer": "You can easily book a court through our website. Choose your preferred date, time, and court, then confirm your booking in just a few clicks."
    },
    {
      "id": "need-membership",
      "question": "Do I need a membership to play?",
      "answer": "Not at all. Casual players are always welcome to book single court sessions online, while memberships unlock weekly court hours, priority windows, and club tournaments."
    },
    {
      "id": "bring-equipment",
      "question": "Can I bring my own equipment?",
      "answer": "Yes, you are welcome to bring your own racket and gear. If you need anything on-site, our Pro Shop offers premium carbon rackets, balls, grips, and apparel for rent or purchase."
    },
    {
      "id": "coaching-sessions",
      "question": "Do you offer coaching sessions?",
      "answer": "Yes. We offer 1-on-1 private clinics, semi-private partner drills, and weekly group coaching led by our certified padel specialists for beginner through tournament levels."
    },
    {
      "id": "events-tournaments",
      "question": "Are there group events or tournaments?",
      "answer": "We host 18+ club tournaments, Friday Americano mixers, seasonal ladders, and community social nights every month so you can always find great matches."
    },
    {
      "id": "cancellation-policy",
      "question": "What is your cancellation policy?",
      "answer": "Court reservations and coaching sessions can be rescheduled or canceled free of charge up to 12 hours before your start time directly from your confirmation email."
    }
  ],
  "aboutPage": {
    "eyebrow": "[ Founder & Partner ]",
    "headingMuted": "Built by players, led by",
    "headingStrong": "PADELON",
    "leaders": [
      {
        "id": "founder",
        "name": "Tariq Rahman",
        "role": "Founder",
        "bio": "Built PADELON® from the first court blueprint to unite panoramic championship courts, structured coaching, and authentic sports equipment under one roof. Leads long-term vision, venue standards, and club growth.",
        "focusArea": "Club Vision & Architecture",
        "image": "/src/assets/images/about_founder_portrait_1796314174437.jpg",
        "objectPosition": "50% 14%"
      },
      {
        "id": "director-cmo",
        "name": "Rohan Chowdhury",
        "role": "Director & CMO",
        "bio": "Directs brand strategy, partner alliances with Nike, Adidas, Speedo, Wilson, and Kookaburra, and community marketing across our Pro Shop and club leagues—shaping every touchpoint players experience.",
        "focusArea": "Brand, Partnerships & Marketing",
        "image": "/src/assets/images/about_partner_ops_1796314175163.jpg",
        "objectPosition": "50% 14%"
      }
    ],
    "storyEyebrow": "[ Our Story ]",
    "storyTitle": "Built from the court up",
    "storyDescription": "Two partners united by court craft, authentic sports gear, and an energetic local community.",
    "founderQuote": "“We started PADELON® to build the club we always wanted to play at—world-class glass courts, genuine sports brands, and a welcoming rhythm from morning drills to evening tiebreaks.”",
    "bookTourButtonLabel": "Book a court tour",
    "visitShopButtonLabel": "Explore Pro Shop",
    "storyPillars": [
      {
        "number": "01",
        "title": "Started on court, built for longevity",
        "description": "What began as two partners sketching ideal glass-wall court acoustics grew into a full-service athletic club where lighting, turf bounce, and recovery lounges meet tour specs."
      },
      {
        "number": "02",
        "title": "Curated Pro Shop with global brands",
        "description": "We partner directly with leading athletic houses—Nike, Adidas, Speedo, Kookaburra, Yonex, and Wilson—so every player steps on court with verified match gear."
      },
      {
        "number": "03",
        "title": "A community where every match counts",
        "description": "Whether you arrive for an early morning drill or a Friday night league tiebreak, our team stays on court to pair balanced foursomes and welcome new players."
      }
    ],
    "highlights": [
      {
        "value": "10+",
        "label": "Direct global sports brand partners in our Pro Shop"
      },
      {
        "value": "20,000+",
        "label": "Members, academy athletes, and shop players served"
      },
      {
        "value": "24+",
        "label": "Sanctioned club tournaments and mixers hosted yearly"
      }
    ]
  },
  "shopPage": {
    "title": "Shop Gear",
    "categories": [
      {
        "id": "jersey",
        "number": "01",
        "label": "Jersey",
        "description": "Featherweight match kits and breathable training jerseys tailored for full shoulder rotation."
      },
      {
        "id": "accessories",
        "number": "02",
        "label": "Sports Accessories",
        "description": "Tour duffle bags, tackified carbon overgrips, insulated bottles, and court essentials."
      },
      {
        "id": "indoor",
        "number": "03",
        "label": "Indoor Games",
        "description": "Tournament-grade table tennis paddles, ultralight badminton rackets, and indoor rally sets."
      },
      {
        "id": "outdoor",
        "number": "04",
        "label": "Outdoor Games",
        "description": "Championship padel rackets, match footballs, pickleball sets, and sun-ready court gear."
      }
    ],
    "products": [
      {
        "id": "padelon-navy-match-jersey",
        "name": "Padelon® Match Pro Jersey",
        "category": "jersey",
        "edition": "Tournament Cut",
        "price": 58,
        "image": "/src/assets/images/product_jersey_match_1796310424484.jpg",
        "variants": [
          "S",
          "M",
          "L",
          "XL"
        ],
        "description": "Signature deep navy technical match jersey with electric lime collar trim and moisture-wicking micro-mesh back panel.",
        "specs": [
          "135gsm laser-perforated knit",
          "4-way mechanical stretch",
          "Anti-chafe flatlock seams"
        ]
      },
      {
        "id": "padelon-cobalt-training-kit",
        "name": "AeroFlow Training Jersey",
        "category": "jersey",
        "edition": "Court Series",
        "price": 48,
        "image": "/src/assets/images/product_jersey_training_1796310423800.jpg",
        "variants": [
          "S",
          "M",
          "L",
          "XL"
        ],
        "description": "Crisp white and royal blue paneled training top engineered for rapid sweat evaporation during high-intensity drills.",
        "specs": [
          "Quick-dry breathable weave",
          "Raglan shoulder articulation",
          "UPF 40+ sun protection"
        ]
      },
      {
        "id": "padelon-apex-club-tee",
        "name": "Club Horizon Warmup Tee",
        "category": "jersey",
        "edition": "Limited Run",
        "price": 64,
        "image": "/src/assets/images/shop_hero_gear_1796310422718.jpg",
        "objectPosition": "82% 46%",
        "imageTransform": "scale(1.65)",
        "variants": [
          "S",
          "M",
          "L",
          "XL"
        ],
        "description": "Contrast navy and neon lime club jersey worn by Padelon academy coaches across regional league fixtures.",
        "specs": [
          "Dual-zone ventilation",
          "Recycled performance poly",
          "Tailored athletic drape"
        ]
      },
      {
        "id": "padelon-carbon-grip-pack",
        "name": "Carbon Tack Overgrip Trio",
        "category": "accessories",
        "edition": "Pro Accessory",
        "price": 18,
        "image": "/src/assets/images/product_accessories_kit_1796310425106.jpg",
        "objectPosition": "60% 64%",
        "imageTransform": "scale(2.1)",
        "variants": [
          "3-Pack",
          "6-Pack"
        ],
        "description": "Micro-textured cushioned carbon overgrips that lock racket feel in humid or fast-paced match conditions.",
        "specs": [
          "0.6mm shock absorption layer",
          "Sweat-resistant PU coat",
          "Includes finishing tape"
        ]
      },
      {
        "id": "padelon-thermal-flask-kit",
        "name": "Court Hydration & Band Kit",
        "category": "accessories",
        "edition": "Everyday Gear",
        "price": 36,
        "image": "/src/assets/images/product_accessories_kit_1796310425106.jpg",
        "objectPosition": "20% 52%",
        "imageTransform": "scale(1.85)",
        "variants": [
          "750ml Set",
          "1L Set"
        ],
        "description": "Matte navy vacuum-insulated stainless flask paired with high-absorption charcoal knit wristbands and perforated cap.",
        "specs": [
          "24h cold retention",
          "Double-wall 18/8 steel",
          "Breathable micro-rib bands"
        ]
      },
      {
        "id": "padelon-tour-duffle-bag",
        "name": "Club Heritage Court Duffle",
        "category": "accessories",
        "edition": "Travel Grade",
        "price": 125,
        "image": "/src/assets/images/shop_hero_gear_1796310422718.jpg",
        "objectPosition": "14% 58%",
        "imageTransform": "scale(1.55)",
        "variants": [
          "38L",
          "48L"
        ],
        "description": "Structured water-repellent travel bag with dedicated padded racket sleeve, ventilated shoe pocket, and leather trim.",
        "specs": [
          "Thermal-lined racket bay",
          "Separate vented shoe tunnel",
          "Padded detachable strap"
        ]
      },
      {
        "id": "padelon-carbon-tt-set",
        "name": "Velocity 7-Ply Table Tennis Duo",
        "category": "indoor",
        "edition": "Indoor Pro",
        "price": 74,
        "image": "/src/assets/images/product_indoor_games_1796310425314.jpg",
        "objectPosition": "22% 58%",
        "imageTransform": "scale(1.75)",
        "variants": [
          "Flared Grip",
          "Straight Grip"
        ],
        "description": "Two 7-ply carbon-reinforced paddles with high-spin competition rubbers and six seamless 3-star indoor match balls.",
        "specs": [
          "Dual carbon-fiber core",
          "2.0mm ITTF-profile sponge",
          "6x ABS 40+ 3-star balls"
        ]
      },
      {
        "id": "padelon-aero-badminton-racket",
        "name": "FeatherLite Nano Badminton Set",
        "category": "indoor",
        "edition": "Indoor Court",
        "price": 92,
        "image": "/src/assets/images/product_indoor_games_1796310425314.jpg",
        "objectPosition": "82% 52%",
        "imageTransform": "scale(1.65)",
        "variants": [
          "4U (82g)",
          "3U (86g)"
        ],
        "description": "Ultralight high-modulus graphite frame pre-strung at 24 lbs with a tube of tournament natural feather shuttlecocks.",
        "specs": [
          "High-tension isometric head",
          "Aerodynamic shaft whip",
          "Includes 6 feather shuttles"
        ]
      },
      {
        "id": "padelon-indoor-academy-pack",
        "name": "All-Weather Indoor Practice Balls",
        "category": "indoor",
        "edition": "Clinic Pack",
        "price": 29,
        "image": "/src/assets/images/padel_racket_court_1796308796639.jpg",
        "objectPosition": "50% 62%",
        "variants": [
          "3-Ball Tube",
          "12-Ball Case"
        ],
        "description": "Precision-pressurized indoor court balls engineered for consistent bounce velocity on panoramic glass courts.",
        "specs": [
          "High-density woven felt",
          "Uniform pressure core",
          "Resealable travel tube"
        ]
      },
      {
        "id": "padelon-apex-carbon-racket",
        "name": "Apex 12K Carbon Padel Racket",
        "category": "outdoor",
        "edition": "Flagship Frame",
        "price": 185,
        "image": "/src/assets/images/shop_hero_gear_1796310422718.jpg",
        "objectPosition": "49% 42%",
        "imageTransform": "scale(1.55)",
        "variants": [
          "360g Control",
          "375g Power"
        ],
        "description": "Teardrop 12K braided carbon padel racket balancing crisp volley responsiveness with explosive overhead smash power.",
        "specs": [
          "12K aerospace carbon face",
          "Multi-EVA hybrid core",
          "3D sand-grit spin finish"
        ]
      },
      {
        "id": "padelon-tempest-match-football",
        "name": "Tempest Pro Match Football",
        "category": "outdoor",
        "edition": "Size 5 Official",
        "price": 44,
        "image": "/src/assets/images/product_outdoor_games_1796310425790.jpg",
        "objectPosition": "38% 28%",
        "imageTransform": "scale(1.75)",
        "variants": [
          "Size 5",
          "Size 4"
        ],
        "description": "Hand-stitched PU outdoor match football offering true flight stability across natural grass and artificial turf.",
        "specs": [
          "32-panel aero geometry",
          "Butyl air-lock bladder",
          "Water-sealed outer shell"
        ]
      },
      {
        "id": "padelon-orbit-pickleball-duo",
        "name": "Orbit Composite Pickleball Set",
        "category": "outdoor",
        "edition": "Outdoor Social",
        "price": 88,
        "image": "/src/assets/images/product_outdoor_games_1796310425790.jpg",
        "objectPosition": "82% 54%",
        "imageTransform": "scale(1.7)",
        "variants": [
          "2 Paddles + 4 Balls"
        ],
        "description": "Dual honeycomb composite pickleball paddles with cushioned octagon grips and high-visibility perforated outdoor balls.",
        "specs": [
          "Polymer honeycomb core",
          "Raw carbon spin texture",
          "Edge-guard bumper shield"
        ]
      }
    ]
  },
  "contactPage": {
    "title": "Get in touch with us",
    "image": "/src/assets/images/padel_coach_portrait_1796308798566.jpg",
    "formTitle": "Send us a message"
  }
};
