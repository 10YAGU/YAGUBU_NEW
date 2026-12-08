/*
 * YAGUBU 모바일 — 아래 탭 전환 · 휴대폰 뒤로 가기로 입력 창 닫기 · 홈 화면 설치 안내
 * 등록·수정·삭제 등 기능은 모두 PC와 같은 ../script.js 가 처리한다.
 */
(function () {
    'use strict';

    var TAB_KEY = 'yagubu_m_tab';
    var TABS = ['home', 'season', 'community', 'gallery', 'team'];

    // 탭별로 보일 영역 (PC 화면의 영역을 그대로 사용)
    function q(sel) { return document.querySelector(sel); }
    var AREA = {
        team: q('#teamIntro'),
        topCards: q('.top-cards'),
        slogan: q('.slogan-banner'),
        seasonWrap: q('#seasonSection'),
        seasonCard: q('#seasonSection .season-card'),
        statsCard: q('#seasonSection .stats-card'),
        community: q('#communitySection'),
        gallery: q('#gallerySection')
    };
    var SHOW = {
        home: ['topCards', 'slogan', 'seasonWrap', 'statsCard'],
        season: ['seasonWrap', 'seasonCard'],
        community: ['community'],
        gallery: ['gallery'],
        team: ['team']
    };

    function showTab(tab) {
        if (TABS.indexOf(tab) === -1) tab = 'home';
        var on = SHOW[tab];
        Object.keys(AREA).forEach(function (k) {
            if (AREA[k]) AREA[k].classList.toggle('m-hide', on.indexOf(k) === -1);
        });
        document.body.setAttribute('data-mtab', tab);
        document.querySelectorAll('#mTabbar button').forEach(function (b) {
            b.classList.toggle('on', b.getAttribute('data-mtab') === tab);
        });
        try { sessionStorage.setItem(TAB_KEY, tab); } catch (e) { /* 저장 불가 시 무시 */ }
        window.scrollTo(0, 0);
    }

    // PC 주소(#seasonSection 등)로 들어오면 해당 탭으로 열고 주소의 # 부분은 지움
    // (PC의 "기록 및 일정만 보기" 화면이 모바일에서 켜지지 않게)
    var HASH_TAB = { seasonsection: 'season', teamintro: 'team', communitysection: 'community', gallerysection: 'gallery' };
    var start = null;
    var h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (HASH_TAB[h]) {
        start = HASH_TAB[h];
        history.replaceState(null, '', location.pathname + location.search);
    }
    if (!start) { try { start = sessionStorage.getItem(TAB_KEY); } catch (e) { start = null; } }
    showTab(start || 'home');

    document.getElementById('mTabbar').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-mtab]');
        if (b) showTab(b.getAttribute('data-mtab'));
    });

    // ── 두 번 탭 = 두 번 클릭 ──────────────────
    // PC는 표의 줄을 "두 번 클릭"해야 수정 창이 열리는 곳이 12곳 있다(선수·기록·경기 일정·연혁 등).
    // 휴대폰 브라우저는 두 번 탭을 두 번 클릭(dblclick)으로 보내 주지 않는 경우가 있어,
    // 같은 줄을 빠르게 두 번 탭하면 dblclick 을 대신 보낸다.
    // 브라우저가 dblclick 을 직접 보낸 경우에는 대신 보내지 않는다(두 번 열림 방지).
    var lastPointer = 'mouse';
    var lastTap = { el: null, t: 0 };
    var nativeDblAt = 0;
    var TAP_TARGET = 'tr, li, [data-gallery-id], [data-community-id], [class*="-item"]';
    document.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; }, true);
    document.addEventListener('dblclick', function (e) { if (!e.mSynthetic) nativeDblAt = Date.now(); }, true);
    document.addEventListener('click', function (e) {
        if (lastPointer !== 'touch') return;
        var el = e.target.closest ? e.target.closest(TAP_TARGET) : null;
        var now = Date.now();
        if (el && lastTap.el === el && now - lastTap.t < 450) {
            lastTap.el = null;
            var target = e.target;
            setTimeout(function () {
                if (Date.now() - nativeDblAt < 600) return;
                if (!document.contains(target)) return;
                var ev = new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window });
                ev.mSynthetic = true;
                target.dispatchEvent(ev);
            }, 30);
        } else {
            lastTap = { el: el, t: now };
        }
    }, true);

    // ── 휴대폰 뒤로 가기 = 맨 위 입력 창 닫기 ──────────────────
    // 입력 창이 열리면 기록을 하나 쌓고, 뒤로 가기가 오면 그 창의 닫기 버튼을 누른다.
    var openStack = [];      // 열린 순서대로 모달 id
    var pushed = 0;          // 입력 창 때문에 쌓은 기록 수
    var skipPop = 0;         // 직접 닫아서 되돌린 기록(무시할 popstate 수)
    var closingByBack = false;

    function closeBtnOf(modal) {
        return modal.querySelector('.modal-close[data-close="' + modal.id + '"]') ||
               modal.querySelector('[data-close="' + modal.id + '"]');
    }

    function onModalChange(modal) {
        var isOpen = modal.classList.contains('is-open');
        var idx = openStack.indexOf(modal.id);
        if (isOpen && idx === -1) {
            openStack.push(modal.id);
            history.pushState({ mModal: modal.id }, '');
            pushed++;
        } else if (!isOpen && idx !== -1) {
            openStack.splice(idx, 1);
            if (!closingByBack && pushed > 0) {
                // 닫기 버튼으로 닫은 경우: 쌓아 둔 기록도 되돌림
                pushed--;
                skipPop++;
                history.back();
            }
        }
        document.body.classList.toggle('m-modal-open', openStack.length > 0);
    }

    var mo = new MutationObserver(function (list) {
        list.forEach(function (m) { onModalChange(m.target); });
    });
    document.querySelectorAll('.modal').forEach(function (modal) {
        mo.observe(modal, { attributes: true, attributeFilter: ['class'] });
    });

    window.addEventListener('popstate', function () {
        if (skipPop > 0) { skipPop--; return; }
        if (!openStack.length) return;
        var top = document.getElementById(openStack[openStack.length - 1]);
        var btn = top && closeBtnOf(top);
        if (pushed > 0) pushed--;
        closingByBack = true;
        try {
            if (btn) btn.click();
            else if (top) { top.classList.remove('is-open'); top.setAttribute('aria-hidden', 'true'); }
        } finally {
            // MutationObserver 는 비동기로 호출되므로 다음 차례에 해제
            setTimeout(function () { closingByBack = false; }, 0);
        }
    });

    // ── 휴대폰 홈 화면 설치(PWA) ──────────────────
    // 서비스 워커는 HTTPS 주소(또는 이 PC의 localhost)에서만 동작한다.
    var secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if ('serviceWorker' in navigator && secure) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('sw.js').catch(function (err) { console.warn('서비스 워커 등록 실패', err); });
        });
    }

    var INSTALL_KEY = 'yagubu_m_install_hide_until';
    var installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var deferredPrompt = null;

    function hiddenByUser() {
        try { return Date.now() < parseInt(localStorage.getItem(INSTALL_KEY) || '0', 10); } catch (e) { return false; }
    }
    function hideBar(days) {
        var bar = document.getElementById('mInstallBar');
        if (bar) bar.remove();
        if (days) { try { localStorage.setItem(INSTALL_KEY, String(Date.now() + days * 86400000)); } catch (e) { /* 무시 */ } }
    }
    function showBar(mode) {
        if (installed || hiddenByUser() || document.getElementById('mInstallBar')) return;
        var bar = document.createElement('div');
        bar.id = 'mInstallBar';
        bar.className = 'm-install';
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', '앱 설치 안내');
        bar.innerHTML = mode === 'ios'
            ? '<img src="icons/icon-192.png" alt=""><div class="m-install-txt"><b>홈 화면에 YAGUBU 추가</b>' +
              '<span><b>공유 버튼(⬆︎)</b> → <b>홈 화면에 추가</b></span></div>' +
              '<button type="button" class="m-install-x" aria-label="닫기">×</button>'
            : '<img src="icons/icon-192.png" alt=""><div class="m-install-txt"><b>YAGUBU 앱 설치</b>' +
              '<span>홈 화면에서 바로 열 수 있어요</span></div>' +
              '<button type="button" class="m-install-go">설치</button>' +
              '<button type="button" class="m-install-x" aria-label="닫기">×</button>';
        document.body.appendChild(bar);
        bar.querySelector('.m-install-x').addEventListener('click', function () { hideBar(7); });
        var go = bar.querySelector('.m-install-go');
        if (go) go.addEventListener('click', function () {
            if (!deferredPrompt) { hideBar(0); return; }
            deferredPrompt.prompt();
            Promise.resolve(deferredPrompt.userChoice).then(function (c) {
                hideBar(c && c.outcome === 'accepted' ? 0 : 7);
            });
            deferredPrompt = null;
        });
    }

    // 안드로이드(크롬·삼성 인터넷 등): 설치 가능해지면 브라우저가 알려 줌 → [설치] 버튼
    window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferredPrompt = e;
        showBar('android');
    });
    window.addEventListener('appinstalled', function () { installed = true; hideBar(0); });
    // 아이폰: 설치 버튼을 줄 수 없어 방법만 안내
    if (isIOS && !installed && secure) showBar('ios');
})();
