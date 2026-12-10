# GoForj Information Architecture

## Purpose

This file defines the recommended public documentation structure for GoForj.

It should guide navigation, page creation, cross-linking, and future docs expansion.

## IA Principle

Organize docs around two valid paths:

- building and operating generated GoForj applications
- using first-party GoForj libraries independently

The Libraries section is first-class. It should remain powerful for standalone package users while framework pages explain how those libraries project into generated Apps.

The site's Docs link opens Quickstart. The documentation sidebar and search expose the framework guides and reference pages.

## Top-Level Sections

Open each section on a task, a decision, or a reference the reader can use immediately. Use an index when the choices themselves need comparison or lookup. Put recurring link lists in navigation.

### Getting Started

Goal: get the reader to a running App with a basic mental model.

Pages:

- Quickstart
- Your First Route
- Local Development
- Project Structure
- Configuration
- Choose a Starter Kit

Teach the local HTTP App first. Offer starter kits when the reader wants a frontend. Publish the first route as a Getting Started lesson. Use the framework's executable specs to verify examples. Review guides missing from navigation for overlap before adding a sidebar entry.

### Apps

Start with the default app. Connect Your First Route to the files it uses and the build that produces its binary, then follow the App through construction and runtime.

1. Apps
2. Dependency Injection
3. App Lifecycle
4. Resources

Explain code generation where readers learn what files the App owns. Explain how named resources use drivers and when to switch backends on Resources. Keep provider recipes in Developer Tools and deployment process choices in Operations.

### Libraries

Goal: document first-party GoForj primitives as standalone Go packages.

Pages:

- Library Catalog
- Web
- Queue
- Events
- Scheduler
- Cache
- Storage
- Metrics
- Mail
- Env
- Crypt
- Wire
- Collection
- Strings
- httpclient
- Process
- Console
- GoDump
- Atlas

Library pages may be generated from READMEs and should remain useful outside the framework. Framework workflow pages should link into them for deeper primitive APIs, driver matrices, and standalone examples.

List the driver values GoForj Apps accept alongside their variables in the Environment Reference.

### The Basics

Follow a request through the App, then cover browser state and request diagnostics.

- Routing
- Handlers
- Middleware
- Requests
- Validation
- Responses
- URL Generation
- Session
- Cookies
- CSRF Protection
- Error Handling
- Logging
- Tracing

Link Application Services from the request path. Link browser security basics from Auth and request diagnostics from Operations. Keep the sidebar in reading order.

### Frontend

Open on Build Frontend Assets. Keep shared build and deployment behavior there, and put framework-specific files and commands in the Vue, React, and templ + htmx guides.

### Digging Deeper

List capabilities readers can add to a working App. Give each capability one entry, in alphabetical order by its displayed title.

- Cache
- Console Commands
- Events
- Feature Flags
- File Storage
- HTTP Client
- Mail
- Notifications
- Queues
- Rate Limiting
- Search
- Task Scheduling
- WebSockets

Link supporting guides from their capability pages. Queues leads to the photo walkthrough, jobs, workers, and retries. Events leads to subscribers. The Background Work menu opens Jobs, Events, and Schedules so readers can choose how work runs. The generated server's configuration lives in Operations. API Index and OpenAPI lives in Reference.

### Database

Open on Migrations. Enable SQLite, apply the schema, then use the generated repository from application code.

- Migrations
- Database Connections
- Repositories
- Save and List Photos
- Transactions
- Driver Selection

### Security

Lead with Auth, Sessions and Cookies, OAuth, and Production Hardening. Follow with Security Assurance and the review evidence.

### Testing

Open on Unit Tests. Start with the first service test, then use the test-layer links to choose the boundary to verify.

Pages:

- Unit Tests
- HTTP Tests
- Command Tests
- Job and Queue Tests
- Event Tests
- Cache and Storage Tests
- Integration Tests
- Rendered App Smoke Tests

### Operations

Open Operations on the release workflow. Keep one guide for choosing, supervising, and stopping HTTP, worker, and scheduler processes.

Pages:

- Deploy an App
- Run the App
- Health Checks
- Monitoring
- Lighthouse
- Backup and Restore

Use Monitoring for scrape setup, Prometheus queries, and inspect capture. Use Lighthouse for agent setup and operator actions, and link benchmarks from there. Keep request logging in The Basics and settings in the Environment Reference.

### Developer Tools

Goal: help maintainers diagnose and extend a generated Project without turning troubleshooting into a core concept.

Pages:

- Wiring Recipes
- Reading Wire Errors
- Cookbook
- Atlas
- Atlas Debug Recipes

### Reference

The Reference home maps lookup questions to the right page and points developers to the first check for common failures.

- CLI covers framework commands, App command aliases, build, and focused generation.
- Make Commands covers scaffolding flags, output and registration, and naming conventions.
- Environment Variables owns runtime keys, defaults, and generated App driver options.
- Project Configuration owns `.goforj.yml` and environment precedence.
- File Ownership shows what developers can edit and what tools regenerate.
- API Index and OpenAPI covers index output, diagnostics, and the generated contract.

Keep standalone driver capabilities and package APIs in Libraries.

### Internals and Maintainers

Goal: support contributors and advanced users without polluting beginner paths.

Pages:

- Repo Boundaries
- Template Architecture
- Generator Architecture
- Render and Smoke Workflow
- Sibling Repository Workflow
- Release Workflow

## Conceptual Dependency Order

Teach the working App first. Give readers a route they can call, then explain how GoForj constructs and runs the App. Use The Basics for the request path and Digging Deeper for capabilities readers can add as their App grows. Keep the database workflow, tests, and deployment guides reachable as soon as those tasks arise.

Keep command flags and API catalogs in Reference or Libraries. Link to an exact section for generated output or uncommon options instead of repeating those details in a feature guide.

## Cross-Linking Rules

Link to the next likely task.

Do not turn every page into a link directory.

Good cross-links:

- Your First Route -> Apps -> Dependency Injection -> App Lifecycle
- Routing -> Controllers -> HTTP Tests
- Migrations -> Repositories -> Transactions
- Jobs -> Queues -> Workers -> Queue Workers
- Events -> Jobs, Events, and Schedules -> Event Tests -> Libraries: Events
- Scheduler -> Scheduler Processes -> Lighthouse -> Libraries: Scheduler
- Storage Patterns -> Driver Selection -> Storage Tests -> Libraries: Storage
- Cache Patterns -> Driver Selection -> Cache Tests -> Libraries: Cache
- Metrics -> Operations -> Lighthouse -> Libraries: Metrics

## Reference Placement

Put large tables and exhaustive lists in Libraries or Reference unless they are necessary for the task.

Examples:

- primitive driver matrices usually belong in Libraries or decision pages
- all env vars belong in Reference
- full CLI command lists belong in Reference
- API indexes belong in Libraries

Workflow pages should link to library and reference pages, not duplicate them.

## Navigation Smell Tests

The IA is drifting if:

- users must read library pages before building a generated App route
- library pages stop being useful to standalone Go package users
- driver selection appears before generated App structure
- operations pages are hidden under package reference
- testing is only documented globally and not from feature pages
- Lighthouse appears before metrics and inspects are explained
- internals appear in beginner navigation
- framework pages duplicate entire library READMEs instead of linking to them
