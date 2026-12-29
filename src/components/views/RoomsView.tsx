import React, { useState } from 'react';
import { Copy, Check, LogOut, Play, Plus, Radio, Send, Users } from 'lucide-react';
import type { RoomState, Track } from '../../types/music';
import { formatDuration } from '../../utils/playerLogic';
import { Artwork } from '../Artwork';

interface RoomsViewProps {
  room: RoomState | null;
  username: string;
  onUsernameChange: (name: string) => void;
  catalog: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  onCreateRoom: (roomName: string) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSendMessage: (text: string) => void;
  onAddTrackToRoomQueue: (trackId: string) => void;
  onPlayRoomTrack: (track: Track) => void;
}

export const RoomsView: React.FC<RoomsViewProps> = ({
  room,
  username,
  onUsernameChange,
  catalog,
  currentTrack,
  isPlaying,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendMessage,
  onAddTrackToRoomQueue,
  onPlayRoomTrack,
}) => {
  const [roomNameInput, setRoomNameInput] = useState('Late Night Listening');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const handleCopy = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!room) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8 pb-16">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Listening Rooms
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Listen together in sync across browser tabs with a shared queue and real-time chat.
          </p>
        </div>

        <div className="max-w-sm">
          <label
            htmlFor="room-display-name"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
          >
            Your Display Name
          </label>
          <input
            id="room-display-name"
            type="text"
            value={username}
            onChange={(e) => onUsernameChange(e.target.value)}
            placeholder="Listener"
            className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Create Room */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!roomNameInput.trim()) {
                setError('Please enter a room name.');
                return;
              }
              setError('');
              onCreateRoom(roomNameInput.trim());
            }}
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-zinc-950 dark:text-white">
              <Radio className="w-5 h-5 text-rose-500" />
              <h2 className="font-display text-lg font-semibold">Start a Room</h2>
            </div>
            <p className="text-xs text-zinc-500">
              Open another tab to the same room code to hear playback, seeks, and chat sync live.
            </p>
            <div>
              <label
                htmlFor="new-room-name"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Room Name
              </label>
              <input
                id="new-room-name"
                type="text"
                value={roomNameInput}
                onChange={(e) => setRoomNameInput(e.target.value)}
                className="w-full h-10 px-3 rounded-lg text-sm bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors"
            >
              Create Listening Room
            </button>
          </form>

          {/* Join Room */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = joinCodeInput.trim().toUpperCase();
              if (clean.length < 4) {
                setError('Enter a valid 6-character room code.');
                return;
              }
              setError('');
              onJoinRoom(clean);
            }}
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-zinc-950 dark:text-white">
              <Users className="w-5 h-5 text-zinc-400" />
              <h2 className="font-display text-lg font-semibold">Join by Code</h2>
            </div>
            <p className="text-xs text-zinc-500">
              Enter a room code shared by a friend or copied from your host tab.
            </p>
            <div>
              <label
                htmlFor="join-room-code"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Room Code
              </label>
              <input
                id="join-room-code"
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="E.g. A7K9P2"
                maxLength={8}
                className="w-full h-10 px-3 rounded-lg font-mono uppercase text-sm tracking-widest bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-sm font-semibold text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
            >
              Join Room
            </button>
          </form>
        </div>

        {error && <p className="text-xs text-rose-500">{error}</p>}
      </div>
    );
  }

  const queueTracks = room.queueTrackIds
    .map((id) => catalog.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 pb-16">
      {/* Room header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-white/[0.07]">
        <div>
          <div className="text-xs text-zinc-500 flex items-center gap-2">
            <span>Listening Room</span>
            <span aria-hidden="true">·</span>
            <span>Host: {room.hostName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{room.listeners.length} listening</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white mt-0.5">
            {room.name}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/10 font-mono text-xs text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{room.code}</span>
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-rose-500 hover:border-rose-500/40"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Synced track & shared queue */}
        <div className="lg:col-span-7 space-y-6">
          {currentTrack && (
            <div className="flex items-center gap-4 p-4 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115]">
              <Artwork
                src={currentTrack.coverUrl}
                alt={currentTrack.albumTitle}
                accentColor={currentTrack.accentColor}
                cropCover={currentTrack.cropCover}
                className="w-16 h-16"
                rounded="xl"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs text-rose-500 font-medium">
                  {isPlaying ? 'Now Playing in Room' : 'Paused in Room'}
                </div>
                <div className="text-lg font-display font-bold text-zinc-950 dark:text-white truncate">
                  {currentTrack.title}
                </div>
                <div className="text-xs text-zinc-500 truncate">{currentTrack.artistName}</div>
              </div>
            </div>
          )}

          {/* Shared Queue */}
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
              Shared Queue ({queueTracks.length})
            </h2>
            <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-hidden">
              {queueTracks.length === 0 ? (
                <p className="p-5 text-sm text-zinc-500 text-center">
                  Add tracks below to build the shared room queue.
                </p>
              ) : (
                queueTracks.map((tr, i) => (
                  <div
                    key={`${tr.id}-${i}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onPlayRoomTrack(tr)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                    >
                      <Play className="w-3.5 h-3.5 text-zinc-400 group-hover:text-rose-500 fill-current shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                          {tr.title}
                        </div>
                        <div className="text-xs text-zinc-500 truncate">{tr.artistName}</div>
                      </div>
                    </button>
                    <span className="font-mono text-xs tabular-nums text-zinc-400">
                      {formatDuration(tr.duration)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Quick add catalog tracks */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-zinc-500">Quick Add to Room Queue</h3>
            <div className="flex flex-wrap gap-2">
              {catalog.slice(0, 6).map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => onAddTrackToRoomQueue(tr.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                >
                  <Plus className="w-3 h-3" />
                  <span>{tr.title}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Room Chat */}
        <div className="lg:col-span-5 flex flex-col h-[420px] rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-white/[0.06] text-sm font-semibold text-zinc-950 dark:text-white">
            Room Chat
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {room.messages.map((msg) =>
              msg.isSystem ? (
                <div key={msg.id} className="text-center text-xs text-zinc-400">
                  {msg.text}
                </div>
              ) : (
                <div key={msg.id} className="space-y-0.5">
                  <div className="text-xs font-medium text-zinc-500">
                    {msg.sender}
                  </div>
                  <div className="text-sm text-zinc-900 dark:text-zinc-100">
                    {msg.text}
                  </div>
                </div>
              )
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatInput.trim()) return;
              onSendMessage(chatInput.trim());
              setChatInput('');
            }}
            className="p-3 border-t border-zinc-200 dark:border-white/[0.06] flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Say something to the room..."
              aria-label="Room chat message"
              className="flex-1 h-9 px-3 rounded-lg text-sm bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 hover:opacity-90"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
