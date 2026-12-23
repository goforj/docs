package docs

import (
	"fmt"
	"path"
	"regexp"
	"strconv"
	"strings"
)

var markdownImageRegex = regexp.MustCompile(`!\[[^\]]*\]\(([^)]+)\)`)
var htmlImageRegex = regexp.MustCompile(`(?i)<(?:img|source)\s(?:[^"'<>]|"[^"]*"|'[^']*')*>`)

// imageAttributeRegex consumes quoted values in full to keep alt and title text literal.
var imageAttributeRegex = regexp.MustCompile(`(?i)(?:\s+(srcset|src)\s*=\s*)?("[^"]*"|'[^']*')`)
var htmlAnchorLinkRegex = regexp.MustCompile(`(?i)(<a\b[^>]*\bhref\s*=\s*["'])([^"']+)(["'])`)
var anchorTagRegex = regexp.MustCompile(`(<a (?:id|name)=["'])([^"']+)(["']></a>)`)
var standaloneAnchorRegex = regexp.MustCompile(`^ {0,3}(?:` + anchorTagRegex.String() + `[ \t]*)+$`)
var headingAnchorRegex = regexp.MustCompile(`^(#{1,6}) <a id="([^"]+)"></a>\s*(.+)$`)
var headingIDRegex = regexp.MustCompile(`\{#([^}]+)\}`)
var headingWithIDRegex = regexp.MustCompile(`^(#{1,6})\s+(.+?)\s+\{#([^}]+)\}\s*$`)
var frameworkGuideHeadingRegex = regexp.MustCompile(`(?m)^## Using [Ww]ith GoForj(?:\s|$)`)

var markdownHeadingRegex = regexp.MustCompile(`^(#{1,6})\s+(.+?)\s*$`)

// readmeFence distinguishes rendered Markdown from literal examples using the opening marker.
type readmeFence struct {
	marker string
}

// skip includes both fence lines so an example with a shorter nested fence stays intact.
func (f *readmeFence) skip(line string) bool {
	trimmed := strings.TrimSpace(line)
	if !strings.HasPrefix(trimmed, "```") && !strings.HasPrefix(trimmed, "~~~") {
		return f.marker != ""
	}
	marker := trimmed[:len(trimmed)-len(strings.TrimLeft(trimmed, string(trimmed[0])))]
	if f.marker == "" {
		f.marker = marker
	} else if strings.HasPrefix(marker, f.marker) && strings.TrimSpace(trimmed[len(marker):]) == "" {
		f.marker = ""
	}
	return true
}

// transformReadme resolves repository links before adding the documentation site's headings.
func transformReadme(readme string, repo RepoConfig, rawBase string) string {
	updated := rewriteImageLinks(readme, rawBase, path.Dir(repo.ReadmePath))
	updated = rewriteMarkdownLinks(updated, repo)
	updated = appendFrameworkGuide(updated, repo.FrameworkGuide)
	updated = libraryPageHeading(updated, repo)
	updated = rewriteHeadingAnchors(updated)
	return withFrontmatter(repo, updated)
}

// libraryPageHeading gives standalone references one primary heading while retaining README section anchors.
func libraryPageHeading(content string, repo RepoConfig) string {
	title := repo.Title
	if title == "" {
		title = repo.Slug
	}
	lines := strings.Split(content, "\n")
	var fence readmeFence
	primary := false
	for i, line := range lines {
		if !fence.skip(line) && strings.HasPrefix(line, "# ") {
			heading := strings.TrimSpace(strings.TrimPrefix(line, "# "))
			if !primary && (strings.EqualFold(heading, title) || strings.EqualFold(heading, "GoForj "+title)) {
				lines[i] = "# " + title + " Library for Go {#" + defaultAnchor(heading) + "}"
				primary = true
			} else {
				lines[i] = "#" + line
			}
		}
	}
	if primary {
		return strings.Join(lines, "\n")
	}
	return "# " + title + " Library for Go\n\n" + strings.Join(lines, "\n")
}

// appendFrameworkGuide keeps framework-specific guidance out of standalone source READMEs while preserving navigation in the docs projection.
func appendFrameworkGuide(content string, guide FrameworkGuide) string {
	if guide.Title == "" || guide.Path == "" || guide.Summary == "" || frameworkGuideHeadingRegex.MatchString(content) {
		return content
	}

	content = strings.TrimRight(content, "\n")
	return fmt.Sprintf(
		"%s\n\n## Using with GoForj\n\n%s\n\nFor the App workflow, see [%s](%s).\n",
		content,
		guide.Summary,
		guide.Title,
		guide.Path,
	)
}

// rewriteImageLinks processes consecutive prose lines together because picture tags can span lines.
func rewriteImageLinks(content, rawBase, readmeDir string) string {
	var out strings.Builder
	var fence readmeFence
	start, offset := 0, 0
	for line := range strings.SplitAfterSeq(content, "\n") {
		if fence.skip(line) {
			if start < offset {
				out.WriteString(rewriteImageBlock(content[start:offset], rawBase, readmeDir))
			}
			out.WriteString(line)
			start = offset + len(line)
		}
		offset += len(line)
	}
	out.WriteString(rewriteImageBlock(content[start:], rawBase, readmeDir))
	return out.String()
}

// rewriteImageBlock keeps fallback images and responsive sources relative to the same README.
func rewriteImageBlock(block, rawBase, readmeDir string) string {
	block = markdownImageRegex.ReplaceAllStringFunc(block, func(match string) string {
		parts := markdownImageRegex.FindStringSubmatchIndex(match)
		return match[:parts[2]] + rewriteImageURL(match[parts[2]:parts[3]], rawBase, readmeDir) + match[parts[3]:]
	})
	return htmlImageRegex.ReplaceAllStringFunc(block, func(tag string) string {
		return imageAttributeRegex.ReplaceAllStringFunc(tag, func(attr string) string {
			return rewriteImageAttribute(attr, rawBase, readmeDir)
		})
	})
}

// rewriteImageAttribute preserves the original quotes and spacing around the URL.
func rewriteImageAttribute(attr, rawBase, readmeDir string) string {
	parts := imageAttributeRegex.FindStringSubmatchIndex(attr)
	if parts[2] < 0 {
		return attr
	}
	start, end := parts[4]+1, parts[5]-1
	value := attr[start:end]
	if strings.EqualFold(attr[parts[2]:parts[3]], "srcset") {
		value = rewriteImageCandidates(value, rawBase, readmeDir)
	} else {
		value = rewriteImageURL(value, rawBase, readmeDir)
	}
	return attr[:start] + value + attr[end:]
}

// rewriteImageCandidates preserves each descriptor and commas inside URLs, including data images.
func rewriteImageCandidates(value, rawBase, readmeDir string) string {
	const space = " \t\n\r\f"
	var out strings.Builder
	for value != "" {
		rest := strings.TrimLeft(value, space+",")
		out.WriteString(value[:len(value)-len(rest)])
		if rest == "" {
			break
		}
		end := strings.IndexAny(rest, space)
		if end < 0 {
			end = len(rest)
		}
		url := strings.TrimRight(rest[:end], ",")
		out.WriteString(rewriteImageURL(url, rawBase, readmeDir))
		descriptor, next, more := strings.Cut(rest[len(url):], ",")
		out.WriteString(descriptor)
		if more {
			out.WriteByte(',')
		}
		value = next
	}
	return out.String()
}

// rewriteImageURL keeps externally hosted assets and fragment references intact.
func rewriteImageURL(url, rawBase, readmeDir string) string {
	trimmed := strings.TrimSpace(url)
	if trimmed == "" {
		return url
	}
	lower := strings.ToLower(trimmed)
	if strings.HasPrefix(lower, "//") || strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://") || strings.HasPrefix(lower, "data:") {
		return trimmed
	}
	if strings.HasPrefix(trimmed, "#") {
		return trimmed
	}

	return rawBase + readmeTarget(readmeDir, trimmed)
}

// readmeTarget resolves a README-relative link within its repository and keeps rooted links at the root.
func readmeTarget(dir, target string) string {
	if strings.HasPrefix(target, "/") {
		return strings.TrimPrefix(target, "/")
	}
	resolved := strings.TrimPrefix(path.Join("/", dir, target), "/")
	if strings.HasSuffix(target, "/") && resolved != "" {
		resolved += "/"
	}
	return resolved
}

// rewriteMarkdownLinks resolves links in the surrounding prose and leaves examples runnable.
func rewriteMarkdownLinks(content string, repo RepoConfig) string {
	base := webGithubBase(repo)
	branch := repo.Branch
	if branch == "" {
		branch = "main"
	}
	lines := strings.Split(content, "\n")
	var fence readmeFence
	for i, line := range lines {
		if fence.skip(line) {
			continue
		}
		line = rewriteLineLinks(line, base, branch, path.Dir(repo.ReadmePath))
		lines[i] = rewriteHTMLLineLinks(line, base, branch, path.Dir(repo.ReadmePath))
	}
	return strings.Join(lines, "\n")
}

// rewriteHTMLLineLinks rewrites repository-relative anchor targets embedded in raw HTML.
func rewriteHTMLLineLinks(line, base, branch, readmeDir string) string {
	return htmlAnchorLinkRegex.ReplaceAllStringFunc(line, func(match string) string {
		parts := htmlAnchorLinkRegex.FindStringSubmatch(match)
		if len(parts) != 4 {
			return match
		}
		return parts[1] + rewriteLinkURL(parts[2], base, branch, readmeDir) + parts[3]
	})
}

func rewriteLineLinks(line, base, branch, readmeDir string) string {
	var out strings.Builder
	start := 0
	for {
		open := strings.Index(line[start:], "[")
		if open == -1 {
			out.WriteString(line[start:])
			break
		}
		open += start
		if open > 0 && line[open-1] == '!' {
			out.WriteString(line[start : open+1])
			start = open + 1
			continue
		}
		closeBracket := linkLabelEnd(line[open:])
		if closeBracket == -1 {
			out.WriteString(line[start : open+1])
			start = open + 1
			continue
		}
		closeBracket += open
		closeParen := strings.Index(line[closeBracket+2:], ")")
		if closeParen == -1 {
			out.WriteString(line[start:])
			break
		}
		closeParen += closeBracket + 2
		out.WriteString(line[start : closeBracket+2])
		url := line[closeBracket+2 : closeParen]
		out.WriteString(rewriteLinkURL(url, base, branch, readmeDir))
		out.WriteString(")")
		start = closeParen + 1
	}
	return out.String()
}

// linkLabelEnd balances nested image labels so linked badges retain their outer repository target.
func linkLabelEnd(label string) int {
	depth := 0
	for i := 0; i < len(label); i++ {
		switch label[i] {
		case '\\':
			i++
		case '[':
			depth++
		case ']':
			depth--
			if depth == 0 {
				if i+1 < len(label) && label[i+1] == '(' {
					return i
				}
				return -1
			}
		}
	}
	return -1
}

func rewriteLinkURL(url, base, branch, readmeDir string) string {
	trimmed := strings.TrimSpace(url)
	lower := strings.ToLower(trimmed)
	if strings.HasPrefix(lower, "http://") ||
		strings.HasPrefix(lower, "https://") ||
		strings.HasPrefix(lower, "mailto:") {
		return trimmed
	}
	if strings.HasPrefix(trimmed, "#") {
		return "#" + normalizeHeadingAnchor(strings.TrimPrefix(trimmed, "#"))
	}

	pathPart := trimmed
	anchor := ""
	if hashIndex := strings.Index(trimmed, "#"); hashIndex != -1 {
		pathPart = trimmed[:hashIndex]
		anchor = trimmed[hashIndex:]
	}

	mode := repositoryLinkMode(pathPart)
	pathPart = readmeTarget(readmeDir, pathPart)
	if pathPart == "" {
		return trimmed
	}

	return base + mode + "/" + branch + "/" + pathPart + anchor
}

// repositoryLinkMode recognizes conventional extensionless repository files because GitHub serves them through its blob route.
func repositoryLinkMode(pathPart string) string {
	if strings.HasSuffix(pathPart, "/") {
		return "tree"
	}

	leaf := path.Base(pathPart)
	if strings.Contains(leaf, ".") {
		return "blob"
	}

	switch strings.ToLower(leaf) {
	case "authors", "changelog", "code_of_conduct", "codeowners", "contributing", "dockerfile", "license", "licence", "makefile", "notice", "readme", "security":
		return "blob"
	default:
		return "tree"
	}
}

// rewriteHeadingAnchors gives source-owned IDs priority so API links keep targeting declaration examples when a section has the same name.
func rewriteHeadingAnchors(content string) string {
	lines := strings.Split(content, "\n")
	explicitAnchors := explicitHeadingAnchorCounts(lines)
	used := map[string]struct{}{}
	var fence readmeFence
	for i, line := range lines {
		if fence.skip(line) {
			continue
		}
		if standaloneAnchorRegex.MatchString(line) {
			lines[i] = anchorTagRegex.ReplaceAllStringFunc(line, func(tag string) string {
				matches := anchorTagRegex.FindStringSubmatch(tag)
				anchor := normalizeHeadingAnchor(matches[2])
				explicitAnchors[anchor]--
				unique := claimHeadingAnchor(anchor, used, explicitAnchors, true)
				return strings.Replace(matches[1], " name=", " id=", 1) + unique + matches[3]
			})
			continue
		}
		if matches := headingAnchorRegex.FindStringSubmatch(line); len(matches) == 4 {
			level := matches[1]
			anchor := normalizeHeadingAnchor(matches[2])
			title := strings.TrimSpace(matches[3])
			explicitAnchors[anchor]--
			unique := claimHeadingAnchor(anchor, used, explicitAnchors, true)
			lines[i] = fmt.Sprintf("%s %s {#%s}", level, title, unique)
			continue
		}
		if matches := headingWithIDRegex.FindStringSubmatch(line); len(matches) == 4 {
			level := matches[1]
			title := strings.TrimSpace(matches[2])
			anchor := normalizeHeadingAnchor(matches[3])
			explicitAnchors[anchor]--
			unique := claimHeadingAnchor(anchor, used, explicitAnchors, true)
			lines[i] = fmt.Sprintf("%s %s {#%s}", level, title, unique)
			continue
		}
		if matches := markdownHeadingRegex.FindStringSubmatch(line); len(matches) == 3 {
			level := matches[1]
			title := strings.TrimSpace(matches[2])
			anchor := defaultAnchor(title)
			// GitHub omits periods in implicit IDs; honor source links while preserving existing unreferenced IDs.
			linkedAnchor := strings.ReplaceAll(anchor, ".", "")
			if strings.Contains(content, "(#"+linkedAnchor+")") || strings.Contains(content, `href="#`+linkedAnchor+`"`) || strings.Contains(content, "href='#"+linkedAnchor+"'") {
				anchor = linkedAnchor
			}
			unique := claimHeadingAnchor(anchor, used, explicitAnchors, false)
			lines[i] = fmt.Sprintf("%s %s {#%s}", level, title, unique)
		}
	}
	return strings.Join(lines, "\n")
}

// explicitHeadingAnchorCounts reserves source-owned IDs before implicit Markdown headings are assigned their anchors.
func explicitHeadingAnchorCounts(lines []string) map[string]int {
	counts := map[string]int{}
	var fence readmeFence
	for _, line := range lines {
		if fence.skip(line) {
			continue
		}
		if standaloneAnchorRegex.MatchString(line) {
			for _, matches := range anchorTagRegex.FindAllStringSubmatch(line, -1) {
				counts[normalizeHeadingAnchor(matches[2])]++
			}
			continue
		}

		if matches := headingAnchorRegex.FindStringSubmatch(line); len(matches) == 4 {
			counts[normalizeHeadingAnchor(matches[2])]++
			continue
		}
		if matches := headingWithIDRegex.FindStringSubmatch(line); len(matches) == 4 {
			counts[normalizeHeadingAnchor(matches[3])]++
		}
	}
	return counts
}

// normalizeHeadingAnchor keeps explicit IDs aligned with VitePress link normalization.
func normalizeHeadingAnchor(anchor string) string {
	return strings.ReplaceAll(anchor, ".", "-")
}

// claimHeadingAnchor keeps the preferred explicit ID when possible and otherwise selects the first unclaimed, unreserved suffix.
func claimHeadingAnchor(anchor string, used map[string]struct{}, reserved map[string]int, explicit bool) string {
	if anchor == "" {
		return anchor
	}
	if _, exists := used[anchor]; !exists && (explicit || reserved[anchor] == 0) {
		used[anchor] = struct{}{}
		return anchor
	}

	for suffix := 2; ; suffix++ {
		candidate := fmt.Sprintf("%s-%d", anchor, suffix)
		_, exists := used[candidate]
		if !exists && reserved[candidate] == 0 {
			used[candidate] = struct{}{}
			return candidate
		}
	}
}

// defaultAnchor mirrors the simple heading normalization used by the imported README pages.
func defaultAnchor(title string) string {
	lower := strings.ToLower(strings.TrimSpace(title))
	lower = strings.ReplaceAll(lower, "?", "")
	lower = strings.ReplaceAll(lower, "·", "")
	lower = strings.ReplaceAll(lower, "—", "")
	lower = strings.ReplaceAll(lower, "–", "")
	lower = strings.ReplaceAll(lower, " ", "-")
	lower = strings.ReplaceAll(lower, "\t", "-")
	lower = strings.ReplaceAll(lower, "--", "-")
	return strings.Trim(lower, "-")
}

// withFrontmatter identifies standalone references and lets the primary heading own the search title.
func withFrontmatter(repo RepoConfig, content string) string {
	title := repo.Title
	if title == "" {
		title = repo.Slug
	}
	repoURL := strings.TrimSuffix(repo.CloneURL, ".git")
	autoTitle := "noAutoTitle: true\n"
	frontmatter := fmt.Sprintf(
		"---\ntitle: %s\ndescription: %s\nrepoSlug: %s\nrepoUrl: %s\n%s---\n\n",
		title+" Library for Go",
		strconv.Quote(repo.Description),
		repo.Slug,
		repoURL,
		autoTitle,
	)
	return frontmatter + content
}
