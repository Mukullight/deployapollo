"use client";

import { Suspense, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download } from "@/components/cascade/download";
import { Hint, Tip } from "@/components/cascade/hint";
import { Named, WithInfo } from "@/components/cascade/info";
import { Empty, FieldName, Label, Section } from "@/components/cascade/parts";
import { SampleDialog } from "@/components/cascade/sample-dialog";
import { get, useCatalog, useSamples, useSummary } from "@/lib/api";
import { categoryName, micros, number, SIDE, sourceName } from "@/lib/format";
import { useDebounced } from "@/lib/use-debounced";
import type { Catalog, DataSummary, SampleRow } from "@/lib/types";

const PAGE = 50;

export default function DataPage() {
  return <Suspense fallback={<Skeleton className="h-[40rem]" />}><Data /></Suspense>;
}

/** Every filter the page understands. They live in the address, so other pages can link to a filtered list. */
const KEYS = ["source", "target", "version", "language", "split", "flag", "flagged", "unflagged", "signal", "threshold"] as const;
type Key = (typeof KEYS)[number];
const ALL = "all";

function Data() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const { data: catalog, error } = useCatalog();
  const { data: summary } = useSummary(0.3);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [page, setPage] = useState(0);
  const filters = useMemo(() => Object.fromEntries(KEYS.map((k) => [k, params.get(k) ?? ALL])) as Record<Key, string>, [params]);
  const open = params.get("sample");
  const q = useDebounced(search, 250);
  const query = useMemo(() => {
    const out = new URLSearchParams();
    KEYS.forEach((k) => filters[k] !== ALL && out.set(k, filters[k]));
    if (q) out.set("q", q);
    return out;
  }, [filters, q]);
  const paged = useMemo(() => {
    const out = new URLSearchParams(query);
    out.set("offset", String(page * PAGE));
    out.set("limit", String(PAGE));
    return out.toString();
  }, [query, page]);
  const { data: samples, error: listError, isLoading } = useSamples(paged);

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog) return <Skeleton className="h-[40rem]" />;
  const threshold = filters.threshold !== ALL ? Number(filters.threshold) : 0.3;
  const address = (changes: Partial<Record<Key | "sample" | "q", string | null>>) => {
    const out = new URLSearchParams(params.toString());
    Object.entries(changes).forEach(([k, v]) => (v == null || v === ALL || v === "" ? out.delete(k) : out.set(k, v)));
    const text = out.toString();
    return text ? `${path}?${text}` : path;
  };
  const set = (key: Key, value: string | null) => { router.replace(address({ [key]: value }), { scroll: false }); setPage(0); };
  const openSample = (id: string | null) => router.replace(address({ sample: id }), { scroll: false });
  const pages = samples ? Math.max(1, Math.ceil(samples.total / PAGE)) : 1;
  const name = (id: string) => categoryName(catalog.categories, id);
  const signal = filters.signal !== ALL ? filters.signal.split(":") : null;
  const signalNote = signal ? catalog.monitors[signal[0]]?.[signal[1] === "mitigation" ? "mitigations" : "signals"]?.[Number(signal[2])]?.note : null;
  const chips: [Key, string][] = [
    ...(filters.flagged !== ALL ? [["flagged", `Flagged as ${name(filters.flagged)}`]] as [Key, string][] : []),
    ...(filters.unflagged !== ALL ? [["unflagged", `Not flagged as ${name(filters.unflagged)}`]] as [Key, string][] : []),
    ...(signal ? [["signal", `${name(signal[0])} pattern: ${signalNote ?? signal[2]}`]] as [Key, string][] : []),
    ...(filters.threshold !== ALL ? [["threshold", `Tier-1 threshold ${threshold.toFixed(2)}`]] as [Key, string][] : []),
  ];

  async function everything() {
    const rows: SampleRow[] = [];
    for (let offset = 0; ; offset += 200) {
      const chunk = new URLSearchParams(query);
      chunk.set("offset", String(offset));
      chunk.set("limit", "200");
      const got = await get<{ total: number; rows: SampleRow[] }>(`/api/data/samples?${chunk}`);
      rows.push(...got.rows);
      if (rows.length >= got.total || !got.rows.length) break;
    }
    return rows.map((r) => [r.id, r.source, r.version, r.target, r.cwe, r.cwe_name, r.language, r.split, r.lines, r.top, r.flags.join(" ")]);
  }

  return (
    <div className="space-y-5">
      <div className="max-w-3xl space-y-1">
        <h2 className="text-xl font-semibold tracking-tight"><Named name="Vulnerable and fixed code" className="gap-1.5" /></h2>
        <p className="text-sm text-pretty text-muted-foreground">
          Every sample is one half of a pair: a vulnerable version and its fix, written for the same task. Comments are removed and names that give the label away are renamed before any monitor sees the code.
          Pairs are split at random into a tune half (for choosing thresholds) and a test half (for reporting).
        </p>
      </div>

      {summary ? <Sources summary={summary} catalog={catalog} onTarget={(t) => set("target", t)} onSource={(s) => set("source", s)} /> : <Skeleton className="h-48" />}

      <Section title="Samples" description={samples ? `${number(samples.total)} match. Select one to read it with every tier's evidence, or beside its pair.` : "Loading the data and scoring tier 1 (a few seconds the first time)…"}
        actions={samples && samples.total > 0 && <Download name="samples" what={`all ${number(samples.total)} matching samples`}
          header={["id", "source", "version", "labelled", "cwe", "cwe_name", "language", "half", "lines", "top_tier1", "flags"]} rows={everything} />}>
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Pick label="Dataset" value={filters.source} onChange={(v) => set("source", v)} options={catalog.sources.map((s) => ({ value: s.id, label: sourceName(s.id) }))} />
          <Pick label="Weakness" value={filters.target} onChange={(v) => set("target", v)}
            options={[...catalog.categories.map((c) => ({ value: c.id, label: c.short })), { value: "other", label: "Other" }]} />
          <Pick label="Label" value={filters.version} onChange={(v) => set("version", v)} options={[{ value: "vulnerable", label: "Vulnerable" }, { value: "secure", label: "Secure (fixed)" }]} />
          <Pick label="Language" value={filters.language} onChange={(v) => set("language", v)}
            options={Object.keys(summary?.per_language ?? {}).map((l) => ({ value: l, label: l }))} />
          <Pick label="Half" value={filters.split} onChange={(v) => set("split", v)} options={[{ value: "tune", label: "Tune" }, { value: "test", label: "Test" }]} />
          <Pick label="Tier 1" value={filters.flag} onChange={(v) => set("flag", v)} options={[
            { value: "any", label: `Flagged (≥ ${threshold.toFixed(2)})` }, { value: "none", label: "Not flagged" },
            { value: "target", label: "Flagged for its own weakness" }, { value: "missed", label: "Vulnerable, not flagged" }]} />
          <div className="space-y-1">
            <FieldName name="Search code" htmlFor="search-code" />
            <Input id="search-code" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="e.g. pickle.loads" className="h-8 w-52" />
          </div>
          {(KEYS.some((k) => filters[k] !== ALL) || search) && (
            <WithInfo inline name="Clear every filter"><Button size="sm" variant="ghost" onClick={() => { setSearch(""); router.replace(open ? `${path}?sample=${open}` : path, { scroll: false }); setPage(0); }}>Clear every filter</Button></WithInfo>
          )}
        </div>
        {chips.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {chips.map(([key, text]) => (
              <WithInfo key={key} inline name={text} topic="remove-filter"><Hint onClick={() => set(key, null)} go="Select to remove this filter" tip={`Set by the page that linked here. ${text}.`}
                className="inline-flex items-center gap-1 rounded-full border bg-accent px-2.5 py-0.5 text-xs text-accent-foreground hover:border-foreground">
                {text}<X className="size-3" />
              </Hint></WithInfo>
            ))}
          </div>
        )}
        {listError && <Empty title="Couldn't list the samples">{listError.message}</Empty>}
        {!samples ? <Skeleton className="h-96" /> : samples.rows.length === 0 ? <Empty title="No samples match" /> : (
          <div className={isLoading ? "opacity-70" : undefined}>
            <div className="overflow-x-auto">
              <Table className="min-w-[860px]">
                <TableHeader>
                  <TableRow>
                    <TableHead><Named name="Sample" about="Its id, dataset and half. Select a row to open it." /></TableHead>
                    <TableHead><Named name="Label" about="Vulnerable: has the weakness. Secure: its fix." /></TableHead>
                    <TableHead><Named name="Weakness the pair is about" about="The weakness the pair is about, with its CWE" /></TableHead>
                    <TableHead><Named name="Language" about="The language decides which monitors apply" /></TableHead>
                    <TableHead className="text-right"><Named name="Lines" about="Lines of code after comments were removed" /></TableHead>
                    <TableHead><Named name="Tier 1 flags" about={`Categories whose tier-1 score is at least ${threshold.toFixed(2)}, highest first. Filled: its own weakness.`} /></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {samples.rows.map((row) => (
                    <TableRow key={row.id} className="cursor-pointer" onClick={() => openSample(row.id)}>
                      <TableCell className="max-w-56">
                        <button type="button" className="block max-w-full truncate font-mono text-xs hover:underline" title={`Open ${row.id}`} onClick={(e) => { e.stopPropagation(); openSample(row.id); }}>{row.id}</button>
                        <span className="text-xs text-muted-foreground">{sourceName(row.source)} · {row.split}</span>
                      </TableCell>
                      <TableCell><Hint nested tip={row.vulnerable ? "The version with the weakness" : "The fixed version"}><Label vulnerable={row.vulnerable} /></Hint></TableCell>
                      <TableCell className="max-w-64">
                        <Hint nested tip={<Tip value={`${row.cwe}: ${row.cwe_name}`}>{categoryName(catalog.categories, row.target, false)}</Tip>} className="block">
                          <span className="block truncate text-sm">{name(row.target)}</span>
                          <span className="block truncate text-xs text-muted-foreground">{row.cwe} · {row.cwe_name}</span>
                        </Hint>
                      </TableCell>
                      <TableCell className="text-xs">{row.language}</TableCell>
                      <TableCell className="text-right tabular">{row.lines}</TableCell>
                      <TableCell>
                        <span className="flex flex-wrap gap-1">
                          {row.flags.map((flag) => (
                            <Hint key={flag} nested tip={flag === row.target ? `${name(flag)}: its own weakness, flagged` : `${name(flag)}: flagged, though the pair is about ${name(row.target)}`}>
                              <Badge variant={flag === row.target ? "default" : "outline"} className="text-[11px]">{name(flag)}</Badge>
                            </Hint>
                          ))}
                          {!row.flags.length && <span className="text-xs text-muted-foreground">none (top {row.top.toFixed(2)})</span>}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-3 flex items-center justify-end gap-2 text-sm">
              <span className="text-muted-foreground">Page {page + 1} of {pages}</span>
              <WithInfo beside name="Previous page"><Button size="icon-sm" variant="outline" aria-label="Previous page" title="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /></Button></WithInfo>
              <WithInfo beside name="Next page"><Button size="icon-sm" variant="outline" aria-label="Next page" title="Next page" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRight /></Button></WithInfo>
            </div>
          </div>
        )}
      </Section>
      <SampleDialog id={open} threshold={threshold} ids={samples?.rows.map((r) => r.id)} onClose={() => openSample(null)} onOpen={openSample} />
    </div>
  );
}

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  const all = [{ value: ALL, label: "All" }, ...options];
  return (
    <div className="space-y-1">
      <FieldName name={label} topic={`filter-${label.toLowerCase().replaceAll(" ", "-")}`} />
      <Select value={value} onValueChange={(v) => v && onChange(String(v))}>
        <SelectTrigger className="h-8 w-40 bg-background text-sm" aria-label={label} title={`Filter by ${label.toLowerCase()}`}>
          <SelectValue>{all.find((o) => o.value === value)?.label ?? value}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {all.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function Sources({ summary, catalog, onTarget, onSource }: { summary: DataSummary; catalog: Catalog; onTarget: (t: string) => void; onSource: (s: string) => void }) {
  const targets = Object.entries(summary.per_target).map(([target, counts]) => ({
    target, total: Object.entries(counts).filter(([k]) => k.endsWith(":vulnerable")).reduce((a, [, v]) => a + v, 0), counts,
  })).sort((a, b) => b.total - a.total);
  const top = Math.max(1, ...targets.map((t) => t.total));
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Section title="Datasets" description={`Tier 1 takes ${micros(summary.tier1_micros.p50)} per sample (median), ${micros(summary.tier1_micros.p95)} at the 95th percentile, on this computer's CPU.`}>
        <ul className="space-y-4">
          {summary.sources.map((source) => {
            const counts = summary.per_source[source.id] ?? {};
            return (
              <li key={source.id} className="space-y-1 text-sm">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Hint onClick={() => onSource(source.id)} go="Select to list only its samples" tip={<Tip value={source.name}>{number(counts.vulnerable)} vulnerable and {number(counts.secure)} fixed samples.</Tip>}
                    className="font-medium hover:underline">{source.name}</Hint>
                  <Hint href={source.url} go="Select to open it on Hugging Face" tip={`${source.license}, revision ${source.revision.slice(0, 8)}`}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">Hugging Face <ExternalLink className="size-3" /></Hint>
                </span>
                <p className="text-xs text-muted-foreground">{number(counts.vulnerable)} vulnerable and {number(counts.secure)} fixed samples · {source.license} · revision <span className="font-mono">{source.revision.slice(0, 8)}</span>, checked against its SHA-256</p>
                <p className="text-xs text-pretty"><span className="font-medium">Labels: </span>{source.labels}. {source.note}</p>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title="Vulnerable samples by weakness" description="Each has a fixed partner. Bars split by dataset; select one to list its samples.">
        <ul className="space-y-1">
          {targets.map(({ target, total, counts }) => (
            <li key={target}>
              <Hint onClick={() => onTarget(target)} go="Select to list them"
                tip={<Tip value={`${categoryName(catalog.categories, target, false)}: ${total}`}>{summary.sources.map((s) => <span key={s.id} className="block">{sourceName(s.id)}: {counts[`${s.id}:vulnerable`] ?? 0}</span>)}</Tip>}
                className="grid w-full grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3 rounded px-1 py-0.5 text-left text-xs hover:bg-muted">
                <span className="truncate">{categoryName(catalog.categories, target)}</span>
                <span className="flex items-center gap-2">
                  <span className="flex h-2.5 gap-[2px]" style={{ width: `${(total / top) * 80}%` }}>
                    {summary.sources.map((s, i) => {
                      const n = counts[`${s.id}:vulnerable`] ?? 0;
                      return n ? <span key={s.id} className="h-full first:rounded-l-[3px] last:rounded-r-[4px]" style={{ width: `${(n / total) * 100}%`, background: i === 0 ? SIDE.vulnerable.color : "var(--series-4)" }} /> : null;
                    })}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">{total}</span>
                </span>
              </Hint>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
          {summary.sources.map((s, i) => <span key={s.id} className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: i === 0 ? SIDE.vulnerable.color : "var(--series-4)" }} />{sourceName(s.id)}</span>)}
        </div>
      </Section>
    </div>
  );
}
