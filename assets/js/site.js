/* 什锦铺 · 官网交互脚本（无依赖） */
(function () {
  'use strict';
  var doc = document.documentElement;
  var motion = window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  doc.classList.add('js');

  /* theme toggle: system -> opposite -> remembered */
  var toggle = document.querySelector('.theme-toggle');
  var scheme = window.matchMedia('(prefers-color-scheme: dark)');
  function currentDark() {
    var t = doc.dataset.theme;
    if (t) return t === 'dark';
    return scheme.matches;
  }
  function updateTheme(dark) {
    if (toggle) {
      toggle.title = dark ? '切换到浅色模式' : '切换到深色模式';
      toggle.setAttribute('aria-label', toggle.title);
    }
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      meta.content = dark ? '#0e1925' : '#fffcf6';
    });
    if (sample && controls && !paperPicked) setPaper(dark ? 'night' : 'rice');
    var screen = document.querySelector(dark ? '.hero-shot-dark img' : '.hero-shot-light img');
    if (screen) {
      var first = document.querySelector('.shot-stage');
      var thumb = first.querySelector('img');
      first.href = screen.src;
      thumb.alt = screen.alt;
      thumb.srcset = screen.src.replace('.webp', '-300.webp') + ' 300w, ' + screen.src + ' 600w';
      thumb.src = screen.src;
      if (zoom && zoom.open && shots[shotIndex] === first) setZoomImage(first);
    }
  }
  var themeTransition;
  var targetTheme;
  if (scheme.addEventListener) scheme.addEventListener('change', function () { updateTheme(currentDark()); });
  if (toggle) toggle.addEventListener('click', function () {
    var dark = targetTheme ? targetTheme === 'dark' : currentDark();
    var next = dark ? 'light' : 'dark';
    targetTheme = next;
    updateTheme(next === 'dark');
    try { localStorage.setItem('fq-landing-theme', next); } catch (e) {}
    // A second tap supersedes the first snapshot, even before its callback runs.
    if (themeTransition) themeTransition.skipTransition();
    function apply() { doc.dataset.theme = targetTheme; }
    if (!document.startViewTransition || motion.matches) {
      apply();
      return;
    }
    doc.classList.add('theme-mirror');
    var transition = document.startViewTransition(apply);
    themeTransition = transition;
    transition.ready.catch(function () { /* Skipped on rapid toggles or a hidden tab. */ });
    transition.finished.finally(function () {
      if (themeTransition !== transition) return;
      doc.classList.remove('theme-mirror');
      themeTransition = null;
    });
  });

  /* header border on scroll */
  var header = document.querySelector('.site-header');
  function onScroll() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* The two parts of the ink drop have different travel times. */
  var nav = document.querySelector('.main-nav');
  var pointedLink;
  function movePill() {
    var link = pointedLink || nav.querySelector('a:focus') || activeLink;
    if (!link || !link.offsetWidth) return;
    pill.style.setProperty('--pill-width', link.offsetWidth + 'px');
    pill.style.setProperty('--pill-x', link.offsetLeft + 'px');
    if (!pill.classList.contains('ready')) requestAnimationFrame(function () { pill.classList.add('ready'); });
  }
  if (nav) {
    var pill = nav.querySelector('.nav-pill');
    nav.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      pointedLink = e.target.closest('a');
      movePill();
    });
    nav.addEventListener('pointerleave', function () { pointedLink = null; movePill(); });
    nav.addEventListener('focusin', function () { pointedLink = null; movePill(); });
    nav.addEventListener('focusout', function () { requestAnimationFrame(movePill); });
    if ('ResizeObserver' in window) new ResizeObserver(movePill).observe(nav);
    else window.addEventListener('resize', movePill);
  }

  /* mobile menu */
  var menuBtn = document.querySelector('.menu-toggle');
  var menu = document.getElementById('mobile-menu');
  function setMenu(open) {
    if (!menu || !menuBtn) return;
    menu.hidden = !open;
    header.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
  }
  if (menuBtn && menu) {
    function dismissOutside(event) {
      if (!menu.hidden && !header.contains(event.target)) setMenu(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    function closeWideMenu() {
      if (!menu.hidden && !menuBtn.offsetWidth) setMenu(false);
    }
    if ('ResizeObserver' in window) new ResizeObserver(closeWideMenu).observe(menuBtn);
    else window.addEventListener('resize', closeWideMenu);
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
    movePill();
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
  // Disperse a small ring of pigment from the previous swatch. No idle loop.
  function scatter(source) {
    if (motion.matches || !source.animate) return;
    source.querySelectorAll('.pigment').forEach(function (dot) { dot.remove(); });
    for (var i = 0; i < 12; i++) {
      var dot = document.createElement('i');
      dot.className = 'pigment';
      dot.setAttribute('aria-hidden', 'true');
      source.appendChild(dot);
      var ray = 'rotate(' + (i * 30 + Math.random() * 12) + 'deg) ';
      var distance = 27 + Math.random() * 18;
      var effect = dot.animate([
        { transform: ray + 'translateX(17px) scale(1)', opacity: .9 },
        { transform: ray + 'translateX(' + distance + 'px) scale(.18)', opacity: 0 }
      ], { duration: 400 + Math.random() * 200, easing: 'cubic-bezier(.2,.65,.35,1)' });
      effect.onfinish = effect.oncancel = dot.remove.bind(dot);
    }
  }
  function setPaper(paper) {
    // Blending opposite ink and paper colors would make the text disappear halfway through.
    sample.classList.toggle('tint-paper', sample.dataset.paper !== 'night' && paper !== 'night');
    sample.dataset.paper = paper;
    controls.querySelectorAll('[data-paper]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.paper === paper));
    });
  }
  updateTheme(currentDark());
  if (controls) {
    controls.querySelectorAll('[data-paper]').forEach(function (button) {
      button.addEventListener('click', function () {
        paperPicked = true;
        if (sample.dataset.paper === button.dataset.paper) return;
        scatter(controls.querySelector('[aria-pressed=true]'));
        setPaper(button.dataset.paper);
        if (!motion.matches) button.classList.add('bouncing');
      });
    });
    var sizes = controls.querySelectorAll('.type-size button');
    var output = controls.querySelector('output');
    sizes.forEach(function (button, i) {
      button.addEventListener('click', function () {
        var size = Number(output.value) + (i ? 2 : -2);
        output.value = size;
        sample.style.setProperty('--reader-size', size / 16 + 'rem');
        sizes[0].disabled = size <= 14;
        sizes[1].disabled = size >= 26;
      });
    });
    controls.hidden = false;

    var pages = sample.querySelectorAll('.reader-page');
    var pager = sample.querySelector('.reader-pager');
    var pageButtons = pager.querySelectorAll('button');
    var pageIndex = 0;
    function turnPage(delta) {
      var next = pageIndex + delta;
      if (next < 0 || next >= pages.length) return;
      sample.classList.toggle('backwards', delta < 0);
      pages.forEach(function (page, i) {
        page.setAttribute('aria-hidden', String(i !== next));
        page.classList.toggle('folding', !!delta && i === pageIndex && !motion.matches);
      });
      pageIndex = next;
      pager.querySelector('[role=status]').textContent = (next + 1) + ' / ' + pages.length;
      pageButtons[0].setAttribute('aria-disabled', String(next === 0));
      pageButtons[1].setAttribute('aria-disabled', String(next === pages.length - 1));
    }
    pageButtons.forEach(function (button, i) {
      button.addEventListener('click', function () { turnPage(i ? 1 : -1); });
    });
    sample.addEventListener('keydown', function (event) {
      if (!unmodified(event)) return;
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      turnPage(event.key === 'ArrowRight' ? 1 : -1);
    });
    onSwipe(sample, turnPage);
    turnPage(0);
    sample.classList.add('is-paged');
    pager.hidden = false;
  }

  function unmodified(event) {
    return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }

  // Keep vertical scrolling and pinch zoom native.
  function onSwipe(element, change) {
    var start;
    element.addEventListener('touchstart', function (event) {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    element.addEventListener('touchcancel', function () { start = null; });
    element.addEventListener('touchend', function (event) {
      if (!start) return;
      var end = event.changedTouches[0];
      var dx = end.clientX - start.clientX;
      var dy = end.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) change(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  var supportZoom = document.getElementById('support-zoom');
  if (supportZoom && supportZoom.showModal) {
    var qrLink = document.querySelector('.qr-frame');
    var qrForm = supportZoom.querySelector('form');
    qrLink.setAttribute('aria-haspopup', 'dialog');
    qrLink.addEventListener('click', function (event) {
      if (!unmodified(event)) return;
      event.preventDefault();
      var image = event.detail && event.target.tagName === 'IMG' && event.target.getBoundingClientRect();
      qrForm.reset();
      supportZoom.showModal();
      // On portrait screens open the tapped card. Keep the gutter, caption and keyboard on both codes.
      if (image && qrForm.querySelector('.qr-switch').offsetWidth) {
        var x = (event.clientX - image.left) / image.width;
        if (x < .49) qrForm.elements.view.value = 'wechat';
        if (x > .54) qrForm.elements.view.value = 'alipay';
      }
    });
    supportZoom.addEventListener('click', function (event) {
      if (event.target === supportZoom || event.target.closest('.zoom-close')) supportZoom.close();
    });
    supportZoom.addEventListener('close', function () {
      if (!supportZoom.open) qrLink.focus({ preventScroll: true });
    });
  }

  var zoom = document.getElementById('zoom');
  var gallery = document.querySelector('.gallery');
  if (gallery) {
    var galleryActions = document.querySelector('.gallery-actions');
    var arrows = galleryActions.querySelectorAll('button');
    var galleryTarget = null;
    function galleryPosition() {
      return galleryTarget === null ? gallery.scrollLeft : galleryTarget;
    }
    function syncGallery() {
      // A cancelled scroll can fire scrollend after the next request has started.
      if (galleryTarget !== null && Math.abs(gallery.scrollLeft - galleryTarget) <= 1) galleryTarget = null;
      var position = galleryPosition();
      arrows[0].setAttribute('aria-disabled', String(position < 1));
      arrows[1].setAttribute('aria-disabled', String(position + gallery.clientWidth >= gallery.scrollWidth - 1));
    }
    function resetGallery() {
      galleryTarget = null;
      syncGallery();
    }
    arrows.forEach(function (button, index) {
      button.addEventListener('click', function () {
        if (button.getAttribute('aria-disabled') === 'true') return;
        // Accumulate clicks from the requested snap while the previous scroll is still moving.
        var position = galleryPosition();
        var limit = gallery.scrollWidth - gallery.clientWidth;
        var start = gallery.firstElementChild.offsetLeft;
        var stops = Array.from(gallery.children, function (card) { return Math.min(card.offsetLeft - start, limit); });
        if (!index) stops.reverse();
        var left = stops.find(function (x) {
          return index ? x > position + 1 : x < position - 1;
        });
        if (left === undefined) return;
        galleryTarget = left;
        gallery.scrollTo({ left: left, behavior: motion.matches ? 'instant' : 'smooth' });
        syncGallery();
      });
    });
    galleryActions.hidden = false;
    syncGallery();
    gallery.addEventListener('scroll', syncGallery, { passive: true });
    ['pointerdown', 'wheel', 'keydown', 'focusin'].forEach(function (type) {
      gallery.addEventListener(type, resetGallery, { passive: true });
    });
    window.addEventListener('resize', resetGallery);
  }
  var openShot;
  function setZoomImage(link) {
    enlarged.src = link.href;
    enlarged.alt = link.querySelector('img').alt;
  }
  if (zoom && zoom.showModal) {
    var shots = Array.from(document.querySelectorAll('.shot-stage'));
    var enlarged = zoom.querySelector('img');
    var caption = zoom.querySelector('[role="status"]');
    var shotIndex = 0;
    var opener;
    var slide;
    function showShot(index) {
      var direction = index > shotIndex ? 1 : -1;
      shotIndex = (index + shots.length) % shots.length;
      var link = shots[shotIndex];
      setZoomImage(link);
      caption.textContent = link.closest('.shot').querySelector('h3').textContent +
        '  ·  ' + (shotIndex + 1) + ' / ' + shots.length;
      if (slide) slide.cancel();
      if (zoom.open && !motion.matches && enlarged.animate) {
        slide = enlarged.animate([
          { opacity: .35, transform: 'perspective(800px) translateX(' + direction * 22 + 'px) rotateY(' + direction * 9 + 'deg)' },
          { opacity: 1, transform: 'none' }
        ], { duration: 290, easing: 'cubic-bezier(.2,.8,.25,1)' });
      }
    }
    openShot = function (index, source) {
      opener = source;
      showShot(index);
      zoom.showModal();
    };
    shots.forEach(function (link, index) {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', function (event) {
        if (!unmodified(event)) return;
        event.preventDefault();
        openShot(index, link);
      });
    });
    zoom.addEventListener('close', function () {
      if (zoom.open || !opener) return;
      // A system theme change can hide the device link that opened the dialog.
      var device = opener.closest('.device');
      if (device) opener = Array.from(device.querySelectorAll('a')).find(function (link) { return link.offsetWidth; });
      if (opener) opener.focus({ preventScroll: true });
    });
    zoom.addEventListener('click', function (event) {
      var step = event.target.closest('[data-step]');
      if (step) showShot(shotIndex + Number(step.dataset.step));
      else if (event.target === zoom || event.target.closest('.zoom-close')) zoom.close();
    });
    zoom.addEventListener('keydown', function (event) {
      if (!unmodified(event)) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        showShot(shotIndex + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    onSwipe(enlarged, function (delta) { showShot(shotIndex + delta); });
  }

  var deck = document.querySelector('.device-deck');
  if (deck) {
    var devices = Array.from(deck.querySelectorAll('.device'));
    var picker = document.querySelector('.preview-picker');
    var views = picker.querySelectorAll('button');
    var front = 1;
    function chooseView(index) {
      front = (index + devices.length) % devices.length;
      devices.forEach(function (device, i) {
        var slot = (i - front + devices.length) % devices.length;
        device.className = 'device ' + ['device-main', 'device-right', 'device-left'][slot];
        device.querySelectorAll('a').forEach(function (link) {
          link.setAttribute('aria-label', (slot === 0 ? '放大' : '切换到') + views[i].getAttribute('aria-label') + '界面');
          if (slot === 0 && openShot) link.setAttribute('aria-haspopup', 'dialog');
          else link.removeAttribute('aria-haspopup');
        });
        views[i].setAttribute('aria-pressed', String(slot === 0));
      });
    }
    function switchView(index) {
      deck.classList.remove('opening');
      chooseView(index);
    }
    devices.forEach(function (device, index) {
      device.addEventListener('click', function (event) {
        if (!unmodified(event)) return;
        if (index !== front) {
          event.preventDefault();
          switchView(index);
        } else if (openShot) {
          event.preventDefault();
          openShot(Number(device.dataset.shot), event.target.closest('a'));
        }
      });
      views[index].addEventListener('click', function () { switchView(index); });
      views[index].addEventListener('keydown', function (event) {
        if (!unmodified(event)) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        switchView(index + (event.key === 'ArrowRight' ? 1 : -1));
        views[front].focus();
      });
    });
    onSwipe(deck, function (delta) { switchView(front + delta); });
    chooseView(front);
    picker.hidden = false;
    if (!motion.matches) deck.classList.add('opening');
  }

  /* download: channel switch, platform tabs, mirror toggle, files from releases.json */
  var MIRROR_KEY = 'fq-landing-mirror';
  var PROXY_PREFIX = 'https://gh-proxy.com/';
  var PLATFORM_NAMES = { android: 'Android', windows: 'Windows', macos: 'macOS', linux: 'Linux', ios: 'iOS' };
  var CHANNEL_NAMES = { stable: '正式版', preview: '预览版' };
  var ASSET_NAMES = {
    'android': 'Android ARM64',
    'android32': 'Android 32 位备用',
    'windows': 'Windows x64',
    'windows-portable': 'Windows x64 便携版',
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
  var manifestState = 'loading';
  var missing = dl && dl.querySelector('.dl-missing');
  var retry = missing && missing.querySelector('button');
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
        if (!unmodified(e)) return;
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
      if (!unmodified(e)) return;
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
    var retryFocused = document.activeElement === retry;
    var initialLoad = manifestState === 'loading';
    var reloading = manifestState === 'retrying';
    missing.setAttribute('aria-busy', String(initialLoad || reloading));
    retry.hidden = !reloading && manifestState !== 'failed';
    retry.setAttribute('aria-disabled', String(reloading));
    dl.closest('.download-card').classList.toggle('loading', initialLoad);
    if (initialLoad) {
      // Keep the rows for layout, with no stale downloads while the manifest is pending.
      document.querySelectorAll('.file[href], [data-main][href], [data-release-page][href]').forEach(function (link) {
        link.removeAttribute('href');
      });
      missing.querySelector('[role=status]').textContent = '正在加载版本清单…';
      missing.hidden = false;
      return;
    }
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
      dl.querySelector('.dl-tag').textContent = rel.tag === 'preview' ? '最新预览版' : rel.tag;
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
      main.querySelector('.dl-main-sub').textContent = mainPkg.size + ' · ' + (mirror === 'proxy' ? '国内加速' : 'GitHub 官方');
    } else {
      main.removeAttribute('data-download');
    }

    var other = channel === 'stable' ? 'preview' : 'stable';
    var message = '';
    if (reloading) message = '正在重新加载版本清单…';
    else if (manifestState === 'failed') message = '版本清单加载失败，请重试。';
    else if (!mainPkg) {
      message = rel ? CHANNEL_NAMES[channel] + '暂未提供 ' + PLATFORM_NAMES[activePlatform] + ' 安装包。'
                    : '暂无可用的' + CHANNEL_NAMES[channel] + '。';
      if (platformPackages(releaseFor(other)).length) message += '请切换到' + CHANNEL_NAMES[other] + '。';
    }
    missing.querySelector('[role=status]').textContent = message;
    missing.hidden = !message;
    if (retryFocused && retry.hidden) {
      var target = mainPkg ? main : tablist.querySelector('[aria-selected=true]');
      target.focus({ preventScroll: true });
      // Stop any Tab-induced smooth scroll and leave room for the header and focus ring.
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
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
      manifestState = 'ready';
    } catch (e) {
      manifestState = 'failed';
    } finally {
      clearTimeout(timer);
    }
    render();
  }

  function restorePlatform() {
    var requested = new URLSearchParams(location.search).get('platform');
    var initial = tabs.findIndex(function (t) { return t.dataset.platform === requested; });
    if (initial < 0) initial = tabs.findIndex(function (t) { return t.dataset.platform === recPlatform; });
    select(Math.max(initial, 0), tablist.contains(document.activeElement), false);
  }

  if (dl) {
    restorePlatform();
    window.addEventListener('popstate', restorePlatform);
    setChannel(activePlatform === 'linux' || activePlatform === 'ios' ? 'preview' : 'stable', false);
    document.getElementById('download').classList.add('interactive');
    retry.addEventListener('click', function () {
      if (manifestState !== 'failed') return;
      manifestState = 'retrying';
      render();
      loadManifest();
    });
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

  /* Remove one-shot effects so a later system preference change cannot replay them. */
  function afterAnimation(event) {
    if (event.animationName === 'jelly') event.target.classList.remove('bouncing');
    if (event.animationName === 'turn-leaf') event.target.classList.remove('folding');
    if (event.animationName === 'rise') event.target.classList.remove('is-in');
    if (event.animationName === 'spread' && deck) deck.classList.remove('opening');
  }
  document.addEventListener('animationend', afterAnimation);
  document.addEventListener('animationcancel', afterAnimation);
  if (motion.addEventListener) motion.addEventListener('change', function () {
    doc.classList.add('settled');
    if (themeTransition) themeTransition.skipTransition();
    if (slide) slide.cancel();
    if (deck) deck.classList.remove('opening');
    document.querySelectorAll('.pigment').forEach(function (dot) { dot.remove(); });
    document.querySelectorAll('.folding, .is-in, .bouncing').forEach(function (el) { el.classList.remove('folding', 'is-in', 'bouncing'); });
  });

  /* scroll reveal with per-group stagger */
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !motion.matches) {
    var groups = new Map();
    els.forEach(function (el) {
      var key = el.parentElement; var n = groups.get(key) || 0; groups.set(key, n + 1);
      el.style.setProperty('--d', Math.min(n * 0.07, 0.35) + 's');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        if (!motion.matches && !en.target.contains(document.activeElement)) en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  }
})();
