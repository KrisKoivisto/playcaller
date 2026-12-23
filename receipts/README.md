# Receipts

v2.4.1 · Dec 23, 2026 · CURRENT

Color Commentary's on-air search. Live at https://receipts.kriskoivisto.com (Netlify site `receipts-kk`).

- **Our show:** searches every caption, title and description from all YouTube videos on @ColorCommentaryPod. Each hit plays the exact moment in a clean player with the date, "X years ago", live captions and stamps (Freezing cold, Aged like milk, Called it).
- **YouTube:** searches all of YouTube (or takes a pasted link) and plays it in the same clean player, no rails or banners.
- **Reels:** add any moment to a reel and play them back to back. `?reel=scoot` opens the Scoot receipts.

Cold-take chips with more than one word search the exact phrase.

`?clip=VIDEOID,start,end` plays one moment once.

Look (v2.0): the @ColorCommentaryPod channel look. Black and white only, Anton type, outlined RECEIPTS, the channel banner and circular logo. Every result has a thumbnail.

Clip editor (v2.0): Play, Clip or a thumbnail opens a lightbox over the results, no page change. Drag the start and end handles on the timeline, nudge by 1 second, set Now, preview just the range, shift the window 30 seconds, or click transcript lines (In / Out per line). Clip opens it on 3 seconds before the line for the chosen length (10 to 45 seconds). Save MP4 records the branded frame (logo strip, video, date bar, captions) in real time and downloads an MP4 named like "Receipt Nov 10, 2026 on record 1533.mp4". The editor stays open so you can trim and save again. First save: Chrome asks once to pick This tab and Share (Arm clipper in the top bar does it ahead of time). Chrome on a computer only. No downloader.

Keys: Space play/pause, Left/Right 5 seconds, I/O set start/end, R add to reel, C/M/K stamps, N next, S save MP4, F full screen (the on-air frame), Esc close.

## Files
- `public/` the app (static), `public/data/transcripts.json` the search data
- `netlify/functions/yt.js` YouTube search proxy (served at `/api/yt`)
- `tools/build_data.py` builds the data from yt-dlp caption files
- `tools/deploy.py` deploys to Netlify through the API

## Refresh with new episodes
YouTube blocks caption downloads from cloud servers, so this runs on the Mac (a chat with the Mac's Downloads folder attached):
1. Pull captions: `yt-dlp --extractor-args "youtube:player_client=ios" --ignore-no-formats-error --skip-download --write-auto-subs --sub-langs en-orig --sub-format vtt --write-description --print-to-file "%(id)s|%(upload_date)s|%(duration)s|%(title)s" index.txt -o "%(id)s.%(ext)s"` on the channel's /videos and /shorts tabs, into `~/Downloads/Color Commentary transcripts` (start from a fresh index.txt).
2. `python3 tools/build_data.py "~/Downloads/Color Commentary transcripts" public/data/transcripts.json`
3. Commit, then `python3 tools/deploy.py "data refresh"`.

v2.1.0: recording no longer uses Region Capture. The page crops the shared tab to the frame itself (file always matches the frame, any zoom). The video starts 5 seconds early and recording begins at the start point, so YouTube's pause overlay never lands in a clip. After saving: a preview thumbnail, Download again, Share (when the browser supports sharing files), and an optional iCloud Drive folder (pick it once; Chrome asks permission again after a restart).

v2.1.1: search takes OR. `"wimby" or "wemby"` or `wemby | wimby` searches every option and merges the results (the auto-captions spell Wemby as both).

v2.2.0: Create clip button in the editor header. Length presets (10, 15, 30, 45, 60 s) and a Size switch (Wide 16:9, Square 1:1, Vertical 9:16) sit above the frame; the frame itself changes, so what you see is what gets recorded. Captions: our captions are off by default for videos that already have captions burned in (`bc` in the data: every Short, and everything from Apr 6, 2024 except six uploads; tools/build_data.py keeps the rule). Captions button cycles Auto, On, Off per video. The host is spelled Kris in captions and search ("Chris" still works as a search; Chris Paul and other real Chrises stay).

v2.2.1: Square and Vertical fit the whole video with bars top and bottom (no zoom). A Video switch (Fit / Fill) crops to fill when you want that.
v2.3.0: in Square and Vertical (Fit) the bars above and below the video are now branded panels: the chapter title for that moment (or the episode title) up top, the episode, hosts and handle below.
v2.4.0: date strip on top, channel brand strip on the bottom. Panel top is left-justified: a tag you pick (We got receipts, Ice cold, This didn't age well, In this clip, or your own), the topic (editable, defaults to the episode chapter), then the episode title and time. Bottom has the YouTube and TikTok logos with a handle you can edit (set to @ColorCommentaryPod, not checked against TikTok).

v2.4.1: Box link in the header (opens the share-ready Box at `/pip/` in a new tab; see `PIP.md`).
