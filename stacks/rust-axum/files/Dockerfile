# Build: compile a release binary in the full Rust image (dependencies cached in their own layer).
FROM rust:1-slim AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock build.rs ./
RUN mkdir src migrations && echo "fn main() {}" > src/main.rs && touch src/lib.rs \
    && cargo build --release --locked && rm -rf src
COPY src ./src
COPY migrations ./migrations
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

# Run: a small Debian image holding only the binary. Runs as a non-root user.
FROM debian:stable-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home /app app \
    && mkdir -p /app/data && chown app /app/data
WORKDIR /app
COPY --from=build /src/target/release/{{SLUG}} /usr/local/bin/{{SLUG}}
USER app
ENV HOST=0.0.0.0 PORT=8080 DATABASE_URL=sqlite:///app/data/app.db LOG_FORMAT=json
EXPOSE 8080
VOLUME ["/app/data"]
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD curl -fsS http://127.0.0.1:8080/health || exit 1
CMD ["{{SLUG}}"]
