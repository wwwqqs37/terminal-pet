"use strict";

// 存档读写：默认放在 ~/.terminal-pet/state.json，可用环境变量或 --state 覆盖。

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createState } = require("./state");

function defaultStatePath(env = process.env, home = os.homedir()) {
  const override = typeof env.TERMINAL_PET_STATE === "string" ? env.TERMINAL_PET_STATE.trim() : "";
  if (override) return path.resolve(override);
  return path.join(home, ".terminal-pet", "state.json");
}

// 存档可能被手工改坏或来自旧版本：只接受类型正确的字段，其余回落到默认值。
function normalize(raw, now = Date.now()) {
  const base = createState({ now });
  if (!raw || typeof raw !== "object") return base;
  const merged = { ...base };
  for (const key of ["name", "species"]) {
    if (typeof raw[key] === "string" && raw[key]) merged[key] = raw[key];
  }
  for (const key of ["hunger", "mood", "energy"]) {
    if (Number.isFinite(Number(raw[key]))) merged[key] = Number(raw[key]);
  }
  for (const key of ["xp", "level", "bornAt", "lastSeen", "asleepUntil", "commitsToday"]) {
    if (Number.isFinite(Number(raw[key]))) merged[key] = Number(raw[key]);
  }
  if (typeof raw.commitsDate === "string") merged.commitsDate = raw.commitsDate;
  if (raw.stats && typeof raw.stats === "object") {
    merged.stats = { ...base.stats, ...raw.stats };
  }
  return merged;
}

function loadState(filePath, { now = Date.now() } = {}) {
  let text;
  try {
    text = fs.readFileSync(filePath, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return createState({ now });
    return createState({ now });
  }
  try {
    return normalize(JSON.parse(text), now);
  } catch (_err) {
    // 存档损坏：留一份副本方便排查，然后从默认状态重新开始。
    try {
      fs.copyFileSync(filePath, `${filePath}.corrupt`);
    } catch (_copyErr) { /* 复制失败不影响继续 */ }
    return createState({ now });
  }
}

function saveState(filePath, state) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, filePath);
  return filePath;
}

function resetState(filePath) {
  try {
    fs.rmSync(filePath, { force: true });
    return true;
  } catch (_err) {
    return false;
  }
}

module.exports = { defaultStatePath, normalize, loadState, saveState, resetState };
