import type { RemixEvent, RemixPlan } from "./plan";

export const personalities = {
  deadpan: {
    label: "Deadpan commentator",
    palette: "pink",
    direction: "Dry observation and short, precise language. Use a hard cut or one quiet reaction cue.",
  },
  arcade: {
    label: "Arcade announcer",
    palette: "orange",
    direction: "Call the action and consequence. Use a directional accent, crisp transition or reward sting where the speech supports it.",
  },
  chronicler: {
    label: "Quest chronicler",
    palette: "yellow",
    direction: "Treat the stakes sincerely. Use restrained graphics and a deliberate reveal.",
  },
} as const;

export type Personality = keyof typeof personalities;

export function directorBrief(personality?: Personality, intensity = 50) {
  if (!personality) return "Add a short editorial hook and timed accents. Use the source language. Add context or a point of view and avoid repeating spoken copy.";
  return `${personalities[personality].direction} Requested intensity ${intensity}%. Write in the source language. Give the viewer an observation, setup or payoff that adds to the transcript. Avoid repeating captions, inventing facts or assuming unseen action. Leave space between cues.`;
}

export function validateLockedCues(previous: RemixPlan | undefined, ids: string[], duration: number) {
  const locked = previous?.events.filter(event => ids.includes(event.id)) ?? [];
  if (locked.length && (!Number.isFinite(duration) ||
      locked.some(cue => cue.at + cue.duration > duration - 1) || !fits(locked, duration))) {
    throw new Error("Adjust or unlock cues that no longer fit the trimmed clip before directing it again.");
  }
  return locked;
}

export function keepLockedCues(previous: RemixPlan | undefined, proposed: RemixPlan, ids: string[], duration: number): RemixPlan {
  const locked = validateLockedCues(previous, ids, duration);
  if (!locked.length) return proposed;
  const events = [...locked];
  for (const cue of proposed.events) {
    if (events.length >= 16 || events.some(event => event.id === cue.id)) continue;
    const candidate = [...events, cue];
    if (fits(candidate, duration)) events.push(cue);
  }
  return { ...proposed, events: events.sort((a, b) => a.at - b.at) };
}

function fits(events: RemixEvent[], duration: number) {
  const enabled = events.filter(event => event.enabled);
  if (enabled.filter(event => event.tool === "hook").length > 1) return false;
  const cuts = enabled.filter(event => event.tool === "cutaway");
  if (cuts.length > 2 || cuts.reduce((total, cue) => total + cue.duration, 0) > duration * 0.25 ||
      (cuts.length === 2 && Math.abs(cuts[0]!.at - cuts[1]!.at) < 0.001)) return false;
  const spans = enabled.filter(event => event.tool !== "hook").sort((a, b) => a.at - b.at);
  let total = 0;
  let end = -Infinity;
  for (const cue of spans) {
    const next = cue.at + cue.duration;
    if (cue.at > end && cue.at - end < 1.999) return false;
    total += Math.max(0, next - Math.max(cue.at, end));
    end = Math.max(end, next);
  }
  return total <= duration * 0.35;
}
