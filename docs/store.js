import { supplement } from "./purpose.js";
import { purchaseKey } from "./collections.js";
import { derive, defaults } from "./math.js";
export const $ = (s) => document.querySelector(s),
  fmt = (x, n = 2) => x.toLocaleString("ko-KR", { maximumFractionDigits: n }),
  money = (x) => fmt(x) + "원",
  text = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
export const d = await fetch("catalog.json", { cache: "no-cache" })
  .then((r) => r.json())
  .then(supplement)
  .catch((e) => {
    $("#info").classList.add("warn");
    $("#info").textContent = "상품 자료를 읽지 못했습니다. 새로고침해 주세요.";
    throw e;
  });
const key = "nikke-package:v2";
export const blank = () => ({
  version: 2,
  values: defaults(d),
  qty: {},
  completed: [],
  picks: {},
  overrides: {},
});
export function parse(raw) {
  const s = JSON.parse(raw),
    out = blank();
  if (!s.values || !s.qty) throw Error();
  const valid = (x, max = 1e9) => Number.isFinite(x) && x >= 0 && x <= max;
  if (!s.version) {
    for (const [name, x] of Object.entries(s.values)) {
      const id = name === "won" ? "E6" : d.legacy[name];
      if (!valid(x)) throw Error();
      if (Object.hasOwn(out.values, id)) out.values[id] = x;
      else if (d.auto.some(([a, , , v]) => a === id && x !== v))
        out.overrides[id] = x;
    }
  } else {
    if (s.version !== 2) throw Error();
    for (const id in out.values) {
      const x = s.values[id] ?? out.values[id];
      if (
        !valid(x) ||
        (id === "G14" && (!Number.isInteger(x) || x < 1 || x > d.levels.length))
      )
        throw Error();
      out.values[id] = x;
    }
    for (const [id, , ,] of d.auto) {
      const x = s.overrides?.[id];
      if (valid(x)) out.overrides[id] = x;
    }
    for (const id in d.slots) {
      const x = s.picks?.[id];
      if (Number.isInteger(x) && valid(x, d.slots[id].options.length - 1))
        out.picks[id] = x;
    }
  }
  for (const p of Object.values(d.views).flat()) {
    const x = s.qty[p.id] ?? 0;
    if (!Number.isInteger(x) || !valid(x, p.limit ?? 300)) throw Error();
    if (x) out.qty[p.id] = x;
  }
  if (s.completed !== undefined) {
    if (
      !Array.isArray(s.completed) ||
      s.completed.some((id) => typeof id !== "string")
    )
      throw Error();
    const ids = new Set(s.completed);
    for (const [view, products] of Object.entries(d.views)) {
      for (const p of products) {
        const id = purchaseKey(p, view);
        if (ids.delete(id)) out.completed.push(id);
      }
    }
  }
  return out;
}
export let state = blank();
try {
  const raw =
    localStorage.getItem(key) || localStorage.getItem("nikke-package:v1");
  if (raw) state = parse(raw);
} catch {
  alert("설정을 읽을 수 없어 기본값을 사용합니다.");
}
export const values = () => derive(d, state.values, state.overrides);
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    alert("설정 저장이 불가능합니다. 설정 파일을 내려받아 주세요.");
  }
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
window.addEventListener("storage", (e) => {
  if (e.key === key) location.reload();
});
