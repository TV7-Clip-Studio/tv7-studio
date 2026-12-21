import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const source = ts.transpileModule(
  readFileSync(new URL("../src/campaigns.ts", import.meta.url), "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const { campaignSummary, selectedSource, batchSummary } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);
test("release summary excludes reference assets and stale hash approvals", () => {
  const campaign = {
    package: {
      assets: [
        { asset_id: "master", role: "master", sha256: "a" },
        { asset_id: "clip", role: "clip", sha256: "b" },
        { asset_id: "cover", role: "cover", sha256: "c" },
      ],
    },
    reviews: {
      master: { accepted: true, sha256: "a" },
      clip: { accepted: true, sha256: "old" },
    },
    dates: { clip: "2026-12-01", cover: "2026-12-01" },
  };
  const summary = campaignSummary(campaign);
  assert.equal(summary.videos.length, 2);
  assert.equal(summary.clips, 1);
  assert.equal(summary.accepted, 1);
  assert.equal(summary.proposed, 1);
});
test("sample selection from another profile falls back to its full library", () => {
  assert.equal(
    selectedSource(["/profile-a.mp4"], "/profile-a.mp4"),
    "/profile-a.mp4",
  );
  assert.equal(selectedSource(["/profile-b.mp4"], "/profile-a.mp4"), "");
  assert.equal(selectedSource([], "/profile-a.mp4"), "");
});
test("zero output cannot report completed sources or prepared word boxes", () => {
  assert.match(batchSummary(0, 0, 0, 0, false), /No matching source/);
  assert.match(batchSummary(0, 0, 2, 0, false), /too short/);
  assert.doesNotMatch(batchSummary(0, 0, 0, 1, false), /Word box/);
  assert.match(batchSummary(0, 0, 0, 1, false), /need attention/);
  assert.match(batchSummary(1, 2, 0, 0, false), /1 rendered, 2 existing/);
  assert.doesNotMatch(batchSummary(1, 0, 0, 0, true), /All sources completed/);
});
