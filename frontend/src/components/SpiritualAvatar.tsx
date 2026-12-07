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
    labelEn: 'Lord Shiva & Nandi',
    labelHi: 'भगवान शिव और नंदी',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'vishnu-garuda',
    category: 'deities',
    labelEn: 'Lord Vishnu & Garuda',
    labelHi: 'भगवान विष्णु और गरुड़',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'durga-lion',
    category: 'deities',
    labelEn: 'Goddess Durga & Lion',
    labelHi: 'देवी दुर्गा और सिंह',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'ganesha-mushak',
    category: 'deities',
    labelEn: 'Lord Ganesha & Mushak',
    labelHi: 'भगवान गणेश और मूषक',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'krishna-cow',
    category: 'deities',
    labelEn: 'Lord Krishna & Calf',
    labelHi: 'भगवान कृष्ण और गौ-वत्स',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'saraswati-swan',
    category: 'deities',
    labelEn: 'Goddess Saraswati & Hamsa',
    labelHi: 'देवी सरस्वती और हंस',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'kartikeya-peacock',
    category: 'deities',
    labelEn: 'Lord Kartikeya & Peacock',
    labelHi: 'भगवान कार्तिकेय और मयूर',
    subtitleEn: '',
    subtitleHi: '',
  },
  {
    id: 'hanuman',
    category: 'deities',
    labelEn: 'Lord Hanuman',
    labelHi: 'भगवान हनुमान',
    subtitleEn: '',
    subtitleHi: '',
  },
];

const AVATAR_IMAGE_PATHS: Record<string, string> = {
  'woman-sadhika': '/images/avatars/woman-sadhika.jpg',
  'man-sadhaka': '/images/avatars/man-sadhaka.jpg',
  'woman-vidushi': '/images/avatars/woman-vidushi.jpg',
  'man-acharya': '/images/avatars/man-acharya.jpg',
  'shiva-nandi': '/images/avatars/shiva-nandi.jpg',
  'vishnu-garuda': '/images/avatars/vishnu-garuda.jpg',
  'durga-lion': '/images/avatars/durga-lion.jpg',
  'ganesha-mushak': '/images/avatars/ganesha-mushak.jpg',
  'krishna-cow': '/images/avatars/krishna-calf.jpg',
};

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
  const imageSrc = avatarId ? AVATAR_IMAGE_PATHS[avatarId] : undefined;
  if (imageSrc) {
    return (
      <img
        src={imageSrc}
        alt=""
        width={size}
        height={size}
        className={className}
        loading="lazy"
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          flexShrink: 0,
          display: 'block',
          border: '1.5px solid rgba(212, 175, 106, 0.55)',
          background: '#f5efe6',
        }}
        aria-hidden="true"
      />
    );
  }

  const initial = (fallbackName || 'R').trim().charAt(0).toUpperCase() || 'R';

  const renderArtwork = () => {
    switch (avatarId) {
      case 'saraswati-swan':
        return (
          <g>
            <defs>
              <linearGradient id="saraswatiSky" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F4B795" />
                <stop offset="42%" stopColor="#FCE7C2" />
                <stop offset="64%" stopColor="#8AA79D" />
                <stop offset="100%" stopColor="#2F7278" />
              </linearGradient>
              <radialGradient id="saraswatiSun" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFBE0" />
                <stop offset="65%" stopColor="#FBE68B" />
                <stop offset="100%" stopColor="#F5CA69" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="saraswatiSkin" cx="50%" cy="40%" r="55%">
                <stop offset="0%" stopColor="#FDE2CB" />
                <stop offset="78%" stopColor="#EDC19B" />
                <stop offset="100%" stopColor="#D39D73" />
              </radialGradient>
              <linearGradient id="goldCrown" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFE999" />
                <stop offset="55%" stopColor="#E3A93C" />
                <stop offset="100%" stopColor="#9C6919" />
              </linearGradient>
            </defs>
            <circle cx="100" cy="100" r="98" fill="url(#saraswatiSky)" />
            {/* Misty hills & sunlit horizon */}
            <path d="M4 96 Q44 64 90 92 Q142 58 196 92 L196 116 L4 116 Z" fill="#5D7D78" opacity="0.72" />
            <circle cx="100" cy="70" r="46" fill="url(#saraswatiSun)" />
            <circle cx="100" cy="100" r="93" stroke="#FAF0D4" strokeWidth="2" strokeOpacity="0.65" fill="none" />

            {/* Dark hair & white saree / crimson blouse */}
            <path d="M74 68 C70 96 72 114 78 124 L122 124 C128 114 130 96 126 68 Z" fill="#1B1015" />
            <path d="M52 152 C56 118 74 106 100 106 C126 106 144 118 148 152 Z" fill="#C93F2B" />
            {/* Ivory saree draped across chest + magenta sash */}
            <path d="M68 106 L136 146 L136 164 L56 158 Z" fill="#FCF8EF" stroke="#D9A33A" strokeWidth="2.5" />
            <path d="M62 152 Q100 166 138 152" stroke="#C93368" strokeWidth="5.5" fill="none" />
            <path d="M84 108 Q100 128 116 108" stroke="#F8E2A6" strokeWidth="3" fill="none" />

            {/* Upper hand holding white lotus */}
            <path d="M58 126 L44 96" stroke="#ECC098" strokeWidth="7" strokeLinecap="round" />
            <line x1="44" y1="78" x2="44" y2="104" stroke="#4D7E52" strokeWidth="2" />
            <ellipse cx="44" cy="76" rx="10" ry="6" fill="#FFFFFF" />
            <ellipse cx="38" cy="77" rx="5" ry="7" fill="#F8FAFC" transform="rotate(-24 38 77)" />
            <ellipse cx="50" cy="77" rx="5" ry="7" fill="#F8FAFC" transform="rotate(24 50 77)" />
            <circle cx="44" cy="76" r="2.5" fill="#F2C057" />

            {/* Face & Crown */}
            <ellipse cx="100" cy="74" rx="19" ry="22" fill="url(#saraswatiSkin)" />
            <path d="M81 68 C84 52 116 52 119 68 C110 58 90 58 81 68 Z" fill="#1B1015" />
            <path d="M80 56 L85 36 L93 43 L100 24 L107 43 L115 36 L120 56 Z" fill="url(#goldCrown)" stroke="#7A4E12" strokeWidth="1.3" />
            <circle cx="100" cy="46" r="3" fill="#B8293D" stroke="#FFE58F" strokeWidth="1" />
            <circle cx="100" cy="61" r="2.2" fill="#B8293D" />
            <path d="M86 69 Q91 65.5 96 68.5" stroke="#2D1B18" strokeWidth="1.4" fill="none" />
            <path d="M104 68.5 Q109 65.5 114 69" stroke="#2D1B18" strokeWidth="1.4" fill="none" />
            <circle cx="91" cy="73" r="2" fill="#2A171B" />
            <circle cx="109" cy="73" r="2" fill="#2A171B" />
            <path d="M94 85 Q100 89 106 85" stroke="#B24E42" strokeWidth="1.6" fill="none" strokeLinecap="round" />

            {/* Diagonal carved wooden Veena across torso */}
            <circle cx="52" cy="144" r="14" fill="#A65E26" stroke="#E5B95C" strokeWidth="2" />
            <line x1="58" y1="138" x2="152" y2="96" stroke="#5A2F13" strokeWidth="6.5" strokeLinecap="round" />
            <line x1="60" y1="137" x2="150" y2="96" stroke="#E6C275" strokeWidth="1.4" />
            <circle cx="154" cy="96" r="5" fill="#7D4118" />

            {/* Pink lotus throne & serene White Hamsa swan */}
            <ellipse cx="100" cy="172" rx="68" ry="18" fill="#F6C5D3" stroke="#D97C98" strokeWidth="1.4" />
            <ellipse cx="74" cy="170" rx="18" ry="12" fill="#FADCE5" />
            <ellipse cx="126" cy="170" rx="18" ry="12" fill="#FADCE5" />
            <ellipse cx="100" cy="168" rx="18" ry="14" fill="#FFF0F5" />
            <ellipse cx="64" cy="182" rx="22" ry="11" fill="#FFFFFF" stroke="#D9CFC1" strokeWidth="1.2" />
            <path d="M52 178 C49 162 56 151 64 152" stroke="#FFFFFF" strokeWidth="7.5" strokeLinecap="round" fill="none" />
            <circle cx="65" cy="153" r="5.5" fill="#FFFFFF" />
            <polygon points="69,152 78,154.5 69,156" fill="#E88D2A" />
            <circle cx="67" cy="152" r="1.2" fill="#1B1015" />
          </g>
        );

      case 'kartikeya-peacock':
        return (
          <g>
            <defs>
              <radialGradient id="peacockFanBg" cx="50%" cy="46%" r="58%">
                <stop offset="0%" stopColor="#9D7D2B" />
                <stop offset="55%" stopColor="#5D4A19" />
                <stop offset="100%" stopColor="#263B27" />
              </radialGradient>
              <radialGradient id="kartikeyaSkin" cx="50%" cy="40%" r="55%">
                <stop offset="0%" stopColor="#FAD2AA" />
                <stop offset="78%" stopColor="#E4A774" />
                <stop offset="100%" stopColor="#C17F4E" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="98" fill="url(#peacockFanBg)" />
            {/* Fanned peacock feather eye spots inspired by reference */}
            {[
              [42, 62],
              [62, 34],
              [138, 34],
              [158, 62],
              [34, 108],
              [166, 108],
              [46, 148],
              [154, 148],
            ].map(([fx, fy], idx) => (
              <g key={idx} opacity="0.92">
                <ellipse cx={fx} cy={fy} rx="16" ry="20" fill="#B59536" opacity="0.48" />
                <ellipse cx={fx} cy={fy} rx="11" ry="14" fill="#2A7D56" />
                <ellipse cx={fx} cy={fy} rx="7.5" ry="10" fill="#0E8C7F" />
                <circle cx={fx} cy={fy + 1} r="4.5" fill="#141E46" />
              </g>
            ))}
            <circle cx="100" cy="100" r="93" stroke="#E8CFA0" strokeWidth="2" strokeOpacity="0.65" fill="none" />

            {/* Golden Vel spear */}
            <line x1="68" y1="54" x2="94" y2="176" stroke="#E8B949" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M64 28 L55 56 Q67 62 76 53 Z" fill="#FFE084" stroke="#8C5815" strokeWidth="1.4" />

            {/* Yellow dhoti & crimson-pink silk shawl + lush flower garland */}
            <path d="M52 178 C58 144 82 134 114 134 C142 134 158 148 158 176 L110 186 Z" fill="#F2B830" stroke="#B56B15" strokeWidth="1.4" />
            <path d="M64 148 C68 110 86 98 108 98 C130 98 146 112 150 144 Z" fill="#E87A88" />
            <path d="M90 100 Q108 142 126 100" stroke="#FFF9EE" strokeWidth="7" strokeDasharray="4 3" fill="none" />
            <path d="M90 100 Q108 142 126 100" stroke="#C92A3E" strokeWidth="3.5" strokeDasharray="3 7" fill="none" />

            {/* Youthful Lord Kartikeya portrait */}
            <ellipse cx="108" cy="70" rx="19" ry="21" fill="url(#kartikeyaSkin)" />
            <path d="M89 65 C92 50 124 50 127 65 C118 56 98 56 89 65 Z" fill="#1B1015" />
            <path d="M88 54 L93 36 L101 42 L108 26 L115 42 L123 36 L128 54 Z" fill="#F5C656" stroke="#7A4E12" strokeWidth="1.3" />
            <circle cx="108" cy="59" r="2.2" fill="#C92A2A" />
            <path d="M95 66 Q100 63 105 65.5" stroke="#2D1B18" strokeWidth="1.5" fill="none" />
            <path d="M111 65.5 Q116 63 121 66" stroke="#2D1B18" strokeWidth="1.5" fill="none" />
            <circle cx="100" cy="70" r="2" fill="#2A171B" />
            <circle cx="116" cy="70" r="2" fill="#2A171B" />
            <path d="M103 80 Q108 83.5 113 80" stroke="#9B4A35" strokeWidth="1.6" fill="none" strokeLinecap="round" />

            {/* Deep Sapphire-Blue Peacock mount in foreground */}
            <ellipse cx="122" cy="176" rx="28" ry="20" fill="#12387A" />
            <path d="M124 176 C126 150 122 134 116 128" stroke="#184DA8" strokeWidth="14" strokeLinecap="round" fill="none" />
            <circle cx="116" cy="126" r="8.5" fill="#184DA8" />
            <polygon points="124,124 134,127.5 124,130" fill="#F2C057" />
            <circle cx="118" cy="125" r="1.4" fill="#FFFFFF" />
          </g>
        );

      case 'hanuman':
        return (
          <g>
            <defs>
              <radialGradient id="hanumanSunBg" cx="50%" cy="32%" r="65%">
                <stop offset="0%" stopColor="#FFFBE0" />
                <stop offset="40%" stopColor="#F5C452" />
                <stop offset="100%" stopColor="#9C5718" />
              </radialGradient>
              <radialGradient id="hanumanBody" cx="50%" cy="40%" r="60%">
                <stop offset="0%" stopColor="#B85334" />
                <stop offset="70%" stopColor="#8A341C" />
                <stop offset="100%" stopColor="#5C1F10" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="98" fill="url(#hanumanSunBg)" />
            {/* Sunburst rays behind head matching reference */}
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <line
                key={deg}
                x1="100"
                y1="62"
                x2={100 + Math.cos((deg * Math.PI) / 180) * 96}
                y2={62 + Math.sin((deg * Math.PI) / 180) * 96}
                stroke="#FFF7D4"
                strokeWidth="5"
                opacity="0.24"
              />
            ))}
            <circle cx="100" cy="100" r="93" stroke="#FFE5A8" strokeWidth="2" strokeOpacity="0.72" fill="none" />

            {/* Sweeping overhead tail arch with hanging golden temple bell */}
            <path
              d="M52 126 C26 86 44 26 98 24 C132 23 154 34 176 46"
              stroke="#B87A40"
              strokeWidth="6.5"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="144" cy="36" r="3.5" fill="#FFE084" />
            <polygon points="140,46 144,37 148,46" fill="#D99B30" />

            {/* Broad meditative shoulders, saffron silk & Rudraksha mala */}
            <path d="M24 192 C28 134 52 114 100 114 C148 114 172 134 176 192 Z" fill="url(#hanumanBody)" />
            <path d="M38 144 C56 120 74 114 78 132" stroke="#F5C042" strokeWidth="14" strokeLinecap="round" fill="none" opacity="0.88" />
            <path d="M162 144 C144 120 126 114 122 132" stroke="#F5C042" strokeWidth="14" strokeLinecap="round" fill="none" opacity="0.88" />
            <path d="M74 118 Q100 164 126 118" stroke="#3D1C12" strokeWidth="6" strokeDasharray="4 3" fill="none" />

            {/* Jata bun & flowing hair locks */}
            <path d="M72 82 C62 96 58 110 64 120 L136 120 C142 110 138 96 128 82 Z" fill="#593B2C" />
            <circle cx="100" cy="50" r="10" fill="#4A2E20" />
            <rect x="91" y="54" width="18" height="4" rx="2" fill="#E5B24C" />
            <path d="M108 55 Q134 48 156 58" stroke="#F5C452" strokeWidth="3" fill="none" opacity="0.8" />

            {/* Sculpted Face, Tilak & Calm Meditative Eyes */}
            <ellipse cx="100" cy="82" rx="20" ry="22" fill="#A9472B" />
            <path d="M81 84 Q100 116 119 84 L115 104 Q100 118 85 104 Z" fill="#7A5A4A" />
            <ellipse cx="100" cy="88" rx="11" ry="8" fill="#C96444" />
            <line x1="100" y1="68" x2="100" y2="79" stroke="#FDE2B8" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M87 77 Q92 74.5 96 77" stroke="#2D120A" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M104 77 Q108 74.5 113 77" stroke="#2D120A" strokeWidth="2" fill="none" strokeLinecap="round" />

            {/* Floating golden-white lotus petals */}
            <ellipse cx="48" cy="148" rx="6" ry="3" fill="#FFF2DF" opacity="0.85" transform="rotate(-25 48 148)" />
            <ellipse cx="152" cy="134" rx="6" ry="3" fill="#FFF2DF" opacity="0.85" transform="rotate(20 152 134)" />
            <ellipse cx="76" cy="166" rx="7" ry="3.5" fill="#FBE6C4" opacity="0.8" transform="rotate(-15 76 166)" />
          </g>
        );

      default:
        return (
          <g>
            <circle cx="100" cy="100" r="96" fill="#4A1D3F" />
            <circle cx="100" cy="100" r="88" stroke="#E8CFA0" strokeWidth="2.5" strokeOpacity="0.55" fill="none" />
            <text
              x="100"
              y="118"
              textAnchor="middle"
              fill="#FAF7F2"
              fontSize="76"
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
      viewBox="0 0 200 200"
      className={className}
      style={{ borderRadius: '50%', flexShrink: 0, display: 'block' }}
      aria-hidden="true"
    >
      {renderArtwork()}
    </svg>
  );
};
