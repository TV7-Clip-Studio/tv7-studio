export type ProducerSettings = {
  schema_version: 1;
  producer_namespace: string;
  display_name: string;
  description: string;
  timezone: string;
  destinations: {
    platform: "youtube" | "instagram" | "tiktok";
    account_ref: string;
  }[];
  creative_defaults: {
    caption_style: "word_box" | "clean";
    personality: string;
    colors: string[];
    motion_intensity: number;
  };
  release_policy: {
    mode: "prepare_only" | "manual_approval";
    requires_explicit_approval: true;
    future_scheduling_enabled: boolean;
    posts_per_day: number;
    slots: string[];
  };
};
function object(value: unknown, fields: string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => !fields.includes(key)) ||
    fields.some((key) => !(key in value))
  )
    throw new Error(
      "Use a TV7 producer-settings export. Raw account or credential files are not supported.",
    );
  return value as Record<string, unknown>;
}
function text(value: unknown, maximum: number, allowEmpty = false): string {
  if (
    typeof value !== "string" ||
    value.length > maximum ||
    (!allowEmpty && !value.trim())
  )
    throw new Error("Invalid producer text field.");
  return value;
}
export function parseProducerSettings(value: unknown): ProducerSettings {
  const source = object(value, [
    "schema_version",
    "producer_namespace",
    "display_name",
    "description",
    "timezone",
    "destinations",
    "creative_defaults",
    "release_policy",
  ]);
  if (source.schema_version !== 1)
    throw new Error("Unsupported producer settings version.");
  text(source.producer_namespace, 80);
  text(source.display_name, 120);
  text(source.description, 4000, true);
  new Intl.DateTimeFormat("en", {
    timeZone: text(source.timezone, 100),
  }).format();
  if (!Array.isArray(source.destinations) || source.destinations.length > 20)
    throw new Error("Invalid destinations.");
  const identities = new Set<string>();
  for (const item of source.destinations) {
    const d = object(item, ["platform", "account_ref"]);
    const platform = text(d.platform, 20),
      ref = text(d.account_ref, 255);
    if (
      !["youtube", "instagram", "tiktok"].includes(platform) ||
      !ref.startsWith(platform + ":") ||
      ref.length === platform.length + 1 ||
      identities.has(ref)
    )
      throw new Error("Invalid or duplicate destination reference.");
    identities.add(ref);
  }
  const creative = object(source.creative_defaults, [
    "caption_style",
    "personality",
    "colors",
    "motion_intensity",
  ]);
  if (!["word_box", "clean"].includes(String(creative.caption_style)))
    throw new Error("Choose Word box or Clean captions.");
  text(creative.personality, 120, true);
  if (
    !Number.isInteger(creative.motion_intensity) ||
    Number(creative.motion_intensity) < 0 ||
    Number(creative.motion_intensity) > 100 ||
    !Array.isArray(creative.colors) ||
    creative.colors.length > 8 ||
    creative.colors.some(
      (color) => typeof color !== "string" || !/^#[\da-f]{6}$/i.test(color),
    )
  )
    throw new Error("Invalid creative defaults.");
  const policy = object(source.release_policy, [
    "mode",
    "requires_explicit_approval",
    "future_scheduling_enabled",
    "posts_per_day",
    "slots",
  ]);
  if (
    !["prepare_only", "manual_approval"].includes(String(policy.mode)) ||
    policy.requires_explicit_approval !== true ||
    typeof policy.future_scheduling_enabled !== "boolean" ||
    !Number.isInteger(policy.posts_per_day) ||
    Number(policy.posts_per_day) < 1 ||
    Number(policy.posts_per_day) > 12 ||
    !Array.isArray(policy.slots) ||
    policy.slots.length !== policy.posts_per_day ||
    policy.slots.some(
      (slot) =>
        typeof slot !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot),
    ) ||
    new Set(policy.slots).size !== policy.slots.length
  )
    throw new Error(
      "Invalid release policy. Explicit approval must remain required.",
    );
  return source as unknown as ProducerSettings;
}

// Supporting Engines serialize the optional field as null on unconfigured profiles.
export function requireProducerSupport(profiles: object[]) {
  if (!profiles.length || !profiles.every(p => Object.prototype.hasOwnProperty.call(p, "producerSettings"))) {
    throw new Error("Update Engine before importing producer settings.");
  }
}
