import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Menu,
  Moon,
  PictureInPicture2,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { Translations } from '../data/i18n';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  miniPlayerOpen: boolean;
  onToggleMiniPlayer: () => void;
  onOpenMobileMenu: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  t: Translations;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  isDark,
  onToggleTheme,
  miniPlayerOpen,
  onToggleMiniPlayer,
  onOpenMobileMenu,
  searchInputRef,
  t,
}) => {
  return (
    <header className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50/90 dark:bg-[#09090B]/90 backdrop-blur-md shrink-0 z-20">
      {/* Left: mobile menu + history nav */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/10 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Go back"
          className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onForward}
          disabled={!canGoForward}
          aria-label="Go forward"
          className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Center: global search input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit();
        }}
        className="relative flex-1 max-w-md"
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
        <input
          ref={searchInputRef}
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.search}
          className="w-full h-9 pl-9 pr-8 rounded-lg text-sm bg-zinc-200/60 dark:bg-white/[0.06] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 border border-transparent focus:border-zinc-300 dark:focus:border-white/20 focus:bg-white dark:focus:bg-[#141418] focus:outline-none transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {/* Right: compact utility controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleMiniPlayer}
          title={t.miniPlayer}
          aria-label={t.miniPlayer}
          aria-pressed={miniPlayerOpen}
          className={`hidden sm:flex w-9 h-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
            miniPlayerOpen
              ? 'text-rose-500 bg-rose-500/10'
              : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/10'
          }`}
        >
          <PictureInPicture2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Light mode' : 'Dark mode'}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
