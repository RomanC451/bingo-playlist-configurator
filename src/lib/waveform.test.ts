import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PLACEHOLDER_PEAKS,
  buildMirroredWaveformPath,
  labelToMs,
  msToLabel,
  placeholderWaveform,
} from "./waveform.ts";

describe("waveform labels", () => {
  it("formats and parses minute labels", () => {
    assert.equal(msToLabel(0), "0:00");
    assert.equal(msToLabel(65_000), "1:05");
    assert.equal(labelToMs("1:05"), 65_000);
    assert.equal(labelToMs("1:60"), null);
    assert.equal(labelToMs("105"), null);
  });
});

describe("waveform drawing", () => {
  it("builds a placeholder waveform and a closed mirrored path", () => {
    const waveform = placeholderWaveform(12_000);
    assert.equal(waveform.durationMs, 12_000);
    assert.equal(waveform.peaks.length, PLACEHOLDER_PEAKS);
    assert.equal(buildMirroredWaveformPath([]), "");
    const path = buildMirroredWaveformPath([0.2, 0.8], 100, 100);
    assert.match(path, /^M /);
    assert.match(path, / Z$/);
  });
});
