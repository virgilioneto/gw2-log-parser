#!/bin/bash
docker build -f build/GW2-Elite-Insights-Parser.Dockerfile -t gw2-ei-parser .
docker build -f build/arcdps_top_stats_parser.Dockerfile -t arcdps-top-stats-parser .
docker build ./tid-converter -t tid-converter