"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { parseCommitCount, countCommitsToday, todayKey } = require("../src/git");

test("parseCommitCount 统计非空行", () => {
  assert.equal(parseCommitCount(""), 0);
  assert.equal(parseCommitCount("   \n\n"), 0);
  assert.equal(parseCommitCount("a1b2c3\n"), 1);
  assert.equal(parseCommitCount("a1b2c3\nd4e5f6\r\ng7h8i9"), 3);
  assert.equal(parseCommitCount(null), 0);
});

test("countCommitsToday 使用注入的 runner", () => {
  const calls = [];
  const runner = (args, cwd) => {
    calls.push({ args, cwd });
    return "a1\nb2\nc3\n";
  };
  const count = countCommitsToday({ cwd: "/tmp/repo", runner });
  assert.equal(count, 3);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ["log", "--since=midnight", "--pretty=format:%h"]);
  assert.equal(calls[0].cwd, "/tmp/repo");
});

test("countCommitsToday 在出错时返回 0", () => {
  const boom = () => {
    throw new Error("not a git repository");
  };
  assert.equal(countCommitsToday({ runner: boom }), 0);
});

test("todayKey 输出本地日期", () => {
  assert.equal(todayKey(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(todayKey(new Date(2026, 11, 31)), "2026-12-31");
});
