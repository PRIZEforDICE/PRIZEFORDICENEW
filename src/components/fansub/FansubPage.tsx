import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Captions,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Lock,
  Play,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Subtitles,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import fansubStageBackdropImg from '../../assets/images/fansub_stage_backdrop_1797166683626.jpg';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  DEFAULT_FANSUB_VIDEOS,
  FANSUB_MAINTENANCE_ENABLED,
  FANSUB_SUB_LABEL,
  formatFansubDate,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  matchesFansubCategoryFilter,
} from '../../data/fansubDefaults';
import { siteSettings as defaultSiteSettings } from '../../data/siteSettings';
import { fetchPublicFansubVideos } from '../../services/fansubApi';
import type { SiteSettings } from '../../types/cms';
import type { FansubSubLang, FansubVideo } from '../../types/fansub';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../../utils/assetUrl';
import { findActiveSubtitleCues, parseSubtitles, toWebVtt } from '../../utils/subtitleParser';
import { CrystalDiceBackgroundLayers, CrystalDiceHeroAccent } from './CrystalDiceDecor';

interface FansubPageProps {
  pathname: string;
  settings?: SiteSettings;
  onNavigate: (path: string) => void;
}

type ActivePlayerTrack = 'OFF' | FansubSubLang;
type SubtitleSize = 'sm' | 'md' | 'lg';
type SubtitleBoxStyle = 'box' | 'clean';

const FANSUB_BASE_PATH = '/fansub';
const MY_LIST_STORAGE_KEY = 'pfd_fansub_my_list_v1';
const DISPLAY_FONT_CLASS = "font-['Plus_Jakarta_Sans','IBM_Plex_Sans_Thai',sans-serif]";
const BODY_FONT_CLASS = "font-['Manrope','IBM_Plex_Sans_Thai',sans-serif]";

const FANSUB_LOGO_WHITE_SRC = '/assets/aistudio/FANSUBW_defc7eb3.png';
const FANSUB_LOGO_DARK_SRC = '/assets/aistudio/FANSUB_448fcf2f.png';

function FansubBrandLogo({
  size = 'nav',
  tone = 'light',
}: {
  size?: 'nav' | 'md';
  tone?: 'light' | 'dark';
}) {
  const assetPath = tone === 'dark' ? FANSUB_LOGO_DARK_SRC : FANSUB_LOGO_WHITE_SRC;
  const optimizedSrc = resolveOptimizedImageUrl(assetPath, 800);
  const directSrc = resolveAppAssetUrl(assetPath);
  const [src, setSrc] = useState(optimizedSrc);

  useEffect(() => {
    setSrc(optimizedSrc);
  }, [optimizedSrc]);

  const wrapperClass =
    size === 'md'
      ? 'relative h-[28px] w-[160px] sm:h-[34px] sm:w-[190px] overflow-hidden flex items-center justify-center shrink-0'
      : 'relative h-[24px] w-[136px] sm:h-[32px] sm:w-[178px] overflow-hidden flex items-center justify-center shrink-0';

  const imgClass =
    size === 'md'
      ? 'h-[60px] sm:h-[72px] w-auto max-w-none object-contain select-none'
      : 'h-[52px] sm:h-[68px] w-auto max-w-none object-contain select-none';

  return (
    <span className={wrapperClass}>
      <img
        src={src}
        alt="PRIZE FOR DICE | FANSUB"
        decoding="async"
        fetchPriority="high"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => {
          if (src !== directSrc) setSrc(directSrc);
        }}
        className={imgClass}
      />
    </span>
  );
}

function extractFansubSlugFromPath(pathname: string): string | null {
  let raw = '';
  if (pathname.startsWith('/fansub/')) {
    raw = pathname.slice('/fansub/'.length).trim();
  } else if (pathname.startsWith('/extension/fansub/')) {
    raw = pathname.slice('/extension/fansub/'.length).trim();
  } else {
    return null;
  }
  if (!raw || raw.includes('/')) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function formatCueClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function loadSavedMyList(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MY_LIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function useResolvedThumbnail(
  video: FansubVideo | null,
  quality: 'hqdefault' | 'maxresdefault' = 'hqdefault'
) {
  const ytFallback = useMemo(
    () => (video?.youtubeId ? getYouTubeThumbnailUrl(video.youtubeId, 'hqdefault') : ''),
    [video?.youtubeId]
  );

  const initialSrc = useMemo(() => {
    if (!video) return fansubStageBackdropImg;
    const raw = (video.thumbnailUrl || '').trim();
    if (quality === 'maxresdefault') {
      if (raw && !raw.includes('hqdefault.jpg')) {
        return resolveOptimizedImageUrl(raw, 1600);
      }
      return video.youtubeId
        ? getYouTubeThumbnailUrl(video.youtubeId, 'maxresdefault')
        : fansubStageBackdropImg;
    }
    if (!raw) return ytFallback || fansubStageBackdropImg;
    return resolveOptimizedImageUrl(raw, 800);
  }, [video, ytFallback, quality]);

  const [imgSrc, setImgSrc] = useState<string>(initialSrc);
  const [failedAll, setFailedAll] = useState(false);

  useEffect(() => {
    setImgSrc(initialSrc);
    setFailedAll(false);
  }, [initialSrc]);

  const handleError = useCallback(() => {
    if (ytFallback && imgSrc !== ytFallback) {
      setImgSrc(ytFallback);
      return;
    }
    if (quality === 'maxresdefault' && imgSrc !== fansubStageBackdropImg) {
      setImgSrc(fansubStageBackdropImg);
      return;
    }
    setFailedAll(true);
  }, [ytFallback, imgSrc, quality]);

  return { imgSrc, failedAll, handleError };
}

/* =========================================================================
 * NETFLIX FLOATING HOVER EXPANSION CARD
 * ========================================================================= */
function NetflixVideoCard({
  video,
  priority = false,
  isInMyList = false,
  onPlay,
  onMoreInfo,
  onToggleMyList,
  gridMode = false,
}: {
  video: FansubVideo;
  priority?: boolean;
  isInMyList?: boolean;
  onPlay: (video: FansubVideo) => void;
  onMoreInfo: (video: FansubVideo) => void;
  onToggleMyList: (videoId: string) => void;
  gridMode?: boolean;
}) {
  const { imgSrc, failedAll, handleError } = useResolvedThumbnail(video, 'hqdefault');

  return (
    <div
      role="article"
      className={`group relative snap-start transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:hover:scale-[1.15] md:hover:z-30 ${
        gridMode
          ? 'w-full'
          : 'shrink-0 w-[68vw] sm:w-[44vw] md:w-[31vw] lg:w-[23.8%] xl:w-[19.3%]'
      }`}
    >
      <div
        onClick={() => onPlay(video)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(video);
          }
        }}
        tabIndex={0}
        role="button"
        aria-label={`Play ${video.title}`}
        className="relative overflow-hidden rounded-[4px] bg-[#1B1B1B] ring-1 ring-white/[0.06] md:group-hover:ring-[#8055D9]/75 md:group-hover:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.92),0_12px_30px_-12px_rgba(128,85,217,0.45)] transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8055D9]"
      >
        {/* Wide 16:9 Thumbnail Frame */}
        <div className="relative aspect-video w-full overflow-hidden bg-[#141414]">
          {!failedAll && imgSrc ? (
            <img
              src={imgSrc}
              alt={video.title}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={handleError}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center px-4 text-center bg-gradient-to-br from-[#1B1B1B] via-[#141414] to-[#080808] text-white">
              <Subtitles className="w-6 h-6 text-[#8055D9] mb-2" />
              <p className="text-xs font-semibold line-clamp-2">{video.title}</p>
            </div>
          )}

          {/* Subtle Title Scrim on Mobile (No Hover State on Touch) */}
          <div className="md:hidden absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#080808] via-[#080808]/80 to-transparent p-2.5 pt-7">
            <p className="text-xs font-bold text-white line-clamp-1">{video.title}</p>
            <p className="mt-0.5 text-[10px] text-[#B3B3B3] truncate">
              <span className="text-[#A78BFA] font-semibold">
                {video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
              </span>
              {video.duration ? ` · ${video.duration}` : ''}
            </p>
          </div>
        </div>

        {/* Netflix-Style Floating Hover Information Drawer (Overlays smoothly on desktop hover) */}
        <div
          aria-hidden="true"
          className="hidden md:flex flex-col justify-between bg-[#141414] border-t border-white/[0.06] px-3 py-2.5 max-h-0 opacity-0 overflow-hidden group-hover:max-h-48 group-hover:opacity-100 group-focus-within:max-h-48 group-focus-within:opacity-100 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        >
          {/* Action Buttons Row: Play, + My List, Duration, More Info */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <span className="w-7 h-7 rounded-full bg-[#8055D9] hover:bg-[#542D91] text-white inline-flex items-center justify-center shadow transition-colors">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </span>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMyList(video.id);
                }}
                aria-label={isInMyList ? 'Remove from My List' : 'Add to My List'}
                title={isInMyList ? 'Remove from My List' : 'Add to My List'}
                className={`w-7 h-7 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isInMyList
                    ? 'border-[#8055D9] bg-[#542D91]/50 text-white'
                    : 'border-white/40 bg-[#1B1B1B] text-white hover:border-white'
                }`}
              >
                {isInMyList ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onMoreInfo(video);
              }}
              aria-label={`More info for ${video.title}`}
              title="More Info"
              className="w-7 h-7 rounded-full border border-white/40 bg-[#1B1B1B] hover:border-[#8055D9] text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <h3 className={`${DISPLAY_FONT_CLASS} text-xs font-bold text-white leading-snug line-clamp-1`}>
            {video.title}
          </h3>

          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-[#B3B3B3] truncate">
            <span className="text-[#A78BFA] font-bold uppercase">
              {video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
            </span>
            {video.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-white/90">{video.duration}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatFansubDate(video.publishedDate)}</span>
          </div>

          {video.description && (
            <p className="mt-1 text-[10px] text-[#B3B3B3] leading-snug line-clamp-2">
              {video.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
 * HORIZONTALLY SCROLLABLE NETFLIX ROW WITH PAGINATION DASHES & ARROWS
 * ========================================================================= */
function NetflixRowSlider({
  id,
  title,
  videos,
  priority = false,
  myListIds,
  onPlay,
  onMoreInfo,
  onToggleMyList,
}: {
  id?: string;
  title: string;
  videos: FansubVideo[];
  priority?: boolean;
  myListIds: string[];
  onPlay: (video: FansubVideo) => void;
  onMoreInfo: (video: FansubVideo) => void;
  onToggleMyList: (videoId: string) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [activePage, setActivePage] = useState(0);
  const [pageCount, setPageCount] = useState(1);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 12);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 12);
    const totalPages = Math.max(1, Math.ceil(el.scrollWidth / Math.max(1, el.clientWidth)));
    const current = Math.min(
      totalPages - 1,
      Math.round(el.scrollLeft / Math.max(1, el.clientWidth * 0.8))
    );
    setPageCount(Math.min(5, totalPages));
    setActivePage(current);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [videos.length, updateScrollButtons]);

  const scrollRow = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(320, Math.round(el.clientWidth * 0.82));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  if (videos.length === 0) return null;

  return (
    <section id={id} className="group/row relative space-y-2 scroll-mt-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex items-center justify-between gap-4">
        <h2
          className={`${DISPLAY_FONT_CLASS} text-sm sm:text-base lg:text-lg font-bold tracking-wide text-[#E5E5E5] group-hover/row:text-white transition-colors`}
        >
          {title}
        </h2>

        {/* Authentic Netflix Row Pagination Indicator Dashes */}
        {pageCount > 1 && (
          <div
            aria-hidden="true"
            className="hidden md:flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-opacity duration-200"
          >
            {Array.from({ length: pageCount }).map((_, idx) => (
              <span
                key={idx}
                className={`h-[2px] w-3 transition-colors ${
                  idx === activePage % pageCount ? 'bg-[#8055D9]' : 'bg-white/25'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="relative max-w-[1440px] mx-auto">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollRow('left')}
            aria-label={`Scroll ${title} left`}
            className="hidden md:flex items-center justify-center absolute left-0 top-6 bottom-6 w-12 z-40 bg-[#080808]/65 hover:bg-[#080808]/88 text-white opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronLeft className="w-8 h-8" />
          </button>
        )}

        <div
          ref={trackRef}
          onScroll={updateScrollButtons}
          className="flex items-start gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory px-4 sm:px-8 lg:px-12 py-8 -my-6"
        >
          {videos.map((video, idx) => (
            <NetflixVideoCard
              key={`${title}-${video.id}`}
              video={video}
              priority={priority && idx < 5}
              isInMyList={myListIds.includes(video.id)}
              onPlay={onPlay}
              onMoreInfo={onMoreInfo}
              onToggleMyList={onToggleMyList}
            />
          ))}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollRow('right')}
            aria-label={`Scroll ${title} right`}
            className="hidden md:flex items-center justify-center absolute right-0 top-6 bottom-6 w-12 z-40 bg-[#080808]/65 hover:bg-[#080808]/88 text-white opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-8 h-8" />
          </button>
        )}
      </div>
    </section>
  );
}

/* =========================================================================
 * MAIN NETFLIX-STYLE FANSUB STREAMING PLATFORM
 * ========================================================================= */
export function FansubPage({
  pathname,
  settings = defaultSiteSettings,
  onNavigate,
}: FansubPageProps) {
  const { isEn } = useLanguage();
  const {
    status: adminStatus,
    adminUser,
    accessToken,
    errorMessage: adminAuthError,
    serverConfigured,
    signIn,
    signOut,
    refreshSession,
  } = useAdminAuth();

  const isAdminAuthenticated =
    adminStatus === 'authenticated' &&
    adminUser !== null &&
    (adminUser.role === 'Admin' || adminUser.role === 'Super Admin');
  const isRestrictedByMaintenance = FANSUB_MAINTENANCE_ENABLED && !isAdminAuthenticated;

  const [videos, setVideos] = useState<FansubVideo[]>(() =>
    FANSUB_MAINTENANCE_ENABLED ? [] : DEFAULT_FANSUB_VIDEOS
  );
  const [isLoading, setIsLoading] = useState(true);
  const [myListIds, setMyListIds] = useState<string[]>(() => loadSavedMyList());

  const [isScrolled, setIsScrolled] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [moreInfoVideo, setMoreInfoVideo] = useState<FansubVideo | null>(null);

  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const handleToggleMyList = useCallback((videoId: string) => {
    setMyListIds((prev) => {
      const next = prev.includes(videoId)
        ? prev.filter((id) => id !== videoId)
        : [videoId, ...prev];
      try {
        window.localStorage.setItem(MY_LIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (isAdminModalOpen && serverConfigured === null) {
      void refreshSession();
    }
  }, [isAdminModalOpen, serverConfigured, refreshSession]);

  useEffect(() => {
    if (isAdminModalOpen && isAdminAuthenticated) {
      setIsAdminModalOpen(false);
      setLoginPassword('');
      setLoginError(null);
    }
  }, [isAdminModalOpen, isAdminAuthenticated]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (moreInfoVideo) setMoreInfoVideo(null);
        if (isAdminModalOpen) setIsAdminModalOpen(false);
        if (isSearchOpen) setIsSearchOpen(false);
        if (isBellOpen) setIsBellOpen(false);
        if (isProfileMenuOpen) setIsProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreInfoVideo, isAdminModalOpen, isSearchOpen, isBellOpen, isProfileMenuOpen]);

  useEffect(() => {
    if (FANSUB_MAINTENANCE_ENABLED && !isAdminAuthenticated) {
      setVideos([]);
      setIsLoading(adminStatus === 'loading');
      return;
    }
    let active = true;
    setIsLoading(true);
    void fetchPublicFansubVideos({ force: true, accessToken })
      .then((list) => {
        if (!active) return;
        setVideos(list);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdminAuthenticated, accessToken, adminStatus]);

  const activeSlug = useMemo(() => extractFansubSlugFromPath(pathname), [pathname]);

  const activeVideoIndex = useMemo(() => {
    if (!activeSlug) return -1;
    return videos.findIndex(
      (v) =>
        v.slug === activeSlug ||
        v.id === activeSlug ||
        encodeURIComponent(v.slug) === activeSlug
    );
  }, [activeSlug, videos]);

  const activeVideo = activeVideoIndex >= 0 ? videos[activeVideoIndex] : null;
  const previousVideo = activeVideoIndex > 0 ? videos[activeVideoIndex - 1] : null;
  const nextVideo =
    activeVideoIndex >= 0 && activeVideoIndex < videos.length - 1
      ? videos[activeVideoIndex + 1]
      : null;

  const heroVideo = videos[0] ?? null;
  const heroBg = useResolvedThumbnail(heroVideo, 'maxresdefault');

  const contentRows = useMemo(() => {
    const trending = [
      ...videos.filter((v) => v.subtitles.includes('TH') && v.subtitles.includes('EN')),
      ...videos.filter((v) => !(v.subtitles.includes('TH') && v.subtitles.includes('EN'))),
    ];

    const latest = [...videos].sort((a, b) =>
      (b.publishedDate || '').localeCompare(a.publishedDate || '')
    );

    const myList = myListIds
      .map((id) => videos.find((v) => v.id === id))
      .filter((v): v is FansubVideo => Boolean(v));

    const variety = videos.filter((v) => matchesFansubCategoryFilter(v.category, 'VARIETY'));
    const bts = videos.filter((v) => matchesFansubCategoryFilter(v.category, 'BEHIND THE SCENES'));
    const interviewsAndSpecial = videos.filter(
      (v) =>
        matchesFansubCategoryFilter(v.category, 'INTERVIEWS') ||
        matchesFansubCategoryFilter(v.category, 'SPECIAL CONTENT')
    );
    const shortClips = videos.filter((v) => matchesFansubCategoryFilter(v.category, 'SHORT CLIPS'));
    const recommended = [...videos].reverse();

    return {
      trending,
      myList,
      latest,
      variety,
      bts,
      interviewsAndSpecial,
      shortClips,
      recommended,
    };
  }, [videos, myListIds]);

  const isBrowseFiltering = searchQuery.trim().length > 0;

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return videos;
    return videos.filter((video) => {
      const haystack = [
        video.title,
        video.description,
        video.category,
        video.translatorNote || '',
        video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [videos, searchQuery]);

  const relatedVideos = useMemo(() => {
    if (!activeVideo) return [];
    const sameCategory = videos.filter(
      (v) => v.id !== activeVideo.id && v.category === activeVideo.category
    );
    const others = videos.filter(
      (v) => v.id !== activeVideo.id && v.category !== activeVideo.category
    );
    return [...sameCategory, ...others].slice(0, 8);
  }, [activeVideo, videos]);

  const handleOpenVideo = useCallback(
    (video: FansubVideo) => {
      setMoreInfoVideo(null);
      setIsProfileMenuOpen(false);
      setIsBellOpen(false);
      onNavigate(`${FANSUB_BASE_PATH}/${encodeURIComponent(video.slug || video.id)}`);
    },
    [onNavigate]
  );

  const handleBackToLibrary = useCallback(() => {
    onNavigate(FANSUB_BASE_PATH);
  }, [onNavigate]);

  const handleFansubHome = useCallback(() => {
    setIsBellOpen(false);
    setIsProfileMenuOpen(false);
    setIsSearchOpen(false);
    setSearchQuery('');
    if (activeSlug) {
      onNavigate(FANSUB_BASE_PATH);
      return;
    }
    onNavigate(FANSUB_BASE_PATH);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSlug, onNavigate]);

  const handleScrollToSection = useCallback(
    (elementId: string) => {
      setIsBellOpen(false);
      setIsProfileMenuOpen(false);
      setIsSearchOpen(false);
      setSearchQuery('');
      if (activeSlug) {
        onNavigate(FANSUB_BASE_PATH);
        window.setTimeout(() => {
          document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 140);
        return;
      }
      document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [activeSlug, onNavigate]
  );

  const handleToggleSearch = useCallback(() => {
    setIsProfileMenuOpen(false);
    setIsBellOpen(false);
    setIsSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => {
          searchInputRef.current?.focus();
        }, 60);
      }
      return next;
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
  }, []);

  // =========================================================================
  // YOUTUBE PLAYER & LIVE .SRT / .VTT SUBTITLE ENGINE
  // =========================================================================
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [playerTrack, setPlayerTrack] = useState<ActivePlayerTrack>('TH');
  const [subtitleSize, setSubtitleSize] = useState<SubtitleSize>('md');
  const [subtitleBoxStyle, setSubtitleBoxStyle] = useState<SubtitleBoxStyle>('box');
  const [playerCurrentTime, setPlayerCurrentTime] = useState<number>(0);

  const parsedTracks = useMemo(() => {
    return {
      TH: activeVideo?.subtitleTracks?.th ? parseSubtitles(activeVideo.subtitleTracks.th) : [],
      EN: activeVideo?.subtitleTracks?.en ? parseSubtitles(activeVideo.subtitleTracks.en) : [],
    };
  }, [activeVideo]);

  useEffect(() => {
    setPlayerCurrentTime(0);
    if (!activeVideo) return;
    if (parsedTracks.TH.length > 0) {
      setPlayerTrack('TH');
    } else if (parsedTracks.EN.length > 0) {
      setPlayerTrack('EN');
    } else if (activeVideo.subtitles.includes('TH')) {
      setPlayerTrack('TH');
    } else if (activeVideo.subtitles.includes('EN')) {
      setPlayerTrack('EN');
    } else {
      setPlayerTrack('OFF');
    }
  }, [activeVideo, parsedTracks.TH.length, parsedTracks.EN.length]);

  const activeTrackCues = useMemo(() => {
    if (playerTrack === 'TH') return parsedTracks.TH;
    if (playerTrack === 'EN') return parsedTracks.EN;
    return [];
  }, [playerTrack, parsedTracks]);

  const activeSubtitleLines = useMemo(() => {
    if (activeTrackCues.length === 0) return [];
    return findActiveSubtitleCues(activeTrackCues, playerCurrentTime);
  }, [activeTrackCues, playerCurrentTime]);

  const sendYouTubeListening = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }),
        '*'
      );
    } catch {
      // Ignore cross-origin timing errors
    }
  }, []);

  useEffect(() => {
    if (!activeVideo || (parsedTracks.TH.length === 0 && parsedTracks.EN.length === 0)) return;
    const handleMessage = (event: MessageEvent) => {
      if (
        typeof event.origin === 'string' &&
        !event.origin.includes('youtube.com') &&
        !event.origin.includes('youtube-nocookie.com')
      ) {
        return;
      }
      let payload: unknown = event.data;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch {
          return;
        }
      }
      if (!payload || typeof payload !== 'object') return;
      const msg = payload as { event?: string; info?: { currentTime?: number } };
      if (msg.event === 'infoDelivery' && typeof msg.info?.currentTime === 'number') {
        setPlayerCurrentTime(msg.info.currentTime);
      }
    };
    window.addEventListener('message', handleMessage);
    const heartbeat = window.setInterval(sendYouTubeListening, 1800);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.clearInterval(heartbeat);
    };
  }, [activeVideo, parsedTracks.TH.length, parsedTracks.EN.length, sendYouTubeListening]);

  const handleDownloadVtt = useCallback(() => {
    if (!activeVideo || playerTrack === 'OFF') return;
    const raw =
      playerTrack === 'TH' ? activeVideo.subtitleTracks?.th : activeVideo.subtitleTracks?.en;
    if (!raw) return;
    const vttContent = toWebVtt(raw);
    if (!vttContent) return;
    const blob = new Blob([vttContent], { type: 'text/vtt;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeVideo.slug || activeVideo.id}-${playerTrack.toLowerCase()}.vtt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [activeVideo, playerTrack]);

  const handleAdminLoginSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setLoginError(null);
      if (!loginEmail.trim()) {
        setLoginError('กรุณากรอกอีเมลผู้ดูแลระบบ');
        return;
      }
      if (!loginPassword) {
        setLoginError('กรุณากรอกรหัสผ่าน');
        return;
      }
      setLoginSubmitting(true);
      try {
        const res = await signIn(loginEmail, loginPassword);
        if (!res.ok && res.error) {
          setLoginError(res.error);
        }
      } catch (err) {
        setLoginError(
          err instanceof Error && err.message
            ? err.message
            : 'เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ กรุณาลองใหม่อีกครั้ง'
        );
      } finally {
        setLoginSubmitting(false);
      }
    },
    [loginEmail, loginPassword, signIn]
  );

  const socialLinks = useMemo(() => {
    const base =
      Array.isArray(settings.socialLinks) && settings.socialLinks.length > 0
        ? settings.socialLinks
        : defaultSiteSettings.socialLinks;
    const hasYouTube = base.some((item) => item.label.toLowerCase().includes('youtube'));
    return hasYouTube
      ? base
      : [
          ...base,
          {
            label: 'YouTube (DICE)',
            handle: 'DICE.SONRAY',
            url: 'https://www.youtube.com/@DICE.SONRAY',
          },
        ];
  }, [settings.socialLinks]);

  const solidHeader =
    isScrolled || Boolean(activeSlug) || isSearchOpen || isRestrictedByMaintenance;

  return (
    <div
      className={`${BODY_FONT_CLASS} relative min-h-screen flex flex-col bg-[#080808] text-white antialiased`}
    >
      {/* Sparse Colorless Transparent Crystal Dice Ambient Layer */}
      <CrystalDiceBackgroundLayers />

      {/* =====================================================================
       * NETFLIX-STYLE STICKY TOP BAR (HOME IN FANSUB + กลับหน้าหลัก)
       * ===================================================================== */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-300 ${
          solidHeader
            ? 'bg-[#141414]/96 backdrop-blur-md border-b border-white/[0.06]'
            : 'bg-gradient-to-b from-[#080808]/88 via-[#080808]/45 to-transparent'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-[68px] flex items-center justify-between gap-4 sm:gap-6">
          {/* Left Zone: Official FANSUB Logo + Home (FANSUB Landing) */}
          <div className="flex items-center gap-5 lg:gap-7 min-w-0">
            <button
              type="button"
              onClick={handleFansubHome}
              aria-label="PRIZE FOR DICE | FANSUB"
              className="flex items-center text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8055D9] rounded"
            >
              <FansubBrandLogo size="nav" />
            </button>

            <nav aria-label="FANSUB Primary Navigation" className="hidden sm:flex items-center h-[68px]">
              <button
                type="button"
                onClick={handleFansubHome}
                className={`relative inline-flex items-center h-full text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !activeSlug && !isBrowseFiltering
                    ? 'font-bold text-white'
                    : 'font-medium text-[#E5E5E5] hover:text-white'
                }`}
              >
                <span>Home</span>
                {!activeSlug && !isBrowseFiltering && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#8055D9]"
                  />
                )}
              </button>
            </nav>
          </div>

          {/* Right Zone: กลับหน้าหลัก, Search, New Releases Bell, Profile */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className={`items-center gap-1.5 h-8 px-2.5 sm:px-3.5 rounded-[4px] bg-[#1B1B1B]/90 hover:bg-[#272732] border border-white/15 hover:border-[#8055D9]/75 text-[11px] sm:text-xs font-semibold text-[#E5E5E5] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSearchOpen ? 'hidden sm:inline-flex' : 'inline-flex'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#8055D9]" />
              <span>{isEn ? 'Main Site' : 'กลับหน้าหลัก'}</span>
            </button>

            {!isRestrictedByMaintenance && (
              <>
                {/* Classic Netflix Inline Expanding Search Bar */}
                {isSearchOpen ? (
                  <div className="flex items-center bg-[#080808]/95 border border-white/80 px-2.5 h-8 rounded-[2px] w-44 sm:w-64 transition-all">
                    <Search className="w-4 h-4 text-white shrink-0 mr-2" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        if (activeSlug) onNavigate(FANSUB_BASE_PATH);
                      }}
                      placeholder="Titles, shows, subs..."
                      className="w-full bg-transparent text-xs text-white placeholder:text-[#8A8A8A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setIsSearchOpen(false);
                      }}
                      aria-label="Close search"
                      className="text-[#B3B3B3] hover:text-white ml-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleToggleSearch}
                    aria-label="Search titles"
                    className="w-8 h-8 inline-flex items-center justify-center text-white hover:text-[#8055D9] transition-colors cursor-pointer"
                  >
                    <Search className="w-5 h-5" />
                  </button>
                )}

                {/* Netflix-Style New Arrivals Bell Dropdown */}
                <div className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => {
                      setIsBellOpen((prev) => !prev);
                      setIsProfileMenuOpen(false);
                    }}
                    aria-label="Latest releases"
                    aria-expanded={isBellOpen}
                    className="w-8 h-8 inline-flex items-center justify-center text-white hover:text-[#8055D9] transition-colors cursor-pointer"
                  >
                    <Bell className="w-5 h-5" />
                  </button>

                  {isBellOpen && (
                    <div className="absolute right-0 mt-3 w-80 rounded-[4px] bg-[#141414]/98 border border-white/15 border-t-2 border-t-[#8055D9] shadow-2xl overflow-hidden z-50">
                      <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-white">
                          Latest Releases
                        </span>
                        <button
                          type="button"
                          onClick={() => handleScrollToSection('latest-releases-row')}
                          className="text-[11px] font-semibold text-[#A78BFA] hover:underline cursor-pointer"
                        >
                          View Row
                        </button>
                      </div>
                      <div className="divide-y divide-white/[0.06]">
                        {contentRows.latest.slice(0, 3).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleOpenVideo(item)}
                            className="w-full p-3 flex items-center gap-3 text-left hover:bg-[#1B1B1B] transition-colors cursor-pointer"
                          >
                            <img
                              src={resolveOptimizedImageUrl(
                                item.thumbnailUrl || getYouTubeThumbnailUrl(item.youtubeId, 'hqdefault'),
                                320
                              )}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-20 aspect-video rounded-[2px] object-cover bg-[#1B1B1B] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                                {item.title}
                              </p>
                              <p className="mt-0.5 text-[10px] text-[#B3B3B3] tabular-nums">
                                {formatFansubDate(item.publishedDate)}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Classic Netflix Square Profile Avatar Tile + Caret */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen((prev) => !prev);
                  setIsBellOpen(false);
                }}
                aria-label="User profile menu"
                aria-expanded={isProfileMenuOpen}
                className="inline-flex items-center gap-1.5 group cursor-pointer focus-visible:outline-none"
              >
                <span className="w-8 h-8 rounded-[4px] bg-gradient-to-br from-[#8055D9] to-[#542D91] border border-white/15 inline-flex items-center justify-center text-white shadow">
                  <User className="w-4 h-4" />
                </span>
                <ChevronDown
                  className={`hidden sm:block w-3.5 h-3.5 text-white transition-transform duration-200 ${
                    isProfileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isProfileMenuOpen && (
                <div className="absolute right-0 mt-3 w-56 rounded-[4px] bg-[#141414]/98 border border-white/15 shadow-2xl py-2 z-50">
                  {isAdminAuthenticated ? (
                    <>
                      <div className="px-3.5 py-2 border-b border-white/[0.08]">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#8055D9]">
                          {adminUser?.role}
                        </p>
                        <p className="text-xs text-white truncate">{adminUser?.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          onNavigate('/admin?section=fansub');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#E5E5E5] hover:bg-[#1B1B1B] flex items-center gap-2 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#8055D9]" />
                        <span>Manage FANSUB</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          void signOut();
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#B3B3B3] hover:bg-[#1B1B1B] hover:text-white cursor-pointer"
                      >
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          onNavigate('/account');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#E5E5E5] hover:bg-[#1B1B1B] cursor-pointer"
                      >
                        Member Account
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          setLoginError(null);
                          setIsAdminModalOpen(true);
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#A78BFA] hover:bg-[#1B1B1B] flex items-center gap-2 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Admin Sign In</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* =====================================================================
       * MAIN PLATFORM BODY
       * ===================================================================== */}
      <main className="relative z-10 flex-1">
        {FANSUB_MAINTENANCE_ENABLED && adminStatus === 'loading' ? (
          <div className="pt-32 pb-24 flex flex-col items-center justify-center text-center gap-4 px-4">
            <div className="w-8 h-8 rounded-full border-2 border-[#1B1B1B] border-t-[#8055D9] animate-spin" />
            <p className="text-xs font-medium text-[#B3B3B3]">
              {isEn ? 'Verifying administrator access...' : 'กำลังตรวจสอบสิทธิ์ผู้ดูแลระบบ...'}
            </p>
          </div>
        ) : isRestrictedByMaintenance ? (
          /* =================================================================
           * ADMIN-ONLY MAINTENANCE SCREEN (#080808 + #141414 + #8055D9)
           * ================================================================= */
          <section className="relative min-h-[78vh] flex items-center pt-24 pb-16 overflow-hidden">
            <CrystalDiceHeroAccent />
            <div className="relative max-w-3xl mx-auto w-full px-4 sm:px-6">
              <div className="relative rounded-[6px] border border-white/10 bg-[#141414]/95 p-7 sm:p-12 space-y-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#8055D9] to-transparent"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                  <FansubBrandLogo size="md" />
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B3B3B3]">
                    <Lock className="w-3.5 h-3.5 text-[#8055D9]" />
                    <span>Admin Only</span>
                  </span>
                </div>

                <div className="space-y-3">
                  <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#A78BFA]">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Under Maintenance' : 'ปิดปรับปรุงชั่วคราว'}</span>
                  </p>
                  <h1
                    className={`${DISPLAY_FONT_CLASS} text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-white leading-tight`}
                  >
                    {isEn ? 'FANSUB IS CURATING' : 'หน้า FANSUB ปิดปรับปรุงชั่วคราว'}
                  </h1>
                  <p className="text-sm sm:text-base text-[#B3B3B3] leading-relaxed">
                    {isEn
                      ? 'The PRIZE FOR DICE FANSUB streaming platform is currently undergoing maintenance and subtitle preparation. Only signed-in administrators can access it right now.'
                      : 'ขณะนี้แพลตฟอร์ม FANSUB อยู่ระหว่างปิดปรับปรุงและจัดเตรียมคำบรรยายเพิ่มเติม จึงงดให้บริการสำหรับผู้เข้าชมทั่วไปชั่วคราว โดยเปิดให้เฉพาะแอดมินเข้าชมและจัดการได้เท่านั้นครับ'}
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/')}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[4px] bg-[#8055D9] hover:bg-[#542D91] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{isEn ? 'Back to Home' : 'กลับหน้าหลัก PRIZE FOR DICE'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginError(null);
                      setIsAdminModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[4px] bg-[#1B1B1B] border border-white/15 hover:border-[#8055D9] text-xs font-bold uppercase tracking-wider text-white transition-colors cursor-pointer sm:ml-auto"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#8055D9]" />
                    <span>{isEn ? 'Admin Sign In' : 'เข้าสู่ระบบแอดมิน'}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : activeSlug ? (
          /* =================================================================
           * DEDICATED NETFLIX-STYLE THEATER WATCH PAGE (/fansub/:idOrSlug)
           * ================================================================= */
          <section className="max-w-[1280px] mx-auto px-4 sm:px-8 pt-24 pb-16 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
              <button
                type="button"
                onClick={handleBackToLibrary}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[4px] bg-[#141414] border border-white/10 hover:border-[#8055D9] text-xs font-bold uppercase tracking-wider text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#8055D9]" />
                <span>Back to Browse</span>
              </button>

              <div className="flex items-center gap-2.5">
                {activeVideo && (
                  <button
                    type="button"
                    onClick={() => handleToggleMyList(activeVideo.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-[4px] border text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                      myListIds.includes(activeVideo.id)
                        ? 'bg-[#542D91]/40 border-[#8055D9] text-white'
                        : 'bg-[#141414] border-white/10 hover:border-white/40 text-white'
                    }`}
                  >
                    {myListIds.includes(activeVideo.id) ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>In My List</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>My List</span>
                      </>
                    )}
                  </button>
                )}

                {activeVideo && (
                  <a
                    href={activeVideo.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-[4px] bg-[#141414] border border-white/10 hover:border-[#8055D9] text-xs font-semibold uppercase tracking-wider text-[#B3B3B3] hover:text-white transition-colors"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#8055D9]" />
                  </a>
                )}
              </div>
            </div>

            {activeVideo ? (
              <div className="space-y-8">
                {/* Centered Cinema Player Stage */}
                <div className="rounded-[4px] overflow-hidden bg-[#141414] border border-white/[0.08] shadow-2xl">
                  <div className="relative w-full aspect-video bg-[#080808]">
                    <iframe
                      ref={iframeRef}
                      onLoad={sendYouTubeListening}
                      src={getYouTubeEmbedUrl(activeVideo.youtubeId, {
                        enableJsApi: true,
                        ccLoadPolicy: activeTrackCues.length > 0 || playerTrack === 'OFF' ? 0 : 1,
                        ccLang:
                          activeTrackCues.length === 0 && playerTrack !== 'OFF'
                            ? playerTrack === 'TH'
                              ? 'th'
                              : 'en'
                            : undefined,
                      })}
                      title={activeVideo.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />

                    {/* Synced .SRT / .VTT Live Subtitle Overlay */}
                    {playerTrack !== 'OFF' && activeSubtitleLines.length > 0 && (
                      <div
                        aria-live="polite"
                        className="pointer-events-none absolute inset-x-4 bottom-12 sm:bottom-14 flex flex-col items-center justify-end text-center gap-1.5"
                      >
                        {activeSubtitleLines.map((cue) => (
                          <div
                            key={cue.id}
                            className={`max-w-[92%] sm:max-w-[78%] px-4 py-1.5 rounded font-medium leading-snug whitespace-pre-line ${
                              subtitleBoxStyle === 'box'
                                ? 'bg-[#080808]/90 border border-white/10 text-white shadow-lg'
                                : 'bg-transparent text-white [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_0_2px_rgba(0,0,0,0.95)]'
                            } ${
                              subtitleSize === 'sm'
                                ? 'text-xs sm:text-sm'
                                : subtitleSize === 'lg'
                                  ? 'text-base sm:text-xl'
                                  : 'text-sm sm:text-base'
                            }`}
                          >
                            {cue.text}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Subtitle Track Console */}
                  <div className="px-4 sm:px-6 py-3.5 bg-[#141414] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#B3B3B3] mr-1">
                        <Captions className="w-4 h-4 text-[#8055D9]" />
                        <span>Subtitles</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => setPlayerTrack('OFF')}
                        className={`h-8 px-3 rounded-[3px] text-xs font-semibold cursor-pointer transition-colors ${
                          playerTrack === 'OFF'
                            ? 'bg-[#8055D9] text-white'
                            : 'bg-[#1B1B1B] text-[#B3B3B3] hover:text-white'
                        }`}
                      >
                        OFF
                      </button>

                      {(['TH', 'EN'] as const).map((code) => {
                        const trackCues = parsedTracks[code];
                        const hasCustomTrack = trackCues.length > 0;
                        const listed = activeVideo.subtitles.includes(code) || hasCustomTrack;
                        if (!listed) return null;
                        const active = playerTrack === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setPlayerTrack(code)}
                            className={`h-8 px-3.5 rounded-[3px] text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                              active
                                ? 'bg-[#8055D9] text-white'
                                : 'bg-[#1B1B1B] text-white hover:ring-1 hover:ring-[#8055D9]'
                            }`}
                          >
                            <span>{FANSUB_SUB_LABEL[code]}</span>
                            {hasCustomTrack && (
                              <span className="text-[11px] tabular-nums opacity-80">
                                ({trackCues.length})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#B3B3B3]">
                      {activeTrackCues.length > 0 ? (
                        <>
                          <div className="inline-flex items-center rounded-[3px] bg-[#1B1B1B] p-0.5">
                            {(['box', 'clean'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setSubtitleBoxStyle(st)}
                                className={`px-2.5 py-1 rounded-[2px] text-[11px] font-semibold cursor-pointer ${
                                  subtitleBoxStyle === st
                                    ? 'bg-[#8055D9] text-white'
                                    : 'text-[#B3B3B3] hover:text-white'
                                }`}
                              >
                                {st === 'box' ? 'Backdrop' : 'Shadow'}
                              </button>
                            ))}
                          </div>

                          <div className="inline-flex items-center rounded-[3px] bg-[#1B1B1B] p-0.5">
                            {(['sm', 'md', 'lg'] as const).map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => setSubtitleSize(sz)}
                                className={`px-2 py-1 rounded-[2px] text-[11px] font-semibold uppercase cursor-pointer ${
                                  subtitleSize === sz
                                    ? 'bg-[#8055D9] text-white'
                                    : 'text-[#B3B3B3] hover:text-white'
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={handleDownloadVtt}
                            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[3px] bg-[#1B1B1B] border border-white/10 text-white hover:border-[#8055D9] font-semibold cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-[#8055D9]" />
                            <span>Download .VTT</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-xs">
                          {playerTrack === 'OFF'
                            ? 'Subtitles off'
                            : 'Toggle CC inside the YouTube player bar'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Title, Details & Transcript */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 rounded-[4px] bg-[#141414] border border-white/[0.06] p-6 space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#B3B3B3]">
                      <span className="font-bold uppercase tracking-wider text-white">
                        {activeVideo.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatFansubDate(activeVideo.publishedDate)}</span>
                      {activeVideo.duration && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{activeVideo.duration}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#A78BFA]">
                        {activeVideo.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
                      </span>
                    </div>

                    <h1 className={`${DISPLAY_FONT_CLASS} text-2xl sm:text-3xl font-extrabold text-white leading-tight`}>
                      {activeVideo.title}
                    </h1>

                    {activeVideo.description && (
                      <p className="text-sm sm:text-[15px] leading-relaxed text-[#B3B3B3] whitespace-pre-line">
                        {activeVideo.description}
                      </p>
                    )}

                    {activeVideo.translatorNote && (
                      <p className="pt-3 border-t border-white/[0.06] text-xs text-[#B3B3B3]">
                        <span className="font-semibold text-white">Fansub Credit:</span>{' '}
                        {activeVideo.translatorNote}
                      </p>
                    )}
                  </div>

                  <div className="lg:col-span-5">
                    {activeTrackCues.length > 0 ? (
                      <div className="rounded-[4px] bg-[#141414] border border-white/[0.06] overflow-hidden h-full flex flex-col">
                        <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                            Transcript ({playerTrack})
                          </h2>
                          <span className="text-xs text-[#B3B3B3] tabular-nums">
                            {activeTrackCues.length} lines
                          </span>
                        </div>
                        <div className="max-h-[300px] overflow-y-auto divide-y divide-white/[0.05]">
                          {activeTrackCues.map((cue) => {
                            const isCurrent =
                              playerCurrentTime >= cue.startSec && playerCurrentTime <= cue.endSec;
                            return (
                              <div
                                key={cue.id}
                                className={`px-5 py-2.5 flex items-start gap-3 text-xs ${
                                  isCurrent ? 'bg-[#542D91]/40 text-white font-semibold' : 'text-[#B3B3B3]'
                                }`}
                              >
                                <span className="font-mono tabular-nums shrink-0 text-[#8055D9]">
                                  {formatCueClock(cue.startSec)}
                                </span>
                                <span className="whitespace-pre-line">{cue.text}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-[4px] bg-[#141414] border border-white/[0.06] p-6 space-y-2.5 h-full flex flex-col justify-center">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[#8055D9]">
                          Subtitle Languages
                        </p>
                        <p className="text-base font-bold text-white">
                          {activeVideo.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' & ')}
                        </p>
                        <p className="text-xs sm:text-sm text-[#B3B3B3] leading-relaxed">
                          Captions can be toggled directly via the CC control inside the YouTube player
                          or switched above when synchronized tracks are loaded.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Previous / Next Navigation */}
                {(previousVideo || nextVideo) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {previousVideo ? (
                      <button
                        type="button"
                        onClick={() => handleOpenVideo(previousVideo)}
                        className="group text-left rounded-[4px] bg-[#141414] border border-white/[0.07] hover:border-[#8055D9] p-4 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8055D9]">
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Previous Video</span>
                        </span>
                        <p className="mt-1 text-sm font-semibold text-white group-hover:text-[#A78BFA] line-clamp-1">
                          {previousVideo.title}
                        </p>
                      </button>
                    ) : (
                      <div className="hidden sm:block" />
                    )}

                    {nextVideo ? (
                      <button
                        type="button"
                        onClick={() => handleOpenVideo(nextVideo)}
                        className="group text-right rounded-[4px] bg-[#141414] border border-white/[0.07] hover:border-[#8055D9] p-4 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center justify-end gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8055D9]">
                          <span>Next Video</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                        <p className="mt-1 text-sm font-semibold text-white group-hover:text-[#A78BFA] line-clamp-1">
                          {nextVideo.title}
                        </p>
                      </button>
                    ) : (
                      <div className="hidden sm:block" />
                    )}
                  </div>
                )}

                {/* Related Videos Row */}
                {relatedVideos.length > 0 && (
                  <div className="pt-4 border-t border-white/[0.06] -mx-4 sm:-mx-8">
                    <NetflixRowSlider
                      title="MORE LIKE THIS"
                      videos={relatedVideos}
                      myListIds={myListIds}
                      onPlay={handleOpenVideo}
                      onMoreInfo={setMoreInfoVideo}
                      onToggleMyList={handleToggleMyList}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="py-20 px-6 text-center rounded-[4px] bg-[#141414] border border-white/[0.06] space-y-4">
                <h1 className={`${DISPLAY_FONT_CLASS} text-xl font-bold text-white`}>
                  Video Not Found
                </h1>
                <p className="text-sm text-[#B3B3B3]">
                  The requested FANSUB title could not be found.
                </p>
                <button
                  type="button"
                  onClick={handleBackToLibrary}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-[4px] bg-[#8055D9] hover:bg-[#542D91] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return to Browse</span>
                </button>
              </div>
            )}
          </section>
        ) : (
          /* =================================================================
           * AUTHENTIC NETFLIX STREAMING BROWSE VIEW
           * ================================================================= */
          <>
            {FANSUB_MAINTENANCE_ENABLED && isAdminAuthenticated && (
              <div className="bg-[#141414] border-b border-[#542D91]/50 pt-[68px]">
                <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldCheck className="w-4 h-4 text-[#8055D9] shrink-0" />
                    <p className="text-[#B3B3B3]">
                      <span className="font-semibold text-white">Admin Maintenance Preview:</span>{' '}
                      Public visitors see the Maintenance screen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin?section=fansub')}
                    className="inline-flex items-center gap-1.5 h-7 px-3 rounded-[3px] bg-[#8055D9] hover:bg-[#542D91] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Manage FANSUB</span>
                  </button>
                </div>
              </div>
            )}

            {isBrowseFiltering ? (
              <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-32 pb-16 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.06] pb-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#8055D9]">
                      Explore Titles
                    </p>
                    <h1 className={`${DISPLAY_FONT_CLASS} text-2xl sm:text-3xl font-extrabold text-white`}>
                      {`Results for "${searchQuery.trim()}"`}
                    </h1>
                    <p className="text-xs text-[#B3B3B3] tabular-nums">
                      {filteredVideos.length} {filteredVideos.length === 1 ? 'title' : 'titles'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="h-9 px-4 rounded-[4px] bg-[#1B1B1B] border border-white/10 hover:border-[#8055D9] text-xs font-semibold text-white cursor-pointer"
                  >
                    Back to Home
                  </button>
                </div>

                {filteredVideos.length === 0 ? (
                  <div className="py-16 px-6 text-center rounded-[4px] bg-[#141414] border border-white/[0.06] space-y-3">
                    <p className="text-base font-bold text-white">No matching titles found</p>
                    <p className="text-xs sm:text-sm text-[#B3B3B3]">
                      Try searching another keyword or return to FANSUB Home.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-2 inline-flex items-center justify-center h-10 px-5 rounded-[4px] bg-[#8055D9] hover:bg-[#542D91] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Clear Search
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 py-4">
                    {filteredVideos.map((video) => (
                      <NetflixVideoCard
                        key={video.id}
                        video={video}
                        priority
                        gridMode
                        isInMyList={myListIds.includes(video.id)}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {/* ===========================================================
                 * AUTHENTIC NETFLIX BILLBOARD HERO (76–82% Viewport Height)
                 * =========================================================== */}
                <section className="relative min-h-[72vh] lg:min-h-[82vh] flex items-end sm:items-center overflow-hidden bg-[#080808]">
                  <img
                    src={heroBg.imgSrc}
                    alt={heroVideo?.title || 'PRIZE FOR DICE Featured FANSUB'}
                    loading="eager"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={heroBg.handleError}
                    className="absolute inset-0 w-full h-full object-cover opacity-65 scale-[1.02]"
                  />

                  {/* Strong Netflix Left + Bottom Vignettes */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#080808] via-[#080808]/62 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/25 to-[#080808]/60"
                  />

                  {/* Colorless Transparent Crystal Dice Accent */}
                  <CrystalDiceHeroAccent />

                  <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 sm:px-8 lg:px-12 pt-24 pb-24 sm:pb-32">
                    <div className="max-w-[580px] space-y-4 sm:space-y-5">
                      <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.28em] text-[#E5E5E5]">
                        <span className="text-[#8055D9] mr-1.5">D</span>
                        FANSUB SERIES
                      </p>

                      <h1
                        className={`${DISPLAY_FONT_CLASS} text-3xl sm:text-5xl lg:text-[58px] font-extrabold tracking-tight leading-[1.04] text-white [text-wrap:balance] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]`}
                      >
                        {heroVideo?.title || 'DICE — Exclusive Fan-Subtitled Archive'}
                      </h1>

                      {heroVideo && (
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#E5E5E5]">
                          <span className="text-[#A78BFA] font-bold uppercase">
                            {heroVideo.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatFansubDate(heroVideo.publishedDate)}
                          </span>
                          {heroVideo.duration && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{heroVideo.duration}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{heroVideo.category}</span>
                        </div>
                      )}

                      <p className="text-sm sm:text-base lg:text-[17px] text-[#E5E5E5] leading-snug line-clamp-3 max-w-[48ch] drop-shadow">
                        {heroVideo?.description ||
                          'Celebrate special moments with DICE in this exclusive fan-subtitled content.'}
                      </p>

                      <div className="pt-2 flex flex-wrap items-center gap-3">
                        {heroVideo && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenVideo(heroVideo)}
                              className="inline-flex items-center gap-2.5 min-h-[44px] sm:min-h-[48px] px-7 rounded-[4px] bg-[#8055D9] hover:bg-[#542D91] text-white text-sm font-bold tracking-wide shadow-[0_12px_32px_-8px_rgba(128,85,217,0.75)] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Play className="w-4 h-4 fill-current" />
                              <span>Play</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setMoreInfoVideo(heroVideo)}
                              className="inline-flex items-center gap-2.5 min-h-[44px] sm:min-h-[48px] px-7 rounded-[4px] bg-[#52525B]/75 hover:bg-[#52525B]/55 backdrop-blur-xs text-white text-sm font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Info className="w-4 h-4" />
                              <span>More Info</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Netflix-style Bottom-Right Subtle Format Stamp */}
                  {heroVideo && (
                    <div className="hidden sm:flex items-center gap-2 absolute right-0 bottom-28 lg:bottom-36 z-20 bg-[#141414]/80 border border-white/15 border-r-0 px-4 py-1.5 text-xs font-semibold tracking-wider text-white/90">
                      <span>HD</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#A78BFA]">
                        {heroVideo.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' / ')}
                      </span>
                    </div>
                  )}
                </section>

                {/* ===========================================================
                 * NETFLIX CONTENT ROWS (Tucked cleanly under Hero bottom vignette)
                 * =========================================================== */}
                <div
                  id="collection-rows"
                  className="relative z-20 -mt-16 sm:-mt-20 lg:-mt-24 pb-20 space-y-10 sm:space-y-12"
                >
                  {isLoading && videos.length === 0 ? (
                    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-4">
                      <div className="h-5 w-44 rounded bg-[#1B1B1B] animate-pulse" />
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <div key={i} className="aspect-video rounded-[4px] bg-[#1B1B1B] animate-pulse" />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      <NetflixRowSlider
                        title="TRENDING NOW"
                        videos={contentRows.trending}
                        priority
                        myListIds={myListIds}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />

                      {contentRows.myList.length > 0 && (
                        <NetflixRowSlider
                          id="row-my-list"
                          title="MY LIST"
                          videos={contentRows.myList}
                          myListIds={myListIds}
                          onPlay={handleOpenVideo}
                          onMoreInfo={setMoreInfoVideo}
                          onToggleMyList={handleToggleMyList}
                        />
                      )}

                      <NetflixRowSlider
                        id="latest-releases-row"
                        title="LATEST RELEASES"
                        videos={contentRows.latest}
                        priority
                        myListIds={myListIds}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />

                      <NetflixRowSlider
                        id="row-variety"
                        title="DICE VARIETY SHOW"
                        videos={contentRows.variety}
                        myListIds={myListIds}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />

                      <NetflixRowSlider
                        id="row-bts"
                        title="BEHIND THE SCENES"
                        videos={contentRows.bts}
                        myListIds={myListIds}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />

                      <NetflixRowSlider
                        title="INTERVIEWS & SPECIAL CONTENT"
                        videos={contentRows.interviewsAndSpecial}
                        myListIds={myListIds}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />

                      <NetflixRowSlider
                        title="SHORT CLIPS"
                        videos={contentRows.shortClips}
                        myListIds={myListIds}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />

                      <NetflixRowSlider
                        title="RECOMMENDED FOR YOU"
                        videos={contentRows.recommended}
                        myListIds={myListIds}
                        onPlay={handleOpenVideo}
                        onMoreInfo={setMoreInfoVideo}
                        onToggleMyList={handleToggleMyList}
                      />
                    </>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </main>

      {/* =====================================================================
       * NETFLIX-STYLE MINIMAL DARK FOOTER
       * ===================================================================== */}
      <footer className="relative z-10 bg-[#080808] border-t border-white/[0.06]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#8055D9]/55 to-transparent"
        />
        <div className="max-w-[1000px] mx-auto px-4 sm:px-8 py-12 space-y-6">
          <div>
            <FansubBrandLogo size="md" />
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {socialLinks.map((social) => (
              <a
                key={`${social.label}-${social.url}`}
                href={social.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#E5E5E5] hover:text-[#8055D9] transition-colors whitespace-nowrap"
              >
                <span>{social.label}</span>
                <ArrowUpRight className="w-3 h-3 opacity-70" />
              </a>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#8A8A8A]">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-left hover:underline cursor-pointer"
            >
              PRIZE FOR DICE Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate(FANSUB_BASE_PATH)}
              className="text-left hover:underline cursor-pointer"
            >
              FANSUB Archive
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/about')}
              className="text-left hover:underline cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="text-left hover:underline cursor-pointer"
            >
              Contact
            </button>
          </div>

          <p className="text-[11px] text-[#737373]">
            © {new Date().getFullYear()} PRIZE FOR DICE · FANSUB BY PRIZE FOR DICE · Made with love for DICE.
          </p>
        </div>
      </footer>

      {/* =====================================================================
       * NETFLIX-STYLE "MORE INFO" MODAL (WITH MY LIST & MORE LIKE THIS)
       * ===================================================================== */}
      {moreInfoVideo && (
        <MoreInfoModal
          video={moreInfoVideo}
          allVideos={videos}
          isInMyList={myListIds.includes(moreInfoVideo.id)}
          onClose={() => setMoreInfoVideo(null)}
          onPlay={(target) => handleOpenVideo(target)}
          onToggleMyList={() => handleToggleMyList(moreInfoVideo.id)}
        />
      )}

      {/* =====================================================================
       * ADMIN SIGN-IN MODAL (MAINTENANCE ACCESS)
       * ===================================================================== */}
      {isAdminModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fansub-admin-login-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
          onClick={() => setIsAdminModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[6px] border border-white/10 bg-[#141414] p-6 sm:p-7 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] font-bold tracking-widest uppercase text-[#8055D9]">
                  Administrator Access
                </p>
                <h2
                  id="fansub-admin-login-title"
                  className={`${DISPLAY_FONT_CLASS} text-lg font-bold text-white`}
                >
                  เข้าสู่ระบบแอดมินเพื่อเข้าชม FANSUB
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[4px] bg-[#1B1B1B] border border-white/10 inline-flex items-center justify-center text-[#B3B3B3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(loginError || (adminStatus === 'unauthenticated' && adminAuthError)) && (
              <div className="rounded-[4px] border border-rose-900/50 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-300">
                {loginError || adminAuthError}
              </div>
            )}

            <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#B3B3B3]">
                  อีเมลผู้ดูแลระบบ
                </label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@prizefordice.com"
                  autoComplete="email"
                  className="w-full h-11 px-3.5 rounded-[4px] bg-[#080808] border border-white/10 text-sm text-white focus:outline-none focus:border-[#8055D9]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#B3B3B3]">
                  รหัสผ่าน
                </label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full h-11 pl-3.5 pr-10 rounded-[4px] bg-[#080808] border border-white/10 text-sm text-white focus:outline-none focus:border-[#8055D9]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="w-9 h-9 inline-flex items-center justify-center text-[#B3B3B3] hover:text-white absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdminModalOpen(false)}
                  className="h-10 px-4 rounded-[4px] bg-[#1B1B1B] text-xs font-semibold text-[#B3B3B3] hover:text-white cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={loginSubmitting}
                  className="h-10 px-5 rounded-[4px] bg-[#8055D9] hover:bg-[#542D91] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loginSubmitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบแอดมิน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function MoreInfoModal({
  video,
  allVideos,
  isInMyList,
  onClose,
  onPlay,
  onToggleMyList,
}: {
  video: FansubVideo;
  allVideos: FansubVideo[];
  isInMyList: boolean;
  onClose: () => void;
  onPlay: (target: FansubVideo) => void;
  onToggleMyList: () => void;
}) {
  const { imgSrc, failedAll, handleError } = useResolvedThumbnail(video, 'maxresdefault');

  const moreLikeThis = useMemo(
    () => allVideos.filter((v) => v.id !== video.id).slice(0, 3),
    [allVideos, video.id]
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fansub-more-info-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[850px] rounded-[6px] overflow-hidden bg-[#141414] border border-white/10 shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Cover Stage */}
        <div className="relative aspect-video w-full bg-[#080808]">
          {!failedAll && imgSrc && (
            <img
              src={imgSrc}
              alt={video.title}
              referrerPolicy="no-referrer"
              onError={handleError}
              className="h-full w-full object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/35 to-black/25"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#080808]/85 border border-white/20 text-white hover:border-[#8055D9] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 space-y-4">
            <h2
              id="fansub-more-info-title"
              className={`${DISPLAY_FONT_CLASS} text-xl sm:text-3xl font-extrabold text-white leading-tight max-w-xl`}
            >
              {video.title}
            </h2>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onPlay(video)}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-6 rounded-[4px] bg-[#8055D9] hover:bg-[#542D91] text-white text-xs sm:text-sm font-bold tracking-wide shadow-lg transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play</span>
              </button>

              <button
                type="button"
                onClick={onToggleMyList}
                aria-label={isInMyList ? 'Remove from My List' : 'Add to My List'}
                className={`w-10 h-10 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isInMyList
                    ? 'border-[#8055D9] bg-[#542D91]/50 text-white'
                    : 'border-white/40 bg-[#1B1B1B]/90 text-white hover:border-white'
                }`}
              >
                {isInMyList ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Two-Column Netflix Metadata Layout + More Like This */}
        <div className="p-6 sm:p-8 pt-2 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold">
                <span className="text-[#A78BFA]">
                  {video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
                </span>
                <span className="text-[#B3B3B3] tabular-nums">
                  {formatFansubDate(video.publishedDate)}
                </span>
                {video.duration && (
                  <span className="text-[#B3B3B3] tabular-nums">{video.duration}</span>
                )}
                <span className="border border-white/25 px-1.5 py-0.5 text-[10px] text-[#E5E5E5]">
                  HD
                </span>
              </div>

              {video.description && (
                <p className="text-sm text-[#E5E5E5] leading-relaxed whitespace-pre-line">
                  {video.description}
                </p>
              )}
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="text-[#737373]">
                Category: <span className="text-[#E5E5E5]">{video.category}</span>
              </p>
              <p className="text-[#737373]">
                Subtitles:{' '}
                <span className="text-[#E5E5E5]">
                  {video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(', ')}
                </span>
              </p>
              {video.translatorNote && (
                <p className="text-[#737373]">
                  Credits: <span className="text-[#E5E5E5]">{video.translatorNote}</span>
                </p>
              )}
            </div>
          </div>

          {moreLikeThis.length > 0 && (
            <div className="pt-5 border-t border-white/[0.08] space-y-4">
              <h3 className={`${DISPLAY_FONT_CLASS} text-sm font-bold uppercase tracking-wider text-white`}>
                More Like This
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {moreLikeThis.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPlay(item)}
                    className="group text-left rounded-[4px] overflow-hidden bg-[#1B1B1B] border border-white/[0.06] hover:border-[#8055D9]/70 transition-colors cursor-pointer"
                  >
                    <div className="relative aspect-video bg-[#080808]">
                      <img
                        src={resolveOptimizedImageUrl(
                          item.thumbnailUrl || getYouTubeThumbnailUrl(item.youtubeId, 'hqdefault'),
                          480
                        )}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {item.duration && (
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#080808]/80 text-[10px] text-white tabular-nums">
                          {item.duration}
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-xs font-bold text-white group-hover:text-[#A78BFA] line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#B3B3B3] line-clamp-2">{item.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
