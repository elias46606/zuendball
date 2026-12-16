// localStorage kann fehlen oder werfen (privater Modus, eingebettete Seite). Dann eben ohne Merken.
export function lies(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
export function schreib(k: string, v: string) {
  try { localStorage.setItem(k, v); } catch { /* egal */ }
}
