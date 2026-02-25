# arcdps Top Stats Parser (TW5_parse_top_stats_detailed.py)
# Build from repo root: docker build -f build/arcdps_top_stats_parser.Dockerfile -t arcdps-top-stats-parser .
# Run: docker run --rm -v "$(pwd)/input:/input" arcdps-top-stats-parser /input

FROM python:3-slim

WORKDIR /app

# Copy project
COPY modules/arcdps_top_stats_parser .

# Install pipreqs, generate requirements and install dependencies
RUN pip install pipreqs \
    && pipreqs . --force \
    && pip install -r requirements.txt

VOLUME ["/json"]

ENTRYPOINT ["python3", "TW5_parse_top_stats_detailed.py"]
CMD ["--help"]
