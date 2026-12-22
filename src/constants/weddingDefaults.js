export const GUEST_SIDES = [
  {
    value: "Groom",
    label: "Groom",
    fullLabel: "Groom's Side",
    badgeClass:
      "bg-[#EDF2F5] dark:bg-[#1E2A33] text-[#2D4A63] dark:text-[#8FB4D1] border-[#CBD9E3] dark:border-[#2E4252]",
  },
  {
    value: "Bride",
    label: "Bride",
    fullLabel: "Bride's Side",
    badgeClass:
      "bg-[#F7ECEF] dark:bg-[#3A1C22] text-[#7C2D3E] dark:text-[#F08A98] border-[#E8CED5] dark:border-[#5C2932]",
  },
];

export const GUEST_SIDE_ORDER = {
  Groom: 1,
  Bride: 2,
  Unassigned: 3,
};

export const GUEST_TAGS = [
  {
    value: "Family",
    label: "Family",
    badgeClass:
      "bg-[#F7ECEF] dark:bg-[#3A1C22] text-[#7C2D3E] dark:text-[#F08A98] border-[#E8CED5] dark:border-[#5C2932]",
  },
  {
    value: "Friend",
    label: "Friend",
    badgeClass:
      "bg-[#F8F2E6] dark:bg-[#332716] text-[#8F5B14] dark:text-[#E4B363] border-[#EBD6B2] dark:border-[#523E21]",
  },
  {
    value: "Co-Worker",
    label: "Co-Worker",
    badgeClass:
      "bg-[#EDF2F5] dark:bg-[#1E2A33] text-[#3B556B] dark:text-[#8FB4D1] border-[#CFDCE4] dark:border-[#2E4252]",
  },
  {
    value: "Other",
    label: "Other",
    badgeClass:
      "bg-[#F3EDE4] dark:bg-[#2B2326] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034]",
  },
];

export const GUEST_TAG_ORDER = {
  Family: 1,
  Friend: 2,
  "Co-Worker": 3,
  Other: 4,
  Untagged: 5,
};

/**
 * Default gift income tiers in USD ($25 minimum to $300 maximum).
 */
export const DEFAULT_INCOME_TIERS = {
  Family: { min: 100, mid: 180, max: 300 },
  Friend: { min: 35, mid: 60, max: 120 },
  "Co-Worker": { min: 25, mid: 40, max: 70 },
  Other: { min: 25, mid: 40, max: 80 },
};

/**
 * Safely clones income tiers into plain JS objects (safe on Vue reactive Proxies).
 */
export function cloneIncomeTiers(tiers = DEFAULT_INCOME_TIERS) {
  const result = {};
  for (const key of ["Family", "Friend", "Co-Worker", "Other"]) {
    const fallback = DEFAULT_INCOME_TIERS[key];
    const src = tiers && tiers[key] ? tiers[key] : fallback;
    result[key] = {
      min: Number(src.min) || fallback.min,
      mid: Number(src.mid) || fallback.mid,
      max: Number(src.max) || fallback.max,
    };
  }
  return result;
}

export const DEFAULT_KHMER_TIMELINE = [
  {
    id: "khmer-1",
    time: "06:30",
    period: "Morning",
    title: "Groom's Procession (Hae Chomnuon)",
    khmerTitle: "ពិធីហែជំនួន",
    location: "Bride's Family Residence / Ceremony Hall",
    notes:
      "Groom, parents, and groomsmen carry ceremonial trays of fruits, sweets, and offerings in procession.",
    completed: false,
  },
  {
    id: "khmer-2",
    time: "07:30",
    period: "Morning",
    title: "Monk Blessing Ceremony (Sotr Mun)",
    khmerTitle: "ពិធីសូត្រមន្ត",
    location: "Main Ceremony Altar",
    notes:
      "Buddhist monks chant blessings and sprinkle holy water over the couple for harmony and good fortune.",
    completed: false,
  },
  {
    id: "khmer-3",
    time: "08:30",
    period: "Morning",
    title: "Ancestral Offering & Tea Ceremony (Saen Donta)",
    khmerTitle: "ពិធីសែនដូនតា និងកាត់ខាន់ស្លា",
    location: "Main Ceremony Altar",
    notes:
      "Couple presents tea and traditional offerings to honor ancestors, parents, and family elders.",
    completed: false,
  },
  {
    id: "khmer-4",
    time: "09:30",
    period: "Morning",
    title: "Symbolic Hair Cutting Ceremony (Kat Sak)",
    khmerTitle: "ពិធីកាត់សក់បង្កក់សេរី",
    location: "Main Ceremony Stage",
    notes:
      "Traditional singers and elders symbolically trim and perfume the couple's hair to mark a fresh beginning.",
    completed: false,
  },
  {
    id: "khmer-5",
    time: "10:45",
    period: "Morning",
    title: "Candle Passing & Wrist Tying (Bangvil Popil & Chang Dai)",
    khmerTitle: "ពិធីបង្វិលពពិល និងចងដៃ",
    location: "Main Ceremony Stage",
    notes:
      "Married couples pass sacred Popil candle smoke in a circle around the couple, followed by red blessing threads on their wrists.",
    completed: false,
  },
  {
    id: "khmer-6",
    time: "12:00",
    period: "Afternoon",
    title: "Family Luncheon & Attire Change",
    khmerTitle: "ពិធីពិសាអាហារថ្ងៃត្រង់ និងសម្រាក",
    location: "Dining Hall / Bridal Suite",
    notes:
      "Midday meal for family and wedding party, followed by rest and preparation for the evening banquet.",
    completed: false,
  },
  {
    id: "khmer-7",
    time: "17:00",
    period: "Evening",
    title: "Guest Welcome & Floral Arch Photos",
    khmerTitle: "ពិធីទទួលភ្ញៀវកិត្តិយស",
    location: "Banquet Hall Entrance",
    notes:
      "Couple and parents welcome arriving guests at the floral backdrop while ushers record gifts at the reception desk.",
    completed: false,
  },
  {
    id: "khmer-8",
    time: "18:30",
    period: "Evening",
    title: "Evening Banquet, Toast & Cake Cutting",
    khmerTitle: "ពិធីពិសាភោជនាហារ កាត់នំខេក និងរាំកម្សាន្ត",
    location: "Main Banquet Ballroom",
    notes:
      "Grand entrance, parents' thank-you toast, cake cutting, multi-course dinner service, and dancing.",
    completed: false,
  },
];

export function createDefaultTimeline() {
  return DEFAULT_KHMER_TIMELINE.map((item) => ({ ...item }));
}
