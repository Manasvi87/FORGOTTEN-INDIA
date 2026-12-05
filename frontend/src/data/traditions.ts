import { ClaimEvidenceLevel } from '../components/EvidenceBadge';

export interface SourcedClaim {
  id: string;
  claim: string;
  level: ClaimEvidenceLevel;
  labelOverride?: string;
  explanation: string;
  citation: string;
}

export interface TraditionEntry {
  id: string;
  title: string;
  hindiTitle: string;
  sanskritOrLocalTerm: string;
  category: 'Daily Ritual' | 'Social Etiquette' | 'Sacred Space' | 'Festival & Vow';
  shortSummary: string;
  then: {
    summary: string;
    citation: string;
  };
  now: {
    summary: string;
    shiftNote: string;
  };
  claims: SourcedClaim[];
  mythCheck: {
    popularMyth: string;
    reality: string;
    citation: string;
  };
  livingStory: {
    quote: string;
    elderName: string;
    region: string;
  };
}

export const TRADITIONS: TraditionEntry[] = [
  {
    id: 'lighting-a-lamp',
    title: 'Lighting a Lamp Before Prayer',
    hindiTitle: 'दीप प्रज्वलन',
    sanskritOrLocalTerm: 'Deepa Prajwalana',
    category: 'Daily Ritual',
    shortSummary:
      'Beginning morning or evening rituals and public gatherings by lighting a ghee or oil diya.',
    then: {
      summary:
        'Before electric lighting, lighting an oil or ghee lamp marked the transition from daily work to focused prayer or study, with flame (Agni) serving as a witness and symbol of clarity dispelling darkness.',
      citation: 'Asvalayana Grihya Sutra; Brihadaranyaka Upanishad 1.3.28 (Tamaso ma jyotir gamaya)',
    },
    now: {
      summary:
        'Practised both in home shrines and as a civic opening ceremony at schools, conferences, and cultural events across India.',
      shiftNote: 'Moved from a practical light + domestic ritual cue to a shared symbol of auspicious beginnings.',
    },
    claims: [
      {
        id: 'lamp-symbolic-origin',
        claim: 'Lamps functioned as a ritual symbol of knowledge and hospitality.',
        level: 'Supported',
        explanation:
          'Domestic ritual manuals and Upanishadic prayers consistently link light (jyoti) with clarity, welcome, and sacred focus.',
        citation: 'Brihadaranyaka Upanishad 1.3.28; P.V. Kane, History of Dharmaśāstra Vol. II',
      },
      {
        id: 'lamp-soot-ghee',
        claim: 'Clarified butter (ghee) burns cleaner than synthetic paraffin candles.',
        level: 'Uncertain',
        labelOverride: 'Mixed / Context-dependent',
        explanation:
          'Wick material, draft, and oil quality affect indoor particulate emissions; pure cotton + ghee can reduce petrochemical additives, though all open flames emit fine soot.',
        citation: 'Journal of Environmental Science — Indoor biomass & oil-lamp particulate studies',
      },
      {
        id: 'lamp-oxygen-myth',
        claim: '“Burning a ghee diya generates oxygen and purifies 10 km of air.”',
        level: 'Unsupported',
        explanation:
          'Combustion is an oxidation reaction that consumes oxygen and emits CO₂ and trace soot; it never releases net oxygen.',
        citation: 'Standard combustion stoichiometry; atmospheric chemistry literature',
      },
    ],
    mythCheck: {
      popularMyth: '“Lighting a ghee lamp produces pure oxygen and eliminates all viruses in the house.”',
      reality:
        'Burning any oil or ghee consumes oxygen rather than creating it. Its true purpose is creating calm visual focus and marking a sacred pause.',
      citation: 'National Institute of Occupational Health indoor combustion guidance',
    },
    livingStory: {
      quote:
        'My grandmother never rushed lighting the evening diya; she said it meant the day’s arguments stayed outside the courtyard.',
      elderName: 'Kamala Deshmukh',
      region: 'Pune, Maharashtra',
    },
  },
  {
    id: 'touching-elders-feet',
    title: 'Touching the Feet of Elders',
    hindiTitle: 'चरण स्पर्श',
    sanskritOrLocalTerm: 'Charan Sparsh / Abhivādana',
    category: 'Social Etiquette',
    shortSummary:
      'Bending down to touch the feet of parents, teachers, or elders while seeking their blessing.',
    then: {
      summary:
        'Codified in Dharmaśāstra etiquette as a visible gesture of humility before a teacher (guru) or elder. The elder responded with an āśīrvāda (spoken blessing for longevity and wisdom).',
      citation: 'Manusmriti 2.71–2.121; Apastamba Dharmasutra (rules of greeting teachers)',
    },
    now: {
      summary:
        'Common during weddings, festivals, departures, and family visits—though many younger families combine it with hugs or folded-hand namaste.',
      shiftNote: 'Once tied to student-teacher and strict age hierarchies; today mostly affectionate family respect.',
    },
    claims: [
      {
        id: 'feet-etiquette',
        claim: 'Bending to touch an elder’s feet began as formal guru-student humility etiquette.',
        level: 'Supported',
        explanation:
          'Dharmaśāstra texts describe exact postures and verbal greetings (abhivādana) paired with the elder’s reciprocal blessing.',
        citation: 'P.V. Kane, History of Dharmaśāstra Vol. II (Abhivādana etiquette)',
      },
      {
        id: 'feet-psychological',
        claim: 'The gesture strengthens intergenerational warmth and lowers ego.',
        level: 'Uncertain',
        labelOverride: 'Interpretation',
        explanation:
          'This is a cultural and psychological interpretation reported by practitioners rather than a measurable physiological rule.',
        citation: 'Oxford Centre for Hindu Studies — Ritual & Bodily Gesture commentary',
      },
      {
        id: 'feet-electric-circuit',
        claim: '“Touching toes completes an electric bio-circuit transferring cosmic energy.”',
        level: 'Unsupported',
        explanation:
          'Human skin contact does not conduct a "blessing current" from toes to palms; no neurophysiology study supports this.',
        citation: 'Standard human electrophysiology & clinical neurology references',
      },
    ],
    mythCheck: {
      popularMyth: '“Touching feet completes an electric bio-circuit that transfers positive energy from toes to palms.”',
      reality:
        'The human body does not pass a measurable bio-electric blessing through toe contact. Its value is social and emotional respect.',
      citation: 'Clinical neurophysiology reference texts (no bio-circuit mechanism)',
    },
    livingStory: {
      quote:
        'When my students touch my feet before exams, I tell them the blessing is really a reminder that someone is cheering for them.',
      elderName: 'Prof. Raghavendra Rao',
      region: 'Mysuru, Karnataka',
    },
  },
  {
    id: 'sacred-thread',
    title: 'Tying a Sacred Thread on the Wrist',
    hindiTitle: 'कलावा / रक्षा सूत्र',
    sanskritOrLocalTerm: 'Kalava / Mauli / Raksha Sutra',
    category: 'Festival & Vow',
    shortSummary:
      'Tying a red-and-yellow cotton thread around the wrist after a puja, vow, or festival.',
    then: {
      summary:
        'A simple cotton thread tied at the start of a saṅkalpa (solemn resolve) or ceremony acted as a physical reminder of a promise, community bond, or protective prayer.',
      citation: 'Atharvaveda protective thread hymns (pratisara); medieval Puranic vrata manuals',
    },
    now: {
      summary:
        'Tied at temples, housewarmings, and Raksha Bandhan; worn for weeks as a cultural marker of goodwill and belonging.',
      shiftNote: 'Over time, temple threads merged with sibling protection rituals and regional folk vows.',
    },
    claims: [
      {
        id: 'thread-vow',
        claim: 'The cotton thread served as a visible memory knot for a vow or prayer.',
        level: 'Supported',
        explanation:
          'Vedic and Puranic ritual guides explicitly describe tying a thread (pratisara / rakṣā) to mark resolve and protection.',
        citation: 'Jan Gonda, Vedic Ritual: The Non-Solemn Rites',
      },
      {
        id: 'thread-symbolism',
        claim: 'Red and yellow colours symbolise auspiciousness and vitality across communities.',
        level: 'Uncertain',
        labelOverride: 'Interpretation',
        explanation:
          'Regional dye traditions varied (turmeric yellow, madder/kumkum red), and modern colour symbolism differs by region.',
        citation: 'Regional textile & ritual folklore archives (North & West India)',
      },
      {
        id: 'thread-bp-cure',
        claim: '“Tying kalava presses wrist nerves to control blood pressure and diabetes.”',
        level: 'Unsupported',
        explanation:
          'A loosely tied cotton string does not exert therapeutic pressure or regulate metabolic or cardiovascular markers.',
        citation: 'Indian Council of Medical Research — absence of clinical trials linking kalava to BP',
      },
    ],
    mythCheck: {
      popularMyth: '“The kalava presses wrist nerves to cure diabetes, heart disease, and blood pressure.”',
      reality:
        'A cotton thread has no medical effect on blood pressure or blood sugar. Historically, it was a visible pledge of shared care and remembrance.',
      citation: 'ICMR clinical evidence guidelines',
    },
    livingStory: {
      quote:
        'In our village, tying the mauli meant the whole household had agreed to stand together during harvest and hardship.',
      elderName: 'Harbans Singh Gill',
      region: 'Patiala, Punjab',
    },
  },
  {
    id: 'removing-shoes-temple',
    title: 'Removing Shoes Before Entering a Temple',
    hindiTitle: 'पादुका त्याग',
    sanskritOrLocalTerm: 'Pādukā Tyāga',
    category: 'Sacred Space',
    shortSummary:
      'Leaving footwear outside the threshold of temples, prayer rooms, and many Indian homes.',
    then: {
      summary:
        'Practical hygiene and sanctity merged: streets carried mud and animal waste, and leather footwear was kept outside consecrated stone floors where devotees sat barefoot and prostrated.',
      citation: 'Kamikagama & Vaikhanasa Agama — threshold conduct and śauca',
    },
    now: {
      summary:
        'Practised universally by locals and visitors alike as a boundary marker between everyday street rush and a quiet, shared floor.',
      shiftNote: 'Today many visitors experience it primarily as a sign of humility and mindfulness.',
    },
    claims: [
      {
        id: 'shoes-hygiene',
        claim: 'Leaving outdoor shoes at the threshold keeps shared sitting floors cleaner.',
        level: 'Supported',
        explanation:
          'Microbiology studies confirm outdoor shoe soles carry soil pathogens and street dust; temple floors are where people sit and bow directly.',
        citation: 'University of Arizona / public microbiology footwear contamination studies',
      },
      {
        id: 'shoes-agamic-rule',
        claim: 'Agama manuals formally separate outside leather footwear from inner sanctums.',
        level: 'Supported',
        explanation:
          'Temple conduct codes instruct washing feet and leaving footwear beyond the outer courtyard.',
        citation: 'Kamikagama & Vaikhanasa Agama threshold rules',
      },
      {
        id: 'shoes-magnetic-grid',
        claim: '“Temples sit on magnetic grids so barefoot walking charges your body’s battery.”',
        level: 'Unsupported',
        explanation:
          'Temple floors are standard granite, sandstone, or marble slabs without engineered geomagnetic charging grids.',
        citation: 'Archaeological Survey of India architectural construction surveys',
      },
    ],
    mythCheck: {
      popularMyth: '“Temples are built on magnetic grids so barefoot walking charges your body’s battery.”',
      reality:
        'Temples were built with local stone for durability and acoustics. Leaving shoes outside keeps a shared sitting space clean and signals reverence.',
      citation: 'ASI temple architecture documentation',
    },
    livingStory: {
      quote:
        'Once your shoes stay at the gate, you slow down automatically—your feet feel cool stone instead of hot asphalt.',
      elderName: 'Meenakshi Sundaram',
      region: 'Madurai, Tamil Nadu',
    },
  },
  {
    id: 'applying-tilak',
    title: 'Applying Tilak or Bindi on the Forehead',
    hindiTitle: 'तिलक / बिंदी',
    sanskritOrLocalTerm: 'Tilaka / Kumkuma / Chandana',
    category: 'Daily Ritual',
    shortSummary:
      'Marking the forehead with sandalwood paste, sacred ash, or turmeric-vermilion.',
    then: {
      summary:
        'Vertical, horizontal, or dot markings originally identified devotion to a specific tradition (Vaishnava, Shaiva, Shakta) and offered cooling sandalwood or ash after morning bath.',
      citation: 'Puranic sectarian manuals; Natyasastra & Kalidasa’s poetry on decorative tilaka',
    },
    now: {
      summary:
        'Worn during pujas, weddings, and celebrations, while the adhesive bindi became an everyday cultural and aesthetic accessory.',
      shiftNote: 'Shifted from sectarian/cooling paste to personal adornment and festive hospitality.',
    },
    claims: [
      {
        id: 'tilak-sectarian',
        claim: 'Shape and pigment historically signalled philosophical or temple lineage.',
        level: 'Supported',
        explanation:
          'Urdhva pundra (vertical), tripundra (three ash lines), and round kumkuma dots carry clear historical documentation.',
        citation: 'B.N. Goswamy & regional art history archives on tilak traditions',
      },
      {
        id: 'tilak-cooling',
        claim: 'Natural sandalwood paste offers mild topical cooling on warm skin.',
        level: 'Uncertain',
        labelOverride: 'Mild / Ingredient-dependent',
        explanation:
          'Wet sandalwood paste cools gently by evaporation, whereas modern synthetic adhesive bindis have no cooling effect.',
        citation: 'Ethnobotanical skincare monographs on Santalum album',
      },
      {
        id: 'tilak-pineal',
        claim: '“A dot of kumkum stimulates the pineal gland to prevent memory loss.”',
        level: 'Unsupported',
        explanation:
          'The pineal gland sits deep inside the centre of the brain and cannot be mechanically or chemically stimulated by forehead markings.',
        citation: 'Gray’s Anatomy neuroanatomy reference',
      },
    ],
    mythCheck: {
      popularMyth: '“Pressing between the eyebrows with kumkum activates the pineal gland and prevents memory loss.”',
      reality:
        'The pineal gland is deep inside the brain. A dab of sandalwood cools gently and signals welcome or devotion—no mystical gland claim is needed.',
      citation: 'Gray’s Anatomy — Epithalamus & Pineal body location',
    },
    livingStory: {
      quote:
        'When guests arrived in summer, offering cool chandan for the forehead was as natural as offering a glass of water.',
      elderName: 'Ananya Chatterjee',
      region: 'Kolkata, West Bengal',
    },
  },
  {
    id: 'surya-arghya',
    title: 'Offering Water to the Rising Sun',
    hindiTitle: 'सूर्य अर्घ्य',
    sanskritOrLocalTerm: 'Surya Arghya',
    category: 'Daily Ritual',
    shortSummary:
      'Pouring a slow stream of water from a copper vessel while facing the early morning sun.',
    then: {
      summary:
        'An early-morning gratitude ritual (Sandhyavandana) acknowledging the Sun (Savitr) as the source of life, warmth, and cosmic order (Rta).',
      citation: 'Rigveda 3.62.10 (Gayatri Mantra); Taittiriya Aranyaka 2.2',
    },
    now: {
      summary:
        'Practised daily on rooftops and balconies, and ceremonially on a grand scale during Chhath Puja and Makar Sankranti.',
      shiftNote: 'Often valued today as a quiet morning habit connecting people with daylight and fresh air.',
    },
    claims: [
      {
        id: 'surya-vedic',
        claim: 'Morning water-offering (arghya) is rooted in Vedic Sandhyavandana gratitude rites.',
        level: 'Supported',
        explanation:
          'Taittiriya Aranyaka and Smriti manuals document dawn water offerings accompanied by solar hymns.',
        citation: 'Taittiriya Aranyaka 2.2; Rigveda 3.62.10',
      },
      {
        id: 'surya-circadian',
        claim: 'Stepping into early morning sunlight supports circadian rhythm.',
        level: 'Supported',
        explanation:
          'Morning outdoor light exposure helps anchor human melatonin cycles and supports vitamin D synthesis.',
        citation: 'National Institute of General Medical Sciences circadian rhythm research',
      },
      {
        id: 'surya-cataract-prism',
        claim: '“Staring directly at the sun through falling water cures cataracts and eyesight.”',
        level: 'Unsupported',
        explanation:
          'Direct solar gazing risks permanent retinal burns (solar retinopathy) and does not reverse cataracts.',
        citation: 'American Academy of Ophthalmology guidance on solar retinopathy',
      },
    ],
    mythCheck: {
      popularMyth: '“Staring at the sun through a stream of water acts as a prism that repairs eyesight.”',
      reality:
        'Direct solar gazing can damage the retina. Keep your gaze soft and lowered toward the water stream; the genuine benefit is morning daylight and calm gratitude.',
      citation: 'Ophthalmology clinical guidance on UV/solar retinal injury',
    },
    livingStory: {
      quote:
        'Before phones existed, offering arghya was how my father greeted the morning sky before opening his shop.',
      elderName: 'Brijeshwar Prasad',
      region: 'Patna, Bihar',
    },
  },
];
