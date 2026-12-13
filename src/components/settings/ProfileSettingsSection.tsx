import {useRef, useState} from 'react';
import {Trash2, Upload, User} from 'lucide-react';
import {saveImageFileToDb, StoredMediaRecord} from '../../data/plannerMediaDb';
import {PersonalProfileSettings} from '../../types/note';

interface ProfileSettingsSectionProps {
  profile: PersonalProfileSettings;
  googlePhotoUrl?: string;
  mediaMap: Record<string, StoredMediaRecord>;
  onMediaSaved: (record: StoredMediaRecord) => void;
  onChange: (next: PersonalProfileSettings) => void;
}

export function ProfileSettingsSection({
  profile,
  googlePhotoUrl,
  mediaMap,
  onMediaSaved,
  onChange,
}: ProfileSettingsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const avatarRecord = profile.avatarMediaId
    ? mediaMap[profile.avatarMediaId]
    : undefined;

  const initials = (profile.displayName || 'PN')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleAvatarUpload = async (file: File) => {
    setUploadError(null);
    setUploading(true);
    try {
      const record = await saveImageFileToDb(file);
      onMediaSaved(record);
      onChange({...profile, avatarMediaId: record.id});
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Không thể tải ảnh đại diện.',
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Hồ sơ cá nhân
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Tùy chỉnh tên hiển thị, ảnh đại diện lưu bền vững và thông tin cá nhân trong không gian làm việc của Ngài.
        </p>
      </div>

      {/* Avatar Upload Row */}
      <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleAvatarUpload(f);
            e.target.value = '';
          }}
        />

        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/20 via-stone-300/20 to-yellow-500/20 text-xl font-bold text-amber-900 dark:border-amber-300/30 dark:text-amber-200">
          {avatarRecord ? (
            <img
              src={avatarRecord.dataUrl}
              alt={profile.displayName || 'Ảnh đại diện'}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : googlePhotoUrl ? (
            <img
              src={googlePhotoUrl}
              alt={profile.displayName || 'Ảnh đại diện Google'}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initials || <User className="h-7 w-7" />}</span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
            Ảnh đại diện hồ sơ
          </div>
          <p className="text-[12.5px] text-stone-500 dark:text-stone-400">
            Hỗ trợ JPG, PNG, WebP hoặc GIF (tối đa 5 MB). Ảnh được lưu cục bộ bền vững trong IndexedDB.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-3.5 py-2 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Đang tải...' : 'Tải ảnh lên'}</span>
            </button>

            {profile.avatarMediaId && (
              <button
                type="button"
                onClick={() => onChange({...profile, avatarMediaId: undefined})}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-[12.5px] font-medium text-rose-700 hover:bg-rose-500/20 cursor-pointer whitespace-nowrap dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa ảnh</span>
              </button>
            )}
          </div>
          {uploadError && (
            <p className="text-[12.5px] text-rose-600 dark:text-rose-400">{uploadError}</p>
          )}
        </div>
      </div>

      {/* Form Fields */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md sm:grid-cols-2 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div>
          <label
            htmlFor="profile-display-name"
            className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
          >
            Tên người dùng
          </label>
          <input
            id="profile-display-name"
            type="text"
            maxLength={60}
            value={profile.displayName}
            onChange={(e) => onChange({...profile, displayName: e.target.value})}
            placeholder="Nhập tên hiển thị của Ngài..."
            className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2.5 text-[13.5px] text-stone-950 focus:outline-none focus:ring-2 focus:ring-amber-500/35 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          />
        </div>

        <div>
          <label
            htmlFor="profile-role-title"
            className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
          >
            Vai trò / Chuyên môn
          </label>
          <input
            id="profile-role-title"
            type="text"
            maxLength={80}
            value={profile.roleTitle}
            onChange={(e) => onChange({...profile, roleTitle: e.target.value})}
            placeholder="Ví dụ: Product Designer, Nghiên cứu sinh..."
            className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2.5 text-[13.5px] text-stone-950 focus:outline-none focus:ring-2 focus:ring-amber-500/35 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="profile-email"
            className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
          >
            Email liên hệ cá nhân (tùy chọn)
          </label>
          <input
            id="profile-email"
            type="email"
            maxLength={120}
            value={profile.email}
            onChange={(e) => onChange({...profile, email: e.target.value})}
            placeholder="ten@domain.com"
            className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2.5 text-[13.5px] text-stone-950 focus:outline-none focus:ring-2 focus:ring-amber-500/35 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="profile-bio"
            className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
          >
            Giới thiệu ngắn / Châm ngôn làm việc
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            maxLength={280}
            value={profile.bio}
            onChange={(e) => onChange({...profile, bio: e.target.value})}
            placeholder="Ghi chú định hướng cá nhân hoặc mục tiêu hiện tại của Ngài..."
            className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2.5 text-[13.5px] text-stone-950 focus:outline-none focus:ring-2 focus:ring-amber-500/35 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          />
        </div>

        <div className="sm:col-span-2 flex items-center justify-between gap-4 border-t border-stone-900/10 pt-4 dark:border-amber-200/15">
          <div>
            <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
              Hiển thị thẻ hồ sơ trên thanh bên
            </div>
            <div className="text-[12.5px] text-stone-500 dark:text-stone-400">
              Hiển thị tên và ảnh đại diện ở phần dưới của Sidebar điều hướng.
            </div>
          </div>
          <input
            type="checkbox"
            checked={profile.showGreetingBanner}
            onChange={(e) =>
              onChange({...profile, showGreetingBanner: e.target.checked})
            }
            aria-label="Hiển thị thẻ hồ sơ trên thanh bên"
            className="h-5 w-5 rounded accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
