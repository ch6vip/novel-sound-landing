/* 什锦铺 · 官网交互脚本（无依赖） */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* theme toggle: system -> opposite -> remembered */
  var toggle = document.querySelector('.theme-toggle');
  var scheme = window.matchMedia('(prefers-color-scheme: dark)');
  function currentDark() {
    var t = doc.dataset.theme;
    if (t) return t === 'dark';
    return scheme.matches;
  }
  function updateTheme() {
    if (toggle) {
      toggle.title = currentDark() ? '切换到浅色模式' : '切换到深色模式';
      toggle.setAttribute('aria-label', toggle.title);
    }
    if (sample && controls && !paperPicked) setPaper(currentDark() ? 'night' : 'rice');
  }
  if (scheme.addEventListener) scheme.addEventListener('change', updateTheme);
  if (toggle) toggle.addEventListener('click', function () {
    var next = currentDark() ? 'light' : 'dark';
    doc.dataset.theme = next;
    updateTheme();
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
    function dismissOutside(event) {
      if (!menu.hidden && !header.contains(event.target)) setMenu(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    window.addEventListener('resize', function () {
      if (!menu.hidden && !menuBtn.offsetWidth) setMenu(false);
    });
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
  }

  // Highlight the section directly below the sticky header, including deep links.
  var currentPage = nav.querySelector('[aria-current="page"]');
  var sections = Array.from(nav.querySelectorAll('a[href^="#"]'), function (a) {
    return document.getElementById(a.hash.slice(1));
  });
  var activeLink;
  function syncSection() {
    var marker = header.offsetHeight + 24;
    var current = currentPage;
    sections.forEach(function (section) {
      var bounds = section.getBoundingClientRect();
      if (bounds.top <= marker && bounds.bottom > marker) current = nav.querySelector('a[href="#' + section.id + '"]');
    });
    if (current === activeLink) return;
    activeLink = current;
    header.querySelectorAll('a[aria-current]').forEach(function (a) { a.removeAttribute('aria-current'); });
    header.querySelectorAll('nav a[href="' + current.getAttribute('href') + '"]').forEach(function (a) {
      a.setAttribute('aria-current', current === currentPage ? 'page' : 'location');
    });
  }
  syncSection();
  if (sections.length && 'IntersectionObserver' in window) {
    var sectionObserver;
    function watchSections() {
      if (sectionObserver) sectionObserver.disconnect();
      var top = header.offsetHeight + 24;
      var bottom = Math.max(0, window.innerHeight - top - 1);
      sectionObserver = new IntersectionObserver(syncSection, { rootMargin: '-' + top + 'px 0px -' + bottom + 'px 0px' });
      sections.forEach(function (section) { sectionObserver.observe(section); });
    }
    watchSections();
    window.addEventListener('resize', watchSections);
  }

  /* Paper and type controls are optional. The chapter is readable without JS. */
  var controls = document.querySelector('.reader-control');
  var sample = document.querySelector('.reader-demo');
  var paperPicked = false;
  function setPaper(paper) {
    sample.dataset.paper = paper;
    controls.querySelectorAll('[data-paper]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.paper === paper));
    });
  }
  updateTheme();
  if (controls) {
    controls.querySelectorAll('[data-paper]').forEach(function (button) {
      button.addEventListener('click', function () {
        paperPicked = true;
        setPaper(button.dataset.paper);
      });
    });
    var sizes = controls.querySelectorAll('.type-size button');
    var output = controls.querySelector('output');
    sizes.forEach(function (button, i) {
      button.addEventListener('click', function () {
        var size = Number(output.value) + (i ? 2 : -2);
        output.value = size;
        sample.style.setProperty('--reader-size', size + 'px');
        sizes[0].disabled = size <= 14;
        sizes[1].disabled = size >= 26;
      });
    });
    controls.hidden = false;
  }

  var zoom = document.getElementById('zoom');
  if (zoom && zoom.showModal) {
    var shots = Array.from(document.querySelectorAll('.shot-stage'));
    var enlarged = zoom.querySelector('img');
    var caption = zoom.querySelector('[role="status"]');
    var shotIndex = 0;
    var swipeStart;
    function showShot(index) {
      shotIndex = (index + shots.length) % shots.length;
      var link = shots[shotIndex];
      enlarged.src = link.href;
      enlarged.alt = link.querySelector('img').alt;
      caption.textContent = link.closest('.shot').querySelector('h3').textContent +
        '  ·  ' + (shotIndex + 1) + ' / ' + shots.length;
    }
    shots.forEach(function (link, index) {
      link.addEventListener('click', function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showShot(index);
        zoom.showModal();
      });
    });
    zoom.addEventListener('click', function (event) {
      var step = event.target.closest('[data-step]');
      if (step) showShot(shotIndex + Number(step.dataset.step));
      else if (event.target === zoom || event.target.closest('.zoom-close')) zoom.close();
    });
    zoom.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        showShot(shotIndex + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    enlarged.addEventListener('touchstart', function (event) {
      swipeStart = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    enlarged.addEventListener('touchcancel', function () { swipeStart = null; });
    enlarged.addEventListener('touchend', function (event) {
      if (!swipeStart) return;
      var end = event.changedTouches[0];
      var dx = end.clientX - swipeStart.clientX;
      var dy = end.clientY - swipeStart.clientY;
      swipeStart = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) showShot(shotIndex + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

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
  var recPlatform = /iPhone|iPad|iPod/i.test(ua) || plat === 'ios' || isIPad ? 'ios'
    : /Android/i.test(ua) || plat === 'android' ? 'android'
    : /Windows/i.test(ua) || plat === 'windows' ? 'windows'
    : /Macintosh|Mac OS X/i.test(ua) || plat === 'macos' ? 'macos'
    : /Linux|X11/i.test(ua) ? 'linux'
    : 'android';

  var mirror = 'proxy';
  try { var sm = localStorage.getItem(MIRROR_KEY); if (sm === 'proxy' || sm === 'github') mirror = sm; } catch (e) {}
  function linkUrl(url) { return mirror === 'proxy' ? PROXY_PREFIX + url : url; }

  var dl = document.querySelector('.dl[data-default-channel]');
  var tablist = document.getElementById('platform-tabs');
  var data = null;
  var loadFailed = false;
  var channel = 'stable';
  var activePlatform = recPlatform || 'android';

  var select = function () {};
  if (tablist) {
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    select = function (i, focus, updateUrl = true) {
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      tablist.style.setProperty('--tab', i);
      activePlatform = tabs[i].getAttribute('data-platform');
      if (updateUrl) {
        var url = new URL(location.href);
        url.searchParams.set('platform', activePlatform);
        history.replaceState(history.state, '', url);
      }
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

  function releaseFor(name) {
    if (!data) return null;
    if (name === 'preview') return data.releases.find(function (r) { return r.prerelease === true; });
    return data.releases.find(function (r) { return r.latest && !r.prerelease; }) ||
      data.releases.find(function (r) { return !r.prerelease; });
  }

  function platformPackages(rel) {
    return rel ? rel.packages.filter(function (p) { return p.group === activePlatform; }) : [];
  }

  function setLink(a, url) {
    a.hidden = !url;
    if (url) a.href = url;
    else a.removeAttribute('href');
  }

  function render() {
    if (!dl) return;
    var rel = releaseFor(channel);
    var packages = platformPackages(rel);
    var preferredId = activePlatform === 'macos' ? 'macos-arm64' : activePlatform;
    var mainPkg = packages.find(function (p) { return p.id === preferredId; }) ||
      packages.find(function (p) { return p.primary; }) || packages[0];

    dl.querySelectorAll('.channel-note').forEach(function (p) {
      p.hidden = !rel || p.dataset.for !== channel;
    });
    dl.querySelector('.dl-version').hidden = !rel;
    var pageLink = document.querySelector('[data-release-page]');
    setLink(pageLink, rel && rel.url);
    if (rel) {
      dl.querySelector('.dl-tag').textContent = rel.tag;
      var date = dl.querySelector('.dl-date');
      date.textContent = rel.date;
      date.dateTime = rel.publishedAt || rel.date;
      pageLink.textContent = rel.prerelease ? '查看预览版更新说明' : '查看 ' + rel.tag + ' 的更新说明';
    }

    document.querySelectorAll('.file[data-asset]').forEach(function (a) {
      var pkg = packages.find(function (p) { return p.id === a.dataset.asset; });
      setLink(a, pkg && linkUrl(pkg.url));
      a.classList.toggle('is-rec', !!pkg && pkg === mainPkg);
      if (pkg) {
        a.querySelector('code').textContent = pkg.file;
        a.querySelector('.file-size').textContent = pkg.size;
      }
    });

    var main = dl.querySelector('[data-main]');
    setLink(main, mainPkg && linkUrl(mainPkg.url));
    if (mainPkg) {
      main.dataset.download = mainPkg.id;
      main.querySelector('.dl-main-label').textContent =
        '下载' + CHANNEL_NAMES[channel] + ' · ' + (ASSET_NAMES[mainPkg.id] || mainPkg.title);
      main.querySelector('.dl-main-sub').textContent = rel.tag + ' · ' + mainPkg.size;
    } else {
      main.removeAttribute('data-download');
    }

    var missing = dl.querySelector('.dl-missing');
    var other = channel === 'stable' ? 'preview' : 'stable';
    var message = '';
    if (loadFailed) message = '版本清单加载失败，请刷新页面或前往 GitHub 查看全部版本。';
    else if (!data) message = '正在加载版本清单…';
    else if (!mainPkg) {
      message = rel ? CHANNEL_NAMES[channel] + '暂未提供 ' + PLATFORM_NAMES[activePlatform] + ' 安装包。'
                    : '暂无可用的' + CHANNEL_NAMES[channel] + '。';
      if (platformPackages(releaseFor(other)).length) message += '请切换到' + CHANNEL_NAMES[other] + '。';
    }
    missing.textContent = message;
    missing.hidden = !message;
  }

  async function loadManifest() {
    var timer;
    try {
      var request = new AbortController();
      timer = setTimeout(function () { request.abort(); }, 12000);
      var response = await fetch('assets/data/releases.json', { cache: 'no-cache', signal: request.signal });
      if (!response.ok) throw new Error('Release manifest unavailable');
      var manifest = await response.json();
      if (!Array.isArray(manifest.releases) || !manifest.releases.length ||
          !manifest.releases.every(function (rel) {
            return typeof rel.prerelease === 'boolean' && Array.isArray(rel.packages) &&
              rel.packages.every(function (p) { return p && p.id && p.group && p.url && p.file; });
          })) throw new Error('Invalid release manifest');
      data = manifest;
    } catch (e) {
      loadFailed = true;
    } finally {
      clearTimeout(timer);
    }
    render();
  }

  if (dl) {
    var requested = new URLSearchParams(location.search).get('platform');
    var initial = tabs.findIndex(function (t) { return t.dataset.platform === requested; });
    if (initial < 0) initial = tabs.findIndex(function (t) { return t.dataset.platform === recPlatform; });
    select(Math.max(initial, 0), false, false);
    setChannel(activePlatform === 'linux' || activePlatform === 'ios' ? 'preview' : 'stable', false);
    document.getElementById('download').classList.add('interactive');
    loadManifest();
  }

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
    doc.classList.add('js');
  } else {
    els.forEach(function (el) { el.classList.add('is-in'); });
  }
})();
