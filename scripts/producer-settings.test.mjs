import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const source = ts.transpileModule(
  readFileSync(new URL("../src/producer-settings.ts", import.meta.url), "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const { parseProducerSettings, requireProducerSupport } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);
const fixture = () => ({
  schema_version: 1,
  producer_namespace: "example",
  display_name: "Example Studio",
  description: "A neutral fixture",
  timezone: "America/Argentina/Buenos_Aires",
  destinations: [{ platform: "youtube", account_ref: "youtube:example" }],
  creative_defaults: {
    caption_style: "word_box",
    personality: "project_directed",
    colors: ["#d4bc74"],
    motion_intensity: 60,
  },
  release_policy: {
    mode: "prepare_only",
    requires_explicit_approval: true,
    future_scheduling_enabled: false,
    posts_per_day: 2,
    slots: ["12:00", "19:00"],
  },
});
test("producer import preserves restrictive policy and caption defaults", () => {
  const settings = parseProducerSettings(fixture());
  assert.equal(settings.release_policy.mode, "prepare_only");
  assert.equal(settings.release_policy.future_scheduling_enabled, false);
  assert.equal(settings.creative_defaults.caption_style, "word_box");
});
test("raw account files and credentials cannot become portable settings", () => {
  assert.throws(() =>
    parseProducerSettings({ brand: "Example", platforms: {} }),
  );
  assert.throws(() =>
    parseProducerSettings({ ...fixture(), access_token: "fixture" }),
  );
  const nested = fixture();
  nested.destinations[0].token = "fixture";
  assert.throws(() => parseProducerSettings(nested));
});
test("invalid policy, timezones, destinations and intensity are rejected", () => {
  for (const change of [
    (s) => (s.release_policy.requires_explicit_approval = false),
    (s) => (s.timezone = "not/a/zone"),
    (s) => (s.creative_defaults.motion_intensity = 101),
    (s) => (s.release_policy.slots = ["12:00", "12:00"]),
    (s) => (s.destinations[0].account_ref = "instagram:other"),
  ]) {
    const settings = fixture();
    change(settings);
    assert.throws(() => parseProducerSettings(settings));
  }
});

test("detect old Engines before changing any profile fields", () => {
  assert.throws(() => requireProducerSupport([{ id: "legacy" }]), /Update Engine/);
  assert.throws(() => requireProducerSupport([]), /Update Engine/);
  assert.doesNotThrow(() => requireProducerSupport([{ producerSettings: null }]));
});
