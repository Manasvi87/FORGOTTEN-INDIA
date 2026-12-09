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
  'saraswati-swan': '/images/avatars/saraswati-hamsa.jpg',
  'kartikeya-peacock': '/images/avatars/kartikeya-peacock.jpg',
  hanuman: '/images/avatars/hanuman-rama.jpg',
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
        decoding="async"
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

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className={className}
      style={{ borderRadius: '50%', flexShrink: 0, display: 'block' }}
      aria-hidden="true"
    >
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
    </svg>
  );
};
