// Keep the static, no-script download links in step with the runtime manifest.
// A missing optional file leaves a reusable row, never an old download URL.
function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function renderReleasePage(html, manifest) {
  const stable = manifest.releases.find((r) => r.latest && !r.prerelease);
  const preview = manifest.releases.find((r) => r.prerelease);
  if (!stable || stable.tag !== manifest.latestTag) throw new Error("Latest stable release is missing or inconsistent");
  const stablePackage = (id) => {
    const pkg = stable.packages.find((p) => p.id === id);
    if (!pkg) throw new Error(`Missing stable package: ${id}`);
    return pkg;
  };

  let next = html.replace(/(<(?:span|code|strong)\b[^>]*\bdata-version[^>]*>)[^<]*(<\/[^>]+>)/g,
    (_, open, close) => open + stable.tag + close);
  next = next.replace(/(<a\b[^>]*\bdata-main\b[^>]*\bhref=")[^"]*(")/g,
    (_, open, close) => open + escapeHtml(stablePackage("android").url) + close);
  next = next.replace(/(<a\b[^>]*\bdata-release\b[^>]*\bhref=")[^"]*(")/g,
    (_, open, close) => open + escapeHtml(stable.url) + close);
  next = next.replace(/(<code\b[^>]*\bdata-windows-file[^>]*>)[^<]*(<\/code>)/g,
    (_, open, close) => open + escapeHtml(stablePackage("windows").file) + close);
  next = next.replace(/(<span\b[^>]*\bdata-size="([^"]+)"[^>]*>)[^<]*(<\/span>)/g,
    (_, open, id, close) => open + stablePackage(id).size + close);
  next = next.replace(/(<time\b[^>]*\bdata-release-date\b[^>]*\bdatetime=")[^"]*("[^>]*>)[^<]*(<\/time>)/g,
    (_, open, middle, close) => open + new Date(stable.publishedAt).toISOString() + middle + stable.date + close);

  next = next.replace(/(<a\b[^>]*\bdata-asset="([^"]+)"[^>]*)>([\s\S]*?)<\/a>/g,
    (_, attrs, id, body) => {
      const channel = ["ios", "linux", "linux-arch"].includes(id) ? preview : stable;
      const pkg = channel?.packages.find((p) => p.id === id);
      attrs = attrs.replace(/ (?:href="[^"]*"|hidden\b)/g, "");
      attrs += pkg ? ` href="${escapeHtml(pkg.url)}"` : " hidden";
      body = body.replace(/<code>[^<]*<\/code>/, () => `<code>${pkg ? escapeHtml(pkg.file) : ""}</code>`);
      body = body.replace(/(<span class="file-size"[^>]*>)[^<]*<\/span>/,
        (_, open) => open + (pkg?.size ?? "") + "</span>");
      return `${attrs}>${body}</a>`;
    });

  return next.replace(/(<script\b[^>]*\bid="app-schema"[^>]*>)([\s\S]*?)(<\/script>)/,
    (_, open, json, close) => {
      const schema = JSON.parse(json);
      schema.softwareVersion = stable.tag.slice(1);
      schema.downloadUrl = stable.url;
      return `${open}\n${JSON.stringify(schema, null, 2)}\n${close}`;
    });
}
