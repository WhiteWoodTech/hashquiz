# syntax=docker/dockerfile:1
#
# HashQuiz image: `hashquiz dev` on a decks folder, the local room mode (host screen, player pages and
# WebSocket server) on the machine's network, no account and no internet needed.
#
#   docker run --rm -it -p 3030-3032:3030-3032 -v "$PWD:/data" \
#     -e HASHQUIZ_PUBLIC_HOST=<this machine's LAN IP> ghcr.io/whitewoodtech/hashquiz
#
# Ports: 3030 WebSocket server, 3031 host screen (/host/), 3032 player pages.
# /data is the working folder: decks in /data/decks (default command), optional /data/public
# (theme.css...), local solo leaderboard in /data/.hashquiz/solo.db.
# See docs/DOCKER.md.

# The package is plain JavaScript: build it once on the build platform, whatever the target platform.
FROM --platform=$BUILDPLATFORM oven/bun:1 AS build
WORKDIR /src
ENV HUSKY=0
COPY . .
# No lifecycle scripts: the root `prepare` installs git hooks, useless here.
RUN bun install --frozen-lockfile --ignore-scripts
ARG HASHQUIZ_VERSION=0.0.0-docker
# Default endpoint of the opt-in telemetry (see docs/TELEMETRY.md). The key is the public anon key,
# passed as a build secret only to keep it out of the image history.
ARG HASHQUIZ_PACK_TELEMETRY_URL=""
RUN --mount=type=secret,id=telemetry_key,required=false \
    HASHQUIZ_PACK_TELEMETRY_KEY="$(cat /run/secrets/telemetry_key 2>/dev/null || true)" \
    HASHQUIZ_PACK_TELEMETRY_URL="$HASHQUIZ_PACK_TELEMETRY_URL" \
    bun scripts/pack.ts "$HASHQUIZ_VERSION"

FROM oven/bun:1-slim
ARG HASHQUIZ_VERSION=0.0.0-docker
LABEL org.opencontainers.image.title="HashQuiz" \
      org.opencontainers.image.description="Real-time multiplayer quiz from Markdown decks: local room mode" \
      org.opencontainers.image.source="https://github.com/WhiteWoodTech/hashquiz" \
      org.opencontainers.image.url="https://hashquiz.dev" \
      org.opencontainers.image.version="$HASHQUIZ_VERSION" \
      org.opencontainers.image.licenses="LicenseRef-HashQuiz"
COPY --from=build /src/pkg /opt/hashquiz
RUN ln -s /opt/hashquiz/bin/hashquiz.js /usr/local/bin/hashquiz \
    && mkdir -p /data/decks \
    && chown -R bun:bun /data
ENV HASHQUIZ_RUNTIME=docker
WORKDIR /data
USER bun
EXPOSE 3030 3031 3032
ENTRYPOINT ["hashquiz"]
CMD ["dev", "decks"]
