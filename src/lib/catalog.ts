export const HOPE_ORG = {
  name: 'Hope Foundation',
  tagline: 'Community-Led Dignity, Education & Care',
  address: 'Nehru Chowk / Kasar Galli area, Gadhinglaj, Maharashtra - 416502',
  phone: '+91 9307205030',
  whatsappNumber: '919307205030',
  email: 'hopefoundationgad@gmail.com',
  website: 'ourhopefoundation.com',
  websiteUrl: 'https://ourhopefoundation.com',
  upiVpa: 'hopefoundationgad@okicici',
  officeHours: 'Monday – Saturday, 9:30 AM – 6:00 PM IST',
};

export interface MaterialPreset {
  id: string;
  category: string;
  itemName: string;
  defaultUnit: string;
  description: string;
  suggestedValueInr: number;
}

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: 'books-stationery',
    category: 'Books & Stationery',
    itemName: 'School Notebooks & Stationery Kits',
    defaultUnit: 'sets',
    description: 'Notebooks, pens, geometry boxes, and school bags for primary & secondary learners.',
    suggestedValueInr: 1500,
  },
  {
    id: 'dry-ration',
    category: 'Dry Ration & Food Kits',
    itemName: 'Monthly Family Nutrition Ration Pack',
    defaultUnit: 'kits',
    description: 'Rice, dal, cooking oil, wheat flour, and essential spices for families.',
    suggestedValueInr: 2500,
  },
  {
    id: 'hygiene-medical',
    category: 'Hygiene & Medical Supplies',
    itemName: 'Community Hygiene & First-Aid Kits',
    defaultUnit: 'kits',
    description: 'Sanitary pads, soaps, oral rehydration salts, thermometers, and bandages.',
    suggestedValueInr: 1800,
  },
  {
    id: 'warm-clothing',
    category: 'Clothing & Blankets',
    itemName: 'Winter Blankets & Woollen Wear',
    defaultUnit: 'pieces',
    description: 'Clean, warm blankets and seasonal clothing for elderly citizens and children.',
    suggestedValueInr: 2000,
  },
  {
    id: 'learning-tech',
    category: 'Learning Equipment',
    itemName: 'Refurbished Tablets / Solar Study Lamps',
    defaultUnit: 'units',
    description: 'Solar study lights or tablets for rural classroom digital labs.',
    suggestedValueInr: 5000,
  },
  {
    id: 'custom',
    category: 'Custom Material',
    itemName: '',
    defaultUnit: 'pieces',
    description: 'Specify any custom item, unit, quantity, or special supplies you wish to contribute.',
    suggestedValueInr: 0,
  },
];

export const OCCASION_TYPES = [
  'Birthday',
  'Anniversary',
  'In Honour Of (On Behalf Of)',
  'In Memory Of',
  'Festival / Celebration',
  'Custom Occasion',
] as const;

export const INQUIRY_CATEGORIES = [
  'Donation Query',
  'Receipt & 80G Request',
  'New Cause Proposal',
  'Material Donation Pickup',
  'Volunteer or Center Visit',
  'Project Information',
  'Technical Support',
  'General Inquiry',
  'Custom / Other (Specify)',
] as const;

export interface FieldCampaign {
  id: string;
  causeSlug: string;
  title: string;
  description: string;
  location: string;
  goal: number;
  raised: number;
  endDate: string;
  image: string;
}

export const FIELD_CAMPAIGNS: FieldCampaign[] = [
  {
    id: 'back-to-school',
    causeSlug: 'education',
    title: 'Back to School 2026 — Gadhinglaj & Kolhapur',
    description: 'Supplying classroom kits, solar study lamps, and mentorship for 1,000 rural students.',
    location: 'Gadhinglaj Taluka',
    goal: 1200000,
    raised: 846000,
    endDate: '2026-06-30',
    image:
      'https://images.unsplash.com/photo-1524069290683-0457abfe42c3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  },
  {
    id: 'water-for-summer',
    causeSlug: 'water',
    title: 'Clean Water Security Before Peak Summer',
    description: 'Restoring village water filtration points and community water stewardship committees.',
    location: 'Rural Maharashtra',
    goal: 800000,
    raised: 492000,
    endDate: '2026-05-31',
    image:
      'https://images.unsplash.com/photo-1596787474386-791461ec4bba?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  },
  {
    id: 'healthy-mothers',
    causeSlug: 'healthcare',
    title: 'Healthy Mothers, Healthy Communities',
    description: 'Expanding weekly antenatal check-ups, iron supplements, and preventive mobile health clinics.',
    location: 'Gadhinglaj & Surrounding Villages',
    goal: 950000,
    raised: 721000,
    endDate: '2026-07-31',
    image:
      'https://images.unsplash.com/photo-1575468332949-4bd46064dd66?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  },
];

export interface FieldUpdate {
  id: string;
  title: string;
  category: 'Field Report' | 'Campaign Milestone' | 'Community Impact';
  location: string;
  date: string;
  causeSlug: string;
  beneficiaries: string;
  summary: string;
  content: string;
  image: string;
}

export const FIELD_UPDATES: FieldUpdate[] = [
  {
    id: 'gadhinglaj-classrooms',
    title: '12 rural classrooms equipped with shared digital learning stations',
    category: 'Field Report',
    location: 'Gadhinglaj & Ajra Cluster',
    date: '2026-11-24',
    causeSlug: 'education',
    beneficiaries: '640+ students · 24 teachers trained',
    summary:
      'Local school teachers completed hands-on training and introduced Marathi-English bilingual digital modules across 12 partner schools.',
    content:
      'Across Gadhinglaj and nearby village schools, our education team installed solar-backed digital learning kits and distributed 450 student stationery bundles. Attendance improved steadily through the term, and teachers now run weekly remedial math and reading circles.',
    image:
      'https://images.unsplash.com/photo-1524069290683-0457abfe42c3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  },
  {
    id: 'water-committees',
    title: 'Eight village water committees take charge of local filtration & testing',
    category: 'Community Impact',
    location: 'Kolhapur District, Maharashtra',
    date: '2026-11-10',
    causeSlug: 'water',
    beneficiaries: '8 villages · 3,400 residents',
    summary:
      'Women-led village water committees now conduct monthly water-quality checks and oversee preventive borewell maintenance.',
    content:
      'Rather than leaving rural water infrastructure unmonitored, Hope Foundation trained eight community committees in pump upkeep, chlorination safety, and seasonal rainwater recharge. Every committee maintains a public logbook at the Gram Panchayat.',
    image:
      'https://images.unsplash.com/photo-1596787474386-791461ec4bba?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  },
  {
    id: 'mobile-clinic-route',
    title: 'Mobile health van adds three new weekly stops for maternal & senior care',
    category: 'Campaign Milestone',
    location: 'Gadhinglaj – Chandgad Belt',
    date: '2026-10-28',
    causeSlug: 'healthcare',
    beneficiaries: '1,850+ check-ups completed',
    summary:
      'Preventive blood-pressure, haemoglobin, and maternal wellness screenings now reach three remote hamlets every week.',
    content:
      'Our mobile medical unit carries point-of-care diagnostics, iron-folic supplements, and basic medicines directly to villages without nearby primary clinics. High-risk cases are coordinated directly with Gadhinglaj civil hospital doctors.',
    image:
      'https://images.unsplash.com/photo-1575468332949-4bd46064dd66?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  },
];

export const FUND_UTILIZATION = [
  { label: 'Direct Field Programmes & Kits', percent: 84, color: '#0f3d2e' },
  { label: 'Community Mobilisation & Logistics', percent: 10, color: '#258765' },
  { label: 'Governance, Audits & Donor Care', percent: 6, color: '#c89b3c' },
];
