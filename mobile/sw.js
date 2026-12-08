/*
 * YAGUBU 모바일 서비스 워커 — 휴대폰 홈 화면 설치(PWA)용
 *
 * · 항상 서버의 최신 파일을 먼저 받는다(네트워크 우선).
 *   → PC 화면·script.js 를 고치면 설치한 앱에도 바로 반영된다.
 * · 서버에 연결할 수 없을 때만, 마지막으로 받아 둔 화면 파일을 보여 준다.
 * · 다른 주소(Supabase 데이터, CDN 라이브러리)로 가는 요청은 건드리지 않는다.
 *   → 경기·기록·글 데이터는 저장해 두지 않으므로 오래된 데이터가 보이지 않는다.
 */
'use strict';

var CACHE = 'yagubu-mobile-v1';
var SHELL = [
    './',
    './index.html',
    './mobile.css',
    './mobile.js',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png',
    '../style.css',
    '../script.js',
    '../supabase-config.js'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE).then(function (cache) {
            // 한 파일이 실패해도 설치는 계속
            return Promise.all(SHELL.map(function (url) {
                return cache.add(url).catch(function () { /* 다음 접속 때 다시 저장 */ });
            }));
        }).then(function () { return self.skipWaiting(); })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.filter(function (k) {
                return k.indexOf('yagubu-mobile-') === 0 && k !== CACHE;
            }).map(function (k) { return caches.delete(k); }));
        }).then(function () { return self.clients.claim(); })
    );
});

self.addEventListener('fetch', function (event) {
    var req = event.request;
    if (req.method !== 'GET') return;
    var url = new URL(req.url);
    if (url.origin !== self.location.origin) return; // Supabase·CDN 은 그대로 통과

    event.respondWith(
        fetch(req).then(function (res) {
            if (res && res.ok && res.type === 'basic') {
                var copy = res.clone();
                caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
            }
            return res;
        }).catch(function () {
            return caches.match(req, { ignoreSearch: true }).then(function (hit) {
                if (hit) return hit;
                if (req.mode === 'navigate') return caches.match('./index.html');
                return new Response('', { status: 504, statusText: 'offline' });
            });
        })
    );
});
