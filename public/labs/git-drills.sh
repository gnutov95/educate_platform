#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
exercise=${2:-}
workspace=${3:-}
usage() { echo 'Использование: bash git-drills.sh setup|check ИДЕНТИФИКАТОР ПУТЬ' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$exercise" in
  stage-only|amend-local|revert-shared|restore-path|stash-context|resolve-merge|find-regression|worktree-hotfix|release-tag) ;;
  *) usage ;;
esac
commit() { git add -- "$1"; git commit -qm "$2"; }
same() { diff -u -- <(printf '%s\n' "$1") -; }

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    git init --quiet --initial-branch=main
    git config user.name 'Satl Learner'
    git config user.email 'satl-lab@example.test'
    git config commit.gpgSign false
    git config core.hooksPath /dev/null
    printf 'workers=2\n' > service.env
    printf 'timeout=5\n' > runtime.env
    git add -- service.env runtime.env
    git commit -qm 'Working baseline'
    git tag baseline
    case "$exercise" in
      stage-only|restore-path)
        printf 'workers=4\n' > service.env
        printf 'timeout=8\n' > runtime.env
        ;;
      amend-local)
        printf 'workers=4\n' > service.env
        commit service.env 'wip'
        printf 'workers=6\n' > service.env
        ;;
      revert-shared)
        printf 'workers=0\n' > service.env
        commit service.env 'Apply faulty limit'
        git tag deployed
        printf 'timeout=9\n' > runtime.env
        commit runtime.env 'Extend timeout budget'
        git tag before-recovery
        ;;
      stash-context)
        printf 'workers=4\n' > service.env
        printf 'operator notes\n' > notes.txt
        ;;
      resolve-merge)
        git switch -qc incoming
        printf 'workers=3\n' > service.env
        commit service.env 'Raise worker count'
        git switch -q main
        printf 'workers=2\nregion=eu\n' > service.env
        commit service.env 'Select deployment region'
        git tag before-merge
        ;;
      find-regression)
        for workers in 3 4 0 0 0; do
          printf 'workers=%s\n' "$workers" > service.env
          git add -- service.env
          git -c commit.gpgSign=false commit --allow-empty -qm "Capacity trial $workers"
        done
        git tag bad-release
        cat > probe.sh <<'SH'
#!/bin/sh
grep -Eq '^workers=[1-9][0-9]*$' service.env
SH
        printf '/probe.sh\n/results.txt\n' >> .git/info/exclude
        ;;
      worktree-hotfix|release-tag) ;;
    esac
    ;;
  check)
    cd -- "$workspace"
    verify() {
      case "$exercise" in
        stage-only)
          [[ $(git rev-parse HEAD) == $(git rev-parse baseline) && $(git diff --cached --name-only) == service.env ]] &&
            git show :service.env | same 'workers=4' &&
            cat runtime.env | same 'timeout=8'
          ;;
        amend-local)
          [[ $(git rev-parse HEAD^) == $(git rev-parse baseline) && $(git show -s --format=%s) == 'Tune worker capacity' ]] &&
            git show HEAD:service.env | same 'workers=6' && [[ -z $(git status --porcelain) ]]
          ;;
        revert-shared)
          [[ $(git rev-parse HEAD^) == $(git rev-parse before-recovery) ]] &&
            git show HEAD:runtime.env | same 'timeout=9' &&
            git show HEAD:service.env | same 'workers=2'
          ;;
        restore-path)
          git diff --quiet -- service.env &&
            git diff --cached --quiet &&
            cat runtime.env | same 'timeout=8'
          ;;
        stash-context)
          [[ -z $(git status --porcelain) && $(git rev-parse HEAD) == $(git rev-parse baseline) ]] &&
            [[ $(git log -1 --format=%s refs/stash) == *'shift handoff' ]] &&
            git show refs/stash:service.env | same 'workers=4' &&
            git show 'refs/stash^3:notes.txt' | same 'operator notes'
          ;;
        resolve-merge)
          git merge-base --is-ancestor incoming HEAD &&
            git merge-base --is-ancestor before-merge HEAD &&
            [[ $(git rev-list --parents -n 1 HEAD | wc -w) == 3 && -z $(git status --porcelain) ]] &&
            git show HEAD:service.env | same $'workers=3\nregion=eu'
          ;;
        find-regression)
          local expected
          expected=$(git log --reverse --format=%H -S 'workers=0' bad-release -- service.env | sed -n '1p') || return 1
          [[ -n "$expected" && -f results.txt && $(cat results.txt) == "$expected" ]] &&
            [[ $(git symbolic-ref --short HEAD) == main && $(git rev-parse HEAD) == $(git rev-parse bad-release) ]]
          ;;
        worktree-hotfix)
          [[ -d hotfix && $(git symbolic-ref --short HEAD) == main && $(git rev-parse HEAD) == $(git rev-parse baseline) ]] &&
            [[ $(git -C hotfix symbolic-ref --short HEAD) == hotfix/timeout && $(git -C hotfix rev-parse HEAD^) == $(git rev-parse baseline) ]] &&
            git -C hotfix show HEAD:runtime.env | same 'timeout=7' &&
            [[ $(git worktree list --porcelain | grep -cx 'branch refs/heads/hotfix/timeout') == 1 ]]
          ;;
        release-tag)
          [[ $(git cat-file -t refs/tags/v1.4.0 2>/dev/null) == tag ]] &&
            [[ $(git rev-parse 'v1.4.0^{commit}') == $(git rev-parse baseline) ]] &&
            git for-each-ref --format='%(contents:subject)' refs/tags/v1.4.0 | same 'Verified release 1.4.0'
          ;;
      esac
    }
    if ! verify; then echo 'История или рабочее состояние пока не совпадает с условиями.' >&2; exit 1; fi
    echo 'Зачёт: состояние Git проверено.'
    ;;
  *) usage ;;
esac
