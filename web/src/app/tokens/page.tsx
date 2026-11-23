import Link from "next/link";
import { SpringDemo } from "@/components/spring-demo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const TOKENS = [
  { name: "Canvas", css: "bg-canvas", label: "--canvas", value: "#F8FAFC", ink: "text-ink" },
  { name: "Surface", css: "bg-surface", label: "--surface", value: "#FFFFFF", ink: "text-ink" },
  { name: "Hairline", css: "bg-hairline", label: "--hairline", value: "#E2E8F0", ink: "text-ink" },
  { name: "Primary ink", css: "bg-ink", label: "--ink", value: "#0F172A", ink: "text-surface" },
  { name: "Muted ink", css: "bg-muted-ink", label: "--muted-ink", value: "#475569", ink: "text-surface" },
  { name: "Action", css: "bg-action", label: "--action", value: "#1E40AF", ink: "text-surface" },
  { name: "Safe", css: "bg-safe", label: "--safe", value: "#059669", ink: "text-surface" },
  { name: "Caution", css: "bg-caution", label: "--caution", value: "#D97706", ink: "text-surface" },
  { name: "Danger", css: "bg-danger", label: "--danger", value: "#DC2626", ink: "text-surface" },
  { name: "Shock tint", css: "bg-shock-tint", label: "--shock-tint", value: "#FEF2F2", ink: "text-ink" },
  { name: "Sandbox", css: "bg-sandbox", label: "--sandbox", value: "#F1F5F9", ink: "text-ink" },
] as const;

export default function TokensPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-ink">ArthaCheck V2</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Design tokens</h1>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="surface-card lg:col-span-2">
          <CardHeader>
            <CardTitle>Palette</CardTitle>
            <CardDescription>Exact ArthaCheck colours from the UI specification.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {TOKENS.map((token) => (
              <div key={token.label} className={`rounded-input border border-hairline p-3 ${token.css} ${token.ink}`}>
                <p className="text-sm font-semibold">{token.name}</p>
                <p className={`tabular-figures mt-2 text-xs ${token.ink}`}>{token.value}</p>
                <p className={`mt-1 text-[11px] opacity-80 ${token.ink}`}>{token.label}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="surface-card lg:col-span-2">
          <CardHeader>
            <CardTitle>Typography &amp; figures</CardTitle>
            <CardDescription>Plus Jakarta Sans for UI, JetBrains Mono tabular numerals for money.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-base font-semibold">Cash in Hand ₹94,800</p>
            <p className="tabular-figures text-2xl">₹1,00,000</p>
            <p className="tabular-figures text-lg text-caution">18.4%</p>
          </CardContent>
        </Card>

        <Card className="surface-card lg:col-span-2">
          <CardHeader>
            <CardTitle>Responsive UI primitives</CardTitle>
            <CardDescription>shadcn/ui components using the mapped ArthaCheck theme.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Button className="touch-target">Primary action</Button>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input aria-label="Loan amount" inputMode="numeric" placeholder="₹1,00,000" className="touch-target rounded-input" />
              <Skeleton className="h-12 w-full rounded-input" />
            </div>
            <Tabs defaultValue="a">
              <TabsList>
                <TabsTrigger value="a" className="touch-target">Scan Loan Offer</TabsTrigger>
                <TabsTrigger value="b" className="touch-target">I Only Have Rough Numbers</TabsTrigger>
              </TabsList>
              <TabsContent value="a">Document entry surface.</TabsContent>
              <TabsContent value="b">Manual entry surface.</TabsContent>
            </Tabs>
            <div className="rounded-input bg-sandbox px-4">
              <Slider
                defaultValue={[40]}
                min={0}
                max={100}
                aria-label="Income change"
                className="min-h-12 [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:after:-inset-[12px]"
              />
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="link" className="touch-target">FOIR</Button>
              </TooltipTrigger>
              <TooltipContent>FOIR uses your own numbers in later milestones.</TooltipContent>
            </Tooltip>
          </CardContent>
        </Card>

        <Card className="surface-card lg:col-span-2">
          <CardHeader>
            <CardTitle>Spring figures</CardTitle>
            <CardDescription>motion/react with stiffness 400, damping 30; tabular numerals stay aligned.</CardDescription>
          </CardHeader>
          <CardContent>
            <SpringDemo />
          </CardContent>
        </Card>
      </div>

      <footer className="mt-8">
        <Link href="/" className="inline-flex min-h-12 items-center text-action underline underline-offset-4">← Back to shell</Link>
      </footer>
    </main>
  );
}
