# Lantern Hour

A web app that narrates the night for One Night and Daybreak games played with your own physical deck of cards. Run from a phone, tablet, or laptop: it tells everyone when to close their eyes, calls each role in turn, and keeps the time during the discussion where you collectively decide whom to murder.

- Pick your cards and the number of players, and the app shows how many cards you need to set the table.
- Pause, go back or skip at any time. A game survives a page refresh.
- After the first visit it also works offline.

<p align="center">
  <img src="./img/phone-new-game.png" width="24%" align="middle" alt="Setting up a new game on a phone" />
  <img src="./img/browser-game.png" width="70%" align="middle" alt="The start of the night in a browser on a laptop" />
</p>

## Playing it online

Open https://stevenodb.github.io/lantern/ and add it to your phone's Home Screen. That's enough for offline use and for keeping the screen on.

How to add it:

- iPhone: [Safari](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) or [Chrome](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DiOS)
- Android: [Chrome](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid)

This version comes without the original [artwork and recordings](#artwork-and-recordings): it shows names instead of pictures, and your device's own voice reads the lines. On an iPhone, you can [download a better voice](#a-better-voice-on-an-iphone). To play with the originals, run the game yourself. To take that version with you without keeping the web server running, see [Offline on your own phone](#offline-on-your-own-phone).

## Running it yourself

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

To see the version without artwork and recordings, as it is online, run `pnpm serve:public` and open http://localhost:4174.

`pnpm build` puts the finished site in `dist/`, ready for any web server. Without Https, browsers don't allow offline use or keeping the screen on. For your own network, see below.

## Offline on your own phone

This serves the game over HTTPS on your own network, with [mkcert](https://github.com/FiloSottile/mkcert). Your computer only has to be on for the first visit and for updates.

On your computer, use its own name instead of `epona.local`, here and under `allowedHosts` in `vite.config.ts`:

```sh
brew install mkcert
mkcert -install
mkdir -p certs
mkcert -cert-file certs/cert.pem -key-file certs/key.pem epona.local localhost
pnpm serve:https
```

On an iPhone:

1. AirDrop `rootCA.pem` to it. `open "$(mkcert -CAROOT)"` shows you the file. Never share `rootCA-key.pem`, which is next to it: whoever has that can pose as any website to your phone.
2. Install the profile under Settings > General > VPN & Device Management.
3. **Turn it on under Settings > General > About > Certificate Trust Settings.** An installed profile isn't trusted yet, and without this step the page just stalls.
4. Open `https://epona.local:4173` in Safari and add it to the Home Screen.
5. Open it from the Home Screen while your computer is still serving, and give it a minute to save its files.

The certificate lasts a little over two years. After that, run the last `mkcert` command again. To undo everything, remove the profile from the phone and run `mkcert -uninstall`.

## A better voice on an iPhone

The online version has no recordings, so your iPhone reads every line. If you run the game yourself, it only does that when a recording fails to load. The voice Daniel (Enhanced) sounds best:

1. Connect to Wi-Fi, as the download can be 100 MB or more.
2. Go to Settings > Accessibility > Read & Speak > Voices. Before iOS 26, "Read & Speak" was called "Spoken Content".
3. Choose English, then Voice, and find Daniel (Enhanced) in the list.
4. Download it. You don't have to select it.
5. Start a night in the online version to hear it.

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

The pictures and voice recordings were borrowed from https://onenightwerewolf.com. They aren't mine, and I don't have permission to share them. They can be inserted into this app with the `util/build_assets.py` script and [the original Mac app](http://onenightwerewolf.com/downloads/One%20Night%20Mac.zip) (use curl or a browser that doesn't enforce Https).

```shell
uv run util/build_assets.py ~/Downloads/"One Night.app"
```

That site and companion app seem unmaintained. Since I love playing One Night, I felt I needed an alternative for when it went away. The official App Store(tm) app has been unavailable in my region.

The lantern, in the app icon and during the night, is based on [Pixelated lantern illustration](https://www.vecteezy.com/-/73920477-pixelated-lantern-illustration-with-ornate-detailing-and-glowing-emerald-light-source) by Wildan 5 on [Vecteezy](https://www.vecteezy.com), used under its Free License, which requires this credit.

## Disclaimer: Made with Claude

As a professional programmer, I am conflicted about yielding this much control. But I was also never going to find the time to craft it by hand.
