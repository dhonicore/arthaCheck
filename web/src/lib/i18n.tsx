"use client";

import * as React from "react";

export type Language = "en" | "hi" | "kn" | "ta";

export interface LanguageOption {
  id: Language;
  label: string;
  nativeLabel: string;
}

export const LANGUAGES: readonly LanguageOption[] = [
  { id: "en", label: "English", nativeLabel: "English" },
  { id: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { id: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { id: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
] as const;

type Dictionary = Record<string, string>;

const EN: Dictionary = {
  "language.label": "Language",
  "input.takeHome": "Monthly take-home pay",
  "input.takeHomeSub": "Net pay after deductions",
  "input.bills": "Monthly Living Bills",
  "input.billsSub": "Rent, groceries, utilities",
  "input.emis": "Existing Loan EMIs",
  "input.savings": "Include Planned Savings",
  "input.savingsIncluded": "Included in monthly buffer",
  "input.savingsSeparate": "Separate from loan EMIs",
  "hero.usualMonth": "In a usual month",
  "hero.left": "left in a usual month",
  "hero.short": "short in a usual month",
  "hero.planned": "Planned",
  "hero.usual": "Usual",
  "hero.tough": "Tough",
  "hero.room": "A usual month leaves room to breathe. The scenarios below test tougher months.",
  "hero.shortCopy": "Your usual month already runs short. A smaller EMI or lower upfront costs could make it safer.",
  "hero.toughCopy": "A tough month goes slightly negative. Keep an emergency buffer.",
  "foir.title": "How much of your pay goes to loans",
  "foir.explanation":
    "Fixed Obligation to Income Ratio — total EMIs as a share of net monthly take-home pay.",
  "scenarios.title": "What if pay drops or a big expense comes?",
  "scenarios.payChange": "Pay change",
  "scenarios.extraExpense": "Extra expense this month",
  "scenarios.smallSpends": "Everyday small spends",
  "scenarios.smallSpendsNote":
    "An editable assumption, not a measured spend. It is added only to the usual-month view.",
  "survival.heading": "Planned, usual and tough months",
  "survival.sub": "Your plan, real life with small spends, and a month with an emergency.",
  "survival.plannedMonth": "Planned Month",
  "survival.plannedSub": "Your ideal paper budget",
  "survival.usualMonth": "Usual Month",
  "survival.usualSub": "Real life with small spends",
  "survival.toughMonth": "Tough Month",
  "survival.toughSub": "A month with an emergency",
  "actions.nextSteps": "Next steps · talk to your lender, other options, save or share",
  "common.languageHint": "Core financial labels are translated. Figures stay in ₹.",
  "foir.incomeMissing": "income missing",
  "foir.safeZone": "safe zone",
  "foir.tightBuffer": "tight buffer",
  "foir.dangerZone": "danger zone",
  "status.preparing": "Preparing calculation…",
  "status.checked": "Checked.",
  "status.checkedDevice": "Checked on this device.",
  "status.checkedFallback": "Checked on this device.",
  "status.checkedUnavailable": "Checked on this device — server unavailable.",
  "status.checking": "Checking…",
  "hero.emergency": "emergency",
  "hero.payDip": "10% pay dip",
  "foir.ofTakeHome": "of take-home pay",
};

const HI: Dictionary = {
  "language.label": "भाषा",
  "input.takeHome": "मासिक टेक-होम वेतन",
  "input.takeHomeSub": "कटौती के बाद शुद्ध वेतन",
  "input.bills": "मासिक जीवन-यापन खर्च",
  "input.billsSub": "किराया, किराना, बिजली-पानी",
  "input.emis": "मौजूदा ऋण ईएमआई",
  "input.savings": "नियोजित बचत शामिल करें",
  "input.savingsIncluded": "मासिक बफर में शामिल",
  "input.savingsSeparate": "ऋण ईएमआई से अलग",
  "hero.usualMonth": "सामान्य महीने में",
  "hero.left": "सामान्य महीने में बचते हैं",
  "hero.short": "सामान्य महीने में कम पड़ते हैं",
  "hero.planned": "नियोजित",
  "hero.usual": "सामान्य",
  "hero.tough": "कठिन",
  "hero.room": "सामान्य महीने में थोड़ी राहत बचती है। नीचे कठिन महीनों की जाँच करें।",
  "hero.shortCopy": "आपका सामान्य महीना पहले से कम पड़ रहा है। छोटी ईएमआई या कम अग्रिम शुल्क इसे सुरक्षित बना सकते हैं।",
  "hero.toughCopy": "कठिन महीना थोड़ा नकारात्मक जाता है। आपातकालीन बफर रखें।",
  "foir.title": "आपकी आय का कितना हिस्सा ऋणों में जाता है",
  "foir.explanation":
    "फिक्स्ड ऑब्लिगेशन टू इनकम रेश्यो — कुल ईएमआई, शुद्ध मासिक टेक-होम वेतन के अनुपात में।",
  "scenarios.title": "अगर वेतन घटे या बड़ा खर्च आए तो?",
  "scenarios.payChange": "वेतन में बदलाव",
  "scenarios.extraExpense": "इस महीने अतिरिक्त खर्च",
  "scenarios.smallSpends": "रोज़मर्रा के छोटे खर्च",
  "scenarios.smallSpendsNote":
    "यह एक संपादन योग्य अनुमान है, मापा गया खर्च नहीं। इसे केवल सामान्य महीने के दृश्य में जोड़ा जाता है।",
  "survival.heading": "नियोजित, सामान्य और कठिन महीना",
  "survival.sub": "आपकी योजना, छोटे खर्चों वाली असल ज़िंदगी, और आपातकाल वाला महीना।",
  "survival.plannedMonth": "नियोजित महीना",
  "survival.plannedSub": "आपका आदर्श लिखित बजट",
  "survival.usualMonth": "सामान्य महीना",
  "survival.usualSub": "छोटे खर्चों वाली असल ज़िंदगी",
  "survival.toughMonth": "कठिन महीना",
  "survival.toughSub": "आपातकाल वाला महीना",
  "actions.nextSteps": "अगले कदम · ऋणदाता से बात करें, अन्य विकल्प, बचत या साझा करें",
  "common.languageHint": "मुख्य वित्तीय लेबल अनुवादित हैं। आंकड़े ₹ में ही रहते हैं।",
  "foir.incomeMissing": "आय उपलब्ध नहीं",
  "foir.safeZone": "सुरक्षित क्षेत्र",
  "foir.tightBuffer": "तंग बफर",
  "foir.dangerZone": "जोखिम क्षेत्र",
  "status.preparing": "गणना तैयार हो रही है…",
  "status.checked": "जाँचा गया।",
  "status.checkedDevice": "इस डिवाइस पर जाँचा गया।",
  "status.checkedFallback": "इस डिवाइस पर जाँचा गया।",
  "status.checkedUnavailable": "इस डिवाइस पर जाँचा गया — सर्वर उपलब्ध नहीं।",
  "status.checking": "जाँच हो रही है…",
  "hero.emergency": "आपातकालीन",
  "hero.payDip": "10% वेतन गिरावट",
  "foir.ofTakeHome": "टेक-होम वेतन का",
};

const KN: Dictionary = {
  "language.label": "ಭಾಷೆ",
  "input.takeHome": "ಮಾಸಿಕ ಕೈಗೆ ಸಿಗುವ ವೇತನ",
  "input.takeHomeSub": "ಕಡಿತಗಳ ನಂತರ ನಿವ್ವಳ ವೇತನ",
  "input.bills": "ಮಾಸಿಕ ಜೀವನ ವೆಚ್ಚಗಳು",
  "input.billsSub": "ಬಾಡಿಗೆ, ದಿನಸಿ, ವಿದ್ಯುತ್",
  "input.emis": "ಇರುವ ಸಾಲದ ಇಎಂಐ",
  "input.savings": "ಯೋಜಿತ ಉಳಿತಾಯ ಸೇರಿಸಿ",
  "input.savingsIncluded": "ಮಾಸಿಕ ಬಫರ್‌ನಲ್ಲಿ ಸೇರಿಸಲಾಗಿದೆ",
  "input.savingsSeparate": "ಸಾಲದ ಇಎಂಐಯಿಂದ ಪ್ರತ್ಯೇಕ",
  "hero.usualMonth": "ಸಾಮಾನ್ಯ ತಿಂಗಳಲ್ಲಿ",
  "hero.left": "ಸಾಮಾನ್ಯ ತಿಂಗಳಲ್ಲಿ ಉಳಿಯುತ್ತದೆ",
  "hero.short": "ಸಾಮಾನ್ಯ ತಿಂಗಳಲ್ಲಿ ಕೊರತೆ",
  "hero.planned": "ಯೋಜಿತ",
  "hero.usual": "ಸಾಮಾನ್ಯ",
  "hero.tough": "ಕಷ್ಟದ",
  "hero.room": "ಸಾಮಾನ್ಯ ತಿಂಗಳಲ್ಲಿ ಸ್ವಲ್ಪ ಉಸಿರಾಟದ ಅವಕಾಶ ಉಳಿಯುತ್ತದೆ. ಕೆಳಗೆ ಕಷ್ಟದ ತಿಂಗಳುಗಳನ್ನು ಪರೀಕ್ಷಿಸಿ.",
  "hero.shortCopy": "ನಿಮ್ಮ ಸಾಮಾನ್ಯ ತಿಂಗಳು ಈಗಾಗಲೇ ಕೊರತೆಯಲ್ಲಿದೆ. ಚಿಕ್ಕ ಇಎಂಐ ಅಥವಾ ಕಡಿಮೆ ಮುಂಗಡ ಶುಲ್ಕ ಅದನ್ನು ಸುರಕ್ಷಿತಗೊಳಿಸಬಹುದು.",
  "hero.toughCopy": "ಕಷ್ಟದ ತಿಂಗಳು ಸ್ವಲ್ಪ ಋಣಾತ್ಮಕವಾಗುತ್ತದೆ. ತುರ್ತು ಬಫರ್ ಇಟ್ಟುಕೊಳ್ಳಿ.",
  "foir.title": "ನಿಮ್ಮ ಆದಾಯದ ಎಷ್ಟು ಭಾಗ ಸಾಲಗಳಿಗೆ ಹೋಗುತ್ತದೆ",
  "foir.explanation":
    "ಫಿಕ್ಸೆಡ್ ಆಬ್ಲಿಗೇಶನ್ ಟು ಇನ್‌ಕಮ್ ರೇಶಿಯೋ — ಒಟ್ಟು ಇಎಂಐ, ನಿವ್ವಳ ಮಾಸಿಕ ಕೈಗೆ ಸಿಗುವ ವೇತನದ ಅನುಪಾತದಲ್ಲಿ.",
  "scenarios.title": "ವೇತನ ಕಡಿಮೆಯಾದರೆ ಅಥವಾ ದೊಡ್ಡ ಖರ್ಚು ಬಂದರೆ?",
  "scenarios.payChange": "ವೇತನ ಬದಲಾವಣೆ",
  "scenarios.extraExpense": "ಈ ತಿಂಗಳ ಹೆಚ್ಚುವರಿ ಖರ್ಚು",
  "scenarios.smallSpends": "ದಿನನಿತ್ಯದ ಸಣ್ಣ ಖರ್ಚುಗಳು",
  "scenarios.smallSpendsNote":
    "ಇದು ಸಂಪಾದಿಸಬಹುದಾದ ಊಹೆ, ಅಳತೆ ಮಾಡಿದ ಖರ್ಚಲ್ಲ. ಇದನ್ನು ಸಾಮಾನ್ಯ ತಿಂಗಳ ನೋಟಕ್ಕೆ ಮಾತ್ರ ಸೇರಿಸಲಾಗುತ್ತದೆ.",
  "survival.heading": "ಯೋಜಿತ, ಸಾಮಾನ್ಯ ಮತ್ತು ಕಷ್ಟದ ತಿಂಗಳು",
  "survival.sub": "ನಿಮ್ಮ ಯೋಜನೆ, ಸಣ್ಣ ಖರ್ಚುಗಳ ನಿಜ ಜೀವನ, ಮತ್ತು ತುರ್ತು ಪರಿಸ್ಥಿತಿಯ ತಿಂಗಳು.",
  "survival.plannedMonth": "ಯೋಜಿತ ತಿಂಗಳು",
  "survival.plannedSub": "ನಿಮ್ಮ ಆದರ್ಶ ಲಿಖಿತ ಬಜೆಟ್",
  "survival.usualMonth": "ಸಾಮಾನ್ಯ ತಿಂಗಳು",
  "survival.usualSub": "ಸಣ್ಣ ಖರ್ಚುಗಳ ನಿಜ ಜೀವನ",
  "survival.toughMonth": "ಕಷ್ಟದ ತಿಂಗಳು",
  "survival.toughSub": "ತುರ್ತು ಪರಿಸ್ಥಿತಿಯ ತಿಂಗಳು",
  "actions.nextSteps": "ಮುಂದಿನ ಹೆಜ್ಜೆಗಳು · ಸಾಲದಾತರೊಂದಿಗೆ ಮಾತನಾಡಿ, ಇತರ ಆಯ್ಕೆಗಳು, ಉಳಿಸಿ ಅಥವಾ ಹಂಚಿಕೊಳ್ಳಿ",
  "common.languageHint": "ಮುಖ್ಯ ಆರ್ಥಿಕ ಲೇಬಲ್‌ಗಳು ಅನುವಾದಿತವಾಗಿವೆ. ಅಂಕಿಅಂಶಗಳು ₹ ನಲ್ಲಿಯೇ ಉಳಿಯುತ್ತವೆ.",
  "foir.incomeMissing": "ಆದಾಯ ಲಭ್ಯವಿಲ್ಲ",
  "foir.safeZone": "ಸುರಕ್ಷಿತ ವಲಯ",
  "foir.tightBuffer": "ಬಿಗಿ ಬಫರ್",
  "foir.dangerZone": "ಅಪಾಯ ವಲಯ",
  "status.preparing": "ಲೆಕ್ಕಾಚಾರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…",
  "status.checked": "ಪರಿಶೀಲಿಸಲಾಗಿದೆ.",
  "status.checkedDevice": "ಈ ಸಾಧನದಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.",
  "status.checkedFallback": "ಈ ಸಾಧನದಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.",
  "status.checkedUnavailable": "ಈ ಸಾಧನದಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ — ಸರ್ವರ್ ಲಭ್ಯವಿಲ್ಲ.",
  "status.checking": "ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…",
  "hero.emergency": "ತುರ್ತು",
  "hero.payDip": "10% ವೇತನ ಇಳಿಕೆ",
  "foir.ofTakeHome": "ಕೈಗೆ ಸಿಗುವ ವೇತನದ",
};

const TA: Dictionary = {
  "language.label": "மொழி",
  "input.takeHome": "மாதாந்திர கையில் கிடைக்கும் சம்பளம்",
  "input.takeHomeSub": "பிடித்தங்களுக்குப் பிறகு நிகர சம்பளம்",
  "input.bills": "மாதாந்திர வாழ்க்கைச் செலவுகள்",
  "input.billsSub": "வாடகை, மளிகை, மின்சாரம்",
  "input.emis": "தற்போதைய கடன் இஎம்ஐ",
  "input.savings": "திட்டமிட்ட சேமிப்பைச் சேர்க்கவும்",
  "input.savingsIncluded": "மாதாந்திர இடையகத்தில் சேர்க்கப்பட்டது",
  "input.savingsSeparate": "கடன் இஎம்ஐயிலிருந்து தனி",
  "hero.usualMonth": "வழக்கமான மாதத்தில்",
  "hero.left": "வழக்கமான மாதத்தில் மீதம்",
  "hero.short": "வழக்கமான மாதத்தில் பற்றாக்குறை",
  "hero.planned": "திட்டமிட்டது",
  "hero.usual": "வழக்கமானது",
  "hero.tough": "கடினமானது",
  "hero.room": "வழக்கமான மாதத்தில் சிறிது மூச்சுவிட இடம் உள்ளது. கீழே கடினமான மாதங்களைச் சோதிக்கவும்.",
  "hero.shortCopy": "உங்கள் வழக்கமான மாதம் ஏற்கனவே பற்றாக்குறையில் உள்ளது. சிறிய இஎம்ஐ அல்லது குறைந்த முன்பணக் கட்டணம் அதைப் பாதுகாப்பாக்கலாம்.",
  "hero.toughCopy": "கடினமான மாதம் சற்று எதிர்மறையாகிறது. அவசர இடையகத்தை வைத்திருங்கள்.",
  "foir.title": "உங்கள் வருமானத்தில் எவ்வளவு கடன்களுக்குச் செல்கிறது",
  "foir.explanation":
    "ஃபிக்ஸ்டு ஆப்ளிகேஷன் டு இன்கம் ரேஷியோ — மொத்த இஎம்ஐ, நிகர மாதாந்திர கையில் கிடைக்கும் சம்பளத்தின் விகிதம்.",
  "scenarios.title": "சம்பளம் குறைந்தால் அல்லது பெரிய செலவு வந்தால்?",
  "scenarios.payChange": "சம்பள மாற்றம்",
  "scenarios.extraExpense": "இந்த மாதம் கூடுதல் செலவு",
  "scenarios.smallSpends": "தினசரி சிறு செலவுகள்",
  "scenarios.smallSpendsNote":
    "இது திருத்தக்கூடிய அனுமானம், அளவிடப்பட்ட செலவு அல்ல. இது வழக்கமான மாதக் காட்சியில் மட்டுமே சேர்க்கப்படுகிறது.",
  "survival.heading": "திட்டமிட்ட, வழக்கமான மற்றும் கடினமான மாதம்",
  "survival.sub": "உங்கள் திட்டம், சிறு செலவுகளுடன் உண்மையான வாழ்க்கை, மற்றும் அவசரநிலை மாதம்.",
  "survival.plannedMonth": "திட்டமிட்ட மாதம்",
  "survival.plannedSub": "உங்கள் சிறந்த எழுத்துப்பூர்வ பட்ஜெட்",
  "survival.usualMonth": "வழக்கமான மாதம்",
  "survival.usualSub": "சிறு செலவுகளுடன் உண்மையான வாழ்க்கை",
  "survival.toughMonth": "கடினமான மாதம்",
  "survival.toughSub": "அவசரநிலை மாதம்",
  "actions.nextSteps": "அடுத்த படிகள் · கடனளிப்பவரிடம் பேசுங்கள், பிற வழிகள், சேமிக்கவும் அல்லது பகிரவும்",
  "common.languageHint": "முக்கிய நிதி லேபிள்கள் மொழிபெயர்க்கப்பட்டுள்ளன. எண்கள் ₹ இல் இருக்கும்.",
  "foir.incomeMissing": "வருமானம் இல்லை",
  "foir.safeZone": "பாதுகாப்பான மண்டலம்",
  "foir.tightBuffer": "இறுக்கமான இடையகம்",
  "foir.dangerZone": "ஆபத்து மண்டலம்",
  "status.preparing": "கணக்கீடு தயாராகிறது…",
  "status.checked": "சரிபார்க்கப்பட்டது.",
  "status.checkedDevice": "இந்த சாதனத்தில் சரிபார்க்கப்பட்டது.",
  "status.checkedFallback": "இந்த சாதனத்தில் சரிபார்க்கப்பட்டது.",
  "status.checkedUnavailable": "இந்த சாதனத்தில் சரிபார்க்கப்பட்டது — சேவையகம் கிடைக்கவில்லை.",
  "status.checking": "சரிபார்க்கப்படுகிறது…",
  "hero.emergency": "அவசர",
  "hero.payDip": "10% சம்பள வீழ்ச்சி",
  "foir.ofTakeHome": "கையில் கிடைக்கும் சம்பளத்தின்",
};

const DICTIONARIES: Record<Language, Dictionary> = { en: EN, hi: HI, kn: KN, ta: TA };

export function translate(language: Language, key: string): string {
  return DICTIONARIES[language][key] ?? EN[key] ?? key;
}

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  language: "en",
  setLanguage: () => {},
  t: (key) => translate("en", key),
});

const STORAGE_KEY = "arthacheck-language";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<Language>("en");

  React.useEffect(() => {
    // Hydrate after mount without a synchronous cascading render.
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === "hi" || stored === "kn" || stored === "ta" || stored === "en") {
          setLanguageState(stored);
        }
      } catch {
        // Private mode or blocked storage: keep English.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const setLanguage = React.useCallback((next: Language) => {
    setLanguageState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Language still applies for this session.
    }
  }, []);

  const value = React.useMemo<LanguageContextValue>(
    () => ({ language, setLanguage, t: (key) => translate(language, key) }),
    [language, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return React.useContext(LanguageContext);
}
