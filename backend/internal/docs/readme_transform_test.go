package docs

import (
	"strings"
	"testing"
)

// TestTransformReadmePreservesConstructorLinks verifies GitHub-style implicit anchors survive README import.
func TestTransformReadmePreservesConstructorLinks(t *testing.T) {
	t.Parallel()
	repo := RepoConfig{Slug: "notification", Title: "Notification"}
	input := "[slack.New](#slacknew)\n\n### slack.New\n\n### explicit.New {#explicit.New}\n\n### v2.6 behavior notes\n"
	got := transformReadme(input, repo, "")
	for _, want := range []string{"[slack.New](#slacknew)", "### slack.New {#slacknew}", "### explicit.New {#explicit-New}", "### v2.6 behavior notes {#v2.6-behavior-notes}"} {
		if !strings.Contains(got, want) {
			t.Fatalf("transformReadme() missing %q in:\n%s", want, got)
		}
	}
}

// TestRewriteLineLinksHandlesNestedLabels verifies linked badges preserve images while their targets resolve upstream.
func TestRewriteLineLinksHandlesNestedLabels(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name  string
		input string
		want  string
	}{
		{
			name:  "linked image",
			input: `[![Bleve](https://example.com/bleve.svg)](driver/blevesearch)`,
			want:  `[![Bleve](https://example.com/bleve.svg)](https://github.com/goforj/search/tree/main/driver/blevesearch)`,
		},
		{
			name:  "nested text and following link",
			input: `[driver [embedded]](driver/blevesearch) [Docs](docs/contracts.md)`,
			want:  `[driver [embedded]](https://github.com/goforj/search/tree/main/driver/blevesearch) [Docs](https://github.com/goforj/search/blob/main/docs/contracts.md)`,
		},
		{
			name:  "escaped bracket",
			input: `[driver \]](driver/blevesearch)`,
			want:  `[driver \]](https://github.com/goforj/search/tree/main/driver/blevesearch)`,
		},
		{
			name:  "plain brackets before link",
			input: `[note] [Docs](docs/contracts.md)`,
			want:  `[note] [Docs](https://github.com/goforj/search/blob/main/docs/contracts.md)`,
		},
		{name: "unclosed label", input: `[unfinished`, want: `[unfinished`},
		{name: "unclosed target", input: `[unfinished](docs/`, want: `[unfinished](docs/`},
		{name: "standalone image", input: `![Bleve](docs/bleve.svg)`, want: `![Bleve](docs/bleve.svg)`},
		{name: "external target", input: `[![Go](go.svg)](https://go.dev)`, want: `[![Go](go.svg)](https://go.dev)`},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if got := rewriteLineLinks(test.input, "https://github.com/goforj/search/", "main", "."); got != test.want {
				t.Fatalf("rewriteLineLinks() = %q, want %q", got, test.want)
			}
		})
	}
}

// TestRewriteMarkdownLinksRewritesRawHTMLAnchors verifies generated pages keep repository links outside the docs site.
func TestRewriteMarkdownLinksRewritesRawHTMLAnchors(t *testing.T) {
	repo := RepoConfig{
		Slug:     "godump",
		CloneURL: "https://github.com/goforj/godump.git",
		Branch:   "main",
	}
	input := strings.Join([]string{
		`<a href="LICENSE">License</a>`,
		`<p><a class="example" href='./examples/basic/main.go'>Example</a></p>`,
		`<a href="docs/">Docs</a>`,
		`<a href="https://example.com">External</a>`,
		`<a href="#usage">Usage</a>`,
		`<a href="mailto:docs@example.com">Email</a>`,
	}, "\n")

	got := rewriteMarkdownLinks(input, repo)
	wants := []string{
		`href="https://github.com/goforj/godump/blob/main/LICENSE"`,
		`href='https://github.com/goforj/godump/blob/main/examples/basic/main.go'`,
		`href="https://github.com/goforj/godump/tree/main/docs/"`,
		`href="https://example.com"`,
		`href="#usage"`,
		`href="mailto:docs@example.com"`,
	}
	for _, want := range wants {
		if !strings.Contains(got, want) {
			t.Fatalf("rewriteMarkdownLinks() missing %q in:\n%s", want, got)
		}
	}
}

// TestRewriteMarkdownLinksPreservesLinksInsideCodeFences verifies documentation examples are not rewritten as page links.
func TestRewriteMarkdownLinksPreservesLinksInsideCodeFences(t *testing.T) {
	repo := RepoConfig{
		Slug:     "godump",
		CloneURL: "https://github.com/goforj/godump.git",
		Branch:   "main",
	}
	input := strings.Join([]string{
		"```html",
		`<a href="LICENSE">License</a>`,
		`[Example](./examples/basic/main.go)`,
		"```",
	}, "\n")

	if got := rewriteMarkdownLinks(input, repo); got != input {
		t.Fatalf("rewriteMarkdownLinks() changed fenced content:\n%s", got)
	}
}

// TestTransformReadmeAppendsFrameworkGuide verifies generated library pages link back to their canonical App workflow.
func TestTransformReadmeAppendsFrameworkGuide(t *testing.T) {
	repo := RepoConfig{
		Slug:        "queue",
		Title:       "Queue",
		Description: "Queued work with pluggable backend drivers.",
		CloneURL:    "https://github.com/goforj/queue.git",
		Branch:      "main",
		OutputPath:  "libraries/queue.md",
		FrameworkGuide: FrameworkGuide{
			Title:   "Queues",
			Path:    "/async/queues",
			Summary: "GoForj Apps expose named queues through generated accessors.",
		},
	}

	got := transformReadme("# Queue\n\nStandalone package documentation.\n", repo, "https://raw.githubusercontent.com/goforj/queue/main/")
	wants := []string{
		`description: "Queued work with pluggable backend drivers."`,
		"## Using with GoForj {#using-with-goforj}",
		"GoForj Apps expose named queues through generated accessors.",
		"For the App workflow, see [Queues](/async/queues).",
	}
	for _, want := range wants {
		if !strings.Contains(got, want) {
			t.Fatalf("transformReadme() missing %q in:\n%s", want, got)
		}
	}
}

// TestTransformReadmeQuotesFrontmatterDescription verifies punctuation cannot break generated YAML.
func TestTransformReadmeQuotesFrontmatterDescription(t *testing.T) {
	repo := RepoConfig{
		Slug:        "cache",
		Title:       "Cache",
		Description: `Cache helpers: local, distributed, and "typed".`,
		CloneURL:    "https://github.com/goforj/cache.git",
		Branch:      "main",
	}

	got := transformReadme("# Cache\n", repo, "https://raw.githubusercontent.com/goforj/cache/main/")
	if !strings.Contains(got, `description: "Cache helpers: local, distributed, and \"typed\"."`) {
		t.Fatalf("transformReadme() did not quote the description safely:\n%s", got)
	}
}

// TestAppendFrameworkGuideRequiresCompleteConfiguration verifies partial mappings do not produce incomplete links.
func TestAppendFrameworkGuideRequiresCompleteConfiguration(t *testing.T) {
	input := "# Queue\n"
	for _, guide := range []FrameworkGuide{
		{},
		{Title: "Queues", Path: "/async/queues"},
		{Title: "Queues", Summary: "Queue integration."},
		{Path: "/async/queues", Summary: "Queue integration."},
	} {
		if got := appendFrameworkGuide(input, guide); got != input {
			t.Fatalf("appendFrameworkGuide() changed content for incomplete guide %#v:\n%s", guide, got)
		}
	}
}

// TestAppendFrameworkGuidePreservesExistingSection verifies source-owned integration guidance is not duplicated.
func TestAppendFrameworkGuidePreservesExistingSection(t *testing.T) {
	input := "# Queue\n\n## Using with GoForj\n\nExisting guidance.\n"
	guide := FrameworkGuide{Title: "Queues", Path: "/async/queues", Summary: "Queue integration."}

	if got := appendFrameworkGuide(input, guide); got != input {
		t.Fatalf("appendFrameworkGuide() changed existing guidance:\n%s", got)
	}
}

// TestTransformReadmePreservesConsoleAPIExampleLinks verifies generated local API links continue to target explicit VitePress heading IDs.
func TestTransformReadmePreservesConsoleAPIExampleLinks(t *testing.T) {
	repo := RepoConfig{
		Slug:     "console",
		Title:    "Console",
		CloneURL: "https://github.com/goforj/console.git",
		Branch:   "main",
	}
	input := strings.Join([]string{
		"## API index",
		"",
		"[Loader.Start](#loader-start) · [Progress](#progress) · [Console](#console) · [Marks](#marks)",
		"",
		`#### <a id="loader-start"></a>Loader.Start`,
		"",
		"### Progress",
		"",
		`#### <a id="progress"></a>Progress`,
		"",
		`#### <a id="console"></a>Console`,
		"",
		"### Marks",
		"",
		`#### <a id="marks"></a>Marks`,
	}, "\n")

	got := transformReadme(input, repo, "https://raw.githubusercontent.com/goforj/console/main/")
	for _, want := range []string{
		"noAutoTitle: true",
		"[Loader.Start](#loader-start) · [Progress](#progress) · [Console](#console) · [Marks](#marks)",
		"#### Loader.Start {#loader-start}",
		"### Progress {#progress-2}",
		"#### Progress {#progress}",
		"#### Console {#console}",
		"### Marks {#marks-2}",
		"#### Marks {#marks}",
	} {
		if !strings.Contains(got, want) {
			t.Fatalf("transformReadme() missing %q in:\n%s", want, got)
		}
	}
}

// TestTransformReadmeNormalizesDottedAnchors verifies VitePress links and explicit heading IDs cannot diverge.
func TestTransformReadmeNormalizesDottedAnchors(t *testing.T) {
	repo := RepoConfig{
		Slug:     "collection",
		Title:    "Collections",
		CloneURL: "https://github.com/goforj/collection.git",
		Branch:   "main",
	}
	input := strings.Join([]string{
		"## Slice Dump",
		"",
		"[Slice.Dump](#slice.dump)",
		"",
		`### <a id="slice.dump"></a>Slice.Dump`,
	}, "\n")

	got := transformReadme(input, repo, "https://raw.githubusercontent.com/goforj/collection/main/")
	for _, want := range []string{
		"## Slice Dump {#slice-dump-2}",
		"[Slice.Dump](#slice-dump)",
		"### Slice.Dump {#slice-dump}",
	} {
		if !strings.Contains(got, want) {
			t.Fatalf("transformReadme() missing %q in:\n%s", want, got)
		}
	}
}

// TestTransformReadmeUsesPrimaryHeadingForSearch verifies the real primary heading owns the search title.
func TestTransformReadmeUsesPrimaryHeadingForSearch(t *testing.T) {
	repo := RepoConfig{
		Slug:     "str",
		Title:    "Strings",
		CloneURL: "https://github.com/goforj/str.git",
		Branch:   "main",
	}

	got := transformReadme("## Usage\n", repo, "https://raw.githubusercontent.com/goforj/str/main/")
	if !strings.Contains(got, "noAutoTitle: true") {
		t.Fatalf("transformReadme() retained a duplicate automatic title:\n%s", got)
	}
}

// TestTransformReadmeSuppressesDuplicateSearchTitle verifies a declaration matching the page title does not collide with VitePress local search.
func TestTransformReadmeSuppressesDuplicateSearchTitle(t *testing.T) {
	repo := RepoConfig{
		Slug:     "queue",
		Title:    "Queue",
		CloneURL: "https://github.com/goforj/queue.git",
		Branch:   "main",
	}

	got := transformReadme(`#### <a id="queue"></a>Queue`, repo, "https://raw.githubusercontent.com/goforj/queue/main/")
	if !strings.Contains(got, "noAutoTitle: true") {
		t.Fatalf("transformReadme() kept a conflicting automatic title:\n%s", got)
	}
}

// TestRewriteHeadingAnchorsMatchesQuestionLinks keeps README links to question headings valid after import.
func TestRewriteHeadingAnchorsMatchesQuestionLinks(t *testing.T) {
	input := "[what the fork adds](#why-goforj-wire)\n\n## Why GoForj Wire?\n\n## Explicit question? {#source-owned}"
	want := "[what the fork adds](#why-goforj-wire)\n\n## Why GoForj Wire? {#why-goforj-wire}\n\n## Explicit question? {#source-owned}"
	if got := rewriteHeadingAnchors(input); got != want {
		t.Fatalf("rewriteHeadingAnchors() = %q, want %q", got, want)
	}
}

// TestLibraryPageHeadingPreservesExamplesAndAnchors covers mixed README headings without rewriting fenced examples.
func TestLibraryPageHeadingPreservesExamplesAndAnchors(t *testing.T) {
	repo := RepoConfig{Slug: "example", Title: "Example"}
	input := "# Install\n\n[Install](#install)\n\n# API {#api}\n\n```md\n# Code sample\n```\n\n~~~md\n# Another sample\n~~~\n"
	got := transformReadme(input, repo, "https://example.com/")
	for _, want := range []string{"title: Example Library for Go", "# Example Library for Go {#example-library-for-go}", "## Install {#install}", "[Install](#install)", "## API {#api}", "```md\n# Code sample", "~~~md\n# Another sample"} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in %s", want, got)
		}
	}
	if got := libraryPageHeading("Content", RepoConfig{Slug: "fallback"}); !strings.HasPrefix(got, "# fallback Library for Go\n") {
		t.Fatal(got)
	}
}

// TestLibraryPageHeadingReusesProductHeading preserves existing links without adding a duplicate product section.
func TestLibraryPageHeadingReusesProductHeading(t *testing.T) {
	got := transformReadme("# GoForj Atlas\n\n<img src=\"logo.png\">\n", RepoConfig{Slug: "atlas", Title: "Atlas"}, "https://example.com/")
	if !strings.Contains(got, "# Atlas Library for Go {#goforj-atlas}") || strings.Contains(got, "## GoForj Atlas") {
		t.Fatal(got)
	}
}

// TestLibraryHeadingLongFences keeps literal Markdown inside nested fence examples unchanged.
func TestLibraryHeadingLongFences(t *testing.T) {
	input := "````md\n```md\n# Literal heading\n```\n````\n\n# Installation\n"
	got := transformReadme(input, RepoConfig{Slug: "sample", Title: "Sample"}, "https://example.com/")
	if !strings.Contains(got, "````md\n```md\n# Literal heading\n```\n````") || !strings.Contains(got, "## Installation {#installation}") {
		t.Fatal(got)
	}
}

// TestTransformReadmeNormalizesStandaloneAPIAnchors keeps imported API aliases aligned with rewritten links.
func TestTransformReadmeNormalizesStandaloneAPIAnchors(t *testing.T) {
	repo := RepoConfig{Slug: "feature", Title: "Feature", CloneURL: "https://github.com/goforj/feature.git", Branch: "main"}
	input := strings.Join([]string{
		"[Features.Enabled](#api-features.enabled) · [Scope.Track](#api-scope.track)",
		"## API Features Enabled",
		`<a id="api-features.enabled"></a>`,
		`<a id='api-scope.track'></a>`,
		"### Features.Enabled and Scope.Track",
	}, "\n")
	got := transformReadme(input, repo, "https://raw.githubusercontent.com/goforj/feature/main/")
	for _, want := range []string{
		"[Features.Enabled](#api-features-enabled) · [Scope.Track](#api-scope-track)",
		"## API Features Enabled {#api-features-enabled-2}",
		`<a id="api-features-enabled"></a>`,
		`<a id='api-scope-track'></a>`,
	} {
		if !strings.Contains(got, want) {
			t.Fatalf("transformReadme() missing %q in:\n%s", want, got)
		}
	}
}

// TestRewriteHeadingAnchorsConvertsNamedAliases gives README API links a target on the docs site.
func TestRewriteHeadingAnchorsConvertsNamedAliases(t *testing.T) {
	input := "## Inbox Next\n\n<a name='inbox.next'></a><a name='inbox.send'></a> <a id='inbox.ready'></a>\n\n```html\n<a name='sample'></a>\n```"
	want := "## Inbox Next {#inbox-next-2}\n\n<a id='inbox-next'></a><a id='inbox-send'></a> <a id='inbox-ready'></a>\n\n```html\n<a name='sample'></a>\n```"
	if got := rewriteHeadingAnchors(input); got != want {
		t.Fatalf("rewriteHeadingAnchors() = %q, want %q", got, want)
	}
}

// TestRewriteHeadingAnchorsKeepsFencedStandaloneExamples preserves example bytes and ignores their IDs when reserving anchors.
func TestRewriteHeadingAnchorsKeepsFencedStandaloneExamples(t *testing.T) {
	input := "```html\n<a id=\"api-scope.track\"></a>\n```\n## API Scope Track\n<a id=\"other.alias\"></a>\n<a id=\"other.alias\"></a>"
	got := rewriteHeadingAnchors(input)
	for _, want := range []string{
		"```html\n<a id=\"api-scope.track\"></a>\n```",
		"## API Scope Track {#api-scope-track}",
		`<a id="other-alias"></a>`,
		`<a id="other-alias-2"></a>`,
	} {
		if !strings.Contains(got, want) {
			t.Fatalf("rewriteHeadingAnchors() missing %q in:\n%s", want, got)
		}
	}
}

// TestRewriteHeadingAnchorsPreservesIndentedCode distinguishes HTML indentation from literal Markdown examples.
func TestRewriteHeadingAnchorsPreservesIndentedCode(t *testing.T) {
	for _, tc := range []struct {
		name, indent string
		code         bool
	}{
		{name: "html", indent: "   "},
		{name: "spaces", indent: "    ", code: true},
		{name: "tab", indent: "\t", code: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			input := tc.indent + `<a id="api.foo"></a>` + "\n\n## API Foo"
			got := rewriteHeadingAnchors(input)
			want := tc.indent + `<a id="api-foo"></a>` + "\n\n## API Foo {#api-foo-2}"
			if tc.code {
				want = tc.indent + `<a id="api.foo"></a>` + "\n\n## API Foo {#api-foo}"
			}
			if got != want {
				t.Fatalf("rewriteHeadingAnchors() = %q, want %q", got, want)
			}
		})
	}
}

// TestNestedReadmeSource verifies a migrated package keeps its public page and resolves assets in the new repository.
func TestNestedReadmeSource(t *testing.T) {
	repo := RepoConfig{Slug: "atlas", Title: "Atlas", CloneURL: "https://github.com/goforj/goforj.git", RepoName: "goforj", Branch: "main", ReadmePath: "internal/atlas/README.md"}
	if repo.checkoutName() == (RepoConfig{Slug: "atlas"}).checkoutName() {
		t.Fatal("migrated repository shares its old clone")
	}
	got := transformReadme("# Atlas\n\n![Banner](docs/banner.png)\n[Tools](mcp/) [Guide](../../docs/guide.md#install) [License](/LICENSE)\n", repo, rawGithubBase(repo, repo.Branch))
	for _, want := range []string{
		"repoSlug: atlas", "repoUrl: https://github.com/goforj/goforj",
		"https://raw.githubusercontent.com/goforj/goforj/main/internal/atlas/docs/banner.png",
		"https://github.com/goforj/goforj/tree/main/internal/atlas/mcp",
		"https://github.com/goforj/goforj/blob/main/docs/guide.md#install",
		"https://github.com/goforj/goforj/blob/main/LICENSE",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in %s", want, got)
		}
	}
}

// TestReadmePictureSources covers the responsive images used by the Console README.
func TestReadmePictureSources(t *testing.T) {
	t.Parallel()
	const base = "https://raw.githubusercontent.com/goforj/console/main/"
	input := `<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./docs/assets/release-dark.png">
  <source media="(prefers-color-scheme: dark)"
          srcset='./docs/assets/release-dark.gif'>
  <img src="./docs/assets/release-light.gif" alt="Release">
</picture>`
	want := strings.ReplaceAll(input, "./docs/assets/", base+"docs/assets/")
	got := transformReadme(input, RepoConfig{Slug: "console", Title: "Console"}, base)
	if !strings.Contains(got, want) {
		t.Fatalf("generated picture lost a source or media condition:\n%s", got)
	}
}

// TestReadmeImageCandidates preserves descriptors, external URLs and markup outside image attributes.
func TestReadmeImageCandidates(t *testing.T) {
	t.Parallel()
	const base = "https://raw.githubusercontent.com/goforj/goforj/main/"
	for _, tt := range []struct {
		name, input, want string
	}{
		{
			name:  "nested README and rooted image",
			input: `<img srcset="small.png 320w,  ../medium.png 640w, /large.png 1280w" src="small.png">`,
			want:  `<img srcset="` + base + `internal/atlas/small.png 320w,  ` + base + `internal/medium.png 640w, ` + base + `large.png 1280w" src="` + base + `internal/atlas/small.png">`,
		},
		{
			name:  "data URL, density and whitespace",
			input: "<SOURCE SRCSET = 'data:image/png;base64,AAAA 1x,\n\t./retina.png 2x'>",
			want:  "<SOURCE SRCSET = 'data:image/png;base64,AAAA 1x,\n\t" + base + "internal/atlas/retina.png 2x'>",
		},
		{
			name:  "no descriptor and comma in the URL",
			input: `<img src="view.png" srcset="a,b.png, other.png 2x">`,
			want:  `<img src="` + base + `internal/atlas/view.png" srcset="` + base + `internal/atlas/a,b.png, ` + base + `internal/atlas/other.png 2x">`,
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			got := rewriteImageLinks(tt.input, base, "internal/atlas")
			if got != tt.want {
				t.Fatalf("image markup = %q, want %q", got, tt.want)
			}
			if twice := rewriteImageLinks(got, base, "internal/atlas"); twice != got {
				t.Fatalf("second rewrite changed %q to %q", got, twice)
			}
		})
	}
}

// TestReadmeImageLiterals protects examples and unrelated attributes from asset resolution.
func TestReadmeImageLiterals(t *testing.T) {
	t.Parallel()
	for _, input := range []string{
		`<source srcset="https://cdn.example/a.png 1x, //cdn.example/b.png 2x">`,
		`<img src="#sample" srcset="data:image/png;base64,AAAA">`,
		`<img data-srcset="lazy.png" alt="Example srcset='local.png'">`,
		`<img srcset="" src=""><source srcset="  , "><img src="   ">`,
		`<code srcset="unrelated.png"></code>`,
		"````html\n<source srcset=\"example.png\">\n```\n<img src=\"example.png\">\n````",
		"~~~html\n<source srcset='example.png'>\n~~~",
	} {
		if got := rewriteImageLinks(input, "https://example.com/", "."); got != input {
			t.Errorf("unexpected rewrite from %q to %q", input, got)
		}
	}
}
