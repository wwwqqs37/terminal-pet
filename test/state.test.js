"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  clamp,
  levelOf,
  xpToNextLevel,
  createState,
  decay,
  applyAction,
  moodOf,
  describe,
  rename,
  setSpecies,
  creditCommits,
  MAX_IDLE_HOURS,
  SLEEP_MS,
} = require("../src/state");

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);
const HOUR = 3600000;

test("createState 给出一只健康的宠物", () => {
  const state = createState({ now: T0 });
  assert.equal(state.species, "cat");
  assert.equal(state.name, "团子");
  assert.equal(state.level, 1);
  assert.equal(state.hunger, 80);
  assert.deepEqual(state.stats, { feed: 0, play: 0, sleep: 0, pet: 0, commit: 0 });
  assert.equal(state.lastSeen, T0);
});

test("createState 拒绝未知物种并裁剪名字", () => {
  assert.equal(createState({ species: "dragon" }).species, "cat");
  assert.equal(createState({ species: "fox" }).name, "栗子");
  assert.equal(createState({ name: "  超级无敌长的名字呀超级无敌  " }).name.length, 12);
});

test("clamp 把数值限制在 0..100", () => {
  assert.equal(clamp(150), 100);
  assert.equal(clamp(-20), 0);
  assert.equal(clamp("abc"), 0);
  assert.equal(clamp(42), 42);
});

test("decay 按小时结算，且不会超过上限", () => {
  const state = createState({ now: T0 });
  const after = decay(state, T0 + HOUR);
  assert.equal(after.hunger, 74);
  assert.equal(after.mood, 76);
  assert.equal(after.energy, 88);
  assert.equal(after.lastSeen, T0 + HOUR);

  const long = decay(state, T0 + 1000 * HOUR);
  assert.equal(long.hunger, clamp(80 - 6 * MAX_IDLE_HOURS));
  assert.equal(long.mood, clamp(80 - 4 * MAX_IDLE_HOURS));
  assert.equal(long.energy, 100);
});

test("decay 对倒流的时间不生效", () => {
  const state = createState({ now: T0 });
  const after = decay(state, T0 - 5 * HOUR);
  assert.equal(after.hunger, state.hunger);
  assert.equal(after.mood, state.mood);
});

test("applyAction 改变数值、记录统计并处理升级", () => {
  let state = createState({ now: T0 });
  state = { ...state, hunger: 40, mood: 40, energy: 40 };
  const fed = applyAction(state, "feed", T0);
  assert.equal(fed.ok, true);
  assert.equal(fed.state.hunger, 70);
  assert.equal(fed.state.stats.feed, 1);
  assert.equal(fed.state.xp, 10);

  const played = applyAction(fed.state, "play", T0);
  assert.equal(played.state.mood, 70);
  assert.equal(played.state.energy, 20);
  assert.equal(played.state.hunger, 62);
});

test("applyAction 数值封顶、未知动作不改动状态", () => {
  const state = { ...createState({ now: T0 }), hunger: 95 };
  assert.equal(applyAction(state, "feed", T0).state.hunger, 100);
  const unknown = applyAction(state, "dance", T0);
  assert.equal(unknown.ok, false);
  assert.equal(unknown.state, state);
});

test("睡觉会进入睡眠状态，其他动作会唤醒", () => {
  const state = createState({ now: T0 });
  const slept = applyAction(state, "sleep", T0);
  assert.equal(slept.state.asleepUntil, T0 + SLEEP_MS);
  assert.equal(moodOf(slept.state, T0 + 1000), "sleeping");
  assert.equal(moodOf(slept.state, T0 + SLEEP_MS + 1), "happy");
  assert.equal(applyAction(slept.state, "pet", T0).state.asleepUntil, 0);
});

test("moodOf 的优先级：睡觉 > 饿 > 困 > 开心 > 发呆", () => {
  const base = createState({ now: T0 });
  assert.equal(moodOf({ ...base, hunger: 20, energy: 10 }, T0), "hungry");
  assert.equal(moodOf({ ...base, energy: 10 }, T0), "sleepy");
  assert.equal(moodOf({ ...base, mood: 90, hunger: 90 }, T0), "happy");
  assert.equal(moodOf({ ...base, mood: 40, hunger: 60 }, T0), "idle");
  assert.equal(moodOf({ ...base, asleepUntil: T0 + 10 }, T0), "sleeping");
  assert.match(describe({ ...base, hunger: 10 }, T0), /喂/);
});

test("等级与升级提示", () => {
  assert.equal(levelOf(0), 1);
  assert.equal(levelOf(99), 1);
  assert.equal(levelOf(100), 2);
  assert.equal(xpToNextLevel(100), 100);
  assert.equal(xpToNextLevel(150), 50);
  const state = { ...createState({ now: T0 }), xp: 95 };
  const result = applyAction(state, "feed", T0);
  assert.equal(result.leveledUp, true);
  assert.equal(result.state.level, 2);
  assert.match(result.message, /Lv\.2/);
});

test("rename / setSpecies 校验输入", () => {
  const state = createState({ now: T0 });
  assert.equal(rename(state, "   ").ok, false);
  assert.equal(rename(state, "年糕").state.name, "年糕");
  assert.equal(setSpecies(state, "dragon").ok, false);
  assert.equal(setSpecies(state, "slime").state.species, "slime");
});

test("creditCommits 只记增量、跨天重置、并有上限", () => {
  const state = createState({ now: T0 });
  const first = creditCommits(state, 3, "2026-01-01", T0);
  assert.equal(first.credited, 3);
  assert.equal(first.state.commitsToday, 3);
  assert.equal(first.state.stats.commit, 3);

  const again = creditCommits(first.state, 3, "2026-01-01", T0);
  assert.equal(again.credited, 0);
  assert.equal(again.state.xp, first.state.xp);

  const more = creditCommits(again.state, 5, "2026-01-01", T0);
  assert.equal(more.credited, 2);

  const nextDay = creditCommits(more.state, 1, "2026-01-02", T0 + 24 * HOUR);
  assert.equal(nextDay.credited, 1);
  assert.equal(nextDay.state.commitsToday, 1);

  const huge = creditCommits(nextDay.state, 999, "2026-01-03", T0 + 48 * HOUR);
  assert.equal(huge.credited, 20);
});
