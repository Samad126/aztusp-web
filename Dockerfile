# package.json with the version blanked. Every release changes the version, which would otherwise make Docker
# install all the packages again although no dependency changed.
FROM oven/bun:1 AS manifest
WORKDIR /app
COPY package.json ./
RUN bun -e 'const p = await Bun.file("package.json").json(); p.version = "0.0.0"; await Bun.write("package.json", JSON.stringify(p))'

FROM oven/bun:1 AS build
WORKDIR /app
COPY --from=manifest /app/package.json ./
COPY bun.lock ./
# The download cache outlives the build, so a changed dependency list only fetches what is new.
ENV BUN_INSTALL_CACHE_DIR=/bun-cache
RUN --mount=type=cache,target=/bun-cache bun install --frozen-lockfile
COPY . .
RUN bun run build

# Runs as an unprivileged user (uid 101) and listens on 8080, so the container needs no root and no port below 1024.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY deploy/docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/docker/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
