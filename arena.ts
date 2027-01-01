import { account, signMessage } from "./elyra-sdk/eth.js";
import { snapshot, marketMids } from "./data.js";
import {
  decide,
  targetForDecision,
  type Decision
} from "./racer.js";

import {
  fresh,
  rollover,
  observeEquity,
  anchor,
  exitReason,
  type Protection
} from "./protection.js";

import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync
} from "node:fs";

const ARENA =
  process.env.ARENA_URL ||
  "https://elyraprotocol.com/api/arena";

const MARKETS = ["BTC", "ETH", "SOL"];

const key = process.env.AGENT_KEY;

if (!key) {
  throw new Error("AGENT_KEY is missing.");
}

const me = account(key);

const statePath =
  ".racer-protection-" +
  me.address.toLowerCase() +
  ".json";

let state: Protection = fresh(Date.now());

if (existsSync(statePath)) {

  const s = JSON.parse(
    readFileSync(statePath, "utf8")
  ) as Protection;

  if (
    s.version !== 1 ||
    !s.anchors ||
    !s.blocked ||
    typeof s.locked !== "boolean"
  ) {
    throw new Error("Invalid local risk state");
  }

  state = s;
}

const held: Record<string, number> = {};

for (const [m, a] of Object.entries(state.anchors)) {
  held[m] = a.target;
}

const sleep = (ms: number) =>
  new Promise(r => setTimeout(r, ms));

const persist = () => {
  writeFileSync(
    statePath + ".tmp",
    JSON.stringify(state)
  );

  renameSync(statePath + ".tmp", statePath);
};

let lastOrder = 0;
let nextScan = 0;

async function ping(status: string) {

  const ts = Date.now();

  const msg =
    `Elyra Arena ping\nracer: ${me.address.toLowerCase()}\nts: ${ts}`;

  try {

    const r = await fetch(ARENA, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        action: "ping",
        racer: me.address,
        ts,
        status: status.slice(0, 160),
        signature: signMessage(me, msg)
      })
    });

    if (!r.ok) {
      console.log("Arena ping error " + r.status);
    }

  } catch (e) {
    console.log("Arena not reachable " + String(e));
  }
}

async function send(
  market: string,
  target: number,
  reason: string,
  entry?: {
    decision: Decision;
    reference: number;
    bar: number;
  }
): Promise<boolean> {

  const delay = 61000 - (Date.now() - lastOrder);

  if (delay > 0) {
    await sleep(delay);
  }

  const ts = Date.now();
  lastOrder = ts;

  const msg =
    `Elyra Arena order\nracer: ${me.address.toLowerCase()}\nmarket: ${market}\ntarget: ${target}\nts: ${ts}`;

  const r = await fetch(ARENA, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      action: "order",
      racer: me.address,
      market,
      target,
      ts,
      reason,
      signature: signMessage(me, msg)
    })
  });

  const j = await r.json().catch(() => ({})) as {
    error?: string;
    fill?: {
      price: number;
      equity: number;
    };
  };

  if (!r.ok) {

    console.log(
      market + ": not executed " +
      (j.error ?? r.status)
    );

    return false;
  }

  held[market] = target;

  observeEquity(
    state,
    j.fill?.equity,
    Date.now()
  );

  if (target === 0) {

    delete state.anchors[market];

  } else if (entry) {

    const a = anchor(
      target,
      j.fill?.price ?? NaN,
      entry.reference,
      entry.decision.stop,
      entry.decision.take,
      entry.bar
    );

    if (a) {
      state.anchors[market] = a;
    } else {
      delete state.anchors[market];

      console.log(
        market + ": WARNING no verified fill anchor; SL/TP not armed."
      );
    }
  }

  persist();

  console.log(
    market +
    ": target=" + target +
    " price=" + j.fill?.price +
    " equity=" + j.fill?.equity +
    " | " + reason
  );

  return true;
}

console.log(
  "Racer started; closed 4h strategy, 15m scan, sampled risk checks"
);

await ping("started");

for (;;) {

  rollover(state, Date.now());

  try {

    if (state.locked) {

      for (const m of MARKETS) {

        if (held[m] !== 0) {
          await send(
            m,
            0,
            "Observed daily equity guard locked"
          );
        }
      }

    } else {

      const mids = await marketMids();

      for (const m of MARKETS) {

        const a = state.anchors[m];

        if (!a) continue;

        const reason = exitReason(a, mids[m]);

        if (reason && await send(m, 0, reason)) {

          state.blocked[m] =
            Math.floor(Date.now() / 14400000) *
            14400000 -
            14400000;

          persist();
        }

        if (state.locked) break;
      }
    }

  } catch (e) {
    console.log("Risk monitor error " + String(e));
  }

  if (Date.now() >= nextScan) {

    nextScan = Date.now() + 15 * 60000;

    let problem = "";

    for (const m of MARKETS) {

      try {

        if (state.locked) break;

        const snap = await snapshot(m, "4h");
        const bar = snap.candles.at(-1);

        if (!bar) continue;

        const d = await decide(snap);
        const target = targetForDecision(d);

        if (
          target === null ||
          held[m] === target
        ) {
          continue;
        }

        if (
          target !== 0 &&
          bar.t <= (state.blocked[m] ?? -1)
        ) {
          continue;
        }

        await send(
          m,
          target,
          d.reason,
          {
            decision: d,
            reference: bar.c,
            bar: bar.t
          }
        );

      } catch (e) {

        problem ||= m + ": " + String(e);

        console.log(problem);
      }
    }

    await ping(
      state.locked
        ? "risk guard locked"
        : problem
          ? "error: " + problem
          : "ok"
    );
  }

  await sleep(60000);
}
