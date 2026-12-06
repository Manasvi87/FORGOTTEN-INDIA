import React from 'react';

export type SpiritualAvatarCategory = 'traditional' | 'deities';

export interface SpiritualAvatarOption {
  id: string;
  category: SpiritualAvatarCategory;
  labelEn: string;
  labelHi: string;
  subtitleEn: string;
  subtitleHi: string;
}

export const SPIRITUAL_AVATARS: SpiritualAvatarOption[] = [
  {
    id: 'woman-sadhika',
    category: 'traditional',
    labelEn: 'Sadhika',
    labelHi: 'साधिका',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'man-sadhaka',
    category: 'traditional',
    labelEn: 'Sadhaka',
    labelHi: 'साधक',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'woman-vidushi',
    category: 'traditional',
    labelEn: 'Vidushi',
    labelHi: 'विदुषी',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'man-acharya',
    category: 'traditional',
    labelEn: 'Acharya',
    labelHi: 'आचार्य',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'shiva-nandi',
    category: 'deities',
    labelEn: 'Shri Shiva & Nandi',
    labelHi: 'श्री शिव और नंदी',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'vishnu-garuda',
    category: 'deities',
    labelEn: 'Shri Vishnu & Garuda',
    labelHi: 'श्री विष्णु और गरुड़',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'durga-lion',
    category: 'deities',
    labelEn: 'Shri Devi Durga & Lion',
    labelHi: 'श्री देवी दुर्गा और सिंह',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'ganesha-mushak',
    category: 'deities',
    labelEn: 'Shri Ganesha & Mushak',
    labelHi: 'श्री गणेश और मूषक',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'krishna-cow',
    category: 'deities',
    labelEn: 'Shri Krishna & Calf',
    labelHi: 'श्री कृष्ण और गौ-वत्स',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'saraswati-swan',
    category: 'deities',
    labelEn: 'Shri Saraswati & Hamsa',
    labelHi: 'श्री सरस्वती और हंस',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'kartikeya-peacock',
    category: 'deities',
    labelEn: 'Shri Kartikeya & Peacock',
    labelHi: 'श्री कार्तिकेय और मयूर',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'hanuman',
    category: 'deities',
    labelEn: 'Shri Hanuman',
    labelHi: 'श्री हनुमान',
    subtitleEn: '',
    subtitleHi: '',
  },
];

interface SpiritualAvatarProps {
  avatarId?: string | null;
  fallbackName?: string;
  size?: number;
  className?: string;
}

export const SpiritualAvatar: React.FC<SpiritualAvatarProps> = ({
  avatarId,
  fallbackName = 'R',
  size = 44,
  className = '',
}) => {
  const initial = (fallbackName || 'R').trim().charAt(0).toUpperCase() || 'R';

  const renderArtwork = () => {
    switch (avatarId) {
      case 'woman-sadhika':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#4A1D3F" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.6" />
            {/* Hair & lotus clip */}
            <ellipse cx="50" cy="36" rx="18" ry="19" fill="#1D1219" />
            <circle cx="34" cy="27" r="4.5" fill="#F29E56" />
            {/* Sari drape */}
            <path d="M16 94 C20 69 34 62 50 62 C66 62 80 69 84 94 Z" fill="#B83B5E" />
            <path d="M22 94 C30 70 46 66 74 75 L78 94 Z" fill="#E8A94D" fillOpacity="0.88" />
            {/* Face & bindi */}
            <ellipse cx="50" cy="43" rx="14" ry="15.5" fill="#E8B388" />
            <path d="M36 37 C38 26 62 26 64 37 C58 31 42 31 36 37 Z" fill="#1D1219" />
            <circle cx="50" cy="37" r="2.2" fill="#C92A2A" />
            <circle cx="44" cy="43" r="1.6" fill="#1D1219" />
            <circle cx="56" cy="43" r="1.6" fill="#1D1219" />
            <path d="M46 49 Q50 52 54 49" stroke="#8C4A32" strokeWidth="1.6" strokeLinecap="round" fill="none" />
            {/* Small glowing diya */}
            <ellipse cx="73" cy="80" rx="8" ry="3.5" fill="#B8893B" />
            <path d="M73 67 C76 71 76.5 75 73 77 C69.5 75 70 71 73 67 Z" fill="#FFD166" />
          </g>
        );

      case 'man-sadhaka':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#1D5C57" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.6" />
            {/* Hair */}
            <path d="M34 38 C34 22 66 22 66 38 Z" fill="#211717" />
            {/* Kurta & saffron angavastram */}
            <path d="M16 94 C20 68 34 62 50 62 C66 62 80 68 84 94 Z" fill="#FAF4E8" />
            <path d="M24 94 L42 63 L55 64 L36 94 Z" fill="#D46B1E" />
            <path d="M44 63 Q50 74 56 63" stroke="#8C5A2B" strokeWidth="2.2" strokeDasharray="2 2.5" fill="none" />
            {/* Face & vertical tilak */}
            <ellipse cx="50" cy="43" rx="14" ry="15.5" fill="#DFAA7E" />
            <path d="M36 35 C42 29 58 29 64 35 C62 24 38 24 36 35 Z" fill="#211717" />
            <path d="M48 33 L48 39 M52 33 L52 39 M48 39 Q50 41 52 39" stroke="#FAF7F2" strokeWidth="1.4" fill="none" />
            <line x1="50" y1="34" x2="50" y2="39" stroke="#C92A2A" strokeWidth="1.4" />
            <circle cx="44" cy="43" r="1.6" fill="#1D1219" />
            <circle cx="56" cy="43" r="1.6" fill="#1D1219" />
            <path d="M46 49 Q50 52 54 49" stroke="#7A3E28" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          </g>
        );

      case 'woman-vidushi':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#1A2F4F" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.6" />
            <ellipse cx="50" cy="36" rx="18" ry="18" fill="#1B1317" />
            {/* Jasmine gajra arc */}
            <path d="M35 28 Q50 20 65 28" stroke="#FAF7F2" strokeWidth="3.5" strokeDasharray="3 2" strokeLinecap="round" fill="none" />
            <path d="M16 94 C20 69 34 62 50 62 C66 62 80 69 84 94 Z" fill="#1D6E68" />
            <path d="M18 94 C34 66 56 64 78 94 Z" fill="#D8B36A" fillOpacity="0.85" />
            <ellipse cx="50" cy="43" rx="13.5" ry="15" fill="#EBB990" />
            <path d="M37 36 C42 29 58 29 63 36 C61 25 39 25 37 36 Z" fill="#1B1317" />
            <circle cx="50" cy="37" r="2" fill="#8B1E3F" />
            <circle cx="44" cy="43" r="1.6" fill="#1D1219" />
            <circle cx="56" cy="43" r="1.6" fill="#1D1219" />
            <path d="M46 49 Q50 51.5 54 49" stroke="#8C4A32" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            {/* Palm-leaf manuscript */}
            <rect x="27" y="74" width="30" height="10" rx="2.5" fill="#F5E5C0" stroke="#7A5226" strokeWidth="1.3" />
            <line x1="32" y1="79" x2="52" y2="79" stroke="#7A5226" strokeWidth="1.1" />
          </g>
        );

      case 'man-acharya':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#5E3A1E" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.6" />
            {/* Hair topknot */}
            <circle cx="50" cy="21" r="6.5" fill="#2A1F1D" />
            <path d="M16 94 C20 68 34 62 50 62 C66 62 80 68 84 94 Z" fill="#D97A2B" />
            <path d="M30 94 L46 63 L56 64 L40 94 Z" fill="#FAF0DA" fillOpacity="0.9" />
            {/* Face & calm beard */}
            <ellipse cx="50" cy="42" rx="13.5" ry="15" fill="#DFAA7E" />
            <path d="M37 36 C41 27 59 27 63 36 C61 25 39 25 37 36 Z" fill="#2A1F1D" />
            <path d="M38 46 Q50 62 62 46 L59 54 Q50 60 41 54 Z" fill="#D9D3C7" />
            <line x1="45" y1="35" x2="55" y2="35" stroke="#FAF7F2" strokeWidth="1.5" />
            <line x1="46" y1="37.5" x2="54" y2="37.5" stroke="#FAF7F2" strokeWidth="1.3" />
            <circle cx="44" cy="42" r="1.5" fill="#1D1219" />
            <circle cx="56" cy="42" r="1.5" fill="#1D1219" />
            {/* Scroll */}
            <rect x="61" y="72" width="18" height="12" rx="3" fill="#F5E5C0" stroke="#6E4720" strokeWidth="1.2" />
          </g>
        );

      case 'shiva-nandi':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#2E1C47" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.65" />
            {/* Trishul */}
            <path d="M22 25 V52 M16 26 C16 34 28 34 28 26 M22 52 V70" stroke="#E8CFA0" strokeWidth="2.1" strokeLinecap="round" fill="none" />
            {/* Shiva jata & crescent */}
            <circle cx="44" cy="23" r="7.5" fill="#1B1325" />
            <path d="M48 19 A5 5 0 1 0 53 25 A4 4 0 1 1 48 19 Z" fill="#FFF3C4" />
            <path d="M20 94 C24 70 36 62 47 62 C58 62 68 70 72 94 Z" fill="#D98A43" />
            <ellipse cx="45" cy="43" rx="13" ry="14.5" fill="#A9C8DF" />
            <path d="M32 37 C35 26 55 26 58 37 C53 31 37 31 32 37 Z" fill="#1B1325" />
            {/* Tripundra */}
            <line x1="40" y1="36" x2="50" y2="36" stroke="#FFFFFF" strokeWidth="1.4" />
            <line x1="40.5" y1="38.5" x2="49.5" y2="38.5" stroke="#FFFFFF" strokeWidth="1.4" />
            <circle cx="40.5" cy="43" r="1.5" fill="#1B1325" />
            <circle cx="49.5" cy="43" r="1.5" fill="#1B1325" />
            {/* Sacred Nandi Bull companion on right */}
            <ellipse cx="73" cy="79" rx="14" ry="11" fill="#F6F2EA" />
            <circle cx="71" cy="66" r="8.5" fill="#FAF7F2" stroke="#D5CBBE" strokeWidth="1" />
            <path d="M64 60 Q61 53 66 56 M78 60 Q81 53 76 56" stroke="#C89D54" strokeWidth="2" strokeLinecap="round" fill="none" />
            <circle cx="68" cy="65" r="1.3" fill="#2A1F1D" />
            <circle cx="74" cy="65" r="1.3" fill="#2A1F1D" />
            <ellipse cx="71" cy="70" rx="4" ry="2.6" fill="#E8C2B8" />
          </g>
        );

      case 'vishnu-garuda':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#15445A" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.65" />
            {/* Gold Crown */}
            <path d="M35 31 L38 17 L44 23 L50 14 L56 23 L62 17 L65 31 Z" fill="#E8B949" stroke="#7A5218" strokeWidth="1" />
            <path d="M18 94 C22 70 35 63 48 63 C61 63 72 70 76 94 Z" fill="#E5A93B" />
            <ellipse cx="47" cy="45" rx="13" ry="14" fill="#8FB8D9" />
            <path d="M44 36 L47 42 L50 36" stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
            <circle cx="42" cy="45" r="1.5" fill="#102533" />
            <circle cx="52" cy="45" r="1.5" fill="#102533" />
            {/* White Shankha */}
            <ellipse cx="24" cy="77" rx="7" ry="5" fill="#FAF7F2" transform="rotate(-20 24 77)" />
            {/* Golden Garuda companion */}
            <path d="M63 75 C72 60 88 64 89 77 C83 78 76 80 73 86 Z" fill="#D9822B" />
            <circle cx="74" cy="67" r="7" fill="#F5E6CE" />
            <path d="M79 67 L86 69 L79 71 Z" fill="#E8A938" />
            <circle cx="75.5" cy="66" r="1.3" fill="#1D1219" />
          </g>
        );

      case 'durga-lion':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#781F2D" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.65" />
            {/* Crown */}
            <path d="M35 30 L40 16 L47 21 L54 16 L59 30 Z" fill="#F2C057" />
            <ellipse cx="47" cy="43" rx="16" ry="17" fill="#1D1219" />
            <path d="M18 94 C22 69 34 62 47 62 C60 62 72 69 76 94 Z" fill="#C92A3E" />
            <ellipse cx="47" cy="43" rx="13" ry="14" fill="#F2C49B" />
            <path d="M34 37 C38 28 56 28 60 37 C54 31 40 31 34 37 Z" fill="#1D1219" />
            <circle cx="47" cy="36.5" r="2.1" fill="#C92A2A" />
            <circle cx="42" cy="43" r="1.5" fill="#1D1219" />
            <circle cx="52" cy="43" r="1.5" fill="#1D1219" />
            {/* Noble Lion (Simha) companion */}
            <circle cx="73" cy="69" r="11.5" fill="#B5651D" />
            <circle cx="73" cy="69" r="7.5" fill="#EAA855" />
            <circle cx="70" cy="67" r="1.2" fill="#2A1A10" />
            <circle cx="76" cy="67" r="1.2" fill="#2A1A10" />
            <polygon points="73,70 71,72.5 75,72.5" fill="#5E3015" />
            <ellipse cx="73" cy="84" rx="11" ry="8" fill="#EAA855" />
          </g>
        );

      case 'ganesha-mushak':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#5A213F" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.65" />
            {/* Lotus crown */}
            <path d="M37 29 L42 15 L48 22 L54 15 L59 29 Z" fill="#E8B949" />
            {/* Big ears */}
            <ellipse cx="29" cy="44" rx="9" ry="12" fill="#E3976B" />
            <ellipse cx="67" cy="44" rx="9" ry="12" fill="#E3976B" />
            <path d="M20 94 C23 70 35 63 48 63 C61 63 72 70 75 94 Z" fill="#E07A2F" />
            <circle cx="48" cy="43" r="14" fill="#F2AC80" />
            {/* Tilak */}
            <line x1="44" y1="36" x2="52" y2="36" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="48" cy="36" r="1.8" fill="#C92A2A" />
            <circle cx="42" cy="41" r="1.6" fill="#1D1219" />
            <circle cx="54" cy="41" r="1.6" fill="#1D1219" />
            {/* Curved trunk */}
            <path d="M48 44 Q49 55 56 54" stroke="#F2AC80" strokeWidth="5.5" strokeLinecap="round" fill="none" />
            {/* Cute Mushak (mouse) companion */}
            <circle cx="73" cy="73" r="5" fill="#9E9893" />
            <circle cx="81" cy="73" r="4.5" fill="#9E9893" />
            <ellipse cx="77" cy="83" rx="9" ry="6.5" fill="#B5B0AA" />
            <circle cx="77" cy="78" r="1.3" fill="#1D1219" />
            <circle cx="83" cy="83" r="3" fill="#F2C057" />
          </g>
        );

      case 'krishna-cow':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#17385C" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.65" />
            {/* Peacock feather */}
            <ellipse cx="52" cy="18" rx="6" ry="8" fill="#2E9D78" transform="rotate(14 52 18)" />
            <circle cx="52" cy="17" r="3" fill="#1D4E89" />
            <circle cx="52" cy="17" r="1.3" fill="#F2C057" />
            {/* Dhoti & pitambara */}
            <path d="M18 94 C22 70 35 63 48 63 C61 63 72 70 76 94 Z" fill="#F2C057" />
            <ellipse cx="47" cy="44" rx="13" ry="14" fill="#6DA4D9" />
            <path d="M34 38 C37 26 57 26 60 38 C54 31 40 31 34 38 Z" fill="#151520" />
            <circle cx="42" cy="43" r="1.5" fill="#101828" />
            <circle cx="52" cy="43" r="1.5" fill="#101828" />
            {/* Bansuri flute */}
            <line x1="25" y1="60" x2="62" y2="54" stroke="#D99B43" strokeWidth="3.2" strokeLinecap="round" />
            {/* Gentle White Kamadhenu Calf */}
            <ellipse cx="74" cy="82" rx="12" ry="8" fill="#FAF7F2" />
            <circle cx="74" cy="69" r="7.5" fill="#FFFFFF" />
            <ellipse cx="66" cy="69" rx="3" ry="1.8" fill="#EAE2D6" />
            <ellipse cx="82" cy="69" rx="3" ry="1.8" fill="#EAE2D6" />
            <circle cx="71.5" cy="68" r="1.2" fill="#1D1219" />
            <circle cx="76.5" cy="68" r="1.2" fill="#1D1219" />
            <ellipse cx="74" cy="72" rx="3.2" ry="2" fill="#F4C7C3" />
          </g>
        );

      case 'saraswati-swan':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#7D5E29" />
            <circle cx="50" cy="50" r="44" stroke="#FAF2DF" strokeWidth="1.5" strokeOpacity="0.65" />
            <path d="M35 30 L40 16 L47 21 L54 16 L59 30 Z" fill="#F5D37E" />
            <path d="M18 94 C22 70 35 63 48 63 C61 63 72 70 76 94 Z" fill="#FAF7F2" />
            <ellipse cx="47" cy="43" rx="13" ry="14" fill="#F4CAA4" />
            <path d="M34 37 C38 27 56 27 60 37 C54 31 40 31 34 37 Z" fill="#1D1219" />
            <circle cx="47" cy="36.5" r="1.9" fill="#8B1E3F" />
            <circle cx="42" cy="43" r="1.5" fill="#1D1219" />
            <circle cx="52" cy="43" r="1.5" fill="#1D1219" />
            {/* Veena stem across left */}
            <circle cx="24" cy="79" r="6" fill="#C97F36" />
            <line x1="27" y1="75" x2="54" y2="57" stroke="#A65E1E" strokeWidth="2.6" strokeLinecap="round" />
            {/* Serene Hamsa Swan companion */}
            <ellipse cx="76" cy="83" rx="11" ry="6.5" fill="#FFFFFF" />
            <path d="M69 80 Q68 68 74 66" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" fill="none" />
            <circle cx="75" cy="65.5" r="3.5" fill="#FFFFFF" />
            <polygon points="78,65 83,66.5 78,67.5" fill="#E88D2A" />
          </g>
        );

      case 'kartikeya-peacock':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#195248" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.65" />
            {/* Vel spear */}
            <line x1="22" y1="28" x2="22" y2="80" stroke="#F2C057" strokeWidth="2" />
            <polygon points="22,16 17,29 27,29" fill="#F2C057" />
            <path d="M36 30 L41 17 L47 22 L53 17 L58 30 Z" fill="#E8B949" />
            <path d="M20 94 C24 70 36 63 47 63 C58 63 68 70 72 94 Z" fill="#C75126" />
            <ellipse cx="47" cy="43" rx="12.5" ry="14" fill="#EDBA8D" />
            <path d="M35 37 C39 27 55 27 59 37 C53 31 41 31 35 37 Z" fill="#1D1219" />
            <circle cx="42.5" cy="43" r="1.5" fill="#1D1219" />
            <circle cx="51.5" cy="43" r="1.5" fill="#1D1219" />
            {/* Radiant Mayura Peacock companion */}
            <circle cx="76" cy="79" r="13" fill="#237D69" />
            <circle cx="70" cy="72" r="2.2" fill="#F2C057" />
            <circle cx="77" cy="69" r="2.2" fill="#F2C057" />
            <circle cx="84" cy="74" r="2.2" fill="#F2C057" />
            <path d="M74 87 Q73 76 76 74" stroke="#1E5EA8" strokeWidth="4.2" strokeLinecap="round" fill="none" />
            <circle cx="76" cy="73" r="3.2" fill="#1E5EA8" />
            <polygon points="79,72.5 83,74 79,75" fill="#F2C057" />
          </g>
        );

      case 'hanuman':
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#B54918" />
            <circle cx="50" cy="50" r="44" stroke="#FFE0A3" strokeWidth="1.5" strokeOpacity="0.65" />
            {/* Crown */}
            <path d="M37 29 L41 15 L50 20 L59 15 L63 29 Z" fill="#F5C451" />
            {/* Golden Gada beside */}
            <line x1="77" y1="36" x2="77" y2="80" stroke="#F5C451" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="77" cy="36" r="7.5" fill="#F5C451" stroke="#8C5314" strokeWidth="1.2" />
            <path d="M18 94 C22 69 35 62 50 62 C65 62 76 69 80 94 Z" fill="#E87722" />
            <circle cx="50" cy="44" r="15" fill="#DFAA7B" />
            <ellipse cx="50" cy="49" rx="10" ry="7" fill="#F0C7A0" />
            <circle cx="44" cy="41" r="1.6" fill="#1D1219" />
            <circle cx="56" cy="41" r="1.6" fill="#1D1219" />
            <line x1="50" y1="32" x2="50" y2="39" stroke="#C92A2A" strokeWidth="2" />
            <path d="M45 50 Q50 53 55 50" stroke="#6E3B23" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          </g>
        );

      default:
        return (
          <g>
            <circle cx="50" cy="50" r="48" fill="#4A1D3F" />
            <circle cx="50" cy="50" r="44" stroke="#E8CFA0" strokeWidth="1.5" strokeOpacity="0.55" />
            <text
              x="50"
              y="59"
              textAnchor="middle"
              fill="#FAF7F2"
              fontSize="38"
              fontWeight="700"
              fontFamily="Georgia, serif"
            >
              {initial}
            </text>
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      style={{ borderRadius: '50%', flexShrink: 0, display: 'block' }}
      aria-hidden="true"
    >
      {renderArtwork()}
    </svg>
  );
};
