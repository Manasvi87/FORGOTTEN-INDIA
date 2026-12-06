import { SiteLanguage } from './LanguageContext';

export const UI_STRINGS: Record<
  SiteLanguage,
  {
    brandName: string;
    nav: {
      traditions: string;
      texts: string;
      askGuide: string;
      todaysDebate: string;
      login: string;
      logout: string;
    };
    searchPlaceholder: string;
    searchPlaceholderLong: string;
    footerTagline: string;
    footerSourceNote: string;
    footerDirectory: {
      col1Title: string;
      col1Sub: string;
      col1Dev1: string;
      col1Dev2: string;
      col1Dev3: string;
      col2Heading: string;
      col2Mission: string;
      col2Methodology: string;
      col2LivingStories: string;
      col2Traditions: string;
      col3Heading: string;
      col3Gita: string;
      col3Ramayana: string;
      col3Upanishads: string;
      col3Vedas: string;
      col4Heading: string;
      col4Guide: string;
      col4Debate: string;
      col4SubHeading: string;
      col4Login: string;
      col4Search: string;
      col5Heading: string;
      col5EvidencePolicy: string;
      col5Translation: string;
      col5GeetaPressNote: string;
      col5LicenseNote: string;
      col5BadgeTitle: string;
      col5BadgeSub: string;
    };
    evidence: {
      supported: string;
      uncertain: string;
      unsupported: string;
      debunkedClaim: string;
    };
    auth: {
      backToArchive: string;
      eyebrow: string;
      welcomeHeading: string;
      welcomeSub: string;
      signedInBadge: string;
      signedInNote: string;
      continueReading: string;
      logoutBtn: string;
      tabLogin: string;
      tabSignup: string;
      tabForgot: string;
      loginHeading: string;
      signupHeading: string;
      nameLabel: string;
      namePlaceholder: string;
      emailLabel: string;
      phoneLabel: string;
      phonePlaceholder: string;
      passwordLabel: string;
      confirmPasswordLabel: string;
      forgotLink: string;
      loginBtn: string;
      signupBtn: string;
      signupStepEmailSub: string;
      verifyEmailBtn: string;
      emailVerifiedBadge: string;
      changeEmailBtn: string;
      errEnterEmailFirst: string;
      errVerifyEmailFirst: string;
      msgSignupVerified: string;
      alreadyAccountPrompt: string;
      alreadyAccountLoginLink: string;
      forgotHeading: string;
      forgotSub: string;
      emailOrPhoneLabel: string;
      generateOtpBtn: string;
      regenerateOtpBtn: string;
      otpDispatchedTitle: string;
      otpSentChannelEmail: string;
      otpSentChannelSms: string;
      otpConsoleHint: string;
      enterOtpLabel: string;
      newPasswordLabel: string;
      newPasswordPlaceholder: string;
      backToLogin: string;
      verifyResetBtn: string;
      errFillFields: string;
      errEnterContact: string;
      errGenerateOtpFirst: string;
      errOtpExpired: string;
      errOtpMismatch: string;
      errPasswordLength: string;
      errPasswordMismatch: string;
      msgSignedIn: string;
      msgOtpSent: string;
      msgPasswordReset: string;
      msgLoggedOut: string;
    };
    home: {
      eyebrow: string;
      heroLead: string;
      exploreTraditions: string;
      readAncientTexts: string;
      livePreviewTag: string;
      thenLabel: string;
      nowLabel: string;
      sourceLabel: string;
      openBreakdown: string;
      sourcedClaimsCount: string;
      didYouKnow: string;
      shareCard: string;
      copiedCard: string;
      exploreArchiveTag: string;
      fourWaysHeading: string;
      fourWaysSub: string;
      askYourLanguage: string;
      wayTraditionsTitle: string;
      wayTextsTitle: string;
      wayGuideTitle: string;
      wayDebateTitle: string;
      livingStoriesTag: string;
      livingStoriesNote: string;
      readLivingStories: string;
      addOwnStoryTitle: string;
      addOwnStorySub: string;
      storyElderLabel: string;
      storyElderPlaceholder: string;
      storyRegionLabel: string;
      storyRegionPlaceholder: string;
      storyTextLabel: string;
      storyTextPlaceholder: string;
      storySubmitBtn: string;
      storySuccessMsg: string;
      communityStoryBadge: string;
    };
    traditions: {
      eyebrow: string;
      heading: string;
      lead: string;
      thenHeading: string;
      nowHeading: string;
      evidenceHeading: string;
      mythCheckHeading: string;
      livingStoryTag: string;
      citationLabel: string;
      shiftLabel: string;
      categories: {
        all: string;
        daily: string;
        social: string;
        sacred: string;
        festival: string;
      };
    };
    texts: {
      eyebrow: string;
      heading: string;
      lead: string;
      interactiveGloss: string;
      tapWordPrompt: string;
      lineMeaning: string;
      contextLabel: string;
      divergenceHeading: string;
      divergenceVerseLabel: string;
      divergenceOtherTellingLabel: string;
      divergenceHowDiffersLabel: string;
      divergenceSourceLabel: string;
    };
    guide: {
      eyebrow: string;
      heading: string;
      lead: string;
      visitorLanguageTitle: string;
      visitorLanguageSub: string;
      tryCommonTitle: string;
      guideLabel: string;
      traditionLabel: string;
      todayLabel: string;
      citationLabel: string;
      inputPlaceholder: string;
      askBtn: string;
    };
    debate: {
      eyebrow: string;
      heading: string;
      lead: string;
      startDebateBtn: string;
      cancelBtn: string;
      formTitle: string;
      mainHeadingLabel: string;
      mainHeadingPlaceholder: string;
      authorLabel: string;
      authorPlaceholder: string;
      povLabel: string;
      povPlaceholder: string;
      citationLabelOpt: string;
      citationPlaceholder: string;
      publishDebateBtn: string;
      openingCritiqueTag: string;
      counterTag: string;
      writeCounterBtn: string;
      counterPlaceholder: string;
      postCounterBtn: string;
      voteCritiqueBtn: string;
      voteCounterBtn: string;
      votedLabel: string;
      votesWord: string;
      critiqueSideSummary: string;
      counterSideSummary: string;
      noCountersYet: string;
      sourcePrefix: string;
    };
    search: {
      eyebrow: string;
      resultsFor: string;
      defaultHeading: string;
      noMatchTitle: string;
      noMatchHint: string;
      traditionsGroup: string;
      textsGroup: string;
      mythsDebatesGroup: string;
      citationLabel: string;
    };
  }
> = {
  en: {
    brandName: 'Forgotten India',
    nav: {
      traditions: 'Traditions',
      texts: 'Texts',
      askGuide: 'Ask the Guide',
      todaysDebate: "Today's Debate",
      login: 'Login',
      logout: 'Logout',
    },
    searchPlaceholder: 'Search',
    searchPlaceholderLong: 'Search traditions, shlokas, debates...',
    footerTagline: 'Know the why behind what we do and what we read.',
    footerSourceNote: 'Primary source: Geeta Press Books (Gorakhpur) • Every claim carries a source',
    footerDirectory: {
      col1Title: '© Forgotten India Archive',
      col1Sub: 'Independent Cultural & Textual Research',
      col1Dev1: 'परंपराएँ एवं स्रोत',
      col1Dev2: 'प्राचीन ग्रंथ पाठ',
      col1Dev3: 'जीवंत कहानियाँ',
      col2Heading: 'About Archive',
      col2Mission: 'Our Mission',
      col2Methodology: 'Evidence & Citations',
      col2LivingStories: 'Elder Living Stories',
      col2Traditions: 'All Starter Customs',
      col3Heading: 'Explore Texts',
      col3Gita: 'Bhagavad Gita',
      col3Ramayana: 'Valmiki Ramayana',
      col3Upanishads: 'Upanishads',
      col3Vedas: 'Rigveda & Four Vedas',
      col4Heading: 'Community & Guide',
      col4Guide: 'Ask the Guide',
      col4Debate: "Today's Debate",
      col4SubHeading: 'Reader Access',
      col4Login: 'Login & OTP Reset',
      col4Search: 'Search Archive',
      col5Heading: 'Standards & Sources',
      col5EvidencePolicy: 'Claim Labelling Standard',
      col5Translation: 'Plain-Language Glosses',
      col5GeetaPressNote: 'Main Content Source: Geeta Press Books (Gorakhpur)',
      col5LicenseNote: 'Open-Access Media (CC0 / CC BY-SA)',
      col5BadgeTitle: 'Scholar-Reviewed',
      col5BadgeSub: 'Geeta Press Books & Primary Texts',
    },
    evidence: {
      supported: 'Supported',
      uncertain: 'Uncertain / Interpretation',
      unsupported: 'Unsupported / Debunked',
      debunkedClaim: 'Debunked Claim',
    },
    auth: {
      backToArchive: 'Back to Forgotten India',
      eyebrow: 'Member Access',
      welcomeHeading: 'Join the Living Archive',
      welcomeSub:
        'Sign in to post a debate heading, contribute a POV, vote on reasoning, and keep your saved reading language.',
      signedInBadge: 'Signed In',
      signedInNote:
        'You are signed in with your Forgotten India account. Your name will appear automatically when you publish any content.',
      continueReading: 'Return to Home',
      logoutBtn: 'Log out',
      tabLogin: 'Login',
      tabSignup: 'Create Account',
      tabForgot: 'Forgot Password',
      loginHeading: 'Sign in to your account',
      signupHeading: 'Create profile',
      nameLabel: 'Full Name',
      namePlaceholder: 'your name',
      emailLabel: 'Email Address',
      phoneLabel: 'Phone Number',
      phonePlaceholder: '+91 98765 43210',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Confirm Password',
      forgotLink: 'Forgot password?',
      loginBtn: 'Sign In',
      signupBtn: 'Create Account',
      signupStepEmailSub:
        'Verify your email with a 6-digit OTP before setting your name and password.',
      verifyEmailBtn: 'Verify OTP',
      emailVerifiedBadge: 'Email Verified',
      changeEmailBtn: 'Change email',
      errEnterEmailFirst: 'Enter a valid email address first.',
      errVerifyEmailFirst: 'Please verify your email with OTP before creating an account.',
      msgSignupVerified: 'Email verified! Now choose your name and password to create your account.',
      alreadyAccountPrompt: 'Already have an account?',
      alreadyAccountLoginLink: 'Login',
      forgotHeading: 'Reset password with OTP',
      forgotSub:
        'Enter your registered email address to receive a 6-digit one-time passcode and set a new password.',
      emailOrPhoneLabel: 'Email Address',
      generateOtpBtn: 'Send OTP',
      regenerateOtpBtn: 'Resend OTP',
      otpDispatchedTitle: 'OTP Sent',
      otpSentChannelEmail: 'Sent to email',
      otpSentChannelSms: 'Sent via SMS',
      otpConsoleHint: 'Check your email inbox along with spam folder.',
      enterOtpLabel: 'Enter 6-digit OTP',
      newPasswordLabel: 'New Password (min. 8 characters)',
      newPasswordPlaceholder: 'Enter new password',
      backToLogin: 'Back to Login',
      verifyResetBtn: 'Verify OTP & Reset',
      errFillFields: 'Please complete all required fields before continuing.',
      errEnterContact: 'Enter your registered email address first.',
      errGenerateOtpFirst: 'Send an OTP first to receive your 6-digit code.',
      errOtpExpired: 'This OTP expired. Request a fresh OTP and try again.',
      errOtpMismatch: 'Please enter the 6-digit OTP sent to your email.',
      errPasswordLength: 'Choose a new password with at least 6 characters.',
      errPasswordMismatch: 'Password and Confirm Password do not match.',
      msgSignedIn: 'Signed in successfully.',
      msgOtpSent: '6-digit OTP sent. Enter it below within 5 minutes.',
      msgPasswordReset: 'OTP verified and password updated. You can now sign in.',
      msgLoggedOut: 'You have been logged out.',
    },
    home: {
      eyebrow: 'Sourced Cultural & Textual Archive',
      heroLead:
        'A generation inherits the ritual, but not the reason. Explore every custom with primary sources and honest evidence labels.',
      exploreTraditions: 'Explore Traditions',
      readAncientTexts: 'Read Ancient Texts',
      livePreviewTag: 'Live Tradition Preview',
      thenLabel: 'Then:',
      nowLabel: 'Now:',
      sourceLabel: 'Source:',
      openBreakdown: 'Open full breakdown & myth check',
      sourcedClaimsCount: 'sourced claims',
      didYouKnow: 'Did you know?',
      shareCard: 'Share card',
      copiedCard: 'Copied card',
      exploreArchiveTag: 'Explore the Archive',
      fourWaysHeading: 'One platform, four ways in',
      fourWaysSub: 'Built on primary sources, scholar review, and plain-language explanations.',
      askYourLanguage: 'Ask the question in your language',
      wayTraditionsTitle: 'Traditions',
      wayTextsTitle: 'Ancient Texts',
      wayGuideTitle: 'Ask the Guide',
      wayDebateTitle: "Today's Debate",
      livingStoriesTag: 'Living Stories • Elder Archive',
      livingStoriesNote: 'Reviewed and archived alongside textual evidence.',
      readLivingStories: 'Read Living Stories',
      addOwnStoryTitle: 'Add your own story',
      addOwnStorySub:
        'Share how an elder in your family explains a custom in their own words. Community entries appear alongside starter stories.',
      storyElderLabel: 'Elder / Family Member Name',
      storyElderPlaceholder: 'e.g., Dadi Shanta Devi',
      storyRegionLabel: 'City / Region',
      storyRegionPlaceholder: 'e.g., Varanasi, Uttar Pradesh',
      storyTextLabel: 'Their Story or Explanation',
      storyTextPlaceholder: 'Write what they shared about the meaning behind a tradition...',
      storySubmitBtn: 'Submit Story',
      storySuccessMsg: 'Thank you—your family story has been added to the Living Stories archive.',
      communityStoryBadge: 'Community Story',
    },
    traditions: {
      eyebrow: 'How every tradition is explained',
      heading: 'Traditions: Then, Now, Evidence & Myth Check',
      lead: 'Every individual claim is labelled as Supported, Uncertain, or Unsupported / Debunked and paired directly with its citation.',
      thenHeading: '1. Then',
      nowHeading: '2. Now',
      evidenceHeading: '3. What the evidence says (Claim by claim)',
      mythCheckHeading: '4. Myth check',
      livingStoryTag: 'Living Story • Elder Archive',
      citationLabel: 'Citation:',
      shiftLabel: 'Shift:',
      categories: {
        all: 'All',
        daily: 'Daily Ritual',
        social: 'Social Etiquette',
        sacred: 'Sacred Space',
        festival: 'Festival & Vow',
      },
    },
    texts: {
      eyebrow: 'Plain-language reading for every reader',
      heading: 'Ancient Texts, Line by Line',
      lead: 'Explore the Gita, Valmiki Ramayana, Upanishads, Puranas, and the four Vedas with word-by-word meanings, context, and clear notes where later tellings differ.',
      interactiveGloss: 'Interactive Gloss',
      tapWordPrompt: 'Tap a Sanskrit word for its meaning',
      lineMeaning: 'Line meaning',
      contextLabel: 'Context:',
      divergenceHeading: 'Divergence Note',
      divergenceVerseLabel: 'Verse',
      divergenceOtherTellingLabel: 'The Other Telling',
      divergenceHowDiffersLabel: 'How It Differs',
      divergenceSourceLabel: 'Source',
    },
    guide: {
      eyebrow: 'Explaining India to the world',
      heading: 'Ask the Guide',
      lead: 'Ask why a custom exists in your own language and receive an honest breakdown of Tradition, Today, and claim-by-claim citations.',
      visitorLanguageTitle: "Visitor's Language",
      visitorLanguageSub: 'Asked & summarized in your preferred language:',
      tryCommonTitle: 'Try a common question',
      guideLabel: 'Guide',
      traditionLabel: 'Tradition:',
      todayLabel: 'Today:',
      citationLabel: 'Citation:',
      inputPlaceholder: 'Ask why a ritual, symbol, or custom exists...',
      askBtn: 'Ask',
    },
    debate: {
      eyebrow: 'Open POV 1 & POV 2 Forum',
      heading: "Today's Debate",
      lead: 'A reader shares POV 1 under a main heading, another responds with POV 2, and the community votes on which reasoning holds up.',
      startDebateBtn: 'Start a New Debate',
      cancelBtn: 'Cancel',
      formTitle: 'Upload Your POV Under a Main Heading',
      mainHeadingLabel: 'Main Heading (Question or Proposition)',
      mainHeadingPlaceholder: 'e.g., Should temple rituals be explained symbolically rather than as modern science?',
      authorLabel: 'Your Name',
      authorPlaceholder: 'Your display name',
      povLabel: 'Your Thoughts',
      povPlaceholder: 'Present your reasoning clearly...',
      citationLabelOpt: 'Source / Reference (optional)',
      citationPlaceholder: 'e.g., Brihadaranyaka Upanishad 1.3.28',
      publishDebateBtn: 'Publish Debate',
      openingCritiqueTag: 'POV 1',
      counterTag: 'POV 2',
      writeCounterBtn: 'Commit Your Own Idea',
      counterPlaceholder: 'Share your own reasoned, sourced idea...',
      postCounterBtn: 'Commit Your Own Idea',
      voteCritiqueBtn: 'Vote POV 1',
      voteCounterBtn: 'Vote POV 2',
      votedLabel: 'Voted',
      votesWord: 'votes',
      critiqueSideSummary: 'POV 1',
      counterSideSummary: 'POV 2',
      noCountersYet: 'No POV 2 response posted yet—be the first to share one.',
      sourcePrefix: 'Source:',
    },
    search: {
      eyebrow: 'Archive Search',
      resultsFor: 'Results for',
      defaultHeading: 'Search Forgotten India',
      noMatchTitle: 'No exact match in the starter preview',
      noMatchHint:
        'Try searching for lamp, feet, thread, shoes, Gita, Ramayana, or Satyameva.',
      traditionsGroup: 'Traditions',
      textsGroup: 'Ancient Texts',
      mythsDebatesGroup: 'Debates',
      citationLabel: 'Citation:',
    },
  },
  hi: {
    brandName: 'फॉरगॉटन इंडिया',
    nav: {
      traditions: 'परंपराएँ',
      texts: 'ग्रंथ',
      askGuide: 'मार्गदर्शक से पूछें',
      todaysDebate: 'आज की बहस',
      login: 'लॉगिन',
      logout: 'लॉगआउट',
    },
    searchPlaceholder: 'खोजें',
    searchPlaceholderLong: 'परंपराएँ, श्लोक, बहस खोजें...',
    footerTagline: 'हम जो करते हैं और पढ़ते हैं, उसके पीछे का कारण जानें।',
    footerSourceNote: 'मुख्य स्रोत: गीता प्रेस पुस्तकें (गोरखपुर) • हर दावे के साथ स्रोत दर्ज है',
    footerDirectory: {
      col1Title: '© फॉरगॉटन इंडिया अभिलेखागार',
      col1Sub: 'स्वतंत्र सांस्कृतिक एवं ग्रंथ शोध मंच',
      col1Dev1: 'परंपराएँ एवं स्रोत',
      col1Dev2: 'प्राचीन ग्रंथ पाठ',
      col1Dev3: 'जीवंत कहानियाँ',
      col2Heading: 'अभिलेखागार परिचय',
      col2Mission: 'हमारा उद्देश्य',
      col2Methodology: 'साक्ष्य एवं संदर्भ',
      col2LivingStories: 'बुज़ुर्गों की जीवंत कहानियाँ',
      col2Traditions: 'सभी प्रारंभिक परंपराएँ',
      col3Heading: 'प्राचीन ग्रंथ',
      col3Gita: 'भगवद्गीता',
      col3Ramayana: 'वाल्मीकि रामायण',
      col3Upanishads: 'उपनिषद',
      col3Vedas: 'ऋग्वेद एवं चारों वेद',
      col4Heading: 'संवाद एवं मार्गदर्शन',
      col4Guide: 'मार्गदर्शक से पूछें',
      col4Debate: 'आज की बहस',
      col4SubHeading: 'पाठक प्रवेश',
      col4Login: 'लॉगिन एवं OTP रीसेट',
      col4Search: 'अभिलेख खोजें',
      col5Heading: 'मानक एवं स्रोत',
      col5EvidencePolicy: 'दावा-वर्गीकरण मानक',
      col5Translation: 'सरल शब्दार्थ प्रणाली',
      col5GeetaPressNote: 'मुख्य पाठ्य स्रोत: गीता प्रेस की पुस्तकें (गोरखपुर)',
      col5LicenseNote: 'ओपन-एक्सेस चित्र (CC0 / CC BY-SA)',
      col5BadgeTitle: 'विद्वान-समीक्षित',
      col5BadgeSub: 'गीता प्रेस पुस्तकें व मूल ग्रंथ',
    },
    evidence: {
      supported: 'प्रमाणित',
      uncertain: 'अनिश्चित / व्याख्या',
      unsupported: 'अप्रमाणित / खंडित',
      debunkedClaim: 'खंडित दावा',
    },
    auth: {
      backToArchive: 'फॉरगॉटन इंडिया पर लौटें',
      eyebrow: 'सदस्य प्रवेश',
      welcomeHeading: 'जीवंत अभिलेखागार से जुड़ें',
      welcomeSub:
        'नई बहस का मुख्य शीर्षक शुरू करने, अपना पक्ष (POV) लिखने और तर्कों पर मतदान करने के लिए साइन इन करें।',
      signedInBadge: 'लॉग इन',
      signedInNote:
        'आप अपने Forgotten India खाते से लॉग इन हैं। जब भी आप कोई सामग्री प्रकाशित करेंगे तो आपका नाम स्वतः प्रदर्शित होगा।',
      continueReading: 'होम पेज पर जाएँ',
      logoutBtn: 'लॉग आउट',
      tabLogin: 'लॉगिन',
      tabSignup: 'नया खाता',
      tabForgot: 'पासवर्ड भूल गए',
      loginHeading: 'अपने खाते में प्रवेश करें',
      signupHeading: 'प्रोफ़ाइल बनाएँ',
      nameLabel: 'पूरा नाम',
      namePlaceholder: 'आपका नाम',
      emailLabel: 'ईमेल पता',
      phoneLabel: 'फ़ोन नंबर',
      phonePlaceholder: '+91 98765 43210',
      passwordLabel: 'पासवर्ड',
      confirmPasswordLabel: 'पासवर्ड की पुष्टि करें',
      forgotLink: 'पासवर्ड भूल गए?',
      loginBtn: 'लॉगिन करें',
      signupBtn: 'खाता बनाएँ',
      signupStepEmailSub:
        'अपना नाम और पासवर्ड सेट करने से पहले 6 अंकों के OTP से अपना ईमेल सत्यापित करें।',
      verifyEmailBtn: 'OTP सत्यापित करें',
      emailVerifiedBadge: 'ईमेल सत्यापित',
      changeEmailBtn: 'ईमेल बदलें',
      errEnterEmailFirst: 'पहले एक मान्य ईमेल पता दर्ज करें।',
      errVerifyEmailFirst: 'खाता बनाने से पहले 6 अंकों के OTP से अपना ईमेल सत्यापित करें।',
      msgSignupVerified: 'ईमेल सत्यापित हो गया! अब अपना नाम और पासवर्ड दर्ज कर खाता बनाएँ।',
      alreadyAccountPrompt: 'पहले से खाता है?',
      alreadyAccountLoginLink: 'लॉगिन करें',
      forgotHeading: 'OTP द्वारा पासवर्ड रीसेट करें',
      forgotSub:
        'अपनी पहचान सत्यापित करने के लिए अपना पंजीकृत ईमेल पता दर्ज करें, 6 अंकों का OTP प्राप्त करें और नया पासवर्ड सेट करें।',
      emailOrPhoneLabel: 'ईमेल पता',
      generateOtpBtn: 'OTP भेजें',
      regenerateOtpBtn: 'नया OTP भेजें',
      otpDispatchedTitle: 'OTP भेजा गया',
      otpSentChannelEmail: 'ईमेल पर भेजा गया',
      otpSentChannelSms: 'SMS द्वारा भेजा गया',
      otpConsoleHint: 'अपना ईमेल इनबॉक्स और स्पैम फ़ोल्डर भी जाँचें।',
      enterOtpLabel: '6 अंकों का OTP दर्ज करें',
      newPasswordLabel: 'नया पासवर्ड (न्यूनतम 8 अक्षर)',
      newPasswordPlaceholder: 'नया पासवर्ड लिखें',
      backToLogin: 'लॉगिन पर वापस जाएँ',
      verifyResetBtn: 'OTP सत्यापित करें और बदलें',
      errFillFields: 'कृपया सभी आवश्यक विवरण भरें।',
      errEnterContact: 'OTP भेजने से पहले अपना पंजीकृत ईमेल पता दर्ज करें।',
      errGenerateOtpFirst: 'पहले “OTP भेजें” पर क्लिक करके 6 अंकों का कोड प्राप्त करें।',
      errOtpExpired: 'यह OTP समाप्त हो गया है। नया OTP मँगवाएँ।',
      errOtpMismatch: 'कृपया आपके ईमेल पर भेजा गया 6 अंकों का OTP दर्ज करें।',
      errPasswordLength: 'कम से कम 6 अक्षरों का नया पासवर्ड चुनें।',
      errPasswordMismatch: 'दोनों पासवर्ड मेल नहीं खा रहे हैं। कृपया एक जैसा पासवर्ड दर्ज करें।',
      msgSignedIn: 'सफलतापूर्वक लॉगिन हो गया।',
      msgOtpSent: '6 अंकों का OTP भेज दिया गया है। 5 मिनट के भीतर नीचे दर्ज करें।',
      msgPasswordReset: 'OTP सत्यापित हो गया और पासवर्ड अपडेट हो गया। अब आप लॉगिन कर सकते हैं।',
      msgLoggedOut: 'आप लॉगआउट हो चुके हैं।',
    },
    home: {
      eyebrow: 'प्रमाणित सांस्कृतिक एवं ग्रंथ अभिलेखागार',
      heroLead:
        'पीढ़ी रीति को तो अपनाती है, पर उसके पीछे का कारण भूल जाती है। हर परंपरा को मूल स्रोतों और ईमानदार साक्ष्य-लेबल के साथ जानें।',
      exploreTraditions: 'परंपराएँ देखें',
      readAncientTexts: 'प्राचीन ग्रंथ पढ़ें',
      livePreviewTag: 'जीवंत परंपरा झलक',
      thenLabel: 'पहले:',
      nowLabel: 'आज:',
      sourceLabel: 'स्रोत:',
      openBreakdown: 'पूरा विवरण व मिथक जांच देखें',
      sourcedClaimsCount: 'स्रोत-सहित दावे',
      didYouKnow: 'क्या आप जानते हैं?',
      shareCard: 'कार्ड साझा करें',
      copiedCard: 'कॉपी हो गया',
      exploreArchiveTag: 'अभिलेखागार देखें',
      fourWaysHeading: 'एक मंच, चार प्रवेश द्वार',
      fourWaysSub: 'मूल ग्रंथों, विद्वानों की समीक्षा और सरल व्याख्या पर आधारित।',
      askYourLanguage: 'अपनी भाषा में प्रश्न पूछें',
      wayTraditionsTitle: 'परंपराएँ',
      wayTextsTitle: 'प्राचीन ग्रंथ',
      wayGuideTitle: 'मार्गदर्शक से पूछें',
      wayDebateTitle: 'आज की बहस',
      livingStoriesTag: 'जीवंत कहानियाँ • बुज़ुर्गों का अभिलेख',
      livingStoriesNote: 'ग्रंथों के साक्ष्य के साथ समीक्षित और संग्रहीत।',
      readLivingStories: 'जीवंत कहानियाँ पढ़ें',
      addOwnStoryTitle: 'अपनी कहानी जोड़ें',
      addOwnStorySub:
        'साझा करें कि आपके परिवार के किसी बुज़ुर्ग ने किसी परंपरा का अर्थ अपने शब्दों में कैसे समझाया। आपकी प्रविष्टि प्रारंभिक कहानियों के साथ दिखाई देगी।',
      storyElderLabel: 'बुज़ुर्ग / परिजन का नाम',
      storyElderPlaceholder: 'उदा., दादी शांता देवी',
      storyRegionLabel: 'शहर / क्षेत्र',
      storyRegionPlaceholder: 'उदा., वाराणसी, उत्तर प्रदेश',
      storyTextLabel: 'उनकी बात या अनुभव',
      storyTextPlaceholder: 'लिखें कि उन्होंने किसी रीति के पीछे का क्या कारण बताया...',
      storySubmitBtn: 'कहानी जोड़ें',
      storySuccessMsg: 'धन्यवाद — आपकी पारिवारिक कहानी जीवंत कहानियों में जुड़ गई है।',
      communityStoryBadge: 'पाठक योगदान',
    },
    traditions: {
      eyebrow: 'हर परंपरा की व्याख्या कैसे की जाती है',
      heading: 'परंपराएँ: पहले, आज, साक्ष्य और मिथक जांच',
      lead: 'हर दावे को अलग से प्रमाणित, अनिश्चित या अप्रमाणित / खंडित के रूप में चिह्नित कर उसके स्रोत के साथ जोड़ा गया है।',
      thenHeading: '1. पहले (ऐतिहासिक मूल)',
      nowHeading: '2. आज (वर्तमान स्वरूप)',
      evidenceHeading: '3. साक्ष्य क्या कहता है (दावा-दर-दावा)',
      mythCheckHeading: '4. मिथक जांच',
      livingStoryTag: 'जीवंत कहानी • बुज़ुर्गों का अभिलेख',
      citationLabel: 'स्रोत:',
      shiftLabel: 'बदलाव:',
      categories: {
        all: 'सभी',
        daily: 'दैनिक अनुष्ठान',
        social: 'सामाजिक शिष्टाचार',
        sacred: 'पवित्र स्थल',
        festival: 'पर्व एवं संकल्प',
      },
    },
    texts: {
      eyebrow: 'हर पाठक के लिए सरल भाषा में अध्ययन',
      heading: 'प्राचीन ग्रंथ, पंक्ति दर पंक्ति',
      lead: 'गीता, वाल्मीकि रामायण, उपनिषद, पुराण और चारों वेदों को शब्द-दर-शब्द अर्थ, संदर्भ और परवर्ती कथा-भेदों की स्पष्ट टिप्पणियों के साथ पढ़ें।',
      interactiveGloss: 'शब्द-अर्थ तालिका',
      tapWordPrompt: 'अर्थ जानने के लिए किसी संस्कृत शब्द पर क्लिक करें',
      lineMeaning: 'पंक्ति का अर्थ',
      contextLabel: 'संदर्भ:',
      divergenceHeading: 'पाठ-भेद टिप्पणी (Divergence Note)',
      divergenceVerseLabel: 'श्लोक',
      divergenceOtherTellingLabel: 'अन्य परंपरा / पाठ',
      divergenceHowDiffersLabel: 'अंतर का विवरण',
      divergenceSourceLabel: 'स्रोत',
    },
    guide: {
      eyebrow: 'भारत को विश्व के सामने सरल रूप में समझाना',
      heading: 'मार्गदर्शक से पूछें',
      lead: 'अपनी भाषा में किसी भी परंपरा के पीछे का कारण पूछें और परंपरा, आज के संदर्भ तथा स्रोत-सहित उत्तर पाएँ।',
      visitorLanguageTitle: 'अतिथि की भाषा',
      visitorLanguageSub: 'अपनी पसंदीदा भाषा में प्रश्न और सारांश देखें:',
      tryCommonTitle: 'एक सामान्य प्रश्न चुनें',
      guideLabel: 'मार्गदर्शक',
      traditionLabel: 'परंपरा:',
      todayLabel: 'आज:',
      citationLabel: 'स्रोत:',
      inputPlaceholder: 'पूछें कि कोई रीति, प्रतीक या परंपरा क्यों है...',
      askBtn: 'पूछें',
    },
    debate: {
      eyebrow: 'POV 1 एवं POV 2 विचार मंच',
      heading: 'आज की बहस',
      lead: 'एक पाठक मुख्य शीर्षक के अंतर्गत पहला पक्ष (POV 1) रखता है, दूसरा पाठक दूसरा पक्ष (POV 2) देता है, और बाकी पाठक तय करते हैं कि किसका तर्क अधिक ठोस है।',
      startDebateBtn: 'नई बहस शुरू करें',
      cancelBtn: 'रद्द करें',
      formTitle: 'मुख्य शीर्षक के साथ अपना दृष्टिकोण लिखें',
      mainHeadingLabel: 'मुख्य शीर्षक (प्रश्न या विषय)',
      mainHeadingPlaceholder: 'उदा., क्या परंपराओं को आधुनिक विज्ञान के बजाय प्रतीकात्मक अर्थ में समझाया जाना चाहिए?',
      authorLabel: 'आपका नाम',
      authorPlaceholder: 'अपना नाम लिखें',
      povLabel: 'आपके विचार',
      povPlaceholder: 'अपना तर्क स्पष्ट रूप से लिखें...',
      citationLabelOpt: 'स्रोत / संदर्भ (वैकल्पिक)',
      citationPlaceholder: 'उदा., बृहदारण्यक उपनिषद 1.3.28',
      publishDebateBtn: 'बहस प्रकाशित करें',
      openingCritiqueTag: 'POV 1',
      counterTag: 'POV 2',
      writeCounterBtn: 'अपना विचार जोड़ें',
      counterPlaceholder: 'अपना तर्कसंगत और स्रोत-सहित विचार लिखें...',
      postCounterBtn: 'विचार प्रकाशित करें',
      voteCritiqueBtn: 'POV 1 को वोट दें',
      voteCounterBtn: 'POV 2 को वोट दें',
      votedLabel: 'वोट दिया',
      votesWord: 'वोट',
      critiqueSideSummary: 'POV 1',
      counterSideSummary: 'POV 2',
      noCountersYet: 'अभी तक कोई POV 2 नहीं आया है — पहला POV 2 आप लिखें।',
      sourcePrefix: 'स्रोत:',
    },
    search: {
      eyebrow: 'अभिलेख खोज',
      resultsFor: 'खोज परिणाम:',
      defaultHeading: 'फॉरगॉटन इंडिया में खोजें',
      noMatchTitle: 'प्रारंभिक संग्रह में कोई सटीक परिणाम नहीं मिला',
      noMatchHint:
        'दीपक, चरण, कलावा, जूते, गीता, रामायण या सत्यमेव खोजकर देखें।',
      traditionsGroup: 'परंपराएँ',
      textsGroup: 'प्राचीन ग्रंथ',
      mythsDebatesGroup: 'बहस',
      citationLabel: 'स्रोत:',
    },
  },
};
