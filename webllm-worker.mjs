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
