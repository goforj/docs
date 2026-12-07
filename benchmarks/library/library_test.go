package library

import (
	"bytes"
	"fmt"
	"strconv"
	"testing"
	"time"

	"github.com/goforj/feature"
	"github.com/goforj/metrics"
)

// BenchmarkFeature measures public flag checks and the cost of a consistent request snapshot.
func BenchmarkFeature(b *testing.B) {
	ctx := b.Context()
	source, err := feature.NewMemorySource(feature.Document{
		Schema: feature.TypedSchemaVersion,
		Flags: map[string]feature.Flag{
			"checkout": {Default: true},
			"reports": {
				Default: false,
				Rules: []feature.Rule{
					{Attributes: map[string]string{"plan": "pro"}, Value: true},
				},
			},
			"recommendations": {
				Default: false,
				Rules: []feature.Rule{
					{Rollout: &feature.Rollout{BasisPoints: 5_000, Salt: "recommendations-v1"}, Value: true},
				},
			},
			"audit": {Default: false},
		},
	})
	if err != nil {
		b.Fatal(err)
	}
	client, err := feature.Open(ctx, source)
	if err != nil {
		b.Fatal(err)
	}
	flags := feature.New(client)
	target := feature.Target{Key: "tenant:42", Attributes: map[string]any{"plan": "pro"}}
	tenant := flags.For(target)
	var rolloutTargets [64]*feature.Scope
	var enabled [64]bool
	var enabledCount int
	for index := range rolloutTargets {
		rolloutTargets[index] = flags.For(feature.Target{Key: "tenant:" + strconv.Itoa(index)})
		enabled[index] = rolloutTargets[index].Enabled(ctx, "recommendations")
		if enabled[index] {
			enabledCount++
		}
	}
	if enabledCount == 0 || enabledCount == len(rolloutTargets) {
		b.Fatal("expected both rollout outcomes")
	}
	recommendations := tenant.Enabled(ctx, "recommendations")

	b.Run("Boolean", func(b *testing.B) {
		b.ReportAllocs()
		for b.Loop() {
			if !flags.Enabled(ctx, "checkout") {
				b.Fatal("checkout should be enabled")
			}
		}
	})
	b.Run("TenantTargeting", func(b *testing.B) {
		b.ReportAllocs()
		for b.Loop() {
			if !tenant.Enabled(ctx, "reports") {
				b.Fatal("reports should be enabled for a pro tenant")
			}
		}
	})
	b.Run("PercentageRollout", func(b *testing.B) {
		b.ReportAllocs()
		index := 0
		for b.Loop() {
			if rolloutTargets[index].Enabled(ctx, "recommendations") != enabled[index] {
				b.Fatal("rollout assignment changed")
			}
			index = (index + 1) % len(rolloutTargets)
		}
	})
	b.Run("RequestSnapshot", func(b *testing.B) {
		b.ReportAllocs()
		for b.Loop() {
			snapshot, err := flags.Snapshot()
			if err != nil {
				b.Fatal(err)
			}
			request := snapshot.For(target)
			if !request.Enabled(ctx, "checkout") ||
				!request.Enabled(ctx, "reports") ||
				request.Enabled(ctx, "recommendations") != recommendations ||
				request.Enabled(ctx, "audit") {
				b.Fatal("request snapshot returned unexpected flag values")
			}
		}
	})
}

// BenchmarkMetrics measures recording in memory and preparing Prometheus scrape output.
func BenchmarkMetrics(b *testing.B) {
	registry := metrics.NewRegistry()
	counter := registry.MustCounter(metrics.Descriptor{
		Name: "requests", Help: "Total requests.",
	})
	histogram := registry.MustDurationHistogram(metrics.Descriptor{
		Name: "request.duration", Help: "Request durations.",
	}, metrics.DefaultDurationBounds())
	routes := registry.MustCounterVec(metrics.Descriptor{
		Name: "requests.by_route", Help: "Total requests per route.",
	}, []string{"method", "route"})
	routes.WithLabelValues("GET", "/items").Inc()

	b.Run("Counter", func(b *testing.B) {
		b.ReportAllocs()
		for b.Loop() {
			counter.Inc()
		}
	})
	b.Run("LabeledCounter", func(b *testing.B) {
		b.ReportAllocs()
		for b.Loop() {
			routes.WithLabelValues("GET", "/items").Inc()
		}
	})
	b.Run("Histogram", func(b *testing.B) {
		b.ReportAllocs()
		for b.Loop() {
			histogram.ObserveDuration(42 * time.Millisecond)
		}
	})
	for _, series := range []int{100, 1000} {
		b.Run(fmt.Sprintf("Scrape%d", series), func(b *testing.B) {
			registry := metrics.NewRegistry()
			requests := registry.MustCounterVec(metrics.Descriptor{
				Name: "requests", Help: "Total requests per route.",
			}, []string{"route"})
			for index := range series {
				requests.WithLabelValues("/route/" + strconv.Itoa(index)).Inc()
			}
			var output bytes.Buffer
			b.ReportAllocs()
			for b.Loop() {
				output.Reset()
				if err := metrics.EncodePrometheus(&output, registry.Snapshot()); err != nil {
					b.Fatal(err)
				}
			}
		})
	}
}
