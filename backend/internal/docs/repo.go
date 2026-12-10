package docs

import "strings"

// RepoConfig describes a repo to pull docs from.
type RepoConfig struct {
	Slug           string
	Title          string
	Description    string
	CloneURL       string
	Branch         string
	OutputPath     string
	ReadmePath     string
	RepoName       string
	FrameworkGuide FrameworkGuide
}

// FrameworkGuide links a standalone library page to its canonical App guide.
type FrameworkGuide struct {
	Title   string
	Path    string
	Summary string
}

// checkoutName keeps each page's clone separate when its upstream repository changes.
func (repo RepoConfig) checkoutName() string {
	if repo.RepoName != "" && repo.RepoName != repo.Slug {
		return repo.Slug + "-" + repo.RepoName
	}
	return repo.Slug
}

func webGithubBase(repo RepoConfig) string {
	if repo.RepoName != "" {
		return ensureTrailingSlash("https://github.com/goforj/" + repo.RepoName)
	}
	base := strings.TrimSuffix(repo.CloneURL, ".git")
	return ensureTrailingSlash(base)
}

func rawGithubBase(repo RepoConfig, branch string) string {
	repoName := repo.Slug
	if repo.RepoName != "" {
		repoName = repo.RepoName
	}
	base := "https://raw.githubusercontent.com/goforj/" + repoName + "/" + branch + "/"
	return ensureTrailingSlash(base)
}

func ensureTrailingSlash(value string) string {
	if strings.HasSuffix(value, "/") {
		return value
	}
	return value + "/"
}
