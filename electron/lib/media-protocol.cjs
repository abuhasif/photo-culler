const { net, protocol } = require("electron");
const { pathToFileURL } = require("url");

function mediaUrl(filePath) {
  return `media://file/${encodeURIComponent(filePath)}`;
}

function registerMediaProtocol() {
  protocol.handle("media", async (request) => {
    const url = new URL(request.url);
    const encodedPath = url.pathname.slice(1);
    const filePath = decodeURIComponent(encodedPath);
    const response = await net.fetch(pathToFileURL(filePath).toString());
    const headers = new Headers(response.headers);

    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET");

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  });
}

module.exports = {
  mediaUrl,
  registerMediaProtocol
};
