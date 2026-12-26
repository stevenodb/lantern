# Lantern Hour

A web app that narrates the night for One Night and Daybreak games played with your own physical deck of cards. Run from a phone, tablet, or laptop: it tells everyone when to close their eyes, calls each role in turn, and keeps the time during the discussion where you collectively decide whom to murder.

- Pick your cards and the number of players, and the app shows how many cards you need to set the table.
- Pause, go back or skip at any time. A game survives a page refresh.
- After the first visit it also works offline.

## Running it

You need Node.js 24 and pnpm. I prefer [mise](https://mise.jdx.dev) to manage these dependencies for me: `mise install`.

```sh
pnpm install
pnpm dev
```

Then open http://localhost:5173. To try it on a phone on the same network, use your computer's address instead of `localhost`. Vite will show you the way.

```shell
 VITE v8.4.6  ready in 77 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.y:5173/  en0
  ➜  press h + enter to show help
```

`pnpm build` puts the finished site in `dist/`, ready for any web server. Without Https, browsers don't allow offline use or keeping the screen on. There's no support for Https in this repository.

## Checking changes

```sh
pnpm test       # the logic
pnpm test:e2e   # Playwright end-to-end test the whole game
pnpm format     # tidy up the code with Prettier
```

The end-to-end tests need a one-time download: `pnpm exec playwright install chromium webkit`.

## Finding your way around

Start with `src/nightScript.ts`, which lists the steps of a night in order. `src/narration.ts` holds the text of every recording, and `src/gamePlayer.ts` plays the night.

## Artwork and recordings

The pictures and voice recordings were borrowed from https://onenightwerewolf.com. They aren't mine, and I don't have permission to share them.
That site and companion app seem unmaintained. Since I love playing One Night, I felt I needed an alternative for when it went away. The official App Store(tm) app has been unavailable in my region.

## Disclaimer: Made with Claude

As a professional programmer, I am conflicted about yielding this much control. But I was also never going to find the time to craft it by hand.