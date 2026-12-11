"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Download, Pause, Play, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sharePlainText, type ShareData } from "@/lib/actions";
import {
  buildExplainer,
  configuredTtsEndpoint,
  VERNACULAR_OPTIONS,
  type VernacularId,
} from "@/lib/vernacular";
import { iconSwapMotion } from "@/lib/motion-presets";

export function FamilyVerdictCard({ data }: { data: ShareData }) {
  const [activeLanguage, setActiveLanguage] = React.useState<VernacularId | null>(null);
  const [audioState, setAudioState] = React.useState<"idle" | "playing" | "unavailable">("idle");
  const [shareStatus, setShareStatus] = React.useState("");
  const [shared, setShared] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  const stopAudio = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    audioRef.current?.pause();
    audioRef.current = null;
    setAudioState("idle");
  }, []);

  React.useEffect(() => stopAudio, [stopAudio]);

  const play = async (id: VernacularId) => {
    if (activeLanguage === id && audioState === "playing") {
      stopAudio();
      return;
    }
    stopAudio();
    setActiveLanguage(id);

    const option = VERNACULAR_OPTIONS.find((item) => item.id === id)!;
    const text = buildExplainer(id, data);
    const endpoint = configuredTtsEndpoint();

    if (endpoint) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: option.lang, text }),
        });
        const payload: unknown = await response.json();
        const audioUrl =
          typeof payload === "object" && payload !== null && "audioUrl" in payload
            ? (payload as { audioUrl?: unknown }).audioUrl
            : null;
        if (response.ok && typeof audioUrl === "string" && /^https:\/\//.test(audioUrl)) {
          const audio = new Audio(audioUrl);
          audioRef.current = audio;
          audio.onended = () => setAudioState("idle");
          await audio.play();
          setAudioState("playing");
          return;
        }
      } catch {
        // Fall through to the local device voice.
      }
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = option.lang;
      utterance.rate = 0.95;
      const voice = window.speechSynthesis
        .getVoices()
        .find((candidate) => candidate.lang.toLowerCase().startsWith(option.lang.slice(0, 2).toLowerCase()));
      if (voice) utterance.voice = voice;
      utterance.onend = () => setAudioState("idle");
      utterance.onerror = () => setAudioState("unavailable");
      window.speechSynthesis.speak(utterance);
      setAudioState("playing");
      return;
    }
    setAudioState("unavailable");
  };

  const renderVerdictCanvas = async (): Promise<HTMLCanvasElement> => {
    if (typeof document !== "undefined" && document.fonts?.ready) {
      await document.fonts.ready;
    }
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    ctx.fillStyle = "#F5F4F0";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(48, 48, 984, 1254);
    ctx.strokeStyle = "#E8E6DF";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, 984, 1254);

    ctx.fillStyle = "#6B685F";
    ctx.font = "500 26px Geist, sans-serif";
    ctx.fillText("ARTHACHECK · VERDICT", 104, 132);

    ctx.fillStyle = "#14130F";
    ctx.font = "400 84px 'Instrument Serif', Georgia, serif";
    ctx.fillText("What this loan", 104, 250);
    ctx.fillText("really means.", 104, 340);

    const rows: [string, string][] = [
      ["Cash in Hand", data.cashInHand],
      ["Total Interest", data.totalInterest],
      ["Safety Rating", data.safetyRating],
    ];
    let y = 500;
    for (const [label, value] of rows) {
      ctx.fillStyle = "#6B685F";
      ctx.font = "500 26px Geist, sans-serif";
      ctx.fillText(label, 104, y);
      ctx.fillStyle = "#14130F";
      ctx.font = "500 44px 'Geist Mono', monospace";
      ctx.fillText(value, 104, y + 64);
      ctx.strokeStyle = "#EEECE6";
      ctx.beginPath();
      ctx.moveTo(104, y + 104);
      ctx.lineTo(976, y + 104);
      ctx.stroke();
      y += 190;
    }

    ctx.fillStyle = "#6B685F";
    ctx.font = "400 24px Geist, sans-serif";
    ctx.fillText("Simulation only · not a credit score, offer or approval.", 104, 1160);
    ctx.fillText("Exact take-home pay is never shown or stored in this image.", 104, 1204);
    return canvas;
  };

  const shareVerdict = async () => {
    setShareStatus("Preparing image…");
    try {
      const canvas = await renderVerdictCanvas();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Image encoding failed");
      const file = new File([blob], "arthacheck-verdict.png", { type: "image/png" });

      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: sharePlainText(data) });
        setShareStatus("Shared via your device. Salary was never included.");
        setShared(true);
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "arthacheck-verdict.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setShareStatus("Verdict image download started. Salary is not shown.");
      setShared(true);
    } catch {
      setShareStatus("Could not create the image on this device.");
      setShared(false);
    }
  };

  return (
    <section
      aria-labelledby="family-verdict-heading"
      data-testid="family-verdict-card"
      className="surface-card scroll-mt-24 p-5 sm:p-7"
    >
      <p className="eyebrow">Family verdict</p>
      <h2
        id="family-verdict-heading"
        className="mt-1 font-serif text-[26px] leading-[1.1] text-ink sm:text-[30px]"
      >
        Take the numbers home
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-ink">
        A short voice note and a shareable card for the person who signs with you. No take-home pay figure is
        ever shown.
      </p>

      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-[12px] text-muted-ink">Cash in Hand</dt>
          <dd className="tabular-figures mt-1 font-mono text-[20px] text-ink">{data.cashInHand}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-muted-ink">Total Interest</dt>
          <dd className="tabular-figures mt-1 font-mono text-[20px] text-ink">{data.totalInterest}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-muted-ink">Safety Rating</dt>
          <dd className="mt-1 text-[16px] text-ink">{data.safetyRating}</dd>
        </div>
      </dl>

      <div className="mt-6 border-t border-hairline pt-5">
        <p className="eyebrow">~20-second audio explainer</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {VERNACULAR_OPTIONS.map((option) => (
            <Button
              key={option.id}
              type="button"
              variant="outline"
              data-testid={`audio-${option.id}`}
              aria-pressed={activeLanguage === option.id && audioState === "playing"}
              onClick={() => play(option.id)}
              className="min-h-12 rounded-pill border-hairline bg-surface px-4 text-[13px] text-ink hover:bg-sandbox"
            >
              {activeLanguage === option.id && audioState === "playing" ? (
                <Pause className="size-4" aria-hidden="true" />
              ) : (
                <Play className="size-4" aria-hidden="true" />
              )}
              {option.label}
            </Button>
          ))}
        </div>

        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-sandbox" aria-hidden="true">
          <div
            className="h-full bg-ink transition-[width] duration-[20000ms] ease-linear motion-reduce:transition-none"
            style={{ width: audioState === "playing" ? "100%" : "0%" }}
          />
        </div>

        {activeLanguage && (
          <div className="mt-3 rounded-[14px] border border-hairline bg-field p-4">
            <p className="text-[12px] font-medium text-ink">
              {audioState === "unavailable"
                ? "No voice is available on this device — read the transcript below."
                : audioState === "playing"
                  ? `${VERNACULAR_OPTIONS.find((item) => item.id === activeLanguage)?.spokenLanguage} · ${
                      configuredTtsEndpoint() ? "configured TTS provider" : "device voice"
                    }`
                  : "Audio stopped."}
            </p>
            <p
              data-testid="audio-transcript"
              lang={VERNACULAR_OPTIONS.find((item) => item.id === activeLanguage)?.lang}
              className="mt-2 text-[13px] leading-relaxed text-label"
            >
              {buildExplainer(activeLanguage, data)}
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-hairline pt-5">
        <Button
          type="button"
          data-testid="share-verdict"
          onClick={shareVerdict}
          className="min-h-12 rounded-[14px] bg-ink px-5 text-[13px] text-on-ink hover:bg-ink-hover"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={shared ? "shared" : "share"}
              {...iconSwapMotion(reduceMotion)}
              className="flex items-center"
              aria-hidden="true"
            >
              {shared ? <Check className="size-4" /> : <Share2 className="size-4" />}
            </motion.span>
          </AnimatePresence>
          {shared ? "Shared — take-home pay never included" : "Share Verdict Image"}
        </Button>
        <p aria-live="polite" className="mt-2 text-[12px] text-muted-ink">
          {shareStatus || "WhatsApp-ready PNG · shows only Cash in Hand, Total Interest and Safety Rating."}
        </p>
        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-ink">
          <Download className="size-3.5" aria-hidden="true" />
          Downloads a PNG when device sharing is unavailable.
        </p>
      </div>
    </section>
  );
}
