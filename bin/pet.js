#!/usr/bin/env node
"use strict";

const path = require("node:path");
const pkg = require("../package.json");
const { settle, act, runInteractive, runDemo } = require("../src/app");
const { rename, setSpecies } = require("../src/state");
const { defaultStatePath, saveState, resetState } = require("../src/store");
const { renderCard } = require("../src/render");

const HELP = `terminal-pet v${pkg.version} — 一只住在终端里的像素宠物

用法：
  pet                     进入交互模式（需要 TTY）
  pet --status            只看一眼状态，不改存档
  pet --demo              自动演示一串动作后退出
  pet --feed | --play | --sleep | --pet
                          做一次动作并打印结果
  pet --rename <名字>     改名（最多 12 个字符）
  pet --species <物种>    换物种：cat / slime / fox
  pet --reset             清空存档，重新领养
  pet --state <路径>      指定存档文件（默认 ~/.terminal-pet/state.json）
  pet --no-color          关闭颜色
  pet --help | --version

交互模式按键：f 喂食  p 玩耍  s 睡觉  t 摸摸  r 刷新提交数  q 退出
`;

function parseArgs(argv) {
  const options = { actions: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case "--status": options.status = true; break;
      case "--demo": options.demo = true; break;
      case "--feed": options.actions.push("feed"); break;
      case "--play": options.actions.push("play"); break;
      case "--sleep": options.actions.push("sleep"); break;
      case "--pet": options.actions.push("pet"); break;
      case "--rename": options.rename = argv[++index]; break;
      case "--species": options.species = argv[++index]; break;
      case "--reset": options.reset = true; break;
      case "--state": options.statePath = argv[++index]; break;
      case "--no-color": options.color = false; break;
      case "--help": case "-h": options.help = true; break;
      case "--version": case "-v": options.version = true; break;
      default: options.unknown = arg;
    }
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(HELP);
    return 0;
  }
  if (options.version) {
    process.stdout.write(`${pkg.version}\n`);
    return 0;
  }
  if (options.unknown) {
    process.stderr.write(`未知参数：${options.unknown}\n用 pet --help 查看用法。\n`);
    return 1;
  }

  const color = options.color !== false && Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
  const statePath = options.statePath ? path.resolve(options.statePath) : defaultStatePath();

  if (options.reset) {
    resetState(statePath);
    process.stdout.write("存档已清空，下次运行会重新领养一只宠物。\n");
    return 0;
  }
  if (options.demo) {
    await runDemo({ statePath, color });
    return 0;
  }

  // --status 是只读的：不结算提交、不写存档。
  const { state: settled, commitsToday, message: settleMessage } = settle({
    statePath,
    credit: !options.status,
  });
  let state = settled;
  const messages = settleMessage ? [settleMessage] : [];

  if (options.rename) {
    const result = rename(state, options.rename);
    state = result.state;
    messages.push(result.message);
  }
  if (options.species) {
    const result = setSpecies(state, options.species);
    state = result.state;
    messages.push(result.message);
  }
  for (const action of options.actions) {
    const result = act(state, action);
    state = result.state;
    if (result.message) messages.push(result.message);
  }
  const message = messages.length ? messages.join("；") : null;

  const mutated = Boolean(options.rename || options.species || options.actions.length);
  if (mutated) saveState(statePath, state);

  const wantsInteractive = !options.status && !mutated && process.stdin.isTTY && process.stdout.isTTY;
  if (wantsInteractive) {
    await runInteractive({ statePath, color });
    return 0;
  }

  process.stdout.write(`${renderCard(state, { color, message, commitsToday })}\n`);
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    process.stderr.write(`${err && err.stack ? err.stack : err}\n`);
    process.exit(1);
  });
