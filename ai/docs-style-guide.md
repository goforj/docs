# GoForj Docs Style Guide

## Purpose

This file defines the structure and formatting rules for GoForj documentation.

Use it when creating or reviewing public docs, internal guides, examples, reference pages, and AI-generated drafts.

## Page Types

### Feature Page

Use a feature page for a major framework capability such as HTTP, queues, events, scheduler, cache, storage, metrics, inspects, or Lighthouse.

Structure:

1. `# Feature Title`
2. short definition
3. when to use it
4. which file or package owns it
5. golden-path example
6. configuration
7. testing
8. operations and lifecycle
9. advanced usage
10. next steps

Feature pages should teach the app workflow before package reference or driver details. Place consequential warnings beside the step, command, or configuration they affect.

In Digging Deeper, list one sidebar entry per capability in alphabetical order. Use the feature page title as its label. Link tutorials, supporting concepts, tests, and runbooks at the point readers need them.

### Concept Page

Use a concept page to explain a mental model.

Structure:

1. `# Title`
2. short definition
3. why it exists
4. how it fits into a GoForj app
5. golden path
6. operational notes
7. next steps

Concept pages should be short enough to read in one sitting. Place consequential warnings beside the relevant decision.

When a section has a natural first page, use it as the entry point. Give an overview its own page when it helps readers make a choice the sidebar cannot answer.

### Task Page

Use a task page to help the reader complete one workflow.

Structure:

1. `# Task Title`
2. outcome statement
3. prerequisites
4. steps
5. runnable example
6. verification command
7. troubleshooting
8. next steps

Task pages should avoid side quests. Link out for optional variants.

### Reference Page

Start with the lookup the reader needs. Put exact names, forms, defaults, and output paths in tables or consistent sections. Show one minimal example when it clarifies syntax. Link to the guide for full workflows and generated-code examples.

Keep compatibility rules and precedence next to the setting or command they affect. Preserve published URLs and section links when consolidating pages.

### Library Page

Use a library page for a first-party GoForj package that can be used independently of the full framework.

Structure:

1. `# Library Name`
2. what the library does
3. installation
4. quick start
5. core concepts
6. drivers, adapters, or backends when relevant
7. standalone usage examples
8. testing
9. production notes
10. API reference
11. using with GoForj

Library pages may show direct package constructors and driver imports. Framework workflow pages should usually not do this until provider or configuration sections.

### Operations Page

Organize each Operations guide around a job the reader needs to do. Put prerequisites before commands, then show the expected result and what to check if the result differs. Add alternatives where the reader faces a choice, such as running one process or several, or keeping local and off-host backups.

Keep shared process and shutdown behavior in Run the App. Link to the relevant role or environment setting when another guide needs that detail. Put recovery steps next to the operation they protect so a checklist does not repeat the whole guide.

### Decision Page

Use a decision page when users must choose between drivers, capabilities, or patterns.

Structure:

1. `# Decision Title`
2. default recommendation
3. comparison table
4. when to choose each option
5. production tradeoffs
6. migration notes

Always state the default path first.

## Heading Hierarchy

Use one `#` heading per page.

Use `##` for major sections.

Use `###` only when a section has multiple meaningful subtopics.

Avoid `####` unless the page is API reference generated from code.

Headings should be short and concrete:

- Good: `## Register a Job`
- Good: `## Worker Lifecycle`
- Avoid: `## How You Can Start Thinking About Running Background Things`

Use Title Case for public docs navigation, page titles, sidebar labels, and headings.

Lowercase connector words unless they are proper nouns or fixed technical names:

- Good: `Requests and Validation`
- Good: `Drivers and Adapters`
- Good: `Events versus Queues`
- Good: `Health and Readiness`
- Avoid: `Requests And Validation`
- Avoid: `Standalone Versus Distributed`

Keep acronyms and product names in their canonical form: `HTTP`, `OpenAPI`, `Lighthouse`, `GoForj`, `Wire`.

## Paragraph Size

Keep paragraphs short.

Default to one to three sentences. Split longer explanations into a list or another section.

## Open With the Reader's Task

For feature and task guides, open with a situation the reader can recognize. Name one concrete task and explain what the feature lets the reader do. Follow with the normal GoForj path and name the file, command, or API where the reader starts. Introduce terms when they help explain the task. Reference pages can open with the symbol or behavior readers came to look up.

For each common operation, tell the reader when to use it and show the smallest example that demonstrates the result. If a command or method merits its own instruction, show the call or link directly to a verified example. Give readers enough context to place and run the code. State what success looks like where they check it.

Put a condition beside the action it changes. Explain what happens when the reader chooses another driver, runs a separate worker, or retries a job. Move implementation details and uncommon variants to the point where they change a decision. End with the next task the reader is likely to do.

## Code Example Rules

Examples must:

- compile when presented as complete files
- use idiomatic Go
- include `context.Context` where execution may block or cross process boundaries
- handle errors in realistic examples
- avoid hidden globals
- match current project structure when teaching GoForj apps
- avoid low-level `net/http` unless the page is about adapters, libraries, or standard library interop
- use stable, realistic names

Examples may omit error handling only in tiny API reference fragments where the omission is obvious and not the behavior being taught.

Prefer complete snippets for task pages:

```go
package users

type Service struct {
	repo Repository
}
```

Prefer focused fragments for reference pages:

```go
cache.Remember(c, key, ttl, load)
```

### Code Block Presentation

Write examples as fenced Markdown so VitePress can add line numbers and syntax highlighting. Keep line numbers out of the example text so readers can copy the code directly.

Use one thin, square outer border in the GoForj theme's strong border color. Right-align muted line numbers in a borderless gutter on the same background as the code. Keep the gutter fixed when long lines scroll horizontally. Check alignment and contrast in both light and dark mode.

Use the same square border for install snippets, standalone command rows, and terminal previews.

In light mode, use a flat white background for the code and gutter. Use the same white for command panels and terminal previews, with colors that stay legible against white.

Use `text:no-line-numbers` for file trees. These blocks use the same frame as numbered examples.

Use a subtle outer border with the theme's standard corner radius for tabbed cards that group instructions and examples. Give each code example inside the card its own square border. For a standalone example, the code block's border is enough.

## Command Examples

Use fenced `bash` blocks.

Show commands from the project root unless stated otherwise. Use `forj route:list` by itself to verify route registration. The command builds the selected App from source.

Choose the command surface from the reader's intent:

- Use `forj [<app>] <command>` while working from current Project source.
- Use `./bin/<app> <command>` while operating or validating a built artifact.

`forj` is source-aware and prevents a stale binary from silently standing in for current source. A direct binary command runs exactly the artifact on disk. They can reach the same App command, but they are not interchangeable workflows.

Development and task pages should use the `forj` surface:

```bash
forj route:list
forj worker
forj admin worker
```

Use the `forj` shorthand for source-based checks in operations guides too. Show built binary commands when the reader needs to inspect, deploy, or supervise a compiled artifact:

```bash
./bin/app
./bin/app api
./bin/app worker
./bin/admin worker
```

Use `forj run <command>` only when the page specifically explains the explicit App-command path or collision escape hatch.

Reference material may compare the two surfaces:

| Intent | Default App | Additional App |
| --- | --- | --- |
| Develop from current source | `forj worker` | `forj admin worker` |
| Run the built artifact | `./bin/app worker` | `./bin/admin worker` |
| Develop the combined Runtime | `forj app` | `forj admin app` |
| Run the combined artifact | `./bin/app` | `./bin/admin` |

Do not put both surfaces on one example line with comments such as `# or ./bin/app worker` or `# → ./bin/app worker`. Pick the surface that matches the page. If a page crosses from development into deployment, introduce the second surface once in an explicitly labeled paragraph or section.

Use the concrete app name `admin` in copyable additional-App examples. Use `statuspage` only when a genuine third App or availability boundary makes another name necessary. Reserve placeholders such as `<app>` and `<command>` for explanatory prose and reference tables.

When documenting bare binaries, state that runtime-capable apps default to `run` without requiring a build flag. Explicit commands still take precedence, and CLI-only binaries retain root help behavior when no command is supplied.

When showing Go commands in internal maintainer docs, use the GoForj cache environment:

```bash
GOCACHE=/tmp/gocache GOMODCACHE=/tmp/gomodcache go test ./...
```

## Callout Rules

Use callouts sparingly.

Use a note for helpful context that is not required to continue.

Use a warning for behavior that can cause data loss, security issues, broken production behavior, or misleading operational data.

Use a tip only when it materially shortens the workflow.

Do not use callouts to create visual variety.

Use VitePress native custom containers for callouts:

```md
::: info Dev Loop
When this app is listed in `dev.apps`, its build lifecycle normally runs `forj build` for you.
:::
```

The current docs theme styles `info` blocks as the standard calm callout. Prefer this for workflow context such as automatic build behavior. Keep the title short and useful.

Use a flat neutral fill, a thin square border, and a small status icon for notes, tips, and warnings. Keep the title and body text in the reading palette. Check that the icon and text stay legible in both themes.

Place consequential warnings beside the command, configuration, or decision they affect. Do not add a templated `Common Mistakes` section to every page. Use a dedicated mistakes or troubleshooting section only when the items form a coherent reference that readers will intentionally seek.

## Conceptual Layering

Every major page should follow this order:

1. application-level model
2. file or package developers edit
3. application-facing contract
4. driver or adapter implementation
5. low-level implementation detail

Do not start with driver constructors when the reader first needs to understand how the app uses the capability.

Library pages are the exception: when the page is explicitly about standalone package use, direct constructors and driver imports are appropriate.

## Standard Feature Flow

Major feature pages should generally flow in this order:

1. What it is.
2. When to use it.
3. Which file or package owns it.
4. The simplest correct local-first example.
5. How configuration selects behavior.
6. How dependency injection wires it.
7. How to test it.
8. How to run or observe it in production.
9. How to customize it.
10. Where to read reference details.

This order is the default because it matches how developers build confidence: concept, location, action, verification, then depth.

## Progressive Disclosure

Beginner pages should show:

- the file to edit and whether regeneration can overwrite it
- the default command to run
- the normal local driver
- the normal test path

Advanced pages may show:

- custom providers
- direct driver construction
- adapter escape hatches
- distributed backends
- performance tuning
- internals

Never mix beginner and advanced paths in the same first example.

## Beginner versus Advanced Pacing

Beginner docs should answer:

- What do I edit?
- What command do I run?
- How do I know it worked?
- What is the next normal step?

Advanced docs should answer:

- Where is the boundary?
- What behavior changes?
- What tradeoffs exist?
- What tests should protect this?
- What operational signals should I watch?

## Implementation Details

Expose implementation details when they affect:

- lifecycle
- performance
- security
- configuration
- testing
- driver tradeoffs
- operator visibility
- extension points

Hide or defer implementation details when they are:

- template mechanics
- generated helper internals
- private package structure
- adapter-specific unless escaping the abstraction
- not required to complete the task

## Markdown Conventions

Use:

- sentence-case paragraphs
- one source line per Markdown prose paragraph
- Title Case headings and navigation labels with lowercase connector words
- backticks for code identifiers, commands, file paths, env vars, and package names
- fenced code blocks with language identifiers
- simple tables for bounded comparisons
- relative links for docs pages

Keep table headers and rows on the page background. Use a thin rule below the header and between body rows. Let wide tables scroll horizontally within the article.

Avoid:

- raw HTML in Markdown unless VitePress requires it
- decorative punctuation
- em dashes anywhere in copy; use a plain hyphen with spaces
- repeated bold emphasis
- nested lists unless no alternative is clear
- screenshots as the only source of truth

Prefer maintainable illustrations built from Markdown, tables, ASCII diagrams, or CSS/Vue components before static screenshots. Screenshots are acceptable when they show a real UI that cannot be explained otherwise, but they should not be the only documentation of a workflow.

For marketing/showcase pages, use Markdown frontmatter to opt out of normal docs chrome when appropriate:

```md
---
sidebar: false
aside: false
noAutoTitle: true
---
```

Use custom Vue components for animated or stateful visuals. Do not depend on complex raw Markdown image stacks when Vue can make mount timing, animation state, and accessibility clearer.

Display headings on marketing pages should usually not end with periods. Body copy should use normal prose punctuation.

For VitePress site assets, cache-bust favicon and manifest links when changing icons. Chrome can retain stale favicon state for a production origin even when normal page assets refresh correctly.

## API Reference Structure

API reference should group by task, not alphabetically when possible.

Preferred groups:

- Construction
- Configuration
- Registration
- Execution
- Lifecycle
- Observability
- Testing
- Drivers

Each group should include:

- short description
- function/type table when helpful
- one minimal example
- warnings for sharp edges

## How Docs Should Flow

A normal workflow doc should feel like:

1. "Here is the concept."
2. "Here is the file or package you work in."
3. "Here is the default code."
4. "Here is how to run it."
5. "Here is how to test or inspect it."
6. "Here is when to reach for advanced configuration."

If a page cannot be summarized this way, it is probably too broad.

## Cross-Linking

Cross-link from framework workflow docs to Libraries for standalone package detail.

Do not force users to infer app guidance from README-style library pages.

Examples:

- HTTP services page links to the `web` library page.
- Queues page links to the `queue` library page and driver matrix.
- Storage patterns page links to the `storage` library page and driver selection.
- Metrics page links to observability and Lighthouse pages.

## Review Checklist

Before publishing a page, verify:

- The page teaches one main thing.
- The first example is the golden path.
- Terminology matches `terminology.md`.
- Examples match current project structure.
- Low-level APIs are not shown too early.
- Driver tradeoffs are honest.
- There is a clear verification step.
- The page links to the next likely task.
