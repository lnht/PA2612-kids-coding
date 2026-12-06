// Keep each course's namespace and let the course own migrations.
export function openCourseStorage(key, getStorage = () => globalThis.localStorage) {
  return {
    read(fallback) {
      try { return JSON.parse(getStorage()?.getItem(key)) ?? fallback; }
      catch { return fallback; }
    },
    write(value) {
      try { getStorage()?.setItem(key, JSON.stringify(value)); }
      catch { /* The lesson can continue when browser storage is disabled. */ }
    },
  };
}
