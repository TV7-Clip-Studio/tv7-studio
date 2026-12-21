import { useEffect, useState } from "react";
import type { Asset } from "../campaigns";
export type Engine = { base: string; token: string; ready: boolean };
function useMedia(
  engine: Engine,
  hash: string,
  thumbnail: boolean,
  revision: number,
) {
  const scope = `${engine.base}:${engine.token}:${engine.ready}:${hash}:${thumbnail}:${revision}`;
  const [state, setState] = useState<{
    scope: string;
    url: string;
    error: string;
  } | null>(null);
  useEffect(() => {
    if (!engine.ready || !engine.base) return;
    let cancelled = false;
    let objectUrl = "";
    const controller = new AbortController();
    const url =
      engine.base +
      "/v1/project-assets/" +
      hash +
      (thumbnail ? "/thumbnail" : "");
    void (async () => {
      const response = await fetch(url, {
        method: !thumbnail && !engine.token ? "HEAD" : "GET",
        headers: engine.token
          ? { Authorization: "Bearer " + engine.token }
          : {},
        signal: controller.signal,
      });
      if (!response.ok)
        throw new Error(
          response.status === 404
            ? "Connect project media to play this video."
            : "Media service unavailable. Retry or reconnect the media.",
        );
      if (!thumbnail && !engine.token) {
        if (!cancelled) setState({ scope, url, error: "" });
        return;
      }
      objectUrl = URL.createObjectURL(await response.blob());
      if (cancelled) URL.revokeObjectURL(objectUrl);
      else setState({ scope, url: objectUrl, error: "" });
    })().catch((e) => {
      if (!cancelled)
        setState({
          scope,
          url: "",
          error: e instanceof Error ? e.message : String(e),
        });
    });
    return () => {
      cancelled = true;
      controller.abort();
      URL.revokeObjectURL(objectUrl);
    };
  }, [scope, engine.base, engine.token, engine.ready, hash, thumbnail]);
  return state?.scope === scope
    ? state
    : { url: "", error: engine.ready ? "" : "Engine is unavailable." };
}
export function ProjectThumbnail({
  engine,
  asset,
  revision,
}: {
  engine: Engine;
  asset: Asset;
  revision: number;
}) {
  const media = useMedia(engine, asset.sha256, true, revision);
  return media.url ? (
    <img src={media.url} alt="" loading="lazy" />
  ) : (
    <span className="project-thumbnail-placeholder" aria-hidden="true">
      ▶
    </span>
  );
}
export function ProjectPlayer({
  engine,
  asset,
  revision,
}: {
  engine: Engine;
  asset: Asset;
  revision: number;
}) {
  const media = useMedia(engine, asset.sha256, false, revision);
  const [failed, setFailed] = useState(false);
  return (
    <div className="project-player">
      {media.url ? (
        <video
          key={media.url}
          controls
          playsInline
          preload="metadata"
          src={media.url}
          aria-label={"Preview " + asset.title}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="project-player-empty">
          <span>▶</span>
          <p>{media.error || "Loading video…"}</p>
        </div>
      )}
      {failed && (
        <p role="alert" className="error">
          This render could not be decoded. Reconnect an MP4 review copy.
        </p>
      )}
    </div>
  );
}
async function upload(engine: Engine, asset: Asset, file: File) {
  if (file.size > 512 * 1024 * 1024)
    throw new Error("Use a render below 512 MiB.");
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(
    engine.base + "/v1/project-assets/" + asset.sha256,
    {
      method: "POST",
      headers: engine.token ? { Authorization: "Bearer " + engine.token } : {},
      body: form,
    },
  );
  if (!response.ok)
    throw new Error(
      response.status === 409
        ? "File does not match the packaged render."
        : "Could not connect " + asset.title + ". Check the file and Engine.",
    );
}
export function ConnectProjectMedia({
  engine,
  assets,
  active,
  onConnected,
}: {
  engine: Engine;
  assets: Asset[];
  active: Asset;
  onConnected: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function connect(files: File[], single = false) {
    setBusy(true);
    setStatus("Connecting media…");
    let connected = 0;
    const errors: string[] = [];
    try {
      for (const asset of single ? [active] : assets) {
        const name = asset.uri.split("/").at(-1);
        const candidates = single
          ? files
          : files.filter((file) => file.name === name);
        if (candidates.length !== 1) {
          errors.push(
            asset.title +
              ": " +
              (candidates.length
                ? "ambiguous filenames"
                : "not in this folder"),
          );
          continue;
        }
        try {
          await upload(engine, asset, candidates[0]!);
          connected++;
          setStatus(
            `Connecting media… ${connected}/${single ? 1 : assets.length}`,
          );
        } catch (e) {
          errors.push(e instanceof Error ? e.message : String(e));
        }
      }
      setStatus(
        `${connected} videos connected.${errors.length ? " " + errors.join(" · ") : " Ready to play."}`,
      );
      onConnected();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="connect-project-media">
      <label className="campaign-file-button">
        {busy ? "Connecting…" : "Connect media folder"}
        <input
          type="file"
          multiple
          ref={(input) => {
            input?.setAttribute("webkitdirectory", "");
          }}
          disabled={!engine.ready || busy}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void connect(files);
          }}
        />
      </label>
      <details>
        <summary>Relink selected video</summary>
        <label className="campaign-file-button">
          Choose exact render
          <input
            type="file"
            accept="video/mp4,.m4v"
            disabled={!engine.ready || busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void connect([file], true);
            }}
          />
        </label>
      </details>
      {status && <p role="status">{status}</p>}
    </div>
  );
}
