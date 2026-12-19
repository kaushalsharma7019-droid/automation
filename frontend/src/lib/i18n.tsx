import React, { createContext, useContext, useState } from 'react';

export type Lang = 'en' | 'hi';

const DICT: Record<Lang, Record<string, string>> = {
  en: {
    'brand.tagline': 'Discover Your Voice. Create Your Content. Build Your Audience.',
    'nav.home': 'Home',
    'nav.explore': 'Explore',
    'nav.create': 'Create',
    'nav.myContent': 'My Content',
    'nav.mentor': 'AI Mentor',
    'nav.ideas': 'Ideas',
    'nav.scripts': 'Scripts',
    'nav.videoStudio': 'Video Studio',
    'nav.brandStudio': 'Brand Studio',
    'nav.projects': 'Projects',
    'nav.calendar': 'Calendar',
    'nav.analytics': 'Analytics',
    'nav.socialAccounts': 'Social Accounts',
    'nav.settings': 'Settings',
    'nav.onboarding': 'Creator Profile',
    'action.signOut': 'Sign out',
    'action.search': 'Search projects, scripts, niches…',
    'action.create': 'Create',
    'home.welcome': 'Welcome back',
    'home.nextAction': 'Recommended next step',
    'home.goals': 'Current goals',
    'home.recentProjects': 'Recent projects',
    'home.calendar': 'Content calendar',
    'home.progress': 'Creation progress',
    'home.recommendations': 'Tailored suggestions',
    'home.mentorCta': 'Ask AI Mentor',
  },
  hi: {
    'brand.tagline': 'अपनी आवाज़ खोजें। अपना कंटेंट बनाएं। अपना ऑडियंस बनाएं।',
    'nav.home': 'होम',
    'nav.explore': 'खोजें',
    'nav.create': 'बनाएं',
    'nav.myContent': 'मेरा कंटेंट',
    'nav.mentor': 'AI मेंटर',
    'nav.ideas': 'आइडियाज़',
    'nav.scripts': 'स्क्रिप्ट्स',
    'nav.videoStudio': 'वीडियो स्टूडियो',
    'nav.brandStudio': 'ब्रांड स्टूडियो',
    'nav.projects': 'प्रोजेक्ट्स',
    'nav.calendar': 'कैलेंडर',
    'nav.analytics': 'एनालिटिक्स',
    'nav.socialAccounts': 'सोशल अकाउंट्स',
    'nav.settings': 'सेटिंग्स',
    'nav.onboarding': 'क्रिएटर प्रोफ़ाइल',
    'action.signOut': 'साइन आउट',
    'action.search': 'प्रोजेक्ट्स, स्क्रिप्ट्स, विषय खोजें…',
    'action.create': 'नया बनाएं',
    'home.welcome': 'वापसी पर स्वागत है',
    'home.nextAction': 'सुझाया गया अगला कदम',
    'home.goals': 'वर्तमान लक्ष्य',
    'home.recentProjects': 'हाल के प्रोजेक्ट्स',
    'home.calendar': 'कंटेंट कैलेंडर',
    'home.progress': 'निर्माण प्रगति',
    'home.recommendations': 'आपके लिए सुझाव',
    'home.mentorCta': 'AI मेंटर से पूछें',
  },
};

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nCtx>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('creatorpilot_lang');
    return saved === 'hi' ? 'hi' : 'en';
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('creatorpilot_lang', l);
    document.documentElement.lang = l;
  };

  const t = (key: string) => DICT[lang][key] || DICT.en[key] || key;

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
