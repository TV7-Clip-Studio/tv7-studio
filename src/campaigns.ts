export type Destination = { platform: string; target_account_ref: string };
export type Asset = {
  asset_id: string;
  role: string;
  uri: string;
  sha256: string;
  title: string;
  description: string;
  parent_asset_id: string | null;
  media: {
    duration_seconds: number;
    width: number;
    height: number;
    fps: number;
  } | null;
  review: { status: string; evidence: string[]; sensory_access: string[] };
  existing_posts: (Destination & {
    url: string;
    observed_at: string;
    provenance: string;
  })[];
};
type Review = {
  sha256: string;
  accepted: boolean;
  watched: boolean;
  listened: boolean;
  story_and_style: boolean;
  notes: string;
};
export type Campaign = {
  id: number;
  version: number;
  package: {
    release_id: string;
    revision: number;
    title: string;
    producer_namespace: string;
    timezone: string;
    description: string;
    creative_brief: string;
    assets: Asset[];
    targets: Destination[];
  };
  dates: Record<string, string>;
  reviews: Record<string, Review>;
  execution: string;
  destinations: (Destination & {
    connection_status: string;
    dispatch_enabled: boolean;
  })[];
};
export type Request = <T>(
  path: string,
  token: string,
  init?: RequestInit,
) => Promise<T>;

export function campaignSummary(campaign: Campaign) {
  const videos = campaign.package.assets.filter(
    (asset) => asset.role === "master" || asset.role === "clip",
  );
  return {
    videos,
    clips: videos.filter((asset) => asset.role === "clip").length,
    accepted: videos.filter(
      (asset) =>
        campaign.reviews[asset.asset_id]?.accepted &&
        campaign.reviews[asset.asset_id]?.sha256 === asset.sha256,
    ).length,
    proposed: videos.filter((asset) => Boolean(campaign.dates[asset.asset_id]))
      .length,
  };
}

export function selectedSource(paths: string[], saved: string): string {
  return paths.includes(saved) ? saved : "";
}

export function batchSummary(
  rendered: number,
  reused: number,
  skipped: number,
  errors: number,
  stopped: boolean,
): string {
  if (!rendered && !reused && !errors)
    return stopped
      ? "Shuffle stopped. No clips were prepared."
      : skipped
        ? `No clips prepared: ${skipped} sources were too short.`
        : "No matching source videos. Import a video or choose another source.";
  return (
    `${stopped ? "Shuffle stopped after the current clip" : "Shuffle finished"}: ${rendered} rendered, ${reused} existing renders retained.` +
    (rendered || reused ? " Word box on every prepared clip." : "") +
    (skipped ? ` ${skipped} short sources skipped.` : "") +
    (errors
      ? ` ${errors} items need attention. Details are shown on the source and clip cards. Resume shuffle retries missing outputs.`
      : stopped
        ? " Review prepared clips or resume the remaining sources."
        : " Review prepared clips before scheduling.")
  );
}
