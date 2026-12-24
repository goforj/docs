// Package main measures model operations against the same fixture as Eloquent.
package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"slices"
	"strconv"
	"strings"
	"time"

	"goforj.dev/orm"
	"goforj.dev/orm/dashboard"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

// monitor gives GORM the same five mapped columns and child keys as dashboard.Monitor.
type monitor struct {
	ID         int64
	Name       string
	Enabled    bool
	LastStatus string
	OwnerID    *int64
	Checks     []check
}

type check struct {
	ID        int64
	MonitorID int64
	Status    string
}

type run func(string, int64, bool) int64

// must aborts a sample on the first failed statement.
func must[T any](v T, err error) T {
	if err != nil {
		panic(err)
	}
	return v
}

// result requires a successful write before counting the affected rows.
func result(r *gorm.DB) int64 {
	if r.Error != nil {
		panic(r.Error)
	}
	return r.RowsAffected
}

// native keeps query construction inside the timed operation.
func native(pool *sql.DB) run {
	db := orm.Open(pool, orm.Config{Dialect: orm.SQLite})
	ctx := context.Background()
	return func(op string, id int64, verify bool) int64 {
		q := db.Query[dashboard.Monitor]()
		m := dashboard.Monitors()
		switch op {
		case "find":
			row := must(q.ByID(ctx, id))
			return row.ID
		case "list", "related":
			q = q.Filter(m.Enabled.Eq(true), m.ID.Gte(id)).Sort(m.ID.Asc()).Limit(20)
			if op == "related" {
				q = q.WithChecks()
			}
			rows := must(q.All(ctx))
			if verify {
				verifyPage(rows, op == "related")
			}
			return rows[19].ID + int64(len(rows[19].Checks))
		case "count":
			return must(q.Filter(m.Enabled.Eq(true)).Count(ctx))
		case "insert":
			row := dashboard.Monitor{Name: fmt.Sprintf("new-%d", id), Enabled: true, LastStatus: "up"}
			if err := q.Insert(ctx, &row); err != nil {
				panic(err)
			}
			return row.ID
		case "update":
			return must(q.WhereID(id).Update(ctx, m.LastStatus.Set("down")))
		case "delete":
			return must(q.WhereID(id).Delete(ctx))
		}
		panic(op)
	}
}

// gormClient disables the extra transaction wrapper so every mutation autocommits once.
func gormClient(pool *sql.DB) run {
	db := must(gorm.Open(sqlite.Dialector{Conn: pool}, &gorm.Config{SkipDefaultTransaction: true}))
	return func(op string, id int64, verify bool) int64 {
		switch op {
		case "find":
			var row monitor
			result(db.First(&row, id))
			return row.ID
		case "list", "related":
			var rows []monitor
			q := db.Where("enabled = ? AND id >= ?", true, id).Order("id").Limit(20)
			if op == "related" {
				q = q.Preload("Checks")
			}
			result(q.Find(&rows))
			if verify {
				verifyPage(rows, op == "related")
			}
			return rows[19].ID + int64(len(rows[19].Checks))
		case "count":
			var count int64
			result(db.Model(&monitor{}).Where("enabled = ?", true).Count(&count))
			return count
		case "insert":
			row := monitor{Name: fmt.Sprintf("new-%d", id), Enabled: true, LastStatus: "up"}
			result(db.Create(&row))
			return row.ID
		case "update":
			return result(db.Model(&monitor{}).Where("id = ?", id).Update("last_status", "down"))
		case "delete":
			return result(db.Delete(&monitor{}, id))
		}
		panic(op)
	}
}

// raw uses hand-written SQL and assembles the relationship with one extra query.
func raw(db *sql.DB) run {
	return func(op string, id int64, verify bool) int64 {
		switch op {
		case "find":
			var m monitor
			if err := db.QueryRow("SELECT * FROM monitors WHERE id = ?", id).Scan(&m.ID, &m.Name, &m.Enabled, &m.LastStatus, &m.OwnerID); err != nil {
				panic(err)
			}
			return m.ID
		case "list", "related":
			rs := must(db.Query("SELECT * FROM monitors WHERE enabled = ? AND id >= ? ORDER BY id LIMIT 20", true, id))
			rows := make([]monitor, 0, 20)
			for rs.Next() {
				var m monitor
				if err := rs.Scan(&m.ID, &m.Name, &m.Enabled, &m.LastStatus, &m.OwnerID); err != nil {
					panic(err)
				}
				rows = append(rows, m)
			}
			if err := rs.Err(); err != nil {
				panic(err)
			}
			if op == "related" {
				parents := map[int64]*monitor{}
				ids := make([]any, len(rows))
				for i := range rows {
					ids[i] = rows[i].ID
					parents[rows[i].ID] = &rows[i]
				}
				children := must(db.Query("SELECT * FROM checks WHERE monitor_id IN (?"+strings.Repeat(",?", len(ids)-1)+")", ids...))
				for children.Next() {
					var c check
					if err := children.Scan(&c.ID, &c.MonitorID, &c.Status); err != nil {
						panic(err)
					}
					parent := parents[c.MonitorID]
					parent.Checks = append(parent.Checks, c)
				}
				if err := children.Err(); err != nil {
					panic(err)
				}
			}
			if verify {
				verifyPage(rows, op == "related")
			}
			return rows[19].ID + int64(len(rows[19].Checks))
		case "count":
			var n int64
			if err := db.QueryRow("SELECT COUNT(*) FROM monitors WHERE enabled = ?", true).Scan(&n); err != nil {
				panic(err)
			}
			return n
		case "insert":
			return must(must(db.Exec("INSERT INTO monitors(name,enabled,last_status,owner_id) VALUES (?,?,?,?)", fmt.Sprintf("new-%d", id), true, "up", nil)).LastInsertId())
		case "update":
			return must(must(db.Exec("UPDATE monitors SET last_status = ? WHERE id = ?", "down", id)).RowsAffected())
		case "delete":
			return must(must(db.Exec("DELETE FROM monitors WHERE id = ?", id)).RowsAffected())
		}
		panic(op)
	}
}

// sample isolates each workload so a deletion cannot change the next read.
func sample(client func(*sql.DB) run, op string, n int, fixture string) map[string]any {
	db := must(sql.Open("sqlite3", ":memory:"))
	defer db.Close()
	db.SetMaxOpenConns(1)
	must(db.Exec(fixture))
	fn := client(db)
	// Reset writes after warming the statements and model metadata.
	for i := int64(1); i <= 32; i++ {
		fn(op, i, i == 1)
	}
	must(db.Exec("DROP TABLE checks; DROP TABLE monitors;" + fixture))
	var sum int64
	start := time.Now()
	for i := int64(1); i <= int64(n); i++ {
		sum += fn(op, i, false)
	}
	elapsed := time.Since(start).Nanoseconds()
	var state, engine string
	if err := db.QueryRow(string(must(os.ReadFile("state.sql")))).Scan(&state, &engine); err != nil {
		panic(err)
	}
	return map[string]any{"ns": elapsed, "sum": sum, "state": state, "engine": engine}
}

// main emits one JSON object per client round for the shared verifier.
func main() {
	client := map[string]func(*sql.DB) run{"raw": raw, "gorm": gormClient, "orm": native}[os.Args[1]]
	n := must(strconv.Atoi(os.Args[2]))
	fixture := string(must(os.ReadFile("fixture.sql")))
	out := map[string]any{}
	for _, op := range os.Args[3:] {
		out[op] = sample(client, op, n, fixture)
	}
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		panic(err)
	}
}

// verifyPage normalizes both Go model types outside the timer.
func verifyPage(rows any, related bool) {
	var page []monitor
	if err := json.Unmarshal(must(json.Marshal(rows)), &page); err != nil {
		panic(err)
	}
	if len(page) != 20 {
		panic("incomplete page")
	}
	for i, m := range page {
		id := int64(2*i + 1)
		if m.ID != id || m.Name != fmt.Sprintf("site-%d", id) || !m.Enabled || m.LastStatus != "up" || m.OwnerID != nil {
			panic("unexpected monitor")
		}
		if !related && len(m.Checks) == 0 {
			continue
		}
		up, down := check{2*id - 1, id, "up"}, check{2 * id, id, "down"}
		if !related || len(m.Checks) != 2 || !slices.Contains(m.Checks, up) || !slices.Contains(m.Checks, down) {
			panic("unexpected checks")
		}
	}
}
