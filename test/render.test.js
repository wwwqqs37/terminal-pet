"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { displayWidth, padEndDisplay, bar, renderCard } = require("../src/render");
const { createState, SPECIES } = require("../src/state");
const { framesFor } = require("../src/sprites");

const ANSI_PATTERN = /\u001b\[[0-9;]*m/g;
const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);
const MOODS = ["idle", "happy", "hungry", "sleepy", "sleeping"];

test("displayWidth 把中文算两列、忽略颜色码", () => {
  assert.equal(displayWidth("abc"), 3);
  assert.equal(displayWidth("团子"), 4);
  assert.equal(displayWidth("\u001b[32m团子\u001b[0m"), 4);
  assert.equal(displayWidth("♪"), 1);
});

test("padEndDisplay 按显示宽度补齐", () => {
  assert.equal(padEndDisplay("团子", 6), "团子  ");
  assert.equal(padEndDisplay("abcdef", 3), "abcdef");
});

test("bar 的填充比例正确", () => {
  assert.equal(bar(0, false).replace(ANSI_PATTERN, ""), "░".repeat(10));
  assert.equal(bar(100, false).replace(ANSI_PATTERN, ""), "█".repeat(10));
  assert.equal(bar(50, false).replace(ANSI_PATTERN, ""), "█".repeat(5) + "░".repeat(5));
});

test("renderCard 输出名字、等级和四根状态条", () => {
  const state = createState({ now: T0 });
  const card = renderCard(state, { color: false, now: T0, commitsToday: 4 });
  assert.match(card, /团子/);
  assert.match(card, /Lv\.1/);
  for (const label of ["心情", "饱食", "精力", "经验"]) assert.match(card, new RegExp(label));
  assert.match(card, /今日提交 4/);
});

test("renderCard 的颜色开关", () => {
  const state = createState({ now: T0 });
  assert.equal(ANSI_PATTERN.test(renderCard(state, { color: false, now: T0 })), false);
  assert.equal(ANSI_PATTERN.test(renderCard(state, { color: true, now: T0 })), true);
});

test("renderCard 的每一行等宽（边框对齐）", () => {
  const state = { ...createState({ now: T0 }), name: "年糕", species: "slime" };
  const lines = renderCard(state, { color: true, now: T0, message: "吃得很香" }).split("\n");
  const widths = new Set(lines.map((line) => displayWidth(line)));
  assert.equal(widths.size, 1, `行宽不一致：${[...widths].join(",")}`);
});

test("所有物种与心情都能渲染，帧会轮播", () => {
  for (const species of SPECIES) {
    for (const mood of MOODS) {
      const frames = framesFor(species, mood);
      assert.equal(frames.length, 2, `${species}/${mood} 应有 2 帧`);
      const state = { ...createState({ species, now: T0 }) };
      const first = renderCard(state, { color: false, now: T0, frame: 0 });
      const second = renderCard(state, { color: false, now: T0, frame: 1 });
      assert.ok(first.length > 0 && second.length > 0);
    }
  }
  const idle = framesFor("cat", "idle");
  assert.notDeepEqual(idle[0], idle[1]);
});
