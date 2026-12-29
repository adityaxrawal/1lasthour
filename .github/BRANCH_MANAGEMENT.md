# Branch Management & Protection Guide

Direct pushes, force-pushes, branch deletions, and branch creations are strictly blocked on all protected backend branches (`dev-be`, `prod-be`) with **zero bypass actors** (including repository admins).

Because backend and frontend live on orphan branches in the same repository (`adityaxrawal/1lasthour`), protection is enforced by the dedicated **Backend Branch Push Protection** GitHub Ruleset so status checks never deadlock across stacks.

## Active Ruleset: Backend Branch Push Protection (`dev-be`, `prod-be`)

- **Enforcement**: Active
- **Bypass actors**: None (no one can push directly or bypass checks)
- **Rules**:
  - Restrict creations, updates, and deletions
  - Block force pushes (`non_fast_forward`)
  - Allow `merge`, `squash`, and `rebase` merge methods (use **Squash and merge** for feature PRs into `dev-be`, and **Create a merge commit** for `dev-be → prod-be` releases so the merge base advances)
  - Require a pull request before merging (`required_review_thread_resolution: true`, `dismiss_stale_reviews_on_push: true`)
  - Require status checks to pass and branch to be up to date (`strict_required_status_checks_policy: true`):
    - `CI Pipeline Passed` (gates `static-analysis`, `typecheck`, `test`, `security`, and `build`)

> **Note for solo maintainer vs team**: `required_approving_review_count` is currently `0` so the solo owner can merge their own PRs after CI passes (GitHub forbids self-approval). When adding a second reviewer, set `required_approving_review_count: 1` and enable `require_code_owner_review: true`.

## Code Owners

`.github/CODEOWNERS` assigns ownership to `@adityaxrawal`.

## Standard Workflow

1. Create a feature branch off `dev-be`: `git checkout -b feat/your-change dev-be`
2. Commit changes and push the feature branch: `git push -u origin feat/your-change`
3. Open a Pull Request targeting `dev-be` (or `prod-be` for releases).
4. Wait for `CI Pipeline Passed` to succeed and resolve any review threads.
5. Merge **feature → `dev-be`** via **Squash and merge** (feature branch is deleted automatically).
6. Promote **`dev-be → prod-be`** via **Create a merge commit** (not Squash and merge) so Git advances the merge base and future releases do not hit false conflicts.
