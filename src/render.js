"use strict";

// 把状态画成一张终端卡片。纯函数：只吃状态和选项，吐字符串，方便单测。

const { moodOf, describe, XP_PER_LEVEL } = require("./state");
const { framesFor, SPECIES_LABEL } = require("./sprites");

const ANSI = {
  reset: "\u001b[0m",
  bold: "\u001b[1m",
  dim: "\u001b[2m",
  red: "\u001b[31m",
  green: "\u001b[32m",
  yellow: "\u001b[33m",
  blue: "\u001b[34m",
  magenta: "\u001b[35m",
  cyan: "\u001b[36m",
};

const SPRITE_WIDTH = 14;
const BAR_WIDTH = 10;
const ANSI_PATTERN = /\u001b\[[0-9;]*m/g;

function paint(text, code, color = true) {
  return color ? `${code}${text}${ANSI.reset}` : String(text);
}

// 中日韩字符在终端里占两列，否则右边框会歪。
function displayWidth(text) {
  const plain = String(text).replace(ANSI_PATTERN, "");
  let width = 0;
  for (const char of plain) {
    const code = char.codePointAt(0);
    const wide = (code >= 0x1100 && code <= 0x115f)
      || (code >= 0x2e80 && code <= 0xa4cf)
      || (code >= 0xac00 && code <= 0xd7a3)
      || (code >= 0xf900 && code <= 0xfaff)
      || (code >= 0xfe30 && code <= 0xfe6f)
      || (code >= 0xff00 && code <= 0xff60)
      || (code >= 0xffe0 && code <= 0xffe6)
      || (code >= 0x1f300 && code <= 0x1f64f)
      || (code >= 0x1f900 && code <= 0x1f9ff);
    width += wide ? 2 : 1;
  }
  return width;
}

function padEndDisplay(text, width) {
  const pad = Math.max(0, width - displayWidth(text));
  return `${text}${" ".repeat(pad)}`;
}

function bar(value, color = true) {
  const ratio = Math.min(1, Math.max(0, Number(value) / 100));
  const filled = Math.round(ratio * BAR_WIDTH);
  const filledText = "█".repeat(filled);
  const emptyText = "░".repeat(BAR_WIDTH - filled);
  const code = ratio > 0.6 ? ANSI.green : ratio > 0.3 ? ANSI.yellow : ANSI.red;
  return `${paint(filledText, code, color)}${paint(emptyText, ANSI.dim, color)}`;
}

function box(lines, color = true) {
  const width = lines.reduce((max, line) => Math.max(max, displayWidth(line)), 0);
  const top = paint(`╭${"─".repeat(width + 2)}╮`, ANSI.dim, color);
  const bottom = paint(`╰${"─".repeat(width + 2)}╯`, ANSI.dim, color);
  const body = lines.map((line) => `${paint("│", ANSI.dim, color)} ${padEndDisplay(line, width)} ${paint("│", ANSI.dim, color)}`);
  return [top, ...body, bottom].join("\n");
}

function xpPercent(state) {
  const rest = Math.max(0, Number(state.xp) || 0) % XP_PER_LEVEL;
  return Math.round((rest / XP_PER_LEVEL) * 100);
}

function renderCard(state, options = {}) {
  const { frame = 0, color = true, now = Date.now(), message = null, commitsToday = null } = options;
  const mood = moodOf(state, now);
  const frames = framesFor(state.species, mood);
  const art = frames[Math.abs(Math.floor(frame)) % frames.length];
  const stats = [
    `${paint("心情", ANSI.cyan, color)} ${bar(state.mood, color)} ${Math.round(state.mood)}`,
    `${paint("饱食", ANSI.yellow, color)} ${bar(state.hunger, color)} ${Math.round(state.hunger)}`,
    `${paint("精力", ANSI.green, color)} ${bar(state.energy, color)} ${Math.round(state.energy)}`,
    `${paint("经验", ANSI.magenta, color)} ${bar(xpPercent(state), color)} ${xpPercent(state)}%`,
  ];

  const body = [];
  const rows = Math.max(art.length, stats.length);
  for (let index = 0; index < rows; index += 1) {
    const left = art[index] ?? "";
    const right = stats[index] ?? "";
    body.push(`${padEndDisplay(left, SPRITE_WIDTH)}  ${right}`);
  }

  const commits = commitsToday === null ? state.commitsToday : commitsToday;
  const footer = `今日提交 ${commits} · 喂食 ${state.stats?.feed || 0} · 玩耍 ${state.stats?.play || 0} · 睡觉 ${state.stats?.sleep || 0}`;
  const lines = [
    `${paint(state.name, ANSI.bold, color)} · Lv.${state.level} · ${SPECIES_LABEL[state.species] || state.species}`,
    "",
    ...body,
    "",
    message ? paint(message, ANSI.green, color) : paint(describe(state, now), ANSI.dim, color),
    paint(footer, ANSI.dim, color),
  ];
  return box(lines, color);
}

module.exports = { ANSI, paint, displayWidth, padEndDisplay, bar, box, xpPercent, renderCard };
