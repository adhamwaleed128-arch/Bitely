# Bitely

Minimalist online music player with live trending full-length streams, global charts, real-time word-synced lyrics, a 10-band Web Audio equalizer, listening rooms, and playlist import/export.

## Features

- **Live Online Streaming & Charts**: Trending full-length tracks via Audius, global top songs and albums via iTunes, and live search across songs, albums, artists, and lyric lines.
- **Word-Synced Lyrics**: Automatic LRCLIB lyrics lookup with millisecond word-by-word sweep, translation toggle, ambient backdrop, and `.lrc` import/export.
- **Web Audio DSP Suite**: Live 10-band graphic equalizer with presets, playback speed control, Vocal Remover (karaoke mode), and volume normalization.
- **Library & Playlist Import**: Likes, saved albums, followed artists, local audio drag-and-drop, and M3U/CSV/JSON/text playlist import with online track matching.
- **Listening Rooms**: Real-time multi-tab synchronized playback and chat powered by `BroadcastChannel`.
- **Multilingual & Themes**: 7 languages (including RTL Arabic) plus dark, light, and system themes.

## Getting Started

Requires **Node.js 22+**.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## Scripts

- `npm run dev` — Start Express API proxy + Vite dev server on port 3000
- `npm run build` — Build client bundle into `dist/`
- `npm start` — Run server (`node server.ts`)
- `npm run lint` — Type-check with TypeScript (`tsc --noEmit`)
- `npx tsx --test src/utils/lyrics.test.ts src/utils/playerLogic.test.ts` — Run unit tests
