FROM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS build
RUN apk add --no-cache gcc musl-dev sqlite-dev
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY main.go ./
RUN go build -mod=readonly -tags libsqlite3 -o /models .

FROM composer:2@sha256:e9b7acaf51666397cca0df2e570b7e1bf01a3bb8154737244025b6e215baaa0e
WORKDIR /bench
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-plugins --no-interaction --prefer-dist --classmap-authoritative
COPY --from=build /models /usr/local/bin/models
COPY eloquent.php fixture.sql state.sql ./
ENV GOMAXPROCS=1
ENTRYPOINT []
