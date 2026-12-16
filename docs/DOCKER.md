# Docker

The `ghcr.io/whitewoodtech/hashquiz` image runs `hashquiz dev` on a decks folder: the local room mode (host
screen, player pages, WebSocket server) and local solo mode, on your network, without an account or an internet
connection. It needs Docker only, no Bun or Node.js.

## Run a decks folder

From a folder holding `decks/` (a decks repository, or any folder with `decks/<slug>/index.hashquiz.md` files):

```bash
docker run --rm -it -p 3030-3032:3030-3032 -v "$PWD:/data" \
  -e HASHQUIZ_PUBLIC_HOST=192.168.1.20 \
  ghcr.io/whitewoodtech/hashquiz
```

Then open `http://localhost:3031/host/` on the projector. The first browser that opens it controls the room: restart the
container to control it from another browser. Players scan the QR code or open
`http://<HASHQUIZ_PUBLIC_HOST>:3032/` on their phone (same Wi-Fi) and type the join code.

| Item | Value |
|---|---|
| Ports | `3030` WebSocket server, `3031` host screen (`/host/`), `3032` player pages. Publish all three. |
| `/data` | Working folder. The default command is `dev decks`, so decks are read from `/data/decks`. |
| `/data/public` | Optional, as in a decks repository: `theme.css`, `llms.txt`, images... |
| `/data/.hashquiz/solo.db` | Local solo leaderboard. It stays in your folder between runs. |
| User | `bun` (uid 1000). On Linux, if your folder is not writable by uid 1000, add `--user "$(id -u):$(id -g)"`. |

Other commands work the same way, with the image name in place of `hashquiz`:

```bash
docker run --rm -v "$PWD:/data" ghcr.io/whitewoodtech/hashquiz check decks/my-quiz/index.hashquiz.md
docker run --rm -it -p 3030-3032:3030-3032 -v "$PWD:/data" ghcr.io/whitewoodtech/hashquiz dev decks/my-quiz
docker run --rm -v "$PWD:/data" ghcr.io/whitewoodtech/hashquiz build decks --out dist
```

## The QR code and `HASHQUIZ_PUBLIC_HOST`

Inside a container, HashQuiz only sees the container's own address (`172.17.x.x`), which phones cannot reach. Set
`HASHQUIZ_PUBLIC_HOST` to the LAN IP address of the computer running Docker so that the QR code and the join link
point at it:

| System | LAN IP address |
|---|---|
| macOS | `ipconfig getifaddr en0` (Wi-Fi) |
| Linux | `hostname -I \| awk '{print $1}'` |
| Windows (WSL 2, Docker Desktop) | `ipconfig` in PowerShell, "IPv4 Address" of the Wi-Fi adapter |

On Linux you can also use `--network host` instead of `-p` and `HASHQUIZ_PUBLIC_HOST`: the container then shares
the host's network and finds its address itself.

On Windows, Docker Desktop publishes the ports on the Windows host: allow the incoming connections on ports 3030 to
3032 in the Windows firewall when it asks, or players' phones cannot connect.

## Environment variables

| Variable | Use |
|---|---|
| `HASHQUIZ_PUBLIC_HOST` | Host name or IP address put in the QR code and join link |
| `HASHQUIZ_GRACE_MS` | Time before a disconnected player leaves the game (default 60000) |
| `HASHQUIZ_TELEMETRY` | `1` to turn on the anonymous usage counters, off by default ([TELEMETRY.md](TELEMETRY.md)) |

## Tags

| Tag | Content |
|---|---|
| `latest` | Last stable release (`main`) |
| `beta` | Last beta release (`develop`) |
| `<version>` | One release, e.g. `1.0.0-beta.17` |

Images are built for `linux/amd64` and `linux/arm64` (Apple silicon, Raspberry Pi 4 and later).

## Build the image yourself

```bash
docker build -t hashquiz .
docker run --rm -it -p 3030-3032:3030-3032 -v "$PWD/tests/fixtures:/data/decks" hashquiz
```

The build stage installs the monorepo and runs `scripts/pack.ts`, the same package as npm; the final image holds
only that package on `oven/bun:1-slim`.

## Publishing

`.github/workflows/release.yml` publishes the image to GitHub Container Registry after each release, with the
release version, for both platforms. `.github/workflows/docker.yml` builds and smoke tests it on pull requests that
touch it. After the first publication, set the package visibility to public once, in the organization's
**Packages** settings, so that `docker pull` works without signing in.

## Tested on

| Platform | Status |
|---|---|
| Linux (Docker 29, amd64) | Built and run: host screen, player pages, live game over WebSocket, solo database, telemetry on and off |
| macOS (Docker Desktop) | To check |
| Windows 11 (WSL 2, Docker Desktop) | To check |
