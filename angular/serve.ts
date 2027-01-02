const BASE_PATH = './dist';
console.log('Angular - http://localhost:3003/index.html');
Bun.serve({
  port: 3003,
  async fetch(req) {
    const pathname = new URL(req.url).pathname;
    const filePath = BASE_PATH + (pathname === '/' ? '/index.html' : pathname);
    const file = Bun.file(filePath);
    if (await file.exists()) {
      return new Response(file);
    }
    return new Response(null, { status: 404 });
  },
  error() {
    return new Response(null, { status: 404 });
  },
});
