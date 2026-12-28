import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLiveWsUrl,
  clampAnnotationPercent,
  computeRmsLevel,
  downsampleTo16k,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from './liveAudio';

test('float32 PCM16 base64 round-trips accurately', () => {
  const input = new Float32Array([-1, -0.5, 0, 0.25, 0.99]);
  const encoded = float32ToPcm16Base64(input);
  const decoded = pcm16Base64ToFloat32(encoded);
  assert.equal(decoded.length, input.length);
  for (let i = 0; i < input.length; i++) {
    assert.ok(Math.abs(decoded[i] - input[i]) < 0.001);
  }
});

test('downsampleTo16k reduces 48kHz audio to 1/3 sample count', () => {
  const source = new Float32Array(4800).fill(0.5);
  const resampled = downsampleTo16k(source, 48000);
  assert.equal(resampled.length, 1600);
  assert.ok(Math.abs(resampled[0] - 0.5) < 0.0001);
});

test('clampAnnotationPercent normalizes 0-1000 coords inside safe viewport bounds', () => {
  assert.deepEqual(clampAnnotationPercent(500, 250), { x: 50, y: 25 });
  assert.deepEqual(clampAnnotationPercent(-100, 1400), { x: 4, y: 94 });
  assert.deepEqual(clampAnnotationPercent(Number.NaN, 500), { x: 50, y: 50 });
});

test('computeRmsLevel bounds energy between 0 and 1', () => {
  assert.equal(computeRmsLevel(new Float32Array([0, 0, 0])), 0);
  assert.equal(computeRmsLevel(new Float32Array([1, -1, 1, -1])), 1);
});

test('buildLiveWsUrl chooses ws or wss and encodes voice param', () => {
  assert.equal(
    buildLiveWsUrl({ protocol: 'https:', host: 'example.com' }, 'Puck'),
    'wss://example.com/live?voice=Puck',
  );
  assert.equal(
    buildLiveWsUrl({ protocol: 'http:', host: 'localhost:3000' }, 'Kore'),
    'ws://localhost:3000/live?voice=Kore',
  );
});
