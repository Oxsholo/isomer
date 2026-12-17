// Holding deployment: the site is offline until launch. Every path answers 404.
export default {
  fetch() {
    return new Response("Not found\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "no-store" },
    });
  },
};
