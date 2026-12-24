#!/usr/bin/env bash
# Prints `same=true` when the commit on `main` that is checked out is, file for file, what its pull request just passed
# CI with. Checking it again finds nothing, unless a check does more on main than in a pull request: keep such a check out
# of what this skips. Prints `same=false` when it is not, or when GitHub does not answer.
#
# Needs $GH_TOKEN, $GITHUB_REPOSITORY, $BEFORE (what main was before the push), and the commit's parent in the checkout.
set -uo pipefail

ask() { gh api "repos/$GITHUB_REPOSITORY/$1" --jq "$2"; }

same() {
  local commit parent tree pull number head checks
  commit="$(git rev-parse HEAD)" && parent="$(git rev-parse HEAD^)" && tree="$(git rev-parse 'HEAD^{tree}')" || return 1
  # One commit was pushed, not several.
  [[ "$parent" == "$BEFORE" ]] || return 1
  pull="$(ask "commits/$commit/pulls" \
    ".[] | select(.merged_at != null and .merge_commit_sha == \"$commit\" and .base.ref == \"main\") | \"\(.number) \(.head.sha)\"")" || return 1
  read -r number head <<<"$pull"
  [[ "$head" =~ ^[0-9a-f]{40}$ ]] || return 1
  # A new base starts no run, so the last one may have tested the pull request with another branch than main.
  [[ "$(ask "issues/$number/events?per_page=100" \
    '[.[] | select(.event | IN("base_ref_changed", "automatic_base_change_succeeded"))] | length')" == 0 ]] || return 1
  # With all of main in the pull request, the merge that CI tested was the pull request itself.
  [[ "$(ask "compare/$parent...$head" .merge_base_commit.sha)" == "$parent" ]] || return 1
  [[ "$(ask "commits/$head" .commit.tree.sha)" == "$tree" ]] || return 1
  checks="$(ask "commits/$head/check-runs?check_name=ci-passed" \
    '[.check_runs[] | select(.app.slug == "github-actions") | .conclusion] | unique | tojson')" || return 1
  [[ "$checks" == '["success"]' ]]
}

if same; then echo same=true; else echo same=false; fi
