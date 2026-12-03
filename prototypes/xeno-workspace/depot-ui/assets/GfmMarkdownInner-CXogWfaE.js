import { j as t, M as b, a as y, d as m, b as R, r as d } from "./markdown-gfm-DSRerS-E.js";
import { c as k } from "./browser-entry-Bb0Mu4Hj.js";
const M = 10 * 1024 * 1024, U = {
  ...m,
  protocols: {
    ...m.protocols,
    href: ["https", "http", "mailto"],
    src: ["https", "http"]
  },
  attributes: {
    ...m.attributes,
    "*": (m.attributes?.["*"] ?? []).filter((e) => e !== "style"),
    input: [
      ["type", "checkbox"],
      ["disabled", !0],
      ["checked", !0, !1]
    ]
  }
};
function x(e, i) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(i) || i.startsWith("//"))
    return null;
  const a = i.split("#")[0].split("?")[0];
  if (!a)
    return null;
  const f = e ? e.split("/").slice(0, -1) : [], c = a.startsWith("/") ? a.split("/").filter(Boolean) : [...f, ...a.split("/").filter(Boolean)], l = [];
  for (const o of c)
    if (!(o === "." || o === ""))
      if (o === "..") {
        if (l.length === 0)
          return null;
        l.pop();
      } else
        l.push(o);
  return l.join("/");
}
function v({ src: e, alt: i, client: a, repoId: f, rev: c, basePath: l }) {
  const [o, p] = d.useState(null), [n, r] = d.useState(null), s = d.useRef(null), u = d.useMemo(() => !e || /^https?:\/\//i.test(e) ? null : x(l, e), [e, l]);
  return d.useEffect(() => {
    let h = !1;
    if (s.current && (URL.revokeObjectURL(s.current), s.current = null), p(null), r(null), !(!u || !a || !f || !c))
      return (async () => {
        try {
          const g = await a.getBlobBytes(f, c, u);
          if (h)
            return;
          if (g.byteLength > M) {
            r("Image exceeds 10 MiB preview limit");
            return;
          }
          const j = k(g, u);
          if (!j) {
            r("Unsupported or unsafe image format");
            return;
          }
          s.current = j.url, p(j.url);
        } catch {
          h || r("Could not load repository image");
        }
      })(), () => {
        h = !0, s.current && (URL.revokeObjectURL(s.current), s.current = null);
      };
  }, [u, a, f, c]), e ? /^https?:\/\//i.test(e) ? t.jsx("img", { src: e, alt: i ?? "", loading: "lazy", referrerPolicy: "no-referrer" }) : n ? t.jsxs("span", { className: "dp-badge dp-badge-warn", title: n, children: [i || u || "image", ": ", n] }) : o ? t.jsx("img", { src: o, alt: i ?? u ?? "", loading: "lazy" }) : t.jsx("span", { className: "dp-badge", children: i || u || "Loading image..." }) : t.jsx("span", { className: "dp-muted", children: "[image]" });
}
function B({ markdown: e, client: i, repoId: a, rev: f, basePath: c, onNavigateRelative: l, className: o }) {
  return t.jsx("div", { className: o ? `dp-md ${o}` : "dp-md", children: t.jsx(b, { remarkPlugins: [R], rehypePlugins: [[y, U]], components: {
    img: ({ src: p, alt: n }) => t.jsx(v, { src: p, alt: n, client: i, repoId: a, rev: f, basePath: c }),
    a: ({ href: p, children: n }) => {
      if (!p)
        return t.jsx("span", { children: n });
      const r = p.trim();
      if (/^javascript:/i.test(r) || /^data:/i.test(r) || /^vbscript:/i.test(r))
        return t.jsx("span", { children: n });
      if (r.startsWith("#"))
        return t.jsx("a", { href: r, children: n });
      if (/^(https?:|mailto:)/i.test(r))
        return t.jsx("a", { href: r, target: "_blank", rel: "noopener noreferrer", children: n });
      const s = x(c, r);
      return s && l ? t.jsx("a", { href: `#${encodeURIComponent(s)}`, onClick: (u) => {
        u.preventDefault(), l(s);
      }, children: n }) : t.jsx("span", { children: n });
    }
  }, children: e }) });
}
export {
  B as default
};
