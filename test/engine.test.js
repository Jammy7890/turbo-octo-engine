"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Engine = require("../engine.js");

test("pitch progress is clamped and reaches the plate", () => {
  const pitch = { startX: 500, startY: 170, targetX: 540, targetY: 470, breakX: 0, drop: 0 };
  assert.deepEqual(Engine.getPitchPosition(pitch, -1), { x: 500, y: 170, radius: 6 });
  const finish = Engine.getPitchPosition(pitch, 1);
  assert.equal(finish.x, 540);
  assert.equal(finish.y, 470);
  assert.equal(finish.radius, 15);
});

test("a centered swing at the contact point is perfect", () => {
  const result = Engine.evaluateSwing({ elapsed: 0.985, duration: 1, x: 500, sweetSpotX: 500 });
  assert.equal(result.quality, "perfect");
  assert.equal(result.power, 1);
});

test("a badly mistimed swing is a miss", () => {
  const result = Engine.evaluateSwing({ elapsed: 0.2, duration: 1, x: 500, sweetSpotX: 500 });
  assert.equal(result.quality, "miss");
  assert.equal(result.power, 0);
});

test("a swing outside the contact zone is a miss", () => {
  const result = Engine.evaluateSwing({ elapsed: 0.985, duration: 1, x: 700, sweetSpotX: 500 });
  assert.equal(result.quality, "miss");
});

test("pitch break bends laterally and sinks vertically", () => {
  const pitch = { startX: 500, startY: 170, targetX: 500, targetY: 470, breakX: 30, drop: 20 };
  const middle = Engine.getPitchPosition(pitch, 0.5);
  assert.ok(middle.x > 529 && middle.x < 531);
  assert.ok(middle.y > 334 && middle.y < 335);
});

test("rookie timing is more forgiving than legend timing", () => {
  const swing = { elapsed: 0.92, duration: 1, x: 500, sweetSpotX: 500 };
  const rookie = Engine.evaluateSwing({ ...swing, tolerance: 1.42 });
  const legend = Engine.evaluateSwing({ ...swing, tolerance: 0.76 });
  assert.notEqual(rookie.quality, "miss");
  assert.equal(legend.quality, "miss");
});

test("distance and points remain bounded and deterministic", () => {
  assert.equal(Engine.calculateDistance(1, 0, 0), 493);
  assert.equal(Engine.calculateDistance(8, 80, 40), 510);
  assert.equal(Engine.calculateDistance(-3, -80, -40), 65);
  assert.equal(Engine.calculatePoints(400, "perfect", 1.5), 10800);
  assert.equal(Engine.calculatePoints(400, "miss", 1), 0);
});
