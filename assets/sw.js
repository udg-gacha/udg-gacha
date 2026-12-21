/* UDG GACHA 离线层。
   页面会尝试以根作用域注册本文件；静态托管若不允许跨目录作用域，
   注册会静默失败，页面改走 Cache Storage 预热 + 浏览器缓存，
   不影响抽卡与存档。托管允许根作用域时：导航走网络优先、断网回
   缓存壳，卡面 / 字体 / 图标走缓存优先、后台更新。 */
var CACHE = "udg-gacha-v2";
var SHELL = ["../", "../index.html", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png",
  "icons/apple-touch-icon.png", "share-poster.jpg", "three.min.js"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new URL(u, self.location.href).href).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 网易云等外链不拦截

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put("../", copy); });
        return res;
      }).catch(function () {
        return caches.match("../").then(function (hit) {
          return hit || caches.match("../index.html");
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
