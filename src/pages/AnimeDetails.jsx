
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Play,
  Bookmark,
  BookmarkCheck,
  Star,
  CalendarDays,
  Clock3,
  Clapperboard,
  Heart,
  ArrowLeft,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Users,
  Tv,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { getAnimeDetails, getAnimeRecommendations } from "../lib/jikan";
import { supabase } from "../lib/supabase";

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

const getTitle = (anime) => {
  if (!anime) return "Unknown Anime";

  if (anime.title && typeof anime.title === "object") {
    return (
      anime.title.english ||
      anime.title.romaji ||
      anime.title.native ||
      "Unknown Anime"
    );
  }

  return (
    anime.titleEnglish ||
    anime.title_english ||
    anime.title ||
    anime.titleRomaji ||
    anime.title_romaji ||
    anime.anime_title ||
    "Unknown Anime"
  );
};

const getJapaneseTitle = (anime) => {
  if (!anime) return null;

  if (anime.title && typeof anime.title === "object") {
    return anime.title.native || anime.title.romaji || null;
  }

  return (
    anime.japaneseTitle ||
    anime.title_japanese ||
    anime.title_romaji ||
    null
  );
};

const getImage = (anime) =>
  anime?.image ||
  anime?.coverImage?.extraLarge ||
  anime?.coverImage?.large ||
  anime?.coverImage?.medium ||
  anime?.anime_image ||
  null;

const getBanner = (anime) =>
  anime?.bannerImage ||
  anime?.banner ||
  anime?.coverImage?.extraLarge ||
  getImage(anime);

const getSynopsis = (anime) => {
  const raw = anime?.synopsis || anime?.description || "";
  return (
    raw.replace(/<[^>]*>/g, "").trim() ||
    "No synopsis is available for this anime yet."
  );
};

const formatScore = (score) => {
  if (score == null || score === "" || Number.isNaN(Number(score))) {
    return "N/A";
  }

  const n = Number(score);
  return n > 10 ? (n / 10).toFixed(1) : n.toFixed(1);
};

const formatStatus = (status) => {
  if (!status) return null;

  return String(status)
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

/* -------------------------------------------------------------------------- */
/*                                 Components                                 */
/* -------------------------------------------------------------------------- */

function AnimePosterCard({ anime }) {
  const title = getTitle(anime);
  const image = getImage(anime);

  return (
    <Link
      to={`/anime/${anime.id}`}
      className="group block w-36 shrink-0 sm:w-40"
    >
      <div className="theme-card relative aspect-[2/3] overflow-hidden rounded-xl">
        {image ? (
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <div className="hp-fallback flex h-full items-center justify-center">
            <Clapperboard size={32} />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

        {anime.score != null && (
          <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs font-bold text-white">
            <Star
              size={12}
              fill="currentColor"
              style={{ color: "var(--theme-accent)" }}
            />
            {formatScore(anime.score)}
          </span>
        )}
      </div>

      <h3 className="hp-heading mt-2 line-clamp-2 text-sm font-semibold transition group-hover:text-[var(--theme-primary)]">
        {title}
      </h3>

      <p className="hp-muted mt-1 text-xs">
        {anime.seasonYear || anime.year || anime.format || anime.type || "Anime"}
      </p>
    </Link>
  );
}

function DetailItem({ icon: Icon, label, value }) {
  if (!value || (Array.isArray(value) && value.length === 0)) {
    return null;
  }

  const display = Array.isArray(value)
    ? value
        .map((v) => (typeof v === "object" ? v.name || "" : v))
        .filter(Boolean)
        .join(", ")
    : value;

  if (!display) return null;

  return (
    <div className="flex items-start gap-3">
      <div
        className="mt-0.5 rounded-lg p-2"
        style={{
          background:
            "color-mix(in srgb, var(--theme-primary) 12%, transparent)",
          color: "var(--theme-primary)",
        }}
      >
        <Icon size={16} />
      </div>

      <div className="min-w-0">
        <p className="hp-muted text-xs">{label}</p>
        <p className="hp-heading mt-1 break-words text-sm font-medium">
          {display}
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Anime Details                                */
/* -------------------------------------------------------------------------- */

export default function AnimeDetails() {
  const { id } = useParams();

  const [anime, setAnime] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user, setUser] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadAnime() {
      setLoading(true);
      setError("");
      setAnime(null);
      setRecommendations([]);
      setSynopsisExpanded(false);

      try {
        const animeId = Number(id);

        if (!id || !Number.isFinite(animeId) || animeId <= 0) {
          throw new Error("This anime link is invalid.");
        }

        const details = await getAnimeDetails(animeId);

        if (!details) {
          throw new Error("We could not find this anime.");
        }

        if (!active) return;

        setAnime(details);

        try {
          const suggested = await getAnimeRecommendations(animeId);

          if (active) {
            const list = Array.isArray(suggested)
              ? suggested
              : suggested?.results || suggested?.data || [];

            setRecommendations(list);
          }
        } catch {
          if (active) setRecommendations([]);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Could not load anime details.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAnime();

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;

    async function checkSavedStatus() {
      setUser(null);
      setSaved(false);
      setNotice("");

      if (!supabase) return;

      const { data, error: authError } = await supabase.auth.getUser();

      if (!active || authError || !data?.user) return;

      setUser(data.user);

      const { data: savedAnime, error: savedError } = await supabase
        .from("saved_anime")
        .select("anime_id")
        .eq("user_id", data.user.id)
        .eq("anime_id", String(id))
        .maybeSingle();

      if (active && !savedError) {
        setSaved(Boolean(savedAnime));
      }
    }

    checkSavedStatus();

    return () => {
      active = false;
    };
  }, [id]);

  async function toggleSaved() {
    if (!supabase || !user) {
      setNotice("Sign in to add anime to My Vault.");
      return;
    }

    if (!anime || saving) return;

    setSaving(true);
    setNotice("");

    try {
      const title = getTitle(anime);
      const image = getImage(anime);

      if (saved) {
        const { error: deleteError } = await supabase
          .from("saved_anime")
          .delete()
          .eq("user_id", user.id)
          .eq("anime_id", String(anime.id));

        if (deleteError) throw deleteError;

        setSaved(false);
        setNotice("Removed from My Vault.");
      } else {
        const { error: insertError } = await supabase
          .from("saved_anime")
          .insert({
            user_id: user.id,
            anime_id: String(anime.id),
            anime_title: title,
            anime_image: image || null,
          });

        if (insertError) throw insertError;

        setSaved(true);
        setNotice("Added to My Vault.");
      }
    } catch (err) {
      setNotice(err.message || "Could not update My Vault. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div
        id="anime-details"
        className="theme-bg mx-auto min-h-screen max-w-7xl animate-pulse px-4 py-8 sm:px-6"
      >
        <div className="theme-card h-64 rounded-3xl sm:h-96" />

        <div className="mt-8 flex gap-6">
          <div className="theme-card h-56 w-40 shrink-0 rounded-2xl" />

          <div className="flex-1 space-y-4 pt-3">
            <div className="theme-card h-7 w-3/4 rounded" />
            <div className="theme-card h-4 w-1/3 rounded" />
            <div className="theme-card h-4 w-full rounded" />
            <div className="theme-card h-4 w-5/6 rounded" />
          </div>
        </div>

        <style>{detailsStyles}</style>
      </div>
    );
  }

  if (error || !anime) {
    return (
      <div
        id="anime-details"
        className="theme-bg flex min-h-[65vh] flex-col items-center justify-center px-5 text-center"
      >
        <div
          className="mb-4 rounded-2xl p-4"
          style={{
            background: "color-mix(in srgb, #ef4444 12%, transparent)",
            color: "#f87171",
          }}
        >
          <AlertCircle size={32} />
        </div>

        <h1 className="hp-heading text-2xl font-bold">Anime not found</h1>

        <p className="hp-muted mt-3 max-w-md text-sm leading-6">
          {error || "This anime could not be loaded right now."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => window.location.reload()}
            className="hp-btn hp-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold"
          >
            <RefreshCw size={16} />
            Try again
          </button>

          <Link
            to="/explore"
            className="hp-btn hp-btn-secondary rounded-xl px-4 py-3 text-sm font-semibold"
          >
            Explore anime
          </Link>
        </div>

        <style>{detailsStyles}</style>
      </div>
    );
  }

  const title = getTitle(anime);
  const japaneseTitle = getJapaneseTitle(anime);
  const bannerImage = getBanner(anime);
  const poster = getImage(anime);
  const synopsis = getSynopsis(anime);
  const synopsisIsLong = synopsis.length > 450;

  const visibleSynopsis =
    synopsisExpanded || !synopsisIsLong
      ? synopsis
      : `${synopsis.slice(0, 450).trimEnd()}...`;

  const studios =
    anime.studios?.names ||
    anime.studios?.nodes?.map((studio) => studio.name) ||
    anime.studios ||
    [];

  return (
    <div id="anime-details" className="theme-bg min-h-screen">
      <div className="relative h-[260px] overflow-hidden sm:h-[360px] lg:h-[440px]">
        {bannerImage ? (
          <img
            src={bannerImage}
            alt=""
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div
            className="h-full w-full"
            style={{
              background:
                "linear-gradient(135deg, color-mix(in srgb, var(--theme-primary) 30%, var(--theme-background)), var(--theme-background))",
            }}
          />
        )}

        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to top, var(--theme-background), color-mix(in srgb, var(--theme-background) 60%, transparent), transparent)",
          }}
        />

        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to right, color-mix(in srgb, var(--theme-background) 75%, transparent), transparent)",
          }}
        />

        <div className="absolute left-4 top-5 sm:left-8 sm:top-8">
          <Link
            to="/explore"
            className="hp-btn hp-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold backdrop-blur"
          >
            <ArrowLeft size={16} />
            Back to Explore
          </Link>
        </div>

        <div className="absolute bottom-8 left-4 right-4 sm:bottom-10 sm:left-8 lg:left-12">
          <p className="hp-accent mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em]">
            <Sparkles size={15} />
            Anime Vault Spotlight
          </p>

          <h1 className="max-w-4xl text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl lg:text-6xl">
            {title}
          </h1>

          {japaneseTitle && japaneseTitle !== title && (
            <p className="mt-3 max-w-3xl text-sm text-zinc-300 sm:text-base">
              {japaneseTitle}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="relative -mt-2 grid gap-8 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
          <aside>
            <div className="theme-card overflow-hidden rounded-2xl border shadow-2xl">
              {poster ? (
                <img
                  src={poster}
                  alt={title}
                  className="aspect-[2/3] w-full object-cover"
                />
              ) : (
                <div className="hp-fallback flex aspect-[2/3] items-center justify-center">
                  <Clapperboard size={40} />
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                to={`/watch/${anime.id}`}
                className="hp-btn hp-btn-primary col-span-2 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold"
              >
                <Play size={17} fill="currentColor" />
                Watch
              </Link>

              <button
                onClick={toggleSaved}
                disabled={saving}
                className={`hp-btn col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-60 ${
                  saved ? "hp-btn-primary" : "hp-btn-secondary"
                }`}
              >
                {saved ? (
                  <BookmarkCheck size={17} />
                ) : (
                  <Bookmark size={17} />
                )}

                {saving
                  ? "Saving..."
                  : saved
                    ? "In My Vault"
                    : "Add to My Vault"}
              </button>
            </div>

            {notice && (
              <p role="status" className="hp-accent mt-3 text-sm leading-5">
                {notice}

                {notice.includes("Sign in") && (
                  <>
                    {" "}
                    <Link
                      to="/login"
                      className="font-semibold underline underline-offset-4"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </p>
            )}

            <div className="theme-card mt-6 rounded-2xl border p-4">
              <h2 className="hp-heading mb-4 text-sm font-bold">
                Anime information
              </h2>

              <div className="space-y-4">
                <DetailItem
                  icon={Tv}
                  label="Format"
                  value={anime.format || anime.type}
                />

                <DetailItem
                  icon={CalendarDays}
                  label="Year"
                  value={anime.seasonYear || anime.year}
                />

                <DetailItem
                  icon={Clapperboard}
                  label="Episodes"
                  value={anime.episodes ? String(anime.episodes) : null}
                />

                <DetailItem
                  icon={Clock3}
                  label="Duration"
                  value={anime.duration ? `${anime.duration} min` : null}
                />

                <DetailItem
                  icon={Sparkles}
                  label="Status"
                  value={formatStatus(anime.status)}
                />

                <DetailItem icon={Users} label="Studios" value={studios} />
              </div>
            </div>
          </aside>

          <main className="min-w-0 pt-5 md:pt-8">
            <div className="flex flex-wrap items-center gap-3">
              <div className="theme-card flex items-center gap-2 rounded-xl border px-4 py-3">
                <Star
                  size={20}
                  fill="currentColor"
                  style={{ color: "var(--theme-accent)" }}
                />

                <div>
                  <p className="hp-heading text-lg font-black">
                    {formatScore(anime.score)}
                  </p>
                  <p className="hp-muted text-[10px] uppercase tracking-wider">
                    User score
                  </p>
                </div>
              </div>

              {anime.rank && (
                <div className="theme-card rounded-xl border px-4 py-3">
                  <p className="hp-heading text-lg font-black">#{anime.rank}</p>
                  <p className="hp-muted text-[10px] uppercase tracking-wider">
                    Ranking
                  </p>
                </div>
              )}

              {anime.popularity && (
                <div className="theme-card rounded-xl border px-4 py-3">
                  <p className="hp-heading text-lg font-black">
                    #{anime.popularity}
                  </p>
                  <p className="hp-muted text-[10px] uppercase tracking-wider">
                    Popularity
                  </p>
                </div>
              )}
            </div>

            {anime.genres?.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {anime.genres.map((genre) => (
                  <Link
                    key={genre}
                    to={`/explore?genre=${encodeURIComponent(genre)}`}
                    className="hp-badge rounded-full px-3.5 py-2 text-xs font-semibold"
                  >
                    {genre}
                  </Link>
                ))}
              </div>
            )}

            <section className="mt-8">
              <h2 className="hp-heading text-xl font-bold sm:text-2xl">
                Synopsis
              </h2>

              <p className="hp-muted mt-4 whitespace-pre-line text-sm leading-7 sm:text-base sm:leading-8">
                {visibleSynopsis}
              </p>

              {synopsisIsLong && (
                <button
                  onClick={() =>
                    setSynopsisExpanded((current) => !current)
                  }
                  className="hp-accent mt-3 text-sm font-semibold transition hover:underline"
                >
                  {synopsisExpanded ? "Show less" : "Read more"}
                </button>
              )}
            </section>

            <section className="theme-card mt-9 rounded-2xl border p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div
                  className="rounded-xl p-2.5"
                  style={{
                    background:
                      "color-mix(in srgb, var(--theme-primary) 12%, transparent)",
                    color: "var(--theme-primary)",
                  }}
                >
                  <Heart size={20} />
                </div>

                <div>
                  <h2 className="hp-heading font-bold">
                    Make it part of your vault
                  </h2>
                  <p className="hp-muted mt-1 text-sm">
                    Keep track of the anime you want to explore.
                  </p>
                </div>
              </div>

              <button
                onClick={toggleSaved}
                disabled={saving}
                className={`hp-btn mt-5 inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-60 ${
                  saved ? "hp-btn-primary" : "hp-btn-secondary"
                }`}
              >
                {saved ? (
                  <BookmarkCheck size={17} />
                ) : (
                  <Bookmark size={17} />
                )}

                {saving
                  ? "Saving..."
                  : saved
                    ? "Saved to My Vault"
                    : "Save this anime"}
              </button>
            </section>

            {recommendations.length > 0 && (
              <section className="mt-10">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="hp-accent text-xs font-bold uppercase tracking-[0.18em]">
                      Keep exploring
                    </p>

                    <h2 className="hp-heading mt-1 text-xl font-bold sm:text-2xl">
                      You might also like
                    </h2>
                  </div>

                  <Link
                    to="/explore"
                    className="hp-accent inline-flex items-center gap-1 text-sm font-semibold transition"
                  >
                    View all
                    <ChevronRight size={16} />
                  </Link>
                </div>

                <div className="flex gap-4 overflow-x-auto pb-4">
                  {recommendations.slice(0, 8).map((item) => (
                    <AnimePosterCard
                      key={item.id || item.anilist_id}
                      anime={item.anime || item}
                    />
                  ))}
                </div>
              </section>
            )}

            {(anime.siteUrl || anime.url) && (
              <a
                href={anime.siteUrl || anime.url}
                target="_blank"
                rel="noreferrer"
                className="hp-muted mt-8 inline-flex items-center gap-2 text-sm transition hover:text-[var(--theme-primary)]"
              >
                View source details
                <ExternalLink size={14} />
              </a>
            )}
          </main>
        </div>
      </div>

      <style>{detailsStyles}</style>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    Styles                                  */
/* -------------------------------------------------------------------------- */

const detailsStyles = `
  #anime-details {
    --hp-primary: var(--theme-primary, #ff6a00);
    --hp-secondary: var(--theme-secondary, #ff8c42);
    --hp-surface: var(--theme-surface, #151515);
    --hp-elevated: var(--theme-surface-elevated, #1d1d1f);
    --hp-border: var(--theme-border, rgba(255, 255, 255, 0.1));
    --hp-glow: var(--theme-glow, rgba(255, 106, 0, 0.25);

    --hp-on-background: var(--theme-text-on-background, #ffffff);
    --hp-on-surface: var(--theme-text-on-surface, #ffffff);
    --hp-on-elevated: var(--theme-text-on-elevated, #ffffff);
    --hp-on-primary: var(--theme-text-on-primary, #18181b);
    --hp-on-secondary: var(--theme-text-on-secondary, #18181b);

    --hp-muted: var(--theme-text-muted, #a1a1aa);
    --hp-brand: var(--theme-text-brand, #ff6a00);

    color: var(--hp-on-background);
  }

  #anime-details .hp-heading {
    color: var(--hp-on-background);
  }

  #anime-details .hp-muted {
    color: var(--hp-muted);
  }

  #anime-details .hp-accent {
    color: var(--hp-brand);
  }

  #anime-details .hp-btn {
    cursor: pointer;
    border: 1px solid transparent;
    text-decoration: none;
    transition:
      background-color 200ms ease,
      border-color 200ms ease,
      box-shadow 200ms ease,
      transform 200ms ease;
  }

  #anime-details .hp-btn-primary {
    background-color: var(--hp-primary);
    border-color: var(--hp-primary);
    color: var(--hp-on-primary);
  }

  #anime-details .hp-btn-primary:hover,
  #anime-details .hp-btn-primary:focus-visible {
    background-color: var(--hp-secondary);
    border-color: var(--hp-secondary);
    color: var(--hp-on-secondary);
    box-shadow: 0 8px 24px -10px var(--hp-glow);
  }

  #anime-details .hp-btn-secondary {
    background-color: color-mix(in srgb, var(--hp-elevated) 92%, transparent);
    border-color: var(--hp-border);
    color: var(--hp-on-elevated);
  }

  #anime-details .hp-btn-secondary:hover,
  #anime-details .hp-btn-secondary:focus-visible {
    background-color: color-mix(in srgb, var(--hp-primary) 14%, var(--hp-elevated));
    border-color: var(--hp-primary);
    color: var(--hp-on-elevated);
  }

  #anime-details .hp-badge {
    background-color: var(--hp-primary);
    border: 1px solid var(--hp-primary);
    color: var(--hp-on-primary);
  }

  #anime-details .hp-fallback {
    background-color: var(--hp-elevated);
    color: var(--hp-on-elevated);
  }

  #anime-details .theme-card {
    background-color: var(--hp-surface);
    border-color: var(--hp-border);
    color: var(--hp-on-surface);
  }

  #anime-details button:focus-visible,
  #anime-details a:focus-visible {
    outline: 2px solid var(--hp-brand);
    outline-offset: 3px;
  }
`;
