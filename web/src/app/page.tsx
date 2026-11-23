import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-4 px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">ArthaCheck</h1>
      <p className="text-muted-ink">V2 scaffold — design tokens and quality harness.</p>
      <Link href="/tokens" className="inline-flex min-h-12 w-fit items-center text-action underline underline-offset-4">
        View design tokens →
      </Link>
    </main>
  );
}
