"use client";

import Link from "next/link";
import { CtaArrow } from "@/components/ui/cta-arrow";

/** Honest empty state for unknown, expired or corrupted check sessions. */
export function MissingCheckSession({ id }: { id: string }) {
  return (
    <main className="app-shell py-10 sm:py-14">
      <p className="eyebrow">Check not found</p>
      <h1 className="display-heading mt-2 font-serif text-[36px] leading-[1.05] text-ink sm:text-[48px]">
        This check isn&apos;t available in this tab.
      </h1>
      <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-muted-ink">
        Sessions live only in this tab and are never in the address bar, so a
        fresh tab, cleared storage, or an old link starts clean. Nothing was
        guessed or restored. The reference was{" "}
        <span className="tabular-figures">{id.slice(0, 8)}…</span>
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/"
          className="group inline-flex min-h-12 items-center rounded-[14px] bg-ink px-6 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
        >
          Start a new check <CtaArrow />
        </Link>
        <Link
          href="/compare"
          className="inline-flex min-h-12 items-center rounded-[14px] border border-hairline bg-surface px-6 text-[15px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
        >
          Compare two loans
        </Link>
      </div>
    </main>
  );
}
