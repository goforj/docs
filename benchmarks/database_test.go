package benchmarks

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/glebarez/sqlite"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

const (
	recordCount = 1000
	rangeSize   = 20
)

// benchmarkRecord keeps row size fixed as the write workloads update revision.
type benchmarkRecord struct {
	ID       int64  `gorm:"primaryKey;autoIncrement:false"`
	Name     string `gorm:"size:64;not null"`
	Payload  string `gorm:"size:256;not null"`
	Revision int64  `gorm:"not null"`
}

// benchmarkDatabase recreates the table so earlier writes cannot change the next sample's layout.
func benchmarkDatabase(tb testing.TB, dialector gorm.Dialector) *gorm.DB {
	tb.Helper()
	database, err := gorm.Open(dialector, &gorm.Config{
		SkipDefaultTransaction:                   true,
		DisableForeignKeyConstraintWhenMigrating: true,
		Logger:                                   logger.Default.LogMode(logger.Silent),
		NowFunc:                                  func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		tb.Fatal(err)
	}
	pool, err := database.DB()
	if err != nil {
		tb.Fatal(err)
	}
	pool.SetMaxOpenConns(1)
	pool.SetMaxIdleConns(1)
	tb.Cleanup(func() {
		if err := pool.Close(); err != nil {
			tb.Error(err)
		}
	})
	if err := database.Migrator().DropTable(&benchmarkRecord{}); err != nil {
		tb.Fatal(err)
	}
	if err := database.AutoMigrate(&benchmarkRecord{}); err != nil {
		tb.Fatal(err)
	}
	records := make([]benchmarkRecord, recordCount)
	for i := range records {
		id := i + 1
		records[i] = benchmarkRecord{ID: int64(id), Name: fmt.Sprintf("user-%04d", id), Payload: "A fixed database benchmark payload."}
	}
	if err := database.CreateInBatches(records, 100).Error; err != nil {
		tb.Fatal(err)
	}
	return database
}

// pointRead fetches a full row using its primary key.
func pointRead(database *gorm.DB, index int) *gorm.DB {
	var record benchmarkRecord
	return database.First(&record, index%recordCount+1)
}

// rangeRead loads a contiguous page through the primary-key index.
func rangeRead(database *gorm.DB, index int) *gorm.DB {
	start := index%(recordCount-rangeSize+1) + 1
	var records []benchmarkRecord
	return database.Where("id >= ? AND id < ?", start, start+rangeSize).Order("id").Find(&records)
}

// updateRecord commits an increment without growing the table.
func updateRecord(database *gorm.DB, index int) *gorm.DB {
	id := index%recordCount + 1
	return database.Model(&benchmarkRecord{}).Where("id = ?", id).UpdateColumn("revision", gorm.Expr("revision + 1"))
}

// mixedReadWrite gives reads and writes independent key sequences so both visit every row.
func mixedReadWrite(database *gorm.DB, index int) *gorm.DB {
	cycle, position := index/5, index%5
	if position == 4 {
		return updateRecord(database, cycle)
	}
	return pointRead(database, cycle*4+position)
}

// BenchmarkDatabase measures sequential GORM statements with setup and warmup outside the timer.
func BenchmarkDatabase(b *testing.B) {
	workloads := []struct {
		name string
		rows int64
		run  func(*gorm.DB, int) *gorm.DB
	}{
		{"point_read", 1, pointRead},
		{"range_read", rangeSize, rangeRead},
		{"update", 1, updateRecord},
		{"mixed", 1, mixedReadWrite},
	}
	for _, workload := range workloads {
		b.Run(workload.name, func(b *testing.B) {
			for _, driver := range []string{"mysql", "postgres", "sqlite"} {
				b.Run(driver, func(b *testing.B) {
					database := benchmarkDatabase(b, benchmarkDialector(b, driver))
					const warmup = 5
					for i := range warmup {
						checkDatabaseResult(b, workload.run(database, i), workload.rows)
					}
					index := warmup
					b.ReportAllocs()
					for b.Loop() {
						checkDatabaseResult(b, workload.run(database, index), workload.rows)
						index++
					}
				})
			}
		})
	}
}

// benchmarkDialector keeps SQLite file-backed and connects service drivers to local fixtures.
func benchmarkDialector(b *testing.B, driver string) gorm.Dialector {
	switch driver {
	case "mysql":
		dsn := os.Getenv("FORJ_BENCH_MYSQL_DSN")
		if dsn == "" {
			b.Fatal("FORJ_BENCH_MYSQL_DSN is required")
		}
		return mysql.Open(dsn)
	case "postgres":
		dsn := os.Getenv("FORJ_BENCH_POSTGRES_DSN")
		if dsn == "" {
			b.Fatal("FORJ_BENCH_POSTGRES_DSN is required")
		}
		return postgres.Open(dsn)
	case "sqlite":
		return sqlite.Open(filepath.Join(b.TempDir(), "bench.db"))
	default:
		b.Fatalf("unknown database driver %q", driver)
		return nil
	}
}

// checkDatabaseResult prevents successful no-op statements from being reported as measurements.
func checkDatabaseResult(tb testing.TB, result *gorm.DB, rows int64) {
	if result.Error != nil {
		tb.Fatal(result.Error)
	}
	if result.RowsAffected != rows {
		tb.Fatalf("affected rows: got %d, want %d", result.RowsAffected, rows)
	}
}

// TestDatabaseWorkloads checks the range boundary and confirms each write updates the expected row.
func TestDatabaseWorkloads(t *testing.T) {
	database := benchmarkDatabase(t, sqlite.Open(filepath.Join(t.TempDir(), "bench.db")))
	checkDatabaseResult(t, pointRead(database, recordCount-1), 1)
	checkDatabaseResult(t, rangeRead(database, recordCount-rangeSize), rangeSize)
	checkDatabaseResult(t, updateRecord(database, recordCount-1), 1)
	for i := range 10 {
		checkDatabaseResult(t, mixedReadWrite(database, i), 1)
	}
	var written []benchmarkRecord
	checkDatabaseResult(t, database.Where("revision <> 0").Order("id").Find(&written), 3)
	for i, id := range []int64{1, 2, recordCount} {
		if written[i].ID != id || written[i].Revision != 1 {
			t.Fatalf("write %d: got row %d at revision %d, want row %d at revision 1", i, written[i].ID, written[i].Revision, id)
		}
	}
}
