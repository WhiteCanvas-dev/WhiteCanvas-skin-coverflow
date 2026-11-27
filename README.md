**English** | [日本語](README.ja.md)

# CoverFlow

A skin that shows the selected item large in the center, with the items on either side tilted back in 3D. Flick through your library sideways and pick by cover or thumbnail.

![The CoverFlow screen](docs/screenshot.webp)

## What it does

- Lines up images, videos, archives, and web bookmarks in a single row you can flow through
- Opens the selected item in a built-in player (video playback, page turning for archives)
- Hover over the centered item to raise an info card (name, resolution, rating, website, extension info, and the video's contact sheet)
- Uses the same search, type filter, sort, and filter controls as the default view

## Controls

| Input | What happens |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | Move one item at a time |
| Mouse wheel | Move in the direction you scroll |
| Drag | Grab the row and flow it |
| Slider at the bottom | Jump to a distant position |
| Double-click / <kbd>Enter</kbd> | Open in the player |
| Hover over the centered item for half a second | Show the info card. Click a contact sheet frame to play from there in the player |
| Button at the right edge | Show details in the right panel |

![Playing a video in the player](docs/player.webp)

The player opens on top of the cover flow. Move the pointer to the top edge to reveal the control bar, and double-click to go full screen. "Open in the default viewer" switches to the regular viewer (videos continue from where you were). The "File details" button in the bar (<kbd>I</kbd>) shows the name, rating, tags, and extension info on the right. Changing the volume shows the current level at the top.

## Settings

Change these under Settings → Skin → CoverFlow.

| Setting | What it controls | Default |
|---|---|---|
| Color theme | `midnight` / `graphite` / `aurora` | `midnight` |
| Item size | S / M / L. Wide items are shown up to 1.5 times wider. Larger items mean fewer fit on screen, and paging (the side buttons, PageUp / PageDown) moves by fewer items to match | M |
| Side tilt (degrees) | How far the side items tilt back | 60 |
| Side spacing (%) | The gap between items | 28 |
| Floor reflection | Shows a reflection under the items | On |
| Preview the centered video | Plays 5 seconds of the video, muted and looping, when it stops at the center | On |
| Show info card | Shows an info card above the centered item when you hover over it | On |
| Show contact sheet | Shows the contact sheet frames below the centered video when you hover over it | On |

## Good to know

- Only the items visible around the center are loaded, so large libraries stay fast.
- Missing files are shown in pale gray with a badge that says why. Turn off "Show absent files in grid view" in the settings to leave them out.
- Videos in TS format cannot be played in this player. Open them with "Open in the default viewer". To turn them into MP4, replace them with the Video Converter extension (video-convert).

## Source

The source is published as a reference for building skins. Start with `manifest.json` and `skin/setup.js`.
