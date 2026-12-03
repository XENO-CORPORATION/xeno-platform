let N = class extends Error {
  constructor(e) {
    super(e), this.name = "ShikiError";
  }
};
function to(t) {
  return Dt(t);
}
function Dt(t) {
  return Array.isArray(t) ? no(t) : t instanceof RegExp ? t : typeof t == "object" ? ro(t) : t;
}
function no(t) {
  let e = [];
  for (let n = 0, r = t.length; n < r; n++)
    e[n] = Dt(t[n]);
  return e;
}
function ro(t) {
  let e = {};
  for (let n in t)
    e[n] = Dt(t[n]);
  return e;
}
function Xn(t, ...e) {
  return e.forEach((n) => {
    for (let r in n)
      t[r] = n[r];
  }), t;
}
function Kn(t) {
  const e = ~t.lastIndexOf("/") || ~t.lastIndexOf("\\");
  return e === 0 ? t : ~e === t.length - 1 ? Kn(t.substring(0, t.length - 1)) : t.substr(~e + 1);
}
var it = /\$(\d+)|\${(\d+):\/(downcase|upcase)}/g, Pe = class {
  static hasCaptures(t) {
    return t === null ? !1 : (it.lastIndex = 0, it.test(t));
  }
  static replaceCaptures(t, e, n) {
    return t.replace(it, (r, o, s, a) => {
      let l = n[parseInt(o || s, 10)];
      if (l) {
        let i = e.substring(l.start, l.end);
        for (; i[0] === "."; )
          i = i.substring(1);
        switch (a) {
          case "downcase":
            return i.toLowerCase();
          case "upcase":
            return i.toUpperCase();
          default:
            return i;
        }
      } else
        return r;
    });
  }
};
function Qn(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function Zn(t, e) {
  if (t === null && e === null)
    return 0;
  if (!t)
    return -1;
  if (!e)
    return 1;
  let n = t.length, r = e.length;
  if (n === r) {
    for (let o = 0; o < n; o++) {
      let s = Qn(t[o], e[o]);
      if (s !== 0)
        return s;
    }
    return 0;
  }
  return n - r;
}
function nn(t) {
  return !!(/^#[0-9a-f]{6}$/i.test(t) || /^#[0-9a-f]{8}$/i.test(t) || /^#[0-9a-f]{3}$/i.test(t) || /^#[0-9a-f]{4}$/i.test(t));
}
function Yn(t) {
  return t.replace(/[\-\\\{\}\*\+\?\|\^\$\.\,\[\]\(\)\#\s]/g, "\\$&");
}
var Jn = class {
  constructor(t) {
    this.fn = t;
  }
  fn;
  cache = /* @__PURE__ */ new Map();
  get(t) {
    if (this.cache.has(t))
      return this.cache.get(t);
    const e = this.fn(t);
    return this.cache.set(t, e), e;
  }
}, je = class {
  constructor(t, e, n) {
    this._colorMap = t, this._defaults = e, this._root = n;
  }
  _colorMap;
  _defaults;
  _root;
  static createFromRawTheme(t, e) {
    return this.createFromParsedTheme(ao(t), e);
  }
  static createFromParsedTheme(t, e) {
    return lo(t, e);
  }
  _cachedMatchRoot = new Jn(
    (t) => this._root.match(t)
  );
  getColorMap() {
    return this._colorMap.getColorMap();
  }
  getDefaults() {
    return this._defaults;
  }
  match(t) {
    if (t === null)
      return this._defaults;
    const e = t.scopeName, r = this._cachedMatchRoot.get(e).find(
      (o) => oo(t.parent, o.parentScopes)
    );
    return r ? new er(
      r.fontStyle,
      r.foreground,
      r.background
    ) : null;
  }
}, lt = class Ge {
  constructor(e, n) {
    this.parent = e, this.scopeName = n;
  }
  parent;
  scopeName;
  static push(e, n) {
    for (const r of n)
      e = new Ge(e, r);
    return e;
  }
  static from(...e) {
    let n = null;
    for (let r = 0; r < e.length; r++)
      n = new Ge(n, e[r]);
    return n;
  }
  push(e) {
    return new Ge(this, e);
  }
  getSegments() {
    let e = this;
    const n = [];
    for (; e; )
      n.push(e.scopeName), e = e.parent;
    return n.reverse(), n;
  }
  toString() {
    return this.getSegments().join(" ");
  }
  extends(e) {
    return this === e ? !0 : this.parent === null ? !1 : this.parent.extends(e);
  }
  getExtensionIfDefined(e) {
    const n = [];
    let r = this;
    for (; r && r !== e; )
      n.push(r.scopeName), r = r.parent;
    return r === e ? n.reverse() : void 0;
  }
};
function oo(t, e) {
  if (e.length === 0)
    return !0;
  for (let n = 0; n < e.length; n++) {
    let r = e[n], o = !1;
    if (r === ">") {
      if (n === e.length - 1)
        return !1;
      r = e[++n], o = !0;
    }
    for (; t && !so(t.scopeName, r); ) {
      if (o)
        return !1;
      t = t.parent;
    }
    if (!t)
      return !1;
    t = t.parent;
  }
  return !0;
}
function so(t, e) {
  return e === t || t.startsWith(e) && t[e.length] === ".";
}
var er = class {
  constructor(t, e, n) {
    this.fontStyle = t, this.foregroundId = e, this.backgroundId = n;
  }
  fontStyle;
  foregroundId;
  backgroundId;
};
function ao(t) {
  if (!t)
    return [];
  if (!t.settings || !Array.isArray(t.settings))
    return [];
  let e = t.settings, n = [], r = 0;
  for (let o = 0, s = e.length; o < s; o++) {
    let a = e[o];
    if (!a.settings)
      continue;
    let l;
    if (typeof a.scope == "string") {
      let d = a.scope;
      d = d.replace(/^[,]+/, ""), d = d.replace(/[,]+$/, ""), l = d.split(",");
    } else Array.isArray(a.scope) ? l = a.scope : l = [""];
    let i = -1;
    if (typeof a.settings.fontStyle == "string") {
      i = 0;
      let d = a.settings.fontStyle.split(" ");
      for (let f = 0, p = d.length; f < p; f++)
        switch (d[f]) {
          case "italic":
            i = i | 1;
            break;
          case "bold":
            i = i | 2;
            break;
          case "underline":
            i = i | 4;
            break;
          case "strikethrough":
            i = i | 8;
            break;
        }
    }
    let c = null;
    typeof a.settings.foreground == "string" && nn(a.settings.foreground) && (c = a.settings.foreground);
    let u = null;
    typeof a.settings.background == "string" && nn(a.settings.background) && (u = a.settings.background);
    for (let d = 0, f = l.length; d < f; d++) {
      let h = l[d].trim().split(" "), b = h[h.length - 1], w = null;
      h.length > 1 && (w = h.slice(0, h.length - 1), w.reverse()), n[r++] = new io(
        b,
        w,
        o,
        i,
        c,
        u
      );
    }
  }
  return n;
}
var io = class {
  constructor(t, e, n, r, o, s) {
    this.scope = t, this.parentScopes = e, this.index = n, this.fontStyle = r, this.foreground = o, this.background = s;
  }
  scope;
  parentScopes;
  index;
  fontStyle;
  foreground;
  background;
}, P = /* @__PURE__ */ ((t) => (t[t.NotSet = -1] = "NotSet", t[t.None = 0] = "None", t[t.Italic = 1] = "Italic", t[t.Bold = 2] = "Bold", t[t.Underline = 4] = "Underline", t[t.Strikethrough = 8] = "Strikethrough", t))(P || {});
function lo(t, e) {
  t.sort((i, c) => {
    let u = Qn(i.scope, c.scope);
    return u !== 0 || (u = Zn(i.parentScopes, c.parentScopes), u !== 0) ? u : i.index - c.index;
  });
  let n = 0, r = "#000000", o = "#ffffff";
  for (; t.length >= 1 && t[0].scope === ""; ) {
    let i = t.shift();
    i.fontStyle !== -1 && (n = i.fontStyle), i.foreground !== null && (r = i.foreground), i.background !== null && (o = i.background);
  }
  let s = new co(e), a = new er(n, s.getId(r), s.getId(o)), l = new fo(new _t(0, null, -1, 0, 0), []);
  for (let i = 0, c = t.length; i < c; i++) {
    let u = t[i];
    l.insert(0, u.scope, u.parentScopes, u.fontStyle, s.getId(u.foreground), s.getId(u.background));
  }
  return new je(s, a, l);
}
var co = class {
  _isFrozen;
  _lastColorId;
  _id2color;
  _color2id;
  constructor(t) {
    if (this._lastColorId = 0, this._id2color = [], this._color2id = /* @__PURE__ */ Object.create(null), Array.isArray(t)) {
      this._isFrozen = !0;
      for (let e = 0, n = t.length; e < n; e++)
        this._color2id[t[e]] = e, this._id2color[e] = t[e];
    } else
      this._isFrozen = !1;
  }
  getId(t) {
    if (t === null)
      return 0;
    t = t.toUpperCase();
    let e = this._color2id[t];
    if (e)
      return e;
    if (this._isFrozen)
      throw new Error(`Missing color in color map - ${t}`);
    return e = ++this._lastColorId, this._color2id[t] = e, this._id2color[e] = t, e;
  }
  getColorMap() {
    return this._id2color.slice(0);
  }
}, uo = Object.freeze([]), _t = class tr {
  scopeDepth;
  parentScopes;
  fontStyle;
  foreground;
  background;
  constructor(e, n, r, o, s) {
    this.scopeDepth = e, this.parentScopes = n || uo, this.fontStyle = r, this.foreground = o, this.background = s;
  }
  clone() {
    return new tr(this.scopeDepth, this.parentScopes, this.fontStyle, this.foreground, this.background);
  }
  static cloneArr(e) {
    let n = [];
    for (let r = 0, o = e.length; r < o; r++)
      n[r] = e[r].clone();
    return n;
  }
  acceptOverwrite(e, n, r, o) {
    this.scopeDepth > e ? console.log("how did this happen?") : this.scopeDepth = e, n !== -1 && (this.fontStyle = n), r !== 0 && (this.foreground = r), o !== 0 && (this.background = o);
  }
}, fo = class St {
  constructor(e, n = [], r = {}) {
    this._mainRule = e, this._children = r, this._rulesWithParentScopes = n;
  }
  _mainRule;
  _children;
  _rulesWithParentScopes;
  static _cmpBySpecificity(e, n) {
    if (e.scopeDepth !== n.scopeDepth)
      return n.scopeDepth - e.scopeDepth;
    let r = 0, o = 0;
    for (; e.parentScopes[r] === ">" && r++, n.parentScopes[o] === ">" && o++, !(r >= e.parentScopes.length || o >= n.parentScopes.length); ) {
      const s = n.parentScopes[o].length - e.parentScopes[r].length;
      if (s !== 0)
        return s;
      r++, o++;
    }
    return n.parentScopes.length - e.parentScopes.length;
  }
  match(e) {
    if (e !== "") {
      let r = e.indexOf("."), o, s;
      if (r === -1 ? (o = e, s = "") : (o = e.substring(0, r), s = e.substring(r + 1)), this._children.hasOwnProperty(o))
        return this._children[o].match(s);
    }
    const n = this._rulesWithParentScopes.concat(this._mainRule);
    return n.sort(St._cmpBySpecificity), n;
  }
  insert(e, n, r, o, s, a) {
    if (n === "") {
      this._doInsertHere(e, r, o, s, a);
      return;
    }
    let l = n.indexOf("."), i, c;
    l === -1 ? (i = n, c = "") : (i = n.substring(0, l), c = n.substring(l + 1));
    let u;
    this._children.hasOwnProperty(i) ? u = this._children[i] : (u = new St(this._mainRule.clone(), _t.cloneArr(this._rulesWithParentScopes)), this._children[i] = u), u.insert(e + 1, c, r, o, s, a);
  }
  _doInsertHere(e, n, r, o, s) {
    if (n === null) {
      this._mainRule.acceptOverwrite(e, r, o, s);
      return;
    }
    for (let a = 0, l = this._rulesWithParentScopes.length; a < l; a++) {
      let i = this._rulesWithParentScopes[a];
      if (Zn(i.parentScopes, n) === 0) {
        i.acceptOverwrite(e, r, o, s);
        return;
      }
    }
    r === -1 && (r = this._mainRule.fontStyle), o === 0 && (o = this._mainRule.foreground), s === 0 && (s = this._mainRule.background), this._rulesWithParentScopes.push(new _t(e, n, r, o, s));
  }
}, pe = class O {
  static toBinaryStr(e) {
    return e.toString(2).padStart(32, "0");
  }
  static print(e) {
    const n = O.getLanguageId(e), r = O.getTokenType(e), o = O.getFontStyle(e), s = O.getForeground(e), a = O.getBackground(e);
    console.log({
      languageId: n,
      tokenType: r,
      fontStyle: o,
      foreground: s,
      background: a
    });
  }
  static getLanguageId(e) {
    return (e & 255) >>> 0;
  }
  static getTokenType(e) {
    return (e & 768) >>> 8;
  }
  static containsBalancedBrackets(e) {
    return (e & 1024) !== 0;
  }
  static getFontStyle(e) {
    return (e & 30720) >>> 11;
  }
  static getForeground(e) {
    return (e & 16744448) >>> 15;
  }
  static getBackground(e) {
    return (e & 4278190080) >>> 24;
  }
  /**
   * Updates the fields in `metadata`.
   * A value of `0`, `NotSet` or `null` indicates that the corresponding field should be left as is.
   */
  static set(e, n, r, o, s, a, l) {
    let i = O.getLanguageId(e), c = O.getTokenType(e), u = O.containsBalancedBrackets(e) ? 1 : 0, d = O.getFontStyle(e), f = O.getForeground(e), p = O.getBackground(e);
    return n !== 0 && (i = n), r !== 8 && (c = r), o !== null && (u = o ? 1 : 0), s !== -1 && (d = s), a !== 0 && (f = a), l !== 0 && (p = l), (i << 0 | c << 8 | u << 10 | d << 11 | f << 15 | p << 24) >>> 0;
  }
};
function He(t, e) {
  const n = [], r = ho(t);
  let o = r.next();
  for (; o !== null; ) {
    let i = 0;
    if (o.length === 2 && o.charAt(1) === ":") {
      switch (o.charAt(0)) {
        case "R":
          i = 1;
          break;
        case "L":
          i = -1;
          break;
        default:
          console.log(`Unknown priority ${o} in scope selector`);
      }
      o = r.next();
    }
    let c = a();
    if (n.push({ matcher: c, priority: i }), o !== ",")
      break;
    o = r.next();
  }
  return n;
  function s() {
    if (o === "-") {
      o = r.next();
      const i = s();
      return (c) => !!i && !i(c);
    }
    if (o === "(") {
      o = r.next();
      const i = l();
      return o === ")" && (o = r.next()), i;
    }
    if (rn(o)) {
      const i = [];
      do
        i.push(o), o = r.next();
      while (rn(o));
      return (c) => e(i, c);
    }
    return null;
  }
  function a() {
    const i = [];
    let c = s();
    for (; c; )
      i.push(c), c = s();
    return (u) => i.every((d) => d(u));
  }
  function l() {
    const i = [];
    let c = a();
    for (; c && (i.push(c), o === "|" || o === ","); ) {
      do
        o = r.next();
      while (o === "|" || o === ",");
      c = a();
    }
    return (u) => i.some((d) => d(u));
  }
}
function rn(t) {
  return !!t && !!t.match(/[\w\.:]+/);
}
function ho(t) {
  let e = /([LR]:|[\w\.:][\w\.:\-]*|[\,\|\-\(\)])/g, n = e.exec(t);
  return {
    next: () => {
      if (!n)
        return null;
      const r = n[0];
      return n = e.exec(t), r;
    }
  };
}
function nr(t) {
  typeof t.dispose == "function" && t.dispose();
}
var ve = class {
  constructor(t) {
    this.scopeName = t;
  }
  scopeName;
  toKey() {
    return this.scopeName;
  }
}, po = class {
  constructor(t, e) {
    this.scopeName = t, this.ruleName = e;
  }
  scopeName;
  ruleName;
  toKey() {
    return `${this.scopeName}#${this.ruleName}`;
  }
}, go = class {
  _references = [];
  _seenReferenceKeys = /* @__PURE__ */ new Set();
  get references() {
    return this._references;
  }
  visitedRule = /* @__PURE__ */ new Set();
  add(t) {
    const e = t.toKey();
    this._seenReferenceKeys.has(e) || (this._seenReferenceKeys.add(e), this._references.push(t));
  }
}, mo = class {
  constructor(t, e) {
    this.repo = t, this.initialScopeName = e, this.seenFullScopeRequests.add(this.initialScopeName), this.Q = [new ve(this.initialScopeName)];
  }
  repo;
  initialScopeName;
  seenFullScopeRequests = /* @__PURE__ */ new Set();
  seenPartialScopeRequests = /* @__PURE__ */ new Set();
  Q;
  processQueue() {
    const t = this.Q;
    this.Q = [];
    const e = new go();
    for (const n of t)
      bo(n, this.initialScopeName, this.repo, e);
    for (const n of e.references)
      if (n instanceof ve) {
        if (this.seenFullScopeRequests.has(n.scopeName))
          continue;
        this.seenFullScopeRequests.add(n.scopeName), this.Q.push(n);
      } else {
        if (this.seenFullScopeRequests.has(n.scopeName) || this.seenPartialScopeRequests.has(n.toKey()))
          continue;
        this.seenPartialScopeRequests.add(n.toKey()), this.Q.push(n);
      }
  }
};
function bo(t, e, n, r) {
  const o = n.lookup(t.scopeName);
  if (!o) {
    if (t.scopeName === e)
      throw new Error(`No grammar provided for <${e}>`);
    return;
  }
  const s = n.lookup(e);
  t instanceof ve ? De({ baseGrammar: s, selfGrammar: o }, r) : vt(
    t.ruleName,
    { baseGrammar: s, selfGrammar: o, repository: o.repository },
    r
  );
  const a = n.injections(t.scopeName);
  if (a)
    for (const l of a)
      r.add(new ve(l));
}
function vt(t, e, n) {
  if (e.repository && e.repository[t]) {
    const r = e.repository[t];
    We([r], e, n);
  }
}
function De(t, e) {
  t.selfGrammar.patterns && Array.isArray(t.selfGrammar.patterns) && We(
    t.selfGrammar.patterns,
    { ...t, repository: t.selfGrammar.repository },
    e
  ), t.selfGrammar.injections && We(
    Object.values(t.selfGrammar.injections),
    { ...t, repository: t.selfGrammar.repository },
    e
  );
}
function We(t, e, n) {
  for (const r of t) {
    if (n.visitedRule.has(r))
      continue;
    n.visitedRule.add(r);
    const o = r.repository ? Xn({}, e.repository, r.repository) : e.repository;
    Array.isArray(r.patterns) && We(r.patterns, { ...e, repository: o }, n);
    const s = r.include;
    if (!s)
      continue;
    const a = rr(s);
    switch (a.kind) {
      case 0:
        De({ ...e, selfGrammar: e.baseGrammar }, n);
        break;
      case 1:
        De(e, n);
        break;
      case 2:
        vt(a.ruleName, { ...e, repository: o }, n);
        break;
      case 3:
      case 4:
        const l = a.scopeName === e.selfGrammar.scopeName ? e.selfGrammar : a.scopeName === e.baseGrammar.scopeName ? e.baseGrammar : void 0;
        if (l) {
          const i = { baseGrammar: e.baseGrammar, selfGrammar: l, repository: o };
          a.kind === 4 ? vt(a.ruleName, i, n) : De(i, n);
        } else
          a.kind === 4 ? n.add(new po(a.scopeName, a.ruleName)) : n.add(new ve(a.scopeName));
        break;
    }
  }
}
var yo = class {
  kind = 0;
}, wo = class {
  kind = 1;
}, Co = class {
  constructor(t) {
    this.ruleName = t;
  }
  ruleName;
  kind = 2;
}, ko = class {
  constructor(t) {
    this.scopeName = t;
  }
  scopeName;
  kind = 3;
}, _o = class {
  constructor(t, e) {
    this.scopeName = t, this.ruleName = e;
  }
  scopeName;
  ruleName;
  kind = 4;
};
function rr(t) {
  if (t === "$base")
    return new yo();
  if (t === "$self")
    return new wo();
  const e = t.indexOf("#");
  if (e === -1)
    return new ko(t);
  if (e === 0)
    return new Co(t.substring(1));
  {
    const n = t.substring(0, e), r = t.substring(e + 1);
    return new _o(n, r);
  }
}
var So = /\\(\d+)/, on = /\\(\d+)/g, vo = -1, or = -2;
var Re = class {
  $location;
  id;
  _nameIsCapturing;
  _name;
  _contentNameIsCapturing;
  _contentName;
  constructor(t, e, n, r) {
    this.$location = t, this.id = e, this._name = n || null, this._nameIsCapturing = Pe.hasCaptures(this._name), this._contentName = r || null, this._contentNameIsCapturing = Pe.hasCaptures(this._contentName);
  }
  get debugName() {
    const t = this.$location ? `${Kn(this.$location.filename)}:${this.$location.line}` : "unknown";
    return `${this.constructor.name}#${this.id} @ ${t}`;
  }
  getName(t, e) {
    return !this._nameIsCapturing || this._name === null || t === null || e === null ? this._name : Pe.replaceCaptures(this._name, t, e);
  }
  getContentName(t, e) {
    return !this._contentNameIsCapturing || this._contentName === null ? this._contentName : Pe.replaceCaptures(this._contentName, t, e);
  }
}, xo = class extends Re {
  retokenizeCapturedWithRuleId;
  constructor(t, e, n, r, o) {
    super(t, e, n, r), this.retokenizeCapturedWithRuleId = o;
  }
  dispose() {
  }
  collectPatterns(t, e) {
    throw new Error("Not supported!");
  }
  compile(t, e) {
    throw new Error("Not supported!");
  }
  compileAG(t, e, n, r) {
    throw new Error("Not supported!");
  }
}, Io = class extends Re {
  _match;
  captures;
  _cachedCompiledPatterns;
  constructor(t, e, n, r, o) {
    super(t, e, n, null), this._match = new xe(r, this.id), this.captures = o, this._cachedCompiledPatterns = null;
  }
  dispose() {
    this._cachedCompiledPatterns && (this._cachedCompiledPatterns.dispose(), this._cachedCompiledPatterns = null);
  }
  get debugMatchRegExp() {
    return `${this._match.source}`;
  }
  collectPatterns(t, e) {
    e.push(this._match);
  }
  compile(t, e) {
    return this._getCachedCompiledPatterns(t).compile(t);
  }
  compileAG(t, e, n, r) {
    return this._getCachedCompiledPatterns(t).compileAG(t, n, r);
  }
  _getCachedCompiledPatterns(t) {
    return this._cachedCompiledPatterns || (this._cachedCompiledPatterns = new Ie(), this.collectPatterns(t, this._cachedCompiledPatterns)), this._cachedCompiledPatterns;
  }
}, sn = class extends Re {
  hasMissingPatterns;
  patterns;
  _cachedCompiledPatterns;
  constructor(t, e, n, r, o) {
    super(t, e, n, r), this.patterns = o.patterns, this.hasMissingPatterns = o.hasMissingPatterns, this._cachedCompiledPatterns = null;
  }
  dispose() {
    this._cachedCompiledPatterns && (this._cachedCompiledPatterns.dispose(), this._cachedCompiledPatterns = null);
  }
  collectPatterns(t, e) {
    for (const n of this.patterns)
      t.getRule(n).collectPatterns(t, e);
  }
  compile(t, e) {
    return this._getCachedCompiledPatterns(t).compile(t);
  }
  compileAG(t, e, n, r) {
    return this._getCachedCompiledPatterns(t).compileAG(t, n, r);
  }
  _getCachedCompiledPatterns(t) {
    return this._cachedCompiledPatterns || (this._cachedCompiledPatterns = new Ie(), this.collectPatterns(t, this._cachedCompiledPatterns)), this._cachedCompiledPatterns;
  }
}, xt = class extends Re {
  _begin;
  beginCaptures;
  _end;
  endHasBackReferences;
  endCaptures;
  applyEndPatternLast;
  hasMissingPatterns;
  patterns;
  _cachedCompiledPatterns;
  constructor(t, e, n, r, o, s, a, l, i, c) {
    super(t, e, n, r), this._begin = new xe(o, this.id), this.beginCaptures = s, this._end = new xe(a || "￿", -1), this.endHasBackReferences = this._end.hasBackReferences, this.endCaptures = l, this.applyEndPatternLast = i || !1, this.patterns = c.patterns, this.hasMissingPatterns = c.hasMissingPatterns, this._cachedCompiledPatterns = null;
  }
  dispose() {
    this._cachedCompiledPatterns && (this._cachedCompiledPatterns.dispose(), this._cachedCompiledPatterns = null);
  }
  get debugBeginRegExp() {
    return `${this._begin.source}`;
  }
  get debugEndRegExp() {
    return `${this._end.source}`;
  }
  getEndWithResolvedBackReferences(t, e) {
    return this._end.resolveBackReferences(t, e);
  }
  collectPatterns(t, e) {
    e.push(this._begin);
  }
  compile(t, e) {
    return this._getCachedCompiledPatterns(t, e).compile(t);
  }
  compileAG(t, e, n, r) {
    return this._getCachedCompiledPatterns(t, e).compileAG(t, n, r);
  }
  _getCachedCompiledPatterns(t, e) {
    if (!this._cachedCompiledPatterns) {
      this._cachedCompiledPatterns = new Ie();
      for (const n of this.patterns)
        t.getRule(n).collectPatterns(t, this._cachedCompiledPatterns);
      this.applyEndPatternLast ? this._cachedCompiledPatterns.push(this._end.hasBackReferences ? this._end.clone() : this._end) : this._cachedCompiledPatterns.unshift(this._end.hasBackReferences ? this._end.clone() : this._end);
    }
    return this._end.hasBackReferences && (this.applyEndPatternLast ? this._cachedCompiledPatterns.setSource(this._cachedCompiledPatterns.length() - 1, e) : this._cachedCompiledPatterns.setSource(0, e)), this._cachedCompiledPatterns;
  }
}, ze = class extends Re {
  _begin;
  beginCaptures;
  whileCaptures;
  _while;
  whileHasBackReferences;
  hasMissingPatterns;
  patterns;
  _cachedCompiledPatterns;
  _cachedCompiledWhilePatterns;
  constructor(t, e, n, r, o, s, a, l, i) {
    super(t, e, n, r), this._begin = new xe(o, this.id), this.beginCaptures = s, this.whileCaptures = l, this._while = new xe(a, or), this.whileHasBackReferences = this._while.hasBackReferences, this.patterns = i.patterns, this.hasMissingPatterns = i.hasMissingPatterns, this._cachedCompiledPatterns = null, this._cachedCompiledWhilePatterns = null;
  }
  dispose() {
    this._cachedCompiledPatterns && (this._cachedCompiledPatterns.dispose(), this._cachedCompiledPatterns = null), this._cachedCompiledWhilePatterns && (this._cachedCompiledWhilePatterns.dispose(), this._cachedCompiledWhilePatterns = null);
  }
  get debugBeginRegExp() {
    return `${this._begin.source}`;
  }
  get debugWhileRegExp() {
    return `${this._while.source}`;
  }
  getWhileWithResolvedBackReferences(t, e) {
    return this._while.resolveBackReferences(t, e);
  }
  collectPatterns(t, e) {
    e.push(this._begin);
  }
  compile(t, e) {
    return this._getCachedCompiledPatterns(t).compile(t);
  }
  compileAG(t, e, n, r) {
    return this._getCachedCompiledPatterns(t).compileAG(t, n, r);
  }
  _getCachedCompiledPatterns(t) {
    if (!this._cachedCompiledPatterns) {
      this._cachedCompiledPatterns = new Ie();
      for (const e of this.patterns)
        t.getRule(e).collectPatterns(t, this._cachedCompiledPatterns);
    }
    return this._cachedCompiledPatterns;
  }
  compileWhile(t, e) {
    return this._getCachedCompiledWhilePatterns(t, e).compile(t);
  }
  compileWhileAG(t, e, n, r) {
    return this._getCachedCompiledWhilePatterns(t, e).compileAG(t, n, r);
  }
  _getCachedCompiledWhilePatterns(t, e) {
    return this._cachedCompiledWhilePatterns || (this._cachedCompiledWhilePatterns = new Ie(), this._cachedCompiledWhilePatterns.push(this._while.hasBackReferences ? this._while.clone() : this._while)), this._while.hasBackReferences && this._cachedCompiledWhilePatterns.setSource(0, e || "￿"), this._cachedCompiledWhilePatterns;
  }
}, sr = class $ {
  static createCaptureRule(e, n, r, o, s) {
    return e.registerRule((a) => new xo(n, a, r, o, s));
  }
  static getCompiledRuleId(e, n, r) {
    return e.id || n.registerRule((o) => {
      if (e.id = o, e.match)
        return new Io(
          e.$vscodeTextmateLocation,
          e.id,
          e.name,
          e.match,
          $._compileCaptures(e.captures, n, r)
        );
      if (typeof e.begin > "u") {
        e.repository && (r = Xn({}, r, e.repository));
        let s = e.patterns;
        return typeof s > "u" && e.include && (s = [{ include: e.include }]), new sn(
          e.$vscodeTextmateLocation,
          e.id,
          e.name,
          e.contentName,
          $._compilePatterns(s, n, r)
        );
      }
      return e.while ? new ze(
        e.$vscodeTextmateLocation,
        e.id,
        e.name,
        e.contentName,
        e.begin,
        $._compileCaptures(e.beginCaptures || e.captures, n, r),
        e.while,
        $._compileCaptures(e.whileCaptures || e.captures, n, r),
        $._compilePatterns(e.patterns, n, r)
      ) : new xt(
        e.$vscodeTextmateLocation,
        e.id,
        e.name,
        e.contentName,
        e.begin,
        $._compileCaptures(e.beginCaptures || e.captures, n, r),
        e.end,
        $._compileCaptures(e.endCaptures || e.captures, n, r),
        e.applyEndPatternLast,
        $._compilePatterns(e.patterns, n, r)
      );
    }), e.id;
  }
  static _compileCaptures(e, n, r) {
    let o = [];
    if (e) {
      let s = 0;
      for (const a in e) {
        if (a === "$vscodeTextmateLocation")
          continue;
        const l = parseInt(a, 10);
        l > s && (s = l);
      }
      for (let a = 0; a <= s; a++)
        o[a] = null;
      for (const a in e) {
        if (a === "$vscodeTextmateLocation")
          continue;
        const l = parseInt(a, 10);
        let i = 0;
        e[a].patterns && (i = $.getCompiledRuleId(e[a], n, r)), o[l] = $.createCaptureRule(n, e[a].$vscodeTextmateLocation, e[a].name, e[a].contentName, i);
      }
    }
    return o;
  }
  static _compilePatterns(e, n, r) {
    let o = [];
    if (e)
      for (let s = 0, a = e.length; s < a; s++) {
        const l = e[s];
        let i = -1;
        if (l.include) {
          const c = rr(l.include);
          switch (c.kind) {
            case 0:
            case 1:
              i = $.getCompiledRuleId(r[l.include], n, r);
              break;
            case 2:
              let u = r[c.ruleName];
              u && (i = $.getCompiledRuleId(u, n, r));
              break;
            case 3:
            case 4:
              const d = c.scopeName, f = c.kind === 4 ? c.ruleName : null, p = n.getExternalGrammar(d, r);
              if (p)
                if (f) {
                  let h = p.repository[f];
                  h && (i = $.getCompiledRuleId(h, n, p.repository));
                } else
                  i = $.getCompiledRuleId(p.repository.$self, n, p.repository);
              break;
          }
        } else
          i = $.getCompiledRuleId(l, n, r);
        if (i !== -1) {
          const c = n.getRule(i);
          let u = !1;
          if ((c instanceof sn || c instanceof xt || c instanceof ze) && c.hasMissingPatterns && c.patterns.length === 0 && (u = !0), u)
            continue;
          o.push(i);
        }
      }
    return {
      patterns: o,
      hasMissingPatterns: (e ? e.length : 0) !== o.length
    };
  }
}, xe = class ar {
  source;
  ruleId;
  hasAnchor;
  hasBackReferences;
  _anchorCache;
  constructor(e, n) {
    if (e && typeof e == "string") {
      const r = e.length;
      let o = 0, s = [], a = !1;
      for (let l = 0; l < r; l++)
        if (e.charAt(l) === "\\" && l + 1 < r) {
          const c = e.charAt(l + 1);
          c === "z" ? (s.push(e.substring(o, l)), s.push("$(?!\\n)(?<!\\n)"), o = l + 2) : (c === "A" || c === "G") && (a = !0), l++;
        }
      this.hasAnchor = a, o === 0 ? this.source = e : (s.push(e.substring(o, r)), this.source = s.join(""));
    } else
      this.hasAnchor = !1, this.source = e;
    this.hasAnchor ? this._anchorCache = this._buildAnchorCache() : this._anchorCache = null, this.ruleId = n, typeof this.source == "string" ? this.hasBackReferences = So.test(this.source) : this.hasBackReferences = !1;
  }
  clone() {
    return new ar(this.source, this.ruleId);
  }
  setSource(e) {
    this.source !== e && (this.source = e, this.hasAnchor && (this._anchorCache = this._buildAnchorCache()));
  }
  resolveBackReferences(e, n) {
    if (typeof this.source != "string")
      throw new Error("This method should only be called if the source is a string");
    let r = n.map((o) => e.substring(o.start, o.end));
    return on.lastIndex = 0, this.source.replace(on, (o, s) => Yn(r[parseInt(s, 10)] || ""));
  }
  _buildAnchorCache() {
    if (typeof this.source != "string")
      throw new Error("This method should only be called if the source is a string");
    let e = [], n = [], r = [], o = [], s, a, l, i;
    for (s = 0, a = this.source.length; s < a; s++)
      l = this.source.charAt(s), e[s] = l, n[s] = l, r[s] = l, o[s] = l, l === "\\" && s + 1 < a && (i = this.source.charAt(s + 1), i === "A" ? (e[s + 1] = "￿", n[s + 1] = "￿", r[s + 1] = "A", o[s + 1] = "A") : i === "G" ? (e[s + 1] = "￿", n[s + 1] = "G", r[s + 1] = "￿", o[s + 1] = "G") : (e[s + 1] = i, n[s + 1] = i, r[s + 1] = i, o[s + 1] = i), s++);
    return {
      A0_G0: e.join(""),
      A0_G1: n.join(""),
      A1_G0: r.join(""),
      A1_G1: o.join("")
    };
  }
  resolveAnchors(e, n) {
    return !this.hasAnchor || !this._anchorCache || typeof this.source != "string" ? this.source : e ? n ? this._anchorCache.A1_G1 : this._anchorCache.A1_G0 : n ? this._anchorCache.A0_G1 : this._anchorCache.A0_G0;
  }
}, Ie = class {
  _items;
  _hasAnchors;
  _cached;
  _anchorCache;
  constructor() {
    this._items = [], this._hasAnchors = !1, this._cached = null, this._anchorCache = {
      A0_G0: null,
      A0_G1: null,
      A1_G0: null,
      A1_G1: null
    };
  }
  dispose() {
    this._disposeCaches();
  }
  _disposeCaches() {
    this._cached && (this._cached.dispose(), this._cached = null), this._anchorCache.A0_G0 && (this._anchorCache.A0_G0.dispose(), this._anchorCache.A0_G0 = null), this._anchorCache.A0_G1 && (this._anchorCache.A0_G1.dispose(), this._anchorCache.A0_G1 = null), this._anchorCache.A1_G0 && (this._anchorCache.A1_G0.dispose(), this._anchorCache.A1_G0 = null), this._anchorCache.A1_G1 && (this._anchorCache.A1_G1.dispose(), this._anchorCache.A1_G1 = null);
  }
  push(t) {
    this._items.push(t), this._hasAnchors = this._hasAnchors || t.hasAnchor;
  }
  unshift(t) {
    this._items.unshift(t), this._hasAnchors = this._hasAnchors || t.hasAnchor;
  }
  length() {
    return this._items.length;
  }
  setSource(t, e) {
    this._items[t].source !== e && (this._disposeCaches(), this._items[t].setSource(e));
  }
  compile(t) {
    if (!this._cached) {
      let e = this._items.map((n) => n.source);
      this._cached = new an(t, e, this._items.map((n) => n.ruleId));
    }
    return this._cached;
  }
  compileAG(t, e, n) {
    return this._hasAnchors ? e ? n ? (this._anchorCache.A1_G1 || (this._anchorCache.A1_G1 = this._resolveAnchors(t, e, n)), this._anchorCache.A1_G1) : (this._anchorCache.A1_G0 || (this._anchorCache.A1_G0 = this._resolveAnchors(t, e, n)), this._anchorCache.A1_G0) : n ? (this._anchorCache.A0_G1 || (this._anchorCache.A0_G1 = this._resolveAnchors(t, e, n)), this._anchorCache.A0_G1) : (this._anchorCache.A0_G0 || (this._anchorCache.A0_G0 = this._resolveAnchors(t, e, n)), this._anchorCache.A0_G0) : this.compile(t);
  }
  _resolveAnchors(t, e, n) {
    let r = this._items.map((o) => o.resolveAnchors(e, n));
    return new an(t, r, this._items.map((o) => o.ruleId));
  }
}, an = class {
  constructor(t, e, n) {
    this.regExps = e, this.rules = n, this.scanner = t.createOnigScanner(e);
  }
  regExps;
  rules;
  scanner;
  dispose() {
    typeof this.scanner.dispose == "function" && this.scanner.dispose();
  }
  toString() {
    const t = [];
    for (let e = 0, n = this.rules.length; e < n; e++)
      t.push("   - " + this.rules[e] + ": " + this.regExps[e]);
    return t.join(`
`);
  }
  findNextMatchSync(t, e, n) {
    const r = this.scanner.findNextMatchSync(t, e, n);
    return r ? {
      ruleId: this.rules[r.index],
      captureIndices: r.captureIndices
    } : null;
  }
}, ct = class {
  constructor(t, e) {
    this.languageId = t, this.tokenType = e;
  }
  languageId;
  tokenType;
}, Eo = class It {
  _defaultAttributes;
  _embeddedLanguagesMatcher;
  constructor(e, n) {
    this._defaultAttributes = new ct(
      e,
      8
      /* NotSet */
    ), this._embeddedLanguagesMatcher = new Ao(Object.entries(n || {}));
  }
  getDefaultAttributes() {
    return this._defaultAttributes;
  }
  getBasicScopeAttributes(e) {
    return e === null ? It._NULL_SCOPE_METADATA : this._getBasicScopeAttributes.get(e);
  }
  static _NULL_SCOPE_METADATA = new ct(0, 0);
  _getBasicScopeAttributes = new Jn((e) => {
    const n = this._scopeToLanguage(e), r = this._toStandardTokenType(e);
    return new ct(n, r);
  });
  /**
   * Given a produced TM scope, return the language that token describes or null if unknown.
   * e.g. source.html => html, source.css.embedded.html => css, punctuation.definition.tag.html => null
   */
  _scopeToLanguage(e) {
    return this._embeddedLanguagesMatcher.match(e) || 0;
  }
  _toStandardTokenType(e) {
    const n = e.match(It.STANDARD_TOKEN_TYPE_REGEXP);
    if (!n)
      return 8;
    switch (n[1]) {
      case "comment":
        return 1;
      case "string":
        return 2;
      case "regex":
        return 3;
      case "meta.embedded":
        return 0;
    }
    throw new Error("Unexpected match for standard token type!");
  }
  static STANDARD_TOKEN_TYPE_REGEXP = /\b(comment|string|regex|meta\.embedded)\b/;
}, Ao = class {
  values;
  scopesRegExp;
  constructor(t) {
    if (t.length === 0)
      this.values = null, this.scopesRegExp = null;
    else {
      this.values = new Map(t);
      const e = t.map(
        ([n, r]) => Yn(n)
      );
      e.sort(), e.reverse(), this.scopesRegExp = new RegExp(
        `^((${e.join(")|(")}))($|\\.)`,
        ""
      );
    }
  }
  match(t) {
    if (!this.scopesRegExp)
      return;
    const e = t.match(this.scopesRegExp);
    if (e)
      return this.values.get(e[1]);
  }
};
typeof process < "u" && process.env.VSCODE_TEXTMATE_DEBUG;
var ln = class {
  constructor(t, e) {
    this.stack = t, this.stoppedEarly = e;
  }
  stack;
  stoppedEarly;
};
function ir(t, e, n, r, o, s, a, l) {
  const i = e.content.length;
  let c = !1, u = -1;
  if (a) {
    const p = Ro(
      t,
      e,
      n,
      r,
      o,
      s
    );
    o = p.stack, r = p.linePos, n = p.isFirstLine, u = p.anchorPosition;
  }
  const d = Date.now();
  for (; !c; ) {
    if (l !== 0 && Date.now() - d > l)
      return new ln(o, !0);
    f();
  }
  return new ln(o, !1);
  function f() {
    const p = No(
      t,
      e,
      n,
      r,
      o,
      u
    );
    if (!p) {
      s.produce(o, i), c = !0;
      return;
    }
    const h = p.captureIndices, b = p.matchedRuleId, w = h && h.length > 0 ? h[0].end > r : !1;
    if (b === vo) {
      const m = o.getRule(t);
      s.produce(o, h[0].start), o = o.withContentNameScopesList(o.nameScopesList), ke(
        t,
        e,
        n,
        o,
        s,
        m.endCaptures,
        h
      ), s.produce(o, h[0].end);
      const C = o;
      if (o = o.parent, u = C.getAnchorPos(), !w && C.getEnterPos() === r) {
        o = C, s.produce(o, i), c = !0;
        return;
      }
    } else {
      const m = t.getRule(b);
      s.produce(o, h[0].start);
      const C = o, y = m.getName(e.content, h), k = o.contentNameScopesList.pushAttributed(
        y,
        t
      );
      if (o = o.push(
        b,
        r,
        u,
        h[0].end === i,
        null,
        k,
        k
      ), m instanceof xt) {
        const v = m;
        ke(
          t,
          e,
          n,
          o,
          s,
          v.beginCaptures,
          h
        ), s.produce(o, h[0].end), u = h[0].end;
        const T = v.getContentName(
          e.content,
          h
        ), B = k.pushAttributed(
          T,
          t
        );
        if (o = o.withContentNameScopesList(B), v.endHasBackReferences && (o = o.withEndRule(
          v.getEndWithResolvedBackReferences(
            e.content,
            h
          )
        )), !w && C.hasSameRuleAs(o)) {
          o = o.pop(), s.produce(o, i), c = !0;
          return;
        }
      } else if (m instanceof ze) {
        const v = m;
        ke(
          t,
          e,
          n,
          o,
          s,
          v.beginCaptures,
          h
        ), s.produce(o, h[0].end), u = h[0].end;
        const T = v.getContentName(
          e.content,
          h
        ), B = k.pushAttributed(
          T,
          t
        );
        if (o = o.withContentNameScopesList(B), v.whileHasBackReferences && (o = o.withEndRule(
          v.getWhileWithResolvedBackReferences(
            e.content,
            h
          )
        )), !w && C.hasSameRuleAs(o)) {
          o = o.pop(), s.produce(o, i), c = !0;
          return;
        }
      } else if (ke(
        t,
        e,
        n,
        o,
        s,
        m.captures,
        h
      ), s.produce(o, h[0].end), o = o.pop(), !w) {
        o = o.safePop(), s.produce(o, i), c = !0;
        return;
      }
    }
    h[0].end > r && (r = h[0].end, n = !1);
  }
}
function Ro(t, e, n, r, o, s) {
  let a = o.beginRuleCapturedEOL ? 0 : -1;
  const l = [];
  for (let i = o; i; i = i.pop()) {
    const c = i.getRule(t);
    c instanceof ze && l.push({
      rule: c,
      stack: i
    });
  }
  for (let i = l.pop(); i; i = l.pop()) {
    const { ruleScanner: c, findOptions: u } = Po(i.rule, t, i.stack.endRule, n, r === a), d = c.findNextMatchSync(e, r, u);
    if (d) {
      if (d.ruleId !== or) {
        o = i.stack.pop();
        break;
      }
      d.captureIndices && d.captureIndices.length && (s.produce(i.stack, d.captureIndices[0].start), ke(t, e, n, i.stack, s, i.rule.whileCaptures, d.captureIndices), s.produce(i.stack, d.captureIndices[0].end), a = d.captureIndices[0].end, d.captureIndices[0].end > r && (r = d.captureIndices[0].end, n = !1));
    } else {
      o = i.stack.pop();
      break;
    }
  }
  return { stack: o, linePos: r, anchorPosition: a, isFirstLine: n };
}
function No(t, e, n, r, o, s) {
  const a = Lo(t, e, n, r, o, s), l = t.getInjections();
  if (l.length === 0)
    return a;
  const i = $o(l, t, e, n, r, o, s);
  if (!i)
    return a;
  if (!a)
    return i;
  const c = a.captureIndices[0].start, u = i.captureIndices[0].start;
  return u < c || i.priorityMatch && u === c ? i : a;
}
function Lo(t, e, n, r, o, s) {
  const a = o.getRule(t), { ruleScanner: l, findOptions: i } = lr(a, t, o.endRule, n, r === s), c = l.findNextMatchSync(e, r, i);
  return c ? {
    captureIndices: c.captureIndices,
    matchedRuleId: c.ruleId
  } : null;
}
function $o(t, e, n, r, o, s, a) {
  let l = Number.MAX_VALUE, i = null, c, u = 0;
  const d = s.contentNameScopesList.getScopeNames();
  for (let f = 0, p = t.length; f < p; f++) {
    const h = t[f];
    if (!h.matcher(d))
      continue;
    const b = e.getRule(h.ruleId), { ruleScanner: w, findOptions: m } = lr(b, e, null, r, o === a), C = w.findNextMatchSync(n, o, m);
    if (!C)
      continue;
    const y = C.captureIndices[0].start;
    if (!(y >= l) && (l = y, i = C.captureIndices, c = C.ruleId, u = h.priority, l === o))
      break;
  }
  return i ? {
    priorityMatch: u === -1,
    captureIndices: i,
    matchedRuleId: c
  } : null;
}
function lr(t, e, n, r, o) {
  return {
    ruleScanner: t.compileAG(e, n, r, o),
    findOptions: 0
    /* None */
  };
}
function Po(t, e, n, r, o) {
  return {
    ruleScanner: t.compileWhileAG(e, n, r, o),
    findOptions: 0
    /* None */
  };
}
function ke(t, e, n, r, o, s, a) {
  if (s.length === 0)
    return;
  const l = e.content, i = Math.min(s.length, a.length), c = [], u = a[0].end;
  for (let d = 0; d < i; d++) {
    const f = s[d];
    if (f === null)
      continue;
    const p = a[d];
    if (p.length === 0)
      continue;
    if (p.start > u)
      break;
    for (; c.length > 0 && c[c.length - 1].endPos <= p.start; )
      o.produceFromScopes(c[c.length - 1].scopes, c[c.length - 1].endPos), c.pop();
    if (c.length > 0 ? o.produceFromScopes(c[c.length - 1].scopes, p.start) : o.produce(r, p.start), f.retokenizeCapturedWithRuleId) {
      const b = f.getName(l, a), w = r.contentNameScopesList.pushAttributed(b, t), m = f.getContentName(l, a), C = w.pushAttributed(m, t), y = r.push(f.retokenizeCapturedWithRuleId, p.start, -1, !1, null, w, C), k = t.createOnigString(l.substring(0, p.end));
      ir(
        t,
        k,
        n && p.start === 0,
        p.start,
        y,
        o,
        !1,
        /* no time limit */
        0
      ), nr(k);
      continue;
    }
    const h = f.getName(l, a);
    if (h !== null) {
      const w = (c.length > 0 ? c[c.length - 1].scopes : r.contentNameScopesList).pushAttributed(h, t);
      c.push(new To(w, p.end));
    }
  }
  for (; c.length > 0; )
    o.produceFromScopes(c[c.length - 1].scopes, c[c.length - 1].endPos), c.pop();
}
var To = class {
  scopes;
  endPos;
  constructor(t, e) {
    this.scopes = t, this.endPos = e;
  }
};
function Bo(t, e, n, r, o, s, a, l) {
  return new Fo(
    t,
    e,
    n,
    r,
    o,
    s,
    a,
    l
  );
}
function cn(t, e, n, r, o) {
  const s = He(e, qe), a = sr.getCompiledRuleId(n, r, o.repository);
  for (const l of s)
    t.push({
      debugSelector: e,
      matcher: l.matcher,
      ruleId: a,
      grammar: o,
      priority: l.priority
    });
}
function qe(t, e) {
  if (e.length < t.length)
    return !1;
  let n = 0;
  return t.every((r) => {
    for (let o = n; o < e.length; o++)
      if (Mo(e[o], r))
        return n = o + 1, !0;
    return !1;
  });
}
function Mo(t, e) {
  if (!t)
    return !1;
  if (t === e)
    return !0;
  const n = e.length;
  return t.length > n && t.substr(0, n) === e && t[n] === ".";
}
var Fo = class {
  constructor(t, e, n, r, o, s, a, l) {
    if (this._rootScopeName = t, this.balancedBracketSelectors = s, this._onigLib = l, this._basicScopeAttributesProvider = new Eo(
      n,
      r
    ), this._rootId = -1, this._lastRuleId = 0, this._ruleId2desc = [null], this._includedGrammars = {}, this._grammarRepository = a, this._grammar = un(e, null), this._injections = null, this._tokenTypeMatchers = [], o)
      for (const i of Object.keys(o)) {
        const c = He(i, qe);
        for (const u of c)
          this._tokenTypeMatchers.push({
            matcher: u.matcher,
            type: o[i]
          });
      }
  }
  _rootScopeName;
  balancedBracketSelectors;
  _onigLib;
  _rootId;
  _lastRuleId;
  _ruleId2desc;
  _includedGrammars;
  _grammarRepository;
  _grammar;
  _injections;
  _basicScopeAttributesProvider;
  _tokenTypeMatchers;
  get themeProvider() {
    return this._grammarRepository;
  }
  dispose() {
    for (const t of this._ruleId2desc)
      t && t.dispose();
  }
  createOnigScanner(t) {
    return this._onigLib.createOnigScanner(t);
  }
  createOnigString(t) {
    return this._onigLib.createOnigString(t);
  }
  getMetadataForScope(t) {
    return this._basicScopeAttributesProvider.getBasicScopeAttributes(t);
  }
  _collectInjections() {
    const t = {
      lookup: (o) => o === this._rootScopeName ? this._grammar : this.getExternalGrammar(o),
      injections: (o) => this._grammarRepository.injections(o)
    }, e = [], n = this._rootScopeName, r = t.lookup(n);
    if (r) {
      const o = r.injections;
      if (o)
        for (let a in o)
          cn(
            e,
            a,
            o[a],
            this,
            r
          );
      const s = this._grammarRepository.injections(n);
      s && s.forEach((a) => {
        const l = this.getExternalGrammar(a);
        if (l) {
          const i = l.injectionSelector;
          i && cn(
            e,
            i,
            l,
            this,
            l
          );
        }
      });
    }
    return e.sort((o, s) => o.priority - s.priority), e;
  }
  getInjections() {
    return this._injections === null && (this._injections = this._collectInjections()), this._injections;
  }
  registerRule(t) {
    const e = ++this._lastRuleId, n = t(e);
    return this._ruleId2desc[e] = n, n;
  }
  getRule(t) {
    return this._ruleId2desc[t];
  }
  getExternalGrammar(t, e) {
    if (this._includedGrammars[t])
      return this._includedGrammars[t];
    if (this._grammarRepository) {
      const n = this._grammarRepository.lookup(t);
      if (n)
        return this._includedGrammars[t] = un(
          n,
          e && e.$base
        ), this._includedGrammars[t];
    }
  }
  tokenizeLine(t, e, n = 0) {
    const r = this._tokenize(t, e, !1, n);
    return {
      tokens: r.lineTokens.getResult(r.ruleStack, r.lineLength),
      ruleStack: r.ruleStack,
      stoppedEarly: r.stoppedEarly
    };
  }
  tokenizeLine2(t, e, n = 0) {
    const r = this._tokenize(t, e, !0, n);
    return {
      tokens: r.lineTokens.getBinaryResult(r.ruleStack, r.lineLength),
      ruleStack: r.ruleStack,
      stoppedEarly: r.stoppedEarly
    };
  }
  _tokenize(t, e, n, r) {
    this._rootId === -1 && (this._rootId = sr.getCompiledRuleId(
      this._grammar.repository.$self,
      this,
      this._grammar.repository
    ), this.getInjections());
    let o;
    if (!e || e === Et.NULL) {
      o = !0;
      const c = this._basicScopeAttributesProvider.getDefaultAttributes(), u = this.themeProvider.getDefaults(), d = pe.set(
        0,
        c.languageId,
        c.tokenType,
        null,
        u.fontStyle,
        u.foregroundId,
        u.backgroundId
      ), f = this.getRule(this._rootId).getName(
        null,
        null
      );
      let p;
      f ? p = _e.createRootAndLookUpScopeName(
        f,
        d,
        this
      ) : p = _e.createRoot(
        "unknown",
        d
      ), e = new Et(
        null,
        this._rootId,
        -1,
        -1,
        !1,
        null,
        p,
        p
      );
    } else
      o = !1, e.reset();
    t = t + `
`;
    const s = this.createOnigString(t), a = s.content.length, l = new Go(
      n,
      t,
      this._tokenTypeMatchers,
      this.balancedBracketSelectors
    ), i = ir(
      this,
      s,
      o,
      0,
      e,
      l,
      !0,
      r
    );
    return nr(s), {
      lineLength: a,
      lineTokens: l,
      ruleStack: i.stack,
      stoppedEarly: i.stoppedEarly
    };
  }
};
function un(t, e) {
  return t = to(t), t.repository = t.repository || {}, t.repository.$self = {
    $vscodeTextmateLocation: t.$vscodeTextmateLocation,
    patterns: t.patterns,
    name: t.scopeName
  }, t.repository.$base = e || t.repository.$self, t;
}
var _e = class H {
  /**
   * Invariant:
   * ```
   * if (parent && !scopePath.extends(parent.scopePath)) {
   * 	throw new Error();
   * }
   * ```
   */
  constructor(e, n, r) {
    this.parent = e, this.scopePath = n, this.tokenAttributes = r;
  }
  parent;
  scopePath;
  tokenAttributes;
  static fromExtension(e, n) {
    let r = e, o = e?.scopePath ?? null;
    for (const s of n)
      o = lt.push(o, s.scopeNames), r = new H(r, o, s.encodedTokenAttributes);
    return r;
  }
  static createRoot(e, n) {
    return new H(null, new lt(null, e), n);
  }
  static createRootAndLookUpScopeName(e, n, r) {
    const o = r.getMetadataForScope(e), s = new lt(null, e), a = r.themeProvider.themeMatch(s), l = H.mergeAttributes(
      n,
      o,
      a
    );
    return new H(null, s, l);
  }
  get scopeName() {
    return this.scopePath.scopeName;
  }
  toString() {
    return this.getScopeNames().join(" ");
  }
  equals(e) {
    return H.equals(this, e);
  }
  static equals(e, n) {
    do {
      if (e === n || !e && !n)
        return !0;
      if (!e || !n || e.scopeName !== n.scopeName || e.tokenAttributes !== n.tokenAttributes)
        return !1;
      e = e.parent, n = n.parent;
    } while (!0);
  }
  static mergeAttributes(e, n, r) {
    let o = -1, s = 0, a = 0;
    return r !== null && (o = r.fontStyle, s = r.foregroundId, a = r.backgroundId), pe.set(
      e,
      n.languageId,
      n.tokenType,
      null,
      o,
      s,
      a
    );
  }
  pushAttributed(e, n) {
    if (e === null)
      return this;
    if (e.indexOf(" ") === -1)
      return H._pushAttributed(this, e, n);
    const r = e.split(/ /g);
    let o = this;
    for (const s of r)
      o = H._pushAttributed(o, s, n);
    return o;
  }
  static _pushAttributed(e, n, r) {
    const o = r.getMetadataForScope(n), s = e.scopePath.push(n), a = r.themeProvider.themeMatch(s), l = H.mergeAttributes(
      e.tokenAttributes,
      o,
      a
    );
    return new H(e, s, l);
  }
  getScopeNames() {
    return this.scopePath.getSegments();
  }
  getExtensionIfDefined(e) {
    const n = [];
    let r = this;
    for (; r && r !== e; )
      n.push({
        encodedTokenAttributes: r.tokenAttributes,
        scopeNames: r.scopePath.getExtensionIfDefined(r.parent?.scopePath ?? null)
      }), r = r.parent;
    return r === e ? n.reverse() : void 0;
  }
}, Et = class ee {
  /**
   * Invariant:
   * ```
   * if (contentNameScopesList !== nameScopesList && contentNameScopesList?.parent !== nameScopesList) {
   * 	throw new Error();
   * }
   * if (this.parent && !nameScopesList.extends(this.parent.contentNameScopesList)) {
   * 	throw new Error();
   * }
   * ```
   */
  constructor(e, n, r, o, s, a, l, i) {
    this.parent = e, this.ruleId = n, this.beginRuleCapturedEOL = s, this.endRule = a, this.nameScopesList = l, this.contentNameScopesList = i, this.depth = this.parent ? this.parent.depth + 1 : 1, this._enterPos = r, this._anchorPos = o;
  }
  parent;
  ruleId;
  beginRuleCapturedEOL;
  endRule;
  nameScopesList;
  contentNameScopesList;
  _stackElementBrand = void 0;
  // TODO remove me
  static NULL = new ee(
    null,
    0,
    0,
    0,
    !1,
    null,
    null,
    null
  );
  /**
   * The position on the current line where this state was pushed.
   * This is relevant only while tokenizing a line, to detect endless loops.
   * Its value is meaningless across lines.
   */
  _enterPos;
  /**
   * The captured anchor position when this stack element was pushed.
   * This is relevant only while tokenizing a line, to restore the anchor position when popping.
   * Its value is meaningless across lines.
   */
  _anchorPos;
  /**
   * The depth of the stack.
   */
  depth;
  equals(e) {
    return e === null ? !1 : ee._equals(this, e);
  }
  static _equals(e, n) {
    return e === n ? !0 : this._structuralEquals(e, n) ? _e.equals(e.contentNameScopesList, n.contentNameScopesList) : !1;
  }
  /**
   * A structural equals check. Does not take into account `scopes`.
   */
  static _structuralEquals(e, n) {
    do {
      if (e === n || !e && !n)
        return !0;
      if (!e || !n || e.depth !== n.depth || e.ruleId !== n.ruleId || e.endRule !== n.endRule)
        return !1;
      e = e.parent, n = n.parent;
    } while (!0);
  }
  clone() {
    return this;
  }
  static _reset(e) {
    for (; e; )
      e._enterPos = -1, e._anchorPos = -1, e = e.parent;
  }
  reset() {
    ee._reset(this);
  }
  pop() {
    return this.parent;
  }
  safePop() {
    return this.parent ? this.parent : this;
  }
  push(e, n, r, o, s, a, l) {
    return new ee(
      this,
      e,
      n,
      r,
      o,
      s,
      a,
      l
    );
  }
  getEnterPos() {
    return this._enterPos;
  }
  getAnchorPos() {
    return this._anchorPos;
  }
  getRule(e) {
    return e.getRule(this.ruleId);
  }
  toString() {
    const e = [];
    return this._writeString(e, 0), "[" + e.join(",") + "]";
  }
  _writeString(e, n) {
    return this.parent && (n = this.parent._writeString(e, n)), e[n++] = `(${this.ruleId}, ${this.nameScopesList?.toString()}, ${this.contentNameScopesList?.toString()})`, n;
  }
  withContentNameScopesList(e) {
    return this.contentNameScopesList === e ? this : this.parent.push(
      this.ruleId,
      this._enterPos,
      this._anchorPos,
      this.beginRuleCapturedEOL,
      this.endRule,
      this.nameScopesList,
      e
    );
  }
  withEndRule(e) {
    return this.endRule === e ? this : new ee(
      this.parent,
      this.ruleId,
      this._enterPos,
      this._anchorPos,
      this.beginRuleCapturedEOL,
      e,
      this.nameScopesList,
      this.contentNameScopesList
    );
  }
  // Used to warn of endless loops
  hasSameRuleAs(e) {
    let n = this;
    for (; n && n._enterPos === e._enterPos; ) {
      if (n.ruleId === e.ruleId)
        return !0;
      n = n.parent;
    }
    return !1;
  }
  toStateStackFrame() {
    return {
      ruleId: this.ruleId,
      beginRuleCapturedEOL: this.beginRuleCapturedEOL,
      endRule: this.endRule,
      nameScopesList: this.nameScopesList?.getExtensionIfDefined(this.parent?.nameScopesList ?? null) ?? [],
      contentNameScopesList: this.contentNameScopesList?.getExtensionIfDefined(this.nameScopesList) ?? []
    };
  }
  static pushFrame(e, n) {
    const r = _e.fromExtension(e?.nameScopesList ?? null, n.nameScopesList);
    return new ee(
      e,
      n.ruleId,
      n.enterPos ?? -1,
      n.anchorPos ?? -1,
      n.beginRuleCapturedEOL,
      n.endRule,
      r,
      _e.fromExtension(r, n.contentNameScopesList)
    );
  }
}, Oo = class {
  balancedBracketScopes;
  unbalancedBracketScopes;
  allowAny = !1;
  constructor(t, e) {
    this.balancedBracketScopes = t.flatMap(
      (n) => n === "*" ? (this.allowAny = !0, []) : He(n, qe).map((r) => r.matcher)
    ), this.unbalancedBracketScopes = e.flatMap(
      (n) => He(n, qe).map((r) => r.matcher)
    );
  }
  get matchesAlways() {
    return this.allowAny && this.unbalancedBracketScopes.length === 0;
  }
  get matchesNever() {
    return this.balancedBracketScopes.length === 0 && !this.allowAny;
  }
  match(t) {
    for (const e of this.unbalancedBracketScopes)
      if (e(t))
        return !1;
    for (const e of this.balancedBracketScopes)
      if (e(t))
        return !0;
    return this.allowAny;
  }
}, Go = class {
  constructor(t, e, n, r) {
    this.balancedBracketSelectors = r, this._emitBinaryTokens = t, this._tokenTypeOverrides = n, this._lineText = null, this._tokens = [], this._binaryTokens = [], this._lastTokenEndIndex = 0;
  }
  balancedBracketSelectors;
  _emitBinaryTokens;
  /**
   * defined only if `false`.
   */
  _lineText;
  /**
   * used only if `_emitBinaryTokens` is false.
   */
  _tokens;
  /**
   * used only if `_emitBinaryTokens` is true.
   */
  _binaryTokens;
  _lastTokenEndIndex;
  _tokenTypeOverrides;
  produce(t, e) {
    this.produceFromScopes(t.contentNameScopesList, e);
  }
  produceFromScopes(t, e) {
    if (this._lastTokenEndIndex >= e)
      return;
    if (this._emitBinaryTokens) {
      let r = t?.tokenAttributes ?? 0, o = !1;
      if (this.balancedBracketSelectors?.matchesAlways && (o = !0), this._tokenTypeOverrides.length > 0 || this.balancedBracketSelectors && !this.balancedBracketSelectors.matchesAlways && !this.balancedBracketSelectors.matchesNever) {
        const s = t?.getScopeNames() ?? [];
        for (const a of this._tokenTypeOverrides)
          a.matcher(s) && (r = pe.set(
            r,
            0,
            a.type,
            null,
            -1,
            0,
            0
          ));
        this.balancedBracketSelectors && (o = this.balancedBracketSelectors.match(s));
      }
      if (o && (r = pe.set(
        r,
        0,
        8,
        o,
        -1,
        0,
        0
      )), this._binaryTokens.length > 0 && this._binaryTokens[this._binaryTokens.length - 1] === r) {
        this._lastTokenEndIndex = e;
        return;
      }
      this._binaryTokens.push(this._lastTokenEndIndex), this._binaryTokens.push(r), this._lastTokenEndIndex = e;
      return;
    }
    const n = t?.getScopeNames() ?? [];
    this._tokens.push({
      startIndex: this._lastTokenEndIndex,
      endIndex: e,
      // value: lineText.substring(lastTokenEndIndex, endIndex),
      scopes: n
    }), this._lastTokenEndIndex = e;
  }
  getResult(t, e) {
    return this._tokens.length > 0 && this._tokens[this._tokens.length - 1].startIndex === e - 1 && this._tokens.pop(), this._tokens.length === 0 && (this._lastTokenEndIndex = -1, this.produce(t, e), this._tokens[this._tokens.length - 1].startIndex = 0), this._tokens;
  }
  getBinaryResult(t, e) {
    this._binaryTokens.length > 0 && this._binaryTokens[this._binaryTokens.length - 2] === e - 1 && (this._binaryTokens.pop(), this._binaryTokens.pop()), this._binaryTokens.length === 0 && (this._lastTokenEndIndex = -1, this.produce(t, e), this._binaryTokens[this._binaryTokens.length - 2] = 0);
    const n = new Uint32Array(this._binaryTokens.length);
    for (let r = 0, o = this._binaryTokens.length; r < o; r++)
      n[r] = this._binaryTokens[r];
    return n;
  }
}, Do = class {
  constructor(t, e) {
    this._onigLib = e, this._theme = t;
  }
  _onigLib;
  _grammars = /* @__PURE__ */ new Map();
  _rawGrammars = /* @__PURE__ */ new Map();
  _injectionGrammars = /* @__PURE__ */ new Map();
  _theme;
  dispose() {
    for (const t of this._grammars.values())
      t.dispose();
  }
  setTheme(t) {
    this._theme = t;
  }
  getColorMap() {
    return this._theme.getColorMap();
  }
  /**
   * Add `grammar` to registry and return a list of referenced scope names
   */
  addGrammar(t, e) {
    this._rawGrammars.set(t.scopeName, t), e && this._injectionGrammars.set(t.scopeName, e);
  }
  /**
   * Lookup a raw grammar.
   */
  lookup(t) {
    return this._rawGrammars.get(t);
  }
  /**
   * Returns the injections for the given grammar
   */
  injections(t) {
    return this._injectionGrammars.get(t);
  }
  /**
   * Get the default theme settings
   */
  getDefaults() {
    return this._theme.getDefaults();
  }
  /**
   * Match a scope in the theme.
   */
  themeMatch(t) {
    return this._theme.match(t);
  }
  /**
   * Lookup a grammar.
   */
  grammarForScopeName(t, e, n, r, o) {
    if (!this._grammars.has(t)) {
      let s = this._rawGrammars.get(t);
      if (!s)
        return null;
      this._grammars.set(t, Bo(
        t,
        s,
        e,
        n,
        r,
        o,
        this,
        this._onigLib
      ));
    }
    return this._grammars.get(t);
  }
}, Uo = class {
  _options;
  _syncRegistry;
  _ensureGrammarCache;
  constructor(e) {
    this._options = e, this._syncRegistry = new Do(
      je.createFromRawTheme(e.theme, e.colorMap),
      e.onigLib
    ), this._ensureGrammarCache = /* @__PURE__ */ new Map();
  }
  dispose() {
    this._syncRegistry.dispose();
  }
  /**
   * Change the theme. Once called, no previous `ruleStack` should be used anymore.
   */
  setTheme(e, n) {
    this._syncRegistry.setTheme(je.createFromRawTheme(e, n));
  }
  /**
   * Returns a lookup array for color ids.
   */
  getColorMap() {
    return this._syncRegistry.getColorMap();
  }
  /**
   * Load the grammar for `scopeName` and all referenced included grammars asynchronously.
   * Please do not use language id 0.
   */
  loadGrammarWithEmbeddedLanguages(e, n, r) {
    return this.loadGrammarWithConfiguration(e, n, { embeddedLanguages: r });
  }
  /**
   * Load the grammar for `scopeName` and all referenced included grammars asynchronously.
   * Please do not use language id 0.
   */
  loadGrammarWithConfiguration(e, n, r) {
    return this._loadGrammar(
      e,
      n,
      r.embeddedLanguages,
      r.tokenTypes,
      new Oo(
        r.balancedBracketSelectors || [],
        r.unbalancedBracketSelectors || []
      )
    );
  }
  /**
   * Load the grammar for `scopeName` and all referenced included grammars asynchronously.
   */
  loadGrammar(e) {
    return this._loadGrammar(e, 0, null, null, null);
  }
  _loadGrammar(e, n, r, o, s) {
    const a = new mo(this._syncRegistry, e);
    for (; a.Q.length > 0; )
      a.Q.map((l) => this._loadSingleGrammar(l.scopeName)), a.processQueue();
    return this._grammarForScopeName(
      e,
      n,
      r,
      o,
      s
    );
  }
  _loadSingleGrammar(e) {
    this._ensureGrammarCache.has(e) || (this._doLoadSingleGrammar(e), this._ensureGrammarCache.set(e, !0));
  }
  _doLoadSingleGrammar(e) {
    const n = this._options.loadGrammar(e);
    if (n) {
      const r = typeof this._options.getInjections == "function" ? this._options.getInjections(e) : void 0;
      this._syncRegistry.addGrammar(n, r);
    }
  }
  /**
   * Adds a rawGrammar.
   */
  addGrammar(e, n = [], r = 0, o = null) {
    return this._syncRegistry.addGrammar(e, n), this._grammarForScopeName(e.scopeName, r, o);
  }
  /**
   * Get the grammar for `scopeName`. The grammar must first be created via `loadGrammar` or `addGrammar`.
   */
  _grammarForScopeName(e, n = 0, r = null, o = null, s = null) {
    return this._syncRegistry.grammarForScopeName(
      e,
      n,
      r,
      o,
      s
    );
  }
}, At = Et.NULL;
const jo = [
  "area",
  "base",
  "basefont",
  "bgsound",
  "br",
  "col",
  "command",
  "embed",
  "frame",
  "hr",
  "image",
  "img",
  "input",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr"
];
class Ne {
  /**
   * @param {SchemaType['property']} property
   *   Property.
   * @param {SchemaType['normal']} normal
   *   Normal.
   * @param {Space | undefined} [space]
   *   Space.
   * @returns
   *   Schema.
   */
  constructor(e, n, r) {
    this.normal = n, this.property = e, r && (this.space = r);
  }
}
Ne.prototype.normal = {};
Ne.prototype.property = {};
Ne.prototype.space = void 0;
function cr(t, e) {
  const n = {}, r = {};
  for (const o of t)
    Object.assign(n, o.property), Object.assign(r, o.normal);
  return new Ne(n, r, e);
}
function Rt(t) {
  return t.toLowerCase();
}
class M {
  /**
   * @param {string} property
   *   Property.
   * @param {string} attribute
   *   Attribute.
   * @returns
   *   Info.
   */
  constructor(e, n) {
    this.attribute = n, this.property = e;
  }
}
M.prototype.attribute = "";
M.prototype.booleanish = !1;
M.prototype.boolean = !1;
M.prototype.commaOrSpaceSeparated = !1;
M.prototype.commaSeparated = !1;
M.prototype.defined = !1;
M.prototype.mustUseProperty = !1;
M.prototype.number = !1;
M.prototype.overloadedBoolean = !1;
M.prototype.property = "";
M.prototype.spaceSeparated = !1;
M.prototype.space = void 0;
let Ho = 0;
const _ = ae(), E = ae(), Nt = ae(), g = ae(), x = ae(), oe = ae(), F = ae();
function ae() {
  return 2 ** ++Ho;
}
var Lt = /* @__PURE__ */ Object.freeze({
  __proto__: null,
  boolean: _,
  booleanish: E,
  commaOrSpaceSeparated: F,
  commaSeparated: oe,
  number: g,
  overloadedBoolean: Nt,
  spaceSeparated: x
});
const ut = (
  /** @type {ReadonlyArray<keyof typeof types>} */
  Object.keys(Lt)
);
class Ut extends M {
  /**
   * @constructor
   * @param {string} property
   *   Property.
   * @param {string} attribute
   *   Attribute.
   * @param {number | null | undefined} [mask]
   *   Mask.
   * @param {Space | undefined} [space]
   *   Space.
   * @returns
   *   Info.
   */
  constructor(e, n, r, o) {
    let s = -1;
    if (super(e, n), dn(this, "space", o), typeof r == "number")
      for (; ++s < ut.length; ) {
        const a = ut[s];
        dn(this, ut[s], (r & Lt[a]) === Lt[a]);
      }
  }
}
Ut.prototype.defined = !0;
function dn(t, e, n) {
  n && (t[e] = n);
}
function ge(t) {
  const e = {}, n = {};
  for (const [r, o] of Object.entries(t.properties)) {
    const s = new Ut(
      r,
      t.transform(t.attributes || {}, r),
      o,
      t.space
    );
    t.mustUseProperty && t.mustUseProperty.includes(r) && (s.mustUseProperty = !0), e[r] = s, n[Rt(r)] = r, n[Rt(s.attribute)] = r;
  }
  return new Ne(e, n, t.space);
}
const ur = ge({
  properties: {
    ariaActiveDescendant: null,
    ariaAtomic: E,
    ariaAutoComplete: null,
    ariaBusy: E,
    ariaChecked: E,
    ariaColCount: g,
    ariaColIndex: g,
    ariaColSpan: g,
    ariaControls: x,
    ariaCurrent: null,
    ariaDescribedBy: x,
    ariaDetails: null,
    ariaDisabled: E,
    ariaDropEffect: x,
    ariaErrorMessage: null,
    ariaExpanded: E,
    ariaFlowTo: x,
    ariaGrabbed: E,
    ariaHasPopup: null,
    ariaHidden: E,
    ariaInvalid: null,
    ariaKeyShortcuts: null,
    ariaLabel: null,
    ariaLabelledBy: x,
    ariaLevel: g,
    ariaLive: null,
    ariaModal: E,
    ariaMultiLine: E,
    ariaMultiSelectable: E,
    ariaOrientation: null,
    ariaOwns: x,
    ariaPlaceholder: null,
    ariaPosInSet: g,
    ariaPressed: E,
    ariaReadOnly: E,
    ariaRelevant: null,
    ariaRequired: E,
    ariaRoleDescription: x,
    ariaRowCount: g,
    ariaRowIndex: g,
    ariaRowSpan: g,
    ariaSelected: E,
    ariaSetSize: g,
    ariaSort: null,
    ariaValueMax: g,
    ariaValueMin: g,
    ariaValueNow: g,
    ariaValueText: null,
    role: null
  },
  transform(t, e) {
    return e === "role" ? e : "aria-" + e.slice(4).toLowerCase();
  }
});
function dr(t, e) {
  return e in t ? t[e] : e;
}
function fr(t, e) {
  return dr(t, e.toLowerCase());
}
const Wo = ge({
  attributes: {
    acceptcharset: "accept-charset",
    classname: "class",
    htmlfor: "for",
    httpequiv: "http-equiv"
  },
  mustUseProperty: ["checked", "multiple", "muted", "selected"],
  properties: {
    // Standard Properties.
    abbr: null,
    accept: oe,
    acceptCharset: x,
    accessKey: x,
    action: null,
    allow: null,
    allowFullScreen: _,
    allowPaymentRequest: _,
    allowUserMedia: _,
    alpha: _,
    alt: null,
    as: null,
    async: _,
    autoCapitalize: null,
    autoComplete: x,
    autoFocus: _,
    autoPlay: _,
    blocking: x,
    capture: null,
    charSet: null,
    checked: _,
    cite: null,
    className: x,
    closedBy: null,
    colorSpace: null,
    cols: g,
    colSpan: g,
    command: null,
    commandFor: null,
    content: null,
    contentEditable: E,
    controls: _,
    controlsList: x,
    coords: g | oe,
    crossOrigin: null,
    data: null,
    dateTime: null,
    decoding: null,
    default: _,
    defer: _,
    dir: null,
    dirName: null,
    disabled: _,
    download: Nt,
    draggable: E,
    encType: null,
    enterKeyHint: null,
    fetchPriority: null,
    form: null,
    formAction: null,
    formEncType: null,
    formMethod: null,
    formNoValidate: _,
    formTarget: null,
    headers: x,
    height: g,
    hidden: Nt,
    high: g,
    href: null,
    hrefLang: null,
    htmlFor: x,
    httpEquiv: x,
    id: null,
    imageSizes: null,
    imageSrcSet: null,
    inert: _,
    inputMode: null,
    integrity: null,
    is: null,
    isMap: _,
    itemId: null,
    itemProp: x,
    itemRef: x,
    itemScope: _,
    itemType: x,
    kind: null,
    label: null,
    lang: null,
    language: null,
    list: null,
    loading: null,
    loop: _,
    low: g,
    manifest: null,
    max: null,
    maxLength: g,
    media: null,
    method: null,
    min: null,
    minLength: g,
    multiple: _,
    muted: _,
    name: null,
    nonce: null,
    noModule: _,
    noValidate: _,
    onAbort: null,
    onAfterPrint: null,
    onAuxClick: null,
    onBeforeMatch: null,
    onBeforePrint: null,
    onBeforeToggle: null,
    onBeforeUnload: null,
    onBlur: null,
    onCancel: null,
    onCanPlay: null,
    onCanPlayThrough: null,
    onChange: null,
    onClick: null,
    onClose: null,
    onContextLost: null,
    onContextMenu: null,
    onContextRestored: null,
    onCopy: null,
    onCueChange: null,
    onCut: null,
    onDblClick: null,
    onDrag: null,
    onDragEnd: null,
    onDragEnter: null,
    onDragExit: null,
    onDragLeave: null,
    onDragOver: null,
    onDragStart: null,
    onDrop: null,
    onDurationChange: null,
    onEmptied: null,
    onEnded: null,
    onError: null,
    onFocus: null,
    onFormData: null,
    onHashChange: null,
    onInput: null,
    onInvalid: null,
    onKeyDown: null,
    onKeyPress: null,
    onKeyUp: null,
    onLanguageChange: null,
    onLoad: null,
    onLoadedData: null,
    onLoadedMetadata: null,
    onLoadEnd: null,
    onLoadStart: null,
    onMessage: null,
    onMessageError: null,
    onMouseDown: null,
    onMouseEnter: null,
    onMouseLeave: null,
    onMouseMove: null,
    onMouseOut: null,
    onMouseOver: null,
    onMouseUp: null,
    onOffline: null,
    onOnline: null,
    onPageHide: null,
    onPageShow: null,
    onPaste: null,
    onPause: null,
    onPlay: null,
    onPlaying: null,
    onPopState: null,
    onProgress: null,
    onRateChange: null,
    onRejectionHandled: null,
    onReset: null,
    onResize: null,
    onScroll: null,
    onScrollEnd: null,
    onSecurityPolicyViolation: null,
    onSeeked: null,
    onSeeking: null,
    onSelect: null,
    onSlotChange: null,
    onStalled: null,
    onStorage: null,
    onSubmit: null,
    onSuspend: null,
    onTimeUpdate: null,
    onToggle: null,
    onUnhandledRejection: null,
    onUnload: null,
    onVolumeChange: null,
    onWaiting: null,
    onWheel: null,
    open: _,
    optimum: g,
    pattern: null,
    ping: x,
    placeholder: null,
    playsInline: _,
    popover: null,
    popoverTarget: null,
    popoverTargetAction: null,
    poster: null,
    preload: null,
    readOnly: _,
    referrerPolicy: null,
    rel: x,
    required: _,
    reversed: _,
    rows: g,
    rowSpan: g,
    sandbox: x,
    scope: null,
    scoped: _,
    seamless: _,
    selected: _,
    shadowRootClonable: _,
    shadowRootCustomElementRegistry: _,
    shadowRootDelegatesFocus: _,
    shadowRootMode: null,
    shadowRootSerializable: _,
    shape: null,
    size: g,
    sizes: null,
    slot: null,
    span: g,
    spellCheck: E,
    src: null,
    srcDoc: null,
    srcLang: null,
    srcSet: null,
    start: g,
    step: null,
    style: null,
    tabIndex: g,
    target: null,
    title: null,
    translate: null,
    type: null,
    typeMustMatch: _,
    useMap: null,
    value: E,
    width: g,
    wrap: null,
    writingSuggestions: null,
    // Legacy.
    // See: https://html.spec.whatwg.org/#other-elements,-attributes-and-apis
    align: null,
    // Several. Use CSS `text-align` instead,
    aLink: null,
    // `<body>`. Use CSS `a:active {color}` instead
    archive: x,
    // `<object>`. List of URIs to archives
    axis: null,
    // `<td>` and `<th>`. Use `scope` on `<th>`
    background: null,
    // `<body>`. Use CSS `background-image` instead
    bgColor: null,
    // `<body>` and table elements. Use CSS `background-color` instead
    border: g,
    // `<table>`. Use CSS `border-width` instead,
    borderColor: null,
    // `<table>`. Use CSS `border-color` instead,
    bottomMargin: g,
    // `<body>`
    cellPadding: null,
    // `<table>`
    cellSpacing: null,
    // `<table>`
    char: null,
    // Several table elements. When `align=char`, sets the character to align on
    charOff: null,
    // Several table elements. When `char`, offsets the alignment
    classId: null,
    // `<object>`
    clear: null,
    // `<br>`. Use CSS `clear` instead
    code: null,
    // `<object>`
    codeBase: null,
    // `<object>`
    codeType: null,
    // `<object>`
    color: null,
    // `<font>` and `<hr>`. Use CSS instead
    compact: _,
    // Lists. Use CSS to reduce space between items instead
    declare: _,
    // `<object>`
    event: null,
    // `<script>`
    face: null,
    // `<font>`. Use CSS instead
    frame: null,
    // `<table>`
    frameBorder: null,
    // `<iframe>`. Use CSS `border` instead
    hSpace: g,
    // `<img>` and `<object>`
    leftMargin: g,
    // `<body>`
    link: null,
    // `<body>`. Use CSS `a:link {color: *}` instead
    longDesc: null,
    // `<frame>`, `<iframe>`, and `<img>`. Use an `<a>`
    lowSrc: null,
    // `<img>`. Use a `<picture>`
    marginHeight: g,
    // `<body>`
    marginWidth: g,
    // `<body>`
    noResize: _,
    // `<frame>`
    noHref: _,
    // `<area>`. Use no href instead of an explicit `nohref`
    noShade: _,
    // `<hr>`. Use background-color and height instead of borders
    noWrap: _,
    // `<td>` and `<th>`
    object: null,
    // `<applet>`
    profile: null,
    // `<head>`
    prompt: null,
    // `<isindex>`
    rev: null,
    // `<link>`
    rightMargin: g,
    // `<body>`
    rules: null,
    // `<table>`
    scheme: null,
    // `<meta>`
    scrolling: E,
    // `<frame>`. Use overflow in the child context
    standby: null,
    // `<object>`
    summary: null,
    // `<table>`
    text: null,
    // `<body>`. Use CSS `color` instead
    topMargin: g,
    // `<body>`
    valueType: null,
    // `<param>`
    version: null,
    // `<html>`. Use a doctype.
    vAlign: null,
    // Several. Use CSS `vertical-align` instead
    vLink: null,
    // `<body>`. Use CSS `a:visited {color}` instead
    vSpace: g,
    // `<img>` and `<object>`
    // Non-standard Properties.
    allowTransparency: null,
    autoCorrect: null,
    autoSave: null,
    credentialless: _,
    disablePictureInPicture: _,
    disableRemotePlayback: _,
    exportParts: oe,
    part: x,
    prefix: null,
    property: null,
    results: g,
    security: null,
    unselectable: null
  },
  space: "html",
  transform: fr
}), zo = ge({
  attributes: {
    accentHeight: "accent-height",
    alignmentBaseline: "alignment-baseline",
    arabicForm: "arabic-form",
    baselineShift: "baseline-shift",
    capHeight: "cap-height",
    className: "class",
    clipPath: "clip-path",
    clipRule: "clip-rule",
    colorInterpolation: "color-interpolation",
    colorInterpolationFilters: "color-interpolation-filters",
    colorProfile: "color-profile",
    colorRendering: "color-rendering",
    crossOrigin: "crossorigin",
    dataType: "datatype",
    dominantBaseline: "dominant-baseline",
    enableBackground: "enable-background",
    fillOpacity: "fill-opacity",
    fillRule: "fill-rule",
    floodColor: "flood-color",
    floodOpacity: "flood-opacity",
    fontFamily: "font-family",
    fontSize: "font-size",
    fontSizeAdjust: "font-size-adjust",
    fontStretch: "font-stretch",
    fontStyle: "font-style",
    fontVariant: "font-variant",
    fontWeight: "font-weight",
    glyphName: "glyph-name",
    glyphOrientationHorizontal: "glyph-orientation-horizontal",
    glyphOrientationVertical: "glyph-orientation-vertical",
    hrefLang: "hreflang",
    horizAdvX: "horiz-adv-x",
    horizOriginX: "horiz-origin-x",
    horizOriginY: "horiz-origin-y",
    imageRendering: "image-rendering",
    letterSpacing: "letter-spacing",
    lightingColor: "lighting-color",
    markerEnd: "marker-end",
    markerMid: "marker-mid",
    markerStart: "marker-start",
    maskType: "mask-type",
    navDown: "nav-down",
    navDownLeft: "nav-down-left",
    navDownRight: "nav-down-right",
    navLeft: "nav-left",
    navNext: "nav-next",
    navPrev: "nav-prev",
    navRight: "nav-right",
    navUp: "nav-up",
    navUpLeft: "nav-up-left",
    navUpRight: "nav-up-right",
    onAbort: "onabort",
    onActivate: "onactivate",
    onAfterPrint: "onafterprint",
    onBeforePrint: "onbeforeprint",
    onBegin: "onbegin",
    onCancel: "oncancel",
    onCanPlay: "oncanplay",
    onCanPlayThrough: "oncanplaythrough",
    onChange: "onchange",
    onClick: "onclick",
    onClose: "onclose",
    onCopy: "oncopy",
    onCueChange: "oncuechange",
    onCut: "oncut",
    onDblClick: "ondblclick",
    onDrag: "ondrag",
    onDragEnd: "ondragend",
    onDragEnter: "ondragenter",
    onDragExit: "ondragexit",
    onDragLeave: "ondragleave",
    onDragOver: "ondragover",
    onDragStart: "ondragstart",
    onDrop: "ondrop",
    onDurationChange: "ondurationchange",
    onEmptied: "onemptied",
    onEnd: "onend",
    onEnded: "onended",
    onError: "onerror",
    onFocus: "onfocus",
    onFocusIn: "onfocusin",
    onFocusOut: "onfocusout",
    onHashChange: "onhashchange",
    onInput: "oninput",
    onInvalid: "oninvalid",
    onKeyDown: "onkeydown",
    onKeyPress: "onkeypress",
    onKeyUp: "onkeyup",
    onLoad: "onload",
    onLoadedData: "onloadeddata",
    onLoadedMetadata: "onloadedmetadata",
    onLoadStart: "onloadstart",
    onMessage: "onmessage",
    onMouseDown: "onmousedown",
    onMouseEnter: "onmouseenter",
    onMouseLeave: "onmouseleave",
    onMouseMove: "onmousemove",
    onMouseOut: "onmouseout",
    onMouseOver: "onmouseover",
    onMouseUp: "onmouseup",
    onMouseWheel: "onmousewheel",
    onOffline: "onoffline",
    onOnline: "ononline",
    onPageHide: "onpagehide",
    onPageShow: "onpageshow",
    onPaste: "onpaste",
    onPause: "onpause",
    onPlay: "onplay",
    onPlaying: "onplaying",
    onPopState: "onpopstate",
    onProgress: "onprogress",
    onRateChange: "onratechange",
    onRepeat: "onrepeat",
    onReset: "onreset",
    onResize: "onresize",
    onScroll: "onscroll",
    onSeeked: "onseeked",
    onSeeking: "onseeking",
    onSelect: "onselect",
    onShow: "onshow",
    onStalled: "onstalled",
    onStorage: "onstorage",
    onSubmit: "onsubmit",
    onSuspend: "onsuspend",
    onTimeUpdate: "ontimeupdate",
    onToggle: "ontoggle",
    onUnload: "onunload",
    onVolumeChange: "onvolumechange",
    onWaiting: "onwaiting",
    onZoom: "onzoom",
    overlinePosition: "overline-position",
    overlineThickness: "overline-thickness",
    paintOrder: "paint-order",
    panose1: "panose-1",
    pointerEvents: "pointer-events",
    referrerPolicy: "referrerpolicy",
    renderingIntent: "rendering-intent",
    shapeRendering: "shape-rendering",
    stopColor: "stop-color",
    stopOpacity: "stop-opacity",
    strikethroughPosition: "strikethrough-position",
    strikethroughThickness: "strikethrough-thickness",
    strokeDashArray: "stroke-dasharray",
    strokeDashOffset: "stroke-dashoffset",
    strokeLineCap: "stroke-linecap",
    strokeLineJoin: "stroke-linejoin",
    strokeMiterLimit: "stroke-miterlimit",
    strokeOpacity: "stroke-opacity",
    strokeWidth: "stroke-width",
    tabIndex: "tabindex",
    textAnchor: "text-anchor",
    textDecoration: "text-decoration",
    textRendering: "text-rendering",
    transformOrigin: "transform-origin",
    typeOf: "typeof",
    underlinePosition: "underline-position",
    underlineThickness: "underline-thickness",
    unicodeBidi: "unicode-bidi",
    unicodeRange: "unicode-range",
    unitsPerEm: "units-per-em",
    vAlphabetic: "v-alphabetic",
    vHanging: "v-hanging",
    vIdeographic: "v-ideographic",
    vMathematical: "v-mathematical",
    vectorEffect: "vector-effect",
    vertAdvY: "vert-adv-y",
    vertOriginX: "vert-origin-x",
    vertOriginY: "vert-origin-y",
    wordSpacing: "word-spacing",
    writingMode: "writing-mode",
    xHeight: "x-height",
    // These were camelcased in Tiny. Now lowercased in SVG 2
    playbackOrder: "playbackorder",
    timelineBegin: "timelinebegin"
  },
  properties: {
    about: F,
    accentHeight: g,
    accumulate: null,
    additive: null,
    alignmentBaseline: null,
    alphabetic: g,
    amplitude: g,
    arabicForm: null,
    ascent: g,
    attributeName: null,
    attributeType: null,
    azimuth: g,
    bandwidth: null,
    baselineShift: null,
    baseFrequency: null,
    baseProfile: null,
    bbox: null,
    begin: null,
    bias: g,
    by: null,
    calcMode: null,
    capHeight: g,
    className: x,
    clip: null,
    clipPath: null,
    clipPathUnits: null,
    clipRule: null,
    color: null,
    colorInterpolation: null,
    colorInterpolationFilters: null,
    colorProfile: null,
    colorRendering: null,
    content: null,
    contentScriptType: null,
    contentStyleType: null,
    crossOrigin: null,
    cursor: null,
    cx: null,
    cy: null,
    d: null,
    dataType: null,
    defaultAction: null,
    descent: g,
    diffuseConstant: g,
    direction: null,
    display: null,
    dur: null,
    divisor: g,
    dominantBaseline: null,
    download: _,
    dx: null,
    dy: null,
    edgeMode: null,
    editable: null,
    elevation: g,
    enableBackground: null,
    end: null,
    event: null,
    exponent: g,
    externalResourcesRequired: null,
    fill: null,
    fillOpacity: g,
    fillRule: null,
    filter: null,
    filterRes: null,
    filterUnits: null,
    floodColor: null,
    floodOpacity: null,
    focusable: null,
    focusHighlight: null,
    fontFamily: null,
    fontSize: null,
    fontSizeAdjust: null,
    fontStretch: null,
    fontStyle: null,
    fontVariant: null,
    fontWeight: null,
    format: null,
    fr: null,
    from: null,
    fx: null,
    fy: null,
    g1: oe,
    g2: oe,
    glyphName: oe,
    glyphOrientationHorizontal: null,
    glyphOrientationVertical: null,
    glyphRef: null,
    gradientTransform: null,
    gradientUnits: null,
    handler: null,
    hanging: g,
    hatchContentUnits: null,
    hatchUnits: null,
    height: null,
    href: null,
    hrefLang: null,
    horizAdvX: g,
    horizOriginX: g,
    horizOriginY: g,
    id: null,
    ideographic: g,
    imageRendering: null,
    initialVisibility: null,
    in: null,
    in2: null,
    intercept: g,
    k: g,
    k1: g,
    k2: g,
    k3: g,
    k4: g,
    kernelMatrix: F,
    kernelUnitLength: null,
    keyPoints: null,
    // SEMI_COLON_SEPARATED
    keySplines: null,
    // SEMI_COLON_SEPARATED
    keyTimes: null,
    // SEMI_COLON_SEPARATED
    kerning: null,
    lang: null,
    lengthAdjust: null,
    letterSpacing: null,
    lightingColor: null,
    limitingConeAngle: g,
    local: null,
    markerEnd: null,
    markerMid: null,
    markerStart: null,
    markerHeight: null,
    markerUnits: null,
    markerWidth: null,
    mask: null,
    maskContentUnits: null,
    maskType: null,
    maskUnits: null,
    mathematical: null,
    max: null,
    media: null,
    mediaCharacterEncoding: null,
    mediaContentEncodings: null,
    mediaSize: g,
    mediaTime: null,
    method: null,
    min: null,
    mode: null,
    name: null,
    navDown: null,
    navDownLeft: null,
    navDownRight: null,
    navLeft: null,
    navNext: null,
    navPrev: null,
    navRight: null,
    navUp: null,
    navUpLeft: null,
    navUpRight: null,
    numOctaves: null,
    observer: null,
    offset: null,
    onAbort: null,
    onActivate: null,
    onAfterPrint: null,
    onBeforePrint: null,
    onBegin: null,
    onCancel: null,
    onCanPlay: null,
    onCanPlayThrough: null,
    onChange: null,
    onClick: null,
    onClose: null,
    onCopy: null,
    onCueChange: null,
    onCut: null,
    onDblClick: null,
    onDrag: null,
    onDragEnd: null,
    onDragEnter: null,
    onDragExit: null,
    onDragLeave: null,
    onDragOver: null,
    onDragStart: null,
    onDrop: null,
    onDurationChange: null,
    onEmptied: null,
    onEnd: null,
    onEnded: null,
    onError: null,
    onFocus: null,
    onFocusIn: null,
    onFocusOut: null,
    onHashChange: null,
    onInput: null,
    onInvalid: null,
    onKeyDown: null,
    onKeyPress: null,
    onKeyUp: null,
    onLoad: null,
    onLoadedData: null,
    onLoadedMetadata: null,
    onLoadStart: null,
    onMessage: null,
    onMouseDown: null,
    onMouseEnter: null,
    onMouseLeave: null,
    onMouseMove: null,
    onMouseOut: null,
    onMouseOver: null,
    onMouseUp: null,
    onMouseWheel: null,
    onOffline: null,
    onOnline: null,
    onPageHide: null,
    onPageShow: null,
    onPaste: null,
    onPause: null,
    onPlay: null,
    onPlaying: null,
    onPopState: null,
    onProgress: null,
    onRateChange: null,
    onRepeat: null,
    onReset: null,
    onResize: null,
    onScroll: null,
    onSeeked: null,
    onSeeking: null,
    onSelect: null,
    onShow: null,
    onStalled: null,
    onStorage: null,
    onSubmit: null,
    onSuspend: null,
    onTimeUpdate: null,
    onToggle: null,
    onUnload: null,
    onVolumeChange: null,
    onWaiting: null,
    onZoom: null,
    opacity: null,
    operator: null,
    order: null,
    orient: null,
    orientation: null,
    origin: null,
    overflow: null,
    overlay: null,
    overlinePosition: g,
    overlineThickness: g,
    paintOrder: null,
    panose1: null,
    path: null,
    pathLength: g,
    patternContentUnits: null,
    patternTransform: null,
    patternUnits: null,
    phase: null,
    ping: x,
    pitch: null,
    playbackOrder: null,
    pointerEvents: null,
    points: null,
    pointsAtX: g,
    pointsAtY: g,
    pointsAtZ: g,
    preserveAlpha: null,
    preserveAspectRatio: null,
    primitiveUnits: null,
    propagate: null,
    property: F,
    r: null,
    radius: null,
    referrerPolicy: null,
    refX: null,
    refY: null,
    rel: F,
    rev: F,
    renderingIntent: null,
    repeatCount: null,
    repeatDur: null,
    requiredExtensions: F,
    requiredFeatures: F,
    requiredFonts: F,
    requiredFormats: F,
    resource: null,
    restart: null,
    result: null,
    rotate: null,
    rx: null,
    ry: null,
    scale: null,
    seed: null,
    shapeRendering: null,
    side: null,
    slope: null,
    snapshotTime: null,
    specularConstant: g,
    specularExponent: g,
    spreadMethod: null,
    spacing: null,
    startOffset: null,
    stdDeviation: null,
    stemh: null,
    stemv: null,
    stitchTiles: null,
    stopColor: null,
    stopOpacity: null,
    strikethroughPosition: g,
    strikethroughThickness: g,
    string: null,
    stroke: null,
    strokeDashArray: F,
    strokeDashOffset: null,
    strokeLineCap: null,
    strokeLineJoin: null,
    strokeMiterLimit: g,
    strokeOpacity: g,
    strokeWidth: null,
    style: null,
    surfaceScale: g,
    syncBehavior: null,
    syncBehaviorDefault: null,
    syncMaster: null,
    syncTolerance: null,
    syncToleranceDefault: null,
    systemLanguage: F,
    tabIndex: g,
    tableValues: null,
    target: null,
    targetX: g,
    targetY: g,
    textAnchor: null,
    textDecoration: null,
    textRendering: null,
    textLength: null,
    timelineBegin: null,
    title: null,
    transformBehavior: null,
    type: null,
    typeOf: F,
    to: null,
    transform: null,
    transformOrigin: null,
    u1: null,
    u2: null,
    underlinePosition: g,
    underlineThickness: g,
    unicode: null,
    unicodeBidi: null,
    unicodeRange: null,
    unitsPerEm: g,
    values: null,
    vAlphabetic: g,
    vMathematical: g,
    vectorEffect: null,
    vHanging: g,
    vIdeographic: g,
    version: null,
    vertAdvY: g,
    vertOriginX: g,
    vertOriginY: g,
    viewBox: null,
    viewTarget: null,
    visibility: null,
    width: null,
    widths: null,
    wordSpacing: null,
    writingMode: null,
    x: null,
    x1: null,
    x2: null,
    xChannelSelector: null,
    xHeight: g,
    y: null,
    y1: null,
    y2: null,
    yChannelSelector: null,
    z: null,
    zoomAndPan: null
  },
  space: "svg",
  transform: dr
}), hr = ge({
  properties: {
    xLinkActuate: null,
    xLinkArcRole: null,
    xLinkHref: null,
    xLinkRole: null,
    xLinkShow: null,
    xLinkTitle: null,
    xLinkType: null
  },
  space: "xlink",
  transform(t, e) {
    return "xlink:" + e.slice(5).toLowerCase();
  }
}), pr = ge({
  attributes: { xmlnsxlink: "xmlns:xlink" },
  properties: { xmlnsXLink: null, xmlns: null },
  space: "xmlns",
  transform: fr
}), gr = ge({
  properties: { xmlBase: null, xmlLang: null, xmlSpace: null },
  space: "xml",
  transform(t, e) {
    return "xml:" + e.slice(3).toLowerCase();
  }
}), qo = /[A-Z]/g, fn = /-[a-z]/g, Vo = /^data[-\w.:]+$/i;
function Xo(t, e) {
  const n = Rt(e);
  let r = e, o = M;
  if (n in t.normal)
    return t.property[t.normal[n]];
  if (n.length > 4 && n.slice(0, 4) === "data" && Vo.test(e)) {
    if (e.charAt(4) === "-") {
      const s = e.slice(5).replace(fn, Qo);
      r = "data" + s.charAt(0).toUpperCase() + s.slice(1);
    } else {
      const s = e.slice(4);
      if (!fn.test(s)) {
        let a = s.replace(qo, Ko);
        a.charAt(0) !== "-" && (a = "-" + a), e = "data" + a;
      }
    }
    o = Ut;
  }
  return new o(r, e);
}
function Ko(t) {
  return "-" + t.toLowerCase();
}
function Qo(t) {
  return t.charAt(1).toUpperCase();
}
const mr = cr([ur, Wo, hr, pr, gr], "html"), br = cr([ur, zo, hr, pr, gr], "svg"), hn = {}.hasOwnProperty;
function Zo(t, e) {
  const n = e || {};
  function r(o, ...s) {
    let a = r.invalid;
    const l = r.handlers;
    if (o && hn.call(o, t)) {
      const i = String(o[t]);
      a = hn.call(l, i) ? l[i] : r.unknown;
    }
    if (a)
      return a.call(this, o, ...s);
  }
  return r.handlers = n.handlers || {}, r.invalid = n.invalid, r.unknown = n.unknown, r;
}
const Yo = /["&'<>`]/g, Jo = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g, es = (
  // eslint-disable-next-line no-control-regex, regexp/hexadecimal-escape, regexp/no-control-character, regexp/no-obscure-range -- matching control characters is the point.
  /[\x01-\t\v\f\x0E-\x1F\x7F\x81\x8D\x8F\x90\x9D\xA0-\uFFFF]/g
), ts = /[|\\{}()[\]^$+*?.]/g, pn = /* @__PURE__ */ new WeakMap();
function ns(t, e) {
  if (t = t.replace(
    e.subset ? rs(e.subset) : Yo,
    r
  ), e.subset || e.escapeOnly)
    return t;
  return t.replace(Jo, n).replace(es, r);
  function n(o, s, a) {
    return e.format(
      (o.charCodeAt(0) - 55296) * 1024 + o.charCodeAt(1) - 56320 + 65536,
      a.charCodeAt(s + 2),
      e
    );
  }
  function r(o, s, a) {
    return e.format(
      o.charCodeAt(0),
      a.charCodeAt(s + 1),
      e
    );
  }
}
function rs(t) {
  let e = pn.get(t);
  return e || (e = os(t), pn.set(t, e)), e;
}
function os(t) {
  const e = [];
  let n = -1;
  for (; ++n < t.length; )
    e.push(t[n].replace(ts, "\\$&"));
  return new RegExp("(?:" + e.join("|") + ")", "g");
}
const ss = /[\dA-Fa-f]/;
function as(t, e, n) {
  const r = "&#x" + t.toString(16).toUpperCase();
  return n && e && !ss.test(String.fromCharCode(e)) ? r : r + ";";
}
const is = /\d/;
function ls(t, e, n) {
  const r = "&#" + String(t);
  return n && e && !is.test(String.fromCharCode(e)) ? r : r + ";";
}
const cs = [
  "AElig",
  "AMP",
  "Aacute",
  "Acirc",
  "Agrave",
  "Aring",
  "Atilde",
  "Auml",
  "COPY",
  "Ccedil",
  "ETH",
  "Eacute",
  "Ecirc",
  "Egrave",
  "Euml",
  "GT",
  "Iacute",
  "Icirc",
  "Igrave",
  "Iuml",
  "LT",
  "Ntilde",
  "Oacute",
  "Ocirc",
  "Ograve",
  "Oslash",
  "Otilde",
  "Ouml",
  "QUOT",
  "REG",
  "THORN",
  "Uacute",
  "Ucirc",
  "Ugrave",
  "Uuml",
  "Yacute",
  "aacute",
  "acirc",
  "acute",
  "aelig",
  "agrave",
  "amp",
  "aring",
  "atilde",
  "auml",
  "brvbar",
  "ccedil",
  "cedil",
  "cent",
  "copy",
  "curren",
  "deg",
  "divide",
  "eacute",
  "ecirc",
  "egrave",
  "eth",
  "euml",
  "frac12",
  "frac14",
  "frac34",
  "gt",
  "iacute",
  "icirc",
  "iexcl",
  "igrave",
  "iquest",
  "iuml",
  "laquo",
  "lt",
  "macr",
  "micro",
  "middot",
  "nbsp",
  "not",
  "ntilde",
  "oacute",
  "ocirc",
  "ograve",
  "ordf",
  "ordm",
  "oslash",
  "otilde",
  "ouml",
  "para",
  "plusmn",
  "pound",
  "quot",
  "raquo",
  "reg",
  "sect",
  "shy",
  "sup1",
  "sup2",
  "sup3",
  "szlig",
  "thorn",
  "times",
  "uacute",
  "ucirc",
  "ugrave",
  "uml",
  "uuml",
  "yacute",
  "yen",
  "yuml"
], dt = {
  nbsp: " ",
  iexcl: "¡",
  cent: "¢",
  pound: "£",
  curren: "¤",
  yen: "¥",
  brvbar: "¦",
  sect: "§",
  uml: "¨",
  copy: "©",
  ordf: "ª",
  laquo: "«",
  not: "¬",
  shy: "­",
  reg: "®",
  macr: "¯",
  deg: "°",
  plusmn: "±",
  sup2: "²",
  sup3: "³",
  acute: "´",
  micro: "µ",
  para: "¶",
  middot: "·",
  cedil: "¸",
  sup1: "¹",
  ordm: "º",
  raquo: "»",
  frac14: "¼",
  frac12: "½",
  frac34: "¾",
  iquest: "¿",
  Agrave: "À",
  Aacute: "Á",
  Acirc: "Â",
  Atilde: "Ã",
  Auml: "Ä",
  Aring: "Å",
  AElig: "Æ",
  Ccedil: "Ç",
  Egrave: "È",
  Eacute: "É",
  Ecirc: "Ê",
  Euml: "Ë",
  Igrave: "Ì",
  Iacute: "Í",
  Icirc: "Î",
  Iuml: "Ï",
  ETH: "Ð",
  Ntilde: "Ñ",
  Ograve: "Ò",
  Oacute: "Ó",
  Ocirc: "Ô",
  Otilde: "Õ",
  Ouml: "Ö",
  times: "×",
  Oslash: "Ø",
  Ugrave: "Ù",
  Uacute: "Ú",
  Ucirc: "Û",
  Uuml: "Ü",
  Yacute: "Ý",
  THORN: "Þ",
  szlig: "ß",
  agrave: "à",
  aacute: "á",
  acirc: "â",
  atilde: "ã",
  auml: "ä",
  aring: "å",
  aelig: "æ",
  ccedil: "ç",
  egrave: "è",
  eacute: "é",
  ecirc: "ê",
  euml: "ë",
  igrave: "ì",
  iacute: "í",
  icirc: "î",
  iuml: "ï",
  eth: "ð",
  ntilde: "ñ",
  ograve: "ò",
  oacute: "ó",
  ocirc: "ô",
  otilde: "õ",
  ouml: "ö",
  divide: "÷",
  oslash: "ø",
  ugrave: "ù",
  uacute: "ú",
  ucirc: "û",
  uuml: "ü",
  yacute: "ý",
  thorn: "þ",
  yuml: "ÿ",
  fnof: "ƒ",
  Alpha: "Α",
  Beta: "Β",
  Gamma: "Γ",
  Delta: "Δ",
  Epsilon: "Ε",
  Zeta: "Ζ",
  Eta: "Η",
  Theta: "Θ",
  Iota: "Ι",
  Kappa: "Κ",
  Lambda: "Λ",
  Mu: "Μ",
  Nu: "Ν",
  Xi: "Ξ",
  Omicron: "Ο",
  Pi: "Π",
  Rho: "Ρ",
  Sigma: "Σ",
  Tau: "Τ",
  Upsilon: "Υ",
  Phi: "Φ",
  Chi: "Χ",
  Psi: "Ψ",
  Omega: "Ω",
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  omicron: "ο",
  pi: "π",
  rho: "ρ",
  sigmaf: "ς",
  sigma: "σ",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  thetasym: "ϑ",
  upsih: "ϒ",
  piv: "ϖ",
  bull: "•",
  hellip: "…",
  prime: "′",
  Prime: "″",
  oline: "‾",
  frasl: "⁄",
  weierp: "℘",
  image: "ℑ",
  real: "ℜ",
  trade: "™",
  alefsym: "ℵ",
  larr: "←",
  uarr: "↑",
  rarr: "→",
  darr: "↓",
  harr: "↔",
  crarr: "↵",
  lArr: "⇐",
  uArr: "⇑",
  rArr: "⇒",
  dArr: "⇓",
  hArr: "⇔",
  forall: "∀",
  part: "∂",
  exist: "∃",
  empty: "∅",
  nabla: "∇",
  isin: "∈",
  notin: "∉",
  ni: "∋",
  prod: "∏",
  sum: "∑",
  minus: "−",
  lowast: "∗",
  radic: "√",
  prop: "∝",
  infin: "∞",
  ang: "∠",
  and: "∧",
  or: "∨",
  cap: "∩",
  cup: "∪",
  int: "∫",
  there4: "∴",
  sim: "∼",
  cong: "≅",
  asymp: "≈",
  ne: "≠",
  equiv: "≡",
  le: "≤",
  ge: "≥",
  sub: "⊂",
  sup: "⊃",
  nsub: "⊄",
  sube: "⊆",
  supe: "⊇",
  oplus: "⊕",
  otimes: "⊗",
  perp: "⊥",
  sdot: "⋅",
  lceil: "⌈",
  rceil: "⌉",
  lfloor: "⌊",
  rfloor: "⌋",
  lang: "〈",
  rang: "〉",
  loz: "◊",
  spades: "♠",
  clubs: "♣",
  hearts: "♥",
  diams: "♦",
  quot: '"',
  amp: "&",
  lt: "<",
  gt: ">",
  OElig: "Œ",
  oelig: "œ",
  Scaron: "Š",
  scaron: "š",
  Yuml: "Ÿ",
  circ: "ˆ",
  tilde: "˜",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  zwnj: "‌",
  zwj: "‍",
  lrm: "‎",
  rlm: "‏",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  dagger: "†",
  Dagger: "‡",
  permil: "‰",
  lsaquo: "‹",
  rsaquo: "›",
  euro: "€"
}, us = [
  "cent",
  "copy",
  "divide",
  "gt",
  "lt",
  "not",
  "para",
  "times"
], yr = {}.hasOwnProperty, $t = {};
let Te;
for (Te in dt)
  yr.call(dt, Te) && ($t[dt[Te]] = Te);
const ds = /[^\dA-Za-z]/;
function fs(t, e, n, r) {
  const o = String.fromCharCode(t);
  if (yr.call($t, o)) {
    const s = $t[o], a = "&" + s;
    return n && cs.includes(s) && !us.includes(s) && (!r || e && e !== 61 && ds.test(String.fromCharCode(e))) ? a : a + ";";
  }
  return "";
}
function hs(t, e, n) {
  const r = n.omitOptionalSemicolons && e !== 59;
  let o = as(t, e, r), s;
  if ((n.useNamedReferences || n.useShortestReferences) && (s = fs(t, e, r, n.attribute)), (n.useShortestReferences || !s) && n.useShortestReferences) {
    const a = ls(t, e, r);
    a.length < o.length && (o = a);
  }
  return s && (!n.useShortestReferences || s.length < o.length) ? s : o;
}
function he(t, e) {
  return ns(t, Object.assign({ format: hs }, e));
}
const ps = /^>|^->|<!--|-->|--!>|<!-$/g, gs = [">"], ms = ["<", ">"];
function bs(t, e, n, r) {
  return r.settings.bogusComments ? "<?" + he(
    t.value,
    Object.assign({}, r.settings.characterReferences, {
      subset: gs
    })
  ) + ">" : "<!--" + t.value.replace(ps, o) + "-->";
  function o(s) {
    return he(
      s,
      Object.assign({}, r.settings.characterReferences, {
        subset: ms
      })
    );
  }
}
function ys(t, e, n, r) {
  return "<!" + (r.settings.upperDoctype ? "DOCTYPE" : "doctype") + (r.settings.tightDoctype ? "" : " ") + "html>";
}
function gn(t, e) {
  const n = String(t);
  if (typeof e != "string")
    throw new TypeError("Expected character");
  let r = 0, o = n.indexOf(e);
  for (; o !== -1; )
    r++, o = n.indexOf(e, o + e.length);
  return r;
}
function ws(t, e) {
  const n = e || {};
  return (t[t.length - 1] === "" ? [...t, ""] : t).join(
    (n.padRight ? " " : "") + "," + (n.padLeft === !1 ? "" : " ")
  ).trim();
}
function Cs(t) {
  return t.join(" ").trim();
}
const ks = /[ \t\n\f\r]/g;
function jt(t) {
  return typeof t == "object" ? t.type === "text" ? mn(t.value) : !1 : mn(t);
}
function mn(t) {
  return t.replace(ks, "") === "";
}
const R = Cr(1), wr = Cr(-1), _s = [];
function Cr(t) {
  return e;
  function e(n, r, o) {
    const s = n ? n.children : _s;
    let a = (r || 0) + t, l = s[a];
    if (!o)
      for (; l && jt(l); )
        a += t, l = s[a];
    return l;
  }
}
const Ss = {}.hasOwnProperty;
function kr(t) {
  return e;
  function e(n, r, o) {
    return Ss.call(t, n.tagName) && t[n.tagName](n, r, o);
  }
}
const Ht = kr({
  body: xs,
  caption: ft,
  colgroup: ft,
  dd: Rs,
  dt: As,
  head: ft,
  html: vs,
  li: Es,
  optgroup: Ns,
  option: Ls,
  p: Is,
  rp: bn,
  rt: bn,
  tbody: Ps,
  td: yn,
  tfoot: Ts,
  th: yn,
  thead: $s,
  tr: Bs
});
function ft(t, e, n) {
  const r = R(n, e, !0);
  return !r || r.type !== "comment" && !(r.type === "text" && jt(r.value.charAt(0)));
}
function vs(t, e, n) {
  const r = R(n, e);
  return !r || r.type !== "comment";
}
function xs(t, e, n) {
  const r = R(n, e);
  return !r || r.type !== "comment";
}
function Is(t, e, n) {
  const r = R(n, e);
  return r ? r.type === "element" && (r.tagName === "address" || r.tagName === "article" || r.tagName === "aside" || r.tagName === "blockquote" || r.tagName === "details" || r.tagName === "div" || r.tagName === "dl" || r.tagName === "fieldset" || r.tagName === "figcaption" || r.tagName === "figure" || r.tagName === "footer" || r.tagName === "form" || r.tagName === "h1" || r.tagName === "h2" || r.tagName === "h3" || r.tagName === "h4" || r.tagName === "h5" || r.tagName === "h6" || r.tagName === "header" || r.tagName === "hgroup" || r.tagName === "hr" || r.tagName === "main" || r.tagName === "menu" || r.tagName === "nav" || r.tagName === "ol" || r.tagName === "p" || r.tagName === "pre" || r.tagName === "section" || r.tagName === "table" || r.tagName === "ul") : !n || // Confusing parent.
  !(n.type === "element" && (n.tagName === "a" || n.tagName === "audio" || n.tagName === "del" || n.tagName === "ins" || n.tagName === "map" || n.tagName === "noscript" || n.tagName === "video" || // Custom element.
  n.tagName.includes("-")));
}
function Es(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && r.tagName === "li";
}
function As(t, e, n) {
  const r = R(n, e);
  return !!(r && r.type === "element" && (r.tagName === "dt" || r.tagName === "dd"));
}
function Rs(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && (r.tagName === "dt" || r.tagName === "dd");
}
function bn(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && (r.tagName === "rp" || r.tagName === "rt");
}
function Ns(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && r.tagName === "optgroup";
}
function Ls(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && (r.tagName === "option" || r.tagName === "optgroup");
}
function $s(t, e, n) {
  const r = R(n, e);
  return !!(r && r.type === "element" && (r.tagName === "tbody" || r.tagName === "tfoot"));
}
function Ps(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && (r.tagName === "tbody" || r.tagName === "tfoot");
}
function Ts(t, e, n) {
  return !R(n, e);
}
function Bs(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && r.tagName === "tr";
}
function yn(t, e, n) {
  const r = R(n, e);
  return !r || r.type === "element" && (r.tagName === "td" || r.tagName === "th");
}
const Ms = kr({
  body: Gs,
  colgroup: Ds,
  head: Os,
  html: Fs,
  tbody: Us
});
function Fs(t) {
  const e = R(t, -1);
  return !e || e.type !== "comment";
}
function Os(t) {
  const e = /* @__PURE__ */ new Set();
  for (const r of t.children)
    if (r.type === "element" && (r.tagName === "base" || r.tagName === "title")) {
      if (e.has(r.tagName)) return !1;
      e.add(r.tagName);
    }
  const n = t.children[0];
  return !n || n.type === "element";
}
function Gs(t) {
  const e = R(t, -1, !0);
  return !e || e.type !== "comment" && !(e.type === "text" && jt(e.value.charAt(0))) && !(e.type === "element" && (e.tagName === "meta" || e.tagName === "link" || e.tagName === "script" || e.tagName === "style" || e.tagName === "template"));
}
function Ds(t, e, n) {
  const r = wr(n, e);
  if (n && r && r.type === "element" && r.tagName === "colgroup" && Ht(r, n.children.indexOf(r), n))
    return !1;
  const o = R(t, -1, !0);
  return !!(o && o.type === "element" && o.tagName === "col");
}
function Us(t, e, n) {
  const r = wr(n, e);
  if (n && r && r.type === "element" && (r.tagName === "thead" || r.tagName === "tbody") && Ht(r, n.children.indexOf(r), n))
    return !1;
  const o = R(t, -1);
  return !!(o && o.type === "element" && o.tagName === "tr");
}
const Be = {
  // See: <https://html.spec.whatwg.org/#attribute-name-state>.
  name: [
    [`	
\f\r &/=>`.split(""), `	
\f\r "&'/=>\``.split("")],
    [`\0	
\f\r "&'/<=>`.split(""), `\0	
\f\r "&'/<=>\``.split("")]
  ],
  // See: <https://html.spec.whatwg.org/#attribute-value-(unquoted)-state>.
  unquoted: [
    [`	
\f\r &>`.split(""), `\0	
\f\r "&'<=>\``.split("")],
    [`\0	
\f\r "&'<=>\``.split(""), `\0	
\f\r "&'<=>\``.split("")]
  ],
  // See: <https://html.spec.whatwg.org/#attribute-value-(single-quoted)-state>.
  single: [
    ["&'".split(""), "\"&'`".split("")],
    ["\0&'".split(""), "\0\"&'`".split("")]
  ],
  // See: <https://html.spec.whatwg.org/#attribute-value-(double-quoted)-state>.
  double: [
    ['"&'.split(""), "\"&'`".split("")],
    ['\0"&'.split(""), "\0\"&'`".split("")]
  ]
}, js = /* @__PURE__ */ new Set(["desc", "foreignObject", "title"]);
function Hs(t, e, n, r) {
  const { schema: o } = r, s = o.space === "svg" ? !1 : r.settings.omitOptionalTags;
  let a = o.space === "svg" ? r.settings.closeEmptyElements : r.settings.voids.includes(t.tagName.toLowerCase());
  const l = [];
  o.space === "html" && t.tagName === "svg" && (r.schema = br);
  const i = Ws(r, t.properties);
  r.schema.space === "svg" && js.has(t.tagName) && (r.schema = mr);
  const c = r.all(
    o.space === "html" && t.tagName === "template" ? t.content : t
  );
  if (r.schema = o, c && (a = !1), i || !s || !Ms(t, e, n)) {
    if (l.push("<", t.tagName, i ? " " + i : ""), a && (o.space === "svg" || r.settings.closeSelfClosing)) {
      const u = i.charAt(i.length - 1);
      (!r.settings.tightSelfClosing || u === "/" || u && u !== '"' && u !== "'") && l.push(" "), l.push("/");
    }
    l.push(">");
  }
  return l.push(c), !a && (!s || !Ht(t, e, n)) && l.push("</" + t.tagName + ">"), l.join("");
}
function Ws(t, e) {
  const n = [];
  let r = -1, o;
  if (e) {
    for (o in e)
      if (e[o] !== null && e[o] !== void 0) {
        const s = zs(t, o, e[o]);
        s && n.push(s);
      }
  }
  for (; ++r < n.length; ) {
    const s = t.settings.tightAttributes ? n[r].charAt(n[r].length - 1) : void 0;
    r !== n.length - 1 && s !== '"' && s !== "'" && (n[r] += " ");
  }
  return n.join("");
}
function zs(t, e, n) {
  const r = Xo(t.schema, e), o = t.settings.allowParseErrors && t.schema.space === "html" ? 0 : 1, s = t.settings.allowDangerousCharacters ? 0 : 1;
  if (r.overloadedBoolean && (n === r.attribute || n === "") ? n = !0 : (r.boolean || r.overloadedBoolean) && (typeof n != "string" || n === r.attribute || n === "") && (n = !!n), n == null || n === !1 || typeof n == "number" && Number.isNaN(n))
    return "";
  const a = he(
    r.attribute,
    Object.assign({}, t.settings.characterReferences, {
      // Always encode without parse errors in non-HTML.
      subset: Be.name[o][s]
    })
  );
  if (n === !0 || (n = Array.isArray(n) ? (r.commaSeparated ? ws : Cs)(n, {
    padLeft: !t.settings.tightCommaSeparatedLists
  }) : String(n), t.settings.collapseEmptyAttributes && !n)) return a;
  let l;
  if (t.settings.preferUnquoted && (l = he(
    n,
    Object.assign({}, t.settings.characterReferences, {
      attribute: !0,
      subset: Be.unquoted[o][s]
    })
  )), l !== n) {
    let { quote: i } = t;
    t.settings.quoteSmart && gn(n, i) > gn(n, t.alternative) && (i = t.alternative), l = i + he(
      n,
      Object.assign({}, t.settings.characterReferences, {
        // Always encode without parse errors in non-HTML.
        subset: (i === "'" ? Be.single : Be.double)[o][s],
        attribute: !0
      })
    ) + i;
  }
  return a + (l && "=" + l);
}
const qs = ["<", "&"], Vs = /* @__PURE__ */ new Set([
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
  "script",
  "style",
  "xmp"
]);
function _r(t, e, n, r) {
  return n && n.type === "element" && r.schema.space === "html" && Vs.has(n.tagName) ? t.value : he(
    t.value,
    Object.assign({}, r.settings.characterReferences, {
      subset: qs
    })
  );
}
function Xs(t, e, n, r) {
  return r.settings.allowDangerousHtml ? t.value : _r(t, e, n, r);
}
function Ks(t, e, n, r) {
  return r.all(t);
}
const Qs = Zo("type", {
  invalid: Zs,
  unknown: Ys,
  handlers: { comment: bs, doctype: ys, element: Hs, raw: Xs, root: Ks, text: _r }
});
function Zs(t) {
  throw new Error("Expected node, not `" + t + "`");
}
function Ys(t) {
  const e = (
    /** @type {Nodes} */
    t
  );
  throw new Error("Cannot compile unknown node `" + e.type + "`");
}
const Js = {}, ea = {}, ta = [];
function na(t, e) {
  const n = e || Js, r = n.quote || '"';
  if (r !== '"' && r !== "'")
    throw new Error("Invalid quote `" + r + "`, expected `'` or `\"`");
  const o = r === '"' ? "'" : '"';
  return {
    one: ra,
    all: oa,
    settings: {
      omitOptionalTags: n.omitOptionalTags || !1,
      allowParseErrors: n.allowParseErrors || !1,
      allowDangerousCharacters: n.allowDangerousCharacters || !1,
      quoteSmart: n.quoteSmart || !1,
      preferUnquoted: n.preferUnquoted || !1,
      tightAttributes: n.tightAttributes || !1,
      upperDoctype: n.upperDoctype || !1,
      tightDoctype: n.tightDoctype || !1,
      bogusComments: n.bogusComments || !1,
      tightCommaSeparatedLists: n.tightCommaSeparatedLists || !1,
      tightSelfClosing: n.tightSelfClosing || !1,
      collapseEmptyAttributes: n.collapseEmptyAttributes || !1,
      allowDangerousHtml: n.allowDangerousHtml || !1,
      voids: n.voids || jo,
      characterReferences: n.characterReferences || ea,
      closeSelfClosing: n.closeSelfClosing || !1,
      closeEmptyElements: n.closeEmptyElements || !1
    },
    schema: n.space === "svg" ? br : mr,
    quote: r,
    alternative: o
  }.one(
    Array.isArray(t) ? { type: "root", children: t } : t,
    void 0,
    void 0
  );
}
function ra(t, e, n) {
  return Qs(t, e, n, this);
}
function oa(t) {
  const e = [], n = t && t.children || ta;
  let r = -1;
  for (; ++r < n.length; )
    e[r] = this.one(n[r], r, t);
  return e.join("");
}
function Ve(t, e) {
  const n = typeof t == "string" ? {} : { ...t.colorReplacements }, r = typeof t == "string" ? t : t.name;
  for (const [o, s] of Object.entries(e?.colorReplacements || {}))
    typeof s == "string" ? n[o] = s : o === r && Object.assign(n, s);
  return n;
}
function Y(t, e) {
  return t && (e?.[t?.toLowerCase()] || t);
}
function sa(t) {
  return Array.isArray(t) ? t : [t];
}
async function Sr(t) {
  return Promise.resolve(typeof t == "function" ? t() : t).then((e) => e.default || e);
}
function Wt(t) {
  return !t || ["plaintext", "txt", "text", "plain"].includes(t);
}
function aa(t) {
  return t === "ansi" || Wt(t);
}
function zt(t) {
  return t === "none";
}
function ia(t) {
  return zt(t);
}
function vr(t, e) {
  if (!e)
    return t;
  t.properties ||= {}, t.properties.class ||= [], typeof t.properties.class == "string" && (t.properties.class = t.properties.class.split(/\s+/g)), Array.isArray(t.properties.class) || (t.properties.class = []);
  const n = Array.isArray(e) ? e : e.split(/\s+/g);
  for (const r of n)
    r && !t.properties.class.includes(r) && t.properties.class.push(r);
  return t;
}
function Je(t, e = !1) {
  if (t.length === 0)
    return [["", 0]];
  const n = t.split(/(\r?\n)/g);
  let r = 0;
  const o = [];
  for (let s = 0; s < n.length; s += 2) {
    const a = e ? n[s] + (n[s + 1] || "") : n[s];
    o.push([a, r]), r += n[s].length, r += n[s + 1]?.length || 0;
  }
  return o;
}
function la(t) {
  const e = Je(t, !0).map(([o]) => o);
  function n(o) {
    if (o === t.length)
      return {
        line: e.length - 1,
        character: e[e.length - 1].length
      };
    let s = o, a = 0;
    for (const l of e) {
      if (s < l.length)
        break;
      s -= l.length, a++;
    }
    return { line: a, character: s };
  }
  function r(o, s) {
    let a = 0;
    for (let l = 0; l < o; l++)
      a += e[l].length;
    return a += s, a;
  }
  return {
    lines: e,
    indexToPos: n,
    posToIndex: r
  };
}
const qt = "light-dark()", ca = ["color", "background-color"];
function ua(t, e) {
  let n = 0;
  const r = [];
  for (const o of e)
    o > n && r.push({
      ...t,
      content: t.content.slice(n, o),
      offset: t.offset + n
    }), n = o;
  return n < t.content.length && r.push({
    ...t,
    content: t.content.slice(n),
    offset: t.offset + n
  }), r;
}
function da(t, e) {
  const n = Array.from(e instanceof Set ? e : new Set(e)).sort((r, o) => r - o);
  return n.length ? t.map((r) => r.flatMap((o) => {
    const s = n.filter((a) => o.offset < a && a < o.offset + o.content.length).map((a) => a - o.offset).sort((a, l) => a - l);
    return s.length ? ua(o, s) : o;
  })) : t;
}
function fa(t, e, n, r, o = "css-vars") {
  const s = {
    content: t.content,
    explanation: t.explanation,
    offset: t.offset
  }, a = e.map((u) => Xe(t.variants[u])), l = new Set(a.flatMap((u) => Object.keys(u))), i = {}, c = (u, d) => {
    const f = d === "color" ? "" : d === "background-color" ? "-bg" : `-${d}`;
    return n + e[u] + (d === "color" ? "" : f);
  };
  return a.forEach((u, d) => {
    for (const f of l) {
      const p = u[f] || "inherit";
      if (d === 0 && r && ca.includes(f))
        if (r === qt && a.length > 1) {
          const h = e.findIndex((C) => C === "light"), b = e.findIndex((C) => C === "dark");
          if (h === -1 || b === -1)
            throw new N('When using `defaultColor: "light-dark()"`, you must provide both `light` and `dark` themes');
          const w = a[h][f] || "inherit", m = a[b][f] || "inherit";
          i[f] = `light-dark(${w}, ${m})`, o === "css-vars" && (i[c(d, f)] = p);
        } else
          i[f] = p;
      else
        o === "css-vars" && (i[c(d, f)] = p);
    }
  }), s.htmlStyle = i, s;
}
function Xe(t) {
  const e = {};
  if (t.color && (e.color = t.color), t.bgColor && (e["background-color"] = t.bgColor), t.fontStyle) {
    t.fontStyle & P.Italic && (e["font-style"] = "italic"), t.fontStyle & P.Bold && (e["font-weight"] = "bold");
    const n = [];
    t.fontStyle & P.Underline && n.push("underline"), t.fontStyle & P.Strikethrough && n.push("line-through"), n.length && (e["text-decoration"] = n.join(" "));
  }
  return e;
}
function Pt(t) {
  return typeof t == "string" ? t : Object.entries(t).map(([e, n]) => `${e}:${n}`).join(";");
}
const xr = /* @__PURE__ */ new WeakMap();
function et(t, e) {
  xr.set(t, e);
}
function Ee(t) {
  return xr.get(t);
}
class me {
  /**
   * Theme to Stack mapping
   */
  _stacks = {};
  lang;
  get themes() {
    return Object.keys(this._stacks);
  }
  get theme() {
    return this.themes[0];
  }
  get _stack() {
    return this._stacks[this.theme];
  }
  /**
   * Static method to create a initial grammar state.
   */
  static initial(e, n) {
    return new me(
      Object.fromEntries(sa(n).map((r) => [r, At])),
      e
    );
  }
  constructor(...e) {
    if (e.length === 2) {
      const [n, r] = e;
      this.lang = r, this._stacks = n;
    } else {
      const [n, r, o] = e;
      this.lang = r, this._stacks = { [o]: n };
    }
  }
  /**
   * Get the internal stack object.
   * @internal
   */
  getInternalStack(e = this.theme) {
    return this._stacks[e];
  }
  getScopes(e = this.theme) {
    return ha(this._stacks[e]);
  }
  toJSON() {
    return {
      lang: this.lang,
      theme: this.theme,
      themes: this.themes,
      scopes: this.getScopes()
    };
  }
}
function ha(t) {
  const e = [], n = /* @__PURE__ */ new Set();
  function r(o) {
    if (n.has(o))
      return;
    n.add(o);
    const s = o?.nameScopesList?.scopeName;
    s && e.push(s), o.parent && r(o.parent);
  }
  return r(t), e;
}
function pa(t, e) {
  if (!(t instanceof me))
    throw new N("Invalid grammar state");
  return t.getInternalStack(e);
}
function ga() {
  const t = /* @__PURE__ */ new WeakMap();
  function e(n) {
    if (!t.has(n.meta)) {
      let r = function(a) {
        if (typeof a == "number") {
          if (a < 0 || a > n.source.length)
            throw new N(`Invalid decoration offset: ${a}. Code length: ${n.source.length}`);
          return {
            ...o.indexToPos(a),
            offset: a
          };
        } else {
          const l = o.lines[a.line];
          if (l === void 0)
            throw new N(`Invalid decoration position ${JSON.stringify(a)}. Lines length: ${o.lines.length}`);
          let i = a.character;
          if (i < 0 && (i = l.length + i), i < 0 || i > l.length)
            throw new N(`Invalid decoration position ${JSON.stringify(a)}. Line ${a.line} length: ${l.length}`);
          return {
            ...a,
            character: i,
            offset: o.posToIndex(a.line, i)
          };
        }
      };
      const o = la(n.source), s = (n.options.decorations || []).map((a) => ({
        ...a,
        start: r(a.start),
        end: r(a.end)
      }));
      ma(s), t.set(n.meta, {
        decorations: s,
        converter: o,
        source: n.source
      });
    }
    return t.get(n.meta);
  }
  return {
    name: "shiki:decorations",
    tokens(n) {
      if (!this.options.decorations?.length)
        return;
      const o = e(this).decorations.flatMap((a) => [a.start.offset, a.end.offset]);
      return da(n, o);
    },
    code(n) {
      if (!this.options.decorations?.length)
        return;
      const r = e(this), o = Array.from(n.children).filter((u) => u.type === "element" && u.tagName === "span");
      if (o.length !== r.converter.lines.length)
        throw new N(`Number of lines in code element (${o.length}) does not match the number of lines in the source (${r.converter.lines.length}). Failed to apply decorations.`);
      function s(u, d, f, p) {
        const h = o[u];
        let b = "", w = -1, m = -1;
        if (d === 0 && (w = 0), f === 0 && (m = 0), f === Number.POSITIVE_INFINITY && (m = h.children.length), w === -1 || m === -1)
          for (let y = 0; y < h.children.length; y++)
            b += Ir(h.children[y]), w === -1 && b.length === d && (w = y + 1), m === -1 && b.length === f && (m = y + 1);
        if (w === -1)
          throw new N(`Failed to find start index for decoration ${JSON.stringify(p.start)}`);
        if (m === -1)
          throw new N(`Failed to find end index for decoration ${JSON.stringify(p.end)}`);
        const C = h.children.slice(w, m);
        if (!p.alwaysWrap && C.length === h.children.length)
          l(h, p, "line");
        else if (!p.alwaysWrap && C.length === 1 && C[0].type === "element")
          l(C[0], p, "token");
        else {
          const y = {
            type: "element",
            tagName: "span",
            properties: {},
            children: C
          };
          l(y, p, "wrapper"), h.children.splice(w, C.length, y);
        }
      }
      function a(u, d) {
        o[u] = l(o[u], d, "line");
      }
      function l(u, d, f) {
        const p = d.properties || {}, h = d.transform || ((b) => b);
        return u.tagName = d.tagName || "span", u.properties = {
          ...u.properties,
          ...p,
          class: u.properties.class
        }, d.properties?.class && vr(u, d.properties.class), u = h(u, f) || u, u;
      }
      const i = [], c = r.decorations.sort((u, d) => d.start.offset - u.start.offset || u.end.offset - d.end.offset);
      for (const u of c) {
        const { start: d, end: f } = u;
        if (d.line === f.line)
          s(d.line, d.character, f.character, u);
        else if (d.line < f.line) {
          s(d.line, d.character, Number.POSITIVE_INFINITY, u);
          for (let p = d.line + 1; p < f.line; p++)
            i.unshift(() => a(p, u));
          s(f.line, 0, f.character, u);
        }
      }
      i.forEach((u) => u());
    }
  };
}
function ma(t) {
  for (let e = 0; e < t.length; e++) {
    const n = t[e];
    if (n.start.offset > n.end.offset)
      throw new N(`Invalid decoration range: ${JSON.stringify(n.start)} - ${JSON.stringify(n.end)}`);
    for (let r = e + 1; r < t.length; r++) {
      const o = t[r], s = n.start.offset <= o.start.offset && o.start.offset < n.end.offset, a = n.start.offset < o.end.offset && o.end.offset <= n.end.offset, l = o.start.offset <= n.start.offset && n.start.offset < o.end.offset, i = o.start.offset < n.end.offset && n.end.offset <= o.end.offset;
      if (s || a || l || i) {
        if (s && a || l && i || l && n.start.offset === n.end.offset || a && o.start.offset === o.end.offset)
          continue;
        throw new N(`Decorations ${JSON.stringify(n.start)} and ${JSON.stringify(o.start)} intersect.`);
      }
    }
  }
}
function Ir(t) {
  return t.type === "text" ? t.value : t.type === "element" ? t.children.map(Ir).join("") : "";
}
const ba = [
  /* @__PURE__ */ ga()
];
function Ke(t) {
  const e = ya(t.transformers || []);
  return [
    ...e.pre,
    ...e.normal,
    ...e.post,
    ...ba
  ];
}
function ya(t) {
  const e = [], n = [], r = [];
  for (const o of t)
    switch (o.enforce) {
      case "pre":
        e.push(o);
        break;
      case "post":
        n.push(o);
        break;
      default:
        r.push(o);
    }
  return { pre: e, post: n, normal: r };
}
var ne = [
  "black",
  "red",
  "green",
  "yellow",
  "blue",
  "magenta",
  "cyan",
  "white",
  "brightBlack",
  "brightRed",
  "brightGreen",
  "brightYellow",
  "brightBlue",
  "brightMagenta",
  "brightCyan",
  "brightWhite"
], ht = {
  1: "bold",
  2: "dim",
  3: "italic",
  4: "underline",
  7: "reverse",
  8: "hidden",
  9: "strikethrough"
};
function wa(t, e) {
  const n = t.indexOf("\x1B", e);
  if (n !== -1 && t[n + 1] === "[") {
    const r = t.indexOf("m", n);
    if (r !== -1)
      return {
        sequence: t.substring(n + 2, r).split(";"),
        startPosition: n,
        position: r + 1
      };
  }
  return {
    position: t.length
  };
}
function wn(t) {
  const e = t.shift();
  if (e === "2") {
    const n = t.splice(0, 3).map((r) => Number.parseInt(r));
    return n.length !== 3 || n.some((r) => Number.isNaN(r)) ? void 0 : {
      type: "rgb",
      rgb: n
    };
  } else if (e === "5") {
    const n = t.shift();
    if (n)
      return { type: "table", index: Number(n) };
  }
}
function Ca(t) {
  const e = [];
  for (; t.length > 0; ) {
    const n = t.shift();
    if (!n)
      continue;
    const r = Number.parseInt(n);
    if (!Number.isNaN(r))
      if (r === 0)
        e.push({ type: "resetAll" });
      else if (r <= 9)
        ht[r] && e.push({
          type: "setDecoration",
          value: ht[r]
        });
      else if (r <= 29) {
        const o = ht[r - 20];
        o && (e.push({
          type: "resetDecoration",
          value: o
        }), o === "dim" && e.push({
          type: "resetDecoration",
          value: "bold"
        }));
      } else if (r <= 37)
        e.push({
          type: "setForegroundColor",
          value: { type: "named", name: ne[r - 30] }
        });
      else if (r === 38) {
        const o = wn(t);
        o && e.push({
          type: "setForegroundColor",
          value: o
        });
      } else if (r === 39)
        e.push({
          type: "resetForegroundColor"
        });
      else if (r <= 47)
        e.push({
          type: "setBackgroundColor",
          value: { type: "named", name: ne[r - 40] }
        });
      else if (r === 48) {
        const o = wn(t);
        o && e.push({
          type: "setBackgroundColor",
          value: o
        });
      } else r === 49 ? e.push({
        type: "resetBackgroundColor"
      }) : r === 53 ? e.push({
        type: "setDecoration",
        value: "overline"
      }) : r === 55 ? e.push({
        type: "resetDecoration",
        value: "overline"
      }) : r >= 90 && r <= 97 ? e.push({
        type: "setForegroundColor",
        value: { type: "named", name: ne[r - 90 + 8] }
      }) : r >= 100 && r <= 107 && e.push({
        type: "setBackgroundColor",
        value: { type: "named", name: ne[r - 100 + 8] }
      });
  }
  return e;
}
function ka() {
  let t = null, e = null, n = /* @__PURE__ */ new Set();
  return {
    parse(r) {
      const o = [];
      let s = 0;
      do {
        const a = wa(r, s), l = a.sequence ? r.substring(s, a.startPosition) : r.substring(s);
        if (l.length > 0 && o.push({
          value: l,
          foreground: t,
          background: e,
          decorations: new Set(n)
        }), a.sequence) {
          const i = Ca(a.sequence);
          for (const c of i)
            c.type === "resetAll" ? (t = null, e = null, n.clear()) : c.type === "resetForegroundColor" ? t = null : c.type === "resetBackgroundColor" ? e = null : c.type === "resetDecoration" && n.delete(c.value);
          for (const c of i)
            c.type === "setForegroundColor" ? t = c.value : c.type === "setBackgroundColor" ? e = c.value : c.type === "setDecoration" && n.add(c.value);
        }
        s = a.position;
      } while (s < r.length);
      return o;
    }
  };
}
var _a = {
  black: "#000000",
  red: "#bb0000",
  green: "#00bb00",
  yellow: "#bbbb00",
  blue: "#0000bb",
  magenta: "#ff00ff",
  cyan: "#00bbbb",
  white: "#eeeeee",
  brightBlack: "#555555",
  brightRed: "#ff5555",
  brightGreen: "#00ff00",
  brightYellow: "#ffff55",
  brightBlue: "#5555ff",
  brightMagenta: "#ff55ff",
  brightCyan: "#55ffff",
  brightWhite: "#ffffff"
};
function Sa(t = _a) {
  function e(l) {
    return t[l];
  }
  function n(l) {
    return `#${l.map((i) => Math.max(0, Math.min(i, 255)).toString(16).padStart(2, "0")).join("")}`;
  }
  let r;
  function o() {
    if (r)
      return r;
    r = [];
    for (let c = 0; c < ne.length; c++)
      r.push(e(ne[c]));
    let l = [0, 95, 135, 175, 215, 255];
    for (let c = 0; c < 6; c++)
      for (let u = 0; u < 6; u++)
        for (let d = 0; d < 6; d++)
          r.push(n([l[c], l[u], l[d]]));
    let i = 8;
    for (let c = 0; c < 24; c++, i += 10)
      r.push(n([i, i, i]));
    return r;
  }
  function s(l) {
    return o()[l];
  }
  function a(l) {
    switch (l.type) {
      case "named":
        return e(l.name);
      case "rgb":
        return n(l.rgb);
      case "table":
        return s(l.index);
    }
  }
  return {
    value: a
  };
}
const va = {
  black: "#000000",
  red: "#cd3131",
  green: "#0DBC79",
  yellow: "#E5E510",
  blue: "#2472C8",
  magenta: "#BC3FBC",
  cyan: "#11A8CD",
  white: "#E5E5E5",
  brightBlack: "#666666",
  brightRed: "#F14C4C",
  brightGreen: "#23D18B",
  brightYellow: "#F5F543",
  brightBlue: "#3B8EEA",
  brightMagenta: "#D670D6",
  brightCyan: "#29B8DB",
  brightWhite: "#FFFFFF"
};
function xa(t, e, n) {
  const r = Ve(t, n), o = Je(e), s = Object.fromEntries(
    ne.map((i) => {
      const c = `terminal.ansi${i[0].toUpperCase()}${i.substring(1)}`, u = t.colors?.[c];
      return [i, u || va[i]];
    })
  ), a = Sa(s), l = ka();
  return o.map(
    (i) => l.parse(i[0]).map((c) => {
      let u, d;
      c.decorations.has("reverse") ? (u = c.background ? a.value(c.background) : t.bg, d = c.foreground ? a.value(c.foreground) : t.fg) : (u = c.foreground ? a.value(c.foreground) : t.fg, d = c.background ? a.value(c.background) : void 0), u = Y(u, r), d = Y(d, r), c.decorations.has("dim") && (u = Ia(u));
      let f = P.None;
      return c.decorations.has("bold") && (f |= P.Bold), c.decorations.has("italic") && (f |= P.Italic), c.decorations.has("underline") && (f |= P.Underline), c.decorations.has("strikethrough") && (f |= P.Strikethrough), {
        content: c.value,
        offset: i[1],
        // TODO: more accurate offset? might need to fork ansi-sequence-parser
        color: u,
        bgColor: d,
        fontStyle: f
      };
    })
  );
}
function Ia(t) {
  const e = t.match(/#([0-9a-f]{3,8})/i);
  if (e) {
    const r = e[1];
    if (r.length === 8) {
      const o = Math.round(Number.parseInt(r.slice(6, 8), 16) / 2).toString(16).padStart(2, "0");
      return `#${r.slice(0, 6)}${o}`;
    } else {
      if (r.length === 6)
        return `#${r}80`;
      if (r.length === 4) {
        const o = r[0], s = r[1], a = r[2], l = r[3], i = Math.round(Number.parseInt(`${l}${l}`, 16) / 2).toString(16).padStart(2, "0");
        return `#${o}${o}${s}${s}${a}${a}${i}`;
      } else if (r.length === 3) {
        const o = r[0], s = r[1], a = r[2];
        return `#${o}${o}${s}${s}${a}${a}80`;
      }
    }
  }
  const n = t.match(/var\((--[\w-]+-ansi-[\w-]+)\)/);
  return n ? `var(${n[1]}-dim)` : t;
}
function Vt(t, e, n = {}) {
  const {
    theme: r = t.getLoadedThemes()[0]
  } = n, o = t.resolveLangAlias(n.lang || "text");
  if (Wt(o) || zt(r))
    return Je(e).map((i) => [{ content: i[0], offset: i[1] }]);
  const { theme: s, colorMap: a } = t.setTheme(r);
  if (o === "ansi")
    return xa(s, e, n);
  const l = t.getLanguage(n.lang || "text");
  if (n.grammarState) {
    if (n.grammarState.lang !== l.name)
      throw new N(`Grammar state language "${n.grammarState.lang}" does not match highlight language "${l.name}"`);
    if (!n.grammarState.themes.includes(s.name))
      throw new N(`Grammar state themes "${n.grammarState.themes}" do not contain highlight theme "${s.name}"`);
  }
  return Aa(e, l, s, a, n);
}
function Ea(...t) {
  if (t.length === 2)
    return Ee(t[1]);
  const [e, n, r = {}] = t, {
    lang: o = "text",
    theme: s = e.getLoadedThemes()[0]
  } = r;
  if (Wt(o) || zt(s))
    throw new N("Plain language does not have grammar state");
  if (o === "ansi")
    throw new N("ANSI language does not have grammar state");
  const { theme: a, colorMap: l } = e.setTheme(s), i = e.getLanguage(o);
  return new me(
    Xt(n, i, a, l, r).stateStack,
    i.name,
    a.name
  );
}
function Aa(t, e, n, r, o) {
  const s = Xt(t, e, n, r, o), a = new me(
    s.stateStack,
    e.name,
    n.name
  );
  return et(s.tokens, a), s.tokens;
}
function Xt(t, e, n, r, o) {
  const s = Ve(n, o), {
    tokenizeMaxLineLength: a = 0,
    tokenizeTimeLimit: l = 500
  } = o, i = Je(t);
  let c = o.grammarState ? pa(o.grammarState, n.name) ?? At : o.grammarContextCode != null ? Xt(
    o.grammarContextCode,
    e,
    n,
    r,
    {
      ...o,
      grammarState: void 0,
      grammarContextCode: void 0
    }
  ).stateStack : At, u = [];
  const d = [];
  for (let f = 0, p = i.length; f < p; f++) {
    const [h, b] = i[f];
    if (h === "") {
      u = [], d.push([]);
      continue;
    }
    if (a > 0 && h.length >= a) {
      u = [], d.push([{
        content: h,
        offset: b,
        color: "",
        fontStyle: 0
      }]);
      continue;
    }
    let w, m, C;
    o.includeExplanation && (w = e.tokenizeLine(h, c, l), m = w.tokens, C = 0);
    const y = e.tokenizeLine2(h, c, l), k = y.tokens.length / 2;
    for (let v = 0; v < k; v++) {
      const T = y.tokens[2 * v], B = v + 1 < k ? y.tokens[2 * v + 2] : h.length;
      if (T === B)
        continue;
      const W = y.tokens[2 * v + 1], $e = Y(
        r[pe.getForeground(W)],
        s
      ), st = pe.getFontStyle(W), we = {
        content: h.substring(T, B),
        offset: b + T,
        color: $e,
        fontStyle: st
      };
      if (o.includeExplanation) {
        const K = [];
        if (o.includeExplanation !== "scopeName")
          for (const z of n.settings) {
            let ie;
            switch (typeof z.scope) {
              case "string":
                ie = z.scope.split(/,/).map((at) => at.trim());
                break;
              case "object":
                ie = z.scope;
                break;
              default:
                continue;
            }
            K.push({
              settings: z,
              selectors: ie.map((at) => at.split(/ /))
            });
          }
        we.explanation = [];
        let tn = 0;
        for (; T + tn < B; ) {
          const z = m[C], ie = h.substring(
            z.startIndex,
            z.endIndex
          );
          tn += ie.length, we.explanation.push({
            content: ie,
            scopes: o.includeExplanation === "scopeName" ? Ra(
              z.scopes
            ) : Na(
              K,
              z.scopes
            )
          }), C += 1;
        }
      }
      u.push(we);
    }
    d.push(u), u = [], c = y.ruleStack;
  }
  return {
    tokens: d,
    stateStack: c
  };
}
function Ra(t) {
  return t.map((e) => ({ scopeName: e }));
}
function Na(t, e) {
  const n = [];
  for (let r = 0, o = e.length; r < o; r++) {
    const s = e[r];
    n[r] = {
      scopeName: s,
      themeMatches: $a(t, s, e.slice(0, r))
    };
  }
  return n;
}
function Cn(t, e) {
  return t === e || e.substring(0, t.length) === t && e[t.length] === ".";
}
function La(t, e, n) {
  if (!Cn(t[t.length - 1], e))
    return !1;
  let r = t.length - 2, o = n.length - 1;
  for (; r >= 0 && o >= 0; )
    Cn(t[r], n[o]) && (r -= 1), o -= 1;
  return r === -1;
}
function $a(t, e, n) {
  const r = [];
  for (const { selectors: o, settings: s } of t)
    for (const a of o)
      if (La(a, e, n)) {
        r.push(s);
        break;
      }
  return r;
}
function Er(t, e, n) {
  const r = Object.entries(n.themes).filter((i) => i[1]).map((i) => ({ color: i[0], theme: i[1] })), o = r.map((i) => {
    const c = Vt(t, e, {
      ...n,
      theme: i.theme
    }), u = Ee(c), d = typeof i.theme == "string" ? i.theme : i.theme.name;
    return {
      tokens: c,
      state: u,
      theme: d
    };
  }), s = Pa(
    ...o.map((i) => i.tokens)
  ), a = s[0].map(
    (i, c) => i.map((u, d) => {
      const f = {
        content: u.content,
        variants: {},
        offset: u.offset
      };
      return "includeExplanation" in n && n.includeExplanation && (f.explanation = u.explanation), s.forEach((p, h) => {
        const {
          content: b,
          explanation: w,
          offset: m,
          ...C
        } = p[c][d];
        f.variants[r[h].color] = C;
      }), f;
    })
  ), l = o[0].state ? new me(
    Object.fromEntries(o.map((i) => [i.theme, i.state?.getInternalStack(i.theme)])),
    o[0].state.lang
  ) : void 0;
  return l && et(a, l), a;
}
function Pa(...t) {
  const e = t.map(() => []), n = t.length;
  for (let r = 0; r < t[0].length; r++) {
    const o = t.map((i) => i[r]), s = e.map(() => []);
    e.forEach((i, c) => i.push(s[c]));
    const a = o.map(() => 0), l = o.map((i) => i[0]);
    for (; l.every((i) => i); ) {
      const i = Math.min(...l.map((c) => c.content.length));
      for (let c = 0; c < n; c++) {
        const u = l[c];
        u.content.length === i ? (s[c].push(u), a[c] += 1, l[c] = o[c][a[c]]) : (s[c].push({
          ...u,
          content: u.content.slice(0, i)
        }), l[c] = {
          ...u,
          content: u.content.slice(i),
          offset: u.offset + i
        });
      }
    }
  }
  return e;
}
function Qe(t, e, n) {
  let r, o, s, a, l, i;
  if ("themes" in n) {
    const {
      defaultColor: c = "light",
      cssVariablePrefix: u = "--shiki-",
      colorsRendering: d = "css-vars"
    } = n, f = Object.entries(n.themes).filter((m) => m[1]).map((m) => ({ color: m[0], theme: m[1] })).sort((m, C) => m.color === c ? -1 : C.color === c ? 1 : 0);
    if (f.length === 0)
      throw new N("`themes` option must not be empty");
    const p = Er(
      t,
      e,
      n
    );
    if (i = Ee(p), c && qt !== c && !f.find((m) => m.color === c))
      throw new N(`\`themes\` option must contain the defaultColor key \`${c}\``);
    const h = f.map((m) => t.getTheme(m.theme)), b = f.map((m) => m.color);
    s = p.map((m) => m.map((C) => fa(C, b, u, c, d))), i && et(s, i);
    const w = f.map((m) => Ve(m.theme, n));
    o = kn(f, h, w, u, c, "fg", d), r = kn(f, h, w, u, c, "bg", d), a = `shiki-themes ${h.map((m) => m.name).join(" ")}`, l = c ? void 0 : [o, r].join(";");
  } else if ("theme" in n) {
    const c = Ve(n.theme, n);
    s = Vt(
      t,
      e,
      n
    );
    const u = t.getTheme(n.theme);
    r = Y(u.bg, c), o = Y(u.fg, c), a = u.name, i = Ee(s);
  } else
    throw new N("Invalid options, either `theme` or `themes` must be provided");
  return {
    tokens: s,
    fg: o,
    bg: r,
    themeName: a,
    rootStyle: l,
    grammarState: i
  };
}
function kn(t, e, n, r, o, s, a) {
  return t.map((l, i) => {
    const c = Y(e[i][s], n[i]) || "inherit", u = `${r + l.color}${s === "bg" ? "-bg" : ""}:${c}`;
    if (i === 0 && o) {
      if (o === qt && t.length > 1) {
        const d = t.findIndex((b) => b.color === "light"), f = t.findIndex((b) => b.color === "dark");
        if (d === -1 || f === -1)
          throw new N('When using `defaultColor: "light-dark()"`, you must provide both `light` and `dark` themes');
        const p = Y(e[d][s], n[d]) || "inherit", h = Y(e[f][s], n[f]) || "inherit";
        return `light-dark(${p}, ${h});${u}`;
      }
      return c;
    }
    return a === "css-vars" ? u : null;
  }).filter((l) => !!l).join(";");
}
function Ze(t, e, n, r = {
  meta: {},
  options: n,
  codeToHast: (o, s) => Ze(t, o, s),
  codeToTokens: (o, s) => Qe(t, o, s)
}) {
  let o = e;
  for (const h of Ke(n))
    o = h.preprocess?.call(r, o, n) || o;
  let {
    tokens: s,
    fg: a,
    bg: l,
    themeName: i,
    rootStyle: c,
    grammarState: u
  } = Qe(t, o, n);
  const {
    mergeWhitespaces: d = !0,
    mergeSameStyleTokens: f = !1
  } = n;
  d === !0 ? s = Ba(s) : d === "never" && (s = Ma(s)), f && (s = Fa(s));
  const p = {
    ...r,
    get source() {
      return o;
    }
  };
  for (const h of Ke(n))
    s = h.tokens?.call(p, s) || s;
  return Ta(
    s,
    {
      ...n,
      fg: a,
      bg: l,
      themeName: i,
      rootStyle: n.rootStyle === !1 ? !1 : n.rootStyle ?? c
    },
    p,
    u
  );
}
function Ta(t, e, n, r = Ee(t)) {
  const o = Ke(e), s = [], a = {
    type: "root",
    children: []
  }, {
    structure: l = "classic",
    tabindex: i = "0"
  } = e, c = {
    class: `shiki ${e.themeName || ""}`
  };
  e.rootStyle !== !1 && (e.rootStyle != null ? c.style = e.rootStyle : c.style = `background-color:${e.bg};color:${e.fg}`), i !== !1 && i != null && (c.tabindex = i.toString());
  for (const [b, w] of Object.entries(e.meta || {}))
    b.startsWith("_") || (c[b] = w);
  let u = {
    type: "element",
    tagName: "pre",
    properties: c,
    children: [],
    data: e.data
  }, d = {
    type: "element",
    tagName: "code",
    properties: {},
    children: s
  };
  const f = [], p = {
    ...n,
    structure: l,
    addClassToHast: vr,
    get source() {
      return n.source;
    },
    get tokens() {
      return t;
    },
    get options() {
      return e;
    },
    get root() {
      return a;
    },
    get pre() {
      return u;
    },
    get code() {
      return d;
    },
    get lines() {
      return f;
    }
  };
  if (t.forEach((b, w) => {
    w && (l === "inline" ? a.children.push({ type: "element", tagName: "br", properties: {}, children: [] }) : l === "classic" && s.push({ type: "text", value: `
` }));
    let m = {
      type: "element",
      tagName: "span",
      properties: { class: "line" },
      children: []
    }, C = 0;
    for (const y of b) {
      let k = {
        type: "element",
        tagName: "span",
        properties: {
          ...y.htmlAttrs
        },
        children: [{ type: "text", value: y.content }]
      };
      const v = Pt(y.htmlStyle || Xe(y));
      v && (k.properties.style = v);
      for (const T of o)
        k = T?.span?.call(p, k, w + 1, C, m, y) || k;
      l === "inline" ? a.children.push(k) : l === "classic" && m.children.push(k), C += y.content.length;
    }
    if (l === "classic") {
      for (const y of o)
        m = y?.line?.call(p, m, w + 1) || m;
      f.push(m), s.push(m);
    } else l === "inline" && f.push(m);
  }), l === "classic") {
    for (const b of o)
      d = b?.code?.call(p, d) || d;
    u.children.push(d);
    for (const b of o)
      u = b?.pre?.call(p, u) || u;
    a.children.push(u);
  } else if (l === "inline") {
    const b = [];
    let w = {
      type: "element",
      tagName: "span",
      properties: { class: "line" },
      children: []
    };
    for (const y of a.children)
      y.type === "element" && y.tagName === "br" ? (b.push(w), w = {
        type: "element",
        tagName: "span",
        properties: { class: "line" },
        children: []
      }) : (y.type === "element" || y.type === "text") && w.children.push(y);
    b.push(w);
    let C = {
      type: "element",
      tagName: "code",
      properties: {},
      children: b
    };
    for (const y of o)
      C = y?.code?.call(p, C) || C;
    a.children = [];
    for (let y = 0; y < C.children.length; y++) {
      y > 0 && a.children.push({ type: "element", tagName: "br", properties: {}, children: [] });
      const k = C.children[y];
      k.type === "element" && a.children.push(...k.children);
    }
  }
  let h = a;
  for (const b of o)
    h = b?.root?.call(p, h) || h;
  return r && et(h, r), h;
}
function Ba(t) {
  return t.map((e) => {
    const n = [];
    let r = "", o;
    return e.forEach((s, a) => {
      const i = !(s.fontStyle && (s.fontStyle & P.Underline || s.fontStyle & P.Strikethrough));
      i && s.content.match(/^\s+$/) && e[a + 1] ? (o === void 0 && (o = s.offset), r += s.content) : r ? (i ? n.push({
        ...s,
        offset: o,
        content: r + s.content
      }) : n.push(
        {
          content: r,
          offset: o
        },
        s
      ), o = void 0, r = "") : n.push(s);
    }), n;
  });
}
function Ma(t) {
  return t.map((e) => e.flatMap((n) => {
    if (n.content.match(/^\s+$/))
      return n;
    const r = n.content.match(/^(\s*)(.*?)(\s*)$/);
    if (!r)
      return n;
    const [, o, s, a] = r;
    if (!o && !a)
      return n;
    const l = [{
      ...n,
      offset: n.offset + o.length,
      content: s
    }];
    return o && l.unshift({
      content: o,
      offset: n.offset
    }), a && l.push({
      content: a,
      offset: n.offset + o.length + s.length
    }), l;
  }));
}
function Fa(t) {
  return t.map((e) => {
    const n = [];
    for (const r of e) {
      if (n.length === 0) {
        n.push({ ...r });
        continue;
      }
      const o = n[n.length - 1], s = Pt(o.htmlStyle || Xe(o)), a = Pt(r.htmlStyle || Xe(r)), l = o.fontStyle && (o.fontStyle & P.Underline || o.fontStyle & P.Strikethrough), i = r.fontStyle && (r.fontStyle & P.Underline || r.fontStyle & P.Strikethrough);
      !l && !i && s === a ? o.content += r.content : n.push({ ...r });
    }
    return n;
  });
}
const Oa = na;
function Ga(t, e, n) {
  const r = {
    meta: {},
    options: n,
    codeToHast: (s, a) => Ze(t, s, a),
    codeToTokens: (s, a) => Qe(t, s, a)
  };
  let o = Oa(Ze(t, e, n, r));
  for (const s of Ke(n))
    o = s.postprocess?.call(r, o, n) || o;
  return o;
}
const _n = { light: "#333333", dark: "#bbbbbb" }, Sn = { light: "#fffffe", dark: "#1e1e1e" }, vn = "__shiki_resolved";
function Kt(t) {
  if (t?.[vn])
    return t;
  const e = {
    ...t
  };
  e.tokenColors && !e.settings && (e.settings = e.tokenColors, delete e.tokenColors), e.type ||= "dark", e.colorReplacements = { ...e.colorReplacements }, e.settings ||= [];
  let { bg: n, fg: r } = e;
  if (!n || !r) {
    const l = e.settings ? e.settings.find((i) => !i.name && !i.scope) : void 0;
    l?.settings?.foreground && (r = l.settings.foreground), l?.settings?.background && (n = l.settings.background), !r && e?.colors?.["editor.foreground"] && (r = e.colors["editor.foreground"]), !n && e?.colors?.["editor.background"] && (n = e.colors["editor.background"]), r || (r = e.type === "light" ? _n.light : _n.dark), n || (n = e.type === "light" ? Sn.light : Sn.dark), e.fg = r, e.bg = n;
  }
  e.settings[0] && e.settings[0].settings && !e.settings[0].scope || e.settings.unshift({
    settings: {
      foreground: e.fg,
      background: e.bg
    }
  });
  let o = 0;
  const s = /* @__PURE__ */ new Map();
  function a(l) {
    if (s.has(l))
      return s.get(l);
    o += 1;
    const i = `#${o.toString(16).padStart(8, "0").toLowerCase()}`;
    return e.colorReplacements?.[`#${i}`] ? a(l) : (s.set(l, i), i);
  }
  e.settings = e.settings.map((l) => {
    const i = l.settings?.foreground && !l.settings.foreground.startsWith("#"), c = l.settings?.background && !l.settings.background.startsWith("#");
    if (!i && !c)
      return l;
    const u = {
      ...l,
      settings: {
        ...l.settings
      }
    };
    if (i) {
      const d = a(l.settings.foreground);
      e.colorReplacements[d] = l.settings.foreground, u.settings.foreground = d;
    }
    if (c) {
      const d = a(l.settings.background);
      e.colorReplacements[d] = l.settings.background, u.settings.background = d;
    }
    return u;
  });
  for (const l of Object.keys(e.colors || {}))
    if ((l === "editor.foreground" || l === "editor.background" || l.startsWith("terminal.ansi")) && !e.colors[l]?.startsWith("#")) {
      const i = a(e.colors[l]);
      e.colorReplacements[i] = e.colors[l], e.colors[l] = i;
    }
  return Object.defineProperty(e, vn, {
    enumerable: !1,
    writable: !1,
    value: !0
  }), e;
}
async function Ar(t) {
  return Array.from(new Set((await Promise.all(
    t.filter((e) => !aa(e)).map(async (e) => await Sr(e).then((n) => Array.isArray(n) ? n : [n]))
  )).flat()));
}
async function Rr(t) {
  return (await Promise.all(
    t.map(
      async (n) => ia(n) ? null : Kt(await Sr(n))
    )
  )).filter((n) => !!n);
}
let Da = 3;
function Ua(t, e = 3) {
  e > Da || console.trace(`[SHIKI DEPRECATE]: ${t}`);
}
class fe extends Error {
  constructor(e) {
    super(e), this.name = "ShikiError";
  }
}
function Nr(t, e) {
  if (!e)
    return t;
  if (e[t]) {
    const n = /* @__PURE__ */ new Set([t]);
    for (; e[t]; ) {
      if (t = e[t], n.has(t))
        throw new fe(`Circular alias \`${Array.from(n).join(" -> ")} -> ${t}\``);
      n.add(t);
    }
  }
  return t;
}
class ja extends Uo {
  constructor(e, n, r, o = {}) {
    super(e), this._resolver = e, this._themes = n, this._langs = r, this._alias = o, this._themes.map((s) => this.loadTheme(s)), this.loadLanguages(this._langs);
  }
  _resolvedThemes = /* @__PURE__ */ new Map();
  _resolvedGrammars = /* @__PURE__ */ new Map();
  _langMap = /* @__PURE__ */ new Map();
  _langGraph = /* @__PURE__ */ new Map();
  _textmateThemeCache = /* @__PURE__ */ new WeakMap();
  _loadedThemesCache = null;
  _loadedLanguagesCache = null;
  getTheme(e) {
    return typeof e == "string" ? this._resolvedThemes.get(e) : this.loadTheme(e);
  }
  loadTheme(e) {
    const n = Kt(e);
    return n.name && (this._resolvedThemes.set(n.name, n), this._loadedThemesCache = null), n;
  }
  getLoadedThemes() {
    return this._loadedThemesCache || (this._loadedThemesCache = [...this._resolvedThemes.keys()]), this._loadedThemesCache;
  }
  // Override and re-implement this method to cache the textmate themes as `TextMateTheme.createFromRawTheme`
  // is expensive. Themes can switch often especially for dual-theme support.
  //
  // The parent class also accepts `colorMap` as the second parameter, but since we don't use that,
  // we omit here so it's easier to cache the themes.
  setTheme(e) {
    let n = this._textmateThemeCache.get(e);
    n || (n = je.createFromRawTheme(e), this._textmateThemeCache.set(e, n)), this._syncRegistry.setTheme(n);
  }
  getGrammar(e) {
    return e = Nr(e, this._alias), this._resolvedGrammars.get(e);
  }
  loadLanguage(e) {
    if (this.getGrammar(e.name))
      return;
    const n = new Set(
      [...this._langMap.values()].filter((s) => s.embeddedLangsLazy?.includes(e.name))
    );
    this._resolver.addLanguage(e);
    const r = {
      balancedBracketSelectors: e.balancedBracketSelectors || ["*"],
      unbalancedBracketSelectors: e.unbalancedBracketSelectors || []
    };
    this._syncRegistry._rawGrammars.set(e.scopeName, e);
    const o = this.loadGrammarWithConfiguration(e.scopeName, 1, r);
    if (o.name = e.name, this._resolvedGrammars.set(e.name, o), e.aliases && e.aliases.forEach((s) => {
      this._alias[s] = e.name;
    }), this._loadedLanguagesCache = null, n.size)
      for (const s of n)
        this._resolvedGrammars.delete(s.name), this._loadedLanguagesCache = null, this._syncRegistry?._injectionGrammars?.delete(s.scopeName), this._syncRegistry?._grammars?.delete(s.scopeName), this.loadLanguage(this._langMap.get(s.name));
  }
  dispose() {
    super.dispose(), this._resolvedThemes.clear(), this._resolvedGrammars.clear(), this._langMap.clear(), this._langGraph.clear(), this._loadedThemesCache = null;
  }
  loadLanguages(e) {
    for (const o of e)
      this.resolveEmbeddedLanguages(o);
    const n = Array.from(this._langGraph.entries()), r = n.filter(([o, s]) => !s);
    if (r.length) {
      const o = n.filter(([s, a]) => a ? (a.embeddedLanguages || a.embeddedLangs)?.some((i) => r.map(([c]) => c).includes(i)) : !1).filter((s) => !r.includes(s));
      throw new fe(`Missing languages ${r.map(([s]) => `\`${s}\``).join(", ")}, required by ${o.map(([s]) => `\`${s}\``).join(", ")}`);
    }
    for (const [o, s] of n)
      this._resolver.addLanguage(s);
    for (const [o, s] of n)
      this.loadLanguage(s);
  }
  getLoadedLanguages() {
    return this._loadedLanguagesCache || (this._loadedLanguagesCache = [
      .../* @__PURE__ */ new Set([...this._resolvedGrammars.keys(), ...Object.keys(this._alias)])
    ]), this._loadedLanguagesCache;
  }
  resolveEmbeddedLanguages(e) {
    this._langMap.set(e.name, e), this._langGraph.set(e.name, e);
    const n = e.embeddedLanguages ?? e.embeddedLangs;
    if (n)
      for (const r of n)
        this._langGraph.set(r, this._langMap.get(r));
  }
}
class Ha {
  _langs = /* @__PURE__ */ new Map();
  _scopeToLang = /* @__PURE__ */ new Map();
  _injections = /* @__PURE__ */ new Map();
  _onigLib;
  constructor(e, n) {
    this._onigLib = {
      createOnigScanner: (r) => e.createScanner(r),
      createOnigString: (r) => e.createString(r)
    }, n.forEach((r) => this.addLanguage(r));
  }
  get onigLib() {
    return this._onigLib;
  }
  getLangRegistration(e) {
    return this._langs.get(e);
  }
  loadGrammar(e) {
    return this._scopeToLang.get(e);
  }
  addLanguage(e) {
    this._langs.set(e.name, e), e.aliases && e.aliases.forEach((n) => {
      this._langs.set(n, e);
    }), this._scopeToLang.set(e.scopeName, e), e.injectTo && e.injectTo.forEach((n) => {
      this._injections.get(n) || this._injections.set(n, []), this._injections.get(n).push(e.scopeName);
    });
  }
  getInjections(e) {
    const n = e.split(".");
    let r = [];
    for (let o = 1; o <= n.length; o++) {
      const s = n.slice(0, o).join(".");
      r = [...r, ...this._injections.get(s) || []];
    }
    return r;
  }
}
let Ce = 0;
function Wa(t) {
  Ce += 1, t.warnings !== !1 && Ce >= 10 && Ce % 10 === 0 && console.warn(`[Shiki] ${Ce} instances have been created. Shiki is supposed to be used as a singleton, consider refactoring your code to cache your highlighter instance; Or call \`highlighter.dispose()\` to release unused instances.`);
  let e = !1;
  if (!t.engine)
    throw new fe("`engine` option is required for synchronous mode");
  const n = (t.langs || []).flat(1), r = (t.themes || []).flat(1).map(Kt), o = new Ha(t.engine, n), s = new ja(o, r, n, t.langAlias);
  let a;
  function l(y) {
    return Nr(y, t.langAlias);
  }
  function i(y) {
    m();
    const k = s.getGrammar(typeof y == "string" ? y : y.name);
    if (!k)
      throw new fe(`Language \`${y}\` not found, you may need to load it first`);
    return k;
  }
  function c(y) {
    if (y === "none")
      return { bg: "", fg: "", name: "none", settings: [], type: "dark" };
    m();
    const k = s.getTheme(y);
    if (!k)
      throw new fe(`Theme \`${y}\` not found, you may need to load it first`);
    return k;
  }
  function u(y) {
    m();
    const k = c(y);
    a !== y && (s.setTheme(k), a = y);
    const v = s.getColorMap();
    return {
      theme: k,
      colorMap: v
    };
  }
  function d() {
    return m(), s.getLoadedThemes();
  }
  function f() {
    return m(), s.getLoadedLanguages();
  }
  function p(...y) {
    m(), s.loadLanguages(y.flat(1));
  }
  async function h(...y) {
    return p(await Ar(y));
  }
  function b(...y) {
    m();
    for (const k of y.flat(1))
      s.loadTheme(k);
  }
  async function w(...y) {
    return m(), b(await Rr(y));
  }
  function m() {
    if (e)
      throw new fe("Shiki instance has been disposed");
  }
  function C() {
    e || (e = !0, s.dispose(), Ce -= 1);
  }
  return {
    setTheme: u,
    getTheme: c,
    getLanguage: i,
    getLoadedThemes: d,
    getLoadedLanguages: f,
    resolveLangAlias: l,
    loadLanguage: h,
    loadLanguageSync: p,
    loadTheme: w,
    loadThemeSync: b,
    dispose: C,
    [Symbol.dispose]: C
  };
}
async function za(t) {
  t.engine || Ua("`engine` option is required. Use `createOnigurumaEngine` or `createJavaScriptRegexEngine` to create an engine.");
  const [
    e,
    n,
    r
  ] = await Promise.all([
    Rr(t.themes || []),
    Ar(t.langs || []),
    t.engine
  ]);
  return Wa({
    ...t,
    themes: e,
    langs: n,
    engine: r
  });
}
async function qa(t) {
  const e = await za(t);
  return {
    getLastGrammarState: (...n) => Ea(e, ...n),
    codeToTokensBase: (n, r) => Vt(e, n, r),
    codeToTokensWithThemes: (n, r) => Er(e, n, r),
    codeToTokens: (n, r) => Qe(e, n, r),
    codeToHast: (n, r) => Ze(e, n, r),
    codeToHtml: (n, r) => Ga(e, n, r),
    getBundledLanguages: () => ({}),
    getBundledThemes: () => ({}),
    ...e,
    getInternalContext: () => e
  };
}
function be(t) {
  if ([...t].length !== 1) throw new Error(`Expected "${t}" to be a single code point`);
  return t.codePointAt(0);
}
function Va(t, e, n) {
  return t.has(e) || t.set(e, n), t.get(e);
}
const Qt = /* @__PURE__ */ new Set(["alnum", "alpha", "ascii", "blank", "cntrl", "digit", "graph", "lower", "print", "punct", "space", "upper", "word", "xdigit"]), L = String.raw;
function ye(t, e) {
  if (t == null) throw new Error(e ?? "Value expected");
  return t;
}
const Lr = L`\[\^?`, $r = `c.? | C(?:-.?)?|${L`[pP]\{(?:\^?[-\x20_]*[A-Za-z][-\x20\w]*\})?`}|${L`x[89A-Fa-f]\p{AHex}(?:\\x[89A-Fa-f]\p{AHex})*`}|${L`u(?:\p{AHex}{4})? | x\{[^\}]*\}? | x\p{AHex}{0,2}`}|${L`o\{[^\}]*\}?`}|${L`\d{1,3}`}`, Zt = /[?*+][?+]?|\{(?:\d+(?:,\d*)?|,\d+)\}\??/, Me = new RegExp(L`
  \\ (?:
    ${$r}
    | [gk]<[^>]*>?
    | [gk]'[^']*'?
    | .
  )
  | \( (?:
    \? (?:
      [:=!>({]
      | <[=!]
      | <[^>]*>
      | '[^']*'
      | ~\|?
      | #(?:[^)\\]|\\.?)*
      | [^:)]*[:)]
    )?
    | \*[^\)]*\)?
  )?
  | (?:${Zt.source})+
  | ${Lr}
  | .
`.replace(/\s+/g, ""), "gsu"), pt = new RegExp(L`
  \\ (?:
    ${$r}
    | .
  )
  | \[:(?:\^?\p{Alpha}+|\^):\]
  | ${Lr}
  | &&
  | .
`.replace(/\s+/g, ""), "gsu");
function Xa(t, e = {}) {
  const n = { flags: "", ...e, rules: { captureGroup: !1, singleline: !1, ...e.rules } };
  if (typeof t != "string") throw new Error("String expected as pattern");
  const r = hi(n.flags), o = [r.extended], s = { captureGroup: n.rules.captureGroup, getCurrentModX() {
    return o.at(-1);
  }, numOpenGroups: 0, popModX() {
    o.pop();
  }, pushModX(d) {
    o.push(d);
  }, replaceCurrentModX(d) {
    o[o.length - 1] = d;
  }, singleline: n.rules.singleline };
  let a = [], l;
  for (Me.lastIndex = 0; l = Me.exec(t); ) {
    const d = Ka(s, t, l[0], Me.lastIndex);
    d.tokens ? a.push(...d.tokens) : d.token && a.push(d.token), d.lastIndex !== void 0 && (Me.lastIndex = d.lastIndex);
  }
  const i = [];
  let c = 0;
  a.filter((d) => d.type === "GroupOpen").forEach((d) => {
    d.kind === "capturing" ? d.number = ++c : d.raw === "(" && i.push(d);
  }), c || i.forEach((d, f) => {
    d.kind = "capturing", d.number = f + 1;
  });
  const u = c || i.length;
  return { tokens: a.map((d) => d.type === "EscapedNumber" ? gi(d, u) : d).flat(), flags: r };
}
function Ka(t, e, n, r) {
  const [o, s] = n;
  if (n === "[" || n === "[^") {
    const a = Qa(e, n, r);
    return { tokens: a.tokens, lastIndex: a.lastIndex };
  }
  if (o === "\\") {
    if ("AbBGyYzZ".includes(s)) return { token: xn(n, n) };
    if (/^\\g[<']/.test(n)) {
      if (!/^\\g(?:<[^>]+>|'[^']+')$/.test(n)) throw new Error(`Invalid group name "${n}"`);
      return { token: ai(n) };
    }
    if (/^\\k[<']/.test(n)) {
      if (!/^\\k(?:<[^>]+>|'[^']+')$/.test(n)) throw new Error(`Invalid group name "${n}"`);
      return { token: Tr(n) };
    }
    if (s === "K") return { token: Br("keep", n) };
    if (s === "N" || s === "R") return { token: re("newline", n, { negate: s === "N" }) };
    if (s === "O") return { token: re("any", n) };
    if (s === "X") return { token: re("text_segment", n) };
    const a = Pr(n, { inCharClass: !1 });
    return Array.isArray(a) ? { tokens: a } : { token: a };
  }
  if (o === "(") {
    if (s === "*") return { token: ui(n) };
    if (n === "(?{") throw new Error(`Unsupported callout "${n}"`);
    if (n.startsWith("(?#")) {
      if (e[r] !== ")") throw new Error('Unclosed comment group "(?#"');
      return { lastIndex: r + 1 };
    }
    if (/^\(\?[-imx]+[:)]$/.test(n)) return { token: ci(n, t) };
    if (t.pushModX(t.getCurrentModX()), t.numOpenGroups++, n === "(" && !t.captureGroup || n === "(?:") return { token: ue("group", n) };
    if (n === "(?>") return { token: ue("atomic", n) };
    if (n === "(?=" || n === "(?!" || n === "(?<=" || n === "(?<!") return { token: ue(n[2] === "<" ? "lookbehind" : "lookahead", n, { negate: n.endsWith("!") }) };
    if (n === "(" && t.captureGroup || n.startsWith("(?<") && n.endsWith(">") || n.startsWith("(?'") && n.endsWith("'")) return { token: ue("capturing", n, { ...n !== "(" && { name: n.slice(3, -1) } }) };
    if (n.startsWith("(?~")) {
      if (n === "(?~|") throw new Error(`Unsupported absence function kind "${n}"`);
      return { token: ue("absence_repeater", n) };
    }
    throw n === "(?(" ? new Error(`Unsupported conditional "${n}"`) : new Error(`Invalid or unsupported group option "${n}"`);
  }
  if (n === ")") {
    if (t.popModX(), t.numOpenGroups--, t.numOpenGroups < 0) throw new Error('Unmatched ")"');
    return { token: ri(n) };
  }
  if (t.getCurrentModX()) {
    if (n === "#") {
      const a = e.indexOf(`
`, r);
      return { lastIndex: a === -1 ? e.length : a };
    }
    if (/^\s$/.test(n)) {
      const a = /\s+/y;
      return a.lastIndex = r, { lastIndex: a.exec(e) ? a.lastIndex : r };
    }
  }
  if (n === ".") return { token: re("dot", n) };
  if (n === "^" || n === "$") {
    const a = t.singleline ? { "^": L`\A`, $: L`\Z` }[n] : n;
    return { token: xn(a, n) };
  }
  return n === "|" ? { token: Ya(n) } : Zt.test(n) ? { tokens: mi(n) } : { token: X(be(n), n) };
}
function Qa(t, e, n) {
  const r = [In(e[1] === "^", e)];
  let o = 1, s;
  for (pt.lastIndex = n; s = pt.exec(t); ) {
    const a = s[0];
    if (a[0] === "[" && a[1] !== ":") o++, r.push(In(a[1] === "^", a));
    else if (a === "]") {
      if (r.at(-1).type === "CharacterClassOpen") r.push(X(93, a));
      else if (o--, r.push(Ja(a)), !o) break;
    } else {
      const l = Za(a);
      Array.isArray(l) ? r.push(...l) : r.push(l);
    }
  }
  return { tokens: r, lastIndex: pt.lastIndex || t.length };
}
function Za(t) {
  if (t[0] === "\\") return Pr(t, { inCharClass: !0 });
  if (t[0] === "[") {
    const e = /\[:(?<negate>\^?)(?<name>[a-z]+):\]/.exec(t);
    if (!e || !Qt.has(e.groups.name)) throw new Error(`Invalid POSIX class "${t}"`);
    return re("posix", t, { value: e.groups.name, negate: !!e.groups.negate });
  }
  return t === "-" ? ei(t) : t === "&&" ? ti(t) : X(be(t), t);
}
function Pr(t, { inCharClass: e }) {
  const n = t[1];
  if (n === "c" || n === "C") return li(t);
  if ("dDhHsSwW".includes(n)) return di(t);
  if (t.startsWith(L`\o{`)) throw new Error(`Incomplete, invalid, or unsupported octal code point "${t}"`);
  if (/^\\[pP]\{/.test(t)) {
    if (t.length === 3) throw new Error(`Incomplete or invalid Unicode property "${t}"`);
    return fi(t);
  }
  if (/^\\x[89A-Fa-f]\p{AHex}/u.test(t)) try {
    const r = t.split(/\\x/).slice(1).map((a) => parseInt(a, 16)), o = new TextDecoder("utf-8", { ignoreBOM: !0, fatal: !0 }).decode(new Uint8Array(r)), s = new TextEncoder();
    return [...o].map((a) => {
      const l = [...s.encode(a)].map((i) => `\\x${i.toString(16)}`).join("");
      return X(be(a), l);
    });
  } catch {
    throw new Error(`Multibyte code "${t}" incomplete or invalid in Oniguruma`);
  }
  if (n === "u" || n === "x") return X(pi(t), t);
  if (En.has(n)) return X(En.get(n), t);
  if (/\d/.test(n)) return ni(e, t);
  if (t === "\\") throw new Error(L`Incomplete escape "\"`);
  if (n === "M") throw new Error(`Unsupported meta "${t}"`);
  if ([...t].length === 2) return X(t.codePointAt(1), t);
  throw new Error(`Unexpected escape "${t}"`);
}
function Ya(t) {
  return { type: "Alternator", raw: t };
}
function xn(t, e) {
  return { type: "Assertion", kind: t, raw: e };
}
function Tr(t) {
  return { type: "Backreference", raw: t };
}
function X(t, e) {
  return { type: "Character", value: t, raw: e };
}
function Ja(t) {
  return { type: "CharacterClassClose", raw: t };
}
function ei(t) {
  return { type: "CharacterClassHyphen", raw: t };
}
function ti(t) {
  return { type: "CharacterClassIntersector", raw: t };
}
function In(t, e) {
  return { type: "CharacterClassOpen", negate: t, raw: e };
}
function re(t, e, n = {}) {
  return { type: "CharacterSet", kind: t, ...n, raw: e };
}
function Br(t, e, n = {}) {
  return t === "keep" ? { type: "Directive", kind: t, raw: e } : { type: "Directive", kind: t, flags: ye(n.flags), raw: e };
}
function ni(t, e) {
  return { type: "EscapedNumber", inCharClass: t, raw: e };
}
function ri(t) {
  return { type: "GroupClose", raw: t };
}
function ue(t, e, n = {}) {
  return { type: "GroupOpen", kind: t, ...n, raw: e };
}
function oi(t, e, n, r) {
  return { type: "NamedCallout", kind: t, tag: e, arguments: n, raw: r };
}
function si(t, e, n, r) {
  return { type: "Quantifier", kind: t, min: e, max: n, raw: r };
}
function ai(t) {
  return { type: "Subroutine", raw: t };
}
const ii = /* @__PURE__ */ new Set(["COUNT", "CMP", "ERROR", "FAIL", "MAX", "MISMATCH", "SKIP", "TOTAL_COUNT"]), En = /* @__PURE__ */ new Map([["a", 7], ["b", 8], ["e", 27], ["f", 12], ["n", 10], ["r", 13], ["t", 9], ["v", 11]]);
function li(t) {
  const e = t[1] === "c" ? t[2] : t[3];
  if (!e || !/[A-Za-z]/.test(e)) throw new Error(`Unsupported control character "${t}"`);
  return X(be(e.toUpperCase()) - 64, t);
}
function ci(t, e) {
  let { on: n, off: r } = /^\(\?(?<on>[imx]*)(?:-(?<off>[-imx]*))?/.exec(t).groups;
  r ??= "";
  const o = (e.getCurrentModX() || n.includes("x")) && !r.includes("x"), s = Rn(n), a = Rn(r), l = {};
  if (s && (l.enable = s), a && (l.disable = a), t.endsWith(")")) return e.replaceCurrentModX(o), Br("flags", t, { flags: l });
  if (t.endsWith(":")) return e.pushModX(o), e.numOpenGroups++, ue("group", t, { ...(s || a) && { flags: l } });
  throw new Error(`Unexpected flag modifier "${t}"`);
}
function ui(t) {
  const e = /\(\*(?<name>[A-Za-z_]\w*)?(?:\[(?<tag>(?:[A-Za-z_]\w*)?)\])?(?:\{(?<args>[^}]*)\})?\)/.exec(t);
  if (!e) throw new Error(`Incomplete or invalid named callout "${t}"`);
  const { name: n, tag: r, args: o } = e.groups;
  if (!n) throw new Error(`Invalid named callout "${t}"`);
  if (r === "") throw new Error(`Named callout tag with empty value not allowed "${t}"`);
  const s = o ? o.split(",").filter((u) => u !== "").map((u) => /^[+-]?\d+$/.test(u) ? +u : u) : [], [a, l, i] = s, c = ii.has(n) ? n.toLowerCase() : "custom";
  switch (c) {
    case "fail":
    case "mismatch":
    case "skip":
      if (s.length > 0) throw new Error(`Named callout arguments not allowed "${s}"`);
      break;
    case "error":
      if (s.length > 1) throw new Error(`Named callout allows only one argument "${s}"`);
      if (typeof a == "string") throw new Error(`Named callout argument must be a number "${a}"`);
      break;
    case "max":
      if (!s.length || s.length > 2) throw new Error(`Named callout must have one or two arguments "${s}"`);
      if (typeof a == "string" && !/^[A-Za-z_]\w*$/.test(a)) throw new Error(`Named callout argument one must be a tag or number "${a}"`);
      if (s.length === 2 && (typeof l == "number" || !/^[<>X]$/.test(l))) throw new Error(`Named callout optional argument two must be '<', '>', or 'X' "${l}"`);
      break;
    case "count":
    case "total_count":
      if (s.length > 1) throw new Error(`Named callout allows only one argument "${s}"`);
      if (s.length === 1 && (typeof a == "number" || !/^[<>X]$/.test(a))) throw new Error(`Named callout optional argument must be '<', '>', or 'X' "${a}"`);
      break;
    case "cmp":
      if (s.length !== 3) throw new Error(`Named callout must have three arguments "${s}"`);
      if (typeof a == "string" && !/^[A-Za-z_]\w*$/.test(a)) throw new Error(`Named callout argument one must be a tag or number "${a}"`);
      if (typeof l == "number" || !/^(?:[<>!=]=|[<>])$/.test(l)) throw new Error(`Named callout argument two must be '==', '!=', '>', '<', '>=', or '<=' "${l}"`);
      if (typeof i == "string" && !/^[A-Za-z_]\w*$/.test(i)) throw new Error(`Named callout argument three must be a tag or number "${i}"`);
      break;
    case "custom":
      throw new Error(`Undefined callout name "${n}"`);
    default:
      throw new Error(`Unexpected named callout kind "${c}"`);
  }
  return oi(c, r ?? null, o?.split(",") ?? null, t);
}
function An(t) {
  let e = null, n, r;
  if (t[0] === "{") {
    const { minStr: o, maxStr: s } = /^\{(?<minStr>\d*)(?:,(?<maxStr>\d*))?/.exec(t).groups, a = 1e5;
    if (+o > a || s && +s > a) throw new Error("Quantifier value unsupported in Oniguruma");
    if (n = +o, r = s === void 0 ? +o : s === "" ? 1 / 0 : +s, n > r && (e = "possessive", [n, r] = [r, n]), t.endsWith("?")) {
      if (e === "possessive") throw new Error('Unsupported possessive interval quantifier chain with "?"');
      e = "lazy";
    } else e || (e = "greedy");
  } else n = t[0] === "+" ? 1 : 0, r = t[0] === "?" ? 1 : 1 / 0, e = t[1] === "+" ? "possessive" : t[1] === "?" ? "lazy" : "greedy";
  return si(e, n, r, t);
}
function di(t) {
  const e = t[1].toLowerCase();
  return re({ d: "digit", h: "hex", s: "space", w: "word" }[e], t, { negate: t[1] !== e });
}
function fi(t) {
  const { p: e, neg: n, value: r } = /^\\(?<p>[pP])\{(?<neg>\^?)(?<value>[^}]+)/.exec(t).groups;
  return re("property", t, { value: r, negate: e === "P" && !n || e === "p" && !!n });
}
function Rn(t) {
  const e = {};
  return t.includes("i") && (e.ignoreCase = !0), t.includes("m") && (e.dotAll = !0), t.includes("x") && (e.extended = !0), Object.keys(e).length ? e : null;
}
function hi(t) {
  const e = { ignoreCase: !1, dotAll: !1, extended: !1, digitIsAscii: !1, posixIsAscii: !1, spaceIsAscii: !1, wordIsAscii: !1, textSegmentMode: null };
  for (let n = 0; n < t.length; n++) {
    const r = t[n];
    if (!"imxDPSWy".includes(r)) throw new Error(`Invalid flag "${r}"`);
    if (r === "y") {
      if (!/^y{[gw]}/.test(t.slice(n))) throw new Error('Invalid or unspecified flag "y" mode');
      e.textSegmentMode = t[n + 2] === "g" ? "grapheme" : "word", n += 3;
      continue;
    }
    e[{ i: "ignoreCase", m: "dotAll", x: "extended", D: "digitIsAscii", P: "posixIsAscii", S: "spaceIsAscii", W: "wordIsAscii" }[r]] = !0;
  }
  return e;
}
function pi(t) {
  if (/^(?:\\u(?!\p{AHex}{4})|\\x(?!\p{AHex}{1,2}|\{\p{AHex}{1,8}\}))/u.test(t)) throw new Error(`Incomplete or invalid escape "${t}"`);
  const e = t[2] === "{" ? /^\\x\{\s*(?<hex>\p{AHex}+)/u.exec(t).groups.hex : t.slice(2);
  return parseInt(e, 16);
}
function gi(t, e) {
  const { raw: n, inCharClass: r } = t, o = n.slice(1);
  if (!r && (o !== "0" && o.length === 1 || o[0] !== "0" && +o <= e)) return [Tr(n)];
  const s = [], a = o.match(/^[0-7]+|\d/g);
  for (let l = 0; l < a.length; l++) {
    const i = a[l];
    let c;
    if (l === 0 && i !== "8" && i !== "9") {
      if (c = parseInt(i, 8), c > 127) throw new Error(L`Octal encoded byte above 177 unsupported "${n}"`);
    } else c = be(i);
    s.push(X(c, (l === 0 ? "\\" : "") + i));
  }
  return s;
}
function mi(t) {
  const e = [], n = new RegExp(Zt, "gy");
  let r;
  for (; r = n.exec(t); ) {
    const o = r[0];
    if (o[0] === "{") {
      const s = /^\{(?<min>\d+),(?<max>\d+)\}\??$/.exec(o);
      if (s) {
        const { min: a, max: l } = s.groups;
        if (+a > +l && o.endsWith("?")) {
          n.lastIndex--, e.push(An(o.slice(0, -1)));
          continue;
        }
      }
    }
    e.push(An(o));
  }
  return e;
}
function Mr(t, e) {
  if (!Array.isArray(t.body)) throw new Error("Expected node with body array");
  if (t.body.length !== 1) return !1;
  const n = t.body[0];
  return !e || Object.keys(e).every((r) => e[r] === n[r]);
}
function bi(t) {
  return yi.has(t.type);
}
const yi = /* @__PURE__ */ new Set(["AbsenceFunction", "Backreference", "CapturingGroup", "Character", "CharacterClass", "CharacterSet", "Group", "Quantifier", "Subroutine"]);
function Fr(t, e = {}) {
  const n = { flags: "", normalizeUnknownPropertyNames: !1, skipBackrefValidation: !1, skipLookbehindValidation: !1, skipPropertyNameValidation: !1, unicodePropertyMap: null, ...e, rules: { captureGroup: !1, singleline: !1, ...e.rules } }, r = Xa(t, { flags: n.flags, rules: { captureGroup: n.rules.captureGroup, singleline: n.rules.singleline } }), o = (f, p) => {
    const h = r.tokens[s.nextIndex];
    switch (s.parent = f, s.nextIndex++, h.type) {
      case "Alternator":
        return se();
      case "Assertion":
        return wi(h);
      case "Backreference":
        return Ci(h, s);
      case "Character":
        return tt(h.value, { useLastValid: !!p.isCheckingRangeEnd });
      case "CharacterClassHyphen":
        return ki(h, s, p);
      case "CharacterClassOpen":
        return _i(h, s, p);
      case "CharacterSet":
        return Si(h, s);
      case "Directive":
        return Ri(h.kind, { flags: h.flags });
      case "GroupOpen":
        return vi(h, s, p);
      case "NamedCallout":
        return Li(h.kind, h.tag, h.arguments);
      case "Quantifier":
        return xi(h, s);
      case "Subroutine":
        return Ii(h, s);
      default:
        throw new Error(`Unexpected token type "${h.type}"`);
    }
  }, s = { capturingGroups: [], hasNumberedRef: !1, namedGroupsByName: /* @__PURE__ */ new Map(), nextIndex: 0, normalizeUnknownPropertyNames: n.normalizeUnknownPropertyNames, parent: null, skipBackrefValidation: n.skipBackrefValidation, skipLookbehindValidation: n.skipLookbehindValidation, skipPropertyNameValidation: n.skipPropertyNameValidation, subroutines: [], tokens: r.tokens, unicodePropertyMap: n.unicodePropertyMap, walk: o }, a = Pi(Ni(r.flags));
  let l = a.body[0];
  for (; s.nextIndex < r.tokens.length; ) {
    const f = o(l, {});
    f.type === "Alternative" ? (a.body.push(f), l = f) : l.body.push(f);
  }
  const { capturingGroups: i, hasNumberedRef: c, namedGroupsByName: u, subroutines: d } = s;
  if (c && u.size && !n.rules.captureGroup) throw new Error("Numbered backref/subroutine not allowed when using named capture");
  for (const { ref: f } of d) if (typeof f == "number") {
    if (f > i.length) throw new Error("Subroutine uses a group number that's not defined");
    f && (i[f - 1].isSubroutined = !0);
  } else if (u.has(f)) {
    if (u.get(f).length > 1) throw new Error(L`Subroutine uses a duplicate group name "\g<${f}>"`);
    u.get(f)[0].isSubroutined = !0;
  } else throw new Error(L`Subroutine uses a group name that's not defined "\g<${f}>"`);
  return a;
}
function wi({ kind: t }) {
  return Tt(ye({ "^": "line_start", $: "line_end", "\\A": "string_start", "\\b": "word_boundary", "\\B": "word_boundary", "\\G": "search_start", "\\y": "text_segment_boundary", "\\Y": "text_segment_boundary", "\\z": "string_end", "\\Z": "string_end_newline" }[t], `Unexpected assertion kind "${t}"`), { negate: t === L`\B` || t === L`\Y` });
}
function Ci({ raw: t }, e) {
  const n = /^\\k[<']/.test(t), r = n ? t.slice(3, -1) : t.slice(1), o = (s, a = !1) => {
    const l = e.capturingGroups.length;
    let i = !1;
    if (s > l) if (e.skipBackrefValidation) i = !0;
    else throw new Error(`Not enough capturing groups defined to the left "${t}"`);
    return e.hasNumberedRef = !0, Bt(a ? l + 1 - s : s, { orphan: i });
  };
  if (n) {
    const s = /^(?<sign>-?)0*(?<num>[1-9]\d*)$/.exec(r);
    if (s) return o(+s.groups.num, !!s.groups.sign);
    if (/[-+]/.test(r)) throw new Error(`Invalid backref name "${t}"`);
    if (!e.namedGroupsByName.has(r)) throw new Error(`Group name not defined to the left "${t}"`);
    return Bt(r);
  }
  return o(+r);
}
function ki(t, e, n) {
  const { tokens: r, walk: o } = e, s = e.parent, a = s.body.at(-1), l = r[e.nextIndex];
  if (!n.isCheckingRangeEnd && a && a.type !== "CharacterClass" && a.type !== "CharacterClassRange" && l && l.type !== "CharacterClassOpen" && l.type !== "CharacterClassClose" && l.type !== "CharacterClassIntersector") {
    const i = o(s, { ...n, isCheckingRangeEnd: !0 });
    if (a.type === "Character" && i.type === "Character") return s.body.pop(), Ai(a, i);
    throw new Error("Invalid character class range");
  }
  return tt(be("-"));
}
function _i({ negate: t }, e, n) {
  const { tokens: r, walk: o } = e, s = [Ue()], a = r[e.nextIndex];
  let l = $n(a);
  for (; l.type !== "CharacterClassClose"; ) {
    if (l.type === "CharacterClassIntersector") s.push(Ue()), e.nextIndex++;
    else {
      const c = s.at(-1);
      c.body.push(o(c, n));
    }
    l = $n(r[e.nextIndex], a);
  }
  const i = Ue({ negate: t });
  return s.length === 1 ? i.body = s[0].body : (i.kind = "intersection", i.body = s.map((c) => c.body.length === 1 ? c.body[0] : c)), e.nextIndex++, i;
}
function Si({ kind: t, negate: e, value: n }, r) {
  const { normalizeUnknownPropertyNames: o, skipPropertyNameValidation: s, unicodePropertyMap: a } = r;
  if (t === "property") {
    const l = nt(n);
    if (Qt.has(l) && !a?.has(l)) t = "posix", n = l;
    else return de(n, { negate: e, normalizeUnknownPropertyNames: o, skipPropertyNameValidation: s, unicodePropertyMap: a });
  }
  return t === "posix" ? $i(n, { negate: e }) : Mt(t, { negate: e });
}
function vi(t, e, n) {
  const { tokens: r, capturingGroups: o, namedGroupsByName: s, skipLookbehindValidation: a, walk: l } = e, i = Ti(t), c = i.type === "AbsenceFunction", u = Ln(i), d = u && i.negate;
  if (i.type === "CapturingGroup" && (o.push(i), i.name && Va(s, i.name, []).push(i)), c && n.isInAbsenceFunction) throw new Error("Nested absence function not supported by Oniguruma");
  let f = Pn(r[e.nextIndex]);
  for (; f.type !== "GroupClose"; ) {
    if (f.type === "Alternator") i.body.push(se()), e.nextIndex++;
    else {
      const p = i.body.at(-1), h = l(p, { ...n, isInAbsenceFunction: n.isInAbsenceFunction || c, isInLookbehind: n.isInLookbehind || u, isInNegLookbehind: n.isInNegLookbehind || d });
      if (p.body.push(h), (u || n.isInLookbehind) && !a) {
        const b = "Lookbehind includes a pattern not allowed by Oniguruma";
        if (d || n.isInNegLookbehind) {
          if (Nn(h) || h.type === "CapturingGroup") throw new Error(b);
        } else if (Nn(h) || Ln(h) && h.negate) throw new Error(b);
      }
    }
    f = Pn(r[e.nextIndex]);
  }
  return e.nextIndex++, i;
}
function xi({ kind: t, min: e, max: n }, r) {
  const o = r.parent, s = o.body.at(-1);
  if (!s || !bi(s)) throw new Error("Quantifier requires a repeatable token");
  const a = Gr(t, e, n, s);
  return o.body.pop(), a;
}
function Ii({ raw: t }, e) {
  const { capturingGroups: n, subroutines: r } = e;
  let o = t.slice(3, -1);
  const s = /^(?<sign>[-+]?)0*(?<num>[1-9]\d*)$/.exec(o);
  if (s) {
    const l = +s.groups.num, i = n.length;
    if (e.hasNumberedRef = !0, o = { "": l, "+": i + l, "-": i + 1 - l }[s.groups.sign], o < 1) throw new Error("Invalid subroutine number");
  } else o === "0" && (o = 0);
  const a = Dr(o);
  return r.push(a), a;
}
function Ei(t, e) {
  return { type: "AbsenceFunction", kind: t, body: Le(e?.body) };
}
function se(t) {
  return { type: "Alternative", body: Ur(t?.body) };
}
function Tt(t, e) {
  const n = { type: "Assertion", kind: t };
  return (t === "word_boundary" || t === "text_segment_boundary") && (n.negate = !!e?.negate), n;
}
function Bt(t, e) {
  const n = !!e?.orphan;
  return { type: "Backreference", ref: t, ...n && { orphan: n } };
}
function Or(t, e) {
  const n = { name: void 0, isSubroutined: !1, ...e };
  if (n.name !== void 0 && !Bi(n.name)) throw new Error(`Group name "${n.name}" invalid in Oniguruma`);
  return { type: "CapturingGroup", number: t, ...n.name && { name: n.name }, ...n.isSubroutined && { isSubroutined: n.isSubroutined }, body: Le(e?.body) };
}
function tt(t, e) {
  const n = { useLastValid: !1, ...e };
  if (t > 1114111) {
    const r = t.toString(16);
    if (n.useLastValid) t = 1114111;
    else throw t > 1310719 ? new Error(`Invalid code point out of range "\\x{${r}}"`) : new Error(`Invalid code point out of range in JS "\\x{${r}}"`);
  }
  return { type: "Character", value: t };
}
function Ue(t) {
  const e = { kind: "union", negate: !1, ...t };
  return { type: "CharacterClass", kind: e.kind, negate: e.negate, body: Ur(t?.body) };
}
function Ai(t, e) {
  if (e.value < t.value) throw new Error("Character class range out of order");
  return { type: "CharacterClassRange", min: t, max: e };
}
function Mt(t, e) {
  const n = !!e?.negate, r = { type: "CharacterSet", kind: t };
  return (t === "digit" || t === "hex" || t === "newline" || t === "space" || t === "word") && (r.negate = n), (t === "text_segment" || t === "newline" && !n) && (r.variableLength = !0), r;
}
function Ri(t, e = {}) {
  if (t === "keep") return { type: "Directive", kind: t };
  if (t === "flags") return { type: "Directive", kind: t, flags: ye(e.flags) };
  throw new Error(`Unexpected directive kind "${t}"`);
}
function Ni(t) {
  return { type: "Flags", ...t };
}
function U(t) {
  const e = t?.atomic, n = t?.flags;
  if (e && n) throw new Error("Atomic group cannot have flags");
  return { type: "Group", ...e && { atomic: e }, ...n && { flags: n }, body: Le(t?.body) };
}
function te(t) {
  const e = { behind: !1, negate: !1, ...t };
  return { type: "LookaroundAssertion", kind: e.behind ? "lookbehind" : "lookahead", negate: e.negate, body: Le(t?.body) };
}
function Li(t, e, n) {
  return { type: "NamedCallout", kind: t, tag: e, arguments: n };
}
function $i(t, e) {
  const n = !!e?.negate;
  if (!Qt.has(t)) throw new Error(`Invalid POSIX class "${t}"`);
  return { type: "CharacterSet", kind: "posix", value: t, negate: n };
}
function Gr(t, e, n, r) {
  if (e > n) throw new Error("Invalid reversed quantifier range");
  return { type: "Quantifier", kind: t, min: e, max: n, body: r };
}
function Pi(t, e) {
  return { type: "Regex", body: Le(e?.body), flags: t };
}
function Dr(t) {
  return { type: "Subroutine", ref: t };
}
function de(t, e) {
  const n = { negate: !1, normalizeUnknownPropertyNames: !1, skipPropertyNameValidation: !1, unicodePropertyMap: null, ...e };
  let r = n.unicodePropertyMap?.get(nt(t));
  if (!r) {
    if (n.normalizeUnknownPropertyNames) r = Mi(t);
    else if (n.unicodePropertyMap && !n.skipPropertyNameValidation) throw new Error(L`Invalid Unicode property "\p{${t}}"`);
  }
  return { type: "CharacterSet", kind: "property", value: r ?? t, negate: n.negate };
}
function Ti({ flags: t, kind: e, name: n, negate: r, number: o }) {
  switch (e) {
    case "absence_repeater":
      return Ei("repeater");
    case "atomic":
      return U({ atomic: !0 });
    case "capturing":
      return Or(o, { name: n });
    case "group":
      return U({ flags: t });
    case "lookahead":
    case "lookbehind":
      return te({ behind: e === "lookbehind", negate: r });
    default:
      throw new Error(`Unexpected group kind "${e}"`);
  }
}
function Le(t) {
  if (t === void 0) t = [se()];
  else if (!Array.isArray(t) || !t.length || !t.every((e) => e.type === "Alternative")) throw new Error("Invalid body; expected array of one or more Alternative nodes");
  return t;
}
function Ur(t) {
  if (t === void 0) t = [];
  else if (!Array.isArray(t) || !t.every((e) => !!e.type)) throw new Error("Invalid body; expected array of nodes");
  return t;
}
function Nn(t) {
  return t.type === "LookaroundAssertion" && t.kind === "lookahead";
}
function Ln(t) {
  return t.type === "LookaroundAssertion" && t.kind === "lookbehind";
}
function Bi(t) {
  return /^[\p{Alpha}\p{Pc}][^)]*$/u.test(t);
}
function Mi(t) {
  return t.trim().replace(/[- _]+/g, "_").replace(/[A-Z][a-z]+(?=[A-Z])/g, "$&_").replace(/[A-Za-z]+/g, (e) => e[0].toUpperCase() + e.slice(1).toLowerCase());
}
function nt(t) {
  return t.replace(/[- _]+/g, "").toLowerCase();
}
function $n(t, e) {
  const n = e;
  return ye(t, `Unclosed character class${n?.type === "Character" && n.value === 93 && n.raw === "]" ? ' (started with "]")' : ""}`);
}
function Pn(t) {
  return ye(t, "Unclosed group");
}
function Se(t, e, n = null) {
  function r(s, a) {
    for (let l = 0; l < s.length; l++) {
      const i = o(s[l], a, l, s);
      l = Math.max(-1, l + i);
    }
  }
  function o(s, a = null, l = null, i = null) {
    let c = 0, u = !1;
    const d = { node: s, parent: a, key: l, container: i, root: t, remove() {
      Fe(i).splice(Math.max(0, le(l) + c), 1), c--, u = !0;
    }, removeAllNextSiblings() {
      return Fe(i).splice(le(l) + 1);
    }, removeAllPrevSiblings() {
      const m = le(l) + c;
      return c -= m, Fe(i).splice(0, Math.max(0, m));
    }, replaceWith(m, C = {}) {
      const y = !!C.traverse;
      i ? i[Math.max(0, le(l) + c)] = m : ye(a, "Can't replace root node")[l] = m, y && o(m, a, l, i), u = !0;
    }, replaceWithMultiple(m, C = {}) {
      const y = !!C.traverse;
      if (Fe(i).splice(Math.max(0, le(l) + c), 1, ...m), c += m.length - 1, y) {
        let k = 0;
        for (let v = 0; v < m.length; v++) k += o(m[v], a, le(l) + v + k, i);
      }
      u = !0;
    }, skip() {
      u = !0;
    } }, { type: f } = s, p = e["*"], h = e[f], b = typeof p == "function" ? p : p?.enter, w = typeof h == "function" ? h : h?.enter;
    if (b?.(d, n), w?.(d, n), !u) switch (f) {
      case "AbsenceFunction":
      case "Alternative":
      case "CapturingGroup":
      case "CharacterClass":
      case "Group":
      case "LookaroundAssertion":
        r(s.body, s);
        break;
      case "Assertion":
      case "Backreference":
      case "Character":
      case "CharacterSet":
      case "Directive":
      case "Flags":
      case "NamedCallout":
      case "Subroutine":
        break;
      case "CharacterClassRange":
        o(s.min, s, "min"), o(s.max, s, "max");
        break;
      case "Quantifier":
        o(s.body, s, "body");
        break;
      case "Regex":
        r(s.body, s), o(s.flags, s, "flags");
        break;
      default:
        throw new Error(`Unexpected node type "${f}"`);
    }
    return h?.exit?.(d, n), p?.exit?.(d, n), c;
  }
  return o(t), t;
}
function Fe(t) {
  if (!Array.isArray(t)) throw new Error("Container expected");
  return t;
}
function le(t) {
  if (typeof t != "number") throw new Error("Numeric key expected");
  return t;
}
const Fi = String.raw`\(\?(?:[:=!>A-Za-z\-]|<[=!]|\(DEFINE\))`;
function Oi(t, e) {
  for (let n = 0; n < t.length; n++)
    t[n] >= e && t[n]++;
}
function Gi(t, e, n, r) {
  return t.slice(0, e) + r + t.slice(e + n.length);
}
const D = Object.freeze({
  DEFAULT: "DEFAULT",
  CHAR_CLASS: "CHAR_CLASS"
});
function Yt(t, e, n, r) {
  const o = new RegExp(String.raw`${e}|(?<$skip>\[\^?|\\?.)`, "gsu"), s = [!1];
  let a = 0, l = "";
  for (const i of t.matchAll(o)) {
    const { 0: c, groups: { $skip: u } } = i;
    if (!u && (!r || r === D.DEFAULT == !a)) {
      n instanceof Function ? l += n(i, {
        context: a ? D.CHAR_CLASS : D.DEFAULT,
        negated: s[s.length - 1]
      }) : l += n;
      continue;
    }
    c[0] === "[" ? (a++, s.push(c[1] === "^")) : c === "]" && a && (a--, s.pop()), l += c;
  }
  return l;
}
function jr(t, e, n, r) {
  Yt(t, e, n, r);
}
function Di(t, e, n = 0, r) {
  if (!new RegExp(e, "su").test(t))
    return null;
  const o = new RegExp(`${e}|(?<$skip>\\\\?.)`, "gsu");
  o.lastIndex = n;
  let s = 0, a;
  for (; a = o.exec(t); ) {
    const { 0: l, groups: { $skip: i } } = a;
    if (!i && (!r || r === D.DEFAULT == !s))
      return a;
    l === "[" ? s++ : l === "]" && s && s--, o.lastIndex == a.index && o.lastIndex++;
  }
  return null;
}
function Oe(t, e, n) {
  return !!Di(t, e, 0, n);
}
function Ui(t, e) {
  const n = /\\?./gsu;
  n.lastIndex = e;
  let r = t.length, o = 0, s = 1, a;
  for (; a = n.exec(t); ) {
    const [l] = a;
    if (l === "[")
      o++;
    else if (o)
      l === "]" && o--;
    else if (l === "(")
      s++;
    else if (l === ")" && (s--, !s)) {
      r = a.index;
      break;
    }
  }
  return t.slice(e, r);
}
const Tn = new RegExp(String.raw`(?<noncapturingStart>${Fi})|(?<capturingStart>\((?:\?<[^>]+>)?)|\\?.`, "gsu");
function ji(t, e) {
  const n = e?.hiddenCaptures ?? [];
  let r = e?.captureTransfers ?? /* @__PURE__ */ new Map();
  if (!/\(\?>/.test(t))
    return {
      pattern: t,
      captureTransfers: r,
      hiddenCaptures: n
    };
  const o = "(?>", s = "(?:(?=(", a = [0], l = [];
  let i = 0, c = 0, u = NaN, d;
  do {
    d = !1;
    let f = 0, p = 0, h = !1, b;
    for (Tn.lastIndex = Number.isNaN(u) ? 0 : u + s.length; b = Tn.exec(t); ) {
      const { 0: w, index: m, groups: { capturingStart: C, noncapturingStart: y } } = b;
      if (w === "[")
        f++;
      else if (f)
        w === "]" && f--;
      else if (w === o && !h)
        u = m, h = !0;
      else if (h && y)
        p++;
      else if (C)
        h ? p++ : (i++, a.push(i + c));
      else if (w === ")" && h) {
        if (!p) {
          c++;
          const k = i + c;
          if (t = `${t.slice(0, u)}${s}${t.slice(u + o.length, m)}))<$$${k}>)${t.slice(m + 1)}`, d = !0, l.push(k), Oi(n, k), r.size) {
            const v = /* @__PURE__ */ new Map();
            r.forEach((T, B) => {
              v.set(
                B >= k ? B + 1 : B,
                T.map((W) => W >= k ? W + 1 : W)
              );
            }), r = v;
          }
          break;
        }
        p--;
      }
    }
  } while (d);
  return n.push(...l), t = Yt(
    t,
    String.raw`\\(?<backrefNum>[1-9]\d*)|<\$\$(?<wrappedBackrefNum>\d+)>`,
    ({ 0: f, groups: { backrefNum: p, wrappedBackrefNum: h } }) => {
      if (p) {
        const b = +p;
        if (b > a.length - 1)
          throw new Error(`Backref "${f}" greater than number of captures`);
        return `\\${a[b]}`;
      }
      return `\\${h}`;
    },
    D.DEFAULT
  ), {
    pattern: t,
    captureTransfers: r,
    hiddenCaptures: n
  };
}
const Hr = String.raw`(?:[?*+]|\{\d+(?:,\d*)?\})`, gt = new RegExp(String.raw`
\\(?: \d+
  | c[A-Za-z]
  | [gk]<[^>]+>
  | [pPu]\{[^\}]+\}
  | u[A-Fa-f\d]{4}
  | x[A-Fa-f\d]{2}
  )
| \((?: \? (?: [:=!>]
  | <(?:[=!]|[^>]+>)
  | [A-Za-z\-]+:
  | \(DEFINE\)
  ))?
| (?<qBase>${Hr})(?<qMod>[?+]?)(?<invalidQ>[?*+\{]?)
| \\?.
`.replace(/\s+/g, ""), "gsu");
function Hi(t) {
  if (!new RegExp(`${Hr}\\+`).test(t))
    return {
      pattern: t
    };
  const e = [];
  let n = null, r = null, o = "", s = 0, a;
  for (gt.lastIndex = 0; a = gt.exec(t); ) {
    const { 0: l, index: i, groups: { qBase: c, qMod: u, invalidQ: d } } = a;
    if (l === "[")
      s || (r = i), s++;
    else if (l === "]")
      s ? s-- : r = null;
    else if (!s)
      if (u === "+" && o && !o.startsWith("(")) {
        if (d)
          throw new Error(`Invalid quantifier "${l}"`);
        let f = -1;
        if (/^\{\d+\}$/.test(c))
          t = Gi(t, i + c.length, u, "");
        else {
          if (o === ")" || o === "]") {
            const p = o === ")" ? n : r;
            if (p === null)
              throw new Error(`Invalid unmatched "${o}"`);
            t = `${t.slice(0, p)}(?>${t.slice(p, i)}${c})${t.slice(i + l.length)}`;
          } else
            t = `${t.slice(0, i - o.length)}(?>${o}${c})${t.slice(i + l.length)}`;
          f += 4;
        }
        gt.lastIndex += f;
      } else l[0] === "(" ? e.push(i) : l === ")" && (n = e.length ? e.pop() : null);
    o = l;
  }
  return {
    pattern: t
  };
}
const G = String.raw, Wi = G`\\g<(?<gRNameOrNum>[^>&]+)&R=(?<gRDepth>[^>]+)>`, Ft = G`\(\?R=(?<rDepth>[^\)]+)\)|${Wi}`, rt = G`\(\?<(?![=!])(?<captureName>[^>]+)>`, Wr = G`${rt}|(?<unnamed>\()(?!\?)`, J = new RegExp(G`${rt}|${Ft}|\(\?|\\?.`, "gsu"), mt = "Cannot use multiple overlapping recursions";
function zi(t, e) {
  const { hiddenCaptures: n, mode: r } = {
    hiddenCaptures: [],
    mode: "plugin",
    ...e
  };
  let o = e?.captureTransfers ?? /* @__PURE__ */ new Map();
  if (!new RegExp(Ft, "su").test(t))
    return {
      pattern: t,
      captureTransfers: o,
      hiddenCaptures: n
    };
  if (r === "plugin" && Oe(t, G`\(\?\(DEFINE\)`, D.DEFAULT))
    throw new Error("DEFINE groups cannot be used with recursion");
  const s = [], a = Oe(t, G`\\[1-9]`, D.DEFAULT), l = /* @__PURE__ */ new Map(), i = [];
  let c = !1, u = 0, d = 0, f;
  for (J.lastIndex = 0; f = J.exec(t); ) {
    const { 0: p, groups: { captureName: h, rDepth: b, gRNameOrNum: w, gRDepth: m } } = f;
    if (p === "[")
      u++;
    else if (u)
      p === "]" && u--;
    else if (b) {
      if (Bn(b), c)
        throw new Error(mt);
      if (a)
        throw new Error(
          // When used in `external` mode by transpilers other than Regex+, backrefs might have
          // gone through conversion from named to numbered, so avoid a misleading error
          `${r === "external" ? "Backrefs" : "Numbered backrefs"} cannot be used with global recursion`
        );
      const C = t.slice(0, f.index), y = t.slice(J.lastIndex);
      if (Oe(y, Ft, D.DEFAULT))
        throw new Error(mt);
      const k = +b - 1;
      t = Mn(
        C,
        y,
        k,
        !1,
        n,
        s,
        d
      ), o = On(
        o,
        C,
        k,
        s.length,
        0,
        d
      );
      break;
    } else if (w) {
      Bn(m);
      let C = !1;
      for (const K of i)
        if (K.name === w || K.num === +w) {
          if (C = !0, K.hasRecursedWithin)
            throw new Error(mt);
          break;
        }
      if (!C)
        throw new Error(G`Recursive \g cannot be used outside the referenced group "${r === "external" ? w : G`\g<${w}&R=${m}>`}"`);
      const y = l.get(w), k = Ui(t, y);
      if (a && Oe(k, G`${rt}|\((?!\?)`, D.DEFAULT))
        throw new Error(
          // When used in `external` mode by transpilers other than Regex+, backrefs might have
          // gone through conversion from named to numbered, so avoid a misleading error
          `${r === "external" ? "Backrefs" : "Numbered backrefs"} cannot be used with recursion of capturing groups`
        );
      const v = t.slice(y, f.index), T = k.slice(v.length + p.length), B = s.length, W = +m - 1, $e = Mn(
        v,
        T,
        W,
        !0,
        n,
        s,
        d
      );
      o = On(
        o,
        v,
        W,
        s.length - B,
        B,
        d
      );
      const st = t.slice(0, y), we = t.slice(y + k.length);
      t = `${st}${$e}${we}`, J.lastIndex += $e.length - p.length - v.length - T.length, i.forEach((K) => K.hasRecursedWithin = !0), c = !0;
    } else if (h)
      d++, l.set(String(d), J.lastIndex), l.set(h, J.lastIndex), i.push({
        num: d,
        name: h
      });
    else if (p[0] === "(") {
      const C = p === "(";
      C && (d++, l.set(String(d), J.lastIndex)), i.push(C ? { num: d } : {});
    } else p === ")" && i.pop();
  }
  return n.push(...s), {
    pattern: t,
    captureTransfers: o,
    hiddenCaptures: n
  };
}
function Bn(t) {
  const e = `Max depth must be integer between 2 and 100; used ${t}`;
  if (!/^[1-9]\d*$/.test(t))
    throw new Error(e);
  if (t = +t, t < 2 || t > 100)
    throw new Error(e);
}
function Mn(t, e, n, r, o, s, a) {
  const l = /* @__PURE__ */ new Set();
  r && jr(t + e, rt, ({ groups: { captureName: c } }) => {
    l.add(c);
  }, D.DEFAULT);
  const i = [
    n,
    r ? l : null,
    o,
    s,
    a
  ];
  return `${t}${Fn(`(?:${t}`, "forward", ...i)}(?:)${Fn(`${e})`, "backward", ...i)}${e}`;
}
function Fn(t, e, n, r, o, s, a) {
  const i = (u) => e === "forward" ? u + 2 : n - u + 2 - 1;
  let c = "";
  for (let u = 0; u < n; u++) {
    const d = i(u);
    c += Yt(
      t,
      G`${Wr}|\\k<(?<backref>[^>]+)>`,
      ({ 0: f, groups: { captureName: p, unnamed: h, backref: b } }) => {
        if (b && r && !r.has(b))
          return f;
        const w = `_$${d}`;
        if (h || p) {
          const m = a + s.length + 1;
          return s.push(m), qi(o, m), h ? f : `(?<${p}${w}>`;
        }
        return G`\k<${b}${w}>`;
      },
      D.DEFAULT
    );
  }
  return c;
}
function qi(t, e) {
  for (let n = 0; n < t.length; n++)
    t[n] >= e && t[n]++;
}
function On(t, e, n, r, o, s) {
  if (t.size && r) {
    let a = 0;
    jr(e, Wr, () => a++, D.DEFAULT);
    const l = s - a + o, i = /* @__PURE__ */ new Map();
    return t.forEach((c, u) => {
      const d = (r - a * n) / n, f = a * n, p = u > l + a ? u + r : u, h = [];
      for (const b of c)
        if (b <= l)
          h.push(b);
        else if (b > l + a + d)
          h.push(b + r);
        else if (b <= l + a)
          for (let w = 0; w <= n; w++)
            h.push(b + a * w);
        else
          for (let w = 0; w <= n; w++)
            h.push(b + f + d * w);
      i.set(p, h);
    }), i;
  }
  return t;
}
var A = String.fromCodePoint, S = String.raw, j = {}, ot = globalThis.RegExp;
j.flagGroups = (() => {
  try {
    new ot("(?i:)");
  } catch {
    return !1;
  }
  return !0;
})();
j.unicodeSets = (() => {
  try {
    new ot("[[]]", "v");
  } catch {
    return !1;
  }
  return !0;
})();
j.bugFlagVLiteralHyphenIsRange = j.unicodeSets ? (() => {
  try {
    new ot(S`[\d\-a]`, "v");
  } catch {
    return !0;
  }
  return !1;
})() : !1;
j.bugNestedClassIgnoresNegation = j.unicodeSets && new ot("[[^a]]", "v").test("a");
function Ye(t, { enable: e, disable: n }) {
  return {
    dotAll: !n?.dotAll && !!(e?.dotAll || t.dotAll),
    ignoreCase: !n?.ignoreCase && !!(e?.ignoreCase || t.ignoreCase)
  };
}
function Ae(t, e, n) {
  return t.has(e) || t.set(e, n), t.get(e);
}
function Ot(t, e) {
  return Gn[t] >= Gn[e];
}
function Vi(t, e) {
  if (t == null)
    throw new Error(e ?? "Value expected");
  return t;
}
var Gn = {
  ES2025: 2025,
  ES2024: 2024,
  ES2018: 2018
}, Xi = (
  /** @type {const} */
  {
    auto: "auto",
    ES2025: "ES2025",
    ES2024: "ES2024",
    ES2018: "ES2018"
  }
);
function zr(t = {}) {
  if ({}.toString.call(t) !== "[object Object]")
    throw new Error("Unexpected options");
  if (t.target !== void 0 && !Xi[t.target])
    throw new Error(`Unexpected target "${t.target}"`);
  const e = {
    // Sets the level of emulation rigor/strictness.
    accuracy: "default",
    // Disables advanced emulation that relies on returning a `RegExp` subclass, resulting in
    // certain patterns not being emulatable.
    avoidSubclass: !1,
    // Oniguruma flags; a string with `i`, `m`, `x`, `D`, `S`, `W`, `y{g}` in any order (all
    // optional). Oniguruma's `m` is equivalent to JavaScript's `s` (`dotAll`).
    flags: "",
    // Include JavaScript flag `g` (`global`) in the result.
    global: !1,
    // Include JavaScript flag `d` (`hasIndices`) in the result.
    hasIndices: !1,
    // Delay regex construction until first use if the transpiled pattern is at least this length.
    lazyCompileLength: 1 / 0,
    // JavaScript version used for generated regexes. Using `auto` detects the best value based on
    // your environment. Later targets allow faster processing, simpler generated source, and
    // support for additional features.
    target: "auto",
    // Disables minifications that simplify the pattern without changing the meaning.
    verbose: !1,
    ...t,
    // Advanced options that override standard behavior, error checking, and flags when enabled.
    rules: {
      // Useful with TextMate grammars that merge backreferences across patterns.
      allowOrphanBackrefs: !1,
      // Use ASCII `\b` and `\B`, which increases search performance of generated regexes.
      asciiWordBoundaries: !1,
      // Allow unnamed captures and numbered calls (backreferences and subroutines) when using
      // named capture. This is Oniguruma option `ONIG_OPTION_CAPTURE_GROUP`; on by default in
      // `vscode-oniguruma`.
      captureGroup: !1,
      // Change the recursion depth limit from Oniguruma's `20` to an integer `2`–`20`.
      recursionLimit: 20,
      // `^` as `\A`; `$` as`\Z`. Improves search performance of generated regexes without changing
      // the meaning if searching line by line. This is Oniguruma option `ONIG_OPTION_SINGLELINE`.
      singleline: !1,
      ...t.rules
    }
  };
  return e.target === "auto" && (e.target = j.flagGroups ? "ES2025" : j.unicodeSets ? "ES2024" : "ES2018"), e;
}
var Ki = "[	-\r ]", Qi = /* @__PURE__ */ new Set([
  A(304),
  // İ
  A(305)
  // ı
]), q = S`[\p{L}\p{M}\p{N}\p{Pc}]`;
function qr(t) {
  if (Qi.has(t))
    return [t];
  const e = /* @__PURE__ */ new Set(), n = t.toLowerCase(), r = n.toUpperCase(), o = Ji.get(n), s = Zi.get(n), a = Yi.get(n);
  return [...r].length === 1 && e.add(r), a && e.add(a), o && e.add(o), e.add(n), s && e.add(s), [...e];
}
var Jt = /* @__PURE__ */ new Map(
  `C Other
Cc Control cntrl
Cf Format
Cn Unassigned
Co Private_Use
Cs Surrogate
L Letter
LC Cased_Letter
Ll Lowercase_Letter
Lm Modifier_Letter
Lo Other_Letter
Lt Titlecase_Letter
Lu Uppercase_Letter
M Mark Combining_Mark
Mc Spacing_Mark
Me Enclosing_Mark
Mn Nonspacing_Mark
N Number
Nd Decimal_Number digit
Nl Letter_Number
No Other_Number
P Punctuation punct
Pc Connector_Punctuation
Pd Dash_Punctuation
Pe Close_Punctuation
Pf Final_Punctuation
Pi Initial_Punctuation
Po Other_Punctuation
Ps Open_Punctuation
S Symbol
Sc Currency_Symbol
Sk Modifier_Symbol
Sm Math_Symbol
So Other_Symbol
Z Separator
Zl Line_Separator
Zp Paragraph_Separator
Zs Space_Separator
ASCII
ASCII_Hex_Digit AHex
Alphabetic Alpha
Any
Assigned
Bidi_Control Bidi_C
Bidi_Mirrored Bidi_M
Case_Ignorable CI
Cased
Changes_When_Casefolded CWCF
Changes_When_Casemapped CWCM
Changes_When_Lowercased CWL
Changes_When_NFKC_Casefolded CWKCF
Changes_When_Titlecased CWT
Changes_When_Uppercased CWU
Dash
Default_Ignorable_Code_Point DI
Deprecated Dep
Diacritic Dia
Emoji
Emoji_Component EComp
Emoji_Modifier EMod
Emoji_Modifier_Base EBase
Emoji_Presentation EPres
Extended_Pictographic ExtPict
Extender Ext
Grapheme_Base Gr_Base
Grapheme_Extend Gr_Ext
Hex_Digit Hex
IDS_Binary_Operator IDSB
IDS_Trinary_Operator IDST
ID_Continue IDC
ID_Start IDS
Ideographic Ideo
Join_Control Join_C
Logical_Order_Exception LOE
Lowercase Lower
Math
Noncharacter_Code_Point NChar
Pattern_Syntax Pat_Syn
Pattern_White_Space Pat_WS
Quotation_Mark QMark
Radical
Regional_Indicator RI
Sentence_Terminal STerm
Soft_Dotted SD
Terminal_Punctuation Term
Unified_Ideograph UIdeo
Uppercase Upper
Variation_Selector VS
White_Space space
XID_Continue XIDC
XID_Start XIDS`.split(/\s/).map((t) => [nt(t), t])
), Zi = /* @__PURE__ */ new Map([
  ["s", A(383)],
  // s, ſ
  [A(383), "s"]
  // ſ, s
]), Yi = /* @__PURE__ */ new Map([
  [A(223), A(7838)],
  // ß, ẞ
  [A(107), A(8490)],
  // k, K (Kelvin)
  [A(229), A(8491)],
  // å, Å (Angstrom)
  [A(969), A(8486)]
  // ω, Ω (Ohm)
]), Ji = new Map([
  Q(453),
  Q(456),
  Q(459),
  Q(498),
  ...bt(8072, 8079),
  ...bt(8088, 8095),
  ...bt(8104, 8111),
  Q(8124),
  Q(8140),
  Q(8188)
]), el = /* @__PURE__ */ new Map([
  ["alnum", S`[\p{Alpha}\p{Nd}]`],
  ["alpha", S`\p{Alpha}`],
  ["ascii", S`\p{ASCII}`],
  ["blank", S`[\p{Zs}\t]`],
  ["cntrl", S`\p{Cc}`],
  ["digit", S`\p{Nd}`],
  ["graph", S`[\P{space}&&\P{Cc}&&\P{Cn}&&\P{Cs}]`],
  ["lower", S`\p{Lower}`],
  ["print", S`[[\P{space}&&\P{Cc}&&\P{Cn}&&\P{Cs}]\p{Zs}]`],
  ["punct", S`[\p{P}\p{S}]`],
  // Updated value from Onig 6.9.9; changed from Unicode `\p{punct}`
  ["space", S`\p{space}`],
  ["upper", S`\p{Upper}`],
  ["word", S`[\p{Alpha}\p{M}\p{Nd}\p{Pc}]`],
  ["xdigit", S`\p{AHex}`]
]);
function tl(t, e) {
  const n = [];
  for (let r = t; r <= e; r++)
    n.push(r);
  return n;
}
function Q(t) {
  const e = A(t);
  return [e.toLowerCase(), e];
}
function bt(t, e) {
  return tl(t, e).map((n) => Q(n));
}
var Vr = /* @__PURE__ */ new Set([
  "Lower",
  "Lowercase",
  "Upper",
  "Uppercase",
  "Ll",
  "Lowercase_Letter",
  "Lt",
  "Titlecase_Letter",
  "Lu",
  "Uppercase_Letter"
  // The `Changes_When_*` properties (and their aliases) could be included, but they're very rare.
  // Some other properties include a handful of chars with specific cases only, but these chars are
  // generally extreme edge cases and using such properties case insensitively generally produces
  // undesired behavior anyway
]);
function nl(t, e) {
  const n = {
    // A couple edge cases exist where options `accuracy` and `bestEffortTarget` are used:
    // - `CharacterSet` kind `text_segment` (`\X`): An exact representation would require heavy
    //   Unicode data; a best-effort approximation requires knowing the target.
    // - `CharacterSet` kind `posix` with values `graph` and `print`: Their complex Unicode
    //   representations would be hard to change to ASCII versions after the fact in the generator
    //   based on `target`/`accuracy`, so produce the appropriate structure here.
    accuracy: "default",
    asciiWordBoundaries: !1,
    avoidSubclass: !1,
    bestEffortTarget: "ES2025",
    ...e
  };
  Xr(t);
  const r = {
    accuracy: n.accuracy,
    asciiWordBoundaries: n.asciiWordBoundaries,
    avoidSubclass: n.avoidSubclass,
    flagDirectivesByAlt: /* @__PURE__ */ new Map(),
    jsGroupNameMap: /* @__PURE__ */ new Map(),
    minTargetEs2024: Ot(n.bestEffortTarget, "ES2024"),
    passedLookbehind: !1,
    strategy: null,
    // Subroutines can appear before the groups they ref, so collect reffed nodes for a second pass 
    subroutineRefMap: /* @__PURE__ */ new Map(),
    supportedGNodes: /* @__PURE__ */ new Set(),
    digitIsAscii: t.flags.digitIsAscii,
    spaceIsAscii: t.flags.spaceIsAscii,
    wordIsAscii: t.flags.wordIsAscii
  };
  Se(t, rl, r);
  const o = {
    dotAll: t.flags.dotAll,
    ignoreCase: t.flags.ignoreCase
  }, s = {
    currentFlags: o,
    prevFlags: null,
    globalFlags: o,
    groupOriginByCopy: /* @__PURE__ */ new Map(),
    groupsByName: /* @__PURE__ */ new Map(),
    multiplexCapturesToLeftByRef: /* @__PURE__ */ new Map(),
    openRefs: /* @__PURE__ */ new Map(),
    reffedNodesByReferencer: /* @__PURE__ */ new Map(),
    subroutineRefMap: r.subroutineRefMap
  };
  Se(t, ol, s);
  const a = {
    groupsByName: s.groupsByName,
    highestOrphanBackref: 0,
    numCapturesToLeft: 0,
    reffedNodesByReferencer: s.reffedNodesByReferencer
  };
  return Se(t, sl, a), t._originMap = s.groupOriginByCopy, t._strategy = r.strategy, t;
}
var rl = {
  AbsenceFunction({ node: t, parent: e, replaceWith: n }) {
    const { body: r, kind: o } = t;
    if (o === "repeater") {
      const s = U();
      s.body[0].body.push(
        // Insert own alts as `body`
        te({ negate: !0, body: r }),
        de("Any")
      );
      const a = U();
      a.body[0].body.push(
        Gr("greedy", 0, 1 / 0, s)
      ), n(I(a, e), { traverse: !0 });
    } else
      throw new Error('Unsupported absence function "(?~|"');
  },
  Alternative: {
    enter({ node: t, parent: e, key: n }, { flagDirectivesByAlt: r }) {
      const o = t.body.filter((s) => s.kind === "flags");
      for (let s = n + 1; s < e.body.length; s++) {
        const a = e.body[s];
        Ae(r, a, []).push(...o);
      }
    },
    exit({ node: t }, { flagDirectivesByAlt: e }) {
      if (e.get(t)?.length) {
        const n = Qr(e.get(t));
        if (n) {
          const r = U({ flags: n });
          r.body[0].body = t.body, t.body = [I(r, t)];
        }
      }
    }
  },
  Assertion({ node: t, parent: e, key: n, container: r, root: o, remove: s, replaceWith: a }, l) {
    const { kind: i, negate: c } = t, { asciiWordBoundaries: u, avoidSubclass: d, supportedGNodes: f, wordIsAscii: p } = l;
    if (i === "text_segment_boundary")
      throw new Error(`Unsupported text segment boundary "\\${c ? "Y" : "y"}"`);
    if (i === "line_end")
      a(I(te({ body: [
        se({ body: [Tt("string_end")] }),
        se({ body: [tt(10)] })
        // `\n`
      ] }), e));
    else if (i === "line_start")
      a(I(V(S`(?<=\A|\n(?!\z))`, { skipLookbehindValidation: !0 }), e));
    else if (i === "search_start")
      if (f.has(t))
        o.flags.sticky = !0, s();
      else {
        const h = r[n - 1];
        if (h && dl(h))
          a(I(te({ negate: !0 }), e));
        else {
          if (d)
            throw new Error(S`Uses "\G" in a way that requires a subclass`);
          a(Z(Tt("string_start"), e)), l.strategy = "clip_search";
        }
      }
    else if (!(i === "string_end" || i === "string_start")) if (i === "string_end_newline")
      a(I(V(S`(?=\n?\z)`), e));
    else if (i === "word_boundary") {
      if (!p && !u) {
        const h = `(?:(?<=${q})(?!${q})|(?<!${q})(?=${q}))`, b = `(?:(?<=${q})(?=${q})|(?<!${q})(?!${q}))`;
        a(I(V(c ? b : h), e));
      }
    } else
      throw new Error(`Unexpected assertion kind "${i}"`);
  },
  Backreference({ node: t }, { jsGroupNameMap: e }) {
    let { ref: n } = t;
    typeof n == "string" && !wt(n) && (n = yt(n, e), t.ref = n);
  },
  CapturingGroup({ node: t }, { jsGroupNameMap: e, subroutineRefMap: n }) {
    let { name: r } = t;
    r && !wt(r) && (r = yt(r, e), t.name = r), n.set(t.number, t), r && n.set(r, t);
  },
  CharacterClassRange({ node: t, parent: e, replaceWith: n }) {
    if (e.kind === "intersection") {
      const r = Ue({ body: [t] });
      n(I(r, e), { traverse: !0 });
    }
  },
  CharacterSet({ node: t, parent: e, replaceWith: n }, { accuracy: r, minTargetEs2024: o, digitIsAscii: s, spaceIsAscii: a, wordIsAscii: l }) {
    const { kind: i, negate: c, value: u } = t;
    if (s && (i === "digit" || u === "digit")) {
      n(Z(Mt("digit", { negate: c }), e));
      return;
    }
    if (a && (i === "space" || u === "space")) {
      n(I(Ct(V(Ki), c), e));
      return;
    }
    if (l && (i === "word" || u === "word")) {
      n(Z(Mt("word", { negate: c }), e));
      return;
    }
    if (i === "any")
      n(Z(de("Any"), e));
    else if (i === "digit")
      n(Z(de("Nd", { negate: c }), e));
    else if (i !== "dot") if (i === "text_segment") {
      if (r === "strict")
        throw new Error(S`Use of "\X" requires non-strict accuracy`);
      const d = "\\p{Emoji}(?:\\p{EMod}|\\uFE0F\\u20E3?|[\\x{E0020}-\\x{E007E}]+\\x{E007F})?", f = S`\p{RI}{2}|${d}(?:\u200D${d})*`;
      n(I(V(
        // Close approximation of an extended grapheme cluster; see <unicode.org/reports/tr29/>
        S`(?>\r\n|${o ? S`\p{RGI_Emoji}` : f}|\P{M}\p{M}*)`,
        // Allow JS property `RGI_Emoji` through
        { skipPropertyNameValidation: !0 }
      ), e));
    } else if (i === "hex")
      n(Z(de("AHex", { negate: c }), e));
    else if (i === "newline")
      n(I(V(c ? `[^
]` : `(?>\r
?|[
\v\f\u2028\u2029])`), e));
    else if (i === "posix")
      if (!o && (u === "graph" || u === "print")) {
        if (r === "strict")
          throw new Error(`POSIX class "${u}" requires min target ES2024 or non-strict accuracy`);
        let d = {
          graph: "!-~",
          print: " -~"
        }[u];
        c && (d = `\0-${A(d.codePointAt(0) - 1)}${A(d.codePointAt(2) + 1)}-􏿿`), n(I(V(`[${d}]`), e));
      } else
        n(I(Ct(V(el.get(u)), c), e));
    else if (i === "property")
      Jt.has(nt(u)) || (t.key = "sc");
    else if (i === "space")
      n(Z(de("space", { negate: c }), e));
    else if (i === "word")
      n(I(Ct(V(q), c), e));
    else
      throw new Error(`Unexpected character set kind "${i}"`);
  },
  Directive({ node: t, parent: e, root: n, remove: r, replaceWith: o, removeAllPrevSiblings: s, removeAllNextSiblings: a }) {
    const { kind: l, flags: i } = t;
    if (l === "flags")
      if (!i.enable && !i.disable)
        r();
      else {
        const c = U({ flags: i });
        c.body[0].body = a(), o(I(c, e), { traverse: !0 });
      }
    else if (l === "keep") {
      const c = n.body[0], d = n.body.length === 1 && // Not emulatable if within a `CapturingGroup`
      Mr(c, { type: "Group" }) && c.body[0].body.length === 1 ? c.body[0] : n;
      if (e.parent !== d || d.body.length > 1)
        throw new Error(S`Uses "\K" in a way that's unsupported`);
      const f = te({ behind: !0 });
      f.body[0].body = s(), o(I(f, e));
    } else
      throw new Error(`Unexpected directive kind "${l}"`);
  },
  Flags({ node: t, parent: e }) {
    if (t.posixIsAscii)
      throw new Error('Unsupported flag "P"');
    if (t.textSegmentMode === "word")
      throw new Error('Unsupported flag "y{w}"');
    [
      "digitIsAscii",
      // Flag D
      "extended",
      // Flag x
      "posixIsAscii",
      // Flag P
      "spaceIsAscii",
      // Flag S
      "wordIsAscii",
      // Flag W
      "textSegmentMode"
      // Flag y{g} or y{w}
    ].forEach((n) => delete t[n]), Object.assign(t, {
      // JS flag g; no Onig equiv
      global: !1,
      // JS flag d; no Onig equiv
      hasIndices: !1,
      // JS flag m; no Onig equiv but its behavior is always on in Onig. Onig's only line break
      // char is line feed, unlike JS, so this flag isn't used since it would produce inaccurate
      // results (also allows `^` and `$` to be used in the generator for string start and end)
      multiline: !1,
      // JS flag y; no Onig equiv, but used for `\G` emulation
      sticky: t.sticky ?? !1
      // Note: Regex+ doesn't allow explicitly adding flags it handles implicitly, so leave out
      // properties `unicode` (JS flag u) and `unicodeSets` (JS flag v). Keep the existing values
      // for `ignoreCase` (flag i) and `dotAll` (JS flag s, but Onig flag m)
    }), e.options = {
      disable: {
        // Onig uses different rules for flag x than Regex+, so disable the implicit flag
        x: !0,
        // Onig has no flag to control "named capture only" mode but contextually applies its
        // behavior when named capturing is used, so disable Regex+'s implicit flag for it
        n: !0
      },
      force: {
        // Always add flag v because we're generating an AST that relies on it (it enables JS
        // support for Onig features nested classes, intersection, Unicode properties, etc.).
        // However, the generator might disable flag v based on its `target` option
        v: !0
      }
    };
  },
  Group({ node: t }) {
    if (!t.flags)
      return;
    const { enable: e, disable: n } = t.flags;
    e?.extended && delete e.extended, n?.extended && delete n.extended, e?.dotAll && n?.dotAll && delete e.dotAll, e?.ignoreCase && n?.ignoreCase && delete e.ignoreCase, e && !Object.keys(e).length && delete t.flags.enable, n && !Object.keys(n).length && delete t.flags.disable, !t.flags.enable && !t.flags.disable && delete t.flags;
  },
  LookaroundAssertion({ node: t }, e) {
    const { kind: n } = t;
    n === "lookbehind" && (e.passedLookbehind = !0);
  },
  NamedCallout({ node: t, parent: e, replaceWith: n }) {
    const { kind: r } = t;
    if (r === "fail")
      n(I(te({ negate: !0 }), e));
    else
      throw new Error(`Unsupported named callout "(*${r.toUpperCase()}"`);
  },
  Quantifier({ node: t }) {
    if (t.body.type === "Quantifier") {
      const e = U();
      e.body[0].body.push(t.body), t.body = I(e, t);
    }
  },
  Regex: {
    enter({ node: t }, { supportedGNodes: e }) {
      const n = [];
      let r = !1, o = !1;
      for (const s of t.body)
        if (s.body.length === 1 && s.body[0].kind === "search_start")
          s.body.pop();
        else {
          const a = Yr(s.body);
          a ? (r = !0, Array.isArray(a) ? n.push(...a) : n.push(a)) : o = !0;
        }
      r && !o && n.forEach((s) => e.add(s));
    },
    exit(t, { accuracy: e, passedLookbehind: n, strategy: r }) {
      if (e === "strict" && n && r)
        throw new Error(S`Uses "\G" in a way that requires non-strict accuracy`);
    }
  },
  Subroutine({ node: t }, { jsGroupNameMap: e }) {
    let { ref: n } = t;
    typeof n == "string" && !wt(n) && (n = yt(n, e), t.ref = n);
  }
}, ol = {
  Backreference({ node: t }, { multiplexCapturesToLeftByRef: e, reffedNodesByReferencer: n }) {
    const { orphan: r, ref: o } = t;
    r || n.set(t, [...e.get(o).map(({ node: s }) => s)]);
  },
  CapturingGroup: {
    enter({
      node: t,
      parent: e,
      replaceWith: n,
      skip: r
    }, {
      groupOriginByCopy: o,
      groupsByName: s,
      multiplexCapturesToLeftByRef: a,
      openRefs: l,
      reffedNodesByReferencer: i
    }) {
      const c = o.get(t);
      if (c && l.has(t.number)) {
        const d = Z(Dn(t.number), e);
        i.set(d, l.get(t.number)), n(d);
        return;
      }
      l.set(t.number, t), a.set(t.number, []), t.name && Ae(a, t.name, []);
      const u = a.get(t.name ?? t.number);
      for (let d = 0; d < u.length; d++) {
        const f = u[d];
        if (
          // This group is from subroutine expansion, and there's a multiplex value from either the
          // origin node or a prior subroutine expansion group with the same origin
          c === f.node || c && c === f.origin || // This group is not from subroutine expansion, and it comes after a subroutine expansion
          // group that refers to this group
          t === f.origin
        ) {
          u.splice(d, 1);
          break;
        }
      }
      if (a.get(t.number).push({ node: t, origin: c }), t.name && a.get(t.name).push({ node: t, origin: c }), t.name) {
        const d = Ae(s, t.name, /* @__PURE__ */ new Map());
        let f = !1;
        if (c)
          f = !0;
        else
          for (const p of d.values())
            if (!p.hasDuplicateNameToRemove) {
              f = !0;
              break;
            }
        s.get(t.name).set(t, { node: t, hasDuplicateNameToRemove: f });
      }
    },
    exit({ node: t }, { openRefs: e }) {
      e.get(t.number) === t && e.delete(t.number);
    }
  },
  Group: {
    enter({ node: t }, e) {
      e.prevFlags = e.currentFlags, t.flags && (e.currentFlags = Ye(e.currentFlags, t.flags));
    },
    exit(t, e) {
      e.currentFlags = e.prevFlags;
    }
  },
  Subroutine({ node: t, parent: e, replaceWith: n }, r) {
    const { isRecursive: o, ref: s } = t;
    if (o) {
      let u = e;
      for (; (u = u.parent) && !(u.type === "CapturingGroup" && (u.name === s || u.number === s)); )
        ;
      r.reffedNodesByReferencer.set(t, u);
      return;
    }
    const a = r.subroutineRefMap.get(s), l = s === 0, i = l ? Dn(0) : (
      // The reffed group might itself contain subroutines, which are expanded during sub-traversal
      Kr(a, r.groupOriginByCopy, null)
    );
    let c = i;
    if (!l) {
      const u = Qr(ll(
        a,
        (f) => f.type === "Group" && !!f.flags
      )), d = u ? Ye(r.globalFlags, u) : r.globalFlags;
      al(d, r.currentFlags) || (c = U({
        flags: cl(d)
      }), c.body[0].body.push(i));
    }
    n(I(c, e), { traverse: !l });
  }
}, sl = {
  Backreference({ node: t, parent: e, replaceWith: n }, r) {
    if (t.orphan) {
      r.highestOrphanBackref = Math.max(r.highestOrphanBackref, t.ref);
      return;
    }
    const s = r.reffedNodesByReferencer.get(t).filter((a) => il(a, t));
    if (!s.length)
      n(I(te({ negate: !0 }), e));
    else if (s.length > 1) {
      const a = U({
        atomic: !0,
        body: s.reverse().map((l) => se({
          body: [Bt(l.number)]
        }))
      });
      n(I(a, e));
    } else
      t.ref = s[0].number;
  },
  CapturingGroup({ node: t }, e) {
    t.number = ++e.numCapturesToLeft, t.name && e.groupsByName.get(t.name).get(t).hasDuplicateNameToRemove && delete t.name;
  },
  Regex: {
    exit({ node: t }, e) {
      const n = Math.max(e.highestOrphanBackref - e.numCapturesToLeft, 0);
      for (let r = 0; r < n; r++) {
        const o = Or();
        t.body.at(-1).body.push(o);
      }
    }
  },
  Subroutine({ node: t }, e) {
    !t.isRecursive || t.ref === 0 || (t.ref = e.reffedNodesByReferencer.get(t).number);
  }
};
function Xr(t) {
  Se(t, {
    "*"({ node: e, parent: n }) {
      e.parent = n;
    }
  });
}
function al(t, e) {
  return t.dotAll === e.dotAll && t.ignoreCase === e.ignoreCase;
}
function il(t, e) {
  let n = e;
  do {
    if (n.type === "Regex")
      return !1;
    if (n.type === "Alternative")
      continue;
    if (n === t)
      return !1;
    const r = Zr(n.parent);
    for (const o of r) {
      if (o === n)
        break;
      if (o === t || Jr(o, t))
        return !0;
    }
  } while (n = n.parent);
  throw new Error("Unexpected path");
}
function Kr(t, e, n, r) {
  const o = Array.isArray(t) ? [] : {};
  for (const [s, a] of Object.entries(t))
    s === "parent" ? o.parent = Array.isArray(n) ? r : n : a && typeof a == "object" ? o[s] = Kr(a, e, o, n) : (s === "type" && a === "CapturingGroup" && e.set(o, e.get(t) ?? t), o[s] = a);
  return o;
}
function Dn(t) {
  const e = Dr(t);
  return e.isRecursive = !0, e;
}
function ll(t, e) {
  const n = [];
  for (; t = t.parent; )
    (!e || e(t)) && n.push(t);
  return n;
}
function yt(t, e) {
  if (e.has(t))
    return e.get(t);
  const n = `$${e.size}_${t.replace(/^[^$_\p{IDS}]|[^$\u200C\u200D\p{IDC}]/ug, "_")}`;
  return e.set(t, n), n;
}
function Qr(t) {
  const e = ["dotAll", "ignoreCase"], n = { enable: {}, disable: {} };
  return t.forEach(({ flags: r }) => {
    e.forEach((o) => {
      r.enable?.[o] && (delete n.disable[o], n.enable[o] = !0), r.disable?.[o] && (n.disable[o] = !0);
    });
  }), Object.keys(n.enable).length || delete n.enable, Object.keys(n.disable).length || delete n.disable, n.enable || n.disable ? n : null;
}
function cl({ dotAll: t, ignoreCase: e }) {
  const n = {};
  return (t || e) && (n.enable = {}, t && (n.enable.dotAll = !0), e && (n.enable.ignoreCase = !0)), (!t || !e) && (n.disable = {}, !t && (n.disable.dotAll = !0), !e && (n.disable.ignoreCase = !0)), n;
}
function Zr(t) {
  if (!t)
    throw new Error("Node expected");
  const { body: e } = t;
  return Array.isArray(e) ? e : e ? [e] : null;
}
function Yr(t) {
  const e = t.find((n) => n.kind === "search_start" || fl(n, { negate: !1 }) || !ul(n));
  if (!e)
    return null;
  if (e.kind === "search_start")
    return e;
  if (e.type === "LookaroundAssertion")
    return e.body[0].body[0];
  if (e.type === "CapturingGroup" || e.type === "Group") {
    const n = [];
    for (const r of e.body) {
      const o = Yr(r.body);
      if (!o)
        return null;
      Array.isArray(o) ? n.push(...o) : n.push(o);
    }
    return n;
  }
  return null;
}
function Jr(t, e) {
  const n = Zr(t) ?? [];
  for (const r of n)
    if (r === e || Jr(r, e))
      return !0;
  return !1;
}
function ul({ type: t }) {
  return t === "Assertion" || t === "Directive" || t === "LookaroundAssertion";
}
function dl(t) {
  const e = [
    "Character",
    "CharacterClass",
    "CharacterSet"
  ];
  return e.includes(t.type) || t.type === "Quantifier" && t.min && e.includes(t.body.type);
}
function fl(t, e) {
  const n = {
    negate: null,
    ...e
  };
  return t.type === "LookaroundAssertion" && (n.negate === null || t.negate === n.negate) && t.body.length === 1 && Mr(t.body[0], {
    type: "Assertion",
    kind: "search_start"
  });
}
function wt(t) {
  return /^[$_\p{IDS}][$\u200C\u200D\p{IDC}]*$/u.test(t);
}
function V(t, e) {
  const r = Fr(t, {
    ...e,
    // Providing a custom set of Unicode property names avoids converting some JS Unicode
    // properties (ex: `\p{Alpha}`) to Onig POSIX classes
    unicodePropertyMap: Jt
  }).body;
  return r.length > 1 || r[0].body.length > 1 ? U({ body: r }) : r[0].body[0];
}
function Ct(t, e) {
  return t.negate = e, t;
}
function Z(t, e) {
  return t.parent = e, t;
}
function I(t, e) {
  return Xr(t), t.parent = e, t;
}
function hl(t, e) {
  const n = zr(e), r = Ot(n.target, "ES2024"), o = Ot(n.target, "ES2025"), s = n.rules.recursionLimit;
  if (!Number.isInteger(s) || s < 2 || s > 20)
    throw new Error("Invalid recursionLimit; use 2-20");
  let a = null, l = null;
  if (!o) {
    const p = [t.flags.ignoreCase];
    Se(t, pl, {
      getCurrentModI: () => p.at(-1),
      popModI() {
        p.pop();
      },
      pushModI(h) {
        p.push(h);
      },
      setHasCasedChar() {
        p.at(-1) ? a = !0 : l = !0;
      }
    });
  }
  const i = {
    dotAll: t.flags.dotAll,
    // - Turn global flag i on if a case insensitive node was used and no case sensitive nodes were
    //   used (to avoid unnecessary node expansion).
    // - Turn global flag i off if a case sensitive node was used (since case sensitivity can't be
    //   forced without the use of ES2025 flag groups)
    ignoreCase: !!((t.flags.ignoreCase || a) && !l)
  };
  let c = t;
  const u = {
    accuracy: n.accuracy,
    appliedGlobalFlags: i,
    captureMap: /* @__PURE__ */ new Map(),
    currentFlags: {
      dotAll: t.flags.dotAll,
      ignoreCase: t.flags.ignoreCase
    },
    inCharClass: !1,
    lastNode: c,
    originMap: t._originMap,
    recursionLimit: s,
    useAppliedIgnoreCase: !!(!o && a && l),
    useFlagMods: o,
    useFlagV: r,
    verbose: n.verbose
  };
  function d(p) {
    return u.lastNode = c, c = p, Vi(gl[p.type], `Unexpected node type "${p.type}"`)(p, u, d);
  }
  const f = {
    pattern: t.body.map(d).join("|"),
    // Could reset `lastNode` at this point via `lastNode = ast`, but it isn't needed by flags
    flags: d(t.flags),
    options: { ...t.options }
  };
  return r || (delete f.options.force.v, f.options.disable.v = !0, f.options.unicodeSetsPlugin = null), f._captureTransfers = /* @__PURE__ */ new Map(), f._hiddenCaptures = [], u.captureMap.forEach((p, h) => {
    p.hidden && f._hiddenCaptures.push(h), p.transferTo && Ae(f._captureTransfers, p.transferTo, []).push(h);
  }), f;
}
var pl = {
  "*": {
    enter({ node: t }, e) {
      if (jn(t)) {
        const n = e.getCurrentModI();
        e.pushModI(
          t.flags ? Ye({ ignoreCase: n }, t.flags).ignoreCase : n
        );
      }
    },
    exit({ node: t }, e) {
      jn(t) && e.popModI();
    }
  },
  Backreference(t, e) {
    e.setHasCasedChar();
  },
  Character({ node: t }, e) {
    en(A(t.value)) && e.setHasCasedChar();
  },
  CharacterClassRange({ node: t, skip: e }, n) {
    e(), eo(t, { firstOnly: !0 }).length && n.setHasCasedChar();
  },
  CharacterSet({ node: t }, e) {
    t.kind === "property" && Vr.has(t.value) && e.setHasCasedChar();
  }
}, gl = {
  /**
  @param {AlternativeNode} node
  */
  Alternative({ body: t }, e, n) {
    return t.map(n).join("");
  },
  /**
  @param {AssertionNode} node
  */
  Assertion({ kind: t, negate: e }) {
    if (t === "string_end")
      return "$";
    if (t === "string_start")
      return "^";
    if (t === "word_boundary")
      return e ? S`\B` : S`\b`;
    throw new Error(`Unexpected assertion kind "${t}"`);
  },
  /**
  @param {BackreferenceNode} node
  */
  Backreference({ ref: t }, e) {
    if (typeof t != "number")
      throw new Error("Unexpected named backref in transformed AST");
    if (!e.useFlagMods && e.accuracy === "strict" && e.currentFlags.ignoreCase && !e.captureMap.get(t).ignoreCase)
      throw new Error("Use of case-insensitive backref to case-sensitive group requires target ES2025 or non-strict accuracy");
    return "\\" + t;
  },
  /**
  @param {CapturingGroupNode} node
  */
  CapturingGroup(t, e, n) {
    const { body: r, name: o, number: s } = t, a = { ignoreCase: e.currentFlags.ignoreCase }, l = e.originMap.get(t);
    return l && (a.hidden = !0, s > l.number && (a.transferTo = l.number)), e.captureMap.set(s, a), `(${o ? `?<${o}>` : ""}${r.map(n).join("|")})`;
  },
  /**
  @param {CharacterNode} node
  */
  Character({ value: t }, e) {
    const n = A(t), r = ce(t, {
      escDigit: e.lastNode.type === "Backreference",
      inCharClass: e.inCharClass,
      useFlagV: e.useFlagV
    });
    if (r !== n)
      return r;
    if (e.useAppliedIgnoreCase && e.currentFlags.ignoreCase && en(n)) {
      const o = qr(n);
      return e.inCharClass ? o.join("") : o.length > 1 ? `[${o.join("")}]` : o[0];
    }
    return n;
  },
  /**
  @param {CharacterClassNode} node
  */
  CharacterClass(t, e, n) {
    const { kind: r, negate: o, parent: s } = t;
    let { body: a } = t;
    if (r === "intersection" && !e.useFlagV)
      throw new Error("Use of character class intersection requires min target ES2024");
    j.bugFlagVLiteralHyphenIsRange && e.useFlagV && a.some(Hn) && (a = [tt(45), ...a.filter((c) => !Hn(c))]);
    const l = () => `[${o ? "^" : ""}${a.map(n).join(r === "intersection" ? "&&" : "")}]`;
    if (!e.inCharClass) {
      if (
        // Already established `kind !== 'intersection'` if `!state.useFlagV`; don't check again
        (!e.useFlagV || j.bugNestedClassIgnoresNegation) && !o
      ) {
        const u = a.filter(
          (d) => d.type === "CharacterClass" && d.kind === "union" && d.negate
        );
        if (u.length) {
          const d = U(), f = d.body[0];
          return d.parent = s, f.parent = d, a = a.filter((p) => !u.includes(p)), t.body = a, a.length ? (t.parent = f, f.body.push(t)) : d.body.pop(), u.forEach((p) => {
            const h = se({ body: [p] });
            p.parent = h, h.parent = d, d.body.push(h);
          }), n(d);
        }
      }
      e.inCharClass = !0;
      const c = l();
      return e.inCharClass = !1, c;
    }
    const i = a[0];
    if (
      // Already established that the parent is a char class via `inCharClass`; don't check again
      r === "union" && !o && i && // Allows many nested classes to work with `target` ES2018 which doesn't support nesting
      ((!e.useFlagV || !e.verbose) && s.kind === "union" && !(j.bugFlagVLiteralHyphenIsRange && e.useFlagV) || !e.verbose && s.kind === "intersection" && // JS doesn't allow intersection with union or ranges
      a.length === 1 && i.type !== "CharacterClassRange")
    )
      return a.map(n).join("");
    if (!e.useFlagV && s.type === "CharacterClass")
      throw new Error("Uses nested character class in a way that requires min target ES2024");
    return l();
  },
  /**
  @param {CharacterClassRangeNode} node
  */
  CharacterClassRange(t, e) {
    const n = t.min.value, r = t.max.value, o = {
      escDigit: !1,
      inCharClass: !0,
      useFlagV: e.useFlagV
    }, s = ce(n, o), a = ce(r, o), l = /* @__PURE__ */ new Set();
    if (e.useAppliedIgnoreCase && e.currentFlags.ignoreCase) {
      const i = eo(t);
      Cl(i).forEach((u) => {
        l.add(
          Array.isArray(u) ? `${ce(u[0], o)}-${ce(u[1], o)}` : ce(u, o)
        );
      });
    }
    return `${s}-${a}${[...l].join("")}`;
  },
  /**
  @param {CharacterSetNode} node
  */
  CharacterSet({ kind: t, negate: e, value: n, key: r }, o) {
    if (t === "dot")
      return o.currentFlags.dotAll ? o.appliedGlobalFlags.dotAll || o.useFlagMods ? "." : "[^]" : (
        // Onig's only line break char is line feed, unlike JS
        S`[^\n]`
      );
    if (t === "digit")
      return e ? S`\D` : S`\d`;
    if (t === "property") {
      if (o.useAppliedIgnoreCase && o.currentFlags.ignoreCase && Vr.has(n))
        throw new Error(`Unicode property "${n}" can't be case-insensitive when other chars have specific case`);
      return `${e ? S`\P` : S`\p`}{${r ? `${r}=` : ""}${n}}`;
    }
    if (t === "word")
      return e ? S`\W` : S`\w`;
    throw new Error(`Unexpected character set kind "${t}"`);
  },
  /**
  @param {FlagsNode} node
  */
  Flags(t, e) {
    return (
      // The transformer should never turn on the properties for flags d, g, m since Onig doesn't
      // have equivs. Flag m is never used since Onig uses different line break chars than JS
      // (node.hasIndices ? 'd' : '') +
      // (node.global ? 'g' : '') +
      // (node.multiline ? 'm' : '') +
      (e.appliedGlobalFlags.ignoreCase ? "i" : "") + (t.dotAll ? "s" : "") + (t.sticky ? "y" : "")
    );
  },
  /**
  @param {GroupNode} node
  */
  Group({ atomic: t, body: e, flags: n, parent: r }, o, s) {
    const a = o.currentFlags;
    n && (o.currentFlags = Ye(a, n));
    const l = e.map(s).join("|"), i = !o.verbose && e.length === 1 && // Single alt
    r.type !== "Quantifier" && !t && (!o.useFlagMods || !n) ? l : `(?${kl(t, n, o.useFlagMods)}${l})`;
    return o.currentFlags = a, i;
  },
  /**
  @param {LookaroundAssertionNode} node
  */
  LookaroundAssertion({ body: t, kind: e, negate: n }, r, o) {
    return `(?${`${e === "lookahead" ? "" : "<"}${n ? "!" : "="}`}${t.map(o).join("|")})`;
  },
  /**
  @param {QuantifierNode} node
  */
  Quantifier(t, e, n) {
    return n(t.body) + _l(t);
  },
  /**
  @param {SubroutineNode & {isRecursive: true}} node
  */
  Subroutine({ isRecursive: t, ref: e }, n) {
    if (!t)
      throw new Error("Unexpected non-recursive subroutine in transformed AST");
    const r = n.recursionLimit;
    return e === 0 ? `(?R=${r})` : S`\g<${e}&R=${r}>`;
  }
}, ml = /* @__PURE__ */ new Set([
  "$",
  "(",
  ")",
  "*",
  "+",
  ".",
  "?",
  "[",
  "\\",
  "]",
  "^",
  "{",
  "|",
  "}"
]), bl = /* @__PURE__ */ new Set([
  "-",
  "\\",
  "]",
  "^",
  // Literal `[` doesn't require escaping with flag u, but this can help work around regex source
  // linters and regex syntax processors that expect unescaped `[` to create a nested class
  "["
]), yl = /* @__PURE__ */ new Set([
  "(",
  ")",
  "-",
  "/",
  "[",
  "\\",
  "]",
  "^",
  "{",
  "|",
  "}",
  // Double punctuators; also includes already-listed `-` and `^`
  "!",
  "#",
  "$",
  "%",
  "&",
  "*",
  "+",
  ",",
  ".",
  ":",
  ";",
  "<",
  "=",
  ">",
  "?",
  "@",
  "`",
  "~"
]), Un = /* @__PURE__ */ new Map([
  [9, S`\t`],
  // horizontal tab
  [10, S`\n`],
  // line feed
  [11, S`\v`],
  // vertical tab
  [12, S`\f`],
  // form feed
  [13, S`\r`],
  // carriage return
  [8232, S`\u2028`],
  // line separator
  [8233, S`\u2029`],
  // paragraph separator
  [65279, S`\uFEFF`]
  // ZWNBSP/BOM
]), wl = /^\p{Cased}$/u;
function en(t) {
  return wl.test(t);
}
function eo(t, e) {
  const n = !!e?.firstOnly, r = t.min.value, o = t.max.value, s = [];
  if (r < 65 && (o === 65535 || o >= 131071) || r === 65536 && o >= 131071)
    return s;
  for (let a = r; a <= o; a++) {
    const l = A(a);
    if (!en(l))
      continue;
    const i = qr(l).filter((c) => {
      const u = c.codePointAt(0);
      return u < r || u > o;
    });
    if (i.length && (s.push(...i), n))
      break;
  }
  return s;
}
function ce(t, { escDigit: e, inCharClass: n, useFlagV: r }) {
  if (Un.has(t))
    return Un.get(t);
  if (
    // Control chars, etc.; condition modeled on the Chrome developer console's display for strings
    t < 32 || t > 126 && t < 160 || // Unicode planes 4-16; unassigned, special purpose, and private use area
    t > 262143 || // Avoid corrupting a preceding backref by immediately following it with a literal digit
    e && Sl(t)
  )
    return t > 255 ? `\\u{${t.toString(16).toUpperCase()}}` : `\\x${t.toString(16).toUpperCase().padStart(2, "0")}`;
  const o = n ? r ? yl : bl : ml, s = A(t);
  return (o.has(s) ? "\\" : "") + s;
}
function Cl(t) {
  const e = t.map((o) => o.codePointAt(0)).sort((o, s) => o - s), n = [];
  let r = null;
  for (let o = 0; o < e.length; o++)
    e[o + 1] === e[o] + 1 ? r ??= e[o] : r === null ? n.push(e[o]) : (n.push([r, e[o]]), r = null);
  return n;
}
function kl(t, e, n) {
  if (t)
    return ">";
  let r = "";
  if (e && n) {
    const { enable: o, disable: s } = e;
    r = (o?.ignoreCase ? "i" : "") + (o?.dotAll ? "s" : "") + (s ? "-" : "") + (s?.ignoreCase ? "i" : "") + (s?.dotAll ? "s" : "");
  }
  return `${r}:`;
}
function _l({ kind: t, max: e, min: n }) {
  let r;
  return !n && e === 1 ? r = "?" : !n && e === 1 / 0 ? r = "*" : n === 1 && e === 1 / 0 ? r = "+" : n === e ? r = `{${n}}` : r = `{${n},${e === 1 / 0 ? "" : e}}`, r + {
    greedy: "",
    lazy: "?",
    possessive: "+"
  }[t];
}
function jn({ type: t }) {
  return t === "CapturingGroup" || t === "Group" || t === "LookaroundAssertion";
}
function Sl(t) {
  return t > 47 && t < 58;
}
function Hn({ type: t, value: e }) {
  return t === "Character" && e === 45;
}
var vl = class Gt extends RegExp {
  /**
  @type {Map<number, {
    hidden?: true;
    transferTo?: number;
  }>}
  */
  #t = /* @__PURE__ */ new Map();
  /**
  @type {RegExp | EmulatedRegExp | null}
  */
  #e = null;
  /**
  @type {string}
  */
  #r;
  /**
  @type {Map<number, string>?}
  */
  #n = null;
  /**
  @type {string?}
  */
  #o = null;
  /**
  Can be used to serialize the instance.
  @type {EmulatedRegExpOptions}
  */
  rawOptions = {};
  // Override the getter with one that works with lazy-compiled regexes
  get source() {
    return this.#r || "(?:)";
  }
  /**
  @overload
  @param {string} pattern
  @param {string} [flags]
  @param {EmulatedRegExpOptions} [options]
  */
  /**
  @overload
  @param {EmulatedRegExp} pattern
  @param {string} [flags]
  */
  constructor(e, n, r) {
    const o = !!r?.lazyCompile;
    if (e instanceof RegExp) {
      if (r)
        throw new Error("Cannot provide options when copying a regexp");
      const s = e;
      super(s, n), this.#r = s.source, s instanceof Gt && (this.#t = s.#t, this.#n = s.#n, this.#o = s.#o, this.rawOptions = s.rawOptions);
    } else {
      const s = {
        hiddenCaptures: [],
        strategy: null,
        transfers: [],
        ...r
      };
      super(o ? "" : e, n), this.#r = e, this.#t = Il(s.hiddenCaptures, s.transfers), this.#o = s.strategy, this.rawOptions = r ?? {};
    }
    o || (this.#e = this);
  }
  /**
  Called internally by all String/RegExp methods that use regexes.
  @override
  @param {string} str
  @returns {RegExpExecArray?}
  */
  exec(e) {
    if (!this.#e) {
      const { lazyCompile: o, ...s } = this.rawOptions;
      this.#e = new Gt(this.#r, this.flags, s);
    }
    const n = this.global || this.sticky, r = this.lastIndex;
    if (this.#o === "clip_search" && n && r) {
      this.lastIndex = 0;
      const o = this.#s(e.slice(r));
      return o && (xl(o, r, e, this.hasIndices), this.lastIndex += r), o;
    }
    return this.#s(e);
  }
  /**
  Adds support for hidden and transfer captures.
  @param {string} str
  @returns
  */
  #s(e) {
    this.#e.lastIndex = this.lastIndex;
    const n = super.exec.call(this.#e, e);
    if (this.lastIndex = this.#e.lastIndex, !n || !this.#t.size)
      return n;
    const r = [...n];
    n.length = 1;
    let o;
    this.hasIndices && (o = [...n.indices], n.indices.length = 1);
    const s = [0];
    for (let a = 1; a < r.length; a++) {
      const { hidden: l, transferTo: i } = this.#t.get(a) ?? {};
      if (l ? s.push(null) : (s.push(n.length), n.push(r[a]), this.hasIndices && n.indices.push(o[a])), i && r[a] !== void 0) {
        const c = s[i];
        if (!c)
          throw new Error(`Invalid capture transfer to "${c}"`);
        if (n[c] = r[a], this.hasIndices && (n.indices[c] = o[a]), n.groups) {
          this.#n || (this.#n = El(this.source));
          const u = this.#n.get(i);
          u && (n.groups[u] = r[a], this.hasIndices && (n.indices.groups[u] = o[a]));
        }
      }
    }
    return n;
  }
};
function xl(t, e, n, r) {
  if (t.index += e, t.input = n, r) {
    const o = t.indices;
    for (let a = 0; a < o.length; a++) {
      const l = o[a];
      l && (o[a] = [l[0] + e, l[1] + e]);
    }
    const s = o.groups;
    s && Object.keys(s).forEach((a) => {
      const l = s[a];
      l && (s[a] = [l[0] + e, l[1] + e]);
    });
  }
}
function Il(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const r of t)
    n.set(r, {
      hidden: !0
    });
  for (const [r, o] of e)
    for (const s of o)
      Ae(n, s, {}).transferTo = r;
  return n;
}
function El(t) {
  const e = /(?<capture>\((?:\?<(?![=!])(?<name>[^>]+)>|(?!\?)))|\\?./gsu, n = /* @__PURE__ */ new Map();
  let r = 0, o = 0, s;
  for (; s = e.exec(t); ) {
    const { 0: a, groups: { capture: l, name: i } } = s;
    a === "[" ? r++ : r ? a === "]" && r-- : l && (o++, i && n.set(o, i));
  }
  return n;
}
function Al(t, e) {
  const n = Rl(t, e);
  return n.options ? new vl(n.pattern, n.flags, n.options) : new RegExp(n.pattern, n.flags);
}
function Rl(t, e) {
  const n = zr(e), r = Fr(t, {
    flags: n.flags,
    normalizeUnknownPropertyNames: !0,
    rules: {
      captureGroup: n.rules.captureGroup,
      singleline: n.rules.singleline
    },
    skipBackrefValidation: n.rules.allowOrphanBackrefs,
    unicodePropertyMap: Jt
  }), o = nl(r, {
    accuracy: n.accuracy,
    asciiWordBoundaries: n.rules.asciiWordBoundaries,
    avoidSubclass: n.avoidSubclass,
    bestEffortTarget: n.target
  }), s = hl(o, n), a = zi(s.pattern, {
    captureTransfers: s._captureTransfers,
    hiddenCaptures: s._hiddenCaptures,
    mode: "external"
  }), l = Hi(a.pattern), i = ji(l.pattern, {
    captureTransfers: a.captureTransfers,
    hiddenCaptures: a.hiddenCaptures
  }), c = {
    pattern: i.pattern,
    flags: `${n.hasIndices ? "d" : ""}${n.global ? "g" : ""}${s.flags}${s.options.disable.v ? "u" : "v"}`
  };
  if (n.avoidSubclass) {
    if (n.lazyCompileLength !== 1 / 0)
      throw new Error("Lazy compilation requires subclass");
  } else {
    const u = i.hiddenCaptures.sort((h, b) => h - b), d = Array.from(i.captureTransfers), f = o._strategy, p = c.pattern.length >= n.lazyCompileLength;
    (u.length || d.length || f || p) && (c.options = {
      ...u.length && { hiddenCaptures: u },
      ...d.length && { transfers: d },
      ...f && { strategy: f },
      ...p && { lazyCompile: p }
    });
  }
  return c;
}
const Wn = 4294967295;
class Nl {
  constructor(e, n = {}) {
    this.patterns = e, this.options = n;
    const {
      forgiving: r = !1,
      cache: o,
      regexConstructor: s
    } = n;
    if (!s)
      throw new Error("Option `regexConstructor` is not provided");
    this.regexps = e.map((a) => {
      if (typeof a != "string")
        return a;
      const l = o?.get(a);
      if (l) {
        if (l instanceof RegExp)
          return l;
        if (r)
          return null;
        throw l;
      }
      try {
        const i = s(a);
        return o?.set(a, i), i;
      } catch (i) {
        if (o?.set(a, i), r)
          return null;
        throw i;
      }
    });
  }
  regexps;
  findNextMatchSync(e, n, r) {
    const o = typeof e == "string" ? e : e.content, s = [];
    function a(l, i, c = 0) {
      return {
        index: l,
        captureIndices: i.indices.map((u) => u == null ? {
          start: Wn,
          end: Wn,
          length: 0
        } : {
          start: u[0] + c,
          end: u[1] + c,
          length: u[1] - u[0]
        })
      };
    }
    for (let l = 0; l < this.regexps.length; l++) {
      const i = this.regexps[l];
      if (i)
        try {
          i.lastIndex = n;
          const c = i.exec(o);
          if (!c)
            continue;
          if (c.index === n)
            return a(l, c, 0);
          s.push([l, c, 0]);
        } catch (c) {
          if (this.options.forgiving)
            continue;
          throw c;
        }
    }
    if (s.length) {
      const l = Math.min(...s.map((i) => i[1].index));
      for (const [i, c, u] of s)
        if (c.index === l)
          return a(i, c, u);
    }
    return null;
  }
}
function Ll(t, e) {
  return Al(
    t,
    {
      global: !0,
      hasIndices: !0,
      // This has no benefit for the standard JS engine, but it avoids a perf penalty for
      // precompiled grammars when constructing extremely long patterns that aren't always used
      lazyCompileLength: 3e3,
      rules: {
        // Needed since TextMate grammars merge backrefs across patterns
        allowOrphanBackrefs: !0,
        // Improves search performance for generated regexes
        asciiWordBoundaries: !0,
        // Follow `vscode-oniguruma` which enables this Oniguruma option by default
        captureGroup: !0,
        // Oniguruma uses depth limit `20`; lowered here to keep regexes shorter and maybe
        // sometimes faster, but can be increased if issues reported due to low limit
        recursionLimit: 5,
        // Oniguruma option for `^`->`\A`, `$`->`\Z`; improves search performance without any
        // change in meaning since TM grammars search line by line
        singleline: !0
      },
      ...e
    }
  );
}
function $l(t = {}) {
  const e = Object.assign(
    {
      target: "auto",
      cache: /* @__PURE__ */ new Map()
    },
    t
  );
  return e.regexConstructor ||= (n) => Ll(n, { target: e.target }), {
    createScanner(n) {
      return new Nl(n, e);
    },
    createString(n) {
      return {
        content: n
      };
    }
  };
}
var Pl = Object.freeze(JSON.parse('{"colors":{"activityBar.activeBorder":"#f78166","activityBar.background":"#0d1117","activityBar.border":"#30363d","activityBar.foreground":"#e6edf3","activityBar.inactiveForeground":"#7d8590","activityBarBadge.background":"#1f6feb","activityBarBadge.foreground":"#ffffff","badge.background":"#1f6feb","badge.foreground":"#ffffff","breadcrumb.activeSelectionForeground":"#7d8590","breadcrumb.focusForeground":"#e6edf3","breadcrumb.foreground":"#7d8590","breadcrumbPicker.background":"#161b22","button.background":"#238636","button.foreground":"#ffffff","button.hoverBackground":"#2ea043","button.secondaryBackground":"#282e33","button.secondaryForeground":"#c9d1d9","button.secondaryHoverBackground":"#30363d","checkbox.background":"#161b22","checkbox.border":"#30363d","debugConsole.errorForeground":"#ffa198","debugConsole.infoForeground":"#8b949e","debugConsole.sourceForeground":"#e3b341","debugConsole.warningForeground":"#d29922","debugConsoleInputIcon.foreground":"#bc8cff","debugIcon.breakpointForeground":"#f85149","debugTokenExpression.boolean":"#56d364","debugTokenExpression.error":"#ffa198","debugTokenExpression.name":"#79c0ff","debugTokenExpression.number":"#56d364","debugTokenExpression.string":"#a5d6ff","debugTokenExpression.value":"#a5d6ff","debugToolBar.background":"#161b22","descriptionForeground":"#7d8590","diffEditor.insertedLineBackground":"#23863626","diffEditor.insertedTextBackground":"#3fb9504d","diffEditor.removedLineBackground":"#da363326","diffEditor.removedTextBackground":"#ff7b724d","dropdown.background":"#161b22","dropdown.border":"#30363d","dropdown.foreground":"#e6edf3","dropdown.listBackground":"#161b22","editor.background":"#0d1117","editor.findMatchBackground":"#9e6a03","editor.findMatchHighlightBackground":"#f2cc6080","editor.focusedStackFrameHighlightBackground":"#2ea04366","editor.foldBackground":"#6e76811a","editor.foreground":"#e6edf3","editor.lineHighlightBackground":"#6e76811a","editor.linkedEditingBackground":"#2f81f712","editor.selectionHighlightBackground":"#3fb95040","editor.stackFrameHighlightBackground":"#bb800966","editor.wordHighlightBackground":"#6e768180","editor.wordHighlightBorder":"#6e768199","editor.wordHighlightStrongBackground":"#6e76814d","editor.wordHighlightStrongBorder":"#6e768199","editorBracketHighlight.foreground1":"#79c0ff","editorBracketHighlight.foreground2":"#56d364","editorBracketHighlight.foreground3":"#e3b341","editorBracketHighlight.foreground4":"#ffa198","editorBracketHighlight.foreground5":"#ff9bce","editorBracketHighlight.foreground6":"#d2a8ff","editorBracketHighlight.unexpectedBracket.foreground":"#7d8590","editorBracketMatch.background":"#3fb95040","editorBracketMatch.border":"#3fb95099","editorCursor.foreground":"#2f81f7","editorGroup.border":"#30363d","editorGroupHeader.tabsBackground":"#010409","editorGroupHeader.tabsBorder":"#30363d","editorGutter.addedBackground":"#2ea04366","editorGutter.deletedBackground":"#f8514966","editorGutter.modifiedBackground":"#bb800966","editorIndentGuide.activeBackground":"#e6edf33d","editorIndentGuide.background":"#e6edf31f","editorInlayHint.background":"#8b949e33","editorInlayHint.foreground":"#7d8590","editorInlayHint.paramBackground":"#8b949e33","editorInlayHint.paramForeground":"#7d8590","editorInlayHint.typeBackground":"#8b949e33","editorInlayHint.typeForeground":"#7d8590","editorLineNumber.activeForeground":"#e6edf3","editorLineNumber.foreground":"#6e7681","editorOverviewRuler.border":"#010409","editorWhitespace.foreground":"#484f58","editorWidget.background":"#161b22","errorForeground":"#f85149","focusBorder":"#1f6feb","foreground":"#e6edf3","gitDecoration.addedResourceForeground":"#3fb950","gitDecoration.conflictingResourceForeground":"#db6d28","gitDecoration.deletedResourceForeground":"#f85149","gitDecoration.ignoredResourceForeground":"#6e7681","gitDecoration.modifiedResourceForeground":"#d29922","gitDecoration.submoduleResourceForeground":"#7d8590","gitDecoration.untrackedResourceForeground":"#3fb950","icon.foreground":"#7d8590","input.background":"#0d1117","input.border":"#30363d","input.foreground":"#e6edf3","input.placeholderForeground":"#6e7681","keybindingLabel.foreground":"#e6edf3","list.activeSelectionBackground":"#6e768166","list.activeSelectionForeground":"#e6edf3","list.focusBackground":"#388bfd26","list.focusForeground":"#e6edf3","list.highlightForeground":"#2f81f7","list.hoverBackground":"#6e76811a","list.hoverForeground":"#e6edf3","list.inactiveFocusBackground":"#388bfd26","list.inactiveSelectionBackground":"#6e768166","list.inactiveSelectionForeground":"#e6edf3","minimapSlider.activeBackground":"#8b949e47","minimapSlider.background":"#8b949e33","minimapSlider.hoverBackground":"#8b949e3d","notificationCenterHeader.background":"#161b22","notificationCenterHeader.foreground":"#7d8590","notifications.background":"#161b22","notifications.border":"#30363d","notifications.foreground":"#e6edf3","notificationsErrorIcon.foreground":"#f85149","notificationsInfoIcon.foreground":"#2f81f7","notificationsWarningIcon.foreground":"#d29922","panel.background":"#010409","panel.border":"#30363d","panelInput.border":"#30363d","panelTitle.activeBorder":"#f78166","panelTitle.activeForeground":"#e6edf3","panelTitle.inactiveForeground":"#7d8590","peekViewEditor.background":"#6e76811a","peekViewEditor.matchHighlightBackground":"#bb800966","peekViewResult.background":"#0d1117","peekViewResult.matchHighlightBackground":"#bb800966","pickerGroup.border":"#30363d","pickerGroup.foreground":"#7d8590","progressBar.background":"#1f6feb","quickInput.background":"#161b22","quickInput.foreground":"#e6edf3","scrollbar.shadow":"#484f5833","scrollbarSlider.activeBackground":"#8b949e47","scrollbarSlider.background":"#8b949e33","scrollbarSlider.hoverBackground":"#8b949e3d","settings.headerForeground":"#e6edf3","settings.modifiedItemIndicator":"#bb800966","sideBar.background":"#010409","sideBar.border":"#30363d","sideBar.foreground":"#e6edf3","sideBarSectionHeader.background":"#010409","sideBarSectionHeader.border":"#30363d","sideBarSectionHeader.foreground":"#e6edf3","sideBarTitle.foreground":"#e6edf3","statusBar.background":"#0d1117","statusBar.border":"#30363d","statusBar.debuggingBackground":"#da3633","statusBar.debuggingForeground":"#ffffff","statusBar.focusBorder":"#1f6feb80","statusBar.foreground":"#7d8590","statusBar.noFolderBackground":"#0d1117","statusBarItem.activeBackground":"#e6edf31f","statusBarItem.focusBorder":"#1f6feb","statusBarItem.hoverBackground":"#e6edf314","statusBarItem.prominentBackground":"#6e768166","statusBarItem.remoteBackground":"#30363d","statusBarItem.remoteForeground":"#e6edf3","symbolIcon.arrayForeground":"#f0883e","symbolIcon.booleanForeground":"#58a6ff","symbolIcon.classForeground":"#f0883e","symbolIcon.colorForeground":"#79c0ff","symbolIcon.constantForeground":["#aff5b4","#7ee787","#56d364","#3fb950","#2ea043","#238636","#196c2e","#0f5323","#033a16","#04260f"],"symbolIcon.constructorForeground":"#d2a8ff","symbolIcon.enumeratorForeground":"#f0883e","symbolIcon.enumeratorMemberForeground":"#58a6ff","symbolIcon.eventForeground":"#6e7681","symbolIcon.fieldForeground":"#f0883e","symbolIcon.fileForeground":"#d29922","symbolIcon.folderForeground":"#d29922","symbolIcon.functionForeground":"#bc8cff","symbolIcon.interfaceForeground":"#f0883e","symbolIcon.keyForeground":"#58a6ff","symbolIcon.keywordForeground":"#ff7b72","symbolIcon.methodForeground":"#bc8cff","symbolIcon.moduleForeground":"#ff7b72","symbolIcon.namespaceForeground":"#ff7b72","symbolIcon.nullForeground":"#58a6ff","symbolIcon.numberForeground":"#3fb950","symbolIcon.objectForeground":"#f0883e","symbolIcon.operatorForeground":"#79c0ff","symbolIcon.packageForeground":"#f0883e","symbolIcon.propertyForeground":"#f0883e","symbolIcon.referenceForeground":"#58a6ff","symbolIcon.snippetForeground":"#58a6ff","symbolIcon.stringForeground":"#79c0ff","symbolIcon.structForeground":"#f0883e","symbolIcon.textForeground":"#79c0ff","symbolIcon.typeParameterForeground":"#79c0ff","symbolIcon.unitForeground":"#58a6ff","symbolIcon.variableForeground":"#f0883e","tab.activeBackground":"#0d1117","tab.activeBorder":"#0d1117","tab.activeBorderTop":"#f78166","tab.activeForeground":"#e6edf3","tab.border":"#30363d","tab.hoverBackground":"#0d1117","tab.inactiveBackground":"#010409","tab.inactiveForeground":"#7d8590","tab.unfocusedActiveBorder":"#0d1117","tab.unfocusedActiveBorderTop":"#30363d","tab.unfocusedHoverBackground":"#6e76811a","terminal.ansiBlack":"#484f58","terminal.ansiBlue":"#58a6ff","terminal.ansiBrightBlack":"#6e7681","terminal.ansiBrightBlue":"#79c0ff","terminal.ansiBrightCyan":"#56d4dd","terminal.ansiBrightGreen":"#56d364","terminal.ansiBrightMagenta":"#d2a8ff","terminal.ansiBrightRed":"#ffa198","terminal.ansiBrightWhite":"#ffffff","terminal.ansiBrightYellow":"#e3b341","terminal.ansiCyan":"#39c5cf","terminal.ansiGreen":"#3fb950","terminal.ansiMagenta":"#bc8cff","terminal.ansiRed":"#ff7b72","terminal.ansiWhite":"#b1bac4","terminal.ansiYellow":"#d29922","terminal.foreground":"#e6edf3","textBlockQuote.background":"#010409","textBlockQuote.border":"#30363d","textCodeBlock.background":"#6e768166","textLink.activeForeground":"#2f81f7","textLink.foreground":"#2f81f7","textPreformat.background":"#6e768166","textPreformat.foreground":"#7d8590","textSeparator.foreground":"#21262d","titleBar.activeBackground":"#0d1117","titleBar.activeForeground":"#7d8590","titleBar.border":"#30363d","titleBar.inactiveBackground":"#010409","titleBar.inactiveForeground":"#7d8590","tree.indentGuidesStroke":"#21262d","welcomePage.buttonBackground":"#21262d","welcomePage.buttonHoverBackground":"#30363d"},"displayName":"GitHub Dark Default","name":"github-dark-default","semanticHighlighting":true,"tokenColors":[{"scope":["comment","punctuation.definition.comment","string.comment"],"settings":{"foreground":"#8b949e"}},{"scope":["constant.other.placeholder","constant.character"],"settings":{"foreground":"#ff7b72"}},{"scope":["constant","entity.name.constant","variable.other.constant","variable.other.enummember","variable.language","entity"],"settings":{"foreground":"#79c0ff"}},{"scope":["entity.name","meta.export.default","meta.definition.variable"],"settings":{"foreground":"#ffa657"}},{"scope":["variable.parameter.function","meta.jsx.children","meta.block","meta.tag.attributes","entity.name.constant","meta.object.member","meta.embedded.expression"],"settings":{"foreground":"#e6edf3"}},{"scope":"entity.name.function","settings":{"foreground":"#d2a8ff"}},{"scope":["entity.name.tag","support.class.component"],"settings":{"foreground":"#7ee787"}},{"scope":"keyword","settings":{"foreground":"#ff7b72"}},{"scope":["storage","storage.type"],"settings":{"foreground":"#ff7b72"}},{"scope":["storage.modifier.package","storage.modifier.import","storage.type.java"],"settings":{"foreground":"#e6edf3"}},{"scope":["string","string punctuation.section.embedded source"],"settings":{"foreground":"#a5d6ff"}},{"scope":"support","settings":{"foreground":"#79c0ff"}},{"scope":"meta.property-name","settings":{"foreground":"#79c0ff"}},{"scope":"variable","settings":{"foreground":"#ffa657"}},{"scope":"variable.other","settings":{"foreground":"#e6edf3"}},{"scope":"invalid.broken","settings":{"fontStyle":"italic","foreground":"#ffa198"}},{"scope":"invalid.deprecated","settings":{"fontStyle":"italic","foreground":"#ffa198"}},{"scope":"invalid.illegal","settings":{"fontStyle":"italic","foreground":"#ffa198"}},{"scope":"invalid.unimplemented","settings":{"fontStyle":"italic","foreground":"#ffa198"}},{"scope":"carriage-return","settings":{"background":"#ff7b72","content":"^M","fontStyle":"italic underline","foreground":"#f0f6fc"}},{"scope":"message.error","settings":{"foreground":"#ffa198"}},{"scope":"string variable","settings":{"foreground":"#79c0ff"}},{"scope":["source.regexp","string.regexp"],"settings":{"foreground":"#a5d6ff"}},{"scope":["string.regexp.character-class","string.regexp constant.character.escape","string.regexp source.ruby.embedded","string.regexp string.regexp.arbitrary-repitition"],"settings":{"foreground":"#a5d6ff"}},{"scope":"string.regexp constant.character.escape","settings":{"fontStyle":"bold","foreground":"#7ee787"}},{"scope":"support.constant","settings":{"foreground":"#79c0ff"}},{"scope":"support.variable","settings":{"foreground":"#79c0ff"}},{"scope":"support.type.property-name.json","settings":{"foreground":"#7ee787"}},{"scope":"meta.module-reference","settings":{"foreground":"#79c0ff"}},{"scope":"punctuation.definition.list.begin.markdown","settings":{"foreground":"#ffa657"}},{"scope":["markup.heading","markup.heading entity.name"],"settings":{"fontStyle":"bold","foreground":"#79c0ff"}},{"scope":"markup.quote","settings":{"foreground":"#7ee787"}},{"scope":"markup.italic","settings":{"fontStyle":"italic","foreground":"#e6edf3"}},{"scope":"markup.bold","settings":{"fontStyle":"bold","foreground":"#e6edf3"}},{"scope":["markup.underline"],"settings":{"fontStyle":"underline"}},{"scope":["markup.strikethrough"],"settings":{"fontStyle":"strikethrough"}},{"scope":"markup.inline.raw","settings":{"foreground":"#79c0ff"}},{"scope":["markup.deleted","meta.diff.header.from-file","punctuation.definition.deleted"],"settings":{"background":"#490202","foreground":"#ffa198"}},{"scope":["punctuation.section.embedded"],"settings":{"foreground":"#ff7b72"}},{"scope":["markup.inserted","meta.diff.header.to-file","punctuation.definition.inserted"],"settings":{"background":"#04260f","foreground":"#7ee787"}},{"scope":["markup.changed","punctuation.definition.changed"],"settings":{"background":"#5a1e02","foreground":"#ffa657"}},{"scope":["markup.ignored","markup.untracked"],"settings":{"background":"#79c0ff","foreground":"#161b22"}},{"scope":"meta.diff.range","settings":{"fontStyle":"bold","foreground":"#d2a8ff"}},{"scope":"meta.diff.header","settings":{"foreground":"#79c0ff"}},{"scope":"meta.separator","settings":{"fontStyle":"bold","foreground":"#79c0ff"}},{"scope":"meta.output","settings":{"foreground":"#79c0ff"}},{"scope":["brackethighlighter.tag","brackethighlighter.curly","brackethighlighter.round","brackethighlighter.square","brackethighlighter.angle","brackethighlighter.quote"],"settings":{"foreground":"#8b949e"}},{"scope":"brackethighlighter.unmatched","settings":{"foreground":"#ffa198"}},{"scope":["constant.other.reference.link","string.other.link"],"settings":{"foreground":"#a5d6ff"}}],"type":"dark"}'));
function Tl(t, e) {
  if (!t)
    return 0;
  const n = t.toLowerCase();
  return n === "#8b949e" || n === "#6e7681" ? 1 : n === "#ff7b72" ? 2 : n === "#a5d6ff" ? 3 : n === "#79c0ff" ? 4 : n === "#d2a8ff" ? 5 : n === "#ffa657" ? 6 : n === "#7ee787" ? 10 : 0;
}
const zn = 4e3, qn = {
  rust: () => import("./rust-eyDPxu_F.js"),
  cpp: () => import("./cpp-Dnz4TWpP.js"),
  c: () => import("./c-xjDmHeY4.js"),
  csharp: () => import("./csharp-QUPKp3j7.js"),
  typescript: () => import("./typescript-B2_-ihnN.js"),
  tsx: () => import("./tsx-42HYAIDq.js"),
  javascript: () => import("./javascript-Cq55jE6w.js"),
  json: () => import("./json-CndaR9w5.js"),
  toml: () => import("./toml-BnyEyEPT.js"),
  yaml: () => import("./yaml-D_xpd4DU.js"),
  python: () => import("./python-hNCB2wYL.js"),
  sql: () => import("./sql-DndjXwhS.js"),
  hlsl: () => import("./hlsl-DA61eaD3.js"),
  wgsl: () => import("./wgsl-C7jKgLAu.js"),
  markdown: () => import("./markdown-BIyFz8QW.js"),
  bash: () => import("./bash-BFESB3IN.js"),
  powershell: () => import("./powershell-Dp4oaXtH.js"),
  diff: () => import("./diff-CIoVq7iw.js"),
  ini: () => import("./ini-r1O4-awP.js"),
  css: () => import("./css-BWzGoL0I.js"),
  html: () => import("./html-Djngp-pR.js")
};
let kt = null;
const Vn = /* @__PURE__ */ new Set();
function Bl() {
  return kt || (kt = qa({
    themes: [Pl],
    langs: [],
    engine: $l()
  })), kt;
}
async function Ml(t, e) {
  if (e === "text" || !qn[e])
    return "text";
  if (!Vn.has(e)) {
    const n = await qn[e]();
    await t.loadLanguage(n.default), Vn.add(e);
  }
  return e;
}
self.onmessage = async (t) => {
  const { id: e, lang: n, lines: r } = t.data;
  try {
    const o = await Bl(), s = await Ml(o, n);
    if (s === "text") {
      const c = r.map((u) => u.length > 0 ? [[0, u.length, 0]] : []);
      self.postMessage({ id: e, tokens: c });
      return;
    }
    const a = r.map((c) => c.length > zn ? "" : c), l = o.codeToTokens(a.join(`
`), {
      lang: s,
      theme: "github-dark-default"
    }), i = new Array(r.length);
    for (let c = 0; c < r.length; c++) {
      const u = r[c];
      if (u.length === 0) {
        i[c] = [];
        continue;
      }
      if (u.length > zn) {
        i[c] = [[0, u.length, 0]];
        continue;
      }
      const d = l.tokens[c] ?? [], f = [];
      let p = 0;
      for (let h = 0; h < d.length; h++) {
        const b = d[h], w = b.content.length;
        if (w === 0)
          continue;
        const m = Tl(b.color);
        f.push([p, p + w, m]), p += w;
      }
      p < u.length && f.push([p, u.length, 0]), i[c] = f;
    }
    self.postMessage({ id: e, tokens: i });
  } catch {
    const o = r.map((s) => s.length > 0 ? [[0, s.length, 0]] : []);
    self.postMessage({ id: e, tokens: o });
  }
};
