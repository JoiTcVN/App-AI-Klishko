import {useEffect, useRef} from 'react';
import {
  ArrowUpDown,
  LayoutGrid,
  List,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import {SortOption, ThemeMode, ViewMode} from '../types/note';

interface SearchToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortBy: SortOption;
  onSortChange: (value: SortOption) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  availableTags: string[];
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function SearchToolbar({
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  availableTags,
  selectedTag,
  onSelectTag,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
}: SearchToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-3">
        {/* Mobile Sidebar Toggle */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu danh mục"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-stone-900/10 bg-white/65 text-stone-800 backdrop-blur-md transition-colors hover:bg-white/90 lg:hidden dark:border-amber-200/15 dark:bg-white/[0.05] dark:text-[#EAE4D7] dark:hover:bg-white/[0.1]"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Glassmorphic Soft-Rounded Search Bar */}
        <div
          className="group relative flex min-w-[220px] flex-1 items-center rounded-2xl border border-stone-900/10 bg-white/70 px-4 py-2.5 backdrop-blur-md transition-all duration-200
            shadow-[0_4px_20px_rgba(20,17,12,0.04)]
            focus-within:border-amber-700/45 focus-within:bg-white/90 focus-within:ring-4 focus-within:ring-amber-600/10
            dark:border-amber-200/15 dark:bg-white/[0.05] dark:shadow-[0_4px_22px_rgba(0,0,0,0.35)]
            dark:focus-within:border-amber-300/50 dark:focus-within:bg-[#191712]/90 dark:focus-within:ring-amber-400/15"
        >
          <Search
            className="mr-3 h-4 w-4 shrink-0 text-stone-400 transition-colors group-focus-within:text-amber-700 dark:text-[#8E8675] dark:group-focus-within:text-amber-300"
            strokeWidth={1.8}
          />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm kiếm tiêu đề, nội dung hoặc thẻ..."
            aria-label="Tìm kiếm ghi chú"
            className="w-full bg-transparent text-[14px] text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-[#F4F1EA] dark:placeholder:text-[#7D7667]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-900/5 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-amber-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center rounded-md border border-stone-900/10 px-1.5 py-0.5 font-mono text-[11px] text-stone-400 dark:border-amber-200/15 dark:text-[#7D7667]">
              /
            </kbd>
          )}
        </div>

        {/* Sort & View Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex items-center rounded-2xl border border-stone-900/10 bg-white/65 px-3 py-2 backdrop-blur-md transition-colors hover:bg-white/85 dark:border-amber-200/15 dark:bg-white/[0.05] dark:hover:bg-white/[0.09]">
            <ArrowUpDown className="mr-2 h-3.5 w-3.5 text-stone-500 dark:text-amber-300/80" />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sắp xếp ghi chú"
              className="cursor-pointer bg-transparent pr-1 text-[13px] font-medium text-stone-800 focus:outline-none dark:text-[#EAE4D7]"
            >
              <option value="updated" className="bg-white text-stone-900 dark:bg-[#171511] dark:text-[#F4F1EA]">
                Mới cập nhật
              </option>
              <option value="created" className="bg-white text-stone-900 dark:bg-[#171511] dark:text-[#F4F1EA]">
                Mới tạo
              </option>
              <option value="title" className="bg-white text-stone-900 dark:bg-[#171511] dark:text-[#F4F1EA]">
                Tiêu đề A–Z
              </option>
            </select>
          </div>

          {/* Grid / List View Switcher */}
          <div
            className="flex items-center rounded-2xl border border-stone-900/10 bg-white/65 p-1 backdrop-blur-md dark:border-amber-200/15 dark:bg-white/[0.05]"
            role="group"
            aria-label="Chế độ hiển thị"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              aria-label="Hiển thị dạng lưới"
              aria-pressed={viewMode === 'grid'}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-stone-900 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200'
                  : 'text-stone-500 hover:text-stone-900 dark:text-[#8E8675] dark:hover:text-amber-200'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              aria-label="Hiển thị dạng danh sách"
              aria-pressed={viewMode === 'list'}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-stone-900 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200'
                  : 'text-stone-500 hover:text-stone-900 dark:text-[#8E8675] dark:hover:text-amber-200'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {/* Quick mobile theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-stone-900/10 bg-white/65 text-stone-800 backdrop-blur-md transition-colors hover:bg-white/90 lg:hidden dark:border-amber-200/15 dark:bg-white/[0.05] dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Interactive Tag Filter Strip */}
      {availableTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => onSelectTag(null)}
            className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedTag === null
                ? 'bg-stone-900/90 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200'
                : 'text-stone-600 hover:bg-stone-900/[0.06] hover:text-stone-900 dark:text-[#9A9281] dark:hover:bg-white/[0.06] dark:hover:text-[#F4F1EA]'
            }`}
          >
            Tất cả thẻ
          </button>
          {availableTags.map((tag) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTag(active ? null : tag)}
                className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-stone-900/90 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200'
                    : 'text-stone-600 hover:bg-stone-900/[0.06] hover:text-stone-900 dark:text-[#9A9281] dark:hover:bg-white/[0.06] dark:hover:text-[#F4F1EA]'
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
