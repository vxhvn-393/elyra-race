/*
 * Testnet position protection.
 * Sampled exit checks, not server-side stop orders.
 */

export type Anchor = {
  target: number;
  entry: number;
  stop: number;
  take: number;
  bar: number;
};

export type Protection = {
  version: 1;
  day: string;
  startEquity: number | null;
  lastEquity: number | null;
  locked: boolean;
  anchors: Record<string, Anchor>;
  blocked: Record<string, number>;
};

export const utcDay = (now: number) =>
  new Date(now).toISOString().slice(0, 10);

export function fresh(now: number): Protection {

  return {
    version: 1,
    day: utcDay(now),
    startEquity: null,
    lastEquity: null,
    locked: false,
    anchors: {},
    blocked: {}
  };
}

export function rollover(
  s: Protection,
  now: number
) {

  const day = utcDay(now);

  if (s.day !== day) {
    s.day = day;
    s.startEquity = null;
    s.lastEquity = null;
    s.locked = false;
  }
}

export function observeEquity(
  s: Protection,
  equity: number | undefined,
  now: number
) {

  rollover(s, now);

  if (
    !Number.isFinite(equity) ||
    equity! < 0
  ) {
    return;
  }

  if (s.startEquity === null) {

    if (equity! <= 0) return;

    s.startEquity = equity!;
  }

  s.lastEquity = equity!;

  if (equity! <= s.startEquity * 0.90) {
    s.locked = true;
  }
}

export function anchor(
  target: number,
  fill: number,
  reference: number,
  stop: number | null,
  take: number | null,
  bar: number
): Anchor | null {

  if (
    ![target, fill, reference, stop, take, bar]
      .every(v => typeof v === "number" && Number.isFinite(v)) ||
    target === 0 ||
    fill <= 0 ||
    reference <= 0
  ) {
    return null;
  }

  const dir = Math.sign(target);

  const sd = dir * (reference - stop!);
  const td = dir * (take! - reference);

  if (sd <= 0 || td <= 0) return null;

  const a = {
    target,
    entry: fill,
    stop: fill - dir * sd,
    take: fill + dir * td,
    bar
  };

  return a.stop > 0 && a.take > 0 ? a : null;
}

export function exitReason(
  a: Anchor,
  mid: number
): string | null {

  if (!Number.isFinite(mid) || mid <= 0) {
    return null;
  }

  if (a.target > 0) {

    if (mid <= a.stop) {
      return "risk: long stop crossed";
    }

    if (mid >= a.take) {
      return "risk: long take crossed";
    }

  } else {

    if (mid >= a.stop) {
      return "risk: short stop crossed";
    }

    if (mid <= a.take) {
      return "risk: short take crossed";
    }
  }

  return null;
}
