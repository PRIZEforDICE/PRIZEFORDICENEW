import type { FansubCategory, FansubSubLang, FansubVideo } from '../types/fansub';

export const FANSUB_MAINTENANCE_ENABLED = true;

export const FANSUB_CATEGORIES: FansubCategory[] = [
  'LIVE',
  'VARIETY',
  'BEHIND THE SCENES',
  'SPECIAL',
];

export const FANSUB_SUB_LABEL: Record<FansubSubLang, string> = {
  TH: 'THAI SUB',
  EN: 'ENG SUB',
};

export function extractYouTubeVideoId(raw: string): string {
  const input = (raw || '').trim();
  if (!input) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const seg = url.pathname.replace(/^\/+/, '').split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      const vParam = url.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex(
        (p) => p === 'shorts' || p === 'embed' || p === 'live' || p === 'v'
      );
      if (
        markerIdx >= 0 &&
        parts[markerIdx + 1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])
      ) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return '';
  }
  return '';
}

export function getYouTubeThumbnailUrl(
  videoId: string,
  quality: 'maxresdefault' | 'sddefault' | 'hqdefault' | 'mqdefault' = 'hqdefault'
): string {
  const clean = extractYouTubeVideoId(videoId);
  if (!clean) return '';
  return `https://i.ytimg.com/vi/${encodeURIComponent(clean)}/${quality}.jpg`;
}

export function getYouTubeEmbedUrl(
  videoId: string,
  options?: { enableJsApi?: boolean; ccLang?: 'th' | 'en'; ccLoadPolicy?: 0 | 1 }
): string {
  const clean = extractYouTubeVideoId(videoId);
  if (!clean) return '';
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
  });
  if (options?.enableJsApi) {
    params.set('enablejsapi', '1');
    if (typeof window !== 'undefined' && window.location?.origin) {
      params.set('origin', window.location.origin);
    }
  }
  if (typeof options?.ccLoadPolicy === 'number') {
    params.set('cc_load_policy', String(options.ccLoadPolicy));
  }
  if (options?.ccLang) {
    params.set('cc_lang_pref', options.ccLang);
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(clean)}?${params.toString()}`;
}

export function formatFansubDate(dateStr: string): string {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export const DEFAULT_FANSUB_VIDEOS: FansubVideo[] = [
  {
    id: 'fansub-year-one-live',
    slug: 'dice-year-one-first-fancon-talk-stage',
    title: '[TH/EN SUB] DICE YEAR ONE — First Anniversary Fancon Talk & Full Stage Moments',
    description:
      'ช่วงพูดคุยสุดซึ้งและโมเมนต์บนเวทีแฟนคอนครบรอบ 1 ปีของวง DICE ทั้ง 10 คน พร้อมคำบรรยายภาษาไทยและภาษาอังกฤษครบทุกช่วง',
    youtubeUrl: 'https://www.youtube.com/watch?v=28IIlNRoJgU',
    youtubeId: '28IIlNRoJgU',
    thumbnailUrl: 'https://i.ytimg.com/vi/28IIlNRoJgU/hqdefault.jpg',
    publishedDate: '2026-11-20',
    category: 'LIVE',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Subtitled & timed by PRIZE FOR DICE Fansub Team (Demo Sample)',
    duration: '18:42',
    isPublished: true,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
  {
    id: 'fansub-teach-me-bts',
    slug: 'dicered-teach-me-mv-behind-the-scenes',
    title: "[TH/EN SUB] DICERED ft. GALCHANIE 'สอนที (Teach Me)' — MV Behind The Scenes",
    description:
      'เบื้องหลังการถ่ายทำมิวสิกวิดีโอเพลง สอนที (Teach Me) ของยูนิต DICERED (มิน อาโป แมดดอค อ๊อตโต้ เฟรม) พร้อมบทสัมภาษณ์สุดสนุกหลังกล้อง',
    youtubeUrl: 'https://www.youtube.com/watch?v=WumsLvZhHhk',
    youtubeId: 'WumsLvZhHhk',
    thumbnailUrl: 'https://i.ytimg.com/vi/WumsLvZhHhk/hqdefault.jpg',
    publishedDate: '2026-11-12',
    category: 'BEHIND THE SCENES',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Full dialogue & lyric captions included (Demo Sample)',
    duration: '11:15',
    isPublished: true,
    createdAt: '2026-11-12T10:00:00.000Z',
    updatedAt: '2026-11-12T10:00:00.000Z',
  },
  {
    id: 'fansub-one-kiss-special',
    slug: 'diceblue-one-kiss-ost-special-interview',
    title: "[EN SUB] DICEBLUE 'จุ๊บทีดิ (One Kiss)' — OST Studio Session & Member Message",
    description:
      'รวมเบื้องหลังห้องอัดและข้อความพิเศษจากยูนิต DICEBLUE สำหรับเพลงประกอบซีรีส์ ที่สามของเธอ (Your Third Series) พร้อมซับอังกฤษ',
    youtubeUrl: 'https://www.youtube.com/watch?v=P37FEyb3QMM',
    youtubeId: 'P37FEyb3QMM',
    thumbnailUrl: 'https://i.ytimg.com/vi/P37FEyb3QMM/hqdefault.jpg',
    publishedDate: '2026-10-28',
    category: 'SPECIAL',
    subtitles: ['EN'],
    translatorNote: 'English translation & karaoke lyric timing (Demo Sample)',
    duration: '09:04',
    isPublished: true,
    createdAt: '2026-10-28T10:00:00.000Z',
    updatedAt: '2026-10-28T10:00:00.000Z',
  },
  {
    id: 'fansub-mona-lisa-variety',
    slug: 'dice-debut-variety-game-night-subtitled',
    title: '[TH SUB] DICE Debut Special — 10-Member Variety Mission & Team Talk',
    description:
      'ย้อนชมความสนุกของสมาชิกวง DICE ทั้ง 10 คนในภารกิจวาไรตี้และช่วงตอบคำถามแฟนคลับ พร้อมคำบรรยายภาษาไทยอ่านง่าย',
    youtubeUrl: 'https://www.youtube.com/watch?v=KMph40w8Lo4',
    youtubeId: 'KMph40w8Lo4',
    thumbnailUrl: 'https://i.ytimg.com/vi/KMph40w8Lo4/hqdefault.jpg',
    publishedDate: '2026-10-05',
    category: 'VARIETY',
    subtitles: ['TH'],
    translatorNote: 'Thai closed-caption formatting for accessible viewing (Demo Sample)',
    duration: '15:30',
    isPublished: true,
    createdAt: '2026-10-05T10:00:00.000Z',
    updatedAt: '2026-10-05T10:00:00.000Z',
  },
  {
    id: 'fansub-mystic-roll-recap',
    slug: 'dice-the-mystic-roll-special-documentary',
    title: '[TH/EN SUB] DICE The First Concert: The Mystic Roll — Rehearsal & Encore Diary',
    description:
      'บันทึกการซ้อมใหญ่และวินาทีประทับใจก่อนขึ้นเวทีคอนเสิร์ตใหญ่ครั้งแรกของ DICE พร้อมคำแปลบทสัมภาษณ์เมมเบอร์ทั้งสองภาษา',
    youtubeUrl: 'https://www.youtube.com/watch?v=28IIlNRoJgU',
    youtubeId: '28IIlNRoJgU',
    thumbnailUrl: '/src/assets/images/hero_concert_stage_1795877648971.jpg',
    publishedDate: '2026-09-18',
    category: 'BEHIND THE SCENES',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Bilingual fan subtitles — edit or replace URL anytime in Admin (Demo Sample)',
    duration: '22:10',
    isPublished: true,
    createdAt: '2026-09-18T10:00:00.000Z',
    updatedAt: '2026-09-18T10:00:00.000Z',
  },
  {
    id: 'fansub-to-prize-letter',
    slug: 'dice-special-message-to-prize-fandom',
    title: '[TH/EN SUB] Special Video Message from DICE to PRIZE — Thank You Always',
    description:
      'ข้อความขอบคุณจากสมาชิก DICE ส่งถึงชาว PRIZE ทุกคน พร้อมคำบรรยายภาษาไทยและภาษาอังกฤษสำหรับแฟนคลับทั่วโลก',
    youtubeUrl: 'https://www.youtube.com/watch?v=WumsLvZhHhk',
    youtubeId: 'WumsLvZhHhk',
    thumbnailUrl: '/src/assets/images/gallery_fan_ocean_1795877650776.jpg',
    publishedDate: '2026-09-02',
    category: 'SPECIAL',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Demo sample entry — manageable via Admin FANSUB console',
    duration: '06:48',
    isPublished: true,
    createdAt: '2026-09-02T10:00:00.000Z',
    updatedAt: '2026-09-02T10:00:00.000Z',
  },
];
