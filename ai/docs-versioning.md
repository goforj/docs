# Documentation Versioning

This file defines how GoForj documentation versions should work.

## Current State

The checked-in release metadata at `docs/.vitepress/data/release.json` is the current-version source for public docs. The root public docs follow the active development line and may include implemented behavior that has not shipped yet.

The root site is the active documentation line. It should be treated as current source behavior until the project needs multiple simultaneously published documentation lines.

The navigation badge says "Public beta" and links to `/versions/#public-beta`. It communicates framework maturity, not the documentation branch or a library's stability. Keep the public beta policy, early-adopter invitation, and upgrade expectations on the Versions page. The homepage and getting-started pages should invite self-service adoption and link to that policy. Keep unreleased changes in the working draft.

The version label must be checked against the latest framework release before publication. Internal plans, the VitePress navigation, `/versions/`, and the changelog must not carry different current-version values.

## Publish release notes

Each numbered framework tag has one Markdown page in `docs/versions/releases/`. The changelog reads these pages at build time. Keep the explanation, code, measurements and migration advice on the page so a link to a version works on its own. Keep unshipped work out of the numbered history.

### Gather the evidence

From the docs checkout, fetch the framework tags and prepare a report. Replace the example version with the tag under review. Set `GOFORJ_ROOT` to the framework checkout if it isn't a sibling. The command uses the local tags and read access through GitHub CLI. It writes only to stdout.

```bash
git -C "${GOFORJ_ROOT:-../goforj}" fetch --tags
cd docs
npm run release:prepare -- v0.60.0
```

1. Check the release date in UTC, the previous numbered tag, the commits and the upgrade documents. For a tag without a published release, inspect the tagged commit directly and use its UTC source date. Never infer a publication date from a commit.
2. Compare the tagged framework `go.mod` and generated Project pins in `internal/coredeps/modules.go`. Inspect the templates and nested modules for the affected features. Read each changed library's intervening tags, including driver tags. The report surfaces pin changes and PR media. It cannot establish which behavior users get.
3. Check standalone releases between the two publication dates, even for libraries whose pins stayed the same. Label standalone changes explicitly. Give the actual version a Project adopts. Link to evidence in the release, tagged code or PR.
4. Run each example against the version it describes. Record the input, result and relevant environment. Remove credentials and real customer data.

### Write the page

Copy the structure of `docs/versions/releases/v0.60.0.md`. Name the file after the tag. Start the title and H1 with the tag and a middle dot. Describe the developer's result in the headline. Give the concrete use case in the description. Use the same date, provenance link and Go minimum in the byline and metadata.

| Field | Editorial rule |
| --- | --- |
| `date`, `provenance`, `go` | Quote the ISO date and three-part minimum Go version. Use `release` or `source`. The comparison derives compiler increases from adjacent tags. |
| `changes` | Group individual changes under `Features`, `Performance`, `Fixes` or `Maintenance`. Give each area a concrete result that stands on its own in the timeline. Use several groups when needed. |
| `libraries` | List affected libraries. Match the archive spelling in both this list and the area names under `changes` so library and topic filters work together. |
| `upgrades` | Map each affected area to its own instruction. Use Code, Configuration, Database and Operations where applicable. Say who needs to act, what to change and when. |
| `breaking` | Set to true only for a verified incompatibility. Describe the old behavior, replacement and migration in the notes. A version bump alone proves nothing. |
| `measurement`, `metric`, `metricArea` | Name the measured Performance area in `metricArea`. Pair the before and after values with a short label. Link to the workload, environment and sample method. See v0.59.0. |

A release can appear in several filters. Topic filters narrow the highlights. Full notes and examples follow each matching release. Keep the upgrade steps below the changes. Check each filter alone and together with a library selection.

```yaml
changes:
  Features:
    ORM: "Map SQL results directly into Go structs with RawAs."
  Performance:
    ORM: "Reuse the active transaction for calls without hooks."
libraries: ["ORM"]
```

The timeline renders everything after the release page’s “All releases” byline. Keep the byline in place and write the examples once on the release page. For a recording, use a picture element beside the feature with a tightly cropped GIF, descriptive alt text and a reduced-motion PNG in `docs/public/assets/releases/`. Check that scrolling loads older entries, code copies correctly and each image appears once.

Lead with the most useful change. Put short runnable examples beside the result. Give significant library changes their own headings and explain what the reader can now do. For a fix, give the former symptom and a way to verify the correction. Omit empty sections. Keep all upgrade instructions visible. Separate schema or persisted-data changes from runtime behavior and deployment order.

### Write upgrade instructions for each audience

Use one entry for each affected area, in the order readers should address them. The comparison lists these steps even if a reader jumps over intermediate versions. State the applicable versions for temporary workarounds. Omit the entire mapping for a release that needs no action.

```yaml
upgrades:
  Database: "Translate SQL migrations to typed Go before rendering."
  Code: "Review custom lifecycle providers for duplicate registrations."
  Configuration: "Check the Lighthouse remote access setting for remote agents."
  Operations: "Rebuild each App and test shutdown and agent connections."
```

For a substantial release, open with the main change and a usable example. Give the affected library version and behavior, benchmark evidence, compatibility changes with replacement code, and upgrade checks where relevant. Keep small fixes brief. Check previous and next links in version order. Search for a framework tag and select a library badge on the matching result. The framework release should stay visible. To look up a standalone release that shares the same version, type the library name and tag together. Expand the library results, open an entry and use Back to check that the list stays expanded.

### Check what the summary left out

Compare the draft against the published release, the tagged upgrade instructions and merged PRs. For each user-visible change, cover it here or confirm that another section already does. In particular, check the behavior of existing Projects, custom implementations and scripts. Check the first release that shipped a change because later upgrade documents can repeat older instructions.

For every measurement, record what was timed, the baseline, hardware, sample size and cache state where available. For a migration, include one way to verify success and any rollback constraint. Use a specific heading above the example. The timeline uses the rendered heading IDs for section links and counts Go, shell and dotenv examples automatically.

### Check upstream coverage

The read-only **Release coverage** workflow runs daily at 12:17 UTC on the default branch and supports manual runs. Follow up on a failed run by checking the log for missing tags, dependency changes or a GitHub request error. The workflow never edits the archive or deploys the site.

Run `npm run release:audit` from `docs/` before drafting and again after syncing. The command uses authenticated, read-only GitHub CLI requests. It discovers public GoForj repositories, including archived libraries, and paginates tags and releases. It compares all numbered framework tags with the release pages and checks each library tag against the first framework cutoff at or after its release or recorded source date. It also checks release dates, current root versions, the latest tag on each published driver or tool, Go requirements at those tags and nested releases outside the root sequence. A clean offline build alone cannot detect an upstream release.

Review tag-only dates against the source commits. Read the changelog or diff at each changed tag, even when a driver and its parent share a version number. The audit checks coverage and metadata. It cannot judge whether a short entry explains the behavior or migration well enough.

Keep the exclusions in `docs/.vitepress/scripts/audit-library-releases.mjs` narrow. The framework, docs site, organization profile, Harbor application and temporary regexp test have separate purposes. Numbered prereleases, moving aliases, examples, integration harnesses and documentation modules stay out of the stable library history. The imported Process and httpclient tag prefixes preserve Execx and HTTPX history. Check the original module path before adding another exception.

### Include every standalone library release

1. Update the numbered root entries in `docs/versions/libraries.md`. In the Topics column, list every applicable change group separated by a comma and space. Use the same four names as the timeline. Maintain separately versioned drivers and helpers in their own section. Review them when a framework pin changes.
2. In `docs/.vitepress/data/library-periods.json`, group each root tag under the first framework release at or after its publication. Use UTC publication times to resolve multiple releases on one day. For historical entries with only a source date, the backfill uses the end of the UTC day. Order those periods by date because early framework tags can run backwards in version order. A period records timing. It does not imply adoption.
   If a library ships after the latest framework release, use the `sinceLatest` group. Describe it under `## Since GoForj vX.Y.Z {#since-latest}` in the archive, including the framework pin where relevant. Add an explicit heading ID such as `{#orm-v0-7-0}` for a detailed example so library searches can link to it. On the next framework release, move those entries into their period and carry the examples and migration instructions into the new page. Remove the group and introduction if nothing remains after the cutoff. Check UTC timestamps when both releases land on the same day.
3. Use the archive name and a space-separated list of tags, for example `"Cache": "v0.9.0 v0.10.0 v0.10.1"`. Describe important changes above the generated section with the exact name and version, such as `Cache v0.10.0`. Include a practical example and distinguish standalone changes from generated Project defaults.
4. Run `npm run release:sync` in `docs/`. Review the new rows and run it again to verify zero updates. The generated section lists every tag in the period, even if the release already includes an example for it. A mention alone can leave out changes. Keep the full explanation and examples above the rollup. For drivers or tools that ship outside the root sequence, add an entry under “Releases outside the root version sequence” in the archive. Start the bullet with the framework link and a middle dot, as in `- [GoForj v0.61.0](/versions/releases/v0.61.0) ·`. The generator includes that entry under Drivers and tools. Edit the archive to correct a row. Keep handwritten text above the generated marker. Build checks catch stale rows, duplicate assignments and missing tags.

### Check the RSS feed

The build writes `/versions/releases.xml` from the numbered framework pages and the library archive. Only entries with a published release date appear. Source dates alone do not establish publication. Keep version URLs stable so a corrected summary retains its feed identifier. The feed uses the recorded UTC day for each item.

### Verify the release

From the repository root, refresh the current tag when publishing the newest release. Backfills keep the current tag. Packaging also refreshes this file, so a new tag needs its page before deployment.

```bash
node bin/refresh-release.mjs
cd docs
node --test .vitepress/scripts/releases.test.mjs
npm run build
npm run preview
```

Check the timeline, the direct page, a command search, library filters and an old bookmark. Open a comparison from the preceding release and another spanning several versions. Reload the URL. The installed version is excluded and the target included. Upgrade steps stay in chronological order across the full range even when the list is filtered. Check a phone viewport, both themes and reduced motion. Share the preview for review before deployment.

## Library Release History

The independent archive in `docs/versions/libraries.md` is maintained separately from framework versions. Its October 24, 2026 backfill is supported by `ai/library-release-audit.json`, a dated evidence snapshot of 19 repositories, 194 numbered root tags, tagged commit identities, date provenance, and module manifests. The snapshot records that audit, not a live release feed or an instruction to update framework pins.

When adding library releases, check published release notes and remote tags. Some libraries publish module tags without GitHub release pages. Label tagged-commit dates as source dates instead of inventing publication dates, preserve same-source and superseded tags honestly, and check each independently published driver or helper module at its own tag. Record minimum Go requirements, concrete API or behavior changes, and operational or persisted-data migrations separately. Changelog prose remains the authoritative editorial source; the library README generator does not own this history.

## Versioning Principle

Version docs around user-visible behavior, not internal implementation churn.

Versioned behavior includes:

- CLI command behavior
- generated App structure
- generated extension points
- runtime lifecycle
- provider lifecycle
- dependency injection flow
- configuration keys
- driver names and supported backends
- named resource access
- queue, event, scheduler, storage, cache, metrics, inspect, and Lighthouse behavior
- deployment and operational requirements

Do not version docs because of:

- prose edits
- page ordering changes
- visual design changes
- internal AI documentation updates
- generated README refreshes that do not change framework integration behavior

## Root and Snapshot Model

Use this model:

- `/` is the current active documentation line.
- `/versions/` explains the public version policy.
- `/versions/<version>/` is reserved for frozen historical snapshots.

Do not create a frozen snapshot until there is a second active documentation line. Premature snapshots create duplicate content and stale links without helping users.

## What Gets Snapshotted

Snapshot framework behavior pages:

- Getting Started
- Apps
- Applications
- Data and Persistence
- Async and Workflows
- Testing
- Operations
- Developer Tools
- Framework Reference

Treat Libraries separately.

Library pages are first-class package documentation and may be refreshed from package READMEs. Framework snapshots should link to the library version that matches the framework release when that distinction becomes necessary.

## Link Rules

Active root docs should link to active root docs.

Frozen version docs should link within the same frozen version when the target describes framework behavior.

Frozen version docs may link to live Libraries when the library API is version-compatible and the page clearly describes standalone package behavior.

Avoid absolute root links inside frozen snapshots unless intentionally linking to current docs.

## Release Checklist

Before freezing a documentation version:

- [ ] Set the current root docs version label.
- [ ] Run the VitePress build.
- [ ] Copy versioned framework docs into `/versions/<version>/`.
- [ ] Rewrite internal framework links inside the snapshot to stay inside that version.
- [ ] Verify the snapshot sidebar and nav.
- [ ] Keep Library links intentional.
- [ ] Add migration notes for behavior that changed in the next line.
- [ ] Update `/versions/` to list the frozen version.
- [ ] Update the nav version selector.

## Governance

Every page that mentions version-specific behavior should answer one question:

Would a user on another version build, configure, run, test, or deploy the App differently?

If not, keep the page version-neutral.
