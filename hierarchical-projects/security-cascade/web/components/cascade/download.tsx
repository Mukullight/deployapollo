"use client";

import { Download as DownloadIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { downloadCsv } from "@/lib/csv";
import { Hint } from "./hint";
import { WithInfo } from "./info";

type Cell = string | number | boolean | null | undefined;

/** A small CSV button for a table. `rows` is called only when it is selected. */
export function Download({ name, header, rows, what }: { name: string; header: string[]; rows: () => Cell[][] | Promise<Cell[][]>; what: string }) {
  return (
    <WithInfo inline name="Download as CSV"><Hint tip={`Save ${what} as a CSV file (${header.length} columns). It is made in this browser.`} go="Select to download"
      onClick={async () => downloadCsv(name, header, await rows())} label={`Download ${what} as CSV`}
      className={buttonVariants({ variant: "outline", size: "sm" })}>
      <DownloadIcon /> CSV
    </Hint></WithInfo>
  );
}
