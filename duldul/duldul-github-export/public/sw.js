const CACHE_NAME = "duldul-shell-v15";
const CORE_ASSETS = ["/", "/icon-192.png", "/icon-512.png", "/dusk-drive-hero.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone(); caches.open(CACHE_NAME).then((cache) => cache.put("/", copy)); return response;
    }).catch(() => caches.match("/")));
    return;
  }
  event.respondWith(fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
    }
    return response;
  }).catch(() => caches.match(request)));
});
self.addEventListener("push", (event) => {
  const data = event.data?.json?.() ?? { title: "둘둘", body: "새로운 약속 소식이 있어요." };
  event.waitUntil(self.registration.showNotification(data.title || "둘둘", {
    body: data.body || "새로운 약속 소식이 있어요.", icon: "/icon-192.png", badge: "/icon-192.png",
    data: { url: data.url || "/" }, tag: data.tag || "duldul-update", renotify: true,
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const client of list) if ("focus" in client) return client.focus();
    return clients.openWindow(event.notification.data?.url || "/");
  }));
});
