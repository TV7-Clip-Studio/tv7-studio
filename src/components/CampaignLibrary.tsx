import { useEffect, useState } from "react";
import { campaignSummary, type Campaign, type Request } from "../campaigns";
import "./CampaignWorkspace.css";

type Props = {
  accessToken: string;
  profileId: string;
  request: Request;
  onOpen: (id: number) => void;
  onSignIn: () => void;
};

export default function CampaignLibrary({
  accessToken,
  profileId,
  request,
  onOpen,
  onSignIn,
}: Props) {
  // Bind cached responses to the exact profile/session so a changed identity never
  // renders another profile's rows, including before the next effect has run.
  const scope = profileId + ":" + accessToken;
  const [result, setResult] = useState<{
    scope: string;
    rows: Campaign[];
    error: string;
  } | null>(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    void request<Campaign[]>(
      "/api/v1/campaigns?creator_profile_id=" + encodeURIComponent(profileId),
      accessToken,
    )
      .then((rows) => {
        if (!cancelled) setResult({ scope, rows, error: "" });
      })
      .catch((failure) => {
        if (!cancelled)
          setResult({
            scope,
            rows: [],
            error: failure instanceof Error ? failure.message : String(failure),
          });
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, profileId, request, scope, refresh]);
  const current = result?.scope === scope ? result : null;
  return (
    <section className="panel release-library" aria-label="Release projects">
      <div className="library-heading">
        <div>
          <h2>
            Release projects {current && <span>{current.rows.length}</span>}
          </h2>
          <p className="note">
            Trailers, clips and creative assets supplied together. Open a
            project to review its exact renders and proposed release dates.
          </p>
        </div>
        {accessToken && (
          <button
            className="secondary"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Refresh releases
          </button>
        )}
      </div>
      {!accessToken ? (
        <p>
          Sign in to see this profile’s release projects.{" "}
          <button className="secondary" onClick={onSignIn}>
            Sign in
          </button>
        </p>
      ) : !current ? (
        <p role="status">Loading release projects…</p>
      ) : current.error ? (
        <p role="alert" className="error">
          Could not load release projects: {current.error}
        </p>
      ) : !current.rows.length ? (
        <p className="note">
          No release packages in this profile yet. Import a release package or
          start with a source video below.
        </p>
      ) : (
        <div className="release-project-list">
          {current.rows.map((campaign) => {
            const summary = campaignSummary(campaign);
            return (
              <article className="release-project" key={campaign.id}>
                <div>
                  <span className="kicker">
                    RELEASE PROJECT · REVISION {campaign.package.revision}
                  </span>
                  <h3>{campaign.package.title}</h3>
                  <p>
                    {summary.videos.length} videos · {summary.clips} clips ·{" "}
                    {summary.accepted} content accepted · {summary.proposed}{" "}
                    proposed dates
                  </p>
                  {campaign.package.description && (
                    <p className="note">{campaign.package.description}</p>
                  )}
                </div>
                <button className="primary" onClick={() => onOpen(campaign.id)}>
                  Review project
                </button>
                <p className="note">
                  Package references · media stays in its source location. Dates
                  are proposals; dispatch is pending.
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
