/** M6 vernacular explainer scripts. Inputs are share-safe: never salary. */

import type { ShareData } from "./actions";

export type VernacularId = "hi" | "kn" | "ta";

export interface VernacularOption {
  id: VernacularId;
  label: string;
  lang: string;
  spokenLanguage: string;
}

export const VERNACULAR_OPTIONS: readonly VernacularOption[] = [
  { id: "hi", label: "🔊 Listen in Hindi", lang: "hi-IN", spokenLanguage: "Hindi" },
  { id: "kn", label: "ಕನ್ನಡ", lang: "kn-IN", spokenLanguage: "Kannada" },
  { id: "ta", label: "தமிழ்", lang: "ta-IN", spokenLanguage: "Tamil" },
] as const;

/**
 * Roughly 20 seconds when read at a conversational pace. Every sentence is a
 * simulation statement; none claims approval, eligibility or a credit score.
 */
export function buildExplainer(id: VernacularId, data: ShareData): string {
  if (id === "hi") {
    return (
      `यह अर्थचेक का अनुमान है, ऋण स्वीकृति नहीं। आपके खाते में ${data.cashInHand} पहुँचते हैं। ` +
      `कुल ब्याज और शुल्क ${data.totalInterest} है। सुरक्षा रेटिंग: ${data.safetyRating}। ` +
      "हस्ताक्षर करने से पहले केएफएस और हर शुल्क जाँच लें।"
    );
  }
  if (id === "kn") {
    return (
      `ಇದು ಅರ್ಥಚೆಕ್ ಅಂದಾಜು, ಸಾಲದ ಅನುಮೋದನೆಯಲ್ಲ. ನಿಮ್ಮ ಖಾತೆಗೆ ${data.cashInHand} ತಲುಪುತ್ತದೆ. ` +
      `ಒಟ್ಟು ಬಡ್ಡಿ ಮತ್ತು ಶುಲ್ಕ ${data.totalInterest}. ಸುರಕ್ಷತೆಯ ರೇಟಿಂಗ್: ${data.safetyRating}. ` +
      "ಸಹಿ ಮಾಡುವ ಮೊದಲು ಕೆಎಫ್ಎಸ್ ಮತ್ತು ಪ್ರತಿ ಶುಲ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ."
    );
  }
  return (
    `இது அர்த்தசெக் மதிப்பீடு, கடன் ஒப்புதல் அல்ல. உங்கள் கணக்கில் ${data.cashInHand} கிடைக்கிறது. ` +
    `மொத்த வட்டி மற்றும் கட்டணம் ${data.totalInterest}. பாதுகாப்பு மதிப்பீடு: ${data.safetyRating}. ` +
    "கையொப்பமிடுவதற்கு முன் KFS-ல் உள்ள ஒவ்வொரு கட்டணத்தையும் சரிபார்க்கவும்."
  );
}

/**
 * Optional hosted TTS (Bhashini / Sarvam / Edge TTS proxy). When no endpoint is
 * configured the component uses the browser's local speech synthesis and says
 * so honestly instead of claiming a provider was used.
 */
export function configuredTtsEndpoint(): string | null {
  const endpoint = process.env.NEXT_PUBLIC_TTS_ENDPOINT;
  return endpoint && /^https:\/\//.test(endpoint) ? endpoint : null;
}
