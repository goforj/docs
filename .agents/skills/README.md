# Documentation writing skills

Invoke `$goforj-docs-writing` to draft or review a GoForj guide. It uses `technical-writing` for general writing guidance and `unslop` for the prose edit. Invoke `$unslop` directly for a copyedit focused on filler, vague claims, and repetitive phrasing.

Follow the [GoForj docs constitution](../../ai/docs-constitution.md), [terminology](../../ai/terminology.md), and [style guide](../../ai/docs-style-guide.md) when applying these skills. Those govern GoForj-specific choices, including ownership of generated documentation. Verify commands, APIs, and behavior against their authoritative sources.

`technical-writing` and `unslop` come from [pstack at commit 2c2c4f1](https://github.com/cursor/plugins/tree/2c2c4f1991c216e7e861971c072ce52c1fb5a8e0/pstack/skills) under its MIT license. GoForj adds its Markdown line-wrapping convention to `technical-writing`.
