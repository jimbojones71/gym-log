# Gym Log

A workout logbook for one phone. It works offline, needs no account, and keeps everything in the
phone's own storage.

## Run it

```
npm install
npm run dev        # development server
npm test           # unit tests
npm run build      # type check, then build into dist/
npm run preview    # serve dist/, with the service worker
npm run icons      # redraw the icons after editing scripts/make-icons.mjs
```

The service worker only exists in a build, so use `build` and `preview` to try offline behaviour.

## Deploy to GitHub Pages

1. Create a repository on GitHub and push this one to its `main` branch.
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` now runs the tests, builds and deploys. If the first run failed because
   Pages wasn't switched on yet, re-run it from the **Actions** tab.

The app ends up at `https://<user>.github.io/<repo>/`. The workflow works out that path itself. For
local builds the path is `/gym-log/`, set in `vite.config.ts`.

On a free GitHub plan, Pages needs a public repository. That publishes the code, never your
workouts, which stay on the phone.

## Install on the phone

1. Open the address above in Chrome.
2. Tap **⋮ > Add to Home screen > Install**.
3. Long-press the new icon for **Start next workout**, which opens the routine you did least recently.

Install from the final address. Storage belongs to the web address (`<user>.github.io`), so moving
to a different one starts empty. To move, export JSON at the old address and import it at the new one.

New versions install themselves the next time the app is opened with a connection. If a workout is
in progress, the new version waits until the app is next opened.

## Back up

The phone holds the only copy, and clearing Chrome's site data deletes it. **Settings > Export JSON**
saves everything except a workout in progress, and **Import JSON** restores it. Chrome doesn't allow
sharing `.json` files, so **Share** sends the backup as `.json.txt`. Import accepts both.

## Debug on the phone over USB

1. On the phone: **Settings > About phone > Software information**, tap **Build number** seven times.
   Then turn on **USB debugging** in **Settings > Developer options**.
2. Connect the phone by USB and accept the prompt on its screen.
3. On the computer, open `chrome://inspect/#devices` in Chrome and click **inspect** under Gym Log.
   Stored data is under **Application > IndexedDB > gym-log**.

To run a local build on the phone, click **Port forwarding** on that page and add `4173` →
`localhost:4173`. Then run `npm run build` and `npm run preview`, and open
`http://localhost:4173/gym-log/` on the phone. Use `localhost` rather than the computer's IP address:
service workers, wake lock and sharing only work over HTTPS or on `localhost`.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/db/types.ts` | **The data schema**: every shape that is stored |
| `src/db/schema.ts` | `SCHEMA_VERSION`, the tables, and how to add a migration |
| `src/db/seed.ts` | First-launch routines and default settings |
| `src/db/*.ts` | Everything that writes to storage |
| `src/logic/` | The rules, as plain functions with no storage or browser code |
| `src/device/` | Vibration, sound, wake lock, download and share |
| `src/screens/` | One file per screen |
| `src/timers.ts` | Watches running timers and sets off the alert |

Nothing important lives in React state. A tap writes to IndexedDB, and the screen redraws from what
was stored. That is why a workout survives the app being killed at any moment.
