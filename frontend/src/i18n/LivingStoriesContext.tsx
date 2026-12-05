import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, communityApi } from '../api/client';
import { useAuth } from './AuthContext';
import { useSiteLanguage } from './LanguageContext';

export interface UserLivingStory {
  id: string;
  traditionId: string;
  quote: string;
  elderName: string;
  region: string;
  submittedBy?: string;
  createdAt: string;
}

interface LivingStoriesContextValue {
  stories: UserLivingStory[];
  refreshStories: () => Promise<void>;
  addStory: (input: {
    traditionId: string;
    quote: string;
    elderName: string;
    region: string;
  }) => Promise<{ status: 'approved' | 'pending'; message: string }>;
}

const LivingStoriesContext = createContext<LivingStoriesContextValue | undefined>(undefined);

export const LivingStoriesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang } = useSiteLanguage();
  const { token } = useAuth();
  const [stories, setStories] = useState<UserLivingStory[]>([]);

  const refreshStories = useCallback(async () => {
    try {
      const res = await communityApi.getStories(lang);
      setStories(
        res.results.map((item) => ({
          id: item.id,
          traditionId: item.traditionId,
          quote: item.quote,
          elderName: item.elderName,
          region: item.region,
          submittedBy: item.submittedBy || undefined,
          createdAt: item.createdAt,
        }))
      );
    } catch {
      // Leave existing stories unchanged if backend is offline
    }
  }, [lang]);

  useEffect(() => {
    void refreshStories();
  }, [refreshStories]);

  const addStory = async (input: {
    traditionId: string;
    quote: string;
    elderName: string;
    region: string;
  }): Promise<{ status: 'approved' | 'pending'; message: string }> => {
    if (!token) {
      throw new ApiError(
        lang === 'hi'
          ? 'कहानी भेजने के लिए कृपया पहले लॉगिन करें।'
          : 'Please sign in first to submit an elder story for review.',
        401
      );
    }

    const res = await communityApi.submitStory(token, lang, {
      tradition_id: input.traditionId,
      elder_name: input.elderName.trim(),
      region: input.region.trim(),
      quote: input.quote.trim(),
    });

    return {
      status: 'pending',
      message: res.detail,
    };
  };

  return (
    <LivingStoriesContext.Provider value={{ stories, refreshStories, addStory }}>
      {children}
    </LivingStoriesContext.Provider>
  );
};

export function useLivingStories(): LivingStoriesContextValue {
  const ctx = useContext(LivingStoriesContext);
  if (!ctx) {
    throw new Error('useLivingStories must be used within a LivingStoriesProvider');
  }
  return ctx;
}
