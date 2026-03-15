#!/bin/bash
ELITE_INSIGHTS_PARSER_REPO="https://github.com/baaron4/GW2-Elite-Insights-Parser.git"
ELITE_INSIGHTS_PARSER_TAG="v3.19.0.1"
ARCDPS_TOP_STATS_PARSER_REPO="https://github.com/Drevarr/arcdps_top_stats_parser.git"
ARCDPS_TOP_STATS_PARSER_TAG="v3.6.6.0-TW"

# Função para verificar existência, clonar e checar tag do repositório
check_and_update_repo() {
  local repo_url="$1"
  local repo_dir="./modules/$2"
  local repo_tag="$3"

  if [ ! -d "$repo_dir" ]; then
    echo "Repositório $repo_dir não existe. Clonando..."
    git clone "$repo_url" "$repo_dir"
    cd "$repo_dir" || exit 1
    git fetch --tags
    git checkout "tags/$repo_tag" -q
    cd ../../
  else
    echo "Repositório $repo_dir já existe. Verificando tag..."
    cd "$repo_dir" || exit 1
    git fetch --tags
    current_tag=$(git describe --tags --exact-match 2>/dev/null)
    if [ "v$current_tag" = "$repo_tag" ] || [ "$current_tag" = "$repo_tag" ]; then
      echo "Repositório $repo_dir já está na tag $repo_tag."
    else
      echo "Trocando para tag $repo_tag em $repo_dir."
      git checkout "tags/$repo_tag" -q
    fi
    cd ../../
  fi
}

# Checando ELITE_INSIGHTS_PARSER_REPO
check_and_update_repo "$ELITE_INSIGHTS_PARSER_REPO" "GW2-Elite-Insights-Parser" "$ELITE_INSIGHTS_PARSER_TAG"

# Checando ARCDPS_TOP_STATS_PARSER_REPO
check_and_update_repo "$ARCDPS_TOP_STATS_PARSER_REPO" "arcdps_top_stats_parser" "$ARCDPS_TOP_STATS_PARSER_TAG"

cp -r modules/arcdps_top_stats_parser/example_output/TW5_Top_Stat_Parse.html ./0-detail.html
