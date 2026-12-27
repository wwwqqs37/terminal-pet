"use strict";

// 对外暴露的公共 API，方便在别的脚本里复用。

module.exports = {
  state: require("./state"),
  store: require("./store"),
  git: require("./git"),
  render: require("./render"),
  sprites: require("./sprites"),
  app: require("./app"),
};
