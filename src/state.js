"use strict";

// 宠物状态模型：全部是纯函数，不碰终端、不碰磁盘，方便单测。

const ACTIONS = {
  feed: { hunger: 30, mood: 5, energy: 0, xp: 10, message: "吃得很香" },
  play: { hunger: -8, mood: 25, energy: -20, xp: 15, message: "玩得很开心" },
  sleep: { hunger: -5, mood: 5, energy: 45, xp: 8, message: "睡了一觉" },
  pet: { hunger: 0, mood: 8, energy: 0, xp: 5, message: "被摸了摸" },
  commit: { hunger: 0, mood: 10, energy: -3, xp: 20, message: "看到你提交了代码" },
};

// 每小时自然变化：饿、心情下降，精力回升。
const DECAY_PER_HOUR = { hunger: 6, mood: 4, energy: -8 };
const MAX_IDLE_HOURS = 72;
const SLEEP_MS = 30 * 60 * 1000;
const XP_PER_LEVEL = 100;
const MAX_COMMIT_CREDIT = 20;

const SPECIES = ["cat", "slime", "fox"];
const DEFAULT_NAMES = { cat: "团子", slime: "果冻", fox: "栗子" };
const DEFAULT_STATE = {
  version: 1,
  species: "cat",
  hunger: 80,
  mood: 80,
  energy: 80,
  xp: 0,
};

function clamp(value, min = 0, max = 100) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

function levelOf(xp) {
  return 1 + Math.floor(Math.max(0, Number(xp) || 0) / XP_PER_LEVEL);
}

function xpToNextLevel(xp) {
  const rest = Math.max(0, Number(xp) || 0) % XP_PER_LEVEL;
  return XP_PER_LEVEL - rest;
}

function createState({ species = "cat", name, now = Date.now() } = {}) {
  const chosen = SPECIES.includes(species) ? species : DEFAULT_STATE.species;
  return {
    ...DEFAULT_STATE,
    species: chosen,
    name: typeof name === "string" && name.trim() ? name.trim().slice(0, 12) : DEFAULT_NAMES[chosen],
    level: 1,
    bornAt: now,
    lastSeen: now,
    asleepUntil: 0,
    stats: { feed: 0, play: 0, sleep: 0, pet: 0, commit: 0 },
    commitsDate: null,
    commitsToday: 0,
  };
}

// 按离开的时长结算自然变化；离开再久也只结算到上限，避免一夜之间归零。
function decay(state, now = Date.now()) {
  const elapsedHours = Math.min(
    MAX_IDLE_HOURS,
    Math.max(0, (now - Number(state.lastSeen || now)) / 3600000),
  );
  if (elapsedHours <= 0) return { ...state, lastSeen: now };
  return {
    ...state,
    hunger: clamp(state.hunger - DECAY_PER_HOUR.hunger * elapsedHours),
    mood: clamp(state.mood - DECAY_PER_HOUR.mood * elapsedHours),
    energy: clamp(state.energy - DECAY_PER_HOUR.energy * elapsedHours),
    lastSeen: now,
  };
}

function applyAction(state, action, now = Date.now()) {
  const effect = ACTIONS[action];
  if (!effect) return { state, ok: false, message: `unknown action: ${action}` };
  const next = {
    ...state,
    hunger: clamp(state.hunger + effect.hunger),
    mood: clamp(state.mood + effect.mood),
    energy: clamp(state.energy + effect.energy),
    xp: Math.max(0, Number(state.xp) || 0) + effect.xp,
    lastSeen: now,
    asleepUntil: action === "sleep" ? now + SLEEP_MS : 0,
    stats: { ...state.stats, [action]: (state.stats?.[action] || 0) + 1 },
  };
  next.level = levelOf(next.xp);
  const leveledUp = next.level > (state.level || 1);
  return {
    state: next,
    ok: true,
    leveledUp,
    message: leveledUp ? `${effect.message}，升到 Lv.${next.level}！` : effect.message,
  };
}

function isAsleep(state, now = Date.now()) {
  return Number(state.asleepUntil || 0) > now;
}

// 决定画哪一组帧：睡觉 > 饿 > 困 > 开心 > 发呆。
function moodOf(state, now = Date.now()) {
  if (isAsleep(state, now)) return "sleeping";
  if (state.hunger <= 30) return "hungry";
  if (state.energy <= 25) return "sleepy";
  if (state.mood >= 70 && state.hunger >= 50) return "happy";
  return "idle";
}

const MOOD_LINES = {
  sleeping: "Zzz… 睡得正香",
  hungry: "肚子咕咕叫，喂点东西吧（f）",
  sleepy: "有点困了，睡一会儿吧（s）",
  happy: "心情很好，陪我玩一会儿吧（p）",
  idle: "发呆中…（t 摸摸它）",
};

function describe(state, now = Date.now()) {
  return MOOD_LINES[moodOf(state, now)];
}

function rename(state, name) {
  const trimmed = typeof name === "string" ? name.trim().slice(0, 12) : "";
  if (!trimmed) return { state, ok: false, message: "名字不能为空" };
  return { state: { ...state, name: trimmed }, ok: true, message: `改名成功：${trimmed}` };
}

function setSpecies(state, species) {
  if (!SPECIES.includes(species)) {
    return { state, ok: false, message: `未知物种，可选：${SPECIES.join(" / ")}` };
  }
  return { state: { ...state, species }, ok: true, message: `物种已切换为 ${species}` };
}

// 今天第一次看到时重置基线；比已记录的多出来的提交数记到宠物头上。
function creditCommits(state, commitsToday, today, now = Date.now()) {
  const total = Math.max(0, Math.floor(Number(commitsToday) || 0));
  const sameDay = state.commitsDate === today;
  const seen = sameDay ? Math.max(0, Number(state.commitsToday) || 0) : 0;
  const credited = Math.min(MAX_COMMIT_CREDIT, Math.max(0, total - seen));
  let next = { ...state, commitsDate: today, commitsToday: total };
  let message = null;
  if (credited > 0) {
    const result = applyAction(next, "commit", now);
    next = result.state;
    next.stats = { ...next.stats, commit: (next.stats?.commit || 0) + credited - 1 };
    message = `今天有 ${total} 次提交，+${credited * ACTIONS.commit.xp} XP`;
  }
  return { state: next, credited, message };
}

module.exports = {
  ACTIONS,
  DECAY_PER_HOUR,
  MAX_IDLE_HOURS,
  SLEEP_MS,
  XP_PER_LEVEL,
  SPECIES,
  DEFAULT_NAMES,
  clamp,
  levelOf,
  xpToNextLevel,
  createState,
  decay,
  applyAction,
  isAsleep,
  moodOf,
  describe,
  rename,
  setSpecies,
  creditCommits,
};
