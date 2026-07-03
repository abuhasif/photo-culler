const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("photoAPI", {
  selectFolder: () => ipcRenderer.invoke("photos:select-folder"),
  exportPicked: (pickedFilePaths) =>
    ipcRenderer.invoke("photos:export-picked", pickedFilePaths),
  moveRejected: (rejectedFilePaths) =>
    ipcRenderer.invoke("photos:move-rejected", rejectedFilePaths)
});