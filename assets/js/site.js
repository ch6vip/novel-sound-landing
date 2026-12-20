/* 什锦铺 · 官网交互脚本（无依赖，复刻 Flutify 交互） */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* theme toggle: system -> opposite -> remembered */
  var toggle = document.querySelector('.theme-toggle');
  function currentDark() {
    var t = doc.dataset.theme;
    if (t) return t === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  if (toggle) toggle.addEventListener('click', function () {
    var next = currentDark() ? 'light' : 'dark';
    doc.dataset.theme = next;
    try { localStorage.setItem('fq-landing-theme', next); } catch (e) {}
  });

  /* header border on scroll */
  var header = document.querySelector('.site-header');
  function onScroll() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* sliding hover pill in main nav */
  var nav = document.querySelector('.main-nav');
  if (nav) {
    var pill = nav.querySelector('.nav-pill');
    var moveTo = function (a) {
      pill.style.width = a.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + a.offsetLeft + 'px)';
    };
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('mouseenter', function () {
        if (!nav.classList.contains('has-hover')) { pill.style.transition = 'none'; moveTo(a); pill.offsetWidth; pill.style.transition = ''; }
        moveTo(a); nav.classList.add('has-hover');
      });
      a.addEventListener('focus', function () { moveTo(a); nav.classList.add('has-hover'); });
    });
    nav.addEventListener('mouseleave', function () { nav.classList.remove('has-hover'); });
    nav.addEventListener('focusout', function (e) { if (!nav.contains(e.relatedTarget)) nav.classList.remove('has-hover'); });
  }

  /* mobile menu */
  var menuBtn = document.querySelector('.menu-toggle');
  var menu = document.getElementById('mobile-menu');
  function setMenu(open) {
    if (!menu || !menuBtn) return;
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
  }

  /* hero heading: split into words for staggered reveal */
  document.querySelectorAll('.reveal-words').forEach(function (el) {
    if (reduce) return;
    var nodes = Array.prototype.slice.call(el.childNodes);
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    el.textContent = '';
    var i = 0;
    nodes.forEach(function (n) {
      if (n.nodeType !== 3) { el.appendChild(n); return; }
      var parts = n.textContent.match(/[㐀-鿿豈-﫿，、。]|[^\s㐀-鿿豈-﫿，、。]+|\s+/g) || [];
      parts.forEach(function (p) {
        if (/^\s+$/.test(p)) { el.appendChild(document.createTextNode(' ')); return; }
        var s = document.createElement('span');
        s.className = 'w'; s.textContent = p; s.setAttribute('aria-hidden', 'true');
        s.style.setProperty('--i', i++);
        el.appendChild(s);
      });
    });
  });

  /* rotating heading words */
  document.querySelectorAll('.rot-words').forEach(function (box) {
    var words = box.querySelectorAll('.rot-word');
    var h = box.closest('h2');
    if (words.length < 2 || reduce) return;
    var idx = 0;
    setInterval(function () {
      var cur = words[idx]; idx = (idx + 1) % words.length; var nxt = words[idx];
      cur.classList.remove('is-on'); cur.classList.add('is-out');
      nxt.classList.remove('is-out'); nxt.classList.add('is-on');
      if (h) h.setAttribute('aria-label', '阅读，' + nxt.textContent);
      setTimeout(function () { cur.classList.remove('is-out'); }, 650);
    }, 2600);
  });

  /* reader demo: advance active line */
  var lines = document.querySelector('.reader-demo .lyrics-lines');
  if (lines) {
    var items = lines.children, active = 1;
    var setActive = function () {
      for (var k = 0; k < items.length; k++) items[k].classList.toggle('is-on', k === active);
      lines.style.setProperty('--active', active);
    };
    setActive();
    if (!reduce) setInterval(function () { active = (active + 1) % items.length; setActive(); }, 2400);
  }

  /* pointer-follow glow on cards */
  document.querySelectorAll('.card').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* download: channel switch, platform tabs, mirror toggle, files from releases.json */
  var MIRROR_KEY = 'fq-landing-mirror';
  var PROXY_PREFIX = 'https://gh-proxy.com/';
  var PLATFORM_NAMES = { android: 'Android', windows: 'Windows', macos: 'macOS', linux: 'Linux', ios: 'iOS' };
  var CHANNEL_NAMES = { stable: '正式版', preview: '预览版' };
  var ASSET_NAMES = {
    'android': 'Android ARM64',
    'android32': 'Android 32 位备用',
    'windows': 'Windows x64 绿色版',
    'macos-arm64': 'macOS Apple Silicon',
    'macos-x64': 'macOS Intel x64',
    'linux': 'Linux x86_64',
    'linux-arch': 'Arch Linux x86_64',
    'ios': 'iOS 未签名 IPA'
  };
  var ua = navigator.userAgent || '';
  var uad = navigator.userAgentData;
  var plat = uad && uad.platform ? uad.platform.toLowerCase() : '';
  var isIPad = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  var rec = /iPhone|iPad|iPod/i.test(ua) || plat === 'ios' || isIPad ? 'ios'
    : /Android/i.test(ua) || plat === 'android' ? 'android'
    : /Windows/i.test(ua) || plat === 'windows' ? 'windows'
    : /Macintosh|Mac OS X/i.test(ua) || plat === 'macos' ? 'macos-arm64'
    : /Linux|X11/i.test(ua) ? 'linux'
    : 'android';
  var recPlatform = rec.indexOf('macos') === 0 ? 'macos' : rec === 'linux-arch' ? 'linux' : rec;

  var mirror = 'proxy';
  try { var sm = localStorage.getItem(MIRROR_KEY); if (sm === 'proxy' || sm === 'github') mirror = sm; } catch (e) {}
  function linkUrl(url) { return mirror === 'proxy' ? PROXY_PREFIX + url : url; }

  var dl = document.querySelector('.dl[data-default-channel]');
  var tablist = document.getElementById('platform-tabs');
  var data = null;
  var channel = 'stable';
  var activePlatform = recPlatform || 'android';

  var select = function () {};
  if (tablist) {
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    select = function (i, focus) {
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      tablist.style.setProperty('--tab', i);
      activePlatform = tabs[i].getAttribute('data-platform');
      if (focus) tabs[i].focus();
      render();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i, false); });
      t.addEventListener('keydown', function (e) {
        var n = tabs.length, j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % n;
        else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = n - 1;
        if (j !== null) { e.preventDefault(); select(j, true); }
      });
    });
  }

  var radios = dl ? Array.prototype.slice.call(dl.querySelectorAll('[role="radio"]')) : [];
  var setChannel = function (c, focus) {
    channel = c;
    radios.forEach(function (r) {
      var on = r.getAttribute('data-channel') === c;
      r.setAttribute('aria-checked', String(on));
      r.tabIndex = on ? 0 : -1;
      if (on && focus) r.focus();
    });
    render();
  };
  radios.forEach(function (r, i) {
    r.addEventListener('click', function () { setChannel(r.getAttribute('data-channel'), false); });
    r.addEventListener('keydown', function (e) {
      var n = radios.length, j = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
      if (j !== null) { e.preventDefault(); setChannel(radios[j].getAttribute('data-channel'), true); }
    });
  });

  function render() {
    if (!dl) return;
    var rel = null;
    var mainPkg = null;
    if (data) {
      if (channel === 'stable') {
        rel = (data.releases || []).find(function (r) { return r.latest && !r.prerelease; }) || (data.releases || []).find(function (r) { return !r.prerelease; });
      } else {
        rel = (data.releases || []).find(function (r) { return r.prerelease; });
      }
    }
    dl.querySelectorAll('.channel-note').forEach(function (p) { p.hidden = p.getAttribute('data-for') !== channel; });
    var tagEl = dl.querySelector('.dl-tag');
    var dateEl = dl.querySelector('.dl-date');
    if (tagEl && rel) tagEl.textContent = rel.tag;
    if (dateEl && rel) {
      dateEl.textContent = rel.date;
      if (rel.publishedAt) dateEl.setAttribute('datetime', rel.publishedAt);
    }
    var pageLink = document.querySelector('[data-release-page]');
    if (pageLink && rel) {
      pageLink.href = rel.url;
      pageLink.textContent = rel.prerelease ? '查看预览版更新说明' : '查看 ' + rel.tag + ' 的更新说明';
    }
    document.querySelectorAll('.file[data-asset]').forEach(function (a) {
      var key = a.getAttribute('data-asset');
      var pkg = null;
      if (rel) {
        pkg = (rel.packages || []).find(function (p) { return p.id === key; }) || null;
      }
      a.hidden = !!(rel && !pkg);
      a.classList.toggle('is-rec', key === rec);
      if (pkg) {
        a.href = linkUrl(pkg.url);
        var codeEl = a.querySelector('code');
        if (codeEl) codeEl.textContent = pkg.file;
        var sizeEl = a.querySelector('.file-size');
        if (sizeEl) sizeEl.textContent = pkg.size;
      }
    });
    var openPanel = document.querySelector('#download .tabpanel:not([hidden])');
    var missing = document.querySelector('.dl-missing');
    if (openPanel && missing) missing.hidden = !!openPanel.querySelector('.file:not([hidden])');
    var main = dl.querySelector('[data-main]');
    if (main) {
      var mainKey = rec;
      if (rel) {
        mainPkg = (rel.packages || []).find(function (p) { return p.id === mainKey; }) || null;
        if (!mainPkg) mainPkg = (rel.packages || []).find(function (p) { return p.primary; }) || (rel.packages || [])[0] || null;
        if (mainPkg) {
          main.href = linkUrl(mainPkg.url);
          main.setAttribute('data-download', mainPkg.id);
          var label = main.querySelector('.dl-main-label');
          var sub = main.querySelector('.dl-main-sub');
          if (label) label.textContent = '下载' + CHANNEL_NAMES[channel] + ' · ' + (ASSET_NAMES[mainPkg.id] || mainPkg.title || mainPkg.id);
          if (sub) sub.textContent = rel.tag + ' · ' + mainPkg.size;
        }
      }
    }
  }

  if (dl) {
    var order = { android: 0, windows: 1, macos: 2, linux: 3, ios: 4 };
    var startChannel = recPlatform === 'linux' || recPlatform === 'ios' ? 'preview' : 'stable';
    select(order[recPlatform] || 0, false);
    setChannel(startChannel, false);
  }

  var load = function () {
    if (!dl || !window.fetch) return;
    fetch('assets/data/releases.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && Array.isArray(j.releases)) { data = j; render(); } })
      .catch(function () {});
  };
  load();

  /* mirror preference toggle on download page */
  var mirrorBtns = document.querySelectorAll('[data-mirror]');
  if (mirrorBtns.length) {
    var syncMirror = function () {
      mirrorBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mirror') === mirror)); });
    };
    mirrorBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        mirror = b.getAttribute('data-mirror');
        try { localStorage.setItem(MIRROR_KEY, mirror); } catch (e) {}
        syncMirror();
        render();
      });
    });
    syncMirror();
  }

  /* copy buttons */
  document.querySelectorAll('.copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy');
      var done = function () { b.textContent = '已复制'; b.classList.add('is-done'); setTimeout(function () { b.textContent = '复制'; b.classList.remove('is-done'); }, 1600); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () {});
      else { var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
    });
  });

  /* scroll reveal with per-group stagger */
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var groups = new Map();
    els.forEach(function (el) {
      var key = el.parentElement; var n = groups.get(key) || 0; groups.set(key, n + 1);
      el.style.setProperty('--d', Math.min(n * 0.07, 0.35) + 's');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add('is-in'); });
  }
})();
