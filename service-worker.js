
const CACHE_PREFIX = "wattwise-static-";
const CACHE_NAME = "wattwise-static-v1";

const REQUIRED_FILES = [
  "./index.html",
  "./manifest.json"
];

const OPTIONAL_FILES = [
  "./icon-192.png",
  "./icon-512.png"
];

// نصب و ذخیره فایل‌های اصلی برنامه
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // فایل‌های ضروری؛ در صورت نبودن، نصب کامل نشود
      await cache.addAll(REQUIRED_FILES);

      // آیکون‌ها اختیاری‌اند تا نبودن آن‌ها نصب را متوقف نکند
      for (const file of OPTIONAL_FILES) {
        try {
          await cache.add(file);
        } catch (error) {
          console.warn("Optional file not cached:", file);
        }
      }

      await self.skipWaiting();
    })()
  );
});

// فعال‌سازی و پاک‌کردن Cache نسخه‌های قدیمی
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith(CACHE_PREFIX) &&
              key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// مدیریت درخواست‌ها و پشتیبانی از حالت آفلاین
self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  const scopeUrl = new URL(self.registration.scope);

  // درخواست‌های خارجی وارد Cache نمی‌شوند
  if (requestUrl.origin !== scopeUrl.origin) return;

  // صفحات اصلی: ابتدا شبکه، سپس نسخه ذخیره‌شده
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const response = await fetch(request);

          if (response && response.ok) {
            await cache.put(request, response.clone());
          }

          return response;
        } catch (error) {
          const cachedPage = await cache.match(request);

          if (cachedPage) return cachedPage;

          const offlinePage = await cache.match(
            new URL("index.html", self.registration.scope).href
          );

          if (offlinePage) return offlinePage;

          return Response.error();
        }
      })()
    );

    return;
  }

  // فایل‌های داخلی: ابتدا Cache، سپس شبکه
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(request);

      if (cachedResponse) return cachedResponse;

      try {
        const response = await fetch(request);

        if (
          response &&
          response.ok &&
          response.type === "basic"
        ) {
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return Response.error();
      }
    })()
  );
});
