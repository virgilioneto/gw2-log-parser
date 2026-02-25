# GW2 Elite Insights Parser (GW2EIParserCLI) - multi-stage build
# Build from repo root: docker build -f build/GW2-Elite-Insights-Parser.Dockerfile -t gw2-ei-parser .
# Run with volumes:   docker run --rm -v "$(pwd)/config:/config" -v "$(pwd)/raw-logs:/raw-logs" gw2-ei-parser -c /config/ei-config.conf /raw-logs/meu_log.evtc

# --- Build stage ---
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY modules/GW2-Elite-Insights-Parser .

RUN dotnet build GW2EI.sln -c Release

# --- Runtime stage ---
FROM mcr.microsoft.com/dotnet/runtime:8.0
RUN mkdir -p ~/.local/share ~/.config /config /raw /parsed
WORKDIR /app
COPY --from=build /src/GW2EI.bin/Release/CLI/ .

VOLUME ["/config", "/raw", "/parsed"]

ENTRYPOINT ["dotnet", "/app/GuildWars2EliteInsights-CLI.dll"]
CMD ["-h"]
