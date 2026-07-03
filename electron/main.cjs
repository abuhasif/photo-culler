const { app, BrowserWindow, protocol } = require("electron");
const path = require("path");
const { exiftool } = require("exiftool-vendored");
const { registerMediaProtocol } = require("./lib/media-protocol.cjs");
const { registerPhotoIpc } = require("./lib/photo-ipc.cjs");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "media",
    privileges: {
      standard: true,
      secure: true,
      corsEnabled: true,
      supportFetchAPI: true,
      stream: true
    }
  }
]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (!app.isPackaged) {
    win.loadURL("http://127.0.0.1:5173");
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  registerMediaProtocol();
  registerPhotoIpc();
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", async () => {
  try {
    await exiftool.end();
  } catch {
    // Ignore shutdown errors
  }
});
