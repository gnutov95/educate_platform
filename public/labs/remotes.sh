#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash remotes.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
    git init --bare -q -b main origin.git
    git clone -q -- origin.git work
    git -C work config user.name 'Satl Learner'
    git -C work config user.email 'learner@example.test'
    git -C work config core.hooksPath /dev/null
    git -C work config commit.gpgSign false
    printf 'workers=2\n' > work/service.env
    git -C work add -- service.env
    git -C work commit -qm 'Baseline service configuration'
    git -C work tag baseline
    git -C work push -q origin main refs/tags/baseline
    ;;
  check)
    cd -- "$workspace"
    origin=(git --git-dir=origin.git)
    base=$("${origin[@]}" rev-parse --verify baseline)
    [[ $("${origin[@]}" rev-parse main) == "$base" ]] || { echo 'Ветка main должна оставаться на baseline.' >&2; exit 1; }
    "${origin[@]}" show-ref --verify --quiet refs/heads/change/workers || { echo 'Отправь ветку change/workers в origin.' >&2; exit 1; }
    dest=refs/heads/change/workers
    "${origin[@]}" merge-base --is-ancestor "$base" "$dest"
    diff -u -- <(printf 'service.env\n') <("${origin[@]}" diff --name-only "$base" "$dest")
    diff -u -- <(printf 'workers=4\n') <("${origin[@]}" show "$dest:service.env")
    [[ $(git -C work config branch.change/workers.remote || true) == origin ]] || { echo 'Настрой upstream для ветки.' >&2; exit 1; }
    [[ $(git -C work config branch.change/workers.merge || true) == "$dest" ]] || { echo 'Upstream должен указывать на change/workers.' >&2; exit 1; }
    echo 'Зачёт: удалённая ветка готова для ревью, main сохранена, upstream настроен.'
    ;;
  *) echo 'Использование: bash remotes.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
