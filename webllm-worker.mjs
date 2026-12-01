// Patch Chromium's Cache.prototype.add so HuggingFace XetHub 302 redirects
// (which carry Vary: Origin, Accept / Cache-Control: no-store) do not fail with
// "NetworkError: Failed to execute 'add' on 'Cache': Cache.add() encountered a network error".
if (typeof Cache !== 'undefined' && Cache.prototype) {
  const nativeAdd = Cache.prototype.add;
  Cache.prototype.add = async function patchedCacheAdd(request) {
    try {
      const url = typeof request === 'string' ? request : request?.url;
      if (url && /huggingface\.co|hf\.co|githubusercontent\.com/i.test(url)) {
        const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} fetching ${url}`);
        }
        const buf = await res.arrayBuffer();
        await this.put(
          request,
          new Response(buf, {
            status: 200,
            headers: {
              'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
              'Content-Length': String(buf.byteLength),
            },
          }),
        );
        return undefined;
      }
      return await nativeAdd.call(this, request);
    } catch {
      const url = typeof request === 'string' ? request : request?.url;
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${url}`);
      }
      const buf = await res.arrayBuffer();
      await this.put(
        request,
        new Response(buf, {
          status: 200,
          headers: {
            'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
            'Content-Length': String(buf.byteLength),
          },
        }),
      );
      return undefined;
    }
  };
}

const pendingMessages = [];
let handler = null;

self.onmessage = (msg) => {
  if (handler) {
    handler.onmessage(msg);
  } else {
    pendingMessages.push(msg);
  }
};

import('https://esm.run/@mlc-ai/web-llm')
  .then(({ WebWorkerMLCEngineHandler }) => {
    handler = new WebWorkerMLCEngineHandler();
    while (pendingMessages.length > 0) {
      handler.onmessage(pendingMessages.shift());
    }
  })
  .catch((err) => {
    self.postMessage({ kind: 'initError', error: String(err?.message || err) });
  });
