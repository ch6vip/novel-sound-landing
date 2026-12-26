"""Run from the repository root with Python Playwright and Chromium."""
import shutil
import threading
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def release(tag, ids):
    return {
        "tag": tag,
        "latest": tag != "preview",
        "prerelease": tag == "preview",
        "date": "2026-10-01",
        "url": f"https://example.org/tag/{tag}",
        "packages": [
            {
                "id": key, "group": group, "file": key + ".bin", "size": "10 MB",
                "url": f"https://example.org/download/{tag}/{key}.bin",
                "primary": key in ("android", "macos-arm64", "windows"),
            }
            for key, group in ids
        ],
    }


STABLE = release("v9.8.7", [
    ("android32", "android"), ("android", "android"), ("windows", "windows"),
    ("macos-arm64", "macos"), ("macos-x64", "macos"),
])
PREVIEW = release("preview", [
    ("android", "android"), ("linux-arch", "linux"), ("linux", "linux"),
    ("ios", "ios"), ("windows-portable", "windows"), ("windows", "windows"),
])
MANIFEST = {"releases": [STABLE, PREVIEW]}


class LandingRegression(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}/"
        cls.pw = sync_playwright().start()
        browser = shutil.which("google-chrome") or shutil.which("chromium")
        cls.browser = cls.pw.chromium.launch(executable_path=browser)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()

    def open_site(self, path="download.html", *, manifest=MANIFEST, ios=False,
                  block_script=False, js=True, intercept=None):
        ua = "iPhone; CPU iPhone OS 16_0 like Mac OS X" if ios else "Linux; Android 14"
        page = self.browser.new_page(
            viewport={"width": 390, "height": 844}, java_script_enabled=js,
            user_agent=f"Mozilla/5.0 ({ua}) AppleWebKit/605.1.15 Mobile Safari/604.1",
        )
        self.addCleanup(page.close)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        self.addCleanup(self.assertEqual, errors, [])
        page.set_default_timeout(5000)
        page.route("**/releases.json", intercept or (lambda r: r.fulfill(json=manifest)))
        if block_script:
            page.route("**/site.js", lambda r: r.abort())
        page.goto(self.base + path, wait_until="networkidle" if not intercept else "load")
        return page

    def assert_unavailable(self, p, message):
        self.assertIn(message, p.locator(".dl-missing").inner_text())
        self.assertTrue(p.locator(".dl-missing").is_visible())
        self.assertEqual(p.locator(".file[href], [data-main][href]").count(), 0)

    def test_reader_and_screenshot_gallery(self):
        p = self.open_site("index.html")
        p.locator("button[data-paper=night]").click()
        self.assertEqual(p.locator(".reader-demo").get_attribute("data-paper"), "night")
        self.assertEqual(p.locator(".swatches [aria-pressed=true]").count(), 1)
        self.assertEqual(p.locator("button[data-paper=night]").get_attribute("aria-pressed"), "true")
        smaller, larger = p.locator(".type-size button").all()
        for button, steps, size in [(larger, 4, 26), (smaller, 6, 14)]:
            for _ in range(steps):
                button.click()
            self.assertTrue(button.is_disabled())
            self.assertEqual(p.locator(".type-size output").inner_text(), str(size))
            self.assertEqual(p.locator(".demo-text").first.evaluate(
                "e => getComputedStyle(e).fontSize"), f"{size}px")

        self.assertTrue(p.locator(".gallery").evaluate("e => e.scrollWidth > e.clientWidth"))
        link = p.locator(".shot-stage").last
        link.click()
        dialog = p.locator("#zoom")
        dialog.wait_for(state="visible")
        dialog.locator("img").evaluate("e => e.decode()")
        self.assertEqual(dialog.locator("img").evaluate("e => e.src"), link.evaluate("e => e.href"))
        p.keyboard.press("Escape")
        dialog.wait_for(state="hidden")
        self.assertTrue(link.evaluate("e => document.activeElement === e"))

    def test_responsive_home_and_platform_link(self):
        p = self.open_site("index.html")
        p.emulate_media(reduced_motion="reduce", color_scheme="light")
        self.assertTrue(p.locator(".hero-shot-light").is_visible())
        p.locator(".theme-toggle").click()
        self.assertTrue(p.locator(".hero-shot-dark").is_visible())
        self.assertFalse(p.locator(".hero-shot-light").is_visible())
        for width in (320, 390, 768, 928, 1440):
            with self.subTest(width=width):
                p.set_viewport_size({"width": width, "height": 844})
                self.assertTrue(p.locator(".hero h1, .device, .header-actions").evaluate_all(
                    """els => els.every(el => {
                        const r = el.getBoundingClientRect();
                        return r.left >= 0 && r.right <= innerWidth;
                    })"""))
                if width <= 390:
                    self.assertTrue(p.locator(".device-main").evaluate(
                        "e => e.getBoundingClientRect().bottom <= innerHeight"))
                    self.assertTrue(p.locator(".header-actions").evaluate(
                        "e => e.getBoundingClientRect().right >= innerWidth - 24"))
        p.locator('.hero-badges a[href$="platform=windows"]').click()
        p.locator("#tab-win[aria-selected=true]").wait_for()
        self.assertEqual(p.locator("[data-main]").get_attribute("data-download"), "windows")
        self.assertEqual(p.locator("html").get_attribute("data-theme"), "dark")
        for width in (320, 360, 390):
            with self.subTest(download_width=width):
                p.set_viewport_size({"width": width, "height": 844})
                self.assertTrue(p.locator(".seg button").evaluate_all(
                    """els => els.every(el => {
                        const label = document.createRange();
                        label.selectNodeContents(el);
                        return label.getBoundingClientRect().height < el.clientHeight &&
                            el.scrollWidth <= el.clientWidth &&
                            el.getBoundingClientRect().right <= innerWidth;
                    })"""))

    def test_section_navigation_and_compact_menu(self):
        p = self.open_site("index.html")
        p.emulate_media(reduced_motion="reduce")
        menu = p.locator("#mobile-menu")
        toggle = p.locator(".menu-toggle")
        toggle.click()
        self.assertTrue(menu.is_visible())
        p.keyboard.press("Escape")
        self.assertFalse(menu.is_visible())
        self.assertTrue(toggle.evaluate("e => document.activeElement === e"))
        p.set_viewport_size({"width": 640, "height": 320})
        toggle.click()
        self.assertTrue(menu.evaluate(
            "e => e.getBoundingClientRect().bottom <= window.innerHeight"))
        menu.locator('a[href="#reader"]').click()
        self.assertFalse(menu.is_visible())
        p.wait_for_selector('.main-nav a[href="#reader"][aria-current="location"]',
                            state="attached")
        toggle.click()
        p.set_viewport_size({"width": 1280, "height": 820})
        p.wait_for_selector('.menu-toggle[aria-expanded="false"]', state="attached")
        p.locator('.main-nav a[href="#features"]').click()
        p.wait_for_selector('.main-nav a[href="#features"][aria-current="location"]')
        p.evaluate("window.scrollTo(0, 0)")
        p.wait_for_selector('.main-nav a[href="index.html"][aria-current="page"]')

    def test_paper_tracks_theme_until_explicit_choice(self):
        p = self.open_site("index.html")
        p.emulate_media(color_scheme="dark")
        p.wait_for_selector('.reader-demo[data-paper="night"]')
        p.locator(".theme-toggle").click()
        self.assertEqual(p.locator(".reader-demo").get_attribute("data-paper"), "rice")
        p.locator("button[data-paper=jade]").click()
        p.locator(".theme-toggle").click()
        self.assertEqual(p.locator(".reader-demo").get_attribute("data-paper"), "jade")
        self.assertEqual(p.locator(".swatches [aria-pressed=true]").get_attribute("data-paper"), "jade")

    def test_deck_selection_zoom_and_rapid_theme_changes(self):
        p = self.open_site("index.html")
        p.emulate_media(color_scheme="light", reduced_motion="reduce")
        picker = p.locator(".preview-picker")
        picker.locator("button").first.click()
        self.assertEqual(p.locator(".device-main").get_attribute("data-shot"), "1")
        p.keyboard.press("ArrowLeft")
        self.assertEqual(picker.locator("[aria-pressed=true]").inner_text(), "封面书架")
        p.locator(".device-main a").click()
        self.assertTrue(p.locator("#zoom img").get_attribute("src").endswith("/shelf.webp"))
        p.keyboard.press("Escape")
        p.locator("#zoom").wait_for(state="hidden")
        self.assertTrue(p.locator(".device-main a").evaluate("e => e === document.activeElement"))

        p.emulate_media(reduced_motion="no-preference")
        p.evaluate("for (let i=0; i<5; i++) document.querySelector('.theme-toggle').click()")
        p.wait_for_function("!document.documentElement.classList.contains('theme-mirror')")
        self.assertEqual(p.locator("html").get_attribute("data-theme"), "dark")
        self.assertEqual(p.locator(".reader-demo").get_attribute("data-paper"), "night")
        self.assertTrue(p.locator(".shot-stage").first.get_attribute("href").endswith("home-dark.webp"))
        p.reload(wait_until="networkidle")
        self.assertTrue(p.locator(".hero-shot-dark").is_visible())

    def test_preview_arrows_move_from_keyboard_focus(self):
        p = self.open_site("index.html")
        p.emulate_media(reduced_motion="reduce")
        buttons = p.locator(".preview-picker button")
        buttons.first.focus()
        for index in (1, 2):
            p.keyboard.press("Tab")
            self.assertTrue(buttons.nth(index).evaluate("e => e === document.activeElement"))
        # Focus is on the third button while the second view is still selected.
        p.keyboard.press("ArrowLeft")
        self.assertTrue(buttons.nth(1).evaluate("e => e.matches(':focus[aria-pressed=true]')"))
        p.keyboard.press("Shift+Tab")
        p.keyboard.press("ArrowRight")
        self.assertTrue(buttons.nth(1).evaluate("e => e.matches(':focus[aria-pressed=true]')"))

    def test_system_theme_updates_open_zoom_and_return_focus(self):
        p = self.open_site("index.html")
        p.emulate_media(color_scheme="light", reduced_motion="reduce")
        p.locator(".hero-shot-light").press("Enter")
        image = p.locator("#zoom img")
        self.assertTrue(image.get_attribute("src").endswith("/home-light.webp"))
        p.emulate_media(color_scheme="dark")
        shot = p.locator('.shot-stage[href$="home-dark.webp"]')
        shot.wait_for()
        self.assertEqual(image.evaluate("e => e.src"), shot.evaluate("e => e.href"))
        self.assertEqual(image.get_attribute("alt"), shot.locator("img").get_attribute("alt"))
        p.keyboard.press("Escape")
        p.wait_for_selector(".hero-shot-dark:focus")

    def test_disabled_paging_arrows_keep_visible_focus_rings(self):
        p = self.open_site("index.html")
        p.emulate_media(reduced_motion="reduce")
        for group in (".reader-pager", ".gallery-actions"):
            with self.subTest(group=group):
                buttons = p.locator(group + " button")
                buttons.last.press("Shift+Tab")
                self.assertTrue(buttons.first.evaluate("""e => {
                    const style = getComputedStyle(e);
                    return e.matches(':focus-visible[aria-disabled=true]') && style.opacity === '1' &&
                        style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
                }"""))

    def test_reader_page_turns_and_effect_cleanup(self):
        p = self.open_site("index.html#reader")
        p.emulate_media(color_scheme="light", reduced_motion="no-preference")
        p.locator("button[data-paper=mist]").click()
        next_page = p.locator(".reader-pager button").last
        next_page.click()
        p.wait_for_selector(".folding, .pigment", state="detached")
        self.assertEqual(p.locator(".reader-pager [role=status]").inner_text(), "2 / 3")
        self.assertTrue(next_page.evaluate("""el => el.dispatchEvent(new KeyboardEvent(
            'keydown', {key:'ArrowLeft', altKey:true, bubbles:true, cancelable:true}
        ))"""))
        self.assertEqual(p.locator(".reader-pager [role=status]").inner_text(), "2 / 3")
        p.emulate_media(reduced_motion="reduce")
        p.locator("button[data-paper=jade]").click()
        next_page.press("ArrowRight")
        self.assertEqual(next_page.get_attribute("aria-disabled"), "true")
        self.assertEqual(p.locator(".folding, .pigment").count(), 0)
        next_page.press("ArrowRight")
        self.assertIn("回家", p.locator('.reader-page[aria-hidden=false]').inner_text())
        next_page.press("ArrowLeft")
        p.emulate_media(reduced_motion="no-preference")
        self.assertEqual(p.locator(".reader-page:visible").count(), 1)
        self.assertEqual(p.locator(".reader-pager [role=status]").inner_text(), "2 / 3")

    def test_gallery_previous_from_short_final_step(self):
        p = self.open_site("index.html#screenshots")
        p.emulate_media(reduced_motion="reduce")
        gallery = p.locator(".gallery")
        previous = p.locator(".gallery-actions button").first
        for width in (390, 780):
            p.set_viewport_size({"width": width, "height": 844})
            gallery.evaluate("e => e.scrollLeft = e.scrollWidth")
            p.wait_for_selector('.gallery-actions button:last-child[aria-disabled=true]')
            expected = gallery.evaluate("""e => Math.max(...Array.from(e.children,
                c => c.offsetLeft - e.firstElementChild.offsetLeft
            ).filter(x => x < e.scrollLeft - 1))""")
            previous.click()
            self.assertAlmostEqual(gallery.evaluate("e => e.scrollLeft"), expected, delta=1)
            gallery.evaluate("e => e.scrollLeft = 0")
            p.wait_for_selector('.gallery-actions button:first-child[aria-disabled=true]')

    def test_gallery_counts_rapid_clicks_during_smooth_scroll(self):
        p = self.open_site("index.html#screenshots")
        p.emulate_media(reduced_motion="no-preference")
        gallery = p.locator(".gallery")
        # Some headless browsers apply smooth scrollTo immediately. Keep the old
        # scroll position through both clicks, then let the browser scroll.
        gallery.evaluate("""e => {
            const scroll = e.scrollTo.bind(e);
            e.scrollTo = (...args) => requestAnimationFrame(() => scroll(...args));
        }""")
        third = gallery.evaluate("e => e.children[2].offsetLeft - e.firstElementChild.offsetLeft")
        previous, forward = p.locator(".gallery-actions button").all()
        for button, target in [(forward, third), (previous, 0)]:
            # A previous scroll can finish after the first click of the new pair.
            button.evaluate("""e => {
                e.click();
                document.querySelector('.gallery').dispatchEvent(new Event('scrollend'));
                e.click();
            }""")
            p.wait_for_function("x => Math.abs(document.querySelector('.gallery').scrollLeft - x) <= 1",
                                arg=target)

    def test_support_zoom_switches_and_resets(self):
        p = self.open_site("sponsor.html")
        link = p.locator(".qr-frame")
        dialog = p.locator("#support-zoom")
        link.click()
        dialog.locator("img").evaluate("e => e.decode()")
        self.assertEqual(dialog.locator("img").evaluate("e => e.src"), link.evaluate("e => e.href"))
        dialog.locator("[value=wechat]").check()
        self.assertTrue(dialog.locator("img").evaluate("e => e.clientWidth < e.clientHeight"))
        p.keyboard.press("ArrowRight")
        self.assertTrue(dialog.locator("[value=alipay]").is_checked())
        p.keyboard.press("Escape")
        dialog.wait_for(state="hidden")
        self.assertTrue(link.evaluate("e => e === document.activeElement"))
        link.click()
        self.assertTrue(dialog.locator("[value=all]").is_checked())
        p.set_viewport_size({"width": 640, "height": 320})
        self.assertFalse(dialog.locator(".qr-switch").is_visible())
        dialog.locator(".zoom-close").click()
        self.assertFalse(dialog.is_visible())

    def test_portrait_code_tap_and_keyboard_zoom(self):
        p = self.open_site("sponsor.html")
        image = p.locator(".qr-frame img")
        dialog = p.locator("#support-zoom")
        for fraction, code in [(0.25, "wechat"), (0.75, "alipay")]:
            bounds = image.bounding_box()
            image.click(position={"x": fraction * bounds["width"], "y": bounds["height"] / 2})
            self.assertTrue(dialog.locator(f"[value={code}]").is_checked())
            p.keyboard.press("Escape")
        p.locator(".qr-frame").press("Enter")
        self.assertTrue(dialog.locator("[value=all]").is_checked())

    def test_no_script_preserves_reading_and_matching_image_links(self):
        p = self.open_site("index.html", js=False)
        p.emulate_media(color_scheme="dark")
        self.assertEqual(p.locator(".reader-page:visible").count(), 3)
        self.assertFalse(p.locator(".reader-pager").is_visible())
        self.assertFalse(p.locator(".preview-picker").is_visible())
        link = p.locator(".device-main a:visible")
        self.assertTrue(link.get_attribute("href").endswith("home-dark.webp"))
        self.assertEqual(link.evaluate("e => e.href"), link.locator("img").evaluate("e => e.src"))

    def test_zoom_navigation_and_caption(self):
        p = self.open_site("index.html")
        p.emulate_media(reduced_motion="reduce")
        links = p.locator(".shot-stage")
        links.first.click()
        zoom = p.locator("#zoom")
        zoom.wait_for()
        for key, index in [("ArrowLeft", 3), ("ArrowRight", 0), (None, 1)]:
            if key:
                p.keyboard.press(key)
            else:
                zoom.locator('[data-step="1"]').click()
            self.assertIn(f"{index + 1} / 4", zoom.locator("[role=status]").inner_text())
            self.assertEqual(zoom.locator("img").evaluate("e => e.src"),
                             links.nth(index).evaluate("e => e.href"))
        p.set_viewport_size({"width": 640, "height": 320})
        # Dynamic viewport units update on the next paint after rotation.
        zoom.locator("img").evaluate("e => e.decode()")
        p.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        self.assertTrue(zoom.locator("button, img, [role=status]").evaluate_all(
            """nodes => nodes.every(el => {
                const r = el.getBoundingClientRect();
                return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
            })"""))
        zoom.locator(".zoom-close").click()
        self.assertFalse(zoom.is_visible())
        self.assertTrue(links.first.evaluate("e => document.activeElement === e"))

    def test_platform_channel_and_mirror(self):
        p = self.open_site()
        for channel, tab, expected in [
            ("stable", "android", "android"), ("stable", "win", "windows"),
            ("stable", "mac", "macos-arm64"), ("preview", "linux", "linux"),
            ("preview", "ios", "ios"), ("preview", "win", "windows"), ("stable", "win", "windows"),
        ]:
            with self.subTest(channel=channel, tab=tab):
                p.locator(f"[data-channel={channel}]").click()
                p.locator(f"#tab-{tab}").click()
                for mirror, prefix in [("proxy", "https://gh-proxy.com/"), ("github", "")]:
                    p.locator(f"[data-mirror={mirror}]").click()
                    tag = "preview" if channel == "preview" else "v9.8.7"
                    base = f"{prefix}https://example.org/download/{tag}/"
                    url = base + expected + ".bin"
                    self.assertEqual(p.locator("[data-main]").get_attribute("href"), url)
                    self.assertEqual(p.locator(".file.is-rec:visible").get_attribute("href"), url)
                    if tab == "win":
                        portable = p.locator("[data-asset=windows-portable]")
                        preview = channel == "preview"
                        self.assertEqual(p.locator(".file:visible").count(), 2 if preview else 1)
                        self.assertEqual(portable.is_visible(), preview)
                        self.assertEqual(portable.get_attribute("href"),
                                         base + "windows-portable.bin" if preview else None)

    def test_ios_stable_and_macos_preview_do_not_offer_android(self):
        p = self.open_site(ios=True)
        self.assertEqual(p.locator("[data-main]").get_attribute("data-download"), "ios")
        p.locator("[data-channel=stable]").click()
        self.assert_unavailable(p, "请切换到预览版")
        p.locator("#tab-mac").click()
        p.locator("[data-channel=preview]").click()
        self.assert_unavailable(p, "请切换到正式版")

    def test_architecture_fallback_stays_on_platform(self):
        manifest = {"releases": [release("v9.8.7", [("android", "android"), ("macos-x64", "macos")])]}
        p = self.open_site("download.html?platform=macos", manifest=manifest)
        self.assertEqual(p.locator("[data-main]").get_attribute("data-download"), "macos-x64")

    def test_missing_preview_clears_stable_links(self):
        p = self.open_site(manifest={"releases": [STABLE]})
        p.locator("[data-channel=preview]").click()
        self.assert_unavailable(p, "暂无可用的预览版")
        self.assertEqual(p.locator("[data-release-page][href]").count(), 0)
        p.locator("[data-channel=stable]").click()
        self.assertTrue(p.locator("[data-main]").is_visible())

    def test_loading_then_http_failure(self):
        pending = []
        p = self.open_site(intercept=lambda route: pending.append(route))
        self.assert_unavailable(p, "正在加载")
        p.locator("#tab-ios").click()
        pending[0].fulfill(status=503)
        p.get_by_text("版本清单加载失败", exact=False).wait_for()
        self.assert_unavailable(p, "加载失败")
        self.assertTrue(p.locator('a[href="https://github.com/ch6vip/novel-sound/releases"]').is_visible())

    def test_pending_manifest_reserves_the_platform_rows(self):
        for platform, width, spacing in [
            ("android", 390, None), ("android", 390, ".1em"), ("windows", 1280, None),
        ]:
            with self.subTest(platform=platform, width=width, spacing=spacing):
                pending = []
                p = self.open_site(f"download.html?platform={platform}",
                                   intercept=lambda route: pending.append(route))
                p.set_viewport_size({"width": width, "height": 844})
                p.emulate_media(reduced_motion="reduce")
                if spacing:
                    # Exercise wider monospace metrics even on systems with narrow default glyphs.
                    p.add_style_tag(content=f".file-main code {{ letter-spacing: {spacing}; }}")
                p.locator('.dl-missing[aria-busy="true"]').wait_for()
                self.assert_unavailable(p, "正在加载")
                self.assertFalse(p.locator("[data-release-page]").is_visible())
                start = p.locator("#start")
                top = start.evaluate("el => el.offsetTop")
                pending[0].fulfill(json=MANIFEST)
                p.locator(".dl-main[href]").wait_for()
                self.assertEqual(p.locator(".dl-main").get_attribute("data-download"), platform)
                self.assertTrue(p.locator("[data-release-page]").is_visible())
                self.assertEqual(start.evaluate("el => el.offsetTop"), top)

    def test_retry_preserves_choices_and_restores_focus(self):
        requests = []

        def intercept(route):
            requests.append(route)
            if len(requests) == 1:
                route.fulfill(status=503)

        p = self.open_site("download.html?platform=windows", intercept=intercept)
        retry = p.get_by_role("button", name="重新加载")
        retry.wait_for()
        p.locator("[data-channel=preview]").click()
        p.locator("[data-mirror=github]").click()
        with p.expect_request("**/releases.json"):
            retry.press("Enter")
        self.assert_unavailable(p, "正在重新加载")
        self.assertEqual(retry.get_attribute("aria-disabled"), "true")
        retry.press("Enter")
        requests[1].fulfill(json=MANIFEST)
        main = p.locator("[data-main]")
        main.wait_for()
        self.assertEqual(len(requests), 2)
        self.assertEqual(main.get_attribute("href"), "https://example.org/download/preview/windows.bin")
        self.assertTrue(main.evaluate("el => document.activeElement === el"))
        self.assertFalse(retry.is_visible())

    def test_landscape_retry_keeps_keyboard_focus_in_view(self):
        manifest = {"releases": [release("v9.8.7", [("windows", "windows")])]}
        for platform, target, width, height, scale in [
            ("macos", "#tab-mac", 812, 375, 100), ("windows", "[data-main]", 812, 375, 100),
            ("macos", "#tab-mac", 640, 320, 150), ("windows", "[data-main]", 640, 320, 200),
        ]:
            with self.subTest(platform=platform, scale=scale):
                p = self.open_site(f"download.html?platform={platform}",
                                   intercept=lambda route: route.fulfill(status=503))
                p.emulate_media(reduced_motion="reduce")
                p.set_viewport_size({"width": width, "height": height})
                p.evaluate("scale => document.documentElement.style.fontSize = scale + '%'", scale)
                retry = p.get_by_role("button", name="重新加载")
                retry.wait_for()
                p.route("**/releases.json", lambda route: route.fulfill(json=manifest))
                p.locator("[data-mirror=github]").press("Tab")
                self.assertTrue(retry.evaluate("e => document.activeElement === e"))
                p.keyboard.press("Enter")
                focused = p.locator(target + ":focus")
                focused.wait_for()
                self.assertTrue(focused.evaluate("""e => {
                    const box = e.getBoundingClientRect();
                    const header = document.querySelector('.site-header').getBoundingClientRect();
                    const style = getComputedStyle(e);
                    const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
                    return box.top - ring >= header.bottom && box.bottom + ring <= innerHeight;
                }"""))

    def test_invalid_manifest(self):
        p = self.open_site(manifest={"releases": [None]})
        self.assert_unavailable(p, "加载失败")

    def test_script_failure_keeps_downloads_and_qr_visible(self):
        for path, selector in [("download.html", ".dl"), ("sponsor.html", ".qr-card"),
                               ("index.html", ".reveal")]:
            with self.subTest(path=path):
                p = self.open_site(path, block_script=True)
                opacity = p.locator(selector).first.evaluate("el => Number(getComputedStyle(el).opacity)")
                self.assertEqual(opacity, 1)
                self.assertTrue(p.locator(selector).first.is_visible())
                if path == "download.html":
                    self.assertTrue(p.locator('[data-asset=windows][href^="https://github.com/"]').is_visible())

    def test_no_javascript_static_downloads(self):
        p = self.open_site(js=False)
        self.assertTrue(p.locator('[data-asset=windows][href^="https://github.com/"]').is_visible())
        self.assertFalse(p.locator("#platform-tabs").is_visible())

    def test_download_controls_without_css_has(self):
        def without_has(route):
            response = route.fetch()
            # Unknown pseudo-classes invalidate the entire selector list in older browsers.
            route.fulfill(response=response, body=response.text().replace(":has(", ":unsupported("))

        for js in (True, False):
            with self.subTest(js=js):
                p = self.open_site(js=js)
                p.route("**/download.css", without_has)
                p.reload(wait_until="networkidle")
                self.assertEqual(p.locator(".static-note").is_visible(), not js)
                self.assertEqual(p.locator("#platform-tabs").is_visible(), js)
                self.assertEqual(p.locator(".dl-bar").is_visible(), js)
                host = "gh-proxy.com" if js else "github.com"
                self.assertTrue(p.locator("[data-main]").get_attribute("href").startswith(f"https://{host}/"))

    def test_platform_matches_back_and_forward_history(self):
        p = self.open_site("download.html?ref=test&platform=windows")
        p.emulate_media(reduced_motion="reduce")
        p.locator('footer a[href="#top"]').click()
        p.locator("#tab-android").click()
        for navigate, platform, fragment in [(p.go_back, "windows", ""), (p.go_forward, "android", "#top")]:
            navigate()
            self.assertEqual(p.url, self.base + f"download.html?ref=test&platform={platform}{fragment}")
            self.assertEqual(p.locator("[aria-selected=true]").get_attribute("data-platform"), platform)
            self.assertTrue(p.locator("[data-main]").get_attribute("href").endswith(f"/v9.8.7/{platform}.bin"))

    def test_platform_url_and_keyboard(self):
        p = self.open_site("download.html?ref=test&platform=windows#download")
        self.assertEqual(p.locator("[aria-selected=true]").get_attribute("data-platform"), "windows")
        p.locator("#tab-win").press("ArrowRight")
        self.assertIn("?ref=test&platform=macos#download", p.url)
        p.reload(wait_until="networkidle")
        self.assertEqual(p.locator("[data-main]").get_attribute("data-download"), "macos-arm64")
        p = self.open_site("download.html?platform=ios")
        self.assertEqual(p.locator("[data-main]").get_attribute("data-download"), "ios")
        p = self.open_site("download.html?platform=unknown")
        self.assertEqual(p.locator("[data-main]").get_attribute("data-download"), "android")


if __name__ == "__main__":
    unittest.main(verbosity=2)
