const CACHE_NAME = "harc-ai-shell-v8";

const ASET_INTI = [
  "/logo.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/emblem-256.png",
  "/icons/badge-96.png",
];

/**
 * Menyimpan halaman /offline BESERTA berkas JS/CSS/font Next.js yang dipakainya,
 * agar permainan "Pelari Ilmu" tetap berjalan sepenuhnya tanpa internet.
 */
async function simpanHalamanOffline() {
  const cache = await caches.open(CACHE_NAME);
  const res = await fetch("/offline", { cache: "no-store" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put("/offline", res);

  const aset = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []);
  await Promise.all(
    Array.from(aset).map(async (u) => {
      if (await cache.match(u)) return;
      try {
        await cache.add(u);
      } catch {
        /* abaikan aset yang gagal */
      }
    })
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASET_INTI).catch(() => {}))
      .then(() => simpanHalamanOffline().catch(() => {}))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Halaman meminta penyegaran cache offline (dikirim PwaBootstrap saat aplikasi dibuka online),
// sehingga halaman offline selalu cocok dengan versi aplikasi terbaru setelah deploy.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "segarkan-offline") {
    event.waitUntil(simpanHalamanOffline().catch(() => {}));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Berkas statis Next.js: utamakan jaringan, pakai salinan cache hanya saat offline.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        return cached || Response.error();
      })
    );
    return;
  }

  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/") ||
    url.pathname.startsWith("/cbt/ujian/")
  ) {
    return;
  }

  // Fallback halaman offline bila pengguna bernavigasi tanpa jaringan / server belum siap.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match("/offline");
        if (cachedOffline) {
          // Next.js mengganti alamat menjadi /offline saat hidrasi, jadi titipkan alamat
          // tujuan semula agar halaman offline bisa kembali ke sana begitu online.
          const html = await cachedOffline.text();
          const titipan = `<script>window.__harcUrlAsal=${JSON.stringify(request.url).replace(/</g, "\\u003c")}</script>`;
          return new Response(html.replace(/<head([^>]*)>/i, `<head$1>${titipan}`), {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          });
        }
        return new Response(
          '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sedang Memuat Ulang - HARC-AI</title><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a;text-align:center;padding:24px"><div><h2 style="margin:0 0 8px">Koneksi terputus sementara</h2><p style="margin:0 0 16px;color:#475569;font-size:14px">Server atau jaringan sedang memuat ulang. Silakan coba beberapa saat lagi.</p><button onclick="location.reload()" style="background:#2563eb;color:#fff;border:0;padding:10px 18px;border-radius:10px;font-weight:600;cursor:pointer">Muat Ulang</button></div></body></html>',
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      })
    );
    return;
  }

  if (url.pathname === "/logo.png" || url.pathname === "/icon.png" || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const net = fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return res;
        });
        return cached || net;
      })
    );
  }
});

// Dukungan Web Push / FCM ketika payload push dikirim ke service worker.
self.addEventListener("push", (event) => {
  let payload = {
    title: "HARC-AI",
    body: "Ada pembaruan baru di portal belajar Anda.",
    url: "/dashboard",
  };
  try {
    if (event.data) {
      const json = event.data.json();
      payload = {
        title: json.title || json.notification?.title || payload.title,
        body: json.body || json.notification?.body || payload.body,
        url: json.url || json.data?.url || payload.url,
      };
    }
  } catch {
    if (event.data) payload.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      data: { url: payload.url },
    })
  );
});

// Buka atau fokuskan aplikasi saat pengguna mengetuk notifikasi di HP.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/dashboard";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsArr) => {
      for (const client of clientsArr) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
