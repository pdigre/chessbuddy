# ChessBuddy multistage build
# docker build --no-cache --progress=plain .
# docker compose up --build -d

# Builder Frontend
FROM oven/bun:1.5.0 AS fe-builder
WORKDIR /usr/src/app
COPY public ./public
COPY core ./core
COPY server ./server
COPY react ./react
COPY wc ./wc
COPY angular ./angular
RUN mkdir assets

WORKDIR /usr/src/app/core
RUN bun install
RUN bun run test

RUN echo "Installing dependencies and building react..."
WORKDIR /usr/src/app/react
RUN bun install
RUN bun run test
RUN bun run build
RUN cp dist/assets/* ../assets

RUN echo "Installing dependencies and building wc..."
WORKDIR /usr/src/app/wc
RUN bun install
RUN bun run test
RUN bun run build
RUN cp dist/assets/* ../assets

RUN echo "Installing dependencies and building angular..."
WORKDIR /usr/src/app/angular
RUN bun install
RUN bun run test
RUN bun run build
RUN cp dist/assets/* ../assets

RUN echo "Installing backend server ..."
WORKDIR /usr/src/app/server
RUN bun install
RUN bun run test
RUN echo "Starting version 0.43.0"
# Run Backend / server
ENTRYPOINT ["bun", "serve.ts"]
