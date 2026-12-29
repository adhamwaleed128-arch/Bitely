import React, { useState, useEffect } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { Playlist } from '../types/music';

interface PlaylistFormModalProps {
  open: boolean;
  initialTitle?: string;
  initialDescription?: string;
  mode: 'create' | 'edit';
  onClose: () => void;
  onSubmit: (title: string, description: string) => void;
}

export const PlaylistFormModal: React.FC<PlaylistFormModalProps> = ({
  open,
  initialTitle = '',
  initialDescription = '',
  mode,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTitle(initialTitle);
      setDescription(initialDescription);
      setError('');
    }
  }, [open, initialTitle, initialDescription]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) {
      setError('Please enter a playlist title.');
      return;
    }
    onSubmit(clean, description.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="playlist-modal-title"
        className="relative z-10 w-full max-w-md rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141418] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-5">
          <h2
            id="playlist-modal-title"
            className="font-display text-lg font-semibold text-zinc-950 dark:text-white"
          >
            {mode === 'create' ? 'Create Playlist' : 'Edit Playlist'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="pl-title-input"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
            >
              Title
            </label>
            <input
              id="pl-title-input"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Late Drive"
              className="w-full h-10 px-3 rounded-lg text-sm bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500"
            />
            {error && <p className="mt-1.5 text-xs text-rose-500">{error}</p>}
          </div>

          <div>
            <label
              htmlFor="pl-desc-input"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
            >
              Description (optional)
            </label>
            <textarea
              id="pl-desc-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mood, notes, or vibe for this playlist..."
              className="w-full px-3 py-2 rounded-lg text-sm bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
            >
              {mode === 'create' ? 'Create' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AddToPlaylistModalProps {
  open: boolean;
  trackId: string | null;
  trackTitle: string;
  playlists: Playlist[];
  onClose: () => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
  onCreateNew: () => void;
}

export const AddToPlaylistModal: React.FC<AddToPlaylistModalProps> = ({
  open,
  trackId,
  trackTitle,
  playlists,
  onClose,
  onToggleTrackInPlaylist,
  onCreateNew,
}) => {
  if (!open || !trackId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-pl-title"
        className="relative z-10 w-full max-w-sm rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141418] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-1">
          <h2
            id="add-pl-title"
            className="font-display text-base font-semibold text-zinc-950 dark:text-white"
          >
            Add to playlist
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mb-4">{trackTitle}</p>

        <div className="space-y-1 max-h-64 overflow-y-auto mb-3">
          {playlists.map((pl) => {
            const included = pl.trackIds.includes(trackId);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => onToggleTrackInPlaylist(pl.id, trackId)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                <div className="min-w-0 text-left">
                  <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                    {pl.title}
                  </div>
                  <div className="text-xs text-zinc-500 font-mono tabular-nums">
                    {pl.trackIds.length} tracks
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                    included
                      ? 'bg-rose-500 border-rose-500 text-white'
                      : 'border-zinc-300 dark:border-white/20'
                  }`}
                >
                  {included && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onCreateNew();
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Playlist
        </button>
      </div>
    </div>
  );
};
