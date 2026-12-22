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
    ("ios", "ios"), ("windows", "windows"),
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
            ("preview", "ios", "ios"), ("preview", "win", "windows"),
        ]:
            with self.subTest(channel=channel, tab=tab):
                p.locator(f"[data-channel={channel}]").click()
                p.locator(f"#tab-{tab}").click()
                for mirror, prefix in [("proxy", "https://gh-proxy.com/"), ("github", "")]:
                    p.locator(f"[data-mirror={mirror}]").click()
                    tag = "preview" if channel == "preview" else "v9.8.7"
                    url = f"{prefix}https://example.org/download/{tag}/{expected}.bin"
                    self.assertEqual(p.locator("[data-main]").get_attribute("href"), url)
                    self.assertEqual(p.locator(".file.is-rec:visible").get_attribute("href"), url)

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

    def test_no_javascript_static_downloads(self):
        p = self.open_site(js=False)
        self.assertTrue(p.locator('[data-asset=windows][href^="https://github.com/"]').is_visible())
        self.assertFalse(p.locator("#platform-tabs").is_visible())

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
