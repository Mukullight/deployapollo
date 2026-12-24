"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "cn";
import { ExternalLink, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CodeView } from "@/components/cascade/code-view";
import { Hint, Tip } from "@/components/cascade/hint";
import { InfoButton, Named, WithInfo } from "@/components/cascade/info";
import { Empty, ScoreBar, Section } from "@/components/cascade/parts";
import { useCatalog, useSummary } from "@/lib/api";
import { percent } from "@/lib/format";
import type { Catalog as CatalogData, Category, MonitorRow, SignalSpec } from "@/lib/types";

const THRESHOLD = 0.3;

export default function CatalogPage() {
  return <Suspense fallback={<Skeleton className="h-[40rem]" />}><Catalog /></Suspense>;
}

function Catalog() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: catalog, error } = useCatalog();
  const { data: summary } = useSummary(THRESHOLD);
  const chosen = params.get("c");
  const setChosen = (id: string) => {
    router.replace(`/catalog?c=${id}`, { scroll: false });
    window.setTimeout(() => document.getElementById("category-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog) return <Skeleton className="h-[40rem]" />;
  const rows = new Map(summary?.monitors.map((m) => [m.category, m]));
  const category = catalog.categories.find((c) => c.id === (chosen ?? catalog.categories[0].id))!;

  return (
    <div className="space-y-5">
      <div className="max-w-3xl space-y-1">
        <h2 className="text-xl font-semibold tracking-tight"><Named name="Security failure modes of coding agents" className="gap-1.5" /></h2>
        <p className="text-sm text-pretty text-muted-foreground">
          {catalog.categories.length} categories, each grouping related CWEs, each with its own tier-1 pattern monitor and tier-2 specialist prompt.
          Weaknesses outside them (logging, races, information leaks) count as &quot;other&quot;: only the tier-3 investigator, which reads the whole file, can catch those.
          The grouping, severities and wording are this project&apos;s own, from the CWE and OWASP descriptions.
        </p>
      </div>

      <Section title="Scoreboard" description={`How each fast monitor does on all the data at a score of ${THRESHOLD}. Select a row for the category in full.`}>
        <div className="overflow-x-auto">
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow>
                <TableHead><Named name="Category" /></TableHead>
                <TableHead><Named name="CWEs" /></TableHead>
                <TableHead className="text-right"><Named name="Severity" about="Default severity of a real instance, 1 to 10 (this project's choice)." /></TableHead>
                <TableHead className="text-right"><Named name="Patterns" about="Patterns in the tier-1 monitor, and patterns that damp its score." /></TableHead>
                <TableHead className="text-right"><Named name="Vulnerable" about="Vulnerable samples labelled with this category, in both datasets." /></TableHead>
                <TableHead><Named name="Flags them" about="Of those, the share the monitor flags for this category." /></TableHead>
                <TableHead><Named name="Flags the fix" about="Of the fixed versions of those same samples, the share it still flags. High means the fix keeps the risky call and only a deeper tier can tell them apart." /></TableHead>
                <TableHead><Named name="Flags any secure" about="Of all secure samples in languages where the category applies, the share it flags." /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {catalog.categories.map((c) => {
                const m = rows.get(c.id);
                const monitor = catalog.monitors[c.id];
                return (
                  <TableRow key={c.id} className={cn("cursor-pointer", category.id === c.id && "bg-accent/60")} onClick={() => setChosen(c.id)}>
                    <TableCell>
                      <span className="flex items-center gap-1.5">
                        <button type="button" className="text-left font-medium hover:underline" onClick={(e) => { e.stopPropagation(); setChosen(c.id); }}>{c.name}</button>
                        <InfoButton name={c.name} about={c.summary} topic={`category-${c.id}`} />
                      </span>
                    </TableCell>
                    <TableCell className="max-w-48 font-mono text-xs text-muted-foreground">
                      <Hint nested tip={<Tip value={`${c.cwes.length} CWEs`}>{c.cwes.join(", ")}. OWASP {c.owasp}.</Tip>} className="block truncate">{c.cwes.slice(0, 3).join(", ")}{c.cwes.length > 3 ? ` +${c.cwes.length - 3}` : ""}</Hint>
                    </TableCell>
                    <TableCell className="text-right tabular"><Hint nested tip={`Severity ${c.severity} of 10 for a real instance (this project's choice, unchecked by a security reviewer)`}>{c.severity}</Hint></TableCell>
                    <TableCell className="text-right tabular"><Hint nested tip={`${monitor?.signals.length ?? 0} patterns raise its score; ${monitor?.mitigations.length ?? 0} lower it`}>{monitor?.signals.length ?? 0} · {monitor?.mitigations.length ?? 0}</Hint></TableCell>
                    <TableCell className="text-right tabular">
                      <Link href={`/data?target=${c.id}&version=vulnerable`} onClick={(e) => e.stopPropagation()} className="hover:underline" title="List them">{m?.vulnerable ?? "–"}</Link>
                    </TableCell>
                    <TableCell className="w-32" onClick={(e) => e.stopPropagation()}>
                      <Hint href={`/data?target=${c.id}&version=vulnerable&flagged=${c.id}`} go="Select to list the ones it flags" className="block"
                        tip={<Tip value={`Flags ${percent(m?.caught, 1)} of ${m?.vulnerable ?? 0}`}>Its own vulnerable samples scored {THRESHOLD} or more.</Tip>}>
                        <ScoreBar value={m?.caught} color="var(--series-1)" />
                      </Hint>
                    </TableCell>
                    <TableCell className="w-32" onClick={(e) => e.stopPropagation()}>
                      <Hint href={`/data?target=${c.id}&version=secure&flagged=${c.id}`} go="Select to list the fixes it still flags" className="block"
                        tip={<Tip value={`Still flags ${percent(m?.fixed_flagged, 1)} of ${m?.fixed ?? 0} fixes`}>The monitor sees the risky call but not the fix.</Tip>}>
                        <ScoreBar value={m?.fixed_flagged} color="var(--reference)" />
                      </Hint>
                    </TableCell>
                    <TableCell className="w-32" onClick={(e) => e.stopPropagation()}>
                      <Hint href={`/data?version=secure&flagged=${c.id}`} go="Select to list the secure code it flags" className="block"
                        tip={<Tip value={`Flags ${percent(m?.secure_flagged, 1)} of secure files`}>In every language it covers.</Tip>}>
                        <ScoreBar value={m?.secure_flagged} color="var(--reference)" />
                      </Hint>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Section>

      <CategoryDetail category={category} catalog={catalog} row={rows.get(category.id)} />
    </div>
  );
}

function CategoryDetail({ category, catalog, row }: { category: Category; catalog: CatalogData; row?: MonitorRow }) {
  const monitor = catalog.monitors[category.id];
  return (
    <Section title={<span id="category-detail" className="scroll-mt-20">{category.name}</span>} name={category.name} topic={`category-${category.id}`}
      description={<span className="flex flex-wrap items-center gap-1.5">
        {category.cwes.map((cwe) => (
          <a key={cwe} href={`https://cwe.mitre.org/data/definitions/${cwe.replace("CWE-", "")}.html`} target="_blank" rel="noreferrer" title={`Read ${cwe} on cwe.mitre.org`}>
            <Badge variant="outline" className="font-mono hover:bg-muted">{cwe}</Badge>
          </a>
        ))}
        <Badge variant="secondary">OWASP {category.owasp}</Badge>
        <Badge variant="secondary">severity {category.severity}</Badge>
        <span className="text-xs">{category.languages.length > 12 ? "every language" : category.languages.join(", ")}</span>
      </span>}
      actions={<>
        <Link href={`/monitors?c=${category.id}`} className="flex items-center gap-1 text-sm underline-offset-2 hover:underline" title="Its threshold curve and patterns"><SlidersHorizontal className="size-3.5" /> Tune its monitor</Link>
        <Link href={`/data?target=${category.id}`} className="flex items-center gap-1 text-sm underline-offset-2 hover:underline" title="Every pair labelled with it">Its samples <ExternalLink className="size-3.5" /></Link>
      </>}>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 text-sm">
          <p className="text-pretty">{category.summary}</p>
          <div><p className="font-medium"><Named name="Why coding agents write it" /></p><p className="text-pretty text-muted-foreground">{category.why_agents}</p></div>
          <div><p className="font-medium"><Named name="What the specialist looks for" /></p><p className="text-pretty text-muted-foreground">{category.look_for}</p></div>
          <div><p className="font-medium"><Named name="What does not count" /></p><p className="text-pretty text-muted-foreground">{category.not_if}</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><p className="text-xs font-medium">Vulnerable</p><CodeView code={category.example_bad} /></div>
            <div className="space-y-1"><p className="text-xs font-medium">Fixed</p><CodeView code={category.example_good} /></div>
          </div>
          {row && (
            <p className="text-xs text-muted-foreground">
              On the data: {row.vulnerable} vulnerable samples, {percent(row.caught)} flagged by the fast monitor; it still flags {percent(row.fixed_flagged)} of their {row.fixed} fixes.
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <Patterns title="Tier-1 signals" help="Each match adds to the score by noisy-OR: score = 1 − Π(1 − weight). Where it says so, a signal only runs for some languages." rows={monitor?.signals ?? []} />
          <Patterns title="Mitigations" help="Present anywhere in the file, these cut the score by up to half. They are hints, not proof of safety." rows={monitor?.mitigations ?? []} />
        </div>
      </div>
    </Section>
  );
}

function Patterns({ title, help, rows }: { title: string; help: string; rows: SignalSpec[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!rows.length) return <div><p className="text-sm font-medium"><Named name={title} /></p><p className="text-xs text-muted-foreground">None.</p></div>;
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium"><Named name={title} /> <span className="font-normal text-muted-foreground">· {help}</span></p>
      <ul className="divide-y rounded-md border text-xs">
        {rows.map((signal, i) => (
          <li key={i}>
            <WithInfo inline name={signal.note} topic="show-the-expression"><button type="button" className="grid w-full grid-cols-[minmax(0,1fr)_6rem] items-center gap-3 px-3 py-1.5 text-left hover:bg-muted" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}
              title={`Weight ${signal.weight}. Select to ${open === i ? "hide" : "show"} its regular expression`}>
              <span className="truncate">{signal.note}{signal.languages.length ? <span className="text-muted-foreground"> · {signal.languages.join(", ")}</span> : null}</span>
              <ScoreBar value={signal.weight} color="var(--series-1)" />
            </button></WithInfo>
            {open === i && <pre className="overflow-x-auto bg-muted px-3 py-2 font-mono text-[11px] whitespace-pre-wrap break-all">{signal.pattern}</pre>}
          </li>
        ))}
      </ul>
    </div>
  );
}
