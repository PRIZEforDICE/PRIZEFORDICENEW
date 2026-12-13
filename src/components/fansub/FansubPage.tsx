import {
  ArrowLeft,
  ArrowUpRight,
  Captions,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Play,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Subtitles,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  DEFAULT_FANSUB_VIDEOS,
  FANSUB_CATEGORIES,
  FANSUB_MAINTENANCE_ENABLED,
  FANSUB_SUB_LABEL,
  formatFansubDate,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
} from '../../data/fansubDefaults';
import { siteSettings as defaultSiteSettings } from '../../data/siteSettings';
import { fetchPublicFansubVideos } from '../../services/fansubApi';
import type { SiteSettings } from '../../types/cms';
import type { FansubCategory, FansubSubLang, FansubVideo } from '../../types/fansub';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../../utils/assetUrl';
import { findActiveSubtitleCues, parseSubtitles, toWebVtt } from '../../utils/subtitleParser';

interface FansubPageProps {
  pathname: string;
  settings?: SiteSettings;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

type CategoryFilter = 'ALL' | FansubCategory;
type SubtitleFilter = 'ALL' | FansubSubLang;
type ActivePlayerTrack = 'OFF' | FansubSubLang;
type SubtitleSize = 'sm' | 'md' | 'lg';
type SubtitleBoxStyle = 'box' | 'clean';

const FANSUB_BASE_PATH = '/extension/fansub';

const DISPLAY_FONT_CLASS = "font-['Plus_Jakarta_Sans','IBM_Plex_Sans_Thai',sans-serif]";

function extractFansubSlugFromPath(pathname: string): string | null {
  let raw = '';
  if (pathname.startsWith('/extension/fansub/')) {
    raw = pathname.slice('/extension/fansub/'.length).trim();
  } else if (pathname.startsWith('/fansub/')) {
    raw = pathname.slice('/fansub/'.length).trim();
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

function getTrackSummaryLabel(video: FansubVideo): string {
  const subs = video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ');
  const hasSynced = Boolean(video.subtitleTracks?.th || video.subtitleTracks?.en);
  return hasSynced ? `${subs} · Synced .SRT` : subs;
}

function FansubThumbnail({
  video,
  priority = false,
  variant = 'card',
}: {
  video: FansubVideo;
  priority?: boolean;
  variant?: 'card' | 'featured' | 'spotlight';
}) {
  const ytFallback = useMemo(
    () => getYouTubeThumbnailUrl(video.youtubeId, 'hqdefault'),
    [video.youtubeId]
  );
  const initialSrc = useMemo(() => {
    const raw = (video.thumbnailUrl || '').trim();
    if (!raw) return ytFallback;
    return resolveOptimizedImageUrl(raw, variant === 'card' ? 800 : 1200);
  }, [video.thumbnailUrl, ytFallback, variant]);

  const [imgSrc, setImgSrc] = useState<string>(initialSrc);
  const [failedAll, setFailedAll] = useState(false);

  useEffect(() => {
    setImgSrc(initialSrc);
    setFailedAll(false);
  }, [initialSrc]);

  const handleImgError = () => {
    if (ytFallback && imgSrc !== ytFallback) {
      setImgSrc(ytFallback);
      return;
    }
    setFailedAll(true);
  };

  if (variant === 'featured') {
    return (
      <div className="relative aspect-video lg:aspect-auto lg:h-full lg:min-h-[360px] w-full overflow-hidden rounded-2xl bg-[#121217] border border-[#E4E4EA] dark:border-[#24242D]">
        {!failedAll && imgSrc ? (
          <img
            src={imgSrc}
            alt={video.title}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={handleImgError}
            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center px-8 text-center bg-gradient-to-br from-[#191724] via-[#121217] to-[#0B0B0E] text-white/90">
            <Subtitles className="w-8 h-8 text-[#9D85FF] mb-3" />
            <p className="text-sm font-semibold line-clamp-2 max-w-[34ch]">{video.title}</p>
          </div>
        )}

        {/* Measured cinema scrim ensuring 4.5:1+ white text contrast over any frame */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/35 to-black/10"
        />

        {/* Centered hover play affordance */}
        <div className="absolute top-4 right-4 sm:top-5 sm:right-5">
          <span className="w-11 h-11 rounded-full bg-white/92 text-[#101014] shadow-lg inline-flex items-center justify-center transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 group-hover:bg-[#6D4AFF] group-hover:text-white">
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </span>
        </div>

        {/* Bottom Featured Metadata Overlay — Zero-Pill unboxed typography */}
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 space-y-2 text-left">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-white/80">
            <span className="font-semibold text-[#C8BAFF]">Featured Screening</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-white">{video.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatFansubDate(video.publishedDate)}</span>
            {video.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{video.duration}</span>
              </>
            )}
          </div>
          <h2
            className={`${DISPLAY_FONT_CLASS} text-lg sm:text-2xl font-bold leading-snug text-white line-clamp-2 max-w-2xl`}
          >
            {video.title}
          </h2>
          <p className="text-xs font-medium text-white/75 tracking-wide">
            {getTrackSummaryLabel(video)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden bg-[#F2F2F6] dark:bg-[#16161C] ${
        variant === 'spotlight'
          ? 'h-full min-h-[240px]'
          : 'rounded-xl border border-[#E6E6EB] dark:border-[#24242C]'
      }`}
    >
      {!failedAll && imgSrc ? (
        <img
          src={imgSrc}
          alt={video.title}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={handleImgError}
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center px-6 text-center bg-[#18181D] text-white/90">
          <Subtitles className="w-6 h-6 text-[#8B6EFF] mb-2" />
          <p className="text-xs font-medium line-clamp-2 max-w-[26ch]">{video.title}</p>
        </div>
      )}

      {/* Subtle hover scrim + play button */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-80 group-hover:bg-black/30 transition-colors duration-200 flex items-center justify-center"
      >
        <span className="w-11 h-11 rounded-full bg-white/95 text-[#101014] shadow-md flex items-center justify-center opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]">
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </span>
      </div>

      {/* Quiet bottom-right duration timestamp */}
      {video.duration && (
        <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/78 text-white text-[11px] font-medium tabular-nums tracking-tight">
          {video.duration}
        </span>
      )}
    </div>
  );
}

export function FansubPage({
  pathname,
  settings = defaultSiteSettings,
  isDark,
  onToggleTheme,
  onNavigate,
}: FansubPageProps) {
  const {
    status: adminStatus,
    adminUser,
    accessToken,
    errorMessage: adminAuthError,
    serverConfigured,
    signIn,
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
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('ALL');
  const [selectedSubtitle, setSelectedSubtitle] = useState<SubtitleFilter>('ALL');
  const [showAboutPanel, setShowAboutPanel] = useState(false);

  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const aboutSectionRef = useRef<HTMLElement | null>(null);
  const librarySectionRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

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
    if (!isAdminModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAdminModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdminModalOpen]);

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

  const activeVideo = useMemo(() => {
    if (!activeSlug) return null;
    return (
      videos.find(
        (v) =>
          v.slug === activeSlug ||
          v.id === activeSlug ||
          encodeURIComponent(v.slug) === activeSlug
      ) ?? null
    );
  }, [activeSlug, videos]);

  const featuredVideo = videos[0] ?? null;

  const syncedTrackVideoCount = useMemo(
    () => videos.filter((v) => Boolean(v.subtitleTracks?.th || v.subtitleTracks?.en)).length,
    [videos]
  );

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((video) => {
      if (selectedCategory !== 'ALL' && video.category !== selectedCategory) return false;
      if (selectedSubtitle !== 'ALL' && !video.subtitles.includes(selectedSubtitle)) return false;
      if (q) {
        const haystack = [
          video.title,
          video.description,
          video.category,
          video.translatorNote || '',
          video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [videos, searchQuery, selectedCategory, selectedSubtitle]);

  const relatedVideos = useMemo(() => {
    if (!activeVideo) return [];
    const sameCategory = videos.filter(
      (v) => v.id !== activeVideo.id && v.category === activeVideo.category
    );
    const others = videos.filter(
      (v) => v.id !== activeVideo.id && v.category !== activeVideo.category
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [activeVideo, videos]);

  const handleOpenVideo = useCallback(
    (video: FansubVideo) => {
      setShowAboutPanel(false);
      onNavigate(`${FANSUB_BASE_PATH}/${encodeURIComponent(video.slug || video.id)}`);
    },
    [onNavigate]
  );

  const handleBackToLibrary = useCallback(() => {
    onNavigate(FANSUB_BASE_PATH);
  }, [onNavigate]);

  const handleScrollToLibrary = useCallback(() => {
    librarySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleOpenAbout = useCallback(() => {
    if (activeSlug) {
      setShowAboutPanel(true);
      onNavigate(FANSUB_BASE_PATH);
      window.setTimeout(() => {
        aboutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return;
    }
    setShowAboutPanel((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => {
          aboutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
      return next;
    });
  }, [activeSlug, onNavigate]);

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
      // Ignore cross-origin postMessage timing errors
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

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedSubtitle('ALL');
  }, []);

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

  const logoSrc = resolveAppAssetUrl(
    settings.websiteLogo || '/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png'
  );

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0A0A0D] text-[#101014] dark:text-[#F5F5F8] transition-colors duration-200">
      {/* Strict 3-Zone Top Bar (Brand Wordmark · Clean Underline Nav Links · Single Utility Zone) */}
      <header className="sticky top-0 z-40 border-b border-[#E6E6EB] dark:border-[#202028] bg-white/94 dark:bg-[#0A0A0D]/94 backdrop-blur-md">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setShowAboutPanel(false);
              onNavigate(FANSUB_BASE_PATH);
            }}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF] rounded-lg"
          >
            {logoSrc && (
              <img
                src={logoSrc}
                alt="PRIZE FOR DICE"
                referrerPolicy="no-referrer"
                className="h-6 sm:h-7 w-auto object-contain dark:invert"
              />
            )}
            <span
              className={`${DISPLAY_FONT_CLASS} text-sm sm:text-[15px] font-bold tracking-tight text-[#101014] dark:text-[#F5F5F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#A992FF] transition-colors whitespace-nowrap shrink-0`}
            >
              PRIZE FOR DICE
            </span>
          </button>

          {/* Zone 2: Clean Typographic Nav Links with Underline Indicators */}
          <nav
            aria-label="FANSUB Navigation"
            className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar h-full"
          >
            <button
              type="button"
              onClick={() => {
                setShowAboutPanel(false);
                onNavigate(FANSUB_BASE_PATH);
              }}
              className={`relative inline-flex items-center h-full text-xs font-semibold tracking-[0.06em] uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none ${
                !showAboutPanel
                  ? 'text-[#101014] dark:text-white'
                  : 'text-[#646470] dark:text-[#9A9AA6] hover:text-[#101014] dark:hover:text-white'
              }`}
            >
              <span>FANSUB</span>
              {!showAboutPanel && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#6D4AFF] dark:bg-[#9D85FF]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/extension')}
              className="relative inline-flex items-center h-full text-xs font-semibold tracking-[0.06em] uppercase whitespace-nowrap shrink-0 text-[#646470] dark:text-[#9A9AA6] hover:text-[#101014] dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none"
            >
              <span>EXTENSION</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="relative inline-flex items-center h-full text-xs font-semibold tracking-[0.06em] uppercase whitespace-nowrap shrink-0 text-[#646470] dark:text-[#9A9AA6] hover:text-[#101014] dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none"
            >
              <span>HOME</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAbout}
              aria-expanded={showAboutPanel}
              className={`relative inline-flex items-center h-full text-xs font-semibold tracking-[0.06em] uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none ${
                showAboutPanel
                  ? 'text-[#101014] dark:text-white'
                  : 'text-[#646470] dark:text-[#9A9AA6] hover:text-[#101014] dark:hover:text-white'
              }`}
            >
              <span>ABOUT</span>
              {showAboutPanel && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#6D4AFF] dark:bg-[#9D85FF]" />
              )}
            </button>
          </nav>

          {/* Zone 3: Single Utility / Action Group */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isAdminAuthenticated && (
              <button
                type="button"
                onClick={() => onNavigate('/admin?section=fansub')}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#101014] dark:bg-white text-white dark:text-[#101014] text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#6D4AFF] dark:hover:bg-[#6D4AFF] dark:hover:text-white transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Manage</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-10 h-10 rounded-lg border border-[#E6E6EB] dark:border-[#24242C] inline-flex items-center justify-center text-[#5C5C66] dark:text-[#A1A1AA] hover:text-[#101014] dark:hover:text-white hover:border-[#B9B9C6] dark:hover:border-[#3A3A46] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
        {FANSUB_MAINTENANCE_ENABLED && isAdminAuthenticated && (
          <div className="mt-5 rounded-xl border border-[#DFD6FF] dark:border-[#362C5B] bg-[#F8F5FF] dark:bg-[#161224] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-[#6D4AFF] dark:text-[#A992FF] shrink-0 mt-0.5 sm:mt-0" />
              <p className="text-[#3C2E7A] dark:text-[#DDD5FF] leading-relaxed">
                <span className="font-bold">โหมดปิดปรับปรุง (Admin Only):</span>{' '}
                หน้า FANSUB กำลังปิดปรับปรุงสำหรับผู้เข้าชมทั่วไป เฉพาะแอดมินเท่านั้นที่สามารถเข้าดูหน้านี้ได้
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/admin?section=fansub')}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#6D4AFF] text-white text-xs font-semibold hover:bg-[#5B38EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>จัดการ FANSUB</span>
            </button>
          </div>
        )}

        {FANSUB_MAINTENANCE_ENABLED && adminStatus === 'loading' ? (
          <section
            aria-label="Verifying admin access"
            className="py-24 flex flex-col items-center justify-center text-center gap-4"
          >
            <div className="w-9 h-9 rounded-full border-2 border-[#E6E6EB] dark:border-[#24242C] border-t-[#6D4AFF] animate-spin" />
            <p className="text-xs font-medium text-[#646470] dark:text-[#9A9AA6]">
              กำลังตรวจสอบสิทธิ์การเข้าถึง...
            </p>
          </section>
        ) : isRestrictedByMaintenance ? (
          <section
            aria-label="FANSUB Under Maintenance"
            className="py-12 sm:py-20"
          >
            <div className="max-w-3xl mx-auto rounded-2xl border border-[#E6E6EB] dark:border-[#24242C] bg-[#FAFAFC] dark:bg-[#111116] p-7 sm:p-12 space-y-7">
              <div className="flex items-center justify-between gap-4 border-b border-[#E6E6EB] dark:border-[#202028] pb-5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.12em] uppercase text-[#6D4AFF] dark:text-[#A992FF]">
                  <Wrench className="w-4 h-4" />
                  <span>FANSUB · UNDER MAINTENANCE</span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52525E] dark:text-[#A4A4B0]">
                  <Lock className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#A992FF]" />
                  <span>Admin Only</span>
                </span>
              </div>

              <div className="space-y-3">
                <h1
                  className={`${DISPLAY_FONT_CLASS} text-2xl sm:text-4xl font-extrabold tracking-tight text-[#101014] dark:text-[#F5F5F8] leading-tight`}
                >
                  หน้า FANSUB ปิดปรับปรุงชั่วคราว
                </h1>
                <p className="text-sm sm:text-base font-medium text-[#4A4A54] dark:text-[#C4C4D0]">
                  Temporarily closed for maintenance — Administrators only.
                </p>
                <p className="text-sm leading-relaxed text-[#646470] dark:text-[#9A9AA6] max-w-[60ch]">
                  ขณะนี้ระบบคลังวิดีโอ FANSUB อยู่ระหว่างปิดปรับปรุงและจัดเตรียมคำบรรยายเพิ่มเติม จึงเปิดให้เฉพาะผู้ดูแลระบบ (Admin) เข้าชมและตรวจสอบได้เท่านั้น ขออภัยในความไม่สะดวกด้วยครับ
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/extension')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#101014] dark:bg-white text-white dark:text-[#101014] hover:bg-[#6D4AFF] dark:hover:bg-[#6D4AFF] dark:hover:text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>กลับหน้า Extension</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl border border-[#DCDCE4] dark:border-[#2A2A34] bg-white dark:bg-[#16161D] hover:border-[#6D4AFF] text-xs sm:text-sm font-semibold text-[#101014] dark:text-[#F5F5F8] transition-colors cursor-pointer"
                >
                  <span>กลับหน้าหลัก</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLoginError(null);
                    setIsAdminModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl border border-[#DFD6FF] dark:border-[#362C5B] bg-[#F8F5FF] dark:bg-[#191529] hover:border-[#6D4AFF] text-xs sm:text-sm font-semibold text-[#5A3AE8] dark:text-[#C8BAFF] transition-colors cursor-pointer sm:ml-auto"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>เข้าสู่ระบบแอดมิน</span>
                </button>
              </div>
            </div>
          </section>
        ) : activeSlug ? (
          /* =================================================================
           * THEATER VIDEO PLAYER VIEW (/extension/fansub/:idOrSlug)
           * ================================================================= */
          <section className="py-7 sm:py-10 space-y-10">
            {/* Breadcrumb Navigation Row */}
            <div className="flex items-center justify-between gap-4 border-b border-[#E6E6EB] dark:border-[#202028] pb-4">
              <button
                type="button"
                onClick={handleBackToLibrary}
                className="inline-flex items-center gap-2 min-h-[40px] text-xs sm:text-sm font-semibold text-[#52525E] dark:text-[#B0B0BC] hover:text-[#6D4AFF] dark:hover:text-[#A992FF] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Video Library</span>
              </button>

              {activeVideo && (
                <a
                  href={activeVideo.youtubeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-semibold text-[#6D4AFF] dark:text-[#A992FF] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Watch on YouTube</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {activeVideo ? (
              <div className="space-y-8">
                {/* Cinema Screening Stage */}
                <div className="rounded-2xl overflow-hidden bg-[#0E0E13] border border-[#E6E6EB] dark:border-[#262630] shadow-[0_24px_60px_-24px_rgba(16,16,20,0.28)]">
                  <div className="relative w-full aspect-video bg-black">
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

                    {/* Live Synced SRT/VTT Overlay safely above YouTube bar */}
                    {playerTrack !== 'OFF' && activeSubtitleLines.length > 0 && (
                      <div
                        aria-live="polite"
                        className="pointer-events-none absolute inset-x-4 bottom-12 sm:bottom-14 flex flex-col items-center justify-end text-center gap-1.5"
                      >
                        {activeSubtitleLines.map((cue) => (
                          <div
                            key={cue.id}
                            className={`max-w-[92%] sm:max-w-[78%] px-4 py-1.5 rounded-lg font-medium leading-snug whitespace-pre-line ${
                              subtitleBoxStyle === 'box'
                                ? 'bg-black/84 text-white shadow-lg backdrop-blur-xs'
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

                  {/* Theater Subtitle Console Strip */}
                  <div className="px-4 sm:px-6 py-3.5 bg-[#F8F8FA] dark:bg-[#131318] border-t border-[#E6E6EB] dark:border-[#22222A] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52525E] dark:text-[#A4A4B0] mr-1 whitespace-nowrap">
                        <Captions className="w-4 h-4 text-[#6D4AFF] dark:text-[#A992FF]" />
                        <span>Subtitles</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => setPlayerTrack('OFF')}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          playerTrack === 'OFF'
                            ? 'bg-[#101014] dark:bg-white text-white dark:text-[#101014]'
                            : 'bg-white dark:bg-[#1B1B22] border border-[#E2E2E8] dark:border-[#2C2C36] text-[#646470] dark:text-[#9A9AA6] hover:text-[#101014] dark:hover:text-white'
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
                            className={`h-8 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                              active
                                ? 'bg-[#6D4AFF] text-white'
                                : 'bg-white dark:bg-[#1B1B22] border border-[#E2E2E8] dark:border-[#2C2C36] text-[#3F3F48] dark:text-[#CFCFD9] hover:border-[#6D4AFF]'
                            }`}
                          >
                            <span>{FANSUB_SUB_LABEL[code]}</span>
                            {hasCustomTrack && (
                              <span
                                className={`text-[11px] tabular-nums ${
                                  active ? 'text-white/85' : 'text-[#6D4AFF] dark:text-[#A992FF]'
                                }`}
                              >
                                ({trackCues.length})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#646470] dark:text-[#9A9AA6]">
                      {activeTrackCues.length > 0 ? (
                        <>
                          <div className="inline-flex items-center rounded-lg border border-[#E2E2E8] dark:border-[#2C2C36] bg-white dark:bg-[#1B1B22] p-0.5">
                            {(['box', 'clean'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setSubtitleBoxStyle(st)}
                                className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize cursor-pointer whitespace-nowrap ${
                                  subtitleBoxStyle === st
                                    ? 'bg-[#6D4AFF] text-white'
                                    : 'text-[#646470] dark:text-[#9A9AA6]'
                                }`}
                              >
                                {st === 'box' ? 'Backdrop' : 'Shadow'}
                              </button>
                            ))}
                          </div>

                          <div className="inline-flex items-center rounded-lg border border-[#E2E2E8] dark:border-[#2C2C36] bg-white dark:bg-[#1B1B22] p-0.5">
                            {(['sm', 'md', 'lg'] as const).map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => setSubtitleSize(sz)}
                                className={`px-2 py-1 rounded-md text-[11px] font-semibold uppercase cursor-pointer whitespace-nowrap ${
                                  subtitleSize === sz
                                    ? 'bg-[#101014] dark:bg-white text-white dark:text-[#101014]'
                                    : 'text-[#646470] dark:text-[#9A9AA6]'
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={handleDownloadVtt}
                            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#E2E2E8] dark:border-[#2C2C36] bg-white dark:bg-[#1B1B22] text-[#101014] dark:text-[#F5F5F8] hover:border-[#6D4AFF] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download .VTT</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-xs">
                          {playerTrack === 'OFF'
                            ? 'Subtitles hidden'
                            : 'กำลังใช้คำบรรยายจาก YouTube — กดปุ่ม CC มุมขวาล่างของวิดีโอ'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Video Info & Interactive Transcript */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-[#E6E6EB] dark:border-[#202028]">
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#646470] dark:text-[#9A9AA6]">
                      <span className="font-semibold text-[#101014] dark:text-[#F5F5F8]">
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
                      <span className="font-semibold text-[#6D4AFF] dark:text-[#A992FF]">
                        {activeVideo.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
                      </span>
                    </div>

                    <h1
                      className={`${DISPLAY_FONT_CLASS} text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-[#101014] dark:text-[#F5F5F8] max-w-3xl`}
                    >
                      {activeVideo.title}
                    </h1>

                    {activeVideo.description && (
                      <p className="text-[15px] leading-relaxed text-[#4A4A54] dark:text-[#B8B8C4] whitespace-pre-line max-w-[68ch]">
                        {activeVideo.description}
                      </p>
                    )}

                    {/* Clean Horizontal Technical Credits */}
                    <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#E6E6EB] dark:border-[#202028]">
                      <div>
                        <p className="text-xs font-medium text-[#727280] dark:text-[#8E8E9B]">
                          Subtitles Available
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#101014] dark:text-[#F5F5F8]">
                          {activeVideo.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' / ')}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#727280] dark:text-[#8E8E9B]">
                          Category
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#101014] dark:text-[#F5F5F8]">
                          {activeVideo.category}
                        </p>
                      </div>
                      {activeVideo.translatorNote && (
                        <div>
                          <p className="text-xs font-medium text-[#727280] dark:text-[#8E8E9B]">
                            Fansub Credit
                          </p>
                          <p className="mt-1 text-xs sm:text-sm text-[#4A4A54] dark:text-[#B8B8C4] leading-snug">
                            {activeVideo.translatorNote}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Interactive Transcript Panel (if .SRT / .VTT uploaded) or Screening Info */}
                  <div className="lg:col-span-5">
                    {activeTrackCues.length > 0 ? (
                      <div className="rounded-2xl border border-[#E6E6EB] dark:border-[#24242C] bg-[#FAFAFC] dark:bg-[#121217] overflow-hidden">
                        <div className="px-4 py-3 border-b border-[#E6E6EB] dark:border-[#22222A] flex items-center justify-between gap-2">
                          <h2 className="text-xs font-bold tracking-wide text-[#101014] dark:text-[#F5F5F8]">
                            Subtitle Transcript ({playerTrack})
                          </h2>
                          <span className="text-xs font-medium text-[#646470] dark:text-[#9A9AA6] tabular-nums">
                            {activeTrackCues.length} lines
                          </span>
                        </div>
                        <div className="max-h-[300px] overflow-y-auto divide-y divide-[#ECECF1] dark:divide-[#1F1F27]">
                          {activeTrackCues.map((cue) => {
                            const isCurrent =
                              playerCurrentTime >= cue.startSec && playerCurrentTime <= cue.endSec;
                            return (
                              <div
                                key={cue.id}
                                className={`px-4 py-2.5 flex items-start gap-3 text-xs leading-relaxed transition-colors ${
                                  isCurrent
                                    ? 'bg-[#F3EFFF] dark:bg-[#1E1933] text-[#101014] dark:text-white font-semibold'
                                    : 'text-[#4A4A54] dark:text-[#B4B4C0]'
                                }`}
                              >
                                <span
                                  className={`font-mono tabular-nums shrink-0 pt-0.5 ${
                                    isCurrent
                                      ? 'text-[#6D4AFF] dark:text-[#A992FF]'
                                      : 'text-[#828290] dark:text-[#787886]'
                                  }`}
                                >
                                  {formatCueClock(cue.startSec)}
                                </span>
                                <span className="whitespace-pre-line">{cue.text}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#E6E6EB] dark:border-[#24242C] bg-[#FAFAFC] dark:bg-[#121217] p-6 space-y-3">
                        <p className="text-xs font-semibold text-[#6D4AFF] dark:text-[#A992FF]">
                          Viewing Guide
                        </p>
                        <h2 className="text-base font-bold text-[#101014] dark:text-[#F5F5F8]">
                          About This Video’s Subtitles
                        </h2>
                        <p className="text-xs sm:text-sm leading-relaxed text-[#52525E] dark:text-[#A4A4B0]">
                          วิดีโอนี้รองรับคำบรรยายภาษา {activeVideo.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' และ ')} คุณสามารถเปิดหรือปิดคำบรรยายได้จากปุ่ม CC ในแถบเครื่องเล่น YouTube หรือชมคำบรรยายที่ฝังมากับคลิปได้ทันที
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Up Next / More Subtitled Videos */}
                {relatedVideos.length > 0 && (
                  <div className="space-y-6 pt-2">
                    <div className="flex items-center justify-between gap-4">
                      <h2
                        className={`${DISPLAY_FONT_CLASS} text-lg sm:text-xl font-bold tracking-tight text-[#101014] dark:text-[#F5F5F8]`}
                      >
                        More Subtitled Videos
                      </h2>
                      <button
                        type="button"
                        onClick={handleBackToLibrary}
                        className="text-xs font-semibold text-[#6D4AFF] dark:text-[#A992FF] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        View all videos
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9">
                      {relatedVideos.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleOpenVideo(item)}
                          className="group text-left space-y-3.5 cursor-pointer focus-visible:outline-none"
                        >
                          <FansubThumbnail video={item} />
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#646470] dark:text-[#8E8E9B]">
                              <span className="truncate">
                                <span className="font-semibold text-[#101014] dark:text-[#E5E5EA]">
                                  {item.category}
                                </span>{' '}
                                · <span className="tabular-nums">{formatFansubDate(item.publishedDate)}</span>
                              </span>
                              <span className="shrink-0 font-semibold text-[#6D4AFF] dark:text-[#A992FF]">
                                {item.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
                              </span>
                            </div>
                            <h3 className="text-[15px] font-semibold leading-snug text-[#101014] dark:text-[#F5F5F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#A992FF] transition-colors line-clamp-2">
                              {item.title}
                            </h3>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Not Found State */
              <div className="py-20 text-center space-y-4 border border-[#E6E6EB] dark:border-[#24242C] rounded-2xl bg-[#FAFAFC] dark:bg-[#121217]">
                <h1 className={`${DISPLAY_FONT_CLASS} text-xl font-bold text-[#101014] dark:text-[#F5F5F8]`}>
                  Video Not Found
                </h1>
                <p className="text-sm text-[#646470] dark:text-[#9A9AA6] max-w-md mx-auto">
                  The requested video could not be found or is no longer published.
                </p>
                <button
                  type="button"
                  onClick={handleBackToLibrary}
                  className="inline-flex items-center gap-2 min-h-[40px] px-5 rounded-xl bg-[#101014] dark:bg-white text-white dark:text-[#101014] text-xs font-semibold cursor-pointer hover:bg-[#6D4AFF] dark:hover:bg-[#6D4AFF] dark:hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return to Video Library</span>
                </button>
              </div>
            )}
          </section>
        ) : (
          /* =================================================================
           * VIDEO LIBRARY ARCHIVE VIEW (/extension/fansub)
           * ================================================================= */
          <>
            {/* Cinema-Editorial Split Hero */}
            <section className="pt-8 sm:pt-12 pb-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                {/* Left Column: Oversized Typographic Editorial Anchor */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-1">
                  <div className="space-y-4">
                    <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#6D4AFF] dark:text-[#A992FF]">
                      Subtitles by PRIZE FOR DICE
                    </p>
                    <h1
                      className={`${DISPLAY_FONT_CLASS} text-[clamp(3.25rem,6vw,5rem)] font-extrabold tracking-[-0.04em] leading-[0.92] text-[#101014] dark:text-[#F5F5F8]`}
                    >
                      FANSUB
                    </h1>
                    <p className="text-base sm:text-lg text-[#4A4A54] dark:text-[#B4B4C0] font-normal leading-relaxed max-w-[38ch]">
                      Enjoy PRIZE FOR DICE contents with subtitles.
                    </p>
                    <p className="text-xs sm:text-sm text-[#646470] dark:text-[#9A9AA6] leading-relaxed max-w-[44ch]">
                      คลังวิดีโอแฟนซับของวง DICE พร้อมคำบรรยายภาษาไทยและภาษาอังกฤษ จัดทำและรวบรวมเพื่อแฟนคลับ PRIZE ทุกคน
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {featuredVideo && (
                      <button
                        type="button"
                        onClick={() => handleOpenVideo(featuredVideo)}
                        className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl bg-[#101014] dark:bg-white text-white dark:text-[#101014] hover:bg-[#6D4AFF] dark:hover:bg-[#6D4AFF] dark:hover:text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Watch Featured Video</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleScrollToLibrary}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl border border-[#DCDCE4] dark:border-[#2A2A34] bg-white dark:bg-[#14141A] hover:border-[#6D4AFF] text-xs sm:text-sm font-semibold text-[#101014] dark:text-[#F5F5F8] whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer"
                    >
                      <span>Browse Library</span>
                      <ChevronRight className="w-4 h-4 text-[#6D4AFF] dark:text-[#A992FF]" />
                    </button>
                  </div>
                </div>

                {/* Right Column: Featured Screening Showcase */}
                <div className="lg:col-span-7 flex">
                  {featuredVideo ? (
                    <button
                      type="button"
                      onClick={() => handleOpenVideo(featuredVideo)}
                      className="group w-full cursor-pointer focus-visible:outline-none"
                    >
                      <FansubThumbnail video={featuredVideo} variant="featured" priority />
                    </button>
                  ) : (
                    <div className="w-full aspect-video lg:aspect-auto lg:min-h-[360px] rounded-2xl border border-[#E6E6EB] dark:border-[#24242C] bg-[#F6F6F9] dark:bg-[#121217] flex flex-col items-center justify-center p-8 text-center">
                      <Subtitles className="w-8 h-8 text-[#6D4AFF] dark:text-[#A992FF] mb-3" />
                      <p className="text-sm font-semibold text-[#101014] dark:text-[#F5F5F8]">
                        FANSUB Archive Ready
                      </p>
                      <p className="text-xs text-[#646470] dark:text-[#9A9AA6] mt-1">
                        New subtitled DICE videos will appear here once published.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Full-Width 4-Column Archive Index Strip (No pills, strict hairline dividers) */}
              <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-y border-[#E6E6EB] dark:border-[#202028] divide-y sm:divide-y-0 sm:divide-x divide-[#E6E6EB] dark:divide-[#202028]">
                <div className="py-4 sm:px-5 first:pl-0">
                  <p className="text-xs font-medium text-[#727280] dark:text-[#8E8E9B]">
                    Video Library
                  </p>
                  <p className="mt-1 text-base font-bold text-[#101014] dark:text-[#F5F5F8] tabular-nums">
                    {videos.length} {videos.length === 1 ? 'Video' : 'Videos'}
                  </p>
                </div>
                <div className="py-4 sm:px-5">
                  <p className="text-xs font-medium text-[#727280] dark:text-[#8E8E9B]">
                    Subtitle Languages
                  </p>
                  <p className="mt-1 text-base font-bold text-[#101014] dark:text-[#F5F5F8]">
                    THAI SUB · ENG SUB
                  </p>
                </div>
                <div className="py-4 sm:px-5">
                  <p className="text-xs font-medium text-[#727280] dark:text-[#8E8E9B]">
                    Content Scope
                  </p>
                  <p className="mt-1 text-base font-bold text-[#101014] dark:text-[#F5F5F8]">
                    Live · Variety · BTS · Special
                  </p>
                </div>
                <div className="py-4 sm:px-5 lg:pr-0">
                  <p className="text-xs font-medium text-[#727280] dark:text-[#8E8E9B]">
                    Synced Caption Files
                  </p>
                  <p className="mt-1 text-base font-bold text-[#101014] dark:text-[#F5F5F8] tabular-nums">
                    {syncedTrackVideoCount > 0
                      ? `${syncedTrackVideoCount} Custom .SRT / .VTT`
                      : 'YouTube CC & .SRT/.VTT'}
                  </p>
                </div>
              </div>
            </section>

            {/* Collapsible About Panel (toggled from ABOUT menu link) */}
            {showAboutPanel && (
              <section
                ref={aboutSectionRef}
                aria-label="About FANSUB by PRIZE FOR DICE"
                className="py-8 mb-4 border-b border-[#E6E6EB] dark:border-[#202028]"
              >
                <div className="flex items-start justify-between gap-6">
                  <div className="space-y-3 max-w-2xl">
                    <p className="text-xs font-semibold tracking-[0.1em] uppercase text-[#6D4AFF] dark:text-[#A992FF]">
                      About This Archive
                    </p>
                    <h2
                      className={`${DISPLAY_FONT_CLASS} text-xl sm:text-2xl font-bold tracking-tight text-[#101014] dark:text-[#F5F5F8]`}
                    >
                      FANSUB BY PRIZE FOR DICE
                    </h2>
                    <p className="text-sm leading-relaxed text-[#52525E] dark:text-[#A4A4B0]">
                      พื้นที่รวบรวมวิดีโอแฟนซับของวง DICE (SONRAY MUSIC) พร้อมคำบรรยายภาษาไทย (THAI SUB)
                      และภาษาอังกฤษ (ENG SUB) จัดทำขึ้นโดยทีมแฟนคลับ PRIZE FOR DICE
                      เพื่อให้ทั้งแฟนคลับชาวไทยและแฟนคลับต่างประเทศสามารถรับชมคอนเทนต์ของน้องไดซ์ได้อย่างเข้าถึงและสนุกยิ่งขึ้น
                    </p>
                    <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => onNavigate('/about')}
                        className="inline-flex items-center gap-1 text-[#6D4AFF] dark:text-[#A992FF] hover:underline cursor-pointer"
                      >
                        <span>About PRIZE FOR DICE</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href="https://www.youtube.com/@DICE.SONRAY"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#52525E] dark:text-[#A4A4B0] hover:text-[#101014] dark:hover:text-white"
                      >
                        <span>Official YouTube @DICE.SONRAY</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAboutPanel(false)}
                    aria-label="Close About section"
                    className="w-9 h-9 rounded-lg border border-[#E6E6EB] dark:border-[#24242C] inline-flex items-center justify-center text-[#646470] hover:text-[#101014] dark:hover:text-white shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

            {/* Search & Filter Controls */}
            <section
              ref={librarySectionRef}
              aria-label="Search and filter videos"
              className="py-5 space-y-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Search Input */}
                <div className="relative w-full lg:max-w-md">
                  <Search className="w-4 h-4 text-[#828290] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search DICE subtitled videos..."
                    aria-label="Search DICE subtitled videos"
                    className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#F6F6F9] dark:bg-[#14141A] border border-[#E6E6EB] dark:border-[#24242C] text-sm text-[#101014] dark:text-[#F5F5F8] placeholder:text-[#828290] focus:outline-none focus:border-[#6D4AFF] dark:focus:border-[#9D85FF] transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[#828290] hover:text-[#101014] dark:hover:text-white absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Subtitle Language Segmented Controls */}
                <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
                  <span className="text-xs font-semibold text-[#646470] dark:text-[#9A9AA6]">
                    Subtitle
                  </span>
                  <div
                    role="group"
                    aria-label="Filter by subtitle language"
                    className="inline-flex items-center p-1 rounded-xl bg-[#F4F4F7] dark:bg-[#15151B] border border-[#E6E6EB] dark:border-[#24242C]"
                  >
                    {(
                      [
                        { id: 'ALL', label: 'ALL' },
                        { id: 'TH', label: 'THAI SUB' },
                        { id: 'EN', label: 'ENG SUB' },
                      ] as const
                    ).map((opt) => {
                      const active = selectedSubtitle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedSubtitle(opt.id)}
                          className={`h-8 px-3.5 rounded-lg text-xs font-semibold tracking-[0.03em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#101014] dark:bg-white text-white dark:text-[#101014]'
                              : 'text-[#646470] dark:text-[#9A9AA6] hover:text-[#101014] dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Content Category Tabs + Result Counter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div
                  role="tablist"
                  aria-label="Filter by content category"
                  className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar"
                >
                  {(['ALL', ...FANSUB_CATEGORIES] as const).map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedCategory(cat)}
                        className={`h-9 px-4 rounded-xl text-xs font-semibold tracking-[0.03em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#6D4AFF] text-white'
                            : 'bg-[#F4F4F7] dark:bg-[#15151B] text-[#52525E] dark:text-[#A4A4B0] hover:text-[#101014] dark:hover:text-white hover:bg-[#EAEAF0] dark:hover:bg-[#1E1E26]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs font-medium text-[#646470] dark:text-[#9A9AA6] tabular-nums whitespace-nowrap">
                  Showing {filteredVideos.length} of {videos.length} videos
                </p>
              </div>
            </section>

            {/* Video Library Showcase */}
            <section aria-label="Video Library" className="pt-2 pb-16">
              {isLoading && videos.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
                  {[0, 1, 2].map((skeleton) => (
                    <div key={skeleton} className="space-y-3 animate-pulse">
                      <div className="aspect-video w-full rounded-xl bg-[#F2F2F6] dark:bg-[#18181E]" />
                      <div className="h-3 w-1/2 rounded bg-[#F2F2F6] dark:bg-[#18181E]" />
                      <div className="h-4 w-11/12 rounded bg-[#F2F2F6] dark:bg-[#18181E]" />
                    </div>
                  ))}
                </div>
              ) : filteredVideos.length === 0 ? (
                <div className="py-16 px-6 text-center rounded-2xl border border-[#E6E6EB] dark:border-[#24242C] bg-[#FAFAFC] dark:bg-[#121217] space-y-3">
                  <p className="text-base font-semibold text-[#101014] dark:text-[#F5F5F8]">
                    No matching subtitled videos found
                  </p>
                  <p className="text-xs sm:text-sm text-[#646470] dark:text-[#9A9AA6]">
                    Try adjusting your search keywords, category, or subtitle language filter.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-1 inline-flex items-center justify-center min-h-[40px] px-5 rounded-xl bg-[#101014] dark:bg-white text-white dark:text-[#101014] text-xs font-semibold hover:bg-[#6D4AFF] dark:hover:bg-[#6D4AFF] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : filteredVideos.length === 1 ? (
                /* Adaptive Single-Result Editorial Feature Card (Zero empty 1/3 void!) */
                (() => {
                  const single = filteredVideos[0];
                  return (
                    <button
                      type="button"
                      onClick={() => handleOpenVideo(single)}
                      className="group w-full text-left rounded-2xl overflow-hidden border border-[#E6E6EB] dark:border-[#24242C] bg-[#FAFAFC] dark:bg-[#121217] hover:border-[#6D4AFF] dark:hover:border-[#8B6EFF] transition-colors cursor-pointer grid grid-cols-1 lg:grid-cols-12 items-stretch"
                    >
                      <div className="lg:col-span-7 overflow-hidden">
                        <FansubThumbnail video={single} variant="spotlight" priority />
                      </div>
                      <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#646470] dark:text-[#9A9AA6]">
                            <span className="font-semibold text-[#101014] dark:text-[#F5F5F8]">
                              {single.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatFansubDate(single.publishedDate)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#6D4AFF] dark:text-[#A992FF]">
                              {getTrackSummaryLabel(single)}
                            </span>
                          </div>

                          <h2
                            className={`${DISPLAY_FONT_CLASS} text-xl sm:text-2xl font-bold leading-snug text-[#101014] dark:text-[#F5F5F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#A992FF] transition-colors`}
                          >
                            {single.title}
                          </h2>

                          {single.description && (
                            <p className="text-sm leading-relaxed text-[#52525E] dark:text-[#A4A4B0] line-clamp-3">
                              {single.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-[#E6E6EB] dark:border-[#22222A]">
                          <span className="text-xs font-medium text-[#646470] dark:text-[#9A9AA6] truncate">
                            {single.translatorNote || 'Subtitled for PRIZE'}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D4AFF] dark:text-[#A992FF] shrink-0">
                            <span>Watch Video</span>
                            <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })()
              ) : (
                <div
                  className={`grid grid-cols-1 gap-x-7 gap-y-10 ${
                    filteredVideos.length === 2
                      ? 'md:grid-cols-2'
                      : 'sm:grid-cols-2 lg:grid-cols-3'
                  }`}
                >
                  {filteredVideos.map((video, idx) => (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => handleOpenVideo(video)}
                      className="group text-left space-y-3.5 cursor-pointer focus-visible:outline-none"
                    >
                      <FansubThumbnail video={video} priority={idx < 3} />

                      {/* Crisp Unboxed Editorial Metadata */}
                      <div className="space-y-2 px-0.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#646470] dark:text-[#8E8E9B]">
                          <span className="truncate">
                            <span className="font-semibold text-[#101014] dark:text-[#E5E5EA]">
                              {video.category}
                            </span>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="tabular-nums">
                              {formatFansubDate(video.publishedDate)}
                            </span>
                          </span>

                          <span className="shrink-0 font-semibold text-[#6D4AFF] dark:text-[#A992FF]">
                            {video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
                          </span>
                        </div>

                        <h2
                          className={`${DISPLAY_FONT_CLASS} text-base sm:text-[17px] font-bold leading-snug text-[#101014] dark:text-[#F5F5F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#A992FF] transition-colors line-clamp-2`}
                        >
                          {video.title}
                        </h2>

                        {video.description && (
                          <p className="text-xs sm:text-[13px] leading-relaxed text-[#646470] dark:text-[#9A9AA6] line-clamp-2">
                            {video.description}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E6E6EB] dark:border-[#202028] bg-[#FAFAFC] dark:bg-[#0D0D11]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className={`${DISPLAY_FONT_CLASS} text-xs font-bold tracking-[0.12em] uppercase text-[#101014] dark:text-[#F5F5F8]`}>
              FANSUB BY PRIZE FOR DICE
            </p>
            <p className="text-xs text-[#646470] dark:text-[#9A9AA6]">
              Made with love for DICE ·{' '}
              <button
                type="button"
                onClick={() => onNavigate('/extension')}
                className="font-semibold text-[#101014] dark:text-[#E5E5EA] hover:text-[#6D4AFF] dark:hover:text-[#A992FF] cursor-pointer"
              >
                Extension Hub
              </button>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {socialLinks.map((social) => (
              <a
                key={`${social.label}-${social.url}`}
                href={social.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#52525E] dark:text-[#A4A4B0] hover:text-[#101014] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                <span>{social.label}</span>
                <ArrowUpRight className="w-3 h-3 opacity-70" />
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* Admin Login Modal for accessing FANSUB during Maintenance */}
      {isAdminModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fansub-admin-login-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setIsAdminModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E6E6EB] dark:border-[#262632] bg-white dark:bg-[#121218] p-6 sm:p-7 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#6D4AFF] dark:text-[#A992FF]">
                  Administrator Access
                </p>
                <h2
                  id="fansub-admin-login-title"
                  className={`${DISPLAY_FONT_CLASS} text-lg font-bold text-[#101014] dark:text-[#F5F5F8]`}
                >
                  เข้าสู่ระบบแอดมินเพื่อเข้าชม FANSUB
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg border border-[#E6E6EB] dark:border-[#24242C] inline-flex items-center justify-center text-[#646470] hover:text-[#101014] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(loginError || (adminStatus === 'unauthenticated' && adminAuthError)) && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {loginError || adminAuthError}
              </div>
            )}

            <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A4A54] dark:text-[#C4C4D0]">
                  อีเมลผู้ดูแลระบบ
                </label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@prizefordice.com"
                  autoComplete="email"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F9] dark:bg-[#191922] border border-[#E6E6EB] dark:border-[#2A2A36] text-sm text-[#101014] dark:text-[#F5F5F8] focus:outline-none focus:border-[#6D4AFF]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A4A54] dark:text-[#C4C4D0]">
                  รหัสผ่าน
                </label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-[#F6F6F9] dark:bg-[#191922] border border-[#E6E6EB] dark:border-[#2A2A36] text-sm text-[#101014] dark:text-[#F5F5F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="w-8 h-8 rounded-md inline-flex items-center justify-center text-[#727280] hover:text-[#101014] dark:hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdminModalOpen(false);
                    onNavigate('/admin/login');
                  }}
                  className="text-xs font-semibold text-[#6D4AFF] dark:text-[#A992FF] hover:underline cursor-pointer"
                >
                  ไปหน้าเข้าสู่ระบบเต็มรูปแบบ
                </button>
                <button
                  type="submit"
                  disabled={loginSubmitting}
                  className="h-10 px-5 rounded-xl bg-[#6D4AFF] text-white text-xs font-semibold hover:bg-[#5B38EE] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {loginSubmitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
