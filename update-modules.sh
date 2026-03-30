#!/bin/bash
ELITE_INSIGHTS_PARSER_REPO="https://github.com/baaron4/GW2-Elite-Insights-Parser.git"
ARCDPS_TOP_STATS_PARSER_REPO="https://github.com/Drevarr/arcdps_top_stats_parser.git"

# Obtém a última tag publicada no repositório remoto (ordenação por versão)
get_latest_remote_tag() {
  local repo_url="$1"
  git ls-remote --tags --sort="version:refname" "$repo_url" 2>/dev/null | tail -1 | sed 's|.*/||; s|\^{}||'
}

# Retorna 0 se a primeira versão for maior que a segunda (para sort -V)
version_gt() {
  local a="$1"
  local b="$2"
  [ -z "$b" ] && return 0
  [ "$a" = "$b" ] && return 1
  [ "$(printf '%s\n' "$a" "$b" | sort -V | tail -1)" = "$a" ] && return 0
  return 1
}

# Verifica existência, clona ou atualiza para a última tag se for maior que a atual
check_and_update_repo() {
  local repo_url="$1"
  local repo_dir="./modules/$2"

  echo "Obtendo última tag de $repo_url ..."
  latest_tag=$(get_latest_remote_tag "$repo_url")
  if [ -z "$latest_tag" ]; then
    echo "Erro: não foi possível obter tags de $repo_url"
    return 1
  fi
  echo "Última tag publicada: $latest_tag"

  if [ ! -d "$repo_dir" ]; then
    echo "Repositório $repo_dir não existe. Clonando e fazendo checkout em $latest_tag..."
    git clone "$repo_url" "$repo_dir"
    cd "$repo_dir" || exit 1
    git fetch --tags
    git checkout "tags/$latest_tag" -q
    cd ../../
  else
    cd "$repo_dir" || exit 1
    git fetch --tags -q
    current_tag=$(git describe --tags --exact-match 2>/dev/null)
    if [ -z "$current_tag" ]; then
      current_tag=$(git describe --tags 2>/dev/null | sed 's/-.*//')
    fi
    echo "Tag atual em $repo_dir: ${current_tag:-'(não em uma tag)'}"

    if version_gt "$latest_tag" "$current_tag"; then
      echo "Trocando para tag $latest_tag em $repo_dir (era $current_tag)."
      git checkout "tags/$latest_tag" -q
    else
      echo "Repositório $repo_dir já está na última tag ($latest_tag). Nada a fazer."
    fi
    cd ../../
  fi
}

# Atualizar GW2-Elite-Insights-Parser
check_and_update_repo "$ELITE_INSIGHTS_PARSER_REPO" "GW2-Elite-Insights-Parser"

# Atualizar arcdps_top_stats_parser
check_and_update_repo "$ARCDPS_TOP_STATS_PARSER_REPO" "arcdps_top_stats_parser"

cp -r modules/arcdps_top_stats_parser/example_output/TW5_Top_Stat_Parse.html ./0-detail.html
