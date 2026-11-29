HealthDock Sample Input & Output Files
All files in this directory are 100% synthetic (no real user health data).
Input: sample-apple-health-export.zip (60 synthetic days, 2026-09-30 to 2026-11-28, two simulated devices: Sample Apple Watch and Sample iPhone).
Outputs: sample-context.md (90-day baseline window over the 60 days), sample-daily-summary.csv, sample-workouts.csv, and sample-daily-summary.json.
Every output file was produced by running the input ZIP through the exact same parser the website runs (assets/health-worker.js).
Generated: 2026-11-29.
Reproduce: node tools/make-samples.mjs
