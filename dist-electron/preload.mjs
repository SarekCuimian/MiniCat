"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("miniCat", {
  platform: process.platform
});
