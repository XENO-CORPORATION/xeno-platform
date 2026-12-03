import { j as t, M as y, a as k, d as m, b as R, r as d } from "./markdown-gfm-DSRerS-E.js";
import { c as v, T as B, B as g } from "./browser-entry-ecvcjE6r.js";
const M = 10 * 1024 * 1024, U = {
  ...m,
  protocols: {
    ...m.protocols,
    href: ["https", "http", "mailto"],
    src: ["https", "http"]
  },
  attributes: {
    ...m.attributes,
    "*": (m.attributes?.["*"] ?? []).filter((n) => n !== "style"),
    input: [
      ["type", "checkbox"],
      ["disabled", !0],
      ["checked", !0, !1]
    ]
  }
};
function b(n, s) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith("//"))
    return null;
  const l = s.split("#")[0].split("?")[0];
  if (!l)
    return null;
  const p = n ? n.split("/").slice(0, -1) : [], f = l.startsWith("/") ? l.split("/").filter(Boolean) : [...p, ...l.split("/").filter(Boolean)], a = [];
  for (const o of f)
    if (!(o === "." || o === ""))
      if (o === "..") {
        if (a.length === 0)
          return null;
        a.pop();
      } else
        a.push(o);
  return a.join("/");
}
function E({ src: n, alt: s, client: l, repoId: p, rev: f, basePath: a }) {
  const [o, u] = d.useState(null), [r, e] = d.useState(null), i = d.useRef(null), c = d.useMemo(() => !n || /^https?:\/\//i.test(n) ? null : b(a, n), [n, a]);
  return d.useEffect(() => {
    let h = !1;
    if (i.current && (URL.revokeObjectURL(i.current), i.current = null), u(null), e(null), !(!c || !l || !p || !f))
      return (async () => {
        try {
          const x = await l.getBlobBytes(p, f, c);
          if (h)
            return;
          if (x.byteLength > M) {
            e("Image exceeds 10 MiB preview limit");
            return;
          }
          const j = v(x, c);
          if (!j) {
            e("Unsupported or unsafe image format");
            return;
          }
          i.current = j.url, u(j.url);
        } catch {
          h || e("Could not load repository image");
        }
      })(), () => {
        h = !0, i.current && (URL.revokeObjectURL(i.current), i.current = null);
      };
  }, [c, l, p, f]), n ? /^https?:\/\//i.test(n) ? t.jsx("img", { src: n, alt: s ?? "", loading: "lazy", referrerPolicy: "no-referrer" }) : r ? t.jsxs(g, { tone: "warning", title: r, children: [s || c || "image", ": ", r] }) : o ? t.jsx("img", { src: o, alt: s ?? c ?? "", loading: "lazy" }) : t.jsx(g, { children: s || c || "Loading image..." }) : t.jsx(B, { role: "meta", children: "[image]" });
}
function C({ markdown: n, client: s, repoId: l, rev: p, basePath: f, onNavigateRelative: a, className: o }) {
  return t.jsx("div", { className: o ? `dp-md ${o}` : "dp-md", children: t.jsx(y, { remarkPlugins: [R], rehypePlugins: [[k, U]], components: {
    input: ({ type: u, checked: r, disabled: e, ...i }) => u === "checkbox" ? t.jsx("input", { type: "checkbox", checked: !!r, disabled: e ?? !0, readOnly: !0, "aria-label": r ? "Completed checklist item" : "Incomplete checklist item", style: { marginRight: 6, verticalAlign: "middle" }, ...i }) : t.jsx("input", { type: u, disabled: e, ...i }),
    img: ({ src: u, alt: r }) => t.jsx(E, { src: u, alt: r, client: s, repoId: l, rev: p, basePath: f }),
    a: ({ href: u, children: r }) => {
      if (!u)
        return t.jsx("span", { children: r });
      const e = u.trim();
      if (/^javascript:/i.test(e) || /^data:/i.test(e) || /^vbscript:/i.test(e))
        return t.jsx("span", { children: r });
      if (e.startsWith("#"))
        return t.jsx("a", { href: e, children: r });
      if (/^(https?:|mailto:)/i.test(e))
        return t.jsx("a", { href: e, target: "_blank", rel: "noopener noreferrer", children: r });
      const i = b(f, e);
      return i && a ? t.jsx("a", { href: `#${encodeURIComponent(i)}`, onClick: (c) => {
        c.preventDefault(), a(i);
      }, children: r }) : t.jsx("span", { children: r });
    }
  }, children: n }) });
}
export {
  C as default
};
