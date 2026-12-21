import { useState } from "react";
import "./CampaignWorkspace.css";
import {
  parseProducerSettings,
  type ProducerSettings,
} from "../producer-settings";
type Props = {
  current?: ProducerSettings;
  profileName: string;
  apply: (settings: ProducerSettings) => Promise<void>;
  disabled: boolean;
};
export default function ProducerSettingsImport({
  current,
  profileName,
  apply,
  disabled,
}: Props) {
  const [draft, setDraft] = useState<ProducerSettings | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function read(file: File) {
    setError("");
    setNotice("");
    setDraft(null);
    try {
      if (file.size > 64 * 1024)
        throw new Error("Settings must be below 64 KiB.");
      setDraft(parseProducerSettings(JSON.parse(await file.text())));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <section className="panel producer-import">
      <h2>Producer settings</h2>
      <p className="note">
        Import brand, creative defaults and release policy from a connected
        producer. Account references are kept separate from authenticated
        publishing connections.
      </p>
      {current && (
        <p>
          {current.display_name} · {current.timezone} ·{" "}
          {current.release_policy.mode === "prepare_only"
            ? "Prepare only"
            : "Explicit release approval"}{" "}
          ·{" "}
          {current.creative_defaults.caption_style === "word_box"
            ? "Word box"
            : "Clean"}
        </p>
      )}
      <label className="campaign-file-button">
        Import producer settings
        <input
          type="file"
          accept=".json,application/json"
          disabled={disabled || busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void read(file);
          }}
        />
      </label>
      {draft && (
        <div className="producer-import-preview">
          <h3>Changes for {profileName}</h3>
          <dl>
            <dt>Name</dt>
            <dd>
              {current?.display_name ?? profileName} → {draft.display_name}
            </dd>
            <dt>Timezone</dt>
            <dd>
              {current?.timezone ?? "Not set"} → {draft.timezone}
            </dd>
            <dt>Captions</dt>
            <dd>
              {draft.creative_defaults.caption_style === "word_box"
                ? "Word box"
                : "Clean"}
            </dd>
            <dt>Release policy</dt>
            <dd>
              {draft.release_policy.mode === "prepare_only"
                ? "Prepare only"
                : "Explicit approval required"}{" "}
              · future release{" "}
              {draft.release_policy.future_scheduling_enabled
                ? "permitted by producer policy"
                : "disabled"}
            </dd>
            <dt>Destinations</dt>
            <dd>
              {draft.destinations.map((d) => d.account_ref).join(" · ") ||
                "None"}
            </dd>
            <dt>Creative direction</dt>
            <dd>
              {draft.creative_defaults.personality || "Project-directed"} ·
              motion {draft.creative_defaults.motion_intensity}%
            </dd>
            <dt>Release policy</dt>
            <dd>
              {draft.release_policy.mode === "prepare_only"
                ? "Prepare only"
                : "Manual approval"}{" "}
              · future scheduling{" "}
              {draft.release_policy.future_scheduling_enabled
                ? "permitted by producer"
                : "disabled by producer"}
            </dd>
            <dt>Planned cadence</dt>
            <dd>
              {draft.release_policy.posts_per_day} daily ·{" "}
              {draft.release_policy.slots.join(" / ")}
            </dd>
          </dl>
          <p>
            {draft.destinations.length} destination references. Existing
            authenticated connections stay attached to this profile.
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await apply(draft);
                setDraft(null);
                setNotice("Producer settings saved to this workspace.");
              } catch (e) {
                setError(e instanceof Error ? e.message : String(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving…" : "Apply settings"}
          </button>{" "}
          <button
            className="secondary"
            disabled={busy}
            onClick={() => setDraft(null)}
          >
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
