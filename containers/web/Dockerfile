# syntax=docker/dockerfile:1.4
FROM golang:1.23-bookworm AS docs-generate
WORKDIR /app
ENV GOTOOLCHAIN=go1.26.11
RUN apt-get update && apt-get install -y --no-install-recommends git \
  && rm -rf /var/lib/apt/lists/*
COPY backend/go.mod backend/go.sum ./backend/
RUN --mount=type=cache,id=goforj-go-mod,target=/go/pkg/mod \
  --mount=type=cache,id=goforj-go-build,target=/root/.cache/go-build \
  cd backend && go mod download
COPY backend/ ./backend/
COPY docs/ ./docs/
COPY ai/ ./ai/
RUN --mount=type=cache,id=goforj-docs-temp,target=/tmp/goforj-docs \
  --mount=type=cache,id=goforj-go-mod,target=/go/pkg/mod \
  --mount=type=cache,id=goforj-go-build,target=/root/.cache/go-build \
  cd backend && go run . docs:generate

FROM node:24-bookworm-slim AS docs-build
ARG GA_MEASUREMENT_ID
ENV GA_MEASUREMENT_ID=${GA_MEASUREMENT_ID}
ENV GOTOOLCHAIN=go1.26.11
ENV PATH="/usr/local/go/bin:${PATH}"
WORKDIR /app/docs
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=docs-generate /usr/local/go/ /usr/local/go/
COPY docs/package.json docs/package-lock.json ./
RUN --mount=type=cache,id=goforj-npm-cache,target=/root/.npm \
  npm ci --include=dev
COPY --from=docs-generate /app/docs/ ./
COPY --from=docs-generate /app/ai/ /app/ai/
COPY bin/ /app/bin/
COPY benchmarks/ /app/benchmarks/
# Packaging supplies a fresh value so a new framework release cannot reuse stale version metadata.
ARG RELEASE_METADATA_REFRESH=manual
RUN --mount=type=cache,id=goforj-go-mod,target=/go/pkg/mod \
  --mount=type=cache,id=goforj-go-build,target=/root/.cache/go-build \
  test -n "${RELEASE_METADATA_REFRESH}" && node ../bin/refresh-release.mjs \
  && node ../bin/generate-library-badge-dimensions.mjs \
  && NODE_ENV=production npm run build

FROM golang:1.23-bookworm AS backend-build
WORKDIR /app
ENV GOTOOLCHAIN=go1.26.11
COPY backend/go.mod backend/go.sum ./backend/
RUN --mount=type=cache,id=goforj-go-mod,target=/go/pkg/mod \
  --mount=type=cache,id=goforj-go-build,target=/root/.cache/go-build \
  cd backend && go mod download
COPY backend/ ./backend/
COPY --from=docs-build /app/docs/.vitepress/dist ./backend/frontend/dist
RUN --mount=type=cache,id=goforj-go-mod,target=/go/pkg/mod \
  --mount=type=cache,id=goforj-go-build,target=/root/.cache/go-build \
  cd backend && CGO_ENABLED=0 go build -o /app/bin/docs .

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=backend-build /app/bin/docs /app/docs
EXPOSE 3000
ENTRYPOINT ["/app/docs", "http:serve", "--port", "3000"]
