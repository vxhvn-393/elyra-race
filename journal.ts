/*
 * TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
 * The file journal.jsonl stores one JSON line per decision.  The first line of a
 * round contains the decision that was made.  When the next round starts we
 * read the previous line, calculate the profit‑and‑loss that resulted from that
 * decision (price change × size), and rewrite the line with an "outcome"
 * field.  This keeps the log self‑contained and easy to analyse later.
 */
import { appendFile, readFile, writeFile } from "node:fs/promises";
import type { Decision, Snapshot } from "./racer.js";

/**
 * Record a decision.  If this is not the first decision of the day we first
 * update the previous line with the outcome of that trade.
 */
export async function record(snap: Snapshot, d: Decision) {
  const file = "journal.jsonl";
  const lastPrice = snap.candles[snap.candles.length - 1]?.c ?? null;

  // If the file exists, read the last line and compute the outcome of the
  // previous decision.
  try {
    const data = await readFile(file, "utf8");
    const lines = data.trim().split("\n");
    if (lines.length > 0) {
      const prev = JSON.parse(lines[lines.length - 1]);
      if (prev.outcome === undefined) {
        const priceDiff = lastPrice - prev.price;
        const outcome = priceDiff * prev.size; // simple PnL estimate
        prev.outcome = outcome;
        // rewrite the file with the updated last line
        lines[lines.length - 1] = JSON.stringify(prev);
        await writeFile(file, lines.join("\n") + "\n", "utf8");
      }
    }
  } catch {
    // file does not exist yet – nothing to update
  }

  // Append the new decision
  await appendFile(
    file,
    JSON.stringify({
      at: new Date().toISOString(),
      asset: snap.asset,
      price: lastPrice,
      ...d,
    }) + "\n",
    "utf8",
  );
}
