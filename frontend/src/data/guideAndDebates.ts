import { ClaimEvidenceLevel } from '../components/EvidenceBadge';

export interface ShlokaOfDay {
  id: string;
  dateLabel: string;
  didYouKnow: string;
  source: string;
  devanagariLine: string;
  sanskritLine: string;
  meaning: string;
  context: string;
}

export const SHLOKAS_OF_THE_DAY: ShlokaOfDay[] = [
  {
    id: 'satyameva-jayate',
    dateLabel: "Today's Shloka",
    didYouKnow: 'India’s national motto, Satyameva Jayate, comes from the Mundaka Upanishad.',
    source: 'Mundaka Upanishad 3.1.6',
    devanagariLine: 'सत्यमेव जयते नानृतम्',
    sanskritLine: 'satyam eva jayate nānṛtam',
    meaning: 'Truth alone triumphs, not falsehood.',
    context:
      'Adopted in 1950 beneath the Lion Capital of Ashoka; the full verse reminds seekers that truth is a path of steady action, not mere slogan.',
  },
  {
    id: 'vasudhaiva-kutumbakam',
    dateLabel: 'Yesterday',
    didYouKnow:
      '“Vasudhaiva Kutumbakam” originally contrasts narrow tribal thinking with wide-hearted generosity.',
    source: 'Maha Upanishad 6.72',
    devanagariLine: 'उदारचरितानां तु वसुधैव कुटुम्बकम्',
    sanskritLine: 'udāracaritānāṁ tu vasudhaiva kuṭumbakam',
    meaning: 'For those of generous heart, the entire world is one family.',
    context:
      'Used widely at international summits today; in the Upanishad, it teaches that small minds count "mine vs. yours", while wise minds embrace everyone.',
  },
  {
    id: 'atithi-devo-bhava',
    dateLabel: 'Archive Pick',
    didYouKnow:
      '“Atithi Devo Bhava” sits beside mother, father, and teacher in a graduation address.',
    source: 'Taittiriya Upanishad 1.11.2',
    devanagariLine: 'मातृदेवो भव । पितृदेवो भव । आचार्यदेवो भव । अतिथिदेवो भव ।',
    sanskritLine: 'mātṛ devo bhava, pitṛ devo bhava, ācārya devo bhava, atithi devo bhava',
    meaning: 'Honour your mother, father, teacher, and the unexpected guest.',
    context:
      'Spoken by a teacher to a graduating student leaving the gurukula—linking family gratitude directly with hospitality to strangers.',
  },
];

export interface DebatePostEntry {
  id: string;
  author: string;
  body: string;
  citation?: string;
  votes: number;
  createdAt: string;
}

export interface DebateThread {
  id: string;
  mainHeading: string;
  critique: DebatePostEntry;
  counters: DebatePostEntry[];
}

export const INITIAL_DEBATE_THREADS: DebateThread[] = [
  {
    id: 'thread-ritual-science',
    mainHeading: 'Do traditional Indian rituals need a “scientific reason” to stay meaningful?',
    critique: {
      id: 'c-1',
      author: 'Aarav Kulkarni',
      body: 'Forcing modern physics or medical claims onto customs like lighting a ghee diya or tying kalava actually hurts our heritage. When younger readers discover that burning ghee consumes oxygen rather than producing it, they dismiss the entire tradition instead of appreciating its philosophical beauty.',
      citation: 'Brihadaranyaka Upanishad 1.3.28; combustion stoichiometry',
      votes: 42,
      createdAt: '2h ago',
    },
    counters: [
      {
        id: 'ctr-1',
        author: 'Dr. Kavita Nair',
        body: 'While pseudo-science should be rejected, completely separating rituals from practical reasoning goes too far. Habits like removing street shoes at temple thresholds and stepping outside for Surya Arghya morning light genuinely served hygiene and circadian health—explaining real empirical origins alongside symbolism builds trust.',
        citation: 'Kamikagama śauca rules; NIGMS circadian daylight research',
        votes: 31,
        createdAt: '1h ago',
      },
    ],
  },
  {
    id: 'thread-ramayana-versions',
    mainHeading: 'Should readers begin with Valmiki’s Ramayana before regional retellings?',
    critique: {
      id: 'c-2',
      author: 'Meera Subramanian',
      body: 'Without reading Valmiki first, readers mistake medieval additions like the Lakshman Rekha for parts of the earliest Sanskrit epic. Anchoring in Valmiki gives everyone a shared historical baseline before exploring later adaptations.',
      citation: 'Baroda Critical Edition of Valmiki Ramayana',
      votes: 27,
      createdAt: '5h ago',
    },
    counters: [
      {
        id: 'ctr-2',
        author: 'Rohan Mishra',
        body: 'Valmiki is essential for textual history, yet regional retellings like Kamban’s Ramavataram and Tulsidas’s Ramcharitmanas are how millions actually lived with the epic for centuries. Treating later tellings as secondary misses their own literary and ethical depth.',
        citation: 'A.K. Ramanujan, "Three Hundred Ramayanas"',
        votes: 24,
        createdAt: '3h ago',
      },
    ],
  },
  {
    id: 'thread-ayurveda-festive-food',
    mainHeading: 'Are traditional festive sweets and ghee dishes actually “un-Ayurvedic”?',
    critique: {
      id: 'c-3',
      author: 'Dr. Siddharth Rao',
      body: 'Modern wellness posts blame festive foods like laddoos or kheer for poor health, ignoring that Charaka Samhita evaluates food by region (Desha), season (Kala), and digestion (Agni)—using ghee, jaggery, cardamom, and ginger specifically during cool autumn and winter transitions.',
      citation: 'Charaka Samhita, Sutrasthana Ch. 6 (Ritucharya)',
      votes: 35,
      createdAt: '8h ago',
    },
    counters: [
      {
        id: 'ctr-3',
        author: 'Nandini Verma',
        body: 'Classical texts did endorse seasonal fats in moderation, yet today’s store-bought sweets often swap whole jaggery and sesame for refined white sugar and industrial oils eaten alongside sedentary desk routines—so nutritional caution still matters.',
        citation: 'ICMR Dietary Guidelines for Indians (2024)',
        votes: 29,
        createdAt: '6h ago',
      },
    ],
  },
  {
    id: 'thread-caste-colonial-census',
    mainHeading: 'Did colonial censuses invent caste rigidity, or harden older jati boundaries?',
    critique: {
      id: 'c-4',
      author: 'Prof. Raghav Menon',
      body: 'Blaming British censuses alone overlooks centuries of pre-colonial evidence: Dharmaśāstras, Manusmriti, and medieval inscriptions already codified hereditary jati endogamy and occupational hierarchy long before European administration.',
      citation: 'P.V. Kane, History of Dharmaśāstra Vol. II; Manusmriti',
      votes: 38,
      createdAt: '1d ago',
    },
    counters: [
      {
        id: 'ctr-4',
        author: 'Ananya Chatterjee',
        body: 'Pre-colonial hierarchies certainly existed, yet before 1871 fluid local jatis often shifted rank through patronage and migration; colonial enumeration froze fluid regional communities into rigid nationwide administrative boxes.',
        citation: 'Nicholas Dirks, Castes of Mind (Princeton Univ. Press, 2001)',
        votes: 33,
        createdAt: '19h ago',
      },
    ],
  },
];

export type GuideLanguage = 'English' | 'हिन्दी (Hindi)' | 'தமிழ் (Tamil)' | 'Français (Visitor)';

export interface GuideClaimItem {
  claim: string;
  level: ClaimEvidenceLevel;
  labelOverride?: string;
  citation: string;
}

export interface GuideExchange {
  question: string;
  tradition: string;
  today: string;
  claims: GuideClaimItem[];
  localizedNote?: Record<GuideLanguage, string>;
}

export const GUIDE_KNOWLEDGE_BASE: GuideExchange[] = [
  {
    question: 'Why do people remove their shoes before entering a temple?',
    tradition:
      'Shoes are left outside to keep the sacred space clean and to show respect for consecrated ground where devotees sit barefoot.',
    today:
      'Many locals and international visitors also experience it as a pause of humility—stepping away from the rush of the street.',
    claims: [
      {
        claim: 'Threshold conduct separates outdoor street footwear from clean inner floors.',
        level: 'Supported',
        citation: 'Kamikagama & Vaikhanasa Agama; outdoor shoe microbiology studies',
      },
      {
        claim: '“Temple floors sit on magnetic grids that charge bare feet.”',
        level: 'Unsupported',
        citation: 'ASI temple architecture construction records',
      },
    ],
    localizedNote: {
      English: 'Clear sourced summary in English.',
      'हिन्दी (Hindi)':
        'परंपरा: पवित्र स्थान को स्वच्छ रखने और सम्मान प्रकट करने के लिए जूते बाहर उतारे जाते हैं। आज यह विनम्रता का प्रतीक भी है।',
      'தமிழ் (Tamil)':
        'மரபு: கோவிலின் புனித இடத்தைத் தூய்மையாக வைத்திருக்கவும் மரியாதை செலுத்தவும் காலணிகள் வெளியே விடப்படுகின்றன.',
      'Français (Visitor)':
        'Tradition : on retire ses chaussures pour préserver la propreté du sanctuaire et marquer le respect. Aujourd’hui, c’est aussi un geste d’humilité.',
    },
  },
  {
    question: 'Why do Indians light a lamp before prayer or events?',
    tradition:
      'Before electric lighting, a ghee or oil diya marked the shift to prayer or study, honouring light (jyoti) as clarity dispelling ignorance.',
    today:
      'Still lit daily in home shrines and to inaugurate schools, concerts, and public gatherings.',
    claims: [
      {
        claim: 'Flame symbolises clarity and auspicious beginnings in Vedic & Upanishadic texts.',
        level: 'Supported',
        citation: 'Brihadaranyaka Upanishad 1.3.28; Asvalayana Grihya Sutra',
      },
      {
        claim: '“Burning a ghee lamp generates oxygen in the room.”',
        level: 'Unsupported',
        citation: 'Combustion stoichiometry (burning consumes oxygen)',
      },
    ],
    localizedNote: {
      English: 'Clear sourced summary in English.',
      'हिन्दी (Hindi)':
        'परंपरा: दीपक प्रकाश और ज्ञान का प्रतीक है—प्रार्थना या शुभ कार्य की शुरुआत अज्ञान के अंधकार को दूर करने के भाव से होती है।',
      'தமிழ் (Tamil)':
        'மரபு: விளக்கேற்றுவது இருளை நீக்கி அறிவையும் மங்களத்தையும் வரவேற்கும் அடையாளமாகத் தொடங்கியது.',
      'Français (Visitor)':
        'Tradition : la lampe à huile symbolise la clarté qui dissipe l’obscurité avant une prière ou une cérémonie.',
    },
  },
  {
    question: 'Why do people touch the feet of elders?',
    tradition:
      'Known as Charan Sparsh or Abhivādana, bending down expresses humility toward parents and teachers, who reply with a spoken blessing.',
    today:
      'Practised warmly during festivals, weddings, and farewells as a bond of family affection and respect.',
    claims: [
      {
        claim: 'Charan Sparsh is documented as formal humility etiquette toward teachers & elders.',
        level: 'Supported',
        citation: 'Manusmriti 2.71–2.121; P.V. Kane, History of Dharmaśāstra Vol. II',
      },
      {
        claim: '“Touching toes transfers an electric bio-circuit of energy.”',
        level: 'Unsupported',
        citation: 'Clinical neurophysiology reference literature',
      },
    ],
    localizedNote: {
      English: 'Clear sourced summary in English.',
      'हिन्दी (Hindi)':
        'परंपरा: बड़ों के चरण स्पर्श करना विनम्रता और कृतज्ञता का प्रतीक है, जिसके बदले बड़े आशीर्वाद देते हैं।',
      'தமிழ் (Tamil)':
        'மரபு: பெரியவர்களின் பாதங்களைத் தொட்டு வணங்குவது பணிவையும் நன்றியையும் வெளிப்படுத்தும் பாரம்பரிய முறையாகும்.',
      'Français (Visitor)':
        'Tradition : toucher les pieds des aînés exprime l’humilité et le respect, auxquels l’aîné répond par une bénédiction.',
    },
  },
  {
    question: 'Why do people tie a red and yellow thread on their wrist?',
    tradition:
      'The kalava or raksha sutra is a cotton memory-knot tied during a vow (saṅkalpa) or puja to mark a shared promise or prayer for wellbeing.',
    today:
      'Worn for weeks after temple visits, housewarmings, and Raksha Bandhan as a quiet sign of blessing and belonging.',
    claims: [
      {
        claim: 'Cotton thread functioned as a pledge/protection marker in Vedic & folk rituals.',
        level: 'Supported',
        citation: 'Jan Gonda, Vedic Ritual: The Non-Solemn Rites; Atharvaveda pratisara',
      },
      {
        claim: '“A wrist thread regulates blood pressure or diabetes.”',
        level: 'Unsupported',
        citation: 'ICMR clinical evidence guidelines',
      },
    ],
    localizedNote: {
      English: 'Clear sourced summary in English.',
      'हिन्दी (Hindi)':
        'परंपरा: कलावा या रक्षासूत्र किसी संकल्प, पूजा और सुरक्षा की कामना की स्मृति के रूप में बांधा जाता है।',
      'தமிழ் (Tamil)':
        'மரபு: பூஜை அல்லது சபதத்தின் நினைவூட்டலாகவும் நலனுக்கான பிரார்த்தனையாகவும் கையில் காப்புக் கயிறு கட்டப்படுகிறது.',
      'Français (Visitor)':
        'Tradition : le fil de coton (kalava) rappelle un vœu ou une prière de protection formulée lors d’une cérémonie.',
    },
  },
];
