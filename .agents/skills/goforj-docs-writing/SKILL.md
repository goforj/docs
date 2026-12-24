---
name: goforj-docs-writing
description: Draft or review GoForj developer guides, runnable examples, and reference prose. Adds GoForj's workflow, voice, and evidence checks to the technical-writing and unslop skills.
---

# Write GoForj Docs

Read `../technical-writing/SKILL.md` and `../unslop/SKILL.md` alongside this skill. Follow the docs constitution, terminology, and style guide in `ai/`. Use `ai/source-context-map.md` to find the implementation and the source that owns the page.

For release notes, changelog backfills or upgrade comparisons, follow `ai/docs-versioning.md` from evidence gathering through preview. Run `npm run release:prepare -- <tag>` from `docs/` for the framework diff, library pins and PR recordings. Edit the version page and library archive directly. Run `npm run release:audit` from `docs/` against GitHub before and after updating the archive. Assign every archived root tag in `docs/.vitepress/data/library-periods.json` and run `npm run release:sync` twice from `docs/`. Keep handwritten material above the generated library section. Check upgrade instructions and examples against the original tag.

## Build the Reader's Path

1. Read the relevant source or executable scenario. Privately note the reader's starting state, the command or file they touch, what changes, and the observation that would prove it. Check each transition where the example depends on another file, process, or tool.
2. Open a feature guide with a situation the reader recognizes, what they can accomplish, and the GoForj mechanism they will use. Open a task with its result and a reference page with its scope. Name the first file or command once the reader needs it. Use direct, complete sentences.
3. Carry one example through the main path. Keep the feature, file, resource, and values consistent between setup, invocation, and output. Before each block, name where it goes and what must already exist. After the block, explain what changed or what the reader can observe.
4. Add an alternative where the reader faces the choice. State the condition and the concrete consequence. For example, use shared storage when several replicas need to read the same uploads. If two choices sound alike, explain what each controls before listing options. A disk is the named resource the app uses. A driver determines where it stores files. Keep provider catalogs and internals in reference unless they affect this task.

## Edit for the Reader

- Read the draft in order as someone who knows Go and has just reached this page. Check that the title and opening tell them what they can do. Follow the commands and file edits without inferring a missing step from source.
- Break a procedure where the reader changes tasks, switches terminals, or waits for output. Keep a command beside the result the reader needs before continuing. When readers look up several values as they work, such as choices in a project wizard, use short prompt-and-answer rows. Read the rendered page as if you had just returned from the terminal. Can you find your place without rereading a paragraph?
- Match each proof to the claim. A route listing establishes that a route is registered. A request made without credentials can show how that route handles an unauthenticated caller. Distinguish verification steps readers can run from checks you actually ran.
- Make each section answer the question its heading suggests. Replace repeated definitions with how the behavior affects the current example. Link to the exact section or scenario that answers the reader's next question.
- Apply `unslop` after checking behavior and flow. Keep natural sentence rhythm and a single source line per Markdown paragraph. Preserve GoForj's heading conventions and keep exact code, configuration, and output together.

## Check the Finished Draft

- Trace the first action from the stated prerequisites. For every required implementation or setup step the draft leaves out, link to the exact complete scenario or section before the reader reaches the dependent action. A link to the starting project only covers the starting project.
- Scan command blocks in execution order. Put commands that need an already-running server, worker, or scheduler in another terminal. Include a build or generation step after edits that change generated wiring.
- Run through the verification as a reader. Show the command, where to look, and what to expect. When the source provides only a unit check, include that check and name the runtime behavior it leaves unverified.
