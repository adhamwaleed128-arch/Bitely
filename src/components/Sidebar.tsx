import React from 'react';
import {
  Home,
  Search,
  Library,
  Radio,
  Heart,
  FolderOpen,
  Download,
  Settings,
  Plus,
  X,
} from 'lucide-react';
import type { AppView, Playlist } from '../types/music';
import type { Translations } from '../data/i18n';

interface SidebarProps {
  view: AppView;
  playlists: Playlist[];
  likedCount: number;
  localCount: number;
  t: Translations;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (view: AppView) => void;
  onCreatePlaylist: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  view,
  playlists,
  likedCount,
  localCount,
  t,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onCreatePlaylist,
}) => {
  const nav = (target: AppView) => {
    onNavigate(target);
    onCloseMobile();
  };

  const isNavActive = (type: AppView['type'], tab?: string) => {
    if (view.type !== type) return false;
    if (view.type === 'library' && tab) return (view.tab || 'playlists') === tab;
    return true;
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-500 ${
      active
        ? 'bg-zinc-200/80 text-zinc-950 dark:bg-white/10 dark:text-white'
        : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200/45 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.05]'
    }`;

  const content = (
    <div className="flex flex-col h-full bg-zinc-100/95 dark:bg-[#0E0E11] border-r border-zinc-200 dark:border-white/[0.07]">
      {/* Brand mark */}
      <div className="flex items-center justify-between h-16 px-5 shrink-0">
        <button
          type="button"
          onClick={() => nav({ type: 'home' })}
          className="flex items-center gap-2.5 text-zinc-950 dark:text-white focus-visible:outline-2 focus-visible:outline-rose-500 rounded-md"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            className="shrink-0"
            aria-hidden="true"
          >
            <rect x="2" y="8" width="3" height="8" rx="1.5" fill="currentColor" />
            <rect x="7" y="4" width="3" height="16" rx="1.5" fill="#f43f5e" />
            <rect x="12" y="7" width="3" height="10" rx="1.5" fill="currentColor" />
            <rect x="17" y="2" width="3" height="20" rx="1.5" fill="currentColor" opacity="0.6" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            Bitely
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Nav */}
      <nav aria-label="Main navigation" className="px-3 space-y-0.5 shrink-0">
        <button
          type="button"
          onClick={() => nav({ type: 'home' })}
          className={navItemClass(isNavActive('home'))}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>{t.home}</span>
        </button>
        <button
          type="button"
          onClick={() => nav({ type: 'search' })}
          className={navItemClass(isNavActive('search'))}
        >
          <Search className="w-4 h-4 shrink-0" />
          <span>{t.search}</span>
        </button>
        <button
          type="button"
          onClick={() => nav({ type: 'library', tab: 'playlists' })}
          className={navItemClass(view.type === 'library' && (!view.tab || view.tab === 'playlists' || view.tab === 'albums' || view.tab === 'following'))}
        >
          <Library className="w-4 h-4 shrink-0" />
          <span>{t.library}</span>
        </button>
        <button
          type="button"
          onClick={() => nav({ type: 'rooms' })}
          className={navItemClass(isNavActive('rooms'))}
        >
          <Radio className="w-4 h-4 shrink-0" />
          <span>{t.rooms}</span>
        </button>
      </nav>

      {/* Collection Shortcuts */}
      <div className="mt-6 px-3 space-y-0.5 shrink-0">
        <button
          type="button"
          onClick={() => nav({ type: 'library', tab: 'liked' })}
          className={navItemClass(isNavActive('library', 'liked'))}
        >
          <Heart className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">{t.likedSongs}</span>
          <span className="font-mono text-xs tabular-nums text-zinc-500">{likedCount}</span>
        </button>
        <button
          type="button"
          onClick={() => nav({ type: 'library', tab: 'local' })}
          className={navItemClass(isNavActive('library', 'local'))}
        >
          <FolderOpen className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">{t.localFiles}</span>
          {localCount > 0 && (
            <span className="font-mono text-xs tabular-nums text-zinc-500">{localCount}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => nav({ type: 'import' })}
          className={navItemClass(isNavActive('import'))}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{t.importPlaylist}</span>
        </button>
      </div>

      {/* Divider */}
      <div className="my-4 mx-5 border-t border-zinc-200 dark:border-white/[0.06]" />

      {/* Playlists section */}
      <div className="flex items-center justify-between px-5 mb-2 shrink-0">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-500">
          {t.playlists}
        </span>
        <button
          type="button"
          onClick={onCreatePlaylist}
          aria-label={t.createPlaylist}
          title={t.createPlaylist}
          className="w-6 h-6 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-200/70 dark:hover:text-white dark:hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 space-y-0.5 pb-4">
        {playlists.map((pl) => {
          const active = view.type === 'playlist' && view.id === pl.id;
          return (
            <button
              key={pl.id}
              type="button"
              onClick={() => nav({ type: 'playlist', id: pl.id })}
              className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors truncate focus-visible:outline-2 focus-visible:outline-rose-500 ${
                active
                  ? 'bg-zinc-200/80 text-zinc-950 font-medium dark:bg-white/10 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200/40 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <span className="truncate">{pl.title}</span>
              <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-600 shrink-0">
                {pl.trackIds.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bottom utility */}
      <div className="p-3 border-t border-zinc-200 dark:border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={() => nav({ type: 'settings' })}
          className={navItemClass(isNavActive('settings'))}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>{t.settings}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:block w-60 shrink-0 h-full">{content}</aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
