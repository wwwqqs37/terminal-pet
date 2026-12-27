"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { defaultStatePath, normalize, loadState, saveState, resetState } = require("../src/store");

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-pet-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("defaultStatePath 尊重环境变量与默认位置", () => {
  const custom = defaultStatePath({ TERMINAL_PET_STATE: "  ./pet.json  " }, "/home/dev");
  assert.equal(custom, path.resolve("./pet.json"));
  assert.equal(defaultStatePath({}, "/home/dev"), path.join("/home/dev", ".terminal-pet", "state.json"));
});

test("saveState / loadState 往返一致", (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, "nested", "state.json");
  const state = { ...normalize({}, 1), name: "年糕", hunger: 12, xp: 250, level: 3 };
  saveState(file, state);
  const loaded = loadState(file, { now: 1 });
  assert.equal(loaded.name, "年糕");
  assert.equal(loaded.hunger, 12);
  assert.equal(loaded.xp, 250);
  assert.equal(loaded.level, 3);
});

test("存档不存在时给出默认宠物", (t) => {
  const dir = tempDir(t);
  const state = loadState(path.join(dir, "missing.json"), { now: 5 });
  assert.equal(state.species, "cat");
  assert.equal(state.lastSeen, 5);
});

test("存档损坏时保留副本并重新开始", (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, "state.json");
  fs.writeFileSync(file, "{ not json", "utf8");
  const state = loadState(file, { now: 7 });
  assert.equal(state.species, "cat");
  assert.equal(fs.existsSync(`${file}.corrupt`), true);
});

test("normalize 忽略类型不对的字段", () => {
  const state = normalize({ name: 42, hunger: "abc", mood: 55, stats: { feed: 3 }, species: "fox" }, 1);
  assert.equal(state.name, "团子");
  assert.equal(state.hunger, 80);
  assert.equal(state.mood, 55);
  assert.equal(state.species, "fox");
  assert.equal(state.stats.feed, 3);
  assert.equal(state.stats.play, 0);
});

test("resetState 删除存档且不报错", (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, "state.json");
  saveState(file, normalize({}, 1));
  assert.equal(fs.existsSync(file), true);
  assert.equal(resetState(file), true);
  assert.equal(fs.existsSync(file), false);
  assert.equal(resetState(file), true);
});
