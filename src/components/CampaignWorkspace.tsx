import { useEffect, useRef, useState } from "react";
import type { Asset, Campaign, Request } from "../campaigns";
import type { ProducerSettings } from "../producer-settings";
import {
  ProjectPlayer,
  ProjectThumbnail,
  ConnectProjectMedia,
  type Engine,
} from "./ProjectMedia";
import "./CampaignWorkspace.css";
type Mutate = (path: string, body: unknown, method?: string) => Promise<void>;
function localInput(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function VersionFeedback({
  campaign,
  asset,
  busy,
  mutate,
  notes,
  setNotes,
}: {
  campaign: Campaign;
  asset: Asset;
  busy: boolean;
  mutate: Mutate;
  notes: string;
  setNotes: (value: string) => void;
}) {
  const saved = campaign.reviews[asset.asset_id];
  const [confirm, setConfirm] = useState(false);
  const record = (accepted: boolean) =>
    void mutate(
      "/api/v1/campaigns/" + campaign.id + "/reviews",
      {
        expected_version: campaign.version,
        asset_id: asset.asset_id,
        sha256: asset.sha256,
        watched: accepted,
        listened: accepted,
        story_and_style: accepted,
        notes:
          notes.trim() ||
          "Approved after watching, listening and editorial review.",
        accepted,
      },
      "PUT",
    );
  return (
    <section className="version-feedback">
      <h3>
        {saved?.accepted ? "Approved version" : "Feedback on this version"}
      </h3>
      <label>
        What should change?
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={4000}
          placeholder="More impact at the hit. Give the ending room to breathe."
        />
      </label>
      <div className="campaign-actions">
        <button
          className="secondary"
          disabled={busy || !notes.trim()}
          onClick={() => record(false)}
        >
          Save revision request
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => setConfirm(true)}
        >
          Approve version
        </button>
      </div>
      <p className="note">
        Revision requests are saved for the editing agent. Approval applies to
        this content version; release approval is separate.
      </p>
      {confirm && (
        <div
          className="content-confirmation"
          role="alertdialog"
          aria-label="Approve this version"
        >
          <p>
            Confirm you watched this exact cut, listened to its mix, and accept
            its story and style.
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              record(true);
              setConfirm(false);
            }}
          >
            Confirm content approval
          </button>{" "}
          <button className="secondary" onClick={() => setConfirm(false)}>
            Keep reviewing
          </button>
        </div>
      )}
    </section>
  );
}
function CampaignDate({
  campaign,
  asset,
  busy,
  mutate,
}: {
  campaign: Campaign;
  asset: Asset;
  busy: boolean;
  mutate: Mutate;
}) {
  const [date, setDate] = useState(localInput(campaign.dates[asset.asset_id]));
  const saveDate = (value: string | null) =>
    void mutate(
      "/api/v1/campaigns/" + campaign.id + "/dates",
      {
        expected_version: campaign.version,
        dates: { [asset.asset_id]: value },
      },
      "PUT",
    );
  return (
    <div className="campaign-date">
      <label>
        Proposed date · {Intl.DateTimeFormat().resolvedOptions().timeZone}
        <input
          type="datetime-local"
          value={date}
          disabled={busy}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <button
        className="secondary"
        disabled={busy || !date}
        onClick={() => saveDate(new Date(date).toISOString())}
      >
        Save date
      </button>
      {campaign.dates[asset.asset_id] && (
        <button
          className="secondary"
          disabled={busy}
          onClick={() => saveDate(null)}
        >
          Clear date
        </button>
      )}
      {campaign.dates[asset.asset_id] && (
        <p>
          Planned in TV7 ·{" "}
          {new Intl.DateTimeFormat(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: campaign.package.timezone,
          }).format(new Date(campaign.dates[asset.asset_id]))}{" "}
          · {campaign.package.timezone}
        </p>
      )}
    </div>
  );
}

export default function CampaignWorkspace({
  accessToken,
  profileId,
  request,
  initialCampaignId,
  engine,
  settings,
  onCreateClips,
  initialView = "watch",
}: {
  accessToken: string;
  profileId: string;
  request: Request;
  initialCampaignId?: number | null;
  engine: Engine;
  settings?: ProducerSettings;
  onCreateClips: (asset: Asset) => Promise<void>;
  initialView?: "watch" | "release";
}) {
  const [view, setView] = useState<"watch" | "release" | "details">(
    initialView,
  );
  const [activeAssetId, setActiveAssetId] = useState("");
  const [mediaRevision, setMediaRevision] = useState(0);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [start, setStart] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return localInput(tomorrow.toISOString()).slice(0, 10);
  });
  const current = campaigns.find((item) => item.id === selected);
  const generation = useRef(0);
  const listPath =
    "/api/v1/campaigns?creator_profile_id=" + encodeURIComponent(profileId);
  useEffect(() => {
    const version = ++generation.current;
    queueMicrotask(() => {
      if (generation.current === version) {
        setCampaigns([]);
        setSelected(null);
        setError("");
        setBusy(false);
        setNotice("");
      }
    });
    if (!accessToken) return;
    void request<Campaign[]>(listPath, accessToken)
      .then((rows) => {
        if (generation.current !== version) return;
        setCampaigns(rows);
        setSelected(
          rows.find((row) => row.id === initialCampaignId)?.id ??
            rows[0]?.id ??
            null,
        );
      })
      .catch((failure) => {
        if (generation.current === version) setError(String(failure.message));
      });
    return () => {
      generation.current = version + 1;
    };
  }, [accessToken, listPath, request, initialCampaignId]);

  async function refresh() {
    const version = generation.current;
    try {
      const rows = await request<Campaign[]>(listPath, accessToken);
      if (generation.current !== version) return;
      setCampaigns(rows);
      setMediaRevision((value) => value + 1);
      setSelected((previous) =>
        rows.some((row) => row.id === previous)
          ? previous
          : (rows[0]?.id ?? null),
      );
    } catch (failure) {
      if (generation.current === version)
        setError(String(failure instanceof Error ? failure.message : failure));
    }
  }
  async function mutate(path: string, body: unknown, method = "POST") {
    const version = generation.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await request<Campaign>(path, accessToken, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (generation.current !== version) return;
      setCampaigns((rows) => [
        updated,
        ...rows.filter((row) => row.id !== updated.id),
      ]);
      setSelected(updated.id);
      setNotice("Saved to TV7.");
    } catch (failure) {
      if (generation.current === version) {
        setError(String(failure instanceof Error ? failure.message : failure));
        await refresh();
      }
    } finally {
      if (generation.current === version) setBusy(false);
    }
  }
  async function importFile(file: File) {
    const version = generation.current;
    if (file.size > 512 * 1024) {
      setError("Release packages must be below 512 KiB.");
      return;
    }
    try {
      const payload: unknown = JSON.parse(await file.text());
      if (generation.current === version)
        await mutate("/api/v1/campaigns", {
          creator_profile_id: profileId,
          package: payload,
        });
    } catch {
      if (generation.current === version)
        setError("Choose a valid JSON release package.");
    }
  }

  const videos =
    current?.package.assets.filter(
      (asset) => asset.role === "master" || asset.role === "clip",
    ) ?? [];
  const active =
    videos.find((asset) => asset.asset_id === activeAssetId) ??
    videos.find((asset) => asset.role === "clip") ??
    videos[0];
  const master = videos.find((asset) => asset.role === "master");
  const noteKey =
    current && active
      ? `${current.id}:${current.package.revision}:${active.sha256}`
      : "";
  return (
    <section className="campaign-workspace">
      <div className="project-heading">
        <div>
          <span className="kicker">PROJECT WORKSPACE</span>
          <h1>{current?.package.title ?? "Release projects"}</h1>
        </div>
        {current && master && (
          <button
            className="secondary"
            disabled={!engine.ready || busy}
            onClick={() =>
              void onCreateClips(master).catch((e) =>
                setError(e instanceof Error ? e.message : String(e)),
              )
            }
          >
            Create clips from master
          </button>
        )}
      </div>
      {!accessToken ? (
        <p>Sign in through Settings to import and review a release project.</p>
      ) : (
        <>
          <div className="campaign-toolbar">
            <label className="campaign-file-button">
              Import release package
              <input
                type="file"
                accept=".json,application/json"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void importFile(file);
                }}
              />
            </label>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void refresh()}
            >
              Refresh projects
            </button>
            {campaigns.length > 1 && (
              <label>
                Project
                <select
                  aria-label="Release project"
                  value={selected ?? ""}
                  onChange={(e) => {
                    setSelected(Number(e.target.value));
                    setActiveAssetId("");
                  }}
                >
                  {campaigns.map((row) => (
                    <option value={row.id} key={row.id}>
                      {row.package.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          {!current && !error && (
            <p>Import a producer package or open a project from the Library.</p>
          )}
          {current && (
            <>
              <div
                className="project-tabs"
                role="tablist"
                aria-label="Project workspace"
              >
                <button
                  role="tab"
                  aria-selected={view === "watch"}
                  onClick={() => setView("watch")}
                >
                  Watch & refine
                </button>
                <button
                  role="tab"
                  aria-selected={view === "release"}
                  onClick={() => setView("release")}
                >
                  Release plan
                </button>
                <button
                  role="tab"
                  aria-selected={view === "details"}
                  onClick={() => setView("details")}
                >
                  Project details
                </button>
              </div>
              {view === "watch" && active && (
                <>
                  <ConnectProjectMedia
                    key={current.id + "-" + current.package.revision}
                    engine={engine}
                    assets={videos}
                    active={active}
                    onConnected={() => setMediaRevision((value) => value + 1)}
                  />
                  <div className="project-review-layout">
                    <div className="project-viewer">
                      <ProjectPlayer
                        key={active.sha256 + "-" + mediaRevision}
                        engine={engine}
                        asset={active}
                        revision={mediaRevision}
                      />
                      <div className="project-selected-title">
                        <h2>{active.title}</h2>
                        <span>
                          {active.role === "master" ? "Full trailer" : "Clip"} ·{" "}
                          {active.media?.duration_seconds.toFixed(1)} s
                        </span>
                      </div>
                      <VersionFeedback
                        key={
                          current.id +
                          "-" +
                          current.package.revision +
                          "-" +
                          active.asset_id +
                          "-" +
                          (current.reviews[active.asset_id]?.notes ?? "")
                        }
                        campaign={current}
                        asset={active}
                        busy={busy}
                        mutate={mutate}
                        notes={
                          draftNotes[noteKey] ??
                          current.reviews[active.asset_id]?.notes ??
                          ""
                        }
                        setNotes={(value) =>
                          setDraftNotes((current) => ({
                            ...current,
                            [noteKey]: value,
                          }))
                        }
                      />
                    </div>
                    <aside
                      className="project-clip-strip"
                      aria-label="Project videos"
                    >
                      {videos.map((asset) => (
                        <button
                          className={
                            "project-clip-card " +
                            (asset.asset_id === active.asset_id
                              ? "selected"
                              : "")
                          }
                          aria-pressed={asset.asset_id === active.asset_id}
                          key={asset.asset_id}
                          onClick={() => {
                            setActiveAssetId(asset.asset_id);
                            setNotice("");
                          }}
                        >
                          <ProjectThumbnail
                            engine={engine}
                            asset={asset}
                            revision={mediaRevision}
                          />
                          <strong>{asset.title}</strong>
                          <span>
                            {asset.role === "master" ? "Trailer" : "Clip"} ·{" "}
                            {asset.media?.duration_seconds.toFixed(1)} s ·{" "}
                            {current.reviews[asset.asset_id]?.accepted
                              ? "Approved"
                              : "Review"}
                          </span>
                        </button>
                      ))}
                    </aside>
                  </div>
                </>
              )}
              {view === "release" && (
                <section className="project-release-plan">
                  <h2>Release plan</h2>
                  <p>
                    {settings?.release_policy.mode === "prepare_only"
                      ? "Producer policy: prepare only. No release is authorized."
                      : "Dates are proposals. Provider dispatch is pending."}
                  </p>
                  <div className="campaign-destinations">
                    {current.destinations.map((target) => (
                      <span key={target.platform + target.target_account_ref}>
                        {target.platform} ·{" "}
                        {target.connection_status === "connection_recorded"
                          ? "Connection recorded; dispatch pending"
                          : target.connection_status === "connection_required"
                            ? "Connection needed"
                            : "Adapter pending"}
                      </span>
                    ))}
                  </div>
                  <div className="campaign-actions">
                    <label>
                      Plan from
                      <input
                        type="date"
                        value={start}
                        disabled={busy}
                        onChange={(e) => setStart(e.target.value)}
                      />
                    </label>
                    <button
                      className="primary"
                      disabled={busy || !start}
                      onClick={() =>
                        void mutate(
                          "/api/v1/campaigns/" + current.id + "/propose",
                          {
                            expected_version: current.version,
                            start_date: start,
                          },
                        )
                      }
                    >
                      Propose two posts daily
                    </button>
                    <span>12:00 / 19:00 · {current.package.timezone}</span>
                  </div>
                  {videos.map((asset) => (
                    <article
                      className="project-release-row"
                      key={asset.asset_id}
                    >
                      <h3>{asset.title}</h3>
                      {asset.existing_posts.length ===
                      current.package.targets.length ? (
                        <p>Previously published · producer record</p>
                      ) : (
                        <CampaignDate
                          key={current.dates[asset.asset_id] || "unscheduled"}
                          campaign={current}
                          asset={asset}
                          busy={busy}
                          mutate={mutate}
                        />
                      )}
                    </article>
                  ))}
                </section>
              )}
              {view === "details" && (
                <section className="project-details">
                  <h2>Creative brief</h2>
                  <p>{current.package.creative_brief}</p>
                  <h3>Description</h3>
                  <p>{current.package.description}</p>
                  <p>
                    Package revision {current.package.revision} ·{" "}
                    {current.package.timezone}
                  </p>
                  <details>
                    <summary>
                      Assets and technical evidence ·{" "}
                      {current.package.assets.length}
                    </summary>
                    {current.package.assets.map((asset) => (
                      <article key={asset.asset_id}>
                        <h3>{asset.title}</h3>
                        <p>
                          {asset.role} · {asset.review.status}
                        </p>
                        <code>{asset.sha256}</code>
                        <p className="campaign-path">{asset.uri}</p>
                        {asset.existing_posts.map((post) => (
                          <a
                            key={post.url}
                            href={post.url}
                            rel="noreferrer"
                            target="_blank"
                          >
                            {post.platform} ↗{" "}
                          </a>
                        ))}
                      </article>
                    ))}
                  </details>
                </section>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
