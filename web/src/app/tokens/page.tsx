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
  { name: "Canvas", css: "bg-canvas", label: "--canvas", value: "#F5F4F0", ink: "text-ink" },
  { name: "Surface", css: "bg-surface", label: "--surface", value: "#FFFFFF", ink: "text-ink" },
  { name: "Hairline", css: "bg-hairline", label: "--hairline", value: "#E8E6DF", ink: "text-ink" },
  { name: "Primary ink", css: "bg-ink", label: "--ink", value: "#14130F", ink: "text-on-ink" },
  { name: "Label ink", css: "bg-label", label: "--label", value: "#4A4840", ink: "text-on-ink" },
  { name: "Muted ink", css: "bg-muted-ink", label: "--muted-ink", value: "#6B685F", ink: "text-on-ink" },
  { name: "Action", css: "bg-action", label: "--action", value: "#14130F", ink: "text-action-ink" },
  { name: "Truth panel", css: "bg-dark", label: "--dark", value: "#0F1411", ink: "text-light" },
  { name: "Light on dark", css: "bg-light", label: "--light", value: "#F2EFE8", ink: "text-light-ink" },
  { name: "Mint", css: "bg-mint", label: "--mint", value: "#7DD3A8", ink: "text-light-ink" },
  { name: "Mint ink", css: "bg-mint-ink", label: "--mint-ink", value: "#1F7A55", ink: "text-on-ink" },
  { name: "Amber", css: "bg-amber", label: "--amber", value: "#F2B26B", ink: "text-light-ink" },
  { name: "Amber ink", css: "bg-amber-ink", label: "--amber-ink", value: "#8A4B0F", ink: "text-on-ink" },
  { name: "Danger", css: "bg-danger", label: "--danger", value: "#B42318", ink: "text-on-ink" },
  { name: "Shock tint", css: "bg-shock-tint", label: "--shock-tint", value: "#FEF2F2", ink: "text-ink" },
  { name: "Sandbox", css: "bg-sandbox", label: "--sandbox", value: "#F1EFE8", ink: "text-ink" },
  { name: "Field", css: "bg-field", label: "--field", value: "#FCFBF9", ink: "text-ink" },
  { name: "Field border", css: "bg-field-border", label: "--field-border", value: "#E1DFD7", ink: "text-ink" },
  { name: "Divider", css: "bg-divider", label: "--divider", value: "#EEECE6", ink: "text-ink" },
  { name: "Tab track", css: "bg-tab-track", label: "--tab-track", value: "#EAE8E1", ink: "text-ink" },
] as const;

export default function TokensPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">ArthaCheck V2</p>
          <h1 className="font-serif text-[40px] leading-[1.05] text-ink sm:text-[52px]">Design tokens</h1>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="surface-card lg:col-span-2">
          <CardHeader>
            <CardTitle>Palette</CardTitle>
            <CardDescription>Exact warm editorial colours from the redesign reference.</CardDescription>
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
            <CardDescription>Geist for UI, Instrument Serif for editorial figures, Geist Mono tabular numerals for money.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-serif text-[32px] leading-none text-ink">True APR 23.7%</p>
            <p className="tabular-figures text-2xl">₹1,00,000</p>
            <p className="tabular-figures text-lg text-amber-ink">18.4%</p>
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
                <TabsTrigger value="a" className="touch-target">Scan offer</TabsTrigger>
                <TabsTrigger value="b" className="touch-target">Rough numbers</TabsTrigger>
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
            <CardTitle>Figure motion</CardTitle>
            <CardDescription>350ms eased interpolation for figures; spring 400/30 for physical gestures. Tabular numerals stay aligned.</CardDescription>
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
