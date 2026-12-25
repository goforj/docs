# Database benchmark results

The [performance page](https://goforj.dev/performance#bench-database) reads [results.json](results.json) directly. The [ORM repository](https://github.com/goforj/orm/tree/main/benchmarks/models) owns the clients, database fixtures, version pins and measurement checks.

To refresh PostgreSQL, MySQL, MariaDB and SQLite, check out `orm` alongside `goforj-docs` and run the following from the ORM root with Node.js and Docker installed.

```sh
make benchmark-models
# Verified all 1152 samples.
```

For a different layout, set `DOCS_DIR` to the path of the docs checkout. Review the snapshot diff and run `npm run test:performance` from the docs checkout’s `docs` directory. The Reproduce link uses the measured ORM commit, so make sure that commit is available on GitHub before publishing the page.
