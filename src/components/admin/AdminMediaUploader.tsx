import { Check, Film, FolderOpen, Link2, Loader2, Upload, X } from 'lucide-react';
import { ChangeEvent, DragEvent, useId, useRef, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { isAnyVideoUrl, SmartMedia } from '../SmartMedia';

interface AdminMediaUploaderProps {
  label?: string;
  value?: string;
  onChange: (nextUrl: string) => void;
  accept?: string;
  compact?: boolean;
  helperText?: string;
}

const PRESET_MEDIA_ASSETS: { label: string; url: string; type: 'image' | 'video' }[] = [
  { label: 'PRIZE Logo (Light)', url: '/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png', type: 'image' },
  { label: 'PRIZE Logo (Dark)', url: '/assets/aistudio/PRIZEFORDICEWTnoBG_29681887.png', type: 'image' },
  { label: 'FANSUB Logo (Dark BG)', url: '/assets/aistudio/FANSUBW_defc7eb3.png', type: 'image' },
  { label: 'FANSUB Logo (Light BG)', url: '/assets/aistudio/FANSUB_448fcf2f.png', type: 'image' },
  { label: 'DICE Logo (Purple)', url: '/assets/aistudio/DICEPURPLE_1fa45834.png', type: 'image' },
  { label: 'DICE Logo Motion (MP4)', url: '/assets/aistudio/DICElogo_82ecfd1e.mp4', type: 'video' },
  { label: 'DICE Motion Clip (MP4)', url: '/assets/aistudio/DICE_a9f512bd.mp4', type: 'video' },
  { label: 'Banner: TEACH ME', url: '/assets/aistudio/BANNER-TEACHME_04fa8716.png', type: 'image' },
  { label: 'Banner: SISTER', url: '/assets/aistudio/BANNER-SISTER_d2d2decb.png', type: 'image' },
  { label: 'VLOG LIGHT AS ONE', url: '/assets/aistudio/VLOGLIGHTASONE_80dbe443.png', type: 'image' },
  { label: 'BTS SISTER', url: '/assets/aistudio/BTS_SISTER_fbd6989a.jpg', type: 'image' },
  { label: 'DICE Stage Showcase', url: '/src/assets/images/hero_concert_stage_1795877648971.jpg', type: 'image' },
  { label: 'News Showcase', url: '/src/assets/images/news_lead_showcase_1795877650029.jpg', type: 'image' },
  { label: 'Work MV Twilight', url: '/src/assets/images/work_mv_twilight_1795877649422.jpg', type: 'image' },
  { label: 'Work Vinyl Album', url: '/src/assets/images/work_album_vinyl_1795877649867.jpg', type: 'image' },
  { label: 'Gallery Fan Ocean', url: '/src/assets/images/gallery_fan_ocean_1795877650776.jpg', type: 'image' },
];

export function AdminMediaUploader({
  label,
  value = '',
  onChange,
  accept = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/x-m4v,video/m4v,video/ogg',
  compact = false,
  helperText = 'รองรับรูปภาพและวิดีโอ (.mp4, .webm, .mov, .m4v) สูงสุด 50MB หรือกด URL',
}: AdminMediaUploaderProps) {
  const { accessToken } = useAdminAuth();
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedAssets, setUploadedAssets] = useState<
    { label: string; url: string; type: 'image' | 'video' }[]
  >([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  const toggleLibrary = async () => {
    const nextOpen = !showLibrary;
    setShowLibrary(nextOpen);
    if (nextOpen && accessToken) {
      setLoadingLibrary(true);
      try {
        const res = await fetch('/api/admin/uploads', {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as {
            files?: { url: string; label: string; type: 'image' | 'video' }[];
          };
          if (Array.isArray(data.files)) {
            setUploadedAssets(data.files);
          }
        }
      } catch {
        // Fallback silently to preset list
      } finally {
        setLoadingLibrary(false);
      }
    }
  };

  const uploadFile = async (file: File) => {
    setError(null);
    if (file.size > 50 * 1024 * 1024) {
      setError('ไฟล์ใหญ่เกิน 50MB กรุณาย่อขนาดไฟล์ก่อนอัปโหลด');
      return;
    }

    if (!accessToken) {
      setError('ไม่พบสิทธิ์ Admin สำหรับอัปโหลด กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
      return;
    }

    setUploading(true);
    try {
      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': file.type || 'application/octet-stream',
          'x-file-name': encodeURIComponent(file.name),
        },
        body: file,
      });

      const payload = (await response.json()) as { url?: string; message?: string };
      if (!response.ok || !payload.url) {
        setError(payload.message || 'อัปโหลดไม่สำเร็จ');
        return;
      }

      onChange(payload.url);
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์อัปโหลดได้');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  };

  const isVideo = isAnyVideoUrl(value);

  return (
    <div className="space-y-2">
      {label && <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">{label}</p>}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed transition-colors ${
          isDragging
            ? 'border-[#6D4AFF] bg-[#F1ECFF]/70 dark:bg-[#221B3A]'
            : 'border-[#D5CFE6] dark:border-[#342C54] bg-[#F7F7FA] dark:bg-[#0D0C12]'
        } ${compact ? 'p-2.5' : 'p-3.5'}`}
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* Preview Box */}
          <div
            className={`${
              compact ? 'w-14 h-10' : 'w-20 h-14'
            } rounded-lg overflow-hidden bg-[#171326] border border-[#E6E3EF] dark:border-[#282438] shrink-0 flex items-center justify-center relative`}
          >
            {value ? (
              <SmartMedia src={value} alt={label || 'Media preview'} className="w-full h-full object-cover" />
            ) : (
              <Upload className="w-4 h-4 text-[#A19DB2]" />
            )}
            {isVideo && (
              <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[9px] px-1 rounded">
                <Film className="w-2.5 h-2.5 inline" />
              </span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex-1 min-w-[180px] space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                id={inputId}
                type="file"
                accept={accept}
                onChange={handleFileChange}
                className="sr-only"
              />
              <label
                htmlFor={inputId}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6D4AFF] hover:bg-[#4930A8] text-white text-xs font-semibold transition-colors cursor-pointer ${
                  uploading ? 'opacity-65 pointer-events-none' : ''
                }`}
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploading ? 'กำลังอัปโหลด...' : 'อัปโหลดรูป / วิดีโอ'}</span>
              </label>

              <button
                type="button"
                onClick={() => void toggleLibrary()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] text-xs font-medium hover:border-[#6D4AFF] cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#6D4AFF]" />
                <span>คลังสื่อเว็บ</span>
              </button>

              <button
                type="button"
                onClick={() => setShowUrlInput((v) => !v)}
                aria-label="กรอกลิงก์เอง"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] text-xs text-[#777584] dark:text-[#A19DB2] hover:border-[#6D4AFF] cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>URL</span>
              </button>

              {value && (
                <button
                  type="button"
                  onClick={() => onChange('')}
                  aria-label="ล้างรูป/วิดีโอ"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#777584] hover:text-red-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {!compact && (
              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">{helperText}</p>
            )}
            {value.startsWith('/uploads/') && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                ไฟล์ถูกเก็บบนเซิร์ฟเวอร์แล้ว — กด “กดเซฟยืนยันบันทึกลงเว็บไซต์” ด้านล่างเพื่อแสดงผลถาวร
              </p>
            )}
          </div>
        </div>

        {/* Optional URL fallback input */}
        {showUrlInput && (
          <div className="mt-2.5 pt-2.5 border-t border-[#E6E3EF] dark:border-[#282438]">
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="วาง URL รูปภาพหรือวิดีโอ (เช่น /uploads/... หรือ https://...)"
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] text-xs w-full focus:outline-none focus:border-[#6D4AFF]"
            />
          </div>
        )}

        {/* Built-in + Server Uploaded Asset Library Picker */}
        {showLibrary && (
          <div className="mt-2.5 pt-2.5 border-t border-[#E6E3EF] dark:border-[#282438] space-y-2">
            {loadingLibrary && (
              <div className="flex items-center gap-1.5 text-[11px] text-[#777584] dark:text-[#A19DB2]">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>กำลังโหลดไฟล์ที่เคยอัปโหลด...</span>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto">
              {[
                ...uploadedAssets,
                ...PRESET_MEDIA_ASSETS.filter(
                  (preset) => !uploadedAssets.some((u) => u.url === preset.url)
                ),
              ].map((asset) => {
                const selected = value === asset.url;
                return (
                  <button
                    key={asset.url}
                    type="button"
                    onClick={() => {
                      onChange(asset.url);
                      setShowLibrary(false);
                    }}
                    className={`group text-left rounded-lg border p-1.5 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#6D4AFF] bg-[#F1ECFF] dark:bg-[#221B3A]'
                        : 'border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] hover:border-[#6D4AFF]'
                    }`}
                  >
                    <div className="aspect-[16/10] rounded overflow-hidden bg-[#171326] mb-1 relative">
                      <SmartMedia src={asset.url} alt={asset.label} className="w-full h-full object-cover" />
                      {selected && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#6D4AFF] text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-medium truncate">{asset.label}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>}
      </div>
    </div>
  );
}
