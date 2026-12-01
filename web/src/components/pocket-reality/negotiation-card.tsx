"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Check, Copy, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildNegotiationMessage,
  whatsappHref,
  type NegotiationInput,
} from "@/lib/negotiation";
import { iconSwapMotion } from "@/lib/motion-presets";

export function NegotiationCard({ input }: { input: NegotiationInput }) {
  const [copied, setCopied] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const message = React.useMemo(() => buildNegotiationMessage(input), [input]);

  if (message === null) return null;

  const copyMessage = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message);
        setCopied(true);
        return;
      }
    } catch {
      // Clipboard API can be blocked; fall back to a temporary selection.
    }
    try {
      const area = document.createElement("textarea");
      area.value = message;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const worked = document.execCommand("copy");
      area.remove();
      setCopied(worked);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-labelledby="negotiation-heading"
      data-testid="negotiation-card"
      className="surface-card scroll-mt-24 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Before you sign</p>
          <h2
            id="negotiation-heading"
            className="mt-1 font-serif text-[26px] leading-[1.1] text-ink sm:text-[30px]"
          >
            A polite message you can send
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-ink">
            Built from the exact figures and flags in your audit. No promise that a fee will be waived.
          </p>
        </div>
        <MessageCircle className="size-5 text-muted-ink" aria-hidden="true" />
      </div>

      <blockquote className="mt-5 rounded-[14px] border border-hairline bg-field p-4 text-[13px] leading-relaxed text-label">
        {message}
      </blockquote>

      <div className="mt-5 flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={copyMessage}
          data-testid="copy-message"
          className="min-h-12 rounded-[14px] border-hairline bg-surface px-5 text-[13px] text-ink hover:bg-sandbox"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={copied ? "copied" : "copy"}
              {...iconSwapMotion(reduceMotion)}
              className="flex items-center"
              aria-hidden="true"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </motion.span>
          </AnimatePresence>
          {copied ? "Copied — paste it into WhatsApp" : "Copy Message"}
        </Button>
        <Button
          type="button"
          asChild
          className="min-h-12 rounded-[14px] bg-ink px-5 text-[13px] text-on-ink hover:bg-ink-hover"
        >
          <a href={whatsappHref(message)} target="_blank" rel="noopener noreferrer">
            Open in WhatsApp
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </Button>
      </div>
    </section>
  );
}
