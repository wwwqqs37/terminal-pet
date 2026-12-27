"use strict";

// 只读 git：数一数当前仓库今天有多少次提交，拿来哄宠物开心。

const { execFileSync } = require("node:child_process");

function parseCommitCount(stdout) {
  return String(stdout || "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0).length;
}

function defaultRunner(args, cwd) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    timeout: 5000,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

// 不在仓库里、没装 git、权限不足……任何失败都当作 0，绝不让宠物命令报错。
function countCommitsToday({ cwd = process.cwd(), runner = defaultRunner } = {}) {
  try {
    return parseCommitCount(runner(["log", "--since=midnight", "--pretty=format:%h"], cwd));
  } catch (_err) {
    return 0;
  }
}

function todayKey(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

module.exports = { parseCommitCount, countCommitsToday, todayKey, defaultRunner };
