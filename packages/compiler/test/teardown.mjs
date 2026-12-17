// One teardown per test for its browsers and servers: browsers close first (an open page keeps a connection to the
// server, and server.close waits for every connection), then servers drop their open connections and close. Each step
// has a time limit and fails the test with a plain message instead of hanging the run.
const lists = new WeakMap();
const bounded = (promise, ms, what) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} did not close within ${ms} ms`)), ms); })])
    .finally(() => clearTimeout(timer));
};
function list(t) {
  let l = lists.get(t);
  if (!l) {
    l = { browsers: [], servers: [] };
    lists.set(t, l);
    t.after(async () => {
      for (const b of l.browsers) await bounded(b.close(), 15000, 'a browser');
      for (const s of l.servers) { s.closeAllConnections?.(); await bounded(new Promise((r) => s.close(r)), 5000, 'a server'); }
    });
  }
  return l;
}
export const closeAtEnd = {
  browser: (t, browser) => { list(t).browsers.push(browser); return browser; },
  server: (t, server) => { list(t).servers.push(server); return server; },
};
