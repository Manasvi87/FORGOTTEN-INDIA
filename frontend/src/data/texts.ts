export interface WordGloss {
  word: string;
  meaning: string;
  wordDevanagari?: string;
}

export interface VerseDivergence {
  note: string;
  verse: string;
  otherTelling: string;
  howItDiffers: string;
  source: string;
}

export interface VerseEntry {
  id: string;
  section?: string;
  verseNumber?: string;
  reference: string;
  transliteration: string;
  devanagari: string;
  wordMeanings: WordGloss[];
  lineMeaning: string;
  context: string;
  versionNote?: string;
  divergence?: VerseDivergence;
}

export interface TextCollection {
  id: string;
  name: string;
  eraNote: string;
  description: string;
  verses: VerseEntry[];
}

export const TEXT_COLLECTIONS: TextCollection[] = [
  {
    id: 'bhagavad-gita',
    name: 'Bhagavad Gita',
    eraNote: 'Mahabharata (Bhishma Parva)',
    description: 'Philosophical dialogue on duty, action, and clarity between Krishna and Arjuna.',
    verses: [
      {
        id: 'bg-2-47',
        section: 'Chapter 2',
        verseNumber: '2.47',
        reference: 'Bhagavad Gita 2.47',
        devanagari: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।',
        transliteration: 'karmaṇy evādhikāras te mā phaleṣu kadācana',
        wordMeanings: [
          { word: 'karmaṇi', meaning: 'in action' },
          { word: 'eva', meaning: 'only' },
          { word: 'adhikāraḥ', meaning: 'right / jurisdiction' },
          { word: 'te', meaning: 'your' },
          { word: 'mā', meaning: 'never' },
          { word: 'phaleṣu', meaning: 'in the results / fruits' },
          { word: 'kadācana', meaning: 'at any time' },
        ],
        lineMeaning: 'You have the right to act, but not to the results of your action.',
        context: 'Krishna’s advice to Arjuna on duty before the battle.',
        divergence: {
          note: 'Epic Dialogue vs. Later Vedantic Commentaries',
          verse: 'Bhagavad Gita 2.47 — karmaṇy evādhikāras te mā phaleṣu kadācana',
          otherTelling:
            'Adi Shankara’s Gita Bhashya (8th c. CE) & Ramanuja’s Gita Bhashya (11th c. CE)',
          howItDiffers:
            'Inside the Mahabharata battlefield setting, the verse tells Arjuna to act without anxiety over victory. Later classical commentators read the same line through distinct Vedantic systems: Shankara treats karma-yoga as preparation for renunciation (jnana), whereas Ramanuja treats active duty as lifelong devotion.',
          source:
            'Mahabharata (Bhishma Parva, BORI Critical Edition); S. Radhakrishnan, The Bhagavadgita (1948, 2.47)',
        },
      },
      {
        id: 'bg-2-48',
        section: 'Chapter 2',
        verseNumber: '2.48',
        reference: 'Bhagavad Gita 2.48',
        devanagari: 'योगस्थः कुरु कर्माणि सङ्गं त्यक्त्वा धनञ्जय ।',
        transliteration: 'yogasthaḥ kuru karmāṇi saṅgaṁ tyaktvā dhanañjaya',
        wordMeanings: [
          { word: 'yogasthaḥ', meaning: 'steadfast in equanimity' },
          { word: 'kuru', meaning: 'perform' },
          { word: 'karmāṇi', meaning: 'actions / duties' },
          { word: 'saṅgam', meaning: 'attachment' },
          { word: 'tyaktvā', meaning: 'letting go of' },
          { word: 'dhanañjaya', meaning: 'O Arjuna (winner of wealth)' },
        ],
        lineMeaning:
          'Steadfast in balance, perform your work without clinging anxiously to success or failure.',
        context:
          'Immediately follows 2.47, defining yoga here not as posture, but as evenness of mind (samatva).',
      },
    ],
  },
  {
    id: 'valmiki-ramayana',
    name: 'Valmiki Ramayana',
    eraNote: 'Original Sanskrit Ādikāvya',
    description:
      'We start from Valmiki’s original Sanskrit epic and explicitly label where later tellings differ.',
    verses: [
      {
        id: 'vr-1-1-1',
        section: 'Bala Kand',
        verseNumber: '1.1',
        reference: 'Valmiki Ramayana, Balakanda 1.1',
        devanagari: 'तपःस्वाध्यायनिरतं तपस्वी वाग्विदां वरम् ।',
        transliteration: 'tapaḥ-svādhyāya-nirataṁ tapasvī vāgvidāṁ varam',
        wordMeanings: [
          { word: 'tapaḥ', meaning: 'disciplined effort' },
          { word: 'svādhyāya', meaning: 'self-study / reflection' },
          { word: 'niratam', meaning: 'devoted to' },
          { word: 'vāgvidām', meaning: 'among masters of speech' },
          { word: 'varam', meaning: 'foremost' },
        ],
        lineMeaning:
          'Valmiki asked Narada—who was devoted to discipline, study, and eloquence—a single human question: who in this world lives with both courage and integrity?',
        context:
          'Opening line of the epic: Valmiki begins by asking about an exemplary human character, before composing Rama’s life story.',
        versionNote:
          'Valmiki vs. Later Tellings: In Valmiki’s original Sanskrit text, Rama is introduced primarily as an ideal human ruler (narottama); later vernacular tellings like Tulsidas’s Ramcharitmanas (16th c.) foreground Rama as explicitly divine from the outset and add episodes like the Lakshman Rekha.',
        divergence: {
          note: 'Original Sanskrit Epic vs. Later Vernacular Tellings',
          verse: 'Balakanda 1.1 — tapaḥ-svādhyāya-nirataṁ tapasvī vāgvidāṁ varam',
          otherTelling:
            'Tulsidas’s Ramcharitmanas (16th c. CE, Awadhi) & Kamban’s Ramavataram (12th c. CE)',
          howItDiffers:
            'Valmiki opens by asking Narada for an exemplary human ruler (narottama) living on earth with courage and truth, and contains no Lakshman Rekha scene. Later devotional tellings foreground Rama’s cosmic divinity from the very beginning and introduce episodes like the Lakshman Rekha.',
          source:
            'Valmiki Ramayana, Balakanda 1.1 (Baroda Critical Edition); A.K. Ramanujan, "Three Hundred Ramayanas" (1991)',
        },
      },
    ],
  },
  {
    id: 'upanishads',
    name: 'Upanishads',
    eraNote: 'Late Vedic Inquiry',
    description: 'Question-and-answer dialogues exploring truth, consciousness, and ethics.',
    verses: [
      {
        id: 'mu-3-1-6',
        reference: 'Mundaka Upanishad 3.1.6',
        devanagari: 'सत्यमेव जयते नानृतं सत्येन पन्था विततो देवयानः ।',
        transliteration: 'satyam eva jayate nānṛtaṁ satyena panthā vitato devayānaḥ',
        wordMeanings: [
          { word: 'satyam', meaning: 'truth / reality' },
          { word: 'eva', meaning: 'alone' },
          { word: 'jayate', meaning: 'triumphs' },
          { word: 'na', meaning: 'not' },
          { word: 'anṛtam', meaning: 'falsehood / disorder' },
        ],
        lineMeaning: 'Truth alone triumphs, not falsehood.',
        context:
          'Source of India’s national motto (Satyameva Jayate), inscribed beneath the Ashoka Lion Capital.',
      },
      {
        id: 'bu-1-3-28',
        reference: 'Brihadaranyaka Upanishad 1.3.28',
        devanagari: 'असतो मा सद्गमय । तमसो मा ज्योतिर्गमय ।',
        transliteration: 'asato mā sad gamaya, tamaso mā jyotir gamaya',
        wordMeanings: [
          { word: 'asataḥ', meaning: 'from the unreal / ungrounded' },
          { word: 'mā', meaning: 'me' },
          { word: 'sat', meaning: 'to truth / reality' },
          { word: 'gamaya', meaning: 'lead' },
          { word: 'tamasaḥ', meaning: 'from darkness / ignorance' },
          { word: 'jyotiḥ', meaning: 'to light / clarity' },
        ],
        lineMeaning: 'Lead me from the unreal to the real; lead me from darkness to light.',
        context:
          'One of the oldest Upanishadic prayers, sung in assemblies and schools across India.',
      },
    ],
  },
  {
    id: 'puranas',
    name: 'Puranas',
    eraNote: 'Classical Compendia',
    description: 'Story-rich encyclopedias of cosmology, regional shrines, ethics, and festivals.',
    verses: [
      {
        id: 'vp-2-3-1',
        reference: 'Vishnu Purana 2.3.1',
        devanagari: 'उत्तरं यत्समुद्रस्य हिमाद्रेश्चैव दक्षिणम् ।',
        transliteration: 'uttaraṁ yat samudrasya himādreś caiva dakṣiṇam',
        wordMeanings: [
          { word: 'uttaram', meaning: 'north of' },
          { word: 'samudrasya', meaning: 'the ocean' },
          { word: 'himādreḥ', meaning: 'of the Himalayas' },
          { word: 'dakṣiṇam', meaning: 'south of' },
        ],
        lineMeaning:
          'The land lying north of the ocean and south of the snowy Himalayas is called Bharata.',
        context:
          'Shows how ancient texts imagined the geography of Bhāratavarṣa long before modern borders.',
      },
    ],
  },
  {
    id: 'rigveda',
    name: 'Rigveda',
    eraNote: 'Earliest Vedic Hymns',
    description: '1,028 hymns of poetry, nature wonder, and philosophical questioning.',
    verses: [
      {
        id: 'rv-1-164-46',
        reference: 'Rigveda 1.164.46',
        devanagari: 'एकं सद्विप्रा बहुधा वदन्ति ।',
        transliteration: 'ekaṁ sad viprā bahudhā vadanti',
        wordMeanings: [
          { word: 'ekam', meaning: 'one' },
          { word: 'sat', meaning: 'truth / being' },
          { word: 'viprāḥ', meaning: 'the wise / poets' },
          { word: 'bahudhā', meaning: 'in many ways' },
          { word: 'vadanti', meaning: 'speak of it' },
        ],
        lineMeaning: 'Truth is one; the wise speak of it in many ways.',
        context:
          'A foundational Rigvedic statement of pluralism, often quoted in interfaith and philosophical discussions.',
      },
    ],
  },
  {
    id: 'yajurveda',
    name: 'Yajurveda',
    eraNote: 'Ritual Formulas & Peace Chants',
    description: 'Prose and verse mantras guiding public ceremonies and invocations of peace.',
    verses: [
      {
        id: 'yv-36-17',
        reference: 'Shukla Yajurveda 36.17 (Shanti Mantra)',
        devanagari: 'द्यौः शान्तिरन्तरिक्षं शान्तिः पृथिवी शान्तिरापः शान्तिः ।',
        transliteration: 'dyauḥ śāntir antarikṣaṁ śāntiḥ pṛthivī śāntir āpaḥ śāntiḥ',
        wordMeanings: [
          { word: 'dyauḥ', meaning: 'sky / heavens' },
          { word: 'antarikṣam', meaning: 'atmosphere' },
          { word: 'pṛthivī', meaning: 'earth' },
          { word: 'āpaḥ', meaning: 'waters' },
          { word: 'śāntiḥ', meaning: 'peace / harmony' },
        ],
        lineMeaning: 'May there be peace in the sky, the atmosphere, the earth, and the waters.',
        context:
          'Invokes ecological harmony across sky, air, soil, and water at the end of rituals.',
      },
    ],
  },
  {
    id: 'samaveda',
    name: 'Samaveda',
    eraNote: 'Veda of Melodies',
    description: 'Chanted hymns whose melodic scales shaped Indian classical music.',
    verses: [
      {
        id: 'sv-1-1',
        reference: 'Samaveda 1.1 (Agne Āyāhi)',
        devanagari: 'अग्न आ याहि वीतये गृणानो हव्यदातये ।',
        transliteration: 'agna ā yāhi vītaye gṛṇāno havyadātaye',
        wordMeanings: [
          { word: 'agne', meaning: 'O Agni (sacred fire)' },
          { word: 'ā yāhi', meaning: 'come forth' },
          { word: 'vītaye', meaning: 'for celebration / offering' },
          { word: 'gṛṇānaḥ', meaning: 'praised in song' },
        ],
        lineMeaning: 'O Agni, praised in song, come forth to receive our offering.',
        context:
          'Demonstrates how Rigvedic lyrics were set to structured musical notes (sāman) in the Samaveda.',
      },
    ],
  },
  {
    id: 'atharvaveda',
    name: 'Atharvaveda',
    eraNote: 'Everyday Life, Healing & Earth Hymn',
    description: 'Hymns of daily life, community harmony, medicine, and the famous Hymn to Earth.',
    verses: [
      {
        id: 'av-12-1-12',
        reference: 'Atharvaveda 12.1.12 (Prithvi Sukta)',
        devanagari: 'माता भूमिः पुत्रो अहं पृथिव्याः ।',
        transliteration: 'mātā bhūmiḥ putro ahaṁ pṛthivyāḥ',
        wordMeanings: [
          { word: 'mātā', meaning: 'mother' },
          { word: 'bhūmiḥ', meaning: 'the earth' },
          { word: 'putraḥ', meaning: 'child / son' },
          { word: 'aham', meaning: 'I' },
          { word: 'pṛthivyāḥ', meaning: 'of the Earth' },
        ],
        lineMeaning: 'The Earth is my mother, and I am her child.',
        context:
          'Part of the 63-verse Prithvi Sukta celebrating soil, rivers, forests, and human stewardship.',
      },
    ],
  },
];
