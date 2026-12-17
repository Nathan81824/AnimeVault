import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import {
  Play,
  ChevronLeft,
  ChevronRight,
  Star,
  ArrowRight,
  Sparkles,
  Clapperboard,
  Flame,
  Eye,
  Compass,
  Volume2,
  VolumeX,
  Heart,
  Clock,
  RotateCcw,
  MessageCircle,
  Activity,
  ArrowUpRight,
  Users,
  TrendingUp,
  Zap,
  Shuffle,
  Crown,
  BookOpen,
} from "lucide-react";

import { getTrendingAnime } from "../lib/jikan";
import { supabase } from "../lib/supabase";
import shortService from "../features/shorts/services/shortsService";
import { useAnimeStore } from "../features/anime/animeStore";
import SearchBox from "../components/search/SearchBox";
import useSearchStore from "../features/search/searchStore";
import useSearchResults from "../features/search/services/useSearchResults";
import mangaService from "../features/manga/mangaService";

const SHORTS_PER_SECTION = 5;
const INITIAL_SHORTS_FETCHED = 100;
const MORE_SHORTS_PER_STEP = 10;
const MORE_SHORTS_FETCH = 30;
const VIEW_COUNT_CONCURRENCY = 10;
const VIEW_COUNT_TIMEOUT_MS = 6000;
const PREVIEW_HOVER_DELAY = 220;
const MORE_ANIME_PER_PAGE = 24;

const FALLBACK_ANIME = [
  {
    id: 1,
    title: "Solo Leveling",
    synopsis: "A hunter discovers a mysterious system that allows him to grow stronger beyond every limit.",
    score: 86,
    status: "RELEASING",
    genres: ["Action", "Fantasy"],
    episodes: 12,
  },
  {
    id: 16498,
    title: "Attack on Titan",
    synopsis: "Humanity fights for survival behind enormous walls while uncovering secrets about the world.",
    score: 85,
    status: "FINISHED",
    genres: ["Action", "Drama"],
    episodes: 25,
  },
  {
    id: 101922,
    title: "Demon Slayer",
    synopsis: "A young swordsman joins the fight against demons to protect the people he loves.",
    score: 85,
    status: "FINISHED",
    genres: ["Action", "Fantasy"],
    episodes: 26,
  },
];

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

const getMangaTitle = (manga) => {
  if (!manga) return "Unknown Manga";
  return (
    manga.title ||
    manga.title_english ||
    manga.title_romaji ||
    manga.title_native ||
    "Unknown Manga"
  );
};

const getImage = (anime) =>
  anime?.bannerImage ||
  anime?.image ||
  anime?.anime_image ||
  anime?.coverImage?.extraLarge ||
  anime?.coverImage?.large ||
  anime?.coverImage?.medium ||
  null;

const getCover = (anime) =>
  anime?.image ||
  anime?.anime_image ||
  anime?.coverImage?.large ||
  anime?.coverImage?.extraLarge ||
  anime?.bannerImage ||
  null;

const getMangaCover = (manga) =>
  manga?.cover_image ||
  manga?.coverImage ||
  manga?.coverImage?.extraLarge ||
  manga?.coverImage?.large ||
  manga?.coverImage?.medium ||
  null;

const getDescription = (anime) => {
  const description = anime?.synopsis || anime?.description || "";
  if (!description) {
    return "Discover new adventures, unforgettable characters, and your next favourite anime on AnimeVault.";
  }
  return description.replace(/<[^>]*>/g, "").trim();
};

const formatStatus = (status) => {
  if (!status) return "Anime";
  return String(status)
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatMangaStatus = (status) => {
  if (!status) return "Manga";
  return String(status)
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatCount = (value) => {
  const count = Number(value ?? 0);
  if (!Number.isFinite(count)) return "0";
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count.toLocaleString();
};

const formatTime = (seconds) => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  }

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
};

const formatActivityTime = (date) => {
  if (!date) return "Recently";
  const timestamp = new Date(date).getTime();
  if (!Number.isFinite(timestamp)) return "Recently";

  const difference = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
};

const getYoutubeId = (value) => {
  if (!value) return null;

  try {
    const parsed = new URL(value);
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const parts = parsed.pathname.split("/").filter(Boolean);
    let id = null;

    if (hostname === "youtu.be") {
      id = parts[0];
    } else if (
      ["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(hostname)
    ) {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v");
      } else if (["embed", "shorts", "live", "v"].includes(parts[0])) {
        id = parts[1];
      }
    }

    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
};

const getShortId = (short) => short?.id || short?.short_id || null;

const getShortCreatorId = (short) =>
  short?.creator_id ||
  short?.user_id ||
  short?.userId ||
  short?.creator?.id ||
  short?.creator?.user_id ||
  short?.creator?.userId ||
  short?.profile?.id ||
  null;

const getShortCreatorInfo = (short) => {
  const id = getShortCreatorId(short);
  const profile = short?.profile || short?.creator || null;
  const name =
    profile?.display_name ||
    profile?.username ||
    short?.creator_name ||
    short?.username ||
    "AnimeVault creator";
  const username = profile?.username
    ? `@${profile.username}`
    : short?.username
      ? `@${short.username}`
      : "Creator";

  return {
    id,
    name,
    username,
    avatar: profile?.avatar_url || null,
    initial: name.trim().charAt(0).toUpperCase() || "A",
    link: id ? `/channel/${encodeURIComponent(id)}` : "/channels",
  };
};

const getShortViews = (short) => {
  const views = Number(short?.viewCount ?? short?.view_count ?? short?.views ?? 0);
  return Number.isFinite(views) ? views : 0;
};

const getShortDate = (short) =>
  short?.published_at ||
  short?.publishedAt ||
  short?.created_at ||
  short?.createdAt ||
  short?.updated_at ||
  null;

const getShortTimestamp = (short) => {
  const value = new Date(getShortDate(short) || 0).getTime();
  return Number.isFinite(value) ? value : 0;
};

const shuffleArray = (items) => {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const randomIndex = Math.floor(Math.random() * (i + 1));
    [result[i], result[randomIndex]] = [result[randomIndex], result[i]];
  }

  return result;
};

const shuffleShorts = (items) => {
  if (!Array.isArray(items) || !items.length) return [];

  const uniqueShorts = [];
  const seenIds = new Set();

  for (const short of items) {
    const id = getShortId(short);
    if (!id || seenIds.has(String(id))) continue;
    seenIds.add(String(id));
    uniqueShorts.push(short);
  }

  if (uniqueShorts.length <= 1) return uniqueShorts;

  const creatorGroups = new Map();

  for (const short of uniqueShorts) {
    const creatorId = getShortCreatorId(short);
    const groupId = creatorId ? `creator-${creatorId}` : `short-${getShortId(short)}`;

    if (!creatorGroups.has(groupId)) creatorGroups.set(groupId, []);
    creatorGroups.get(groupId).push(short);
  }

  const groups = shuffleArray(
    Array.from(creatorGroups.entries()).map(([id, group]) => ({
      id,
      shorts: shuffleArray(group),
    }))
  );

  const result = [];
  let previousGroupId = null;

  while (groups.length) {
    const available = groups.filter(
      (group) => group.shorts.length && group.id !== previousGroupId
    );

    const candidates = available.length
      ? available
      : groups.filter((group) => group.shorts.length);

    const selected = candidates[Math.floor(Math.random() * candidates.length)];
    result.push(selected.shorts.shift());
    previousGroupId = selected.id;

    if (!selected.shorts.length) {
      const index = groups.indexOf(selected);
      if (index !== -1) groups.splice(index, 1);
    }
  }

  return result;
};

const EMPTY_SHORT_SECTIONS = { trending: [], latest: [], creator: null, random: [], remaining: [] };

const chunkItems = (items, size) => {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
};

const buildShortSections = (shorts) => {
  const pool = [];
  const seenIds = new Set();

  for (const short of Array.isArray(shorts) ? shorts : []) {
    const id = String(getShortId(short) || "");
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    pool.push(short);
  }

  if (!pool.length) return EMPTY_SHORT_SECTIONS;

  const byNewest = (a, b) => getShortTimestamp(b) - getShortTimestamp(a);
  const byViews = (a, b) => getShortViews(b) - getShortViews(a) || byNewest(a, b);

  const SOFT_CREATOR_LIMIT = 2;
  const usedIds = new Set();
  const idOf = (short) => String(getShortId(short));
  const creatorKey = (short) => String(getShortCreatorId(short) || `solo-${idOf(short)}`);

  const pick = (candidates, maxCount) => {
    const result = [];
    const counts = new Map();

    for (const limit of [SOFT_CREATOR_LIMIT, Infinity]) {
      for (const short of candidates) {
        if (result.length >= maxCount) break;
        const id = idOf(short);
        if (usedIds.has(id) || result.includes(short)) continue;

        const key = creatorKey(short);
        const count = counts.get(key) || 0;
        if (count >= limit) continue;

        result.push(short);
        counts.set(key, count + 1);
      }
    }

    result.forEach((short) => usedIds.add(idOf(short)));
    return result;
  };

  const trending = pick([...pool].filter((short) => getShortViews(short) > 0).sort(byViews), SHORTS_PER_SECTION);
  const latest = pick([...pool].sort(byNewest), SHORTS_PER_SECTION);

  let creator = null;
  const groups = new Map();

  for (const short of pool) {
    if (usedIds.has(idOf(short))) continue;
    const id = getShortCreatorId(short);
    if (!id) continue;
    const key = String(id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(short);
  }

  const bestGroup = Array.from(groups.values())
    .filter((items) => items.length >= 2)
    .map((items) => ({ items, totalViews: items.reduce((sum, item) => sum + getShortViews(item), 0) }))
    .sort((a, b) => b.totalViews - a.totalViews || b.items.length - a.items.length)[0];

  if (bestGroup) {
    const picked = pick([...bestGroup.items].sort(byViews), SHORTS_PER_SECTION);

    if (picked.length) {
      creator = {
        info: getShortCreatorInfo(picked[0]),
        shorts: picked,
        totalViews: picked.reduce((sum, item) => sum + getShortViews(item), 0),
      };
    }
  }

  const leftovers = shuffleShorts(pool.filter((short) => !usedIds.has(idOf(short))));
  const random = pick(leftovers, SHORTS_PER_SECTION);
  const remaining = shuffleShorts(pool.filter((short) => !usedIds.has(idOf(short))));

  return { trending, latest, creator, random, remaining };
};

const getActualViewCount = (result, fallback = 0) => {
  if (typeof result === "number") return result;
  if (!result || result.success === false) return fallback;
  const count = result.viewCount ?? result.view_count ?? result.count ?? result.views ?? result.data?.count;
  return count === undefined || count === null ? fallback : Number(count);
};

const withCreatorProfiles = async (items) => {
  const missing = [...new Set(
    items.filter((short) => !(short.profile || short.creator)).map(getShortCreatorId).filter(Boolean)
  )];

  let profileMap = new Map();

  if (missing.length) {
    const { data, error: profilesError } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", missing);

    if (profilesError) console.error("Could not load Short creator profiles:", profilesError);
    else profileMap = new Map((data || []).map((profile) => [profile.id, profile]));
  }

  return items.map((short) => {
    const creatorId = getShortCreatorId(short);
    return {
      ...short,
      creator_id: creatorId,
      profile: short.profile || short.creator || (creatorId && profileMap.get(creatorId)) || null,
    };
  });
};

const withViewCounts = async (items) => {
  if (typeof shortService.getViewCount !== "function" || !items.length) return items;

  const counts = new Map();
  let cursor = 0;
  let timedOut = false;

  const worker = async () => {
    while (!timedOut && cursor < items.length) {
      const short = items[cursor++];
      const id = getShortId(short);
      if (!id) continue;

      try {
        const result = await shortService.getViewCount(id);
        if (result?.success !== false) {
          counts.set(String(id), getActualViewCount(result, getShortViews(short)));
        }
      } catch (err) {
        console.error(`Could not load views for Short ${id}:`, err);
      }
    }
  };

  const timeout = new Promise((resolve) => {
    window.setTimeout(() => {
      timedOut = true;
      resolve();
    }, VIEW_COUNT_TIMEOUT_MS);
  });

  await Promise.race([
    Promise.all(Array.from({ length: Math.min(VIEW_COUNT_CONCURRENCY, items.length) }, worker)),
    timeout,
  ]);

  return items.map((short) => {
    const count = counts.get(String(getShortId(short)));
    return count === undefined ? short : { ...short, viewCount: count, view_count: count };
  });
};

const getShortVideoUrl = (short) =>
  short.videoUrl || short.video_url || short.video || short.url || "";

const getShortThumbnail = (short, youtubeId) =>
  short.thumbnailUrl ||
  short.thumbnail_url ||
  short.thumbnail ||
  short.cover_image ||
  short.coverImage ||
  short.preview_url ||
  short.previewUrl ||
  short.poster ||
  short.image ||
  short.image_url ||
  (youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : "");

/* -------------------------------------------------------------------------- */
/*                         Shorts preview coordination                        */
/* -------------------------------------------------------------------------- */

const ShortPreviewContext = createContext({
  activeId: null,
  setActiveId: () => {},
});

const SHORT_SIZES = {
  rail: "w-[165px] sm:w-[195px]",
  compact: "w-[145px] sm:w-[165px]",
  ranked: "w-[150px] sm:w-[190px]",
};

const SHORT_VARIANTS = {
  default: { label: "Short", icon: Play },
  trending: { label: "Trending", icon: TrendingUp },
  fresh: { label: "New", icon: Zap },
  creator: { label: "Short", icon: Play },
  random: { label: "Random", icon: Shuffle },
};

/* -------------------------------------------------------------------------- */
/*                                 Components                                 */
/* -------------------------------------------------------------------------- */

function HorizontalScroll({ children, className = "" }) {
  const ref = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 8);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return undefined;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update, children]);

  const scroll = (dir) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.7), behavior: "smooth" });
  };

  return (
    <div className="relative">
      {canLeft && (
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label="Scroll left"
          className="hp-btn hp-btn-secondary absolute left-0 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full shadow-lg"
        >
          <ChevronLeft size={20} />
        </button>
      )}
      {canRight && (
        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label="Scroll right"
          className="hp-btn hp-btn-secondary absolute right-0 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full shadow-lg"
        >
          <ChevronRight size={20} />
        </button>
      )}
      <div ref={ref} className={`flex gap-4 overflow-x-auto pb-3 pt-2 ${className}`}>
        {children}
      </div>
    </div>
  );
}

function SectionHeading({ eyebrow, title, subtitle, icon: Icon, link, linkLabel = "View all", action }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="mb-3 flex items-center gap-2">
          {Icon && <Icon size={15} className="hp-accent" aria-hidden="true" />}
          <span className="hp-accent text-[11px] font-extrabold uppercase tracking-[0.22em]">
            {eyebrow}
          </span>
        </div>

        <h2 className="hp-heading text-2xl font-black tracking-tight sm:text-3xl">
          {title}
        </h2>

        {subtitle && (
          <p className="hp-muted mt-2 max-w-2xl text-sm leading-6">
            {subtitle}
          </p>
        )}
      </div>

      {action}

      {!action && link && (
        <Link to={link} className="hp-btn hp-btn-secondary group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition">
          {linkLabel} <ArrowRight size={15} className="transition group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

function HeroSlider({ animeList }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [imageErrors, setImageErrors] = useState({});

  const slides = animeList.filter((anime) => anime?.id).slice(0, 6);
  const displaySlides = slides.length ? slides : FALLBACK_ANIME;
  const activeAnime = displaySlides[activeIndex] || displaySlides[0];
  const background = imageErrors[activeAnime.id] ? null : getImage(activeAnime);

  const nextSlide = useCallback(() => {
    setActiveIndex((current) => (current + 1) % displaySlides.length);
  }, [displaySlides.length]);

  const previousSlide = useCallback(() => {
    setActiveIndex((current) => (current - 1 + displaySlides.length) % displaySlides.length);
  }, [displaySlides.length]);

  useEffect(() => setActiveIndex(0), [animeList.length]);

  useEffect(() => {
    if (displaySlides.length < 2) return undefined;
    const timer = window.setInterval(nextSlide, 7500);
    return () => window.clearInterval(timer);
  }, [nextSlide, displaySlides.length]);

  return (
    <section className="theme-bg relative isolate min-h-[590px] overflow-hidden sm:min-h-[650px] lg:min-h-[720px]">
      {background && (
        <img
          key={activeAnime.id}
          src={background}
          alt=""
          className="absolute inset-0 -z-30 h-full w-full object-cover"
          onError={() => setImageErrors((current) => ({ ...current, [activeAnime.id]: true }))}
        />
      )}

      <div className="absolute inset-0 -z-20" style={{
        background: "linear-gradient(90deg,var(--theme-background) 0%,color-mix(in srgb,var(--theme-background) 85%,transparent) 55%,transparent 100%)"
      }} />

      <div className="absolute inset-0 -z-20" style={{
        background: "linear-gradient(0deg,var(--theme-background) 0%,transparent 65%,color-mix(in srgb,var(--theme-background) 35%,transparent) 100%)"
      }} />

      <div className="hp-glow pointer-events-none absolute -left-40 top-10 -z-10 h-96 w-96 rounded-full" aria-hidden="true" />

      <div className="mx-auto flex min-h-[590px] max-w-7xl items-center px-5 pb-28 pt-28 sm:min-h-[650px] sm:px-8 lg:min-h-[720px] lg:px-12">
        <div key={activeAnime.id} className="max-w-3xl animate-[heroEnter_500ms_ease-out]">
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <span className="hp-badge inline-flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-[0.18em]">
              <Sparkles size={13} aria-hidden="true" /> Featured anime
            </span>
            <span className="rounded-full border border-white/15 bg-black/65 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-white">
              {formatStatus(activeAnime.status)}
            </span>
          </div>

          <p className="hp-accent mb-4 text-xs font-bold uppercase tracking-[0.25em]">
            Discover your next adventure
          </p>

          <h1 className="max-w-3xl text-5xl font-black leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
            {getTitle(activeAnime)}<span style={{ color: "var(--theme-primary)" }}>.</span>
          </h1>

          <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-zinc-300">
            {activeAnime.score > 0 && (
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                <Star size={16} fill="currentColor" style={{ color: "var(--theme-accent)" }} />
                {Number(activeAnime.score) > 10
                  ? (Number(activeAnime.score) / 10).toFixed(1)
                  : Number(activeAnime.score).toFixed(1)}
              </span>
            )}
            {activeAnime.seasonYear && <span>{activeAnime.seasonYear}</span>}
            {activeAnime.format && <span>{formatStatus(activeAnime.format)}</span>}
            {activeAnime.episodes && <span>{activeAnime.episodes} Episodes</span>}
          </div>

          <p className="mt-6 max-w-2xl text-sm leading-8 text-zinc-300 sm:text-base">
            {getDescription(activeAnime).length > 240
              ? `${getDescription(activeAnime).slice(0, 240).trim()}...`
              : getDescription(activeAnime)}
          </p>

          {activeAnime.genres?.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {activeAnime.genres.slice(0, 4).map((genre) => (
                <span key={genre} className="rounded-lg border border-white/10 bg-black/55 px-3 py-1.5 text-xs font-semibold text-white">
                  {genre}
                </span>
              ))}
            </div>
          )}

          <div className="mt-9 flex flex-wrap gap-3">
            <Link to={`/watch/${activeAnime.id}`} className="hp-btn hp-btn-primary inline-flex items-center gap-3 rounded-xl px-6 py-4 text-sm font-black shadow-xl transition hover:-translate-y-1">
              <Play size={17} fill="currentColor" aria-hidden="true" /> Explore Anime
            </Link>

            <Link to={`/anime/${activeAnime.id}`} className="hp-btn hp-btn-secondary inline-flex items-center gap-2 rounded-xl px-6 py-4 text-sm font-bold transition">
              More Details <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {displaySlides.length > 1 && (
        <div className="absolute bottom-8 left-5 right-5 flex items-center justify-between sm:left-8 sm:right-8 lg:left-12 lg:right-12">
          <div className="flex items-center gap-2">
            {displaySlides.map((anime, index) => (
              <button
                key={anime.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Show ${getTitle(anime)}`}
                aria-current={index === activeIndex ? "true" : undefined}
                className="h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: index === activeIndex ? "2.5rem" : "1.25rem",
                  background: index === activeIndex ? "var(--theme-primary)" : "rgba(255,255,255,.55)",
                }}
              />
            ))}
            <span className="ml-2 text-xs font-semibold text-white/70">
              {activeIndex + 1} / {displaySlides.length}
            </span>
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={previousSlide} aria-label="Previous anime" className="hp-btn hp-btn-secondary grid h-10 w-10 place-items-center rounded-full">
              <ChevronLeft size={20} />
            </button>
            <button type="button" onClick={nextSlide} aria-label="Next anime" className="hp-btn hp-btn-primary grid h-10 w-10 place-items-center rounded-full">
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes heroEnter {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </section>
  );
}

function AnimeCard({ anime }) {
  const title = getTitle(anime);
  const image = getCover(anime);

  return (
    <Link to={`/anime/${anime.id}`} className="group block min-w-0">
      <div className="theme-card relative aspect-[3/4.2] overflow-hidden rounded-2xl transition duration-300 group-hover:-translate-y-1">
        {image ? (
          <img src={image} alt={title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" onError={(event) => { event.currentTarget.style.display = "none"; }} />
        ) : (
          <div className="hp-fallback flex h-full items-center justify-center p-4 text-center">
            <span className="font-bold">{title}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/15 to-transparent" />

        {anime.score > 0 && (
          <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg bg-black/80 px-2.5 py-1.5 text-xs font-bold text-white">
            <Star size={12} fill="currentColor" style={{ color: "var(--theme-accent)" }} />
            {Number(anime.score) > 10
              ? (Number(anime.score) / 10).toFixed(1)
              : Number(anime.score).toFixed(1)}
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 p-4">
          {anime.genres?.[0] && <span className="hp-badge mb-2 inline-block rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-wider">{anime.genres[0]}</span>}
          <h3 className="line-clamp-2 text-sm font-bold leading-5 text-white sm:text-base">{title}</h3>
          <p className="mt-2 text-[11px] text-white/80">{formatStatus(anime.status)}{anime.episodes ? ` · ${anime.episodes} Episodes` : ""}</p>
        </div>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition duration-300 group-hover:opacity-100">
          <span className="hp-btn hp-btn-primary grid h-11 w-11 place-items-center rounded-full"><Play size={17} fill="currentColor" /></span>
        </div>
      </div>
    </Link>
  );
}

function MangaCard({ manga }) {
  const title = getMangaTitle(manga);
  const image = getMangaCover(manga);

  return (
    <Link to={`/manga/${manga.id}`} className="group block min-w-0">
      <div className="theme-card relative aspect-[3/4.2] overflow-hidden rounded-2xl transition duration-300 group-hover:-translate-y-1">
        {image ? (
          <img src={image} alt={title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" onError={(event) => { event.currentTarget.style.display = "none"; }} />
        ) : (
          <div className="hp-fallback flex h-full items-center justify-center p-4 text-center">
            <span className="font-bold">{title}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/15 to-transparent" />

        {manga.score > 0 && (
          <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg bg-black/80 px-2.5 py-1.5 text-xs font-bold text-white">
            <Star size={12} fill="currentColor" style={{ color: "var(--theme-accent)" }} />
            {Number(manga.score) > 10
              ? (Number(manga.score) / 10).toFixed(1)
              : Number(manga.score).toFixed(1)}
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 p-4">
          {manga.genres?.[0] && <span className="hp-badge mb-2 inline-block rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-wider">{manga.genres[0]}</span>}
          <h3 className="line-clamp-2 text-sm font-bold leading-5 text-white sm:text-base">{title}</h3>
          <p className="mt-2 text-[11px] text-white/80">
            {formatMangaStatus(manga.status)}
            {manga.chapters ? ` · ${manga.chapters} Ch.` : ""}
          </p>
        </div>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition duration-300 group-hover:opacity-100">
          <span className="hp-btn hp-btn-primary grid h-11 w-11 place-items-center rounded-full"><BookOpen size={17} /></span>
        </div>
      </div>
    </Link>
  );
}

function AnimeSection({ title, subtitle, animeList, loading, viewAllTo, eyebrow = "Anime collection", icon: Icon = Flame }) {
  if (!loading && animeList.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <SectionHeading eyebrow={eyebrow} title={title} subtitle={subtitle} icon={Icon} link={viewAllTo} />
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card aspect-[3/4.2] animate-pulse rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {animeList.map((anime) => <AnimeCard key={anime.id} anime={anime} />)}
        </div>
      )}
    </section>
  );
}

function MangaSection({ title, subtitle, mangaList, loading, viewAllTo, eyebrow = "Manga collection", icon: Icon = BookOpen }) {
  if (!loading && mangaList.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <SectionHeading eyebrow={eyebrow} title={title} subtitle={subtitle} icon={Icon} link={viewAllTo} />
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card aspect-[3/4.2] animate-pulse rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {mangaList.map((manga) => <MangaCard key={manga.id} manga={manga} />)}
        </div>
      )}
    </section>
  );
}

function FavoritesSection({ favorites, loading }) {
  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <SectionHeading eyebrow="Your personal collection" title="Your Favorites" subtitle="The anime you've saved to your vault." icon={Heart} link="/my-vault" />
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card aspect-[3/4.2] animate-pulse rounded-2xl" />)}
        </div>
      ) : favorites.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {favorites.map((anime) => <AnimeCard key={anime.id} anime={anime} />)}
        </div>
      ) : (
        <div className="theme-card rounded-2xl border border-dashed px-6 py-10 text-center">
          <Heart size={30} className="hp-accent mx-auto mb-4" aria-hidden="true" />
          <h3 className="text-lg font-bold">Your favorites will appear here</h3>
          <p className="hp-muted mx-auto mt-2 max-w-md text-sm leading-6">Save anime from their details pages and they will show up in this collection.</p>
          <Link to="/search" className="hp-btn hp-btn-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold">Discover Anime <ArrowRight size={15} /></Link>
        </div>
      )}
    </section>
  );
}

function MangaLibrarySection({ library, loading }) {
  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <SectionHeading eyebrow="Your reading list" title="Your Manga Library" subtitle="Manga you've added to your personal library." icon={BookOpen} link="/manga" />
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card aspect-[3/4.2] animate-pulse rounded-2xl" />)}
        </div>
      ) : library.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {library.slice(0, 12).map((entry) => (
            <MangaCard
              key={entry.manga_id}
              manga={{
                id: entry.manga_id,
                title: entry.title || "Saved Manga",
                cover_image: entry.cover_image,
                coverImage: entry.cover_image,
                status: entry.status,
                score: entry.score || 0,
              }}
            />
          ))}
        </div>
      ) : (
        <div className="theme-card rounded-2xl border border-dashed px-6 py-10 text-center">
          <BookOpen size={30} className="hp-accent mx-auto mb-4" aria-hidden="true" />
          <h3 className="text-lg font-bold">Your manga library is empty</h3>
          <p className="hp-muted mx-auto mt-2 max-w-md text-sm leading-6">Add manga from their pages and they will appear here for quick access.</p>
          <Link to="/manga" className="hp-btn hp-btn-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold">Explore Manga <ArrowRight size={15} /></Link>
        </div>
      )}
    </section>
  );
}

function ContinueWatchingSection({ progress, loading }) {
  const unfinished = (Array.isArray(progress) ? progress : [])
    .filter((item) => {
      const duration = Number(item.duration_seconds || 0);
      const position = Number(item.position_seconds || 0);
      return item.anime_id && !item.completed && position > 0 && (!duration || position < duration);
    })
    .sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <SectionHeading eyebrow="Pick up where you left off" title="Continue Watching" subtitle="Your anime journey continues right where you stopped." icon={Clock} link="/my-vault" />
      {loading ? (
        <div className="flex gap-4 overflow-hidden">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="theme-card h-52 w-72 shrink-0 animate-pulse rounded-2xl" />)}</div>
      ) : unfinished.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {unfinished.slice(0, 5).map((item) => {
            const duration = Number(item.duration_seconds || 0);
            const position = Number(item.position_seconds || 0);
            const percentage = duration > 0 ? Math.min(100, Math.max(0, (position / duration) * 100)) : 0;
            const title = getTitle(item);
            const image = getCover(item);

            return (
              <Link key={`${item.anime_id}-${item.episode_number || 1}`} to={`/watch/${item.anime_id}`} className="theme-card group flex min-w-0 gap-4 overflow-hidden rounded-2xl border p-3 transition hover:-translate-y-1">
                <div className="relative h-40 w-28 shrink-0 overflow-hidden rounded-xl bg-black/20">
                  {image ? <img src={image} alt={title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="flex h-full items-center justify-center"><Clapperboard size={24} className="hp-accent" /></div>}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition group-hover:opacity-100"><span className="hp-btn hp-btn-primary grid h-10 w-10 place-items-center rounded-full"><Play size={17} fill="currentColor" /></span></div>
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center py-2">
                  <span className="hp-accent mb-2 text-[10px] font-black uppercase tracking-[0.16em]">Continue watching</span>
                  <h3 className="line-clamp-2 text-sm font-bold leading-5 sm:text-base">{title}</h3>
                  <p className="hp-muted mt-2 text-xs">Episode {item.episode_number || 1}</p>
                  <div className="mt-auto pt-5">
                    <div className="hp-muted mb-2 flex items-center justify-between gap-2 text-[10px]">
                      <span>{duration > 0 ? `${formatTime(position)} / ${formatTime(duration)}` : "Progress saved"}</span>
                      {duration > 0 && <span>{Math.round(percentage)}%</span>}
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-black/30"><div className="h-full rounded-full" style={{ width: `${percentage}%`, background: "var(--theme-primary)" }} /></div>
                    <div className="hp-accent mt-3 flex items-center gap-2 text-[11px] font-bold"><RotateCcw size={13} /> Resume episode</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="theme-card rounded-2xl border border-dashed px-6 py-10 text-center">
          <Clock size={30} className="hp-accent mx-auto mb-4" aria-hidden="true" />
          <h3 className="text-lg font-bold">Nothing to continue yet</h3>
          <p className="hp-muted mx-auto mt-2 max-w-md text-sm leading-6">Start watching an anime and your saved viewing progress will appear here.</p>
          <Link to="/trending" className="hp-btn hp-btn-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold">Find Anime <ArrowRight size={15} /></Link>
        </div>
      )}
    </section>
  );
}

const ACTIVITY_TYPES = {
  like: { label: "Liked your Short", description: "Liked your Short", icon: Heart, color: "text-pink-400", background: "bg-pink-500/10", border: "border-pink-500/20" },
  comment: { label: "Commented on your Short", description: "Commented on your Short", icon: MessageCircle, color: "text-green-400", background: "bg-green-500/10", border: "border-green-500/20" },
};

function ChannelActivityCard({ activity }) {
  const profile = activity.profile;
  const displayName = profile?.display_name || profile?.username || "AnimeVault user";
  const username = profile?.username ? `@${profile.username}` : "AnimeVault user";
  const ActivityIcon = activity.typeInfo.icon;
  const initial = displayName.trim().charAt(0).toUpperCase() || "A";

  return (
    <Link to={`/channel/${encodeURIComponent(activity.actor_id)}`} className="theme-card group relative flex w-[285px] shrink-0 flex-col overflow-hidden rounded-2xl border p-4 transition duration-300 hover:-translate-y-1">
      <div className="hp-glow pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full" aria-hidden="true" />
      <div className="relative flex items-center gap-3">
        <div className="relative shrink-0">
          <div className="h-12 w-12 overflow-hidden rounded-full p-[2px]" style={{ background: "var(--theme-primary)" }}>
            <div className="hp-avatar-inner h-full w-full overflow-hidden rounded-full">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt={displayName} loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="hp-accent flex h-full w-full items-center justify-center text-base font-black">{initial}</div>}
            </div>
          </div>
          <span className="hp-avatar-inner absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2" style={{ borderColor: "var(--theme-border)" }}><ActivityIcon size={11} className={activity.typeInfo.color} /></span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-bold">{displayName}</h3>
          <p className="hp-muted mt-1 truncate text-[11px]">{username}</p>
        </div>
        <ArrowUpRight size={16} className="hp-accent shrink-0 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
      <div className="relative mt-5 flex items-center justify-between gap-3">
        <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold ${activity.typeInfo.background} ${activity.typeInfo.border} ${activity.typeInfo.color}`}><ActivityIcon size={12} />{activity.typeInfo.label}</span>
        <span className="hp-muted shrink-0 text-[10px] font-medium">{formatActivityTime(activity.created_at)}</span>
      </div>
      <div className="relative mt-4 min-h-[66px]">
        <p className="hp-muted text-xs leading-5"><span className="hp-accent font-semibold">{displayName}</span> {activity.typeInfo.description} <span className="font-semibold">{activity.short_title || "Untitled Short"}</span></p>
        {activity.type === "comment" && activity.comment && (
          <div className="hp-inset mt-3 rounded-xl border px-3 py-2.5">
            <div className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-green-400"><MessageCircle size={11} /> Their comment</div>
            <p className="hp-muted line-clamp-3 break-words text-[11px] leading-5">"{activity.comment}"</p>
          </div>
        )}
      </div>
      <div className="relative mt-4 flex items-center justify-between border-t pt-3" style={{ borderColor: "var(--theme-border)" }}>
        <span className="hp-muted text-[10px] font-semibold">Community interaction</span>
        <span className="hp-accent inline-flex items-center gap-1 text-[10px] font-bold transition group-hover:gap-2">Visit channel <ArrowRight size={12} /></span>
      </div>
    </Link>
  );
}

function ChannelActivitySection({ activities, loading }) {
  if (!loading && activities.length === 0) return null;

  return (
    <section className="relative isolate mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12">
      <div className="hp-glow pointer-events-none absolute -right-20 top-10 -z-10 h-64 w-64 rounded-full" aria-hidden="true" />
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-3 flex items-center gap-2"><Activity size={15} className="hp-accent" aria-hidden="true" /><span className="hp-accent text-[11px] font-extrabold uppercase tracking-[0.22em]">Your creator community</span></div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="hp-heading text-2xl font-black tracking-tight sm:text-3xl">People Interacting With Your Content</h2>
            {!loading && activities.length > 0 && <span className="hp-accent inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold" style={{ borderColor: "var(--theme-border)", background: "color-mix(in srgb,var(--theme-primary) 10%,transparent)" }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--theme-primary)" }} />{activities.length} people</span>}
          </div>
          <p className="hp-muted mt-2 max-w-xl text-sm leading-6">See the latest people who liked or commented on your Shorts.</p>
        </div>
        <Link to="/shorts" className="hp-btn hp-btn-secondary group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition">Explore Shorts <ArrowRight size={15} className="transition group-hover:translate-x-1" /></Link>
      </div>
      {loading ? (
        <div className="flex gap-4 overflow-hidden">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="theme-card h-52 w-[285px] shrink-0 animate-pulse rounded-2xl border" />)}</div>
      ) : (
        <div className="flex gap-4 overflow-x-auto overflow-y-hidden pb-5">{activities.slice(0, 6).map((activity) => <ChannelActivityCard key={`${activity.actor_id}-${activity.type}-${activity.short_id}`} activity={activity} />)}</div>
      )}
    </section>
  );
}

function CreatorSpotlightSection({ shorts, loading }) {
  const creators = [];
  const seen = new Set();

  for (const short of shorts) {
    const creatorId = getShortCreatorId(short);
    const profile = short.profile || short.creator;
    if (!creatorId || seen.has(String(creatorId))) continue;
    seen.add(String(creatorId));
    creators.push({ id: creatorId, profile, short });
  }

  if (!loading && !creators.length) return null;

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <SectionHeading eyebrow="Meet the community" title="Creator Spotlight" subtitle="Discover creators sharing anime moments and edits." icon={Users} link="/channels" />
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card h-44 animate-pulse rounded-2xl" />)}</div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {creators.slice(0, 6).map(({ id, profile, short }) => {
            const name = profile?.display_name || profile?.username || short.creator_name || short.username || "Anime creator";
            const avatar = profile?.avatar_url;
            return (
              <Link key={id} to={`/channel/${encodeURIComponent(id)}`} className="theme-card group flex flex-col items-center rounded-2xl border p-5 text-center transition hover:-translate-y-1">
                <div className="mb-4 h-20 w-20 overflow-hidden rounded-full border-2 p-1" style={{ borderColor: "var(--theme-primary)" }}>
                  <div className="hp-avatar-inner flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                    {avatar ? <img src={avatar} alt={name} loading="lazy" className="h-full w-full object-cover" /> : <span className="hp-accent text-2xl font-black">{name.charAt(0).toUpperCase()}</span>}
                  </div>
                </div>
                <h3 className="creator-name w-full truncate text-sm font-bold">{name}</h3>
                <p className="hp-muted mt-1 w-full truncate text-xs">{profile?.username ? `@${profile.username}` : "AnimeVault creator"}</p>
                <span className="hp-accent mt-4 inline-flex items-center gap-1 text-[11px] font-bold">Visit channel <ArrowUpRight size={13} /></span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Short card                                 */
/* -------------------------------------------------------------------------- */

function ShortCard({ short, variant = "default", size = "rail" }) {
  const { activeId, setActiveId } = useContext(ShortPreviewContext);

  const [muted, setMuted] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);

  const cardRef = useRef(null);
  const videoRef = useRef(null);
  const iframeRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const readyTimerRef = useRef(null);
  const mutedRef = useRef(false);

  const shortId = getShortId(short);
  const previewId = shortId ? String(shortId) : null;
  const title = short.title || short.caption || short.description || "Watch this Short";
  const videoUrl = getShortVideoUrl(short);
  const youtubeUrl = short.youtubeUrl || short.youtube_url || videoUrl;
  const youtubeId = getYoutubeId(youtubeUrl);
  const isYouTube = Boolean(youtubeId);
  const isDirectVideo = Boolean(videoUrl) && !isYouTube;
  const thumbnail = getShortThumbnail(short, youtubeId);
  const views = getShortViews(short);
  const creator = getShortCreatorInfo(short);

  const config = SHORT_VARIANTS[variant] || SHORT_VARIANTS.default;
  const BadgeIcon = config.icon;

  const canPreview = Boolean(previewId) && (isYouTube || isDirectVideo) && !videoFailed;
  const isActive = canPreview && activeId === previewId;
  const showMedia = isActive && mediaReady;
  const hasThumbnail = Boolean(thumbnail) && !thumbnailFailed;

  const youtubeEmbedUrl = youtubeId
    ? `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=0&loop=1&playlist=${youtubeId}&playsinline=1&controls=0&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`
    : "";

  const sendYoutubeCommand = useCallback((command) => {
    const frame = iframeRef.current?.contentWindow;
    if (!frame) return;
    frame.postMessage(
      JSON.stringify({ event: "command", func: command, args: [] }),
      "https://www.youtube-nocookie.com"
    );
  }, []);

  const requestPreview = useCallback(() => {
    if (!canPreview) return;
    window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      setActiveId(previewId);
    }, PREVIEW_HOVER_DELAY);
  }, [canPreview, previewId, setActiveId]);

  const cancelPreview = useCallback(() => {
    window.clearTimeout(hoverTimerRef.current);
    setActiveId((current) => (current === previewId ? null : current));
  }, [previewId, setActiveId]);

  const handlePointerEnter = (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    requestPreview();
  };

  const handleFocus = (event) => {
    try {
      if (event.target.matches(":focus-visible")) requestPreview();
    } catch {
      /* ignore browsers without :focus-visible */
    }
  };

  const handleBlur = (event) => {
    if (event.relatedTarget && cardRef.current?.contains(event.relatedTarget)) return;
    cancelPreview();
  };

  const toggleMute = (event) => {
    event.preventDefault();
    event.stopPropagation();

    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);

    if (videoRef.current) videoRef.current.muted = nextMuted;
    if (isYouTube) sendYoutubeCommand(nextMuted ? "mute" : "unMute");
  };

  useEffect(() => {
    if (isActive) return;
    window.clearTimeout(readyTimerRef.current);
    setMediaReady(false);
  }, [isActive]);

  useEffect(() => () => {
    window.clearTimeout(hoverTimerRef.current);
    window.clearTimeout(readyTimerRef.current);
    setActiveId((current) => (current === previewId ? null : current));
  }, [previewId, setActiveId]);

  return (
    <article
      ref={cardRef}
      data-active={isActive ? "true" : "false"}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={cancelPreview}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`group relative shrink-0 ${SHORT_SIZES[size] || SHORT_SIZES.rail}`}
    >
      <div className="relative transition duration-300 group-hover:-translate-y-1">
        <Link
          to={shortId ? `/shorts/${encodeURIComponent(shortId)}` : "/shorts"}
          state={{ shortId: String(shortId || "") }}
          aria-label={`Watch ${title}`}
          className="hp-short-media relative block aspect-[9/16] overflow-hidden rounded-2xl border bg-black shadow-lg"
        >
          {hasThumbnail ? (
            <img
              src={thumbnail}
              alt={title}
              loading="eager"
              onError={() => setThumbnailFailed(true)}
              className="absolute inset-0 h-full w-full object-cover transition duration-500"
            />
          ) : isDirectVideo ? (
            <video
              src={videoUrl}
              muted
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-cover"
              onLoadedData={(e) => { try { e.currentTarget.currentTime = 0.1; } catch {} }}
            />
          ) : (
            <div className="hp-fallback absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
              <Clapperboard size={32} className="hp-accent mb-3" aria-hidden="true" />
              <span className="line-clamp-3 text-sm font-bold">{title}</span>
            </div>
          )}

          {isActive && isYouTube && (
            <iframe
              ref={iframeRef}
              src={youtubeEmbedUrl}
              title={`Preview: ${title}`}
              onLoad={() => {
                sendYoutubeCommand(mutedRef.current ? "mute" : "unMute");
                window.clearTimeout(readyTimerRef.current);
                readyTimerRef.current = window.setTimeout(() => setMediaReady(true), 600);
              }}
              className={`pointer-events-none absolute inset-0 h-full w-full border-0 transition-opacity duration-300 ${mediaReady ? "opacity-100" : "opacity-0"}`}
              allow="autoplay; encrypted-media; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}

          {isActive && isDirectVideo && (
            <video
              ref={videoRef}
              src={videoUrl}
              muted={false}
              loop
              autoPlay
              playsInline
              preload="auto"
              onCanPlay={(event) => event.currentTarget.play().catch(() => {})}
              onPlaying={() => setMediaReady(true)}
              onError={() => {
                setVideoFailed(true);
                cancelPreview();
              }}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${mediaReady ? "opacity-100" : "opacity-0"}`}
            />
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/10 to-black/20" />

          <div className="hp-badge absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[9px] font-black uppercase tracking-wider">
            <BadgeIcon size={10} fill={BadgeIcon === Play ? "currentColor" : "none"} aria-hidden="true" /> {config.label}
          </div>

          <div className="absolute inset-x-0 bottom-0 p-3">
            <h3 className="line-clamp-2 text-sm font-bold leading-5 text-white">{title}</h3>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-white/85">
              <Eye size={13} style={{ color: "var(--theme-accent)" }} aria-hidden="true" />
              {formatCount(views)} views
              {variant === "fresh" && <span className="text-white/70">· {formatActivityTime(getShortDate(short))}</span>}
            </p>
          </div>
        </Link>

        {canPreview && (
          <button
            type="button"
            onClick={toggleMute}
            onMouseDown={(event) => event.stopPropagation()}
            aria-label={muted ? "Unmute preview" : "Mute preview"}
            title={muted ? "Turn sound on" : "Turn sound off"}
            className="hp-mute absolute right-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-full shadow-lg"
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        )}
      </div>

      <div className="mt-3 flex min-w-0 items-center gap-2.5 px-1">
        <Link to={creator.link} aria-label={`Visit ${creator.name}'s channel`} title={`Visit ${creator.name}'s channel`} className="hp-avatar-inner relative h-9 w-9 shrink-0 overflow-hidden rounded-full border-2" style={{ borderColor: "var(--theme-primary)" }}>
          {creator.avatar ? <img src={creator.avatar} alt={creator.name} loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span className="hp-accent flex h-full w-full items-center justify-center text-xs font-black">{creator.initial}</span>}
        </Link>

        <div className="min-w-0 flex-1">
          <Link to={creator.link} className="creator-name block truncate text-xs font-bold transition" title={creator.name}>{creator.name}</Link>
          <p className="hp-muted mt-0.5 truncate text-[10px]">{creator.username}</p>
        </div>
      </div>
    </article>
  );
}

function ShortsSkeleton({ count = 4, size = "rail" }) {
  return (
    <div className="flex gap-4 overflow-hidden pt-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`theme-card aspect-[9/16] shrink-0 animate-pulse rounded-2xl ${SHORT_SIZES[size] || SHORT_SIZES.rail}`} />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Shorts sections                               */
/* -------------------------------------------------------------------------- */

function TrendingShortsSection({ shorts, loading }) {
  if (!loading && !shorts.length) return null;

  return (
    <section className="relative isolate mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <div className="hp-glow pointer-events-none absolute -left-24 top-0 -z-10 h-72 w-72 rounded-full" aria-hidden="true" />
      <SectionHeading
        eyebrow="Most watched"
        title="Trending Anime Shorts"
        subtitle="The Shorts the community is watching the most right now. Hover over one to preview it."
        icon={TrendingUp}
        link="/shorts"
        linkLabel="Watch more"
      />

      {loading ? (
        <ShortsSkeleton count={5} size="ranked" />
      ) : (
        <HorizontalScroll className="sm:gap-10">
          {shorts.map((short, index) => (
            <div key={getShortId(short)} className="flex shrink-0 items-end">
              <span aria-hidden="true" className="hp-rank-number -mr-4 select-none pb-14 text-[96px] font-black leading-none sm:text-[120px]">
                {index + 1}
              </span>
              <ShortCard short={short} variant="trending" size="ranked" />
            </div>
          ))}
        </HorizontalScroll>
      )}
    </section>
  );
}

function LatestShortsSection({ shorts, loading }) {
  if (!loading && !shorts.length) return null;

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <div className="hp-panel rounded-3xl p-5 sm:p-8">
        <SectionHeading
          eyebrow="Just uploaded"
          title="Latest Shorts"
          subtitle="The five newest Shorts from across the community."
          icon={Zap}
          link="/shorts"
          linkLabel="See all Shorts"
        />

        {loading ? (
          <ShortsSkeleton count={6} />
        ) : (
          <HorizontalScroll>
            {shorts.map((short) => (
              <ShortCard key={getShortId(short)} short={short} variant="fresh" size="rail" />
            ))}
          </HorizontalScroll>
        )}
      </div>
    </section>
  );
}

function CreatorShortsSection({ creator }) {
  if (!creator?.shorts?.length) return null;

  const { info, shorts, totalViews } = creator;

  return (
    <section className="relative isolate mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <div className="hp-glow pointer-events-none absolute -right-24 bottom-0 -z-10 h-72 w-72 rounded-full" aria-hidden="true" />
      <SectionHeading
        eyebrow="Top creator"
        title="Popular Creator Shorts"
        subtitle={`${info.name} has the most-viewed Shorts in this feed right now.`}
        icon={Crown}
        link={info.link}
        linkLabel="Visit channel"
      />

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="hp-panel flex flex-col items-center rounded-3xl p-6 text-center lg:items-start lg:text-left">
          <div className="mb-4 h-24 w-24 overflow-hidden rounded-full border-2 p-1" style={{ borderColor: "var(--theme-primary)" }}>
            <div className="hp-avatar-inner flex h-full w-full items-center justify-center overflow-hidden rounded-full">
              {info.avatar ? <img src={info.avatar} alt={info.name} loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span className="hp-accent text-3xl font-black">{info.initial}</span>}
            </div>
          </div>
          <h3 className="w-full truncate text-lg font-black">{info.name}</h3>
          <p className="hp-muted mt-1 w-full truncate text-sm">{info.username}</p>

          <div className="mt-5 flex flex-wrap justify-center gap-2 lg:justify-start">
            <span className="hp-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold">
              <Clapperboard size={12} aria-hidden="true" /> {shorts.length} {shorts.length === 1 ? "Short" : "Shorts"}
            </span>
            <span className="hp-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold">
              <Eye size={12} aria-hidden="true" /> {formatCount(totalViews)} views
            </span>
          </div>

          <Link to={info.link} className="hp-btn hp-btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold transition hover:-translate-y-0.5">
            View channel <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <HorizontalScroll>
          {shorts.map((short) => (
            <ShortCard key={getShortId(short)} short={short} variant="creator" size="rail" />
          ))}
        </HorizontalScroll>
      </div>
    </section>
  );
}

function RandomShortsSection({ shorts, pool }) {
  const surpriseId = useMemo(() => {
    const candidates = (Array.isArray(pool) ? pool : []).map(getShortId).filter(Boolean);
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }, [pool]);

  if (!shorts.length) return null;

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <div className="hp-panel-dashed rounded-3xl p-5 sm:p-8">
        <SectionHeading
          eyebrow="Discover something new"
          title="Random Anime Shorts"
          subtitle="A mixed bag from across the community. Not sure what to watch? Let us pick one."
          icon={Shuffle}
          action={
            <Link
              to={surpriseId ? `/shorts/${encodeURIComponent(surpriseId)}` : "/shorts"}
              state={{ shortId: String(surpriseId || "") }}
              className="hp-btn hp-btn-primary group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition hover:-translate-y-0.5"
            >
              <Shuffle size={15} aria-hidden="true" /> Surprise me
            </Link>
          }
        />

        <HorizontalScroll>
          {shorts.map((short) => (
            <ShortCard key={getShortId(short)} short={short} variant="random" size="compact" />
          ))}
        </HorizontalScroll>
      </div>
    </section>
  );
}

const MORE_ANIME_COPY = [
  { eyebrow: "Keep exploring", title: "More anime to explore", subtitle: "Another batch of series from the trending charts." },
  { eyebrow: "Hidden gems", title: "Worth a watch", subtitle: "Shows you might have scrolled past." },
  { eyebrow: "Still going", title: "Even more anime", subtitle: "The vault keeps going. Here is the next batch." },
  { eyebrow: "Fresh batch", title: "Keep discovering", subtitle: "More series to add to your watchlist." },
];

const MORE_SHORTS_COPY = [
  { eyebrow: "More from the community", title: "More Anime Shorts", subtitle: "Another batch of edits and anime moments." },
  { eyebrow: "You might have missed", title: "Shorts worth catching", subtitle: "Fresh Shorts you have not seen yet." },
  { eyebrow: "Keep watching", title: "Keep scrolling, keep watching", subtitle: "Hover over a Short to preview it." },
  { eyebrow: "From across the vault", title: "More from creators", subtitle: "Even more Shorts from the community." },
];

function MoreShortsSection({ shorts, index = 0 }) {
  if (!shorts.length) return null;

  const copy = MORE_SHORTS_COPY[index % MORE_SHORTS_COPY.length];
  const panelClass = index % 2 === 0 ? "hp-panel" : "hp-panel-dashed";

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
      <div className={`${panelClass} rounded-3xl p-5 sm:p-8`}>
        <SectionHeading
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          icon={Clapperboard}
          link="/shorts"
          linkLabel="Watch more"
        />

        <HorizontalScroll>
          {shorts.map((short) => (
            <ShortCard key={getShortId(short)} short={short} size="rail" />
          ))}
        </HorizontalScroll>
      </div>
    </section>
  );
}

const HOME_SEARCH_KEYS = ["anime", "shorts", "creators"];

const toHomeShort = (item) => ({
  id: item.id,
  user_id: item.userId,
  creator_id: item.userId,
  title: item.title,
  caption: item.caption,
  video_url: item.videoUrl,
  thumbnail_url: item.thumbnail,
  viewCount: item.views,
  published_at: item.publishedAt,
  profile: item.creator
    ? {
        id: item.userId,
        username: (item.creator.username || "").replace(/^@/, ""),
        display_name: item.creator.name,
        avatar_url: item.creator.avatarUrl,
      }
    : null,
});

function SearchSectionError({ message, onRetry }) {
  return (
    <div role="alert" className="theme-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3">
      <span className="text-sm">{message}</span>
      <button type="button" onClick={onRetry} className="hp-btn hp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-bold">Try again</button>
    </div>
  );
}

function LiveSearchResults({ query, onClear }) {
  const { sections, retry } = useSearchResults({
    q: query,
    type: "all",
    genre: "",
    sort: "relevance",
    only: HOME_SEARCH_KEYS,
  });

  const encoded = encodeURIComponent(query);
  const shorts = useMemo(() => sections.shorts.items.map(toHomeShort), [sections.shorts.items]);

  const settled = HOME_SEARCH_KEYS.every((key) => ["success", "error"].includes(sections[key].status));
  const hasAny = HOME_SEARCH_KEYS.some((key) => sections[key].items.length > 0);
  const anyError = HOME_SEARCH_KEYS.some((key) => sections[key].status === "error");
  const noResults = settled && !hasAny && !anyError;

  const isVisible = (key) =>
    sections[key].status === "loading" ||
    sections[key].status === "error" ||
    sections[key].items.length > 0;

  return (
    <div className="mx-auto min-h-[60vh] max-w-7xl px-5 py-10 sm:px-8 lg:px-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="hp-accent text-[11px] font-extrabold uppercase tracking-[0.22em]">Searching Anime Vault</p>
          <h1 className="hp-heading mt-2 break-words text-2xl font-black tracking-tight sm:text-3xl">Results for “{query}”</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onClear} className="hp-btn hp-btn-secondary rounded-xl px-4 py-2.5 text-xs font-bold">Clear search</button>
          <Link to={`/search?q=${encoded}`} className="hp-btn hp-btn-primary group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold">
            All results <ArrowRight size={15} className="transition group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {noResults ? `No results for ${query}` : settled ? "Results updated" : "Searching"}
      </p>

      {isVisible("anime") && (
        <section className="py-8">
          <SectionHeading eyebrow="Matching anime" title="Anime" icon={Sparkles} link={`/search?q=${encoded}&type=anime`} linkLabel="See all" />
          {sections.anime.status === "error" ? (
            <SearchSectionError message={sections.anime.error} onRetry={() => retry("anime")} />
          ) : sections.anime.status === "loading" ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card aspect-[3/4.2] animate-pulse rounded-2xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {sections.anime.items.map((item) => <AnimeCard key={item.id} anime={item} />)}
            </div>
          )}
        </section>
      )}

      {isVisible("shorts") && (
        <section className="py-8">
          <SectionHeading eyebrow="Matching Shorts" title="Shorts" icon={Clapperboard} link={`/search?q=${encoded}&type=shorts`} linkLabel="See all" />
          {sections.shorts.status === "error" ? (
            <SearchSectionError message={sections.shorts.error} onRetry={() => retry("shorts")} />
          ) : sections.shorts.status === "loading" ? (
            <ShortsSkeleton count={5} />
          ) : (
            <div className="flex gap-4 overflow-x-auto pb-5 pt-2">
              {shorts.map((short) => <ShortCard key={short.id} short={short} size="rail" />)}
            </div>
          )}
        </section>
      )}

      {isVisible("creators") && (
        <section className="py-8">
          <SectionHeading eyebrow="Matching creators" title="Creators" icon={Users} link={`/search?q=${encoded}&type=creators`} linkLabel="See all" />
          {sections.creators.status === "error" ? (
            <SearchSectionError message={sections.creators.error} onRetry={() => retry("creators")} />
          ) : sections.creators.status === "loading" ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card h-44 animate-pulse rounded-2xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {sections.creators.items.map((creator) => (
                <Link key={creator.id} to={`/channel/${encodeURIComponent(creator.id)}`} className="theme-card group flex flex-col items-center rounded-2xl border p-5 text-center transition hover:-translate-y-1">
                  <div className="mb-4 h-20 w-20 overflow-hidden rounded-full border-2 p-1" style={{ borderColor: "var(--theme-primary)" }}>
                    <div className="hp-avatar-inner flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                      {creator.avatarUrl ? <img src={creator.avatarUrl} alt={creator.name} loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span className="hp-accent text-2xl font-black">{creator.initial}</span>}
                    </div>
                  </div>
                  <h3 className="creator-name w-full truncate text-sm font-bold">{creator.name}</h3>
                  <p className="hp-muted mt-1 w-full truncate text-xs">{creator.username || "AnimeVault creator"}</p>
                  <span className="hp-accent mt-4 inline-flex items-center gap-1 text-[11px] font-bold">{creator.shortCount} {creator.shortCount === 1 ? "Short" : "Shorts"} <ArrowUpRight size={13} /></span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {noResults && (
        <div className="theme-card mx-auto max-w-xl rounded-2xl border px-6 py-12 text-center">
          <h2 className="text-lg font-black">No results for “{query}”</h2>
          <p className="hp-muted mx-auto mt-2 max-w-sm text-sm leading-6">Check the spelling, try a shorter search, or try the original or English title.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={onClear} className="hp-btn hp-btn-secondary rounded-xl px-5 py-2.5 text-xs font-bold">Clear search</button>
            <Link to={`/search?q=${encoded}`} className="hp-btn hp-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold">Open full search</Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Divider() {
  return <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12"><div className="h-px" style={{ background: "linear-gradient(90deg,transparent,var(--theme-border),transparent)" }} /></div>;
}

/* -------------------------------------------------------------------------- */
/*                                    Home                                    */
/* -------------------------------------------------------------------------- */

export default function Home() {
  const [anime, setAnime] = useState([]);
  const [shorts, setShorts] = useState([]);
  const [shortSections, setShortSections] = useState(EMPTY_SHORT_SECTIONS);
  const [favorites, setFavorites] = useState([]);
  const [channelActivities, setChannelActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shortsLoading, setShortsLoading] = useState(true);
  const [favoritesLoading, setFavoritesLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(true);
  const [error, setError] = useState("");
  const [watchProgressLoading, setWatchProgressLoading] = useState(true);
  const [activePreviewId, setActivePreviewId] = useState(null);

  // Manga states
  const [trendingManga, setTrendingManga] = useState([]);
  const [popularManga, setPopularManga] = useState([]);
  const [topRatedManga, setTopRatedManga] = useState([]);
  const [recentManga, setRecentManga] = useState([]);
  const [mangaLibrary, setMangaLibrary] = useState([]);
  const [mangaLoading, setMangaLoading] = useState(true);
  const [mangaLibraryLoading, setMangaLibraryLoading] = useState(true);

  // Infinite scroll
  const [extraBlocks, setExtraBlocks] = useState([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const sentinelRef = useRef(null);
  const loadingMoreRef = useRef(false);
  const animePageRef = useRef(2);
  const shortsOffsetRef = useRef(INITIAL_SHORTS_FETCHED);
  const animeDoneRef = useRef(false);
  const shortsDoneRef = useRef(false);
  const seenAnimeRef = useRef(new Set());
  const seenShortsRef = useRef(new Set());
  const shortsQueueRef = useRef([]);
  const shortsRequestRef = useRef(0);

  const watchProgress = useAnimeStore((state) => state.watchProgress);
  const fetchWatchProgress = useAnimeStore((state) => state.fetchWatchProgress);

  const liveQuery = useSearchStore((state) => state.liveQuery);
  const setLiveQuery = useSearchStore((state) => state.setLiveQuery) ?? (() => {});
  const searchText = (liveQuery ?? "").trim();
  const isSearching = searchText.length >= 2;

  const previewContext = useMemo(
    () => ({ activeId: activePreviewId, setActiveId: setActivePreviewId }),
    [activePreviewId]
  );

  const loadHomeAnime = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getTrendingAnime({ page: 1, perPage: 24 });
      const results = Array.isArray(data) ? data : data?.results || data?.data || [];
      const unique = results.filter((item, index, list) => item?.id && list.findIndex((other) => String(other?.id) === String(item.id)) === index);
      setAnime(unique.length ? unique : FALLBACK_ANIME);
    } catch (err) {
      console.error("Home anime loading error:", err);
      setAnime(FALLBACK_ANIME);
      setError("Anime could not be loaded. Showing featured picks instead.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHomeManga = useCallback(async () => {
    setMangaLoading(true);
    try {
      const [trending, popular, topRated, recent] = await Promise.all([
        mangaService.getTrendingManga(1, 12).catch(() => []),
        mangaService.getPopularManga(1, 12).catch(() => []),
        mangaService.getTopRatedManga(1, 12).catch(() => []),
        mangaService.getRecentlyUpdatedManga(1, 12).catch(() => []),
      ]);

      setTrendingManga(Array.isArray(trending) ? trending : []);
      setPopularManga(Array.isArray(popular) ? popular : []);
      setTopRatedManga(Array.isArray(topRated) ? topRated : []);
      setRecentManga(Array.isArray(recent) ? recent : []);
    } catch (err) {
      console.error("Home manga loading error:", err);
      setTrendingManga([]);
      setPopularManga([]);
      setTopRatedManga([]);
      setRecentManga([]);
    } finally {
      setMangaLoading(false);
    }
  }, []);

  const loadMangaLibrary = useCallback(async () => {
    setMangaLibraryLoading(true);
    try {
      const library = await mangaService.getMangaLibrary().catch(() => []);
      setMangaLibrary(Array.isArray(library) ? library : []);
    } catch (err) {
      console.error("Could not load manga library:", err);
      setMangaLibrary([]);
    } finally {
      setMangaLibraryLoading(false);
    }
  }, []);

  const loadHomeFavorites = useCallback(async () => {
    setFavoritesLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        setFavorites([]);
        return;
      }

      const { data, error: favoritesError } = await supabase
        .from("saved_anime")
        .select("id, anime_id, anime_title, anime_image, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(12);

      if (favoritesError) throw favoritesError;

      setFavorites((data || []).filter((item) => item.anime_id).map((item) => ({
        id: item.anime_id,
        title: item.anime_title || "Saved Anime",
        titleEnglish: item.anime_title || "Saved Anime",
        image: item.anime_image || null,
        coverImage: { large: item.anime_image || null },
      })));
    } catch (err) {
      console.error("Could not load saved anime:", err);
      setFavorites([]);
    } finally {
      setFavoritesLoading(false);
    }
  }, []);

  const loadChannelActivity = useCallback(async () => {
    setActivityLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        setChannelActivities([]);
        return;
      }

      const { data: myShorts, error: myShortsError } = await supabase
        .from("shorts")
        .select("id, user_id, title, caption")
        .eq("user_id", user.id);

      if (myShortsError) throw myShortsError;
      if (!myShorts?.length) {
        setChannelActivities([]);
        return;
      }

      const shortMap = new Map(myShorts.map((short) => [String(short.id), {
        short_id: short.id,
        short_title: short.title || short.caption || "Untitled Short",
      }]));

      const myShortIds = myShorts.map((short) => short.id);
      const [likesResult, commentsResult] = await Promise.all([
        supabase.from("short_likes").select("short_id, user_id, created_at").in("short_id", myShortIds).neq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
        supabase.from("short_comments").select("id, short_id, user_id, content, created_at").in("short_id", myShortIds).neq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
      ]);

      if (likesResult.error) throw likesResult.error;
      if (commentsResult.error) throw commentsResult.error;

      const rawActivities = [];

      (likesResult.data || []).forEach((item) => {
        const short = shortMap.get(String(item.short_id));
        if (!short || !item.user_id) return;
        rawActivities.push({ actor_id: item.user_id, type: "like", short_id: item.short_id, short_title: short.short_title, created_at: item.created_at });
      });

      (commentsResult.data || []).forEach((item) => {
        const short = shortMap.get(String(item.short_id));
        if (!short || !item.user_id) return;
        rawActivities.push({ actor_id: item.user_id, type: "comment", short_id: item.short_id, short_title: short.short_title, created_at: item.created_at, comment: item.content || "" });
      });

      rawActivities.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

      const latestByPerson = new Map();
      rawActivities.forEach((activity) => {
        if (!latestByPerson.has(activity.actor_id)) latestByPerson.set(activity.actor_id, activity);
      });

      const latestActivities = Array.from(latestByPerson.values()).sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()).slice(0, 6);
      if (!latestActivities.length) {
        setChannelActivities([]);
        return;
      }

      const actorIds = latestActivities.map((activity) => activity.actor_id);
      const { data: profiles, error: profilesError } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", actorIds);
      if (profilesError) throw profilesError;

      const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
      setChannelActivities(latestActivities.map((activity) => ({
        ...activity,
        profile: profileMap.get(activity.actor_id) || null,
        typeInfo: ACTIVITY_TYPES[activity.type],
      })).filter((activity) => activity.profile && activity.typeInfo));
    } catch (err) {
      console.error("Could not load people interacting with your content:", err);
      setChannelActivities([]);
    } finally {
      setActivityLoading(false);
    }
  }, []);

  const loadHomeShorts = useCallback(async () => {
    const requestId = ++shortsRequestRef.current;
    setShortsLoading(true);

    try {
      const result = await shortService.getPublishedShorts({ limit: INITIAL_SHORTS_FETCHED, offset: 0 });
      if (!result?.success) throw new Error(result?.error || "Unable to load published Shorts.");

      const published = (Array.isArray(result.shorts) ? result.shorts : []).filter(getShortId);

      const withProfiles = await withCreatorProfiles(published);
      const withViews = await withViewCounts(withProfiles);

      if (requestId !== shortsRequestRef.current) return;

      const sections = buildShortSections(withViews);

      seenShortsRef.current = new Set(withViews.map((item) => String(getShortId(item))));
      shortsQueueRef.current = sections.remaining;
      shortsOffsetRef.current = published.length;
      shortsDoneRef.current = published.length < INITIAL_SHORTS_FETCHED;

      setShorts(withViews);
      setShortSections(sections);

      if (shortsDoneRef.current && !sections.remaining.length && animeDoneRef.current) setHasMore(false);
    } catch (err) {
      console.error("Home Shorts error:", err);
      if (requestId !== shortsRequestRef.current) return;
      setShorts([]);
      setShortSections(EMPTY_SHORT_SECTIONS);
      shortsDoneRef.current = true;
    } finally {
      if (requestId === shortsRequestRef.current) setShortsLoading(false);
    }
  }, []);

  const loadWatchProgress = useCallback(async () => {
    setWatchProgressLoading(true);
    try {
      if (typeof fetchWatchProgress === "function") await fetchWatchProgress();
    } catch (err) {
      console.error("Could not load watch progress:", err);
    } finally {
      setWatchProgressLoading(false);
    }
  }, [fetchWatchProgress]);

  useEffect(() => {
    loadHomeAnime();
    loadHomeShorts();
    loadHomeFavorites();
    loadChannelActivity();
    loadWatchProgress();
    loadHomeManga();
    loadMangaLibrary();
  }, [loadHomeAnime, loadHomeShorts, loadHomeFavorites, loadChannelActivity, loadWatchProgress, loadHomeManga, loadMangaLibrary]);

  useEffect(() => {
    anime.forEach((item) => item?.id && seenAnimeRef.current.add(String(item.id)));
  }, [anime]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);

    try {
      const wantAnime = !animeDoneRef.current;
      const queue = shortsQueueRef.current;
      const needServerShorts = queue.length < MORE_SHORTS_PER_STEP && !shortsDoneRef.current;

      const [animeResult, shortsResult] = await Promise.allSettled([
        wantAnime
          ? getTrendingAnime({ page: animePageRef.current, perPage: MORE_ANIME_PER_PAGE })
          : Promise.resolve(null),
        needServerShorts
          ? shortService.getPublishedShorts({ limit: MORE_SHORTS_FETCH, offset: shortsOffsetRef.current })
          : Promise.resolve(null),
      ]);

      let newAnime = [];
      let failures = 0;
      let attempts = 0;

      if (wantAnime) {
        attempts += 1;

        if (animeResult.status === "fulfilled") {
          const data = animeResult.value;
          const results = Array.isArray(data) ? data : data?.results || data?.data || [];

          animePageRef.current += 1;
          if (!results.length) animeDoneRef.current = true;

          newAnime = results.filter((item) => {
            const id = item?.id ? String(item.id) : null;
            if (!id || seenAnimeRef.current.has(id)) return false;
            seenAnimeRef.current.add(id);
            return true;
          });
        } else {
          failures += 1;
          console.error("Could not load more anime:", animeResult.reason);
        }
      }

      if (needServerShorts) {
        attempts += 1;

        if (shortsResult.status === "fulfilled" && shortsResult.value?.success) {
          const published = Array.isArray(shortsResult.value.shorts) ? shortsResult.value.shorts : [];

          shortsOffsetRef.current += published.length;
          if (published.length < MORE_SHORTS_FETCH) shortsDoneRef.current = true;

          const fresh = published.filter((item) => {
            const id = getShortId(item);
            if (!id || seenShortsRef.current.has(String(id))) return false;
            seenShortsRef.current.add(String(id));
            return true;
          });

          const enriched = await withViewCounts(await withCreatorProfiles(fresh));
          shortsQueueRef.current.push(...shuffleShorts(enriched));
        } else {
          failures += 1;
          console.error("Could not load more Shorts:", shortsResult.status === "rejected" ? shortsResult.reason : shortsResult.value?.error);
        }
      }

      if (attempts > 0 && failures === attempts && !shortsQueueRef.current.length) {
        setLoadMoreError(true);
        return;
      }

      const newShorts = shortsQueueRef.current.splice(0, MORE_SHORTS_PER_STEP);

      if (newAnime.length || newShorts.length) {
        setExtraBlocks((current) => [...current, { id: current.length, anime: newAnime, shorts: newShorts }]);
      }

      if (animeDoneRef.current && shortsDoneRef.current && !shortsQueueRef.current.length) setHasMore(false);
    } catch (err) {
      console.error("Infinite scroll error:", err);
      setLoadMoreError(true);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, []);

  const feedReady = !loading && !shortsLoading;

  useEffect(() => {
    const node = sentinelRef.current;

    if (!node || !feedReady || !hasMore || loadingMore || loadMoreError) return undefined;
    if (typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { rootMargin: "600px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [feedReady, hasMore, loadingMore, loadMoreError, loadMore, extraBlocks.length, isSearching]);

  useEffect(() => {
    if (isSearching) window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [isSearching]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) setActivePreviewId(null);
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const uniqueAnime = anime.filter((item, index, list) => item?.id && list.findIndex((other) => String(other?.id) === String(item.id)) === index);
  const featuredAnime = uniqueAnime.slice(0, 6);
  const trendingAnime = uniqueAnime.slice(6, 12);
  const popularAnime = uniqueAnime.slice(12, 18);
  const discoveryAnime = uniqueAnime.slice(18, 24);

  const showTrendingShorts = shortsLoading || shortSections.trending.length > 0;
  const showLatestShorts = shortsLoading || shortSections.latest.length > 0;
  const showCreatorShorts = !shortsLoading && Boolean(shortSections.creator);
  const showRandomShorts = !shortsLoading && shortSections.random.length > 0;

  return (
    <ShortPreviewContext.Provider value={previewContext}>
      <main id="home-page" className="theme-bg min-h-screen overflow-hidden">
        <div className="px-5 pt-5 sm:px-8 lg:hidden">
          <SearchBox
            variant="page"
            initialValue={liveQuery}
            onLiveChange={setLiveQuery}
            placeholder="Search anime, Shorts, creators…"
          />
        </div>

        {isSearching ? (
          <LiveSearchResults query={searchText} onClear={() => setLiveQuery("")} />
        ) : (
        <>
        <HeroSlider animeList={uniqueAnime} />

        {error && (
          <div className="mx-auto mt-6 flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
            <p className="hp-muted text-sm">{error}</p>
            <button type="button" onClick={loadHomeAnime} className="hp-btn hp-btn-secondary rounded-xl px-4 py-2.5 text-xs font-bold">Try again</button>
          </div>
        )}

        <AnimeSection title="Featured anime" subtitle="Fresh picks to get your next anime adventure started." eyebrow="Handpicked discovery" icon={Sparkles} animeList={featuredAnime} loading={loading} viewAllTo="/trending" />

        {/* Manga sections */}
        <Divider />
        <MangaSection
          title="Trending Manga"
          subtitle="Manga the community is reading the most right now."
          eyebrow="Most popular right now"
          icon={TrendingUp}
          mangaList={trendingManga}
          loading={mangaLoading}
          viewAllTo="/manga"
        />

        <Divider />
        <MangaSection
          title="Popular Manga"
          subtitle="All-time favorites from the manga vault."
          eyebrow="All-time favorites"
          icon={Flame}
          mangaList={popularManga}
          loading={mangaLoading}
          viewAllTo="/manga"
        />

        {showLatestShorts && (
          <>
            <Divider />
            <LatestShortsSection shorts={shortSections.latest} loading={shortsLoading} />
          </>
        )}

        {showTrendingShorts && (
          <>
            <Divider />
            <TrendingShortsSection shorts={shortSections.trending} loading={shortsLoading} />
          </>
        )}

        <Divider />
        <CreatorSpotlightSection shorts={shorts} loading={shortsLoading} />

        {showCreatorShorts && (
          <>
            <Divider />
            <CreatorShortsSection creator={shortSections.creator} />
          </>
        )}

        <Divider />
        <ChannelActivitySection activities={channelActivities} loading={activityLoading} />
        <Divider />
        <ContinueWatchingSection progress={watchProgress} loading={watchProgressLoading} />

        <Divider />
        <AnimeSection title="Trending right now" subtitle="Anime getting attention from fans." animeList={trendingAnime} loading={loading} viewAllTo="/trending" />
        <Divider />
        <FavoritesSection favorites={favorites} loading={favoritesLoading} />

        {/* More manga */}
        <Divider />
        <MangaSection
          title="Top Rated Manga"
          subtitle="The highest-rated manga according to readers."
          eyebrow="Highest scores"
          icon={Star}
          mangaList={topRatedManga}
          loading={mangaLoading}
          viewAllTo="/manga"
        />

        <Divider />
        <MangaSection
          title="Recently Updated Manga"
          subtitle="Manga with fresh chapters and updates."
          eyebrow="New chapters"
          icon={Zap}
          mangaList={recentManga}
          loading={mangaLoading}
          viewAllTo="/manga"
        />

        <Divider />
        <MangaLibrarySection library={mangaLibrary} loading={mangaLibraryLoading} />

        {showRandomShorts && (
          <>
            <Divider />
            <RandomShortsSection shorts={shortSections.random} pool={shorts} />
          </>
        )}

        <Divider />
        <AnimeSection title="Popular anime picks" subtitle="More series worth adding to your watchlist." eyebrow="Explore more" icon={Flame} animeList={popularAnime} loading={loading} viewAllTo="/popular" />
        <Divider />
        <AnimeSection title="More to discover" subtitle="Keep exploring new anime and find your next favourite." eyebrow="Anime discovery" icon={Compass} animeList={discoveryAnime} loading={loading} viewAllTo="/search" />

        {extraBlocks.map((block) => (
          <div key={block.id}>
            {block.anime.length > 0 && (
              <>
                <Divider />
                <AnimeSection
                  title={MORE_ANIME_COPY[block.id % MORE_ANIME_COPY.length].title}
                  subtitle={MORE_ANIME_COPY[block.id % MORE_ANIME_COPY.length].subtitle}
                  eyebrow={MORE_ANIME_COPY[block.id % MORE_ANIME_COPY.length].eyebrow}
                  icon={Compass}
                  animeList={block.anime}
                  loading={false}
                  viewAllTo="/search"
                />
              </>
            )}

            {chunkItems(block.shorts, SHORTS_PER_SECTION).map((rail, railIndex) => (
              <div key={railIndex}>
                <Divider />
                <MoreShortsSection shorts={rail} index={block.id * 2 + railIndex} />
              </div>
            ))}
          </div>
        ))}

        <div ref={sentinelRef} aria-hidden="true" className="h-px" />

        {loadingMore && (
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12" role="status" aria-live="polite">
            <p className="hp-muted mb-5 text-center text-xs font-semibold">Loading more…</p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="theme-card aspect-[3/4.2] animate-pulse rounded-2xl" />)}
            </div>
          </div>
        )}

        {loadMoreError && !loadingMore && (
          <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-5 py-10 text-center sm:px-8 lg:px-12">
            <p className="hp-muted text-sm">We could not load more right now.</p>
            <button type="button" onClick={loadMore} className="hp-btn hp-btn-primary rounded-xl px-5 py-3 text-xs font-bold">Try again</button>
          </div>
        )}

        {!hasMore && extraBlocks.length > 0 && (
          <p className="hp-muted px-5 py-10 text-center text-sm">You have reached the end of the vault.</p>
        )}

        {!hasMore && (
        <section className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 lg:px-12">
          <div className="hp-cta relative isolate overflow-hidden rounded-3xl border p-8 sm:p-12">
            <div className="hp-glow pointer-events-none absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full" aria-hidden="true" />
            <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
              <div className="max-w-xl">
                <div className="hp-accent mb-4 inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]"><Compass size={15} aria-hidden="true" /> Explore the vault</div>
                <h2 className="hp-heading text-3xl font-black leading-tight tracking-tight sm:text-4xl">Your next favourite anime is waiting.</h2>
                <p className="hp-muted mt-4 max-w-lg text-sm leading-7">Explore new worlds, discover unforgettable characters, and build your next watchlist with AnimeVault.</p>
              </div>
              <Link to="/search" className="hp-btn hp-btn-primary group inline-flex shrink-0 items-center gap-3 rounded-xl px-6 py-4 text-sm font-black shadow-lg transition hover:-translate-y-1">Discover Anime <ArrowRight size={17} className="transition group-hover:translate-x-1" /></Link>
            </div>
          </div>
        </section>
        )}
        </>
        )}

        <style>{`
          #home-page {
            --hp-primary: var(--theme-primary, #ff6a00);
            --hp-secondary: var(--theme-secondary, #ff8c42);
            --hp-surface: var(--theme-surface, #151515);
            --hp-elevated: var(--theme-surface-elevated, #1d1d1f);
            --hp-border: var(--theme-border, rgba(255, 255, 255, 0.1));
            --hp-glow: var(--theme-glow, rgba(255, 106, 0, 0.25));

            --hp-on-background: var(--theme-text-on-background, #ffffff);
            --hp-on-surface: var(--theme-text-on-surface, #ffffff);
            --hp-on-elevated: var(--theme-text-on-elevated, #ffffff);
            --hp-on-primary: var(--theme-text-on-primary, #18181b);
            --hp-on-secondary: var(--theme-text-on-secondary, #18181b);

            --hp-muted: var(--theme-text-muted, #a1a1aa);
            --hp-brand: var(--theme-text-brand, #ff6a00);

            color: var(--hp-on-background);
          }

          #home-page .hp-heading { color: var(--hp-on-background); }
          #home-page .hp-muted { color: var(--hp-muted); }
          #home-page .hp-accent { color: var(--hp-brand); }

          #home-page .creator-name { color: var(--hp-on-surface); }
          #home-page .creator-name:hover,
          #home-page .creator-name:focus-visible { color: var(--hp-brand); }

          #home-page .hp-btn {
            cursor: pointer;
            border: 1px solid transparent;
            text-decoration: none;
            transition:
              background-color 200ms ease,
              border-color 200ms ease,
              box-shadow 200ms ease,
              transform 200ms ease;
          }

          #home-page .hp-btn-primary {
            background-color: var(--hp-primary);
            border-color: var(--hp-primary);
            color: var(--hp-on-primary);
          }

          #home-page .hp-btn-primary:hover,
          #home-page .hp-btn-primary:focus-visible {
            background-color: var(--hp-secondary);
            border-color: var(--hp-secondary);
            color: var(--hp-on-secondary);
            box-shadow: 0 8px 24px -10px var(--hp-glow);
          }

          #home-page .hp-btn-secondary {
            background-color: color-mix(in srgb, var(--hp-elevated) 92%, transparent);
            border-color: var(--hp-border);
            color: var(--hp-on-elevated);
          }

          #home-page .hp-btn-secondary:hover,
          #home-page .hp-btn-secondary:focus-visible {
            background-color: color-mix(in srgb, var(--hp-primary) 14%, var(--hp-elevated));
            border-color: var(--hp-primary);
            color: var(--hp-on-elevated);
          }

          #home-page .hp-badge {
            background-color: var(--hp-primary);
            border: 1px solid var(--hp-primary);
            color: var(--hp-on-primary);
          }

          #home-page .hp-chip {
            background-color: var(--hp-elevated);
            border: 1px solid var(--hp-border);
            color: var(--hp-on-elevated);
          }

          #home-page .hp-chip svg { color: var(--hp-brand); }

          #home-page .hp-panel {
            background-color: color-mix(in srgb, var(--hp-surface) 88%, transparent);
            border: 1px solid var(--hp-border);
            color: var(--hp-on-surface);
          }

          #home-page .hp-panel-dashed {
            background-color: color-mix(in srgb, var(--hp-primary) 5%, var(--hp-surface));
            border: 1px dashed color-mix(in srgb, var(--hp-primary) 45%, var(--hp-border));
            color: var(--hp-on-surface);
          }

          #home-page .hp-cta {
            background-color: color-mix(in srgb, var(--hp-primary) 10%, var(--hp-surface));
            border-color: color-mix(in srgb, var(--hp-primary) 35%, var(--hp-border));
            color: var(--hp-on-surface);
          }

          #home-page .hp-fallback {
            background-color: var(--hp-elevated);
            color: var(--hp-on-elevated);
          }

          #home-page .hp-avatar-inner {
            background-color: var(--hp-surface);
            color: var(--hp-on-surface);
          }

          #home-page .hp-inset {
            background-color: var(--hp-elevated);
            border-color: var(--hp-border);
            color: var(--hp-on-elevated);
          }

          #home-page .hp-glow {
            background: radial-gradient(closest-side, var(--hp-glow), transparent);
            opacity: 0.55;
          }

          #home-page .hp-short-media { border-color: var(--hp-border); }

          #home-page .hp-rank-number {
            color: transparent;
            -webkit-text-stroke: 2px var(--hp-brand);
          }

          #home-page .hp-mute {
            background-color: rgba(9, 9, 11, 0.78);
            border: 1px solid rgba(255, 255, 255, 0.25);
            color: #ffffff;
            opacity: 0;
            pointer-events: none;
            transform: scale(0.92);
            transition: opacity 180ms ease, transform 180ms ease, background-color 180ms ease;
          }

          #home-page article[data-active="true"] .hp-mute,
          #home-page .hp-mute:focus-visible {
            opacity: 1;
            pointer-events: auto;
            transform: none;
          }

          #home-page .hp-mute:hover {
            background-color: var(--hp-primary);
            border-color: var(--hp-primary);
            color: var(--hp-on-primary);
          }

          @media (hover: none) {
            #home-page .hp-mute { display: none; }
          }

          #home-page button:focus-visible,
          #home-page a:focus-visible {
            outline: 2px solid var(--hp-brand);
            outline-offset: 3px;
          }
        `}</style>
      </main>
    </ShortPreviewContext.Provider>
  );
}
