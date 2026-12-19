# Build: restore first (cached while no .csproj or props file changes), then publish the server only.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY global.json Directory.Build.props Directory.Packages.props .globalconfig .editorconfig ./
COPY src/Core/Core.csproj src/Core/
COPY src/Server/Server.csproj src/Server/
RUN dotnet restore src/Server/Server.csproj
COPY src/Core src/Core
COPY src/Server src/Server
RUN dotnet publish src/Server/Server.csproj --no-restore --configuration Release --output /app

# Run: the ASP.NET Core runtime only, as the image's non-root "app" user.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app .
USER $APP_UID
ENV ASPNETCORE_HTTP_PORTS=8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_gcServer=0
EXPOSE 8080
# Readiness, not liveness: "healthy" means the server also reaches its database, so a server that cannot (wrong
# password, migrate skipped) shows as unhealthy in `docker compose ps` and deploy/deploy.sh does not report success.
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 CMD curl -fsS http://127.0.0.1:8080/health/ready || exit 1
ENTRYPOINT ["dotnet", "{{SLUG_PASCAL}}.Server.dll"]
