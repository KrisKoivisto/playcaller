# Color Commentary BOX

v1.0 · Dec 18, 2026 · CURRENT

The share-ready box for live content on the show. Lives at https://receipts.kriskoivisto.com/pip/ (same Netlify site as Receipts, `receipts-kk`, no extra DNS).

One page, two faces:

- **Console** (`/pip/`): where Kris works. A monitor of the box, four pads, and the controls. Shapes: wide, rail (tall and narrow), strip (short and wide). Auto picks by window size; `L` or the Layout button cycles.
- **Box window** (`/pip/?stage`, opened by Pop out box): only the box, on black, locked to the chosen ratio. This is the window that gets shared. Window title is "Color Commentary · BOX" so it is easy to find in a share list.

The console owns the state and drives the box window over a BroadcastChannel (same browser, same site). Close the box window and the box comes back into the console.

## Pads
1. **Search**: Our show (same data as Receipts, quotes and OR work) and YouTube. Box sends the moment to the box 3 seconds early. + Next queues it. Pasting a YouTube link in the box loads it.
2. **Video**: YouTube link, direct .mp4/.webm link, or a local video file. Play/pause, -5/+5, scrub, mute, Duck (drops box audio to 15% so a VoiceMod sound sits on top), volume, up-next queue.
3. **Photos**: drop, choose, paste a screenshot (Cmd+V anywhere), or an image link. Drag on the monitor to move, scroll to zoom, Prev/Next. Photos persist in the browser (IndexedDB).
4. **Cards**: Take (tag, headline, second line, source, flip colors, stamps from Receipts), Score (two names, two numbers), Clock (countdown that both windows keep in step). Save takes to reuse.

Keys (only when the BOX window has focus, plain letters and arrows): 1-4 pads, Space play/pause, Left/Right 5s or photo prev/next, N next in queue, B clear to the slate, M mute, D duck, P pop out, L layout, / search.

Box ratios: 16:9, 4:3, 1:1, 9:16, 21:9. Snap resizes the box window to the exact ratio. Guides draws the frame edge so you can see the bounds while placing the window; turn off before air.

Names: the auto-captions write Kris as Chris. The box uses the same rule as Receipts (Chris Paul, Chris Bosh and the other real Chrises stay), and searching Kris finds both spellings. Videos with captions burned into the picture (`bc` in the data) get no caption overlay from the box, so nothing doubles.

## Files
- `public/pip/index.html`, `pip.css`, `pip.js`: the app (static)
- Reuses `public/data/transcripts.json`, `public/img/logo.png` and the `/api/yt` function from Receipts.

## Known
- Autoplay: a freshly popped window may need one click before it can play sound. If YouTube is blocked from starting, the box shows a "CLICK ONCE TO ARM THE BOX" pill; click it.
- YouTube videos whose owner blocks embedding show a message in the box.
- Photo and file videos stay in this browser. A local video file does not survive a page reload.
