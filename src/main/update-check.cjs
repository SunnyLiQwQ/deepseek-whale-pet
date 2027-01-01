// Manual update check against GitHub Releases. Only called when the user clicks
// "检查更新" in the settings window — never on startup or on a timer.
const DEFAULT_REPO = 'SunnyLiQwQ/deepseek-whale-pet';

/** Parse "v1.2.3", "1.2", "1.2.3-beta.1" -> [major, minor, patch] (null if invalid). */
function parseVersion(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(/^v/i, '').split(/[-+]/)[0];
  if (!/^\d+(\.\d+){0,2}$/.test(s)) return null;
  const parts = s.split('.').map(Number);
  while (parts.length < 3) parts.push(0);
  return parts;
}

/** Compare two version strings: >0 if a is newer, <0 if b is newer, 0 if equal. */
function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

/** True when `candidate` is strictly newer than `current`. */
function isNewer(candidate, current) {
  if (!parseVersion(candidate) || !parseVersion(current)) return false;
  return compareVersions(candidate, current) > 0;
}

/**
 * Ask GitHub for the latest published release and compare it with the running version.
 * `fetchImpl` is injected (Electron's net.fetch in the app) so this stays testable.
 * Resolves to a plain result object — it never throws.
 */
async function checkForUpdate(fetchImpl, { repo = DEFAULT_REPO, currentVersion, timeoutMs = 10000 } = {}) {
  if (typeof fetchImpl !== 'function') return { ok: false, message: '检查更新不可用' };
  if (!parseVersion(String(currentVersion || ''))) return { ok: false, message: '无法识别当前版本号' };
  const url = `https://api.github.com/repos/${repo}/releases/latest`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: { 'User-Agent': 'deepseek-whale-pet', Accept: 'application/vnd.github+json' },
      signal: controller.signal
    });
    if (!res || !res.ok) {
      const status = res ? res.status : 0;
      if (status === 404) return { ok: false, message: '检查更新失败：仓库还没有发布版本' };
      if (status === 403 || status === 429) return { ok: false, message: '检查更新失败：GitHub 访问受限或频率超限，请稍后再试' };
      return { ok: false, message: `检查更新失败：GitHub 返回错误（HTTP ${status || '未知'}）` };
    }
    const json = await res.json();
    const latest = json && typeof json.tag_name === 'string' ? json.tag_name.trim() : '';
    if (!latest || !parseVersion(latest)) return { ok: false, message: '检查更新失败：无法识别最新版本号' };
    const hasUpdate = isNewer(latest, currentVersion);
    return {
      ok: true,
      hasUpdate,
      currentVersion: String(currentVersion),
      latestVersion: latest,
      notes: typeof json.body === 'string' ? json.body : '',
      url: typeof json.html_url === 'string' ? json.html_url : '',
      publishedAt: typeof json.published_at === 'string' ? json.published_at : ''
    };
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || err.name === 'TimeoutError');
    return { ok: false, message: aborted ? '检查更新失败：请求超时，请检查网络后重试' : `检查更新失败：${err && err.message ? err.message : '网络错误'}` };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { parseVersion, compareVersions, isNewer, checkForUpdate, DEFAULT_REPO };
