"use strict";

// 像素帧：每个物种每种心情 2 帧，渲染时轮播形成“呼吸”动画。
// 反斜杠用 String.fromCharCode(92) 拼出来，源码里不出现转义序列，避免踩坑。

const B = String.fromCharCode(92);

const cat = (eyes, tail = "") => [` /${B}_/${B}`, `( ${eyes} )`, ` > ^ <${tail}`];
const fox = (eyes, tail = "") => [` /${B}   /${B}`, `( ${eyes}  )${tail}`, ` ${B}__^__/`];
const slime = (eyes, tail = "") => ["  .-----.", ` (  ${eyes}  )${tail}`, "  '-----'"];

function buildSet(make) {
  return {
    idle: [make("o.o"), make("-.-")],
    happy: [make("^.^", "  ♪"), make("^o^", "  ♫")],
    hungry: [make(";_;"), make(";o;")],
    sleepy: [make("-.-", "  z"), make("-.-", "  z")],
    sleeping: [make("-.-", "  zZ"), make("-.-", "  Zz")],
  };
}

const SPRITES = {
  cat: buildSet(cat),
  fox: buildSet(fox),
  // 史莱姆的眼睛用空格分隔，单独建一套。
  slime: {
    idle: [slime("o o"), slime("- -")],
    happy: [slime("^ ^", "  ♪"), slime("^o^", "  ♫")],
    hungry: [slime("; ;"), slime(";o;")],
    sleepy: [slime("- -", "  z"), slime("- -", "  z")],
    sleeping: [slime("- -", "  zZ"), slime("- -", "  Zz")],
  },
};

const SPECIES_LABEL = { cat: "猫", slime: "史莱姆", fox: "狐狸" };
const MOODS = ["idle", "happy", "hungry", "sleepy", "sleeping"];

function framesFor(species, mood) {
  const set = SPRITES[species] || SPRITES.cat;
  return set[mood] || set.idle;
}

module.exports = { SPRITES, SPECIES_LABEL, MOODS, framesFor };
