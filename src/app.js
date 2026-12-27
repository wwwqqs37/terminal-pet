"use strict";

// 运行层：把状态、存档、git、渲染拼起来。交互循环只在真正的 TTY 里启动。

const { decay, applyAction, creditCommits } = require("./state");
const { loadState, saveState } = require("./store");
const { countCommitsToday, todayKey } = require("./git");
const { renderCard, paint, ANSI } = require("./render");

const KEY_ACTIONS = { f: "feed", p: "play", s: "sleep", t: "pet" };

function helpLines(color = true) {
  return paint("f 喂食   p 玩耍   s 睡觉   t 摸摸   r 刷新提交数   q 退出", ANSI.dim, color);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 读档 → 结算离开期间的自然变化 → 记入今天新增的提交。
function settle({ statePath, now = Date.now(), cwd = process.cwd(), runner, credit = true } = {}) {
  const loaded = loadState(statePath, { now });
  let state = decay(loaded, now);
  const commitsToday = countCommitsToday({ cwd, runner });
  let message = null;
  if (credit) {
    const result = creditCommits(state, commitsToday, todayKey(new Date(now)), now);
    state = result.state;
    message = result.message;
  }
  return { state, commitsToday, message };
}

function act(state, action, now = Date.now()) {
  const result = applyAction(state, action, now);
  return { state: result.state, ok: result.ok, message: result.ok ? result.message : null };
}

// 交互模式：原始模式读按键，定时重绘形成动画。
function runInteractive({ statePath, color = true, cwd = process.cwd(), now = () => Date.now() } = {}) {
  return new Promise((resolve) => {
    const initial = settle({ statePath, now: now(), cwd });
    let state = initial.state;
    let message = initial.message;
    let frame = 0;

    const draw = () => {
      const commitsToday = countCommitsToday({ cwd });
      const card = renderCard(state, { frame, color, now: now(), message, commitsToday });
      process.stdout.write(`\u001b[2J\u001b[H${card}\n${helpLines(color)}\n`);
      frame += 1;
    };

    const finish = () => {
      clearInterval(timer);
      process.stdin.removeListener("data", onData);
      if (process.stdin.isTTY && typeof process.stdin.setRawMode === "function") {
        process.stdin.setRawMode(false);
      }
      process.stdin.pause();
      saveState(statePath, state);
      process.stdout.write(`\n${state.name}：下次见～\n`);
      resolve(state);
    };

    const onData = (chunk) => {
      const key = String(chunk).toLowerCase();
      if (key === "\u0003" || key === "q") {
        finish();
        return;
      }
      if (key === "r") {
        const refreshed = settle({ statePath, now: now(), cwd });
        state = refreshed.state;
        message = refreshed.message || "已刷新";
        draw();
        return;
      }
      const action = KEY_ACTIONS[key];
      if (!action) return;
      const result = act(state, action, now());
      if (!result.ok) return;
      state = result.state;
      message = result.message;
      saveState(statePath, state);
      draw();
    };

    if (process.stdin.isTTY && typeof process.stdin.setRawMode === "function") {
      process.stdin.setRawMode(true);
    }
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", onData);
    const timer = setInterval(draw, 700);
    draw();
  });
}

// 演示模式：不需要 TTY，自动做一串动作后退出，方便录屏和 CI。
async function runDemo({ statePath, color = true, cwd = process.cwd(), stepDelayMs = 400 } = {}) {
  const initial = settle({ statePath, cwd });
  let state = initial.state;
  const steps = ["feed", "play", "sleep", "pet"];
  for (let index = 0; index < steps.length; index += 1) {
    const result = act(state, steps[index]);
    state = result.state;
    process.stdout.write(`\n${index + 1}/${steps.length} ${steps[index]} → ${result.message}\n`);
    process.stdout.write(`${renderCard(state, { frame: index, color, message: result.message, commitsToday: initial.commitsToday })}\n`);
    if (stepDelayMs > 0) await delay(stepDelayMs);
  }
  saveState(statePath, state);
  return state;
}

module.exports = { KEY_ACTIONS, helpLines, settle, act, runInteractive, runDemo, delay };
