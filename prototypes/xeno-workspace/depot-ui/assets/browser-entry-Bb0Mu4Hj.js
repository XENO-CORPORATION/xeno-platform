import { r as b, j as i, R as Sl } from "./markdown-gfm-DSRerS-E.js";
var Of = { exports: {} }, nc = {}, Rf = { exports: {} }, Af = {};
/**
 * @license React
 * scheduler.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
(function(e) {
  function t(C, D) {
    var U = C.length;
    C.push(D);
    e: for (; 0 < U; ) {
      var V = U - 1 >>> 1, $ = C[V];
      if (0 < a($, D))
        C[V] = D, C[U] = $, U = V;
      else break e;
    }
  }
  function l(C) {
    return C.length === 0 ? null : C[0];
  }
  function n(C) {
    if (C.length === 0) return null;
    var D = C[0], U = C.pop();
    if (U !== D) {
      C[0] = U;
      e: for (var V = 0, $ = C.length, ie = $ >>> 1; V < ie; ) {
        var ae = 2 * (V + 1) - 1, G = C[ae], F = ae + 1, ke = C[F];
        if (0 > a(G, U))
          F < $ && 0 > a(ke, G) ? (C[V] = ke, C[F] = U, V = F) : (C[V] = G, C[ae] = U, V = ae);
        else if (F < $ && 0 > a(ke, U))
          C[V] = ke, C[F] = U, V = F;
        else break e;
      }
    }
    return D;
  }
  function a(C, D) {
    var U = C.sortIndex - D.sortIndex;
    return U !== 0 ? U : C.id - D.id;
  }
  if (e.unstable_now = void 0, typeof performance == "object" && typeof performance.now == "function") {
    var s = performance;
    e.unstable_now = function() {
      return s.now();
    };
  } else {
    var c = Date, u = c.now();
    e.unstable_now = function() {
      return c.now() - u;
    };
  }
  var o = [], d = [], f = 1, p = null, h = 3, r = !1, y = !1, S = !1, w = !1, x = typeof setTimeout == "function" ? setTimeout : null, m = typeof clearTimeout == "function" ? clearTimeout : null, g = typeof setImmediate < "u" ? setImmediate : null;
  function v(C) {
    for (var D = l(d); D !== null; ) {
      if (D.callback === null) n(d);
      else if (D.startTime <= C)
        n(d), D.sortIndex = D.expirationTime, t(o, D);
      else break;
      D = l(d);
    }
  }
  function _(C) {
    if (S = !1, v(C), !y)
      if (l(o) !== null)
        y = !0, T || (T = !0, W());
      else {
        var D = l(d);
        D !== null && M(_, D.startTime - C);
      }
  }
  var T = !1, z = -1, j = 5, E = -1;
  function B() {
    return w ? !0 : !(e.unstable_now() - E < j);
  }
  function k() {
    if (w = !1, T) {
      var C = e.unstable_now();
      E = C;
      var D = !0;
      try {
        e: {
          y = !1, S && (S = !1, m(z), z = -1), r = !0;
          var U = h;
          try {
            t: {
              for (v(C), p = l(o); p !== null && !(p.expirationTime > C && B()); ) {
                var V = p.callback;
                if (typeof V == "function") {
                  p.callback = null, h = p.priorityLevel;
                  var $ = V(
                    p.expirationTime <= C
                  );
                  if (C = e.unstable_now(), typeof $ == "function") {
                    p.callback = $, v(C), D = !0;
                    break t;
                  }
                  p === l(o) && n(o), v(C);
                } else n(o);
                p = l(o);
              }
              if (p !== null) D = !0;
              else {
                var ie = l(d);
                ie !== null && M(
                  _,
                  ie.startTime - C
                ), D = !1;
              }
            }
            break e;
          } finally {
            p = null, h = U, r = !1;
          }
          D = void 0;
        }
      } finally {
        D ? W() : T = !1;
      }
    }
  }
  var W;
  if (typeof g == "function")
    W = function() {
      g(k);
    };
  else if (typeof MessageChannel < "u") {
    var Q = new MessageChannel(), te = Q.port2;
    Q.port1.onmessage = k, W = function() {
      te.postMessage(null);
    };
  } else
    W = function() {
      x(k, 0);
    };
  function M(C, D) {
    z = x(function() {
      C(e.unstable_now());
    }, D);
  }
  e.unstable_IdlePriority = 5, e.unstable_ImmediatePriority = 1, e.unstable_LowPriority = 4, e.unstable_NormalPriority = 3, e.unstable_Profiling = null, e.unstable_UserBlockingPriority = 2, e.unstable_cancelCallback = function(C) {
    C.callback = null;
  }, e.unstable_forceFrameRate = function(C) {
    0 > C || 125 < C ? console.error(
      "forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"
    ) : j = 0 < C ? Math.floor(1e3 / C) : 5;
  }, e.unstable_getCurrentPriorityLevel = function() {
    return h;
  }, e.unstable_next = function(C) {
    switch (h) {
      case 1:
      case 2:
      case 3:
        var D = 3;
        break;
      default:
        D = h;
    }
    var U = h;
    h = D;
    try {
      return C();
    } finally {
      h = U;
    }
  }, e.unstable_requestPaint = function() {
    w = !0;
  }, e.unstable_runWithPriority = function(C, D) {
    switch (C) {
      case 1:
      case 2:
      case 3:
      case 4:
      case 5:
        break;
      default:
        C = 3;
    }
    var U = h;
    h = C;
    try {
      return D();
    } finally {
      h = U;
    }
  }, e.unstable_scheduleCallback = function(C, D, U) {
    var V = e.unstable_now();
    switch (typeof U == "object" && U !== null ? (U = U.delay, U = typeof U == "number" && 0 < U ? V + U : V) : U = V, C) {
      case 1:
        var $ = -1;
        break;
      case 2:
        $ = 250;
        break;
      case 5:
        $ = 1073741823;
        break;
      case 4:
        $ = 1e4;
        break;
      default:
        $ = 5e3;
    }
    return $ = U + $, C = {
      id: f++,
      callback: D,
      priorityLevel: C,
      startTime: U,
      expirationTime: $,
      sortIndex: -1
    }, U > V ? (C.sortIndex = U, t(d, C), l(o) === null && C === l(d) && (S ? (m(z), z = -1) : S = !0, M(_, U - V))) : (C.sortIndex = $, t(o, C), y || r || (y = !0, T || (T = !0, W()))), C;
  }, e.unstable_shouldYield = B, e.unstable_wrapCallback = function(C) {
    var D = h;
    return function() {
      var U = h;
      h = D;
      try {
        return C.apply(this, arguments);
      } finally {
        h = U;
      }
    };
  };
})(Af);
Rf.exports = Af;
var og = Rf.exports, kf = { exports: {} }, at = {};
/**
 * @license React
 * react-dom.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var dg = b;
function Df(e) {
  var t = "https://react.dev/errors/" + e;
  if (1 < arguments.length) {
    t += "?args[]=" + encodeURIComponent(arguments[1]);
    for (var l = 2; l < arguments.length; l++)
      t += "&args[]=" + encodeURIComponent(arguments[l]);
  }
  return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
}
function Ol() {
}
var ot = {
  d: {
    f: Ol,
    r: function() {
      throw Error(Df(522));
    },
    D: Ol,
    C: Ol,
    L: Ol,
    m: Ol,
    X: Ol,
    S: Ol,
    M: Ol
  },
  p: 0,
  findDOMNode: null
}, rg = Symbol.for("react.portal"), fg = Symbol.for("react.recoverable"), kd = Symbol.for("react.optimistic_key");
function hg(e, t, l) {
  var n = 3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
  return {
    $$typeof: rg,
    key: n == null ? null : n === kd ? kd : "" + n,
    children: e,
    containerInfo: t,
    implementation: l
  };
}
var Ja = dg.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
function ac(e, t) {
  if (e === "font") return "";
  if (typeof t == "string")
    return t === "use-credentials" ? t : "";
}
at.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ot;
at.browser = function(e) {
  return { $$typeof: fg, _reason: e };
};
at.createPortal = function(e, t) {
  var l = 2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
  if (!t || t.nodeType !== 1 && t.nodeType !== 9 && t.nodeType !== 11)
    throw Error(Df(299));
  return hg(e, t, null, l);
};
at.flushSync = function(e) {
  var t = Ja.T, l = ot.p;
  try {
    if (Ja.T = null, ot.p = 2, e) return e();
  } finally {
    Ja.T = t, ot.p = l, ot.d.f();
  }
};
at.preconnect = function(e, t) {
  typeof e == "string" && (t ? (t = t.crossOrigin, t = typeof t == "string" ? t === "use-credentials" ? t : "" : void 0) : t = null, ot.d.C(e, t));
};
at.prefetchDNS = function(e) {
  typeof e == "string" && ot.d.D(e);
};
at.preinit = function(e, t) {
  if (typeof e == "string" && t && typeof t.as == "string") {
    var l = t.as, n = ac(l, t.crossOrigin), a = typeof t.integrity == "string" ? t.integrity : void 0, s = typeof t.fetchPriority == "string" ? t.fetchPriority : void 0;
    l === "style" ? ot.d.S(
      e,
      typeof t.precedence == "string" ? t.precedence : void 0,
      {
        crossOrigin: n,
        integrity: a,
        fetchPriority: s
      }
    ) : l === "script" && ot.d.X(e, {
      crossOrigin: n,
      integrity: a,
      fetchPriority: s,
      nonce: typeof t.nonce == "string" ? t.nonce : void 0
    });
  }
};
at.preinitModule = function(e, t) {
  if (typeof e == "string")
    if (typeof t == "object" && t !== null) {
      if (t.as == null || t.as === "script") {
        var l = ac(
          t.as,
          t.crossOrigin
        );
        ot.d.M(e, {
          crossOrigin: l,
          integrity: typeof t.integrity == "string" ? t.integrity : void 0,
          nonce: typeof t.nonce == "string" ? t.nonce : void 0,
          fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
        });
      }
    } else t == null && ot.d.M(e);
};
at.preload = function(e, t) {
  if (typeof e == "string" && typeof t == "object" && t !== null && typeof t.as == "string") {
    var l = t.as, n = ac(l, t.crossOrigin);
    ot.d.L(e, l, {
      crossOrigin: n,
      integrity: typeof t.integrity == "string" ? t.integrity : void 0,
      nonce: typeof t.nonce == "string" ? t.nonce : void 0,
      type: typeof t.type == "string" ? t.type : void 0,
      fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0,
      referrerPolicy: typeof t.referrerPolicy == "string" ? t.referrerPolicy : void 0,
      imageSrcSet: typeof t.imageSrcSet == "string" ? t.imageSrcSet : void 0,
      imageSizes: typeof t.imageSizes == "string" ? t.imageSizes : void 0,
      media: typeof t.media == "string" ? t.media : void 0
    });
  }
};
at.preloadModule = function(e, t) {
  if (typeof e == "string")
    if (t) {
      var l = ac(t.as, t.crossOrigin);
      ot.d.m(e, {
        as: typeof t.as == "string" && t.as !== "script" ? t.as : void 0,
        crossOrigin: l,
        integrity: typeof t.integrity == "string" ? t.integrity : void 0,
        nonce: typeof t.nonce == "string" ? t.nonce : void 0,
        fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
      });
    } else ot.d.m(e);
};
at.requestFormReset = function(e) {
  ot.d.r(e);
};
at.unstable_batchedUpdates = function(e, t) {
  return e(t);
};
at.useFormState = function(e, t, l) {
  return Ja.H.useFormState(e, t, l);
};
at.useFormStatus = function() {
  return Ja.H.useHostTransitionStatus();
};
at.version = "19.3.1";
function Uf() {
  if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
    try {
      __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(Uf);
    } catch (e) {
      console.error(e);
    }
}
Uf(), kf.exports = at;
var Lf = kf.exports;
/**
 * @license React
 * react-dom-client.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var Xe = og, Bf = b, mg = Lf;
function A(e) {
  var t = "https://react.dev/errors/" + e;
  if (1 < arguments.length) {
    t += "?args[]=" + encodeURIComponent(arguments[1]);
    for (var l = 2; l < arguments.length; l++)
      t += "&args[]=" + encodeURIComponent(arguments[l]);
  }
  return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
}
function Hf(e) {
  return !(!e || e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11);
}
function ws(e) {
  for (var t = e, l = t; l && !l.alternate; )
    t = l, t.flags & 4098 && (e = t.return), l = t.return;
  for (; t.return; ) t = t.return;
  return t.tag === 3 ? e : null;
}
function qf(e) {
  if (e.tag === 13) {
    var t = e.memoizedState;
    if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
  }
  return null;
}
function Gf(e) {
  if (e.tag === 31) {
    var t = e.memoizedState;
    if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
  }
  return null;
}
function Dd(e) {
  if (ws(e) !== e)
    throw Error(A(188));
}
function pg(e) {
  var t = e.alternate;
  if (!t) {
    if (t = ws(e), t === null) throw Error(A(188));
    return t !== e ? null : e;
  }
  for (var l = e, n = t; ; ) {
    var a = l.return;
    if (a === null) break;
    var s = a.alternate;
    if (s === null) {
      if (n = a.return, n !== null) {
        l = n;
        continue;
      }
      break;
    }
    if (a.child === s.child) {
      for (s = a.child; s; ) {
        if (s === l) return Dd(a), e;
        if (s === n) return Dd(a), t;
        s = s.sibling;
      }
      throw Error(A(188));
    }
    if (l.return !== n.return) l = a, n = s;
    else {
      for (var c = !1, u = a.child; u; ) {
        if (u === l) {
          c = !0, l = a, n = s;
          break;
        }
        if (u === n) {
          c = !0, n = a, l = s;
          break;
        }
        u = u.sibling;
      }
      if (!c) {
        for (u = s.child; u; ) {
          if (u === l) {
            c = !0, l = s, n = a;
            break;
          }
          if (u === n) {
            c = !0, n = s, l = a;
            break;
          }
          u = u.sibling;
        }
        if (!c) throw Error(A(189));
      }
    }
    if (l.alternate !== n) throw Error(A(190));
  }
  if (l.tag !== 3) throw Error(A(188));
  return l.stateNode.current === l ? e : t;
}
function Vf(e) {
  var t = e.tag;
  if (t === 5 || t === 26 || t === 27 || t === 6) return e;
  for (e = e.child; e !== null; ) {
    if (t = Vf(e), t !== null) return t;
    e = e.sibling;
  }
  return null;
}
function vt(e, t, l, n, a, s) {
  for (; e !== null; ) {
    if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && l(e, n, a, s) || (e.tag !== 22 || e.memoizedState === null) && (t || e.tag !== 5 && e.tag !== 27) && vt(
      e.child,
      t,
      l,
      n,
      a,
      s
    ))
      return !0;
    e = e.sibling;
  }
  return !1;
}
function On(e) {
  for (e = e.return; e !== null; ) {
    if (e.tag === 3 || e.tag === 5 || e.tag === 27) return e;
    e = e.return;
  }
  return null;
}
function Ud(e) {
  var t = !1;
  for (e = e.return; e !== null && (e.tag === 4 && (t = !0), !(e.tag === 3 || e.tag === 5 || e.tag === 27)); )
    e = e.return;
  return t;
}
function Yf(e) {
  var t = [null, null], l = On(e);
  return l === null || Xf(
    t,
    e,
    l.child,
    { foundSelf: !1 }
  ), t;
}
function Xf(e, t, l, n) {
  for (; l !== null; ) {
    if (l === t) n.foundSelf = !0;
    else if (l.tag === 5 || l.tag === 27 || l.tag === 6) {
      if (n.foundSelf) return e[1] = l, !0;
      e[0] = l;
    } else if ((l.tag !== 22 || l.memoizedState === null) && Xf(
      e,
      t,
      l.child,
      n
    ))
      return !0;
    l = l.sibling;
  }
  return !1;
}
function Ye(e) {
  switch (e.tag) {
    case 5:
    case 27:
    case 6:
      return e.stateNode;
    case 3:
      return e.stateNode.containerInfo;
    default:
      throw Error(A(559));
  }
}
var Yn = null, du = null;
function gg(e, t, l) {
  return e === l ? !0 : e === t ? (Yn = e, !0) : !1;
}
function vg(e, t, l) {
  return e === l ? (du = e, !1) : e === t ? (du !== null && (Yn = e), !0) : !1;
}
function Ld(e) {
  if (e === null) return null;
  do
    e = e === null ? null : e.return;
  while (e && e.tag !== 5 && e.tag !== 27 && e.tag !== 3);
  return e || null;
}
function ru(e, t, l) {
  for (var n = 0, a = e; a; a = l(a)) n++;
  a = 0;
  for (var s = t; s; s = l(s)) a++;
  for (; 0 < n - a; ) e = l(e), n--;
  for (; 0 < a - n; ) t = l(t), a--;
  for (; n--; ) {
    if (e === t || t !== null && e === t.alternate)
      return e;
    e = l(e), t = l(t);
  }
  return null;
}
var Se = Object.assign, yg = Symbol.for("react.element"), Bs = Symbol.for("react.transitional.element"), Xa = Symbol.for("react.portal"), Xn = Symbol.for("react.fragment"), Qf = Symbol.for("react.strict_mode"), fu = Symbol.for("react.profiler"), Zf = Symbol.for("react.consumer"), nl = Symbol.for("react.context"), wo = Symbol.for("react.forward_ref"), hu = Symbol.for("react.suspense"), mu = Symbol.for("react.suspense_list"), zo = Symbol.for("react.memo"), Dl = Symbol.for("react.lazy"), pu = Symbol.for("react.activity"), xg = Symbol.for("react.legacy_hidden"), bg = Symbol.for("react.memo_cache_sentinel"), gu = Symbol.for("react.view_transition"), Sg = Symbol.for("react.recoverable"), Bd = Symbol.iterator;
function Ua(e) {
  return e === null || typeof e != "object" ? null : (e = Bd && e[Bd] || e["@@iterator"], typeof e == "function" ? e : null);
}
var jg = Symbol.for("react.client.reference");
function vu(e) {
  if (e == null) return null;
  if (typeof e == "function")
    return e.$$typeof === jg ? null : e.displayName || e.name || null;
  if (typeof e == "string") return e;
  switch (e) {
    case Xn:
      return "Fragment";
    case fu:
      return "Profiler";
    case Qf:
      return "StrictMode";
    case hu:
      return "Suspense";
    case mu:
      return "SuspenseList";
    case pu:
      return "Activity";
    case gu:
      return "ViewTransition";
  }
  if (typeof e == "object")
    switch (e.$$typeof) {
      case Xa:
        return "Portal";
      case nl:
        return e.displayName || "Context";
      case Zf:
        return (e._context.displayName || "Context") + ".Consumer";
      case wo:
        var t = e.render;
        return e = e.displayName, e || (e = t.displayName || t.name || "", e = e !== "" ? "ForwardRef(" + e + ")" : "ForwardRef"), e;
      case zo:
        return t = e.displayName || null, t !== null ? t : vu(e.type) || "Memo";
      case Dl:
        t = e._payload, e = e._init;
        try {
          return vu(e(t));
        } catch {
        }
    }
  return null;
}
var Qa = Array.isArray, P = Bf.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, me = mg.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, yn = {
  pending: !1,
  data: null,
  method: null,
  action: null
}, yu = [], Qn = -1;
function rl(e) {
  return { current: e };
}
function Ie(e) {
  0 > Qn || (e.current = yu[Qn], yu[Qn] = null, Qn--);
}
function _e(e, t) {
  Qn++, yu[Qn] = e.current, e.current = t;
}
var cl = rl(null), os = rl(null), Ql = rl(null), _i = rl(null);
function wi(e, t) {
  switch (_e(Ql, t), _e(os, e), _e(cl, null), t.nodeType) {
    case 9:
    case 11:
      e = (e = t.documentElement) && (e = e.namespaceURI) ? Wr(e) : 0;
      break;
    default:
      if (e = t.tagName, t = t.namespaceURI)
        t = Wr(t), e = mp(t, e);
      else
        switch (e) {
          case "svg":
            e = 1;
            break;
          case "math":
            e = 2;
            break;
          default:
            e = 0;
        }
  }
  Ie(cl), _e(cl, e);
}
function ra() {
  Ie(cl), Ie(os), Ie(Ql);
}
function xu(e) {
  var t = e.memoizedState;
  t !== null && (Sa._currentValue = t.memoizedState, _e(_i, e)), t = cl.current;
  var l = mp(t, e.type);
  t !== l && (_e(os, e), _e(cl, l));
}
function zi(e) {
  os.current === e && (Ie(cl), Ie(os)), _i.current === e && (Ie(_i), Sa._currentValue = yn);
}
var zc, Hd;
function Al(e) {
  if (zc === void 0)
    try {
      throw Error();
    } catch (l) {
      var t = l.stack.trim().match(/\n( *(at )?)/);
      zc = t && t[1] || "", Hd = -1 < l.stack.indexOf(`
    at`) ? " (<anonymous>)" : -1 < l.stack.indexOf("@") ? "@unknown:0:0" : "";
    }
  return `
` + zc + e + Hd;
}
var Cc = !1;
function Tc(e, t) {
  if (!e || Cc) return "";
  Cc = !0;
  var l = Error.prepareStackTrace;
  Error.prepareStackTrace = void 0;
  try {
    var n = {
      DetermineComponentFrameRoot: function() {
        try {
          if (t) {
            var p = function() {
              throw Error();
            };
            if (Object.defineProperty(p.prototype, "props", {
              set: function() {
                throw Error();
              }
            }), typeof Reflect == "object" && Reflect.construct) {
              try {
                Reflect.construct(p, []);
              } catch (y) {
                var h = y;
              }
              Reflect.construct(e, [], p);
            } else {
              try {
                p.call();
              } catch (y) {
                h = y;
              }
              p = !1;
              try {
                var r = Object.getOwnPropertyDescriptor(
                  e.prototype,
                  "props"
                );
                Object.defineProperty(e.prototype, "props", {
                  configurable: !0,
                  set: function() {
                    throw Error();
                  }
                }), p = !0, new e();
              } finally {
                p && (r !== void 0 ? Object.defineProperty(e.prototype, "props", r) : delete e.prototype.props);
              }
            }
          } else {
            try {
              throw Error();
            } catch (y) {
              h = y;
            }
            (p = e()) && typeof p.catch == "function" && p.catch(function() {
            });
          }
        } catch (y) {
          if (y && h && typeof y.stack == "string")
            return [y.stack, h.stack];
        }
        return [null, null];
      }
    };
    n.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
    var a = Object.getOwnPropertyDescriptor(
      n.DetermineComponentFrameRoot,
      "name"
    );
    a && a.configurable && Object.defineProperty(
      n.DetermineComponentFrameRoot,
      "name",
      { value: "DetermineComponentFrameRoot" }
    );
    var s = n.DetermineComponentFrameRoot(), c = s[0], u = s[1];
    if (c && u) {
      var o = c.split(`
`), d = u.split(`
`);
      for (a = n = 0; n < o.length && !o[n].includes("DetermineComponentFrameRoot"); )
        n++;
      for (; a < d.length && !d[a].includes(
        "DetermineComponentFrameRoot"
      ); )
        a++;
      if (n === o.length || a === d.length)
        for (n = o.length - 1, a = d.length - 1; 1 <= n && 0 <= a && o[n] !== d[a]; )
          a--;
      for (; 1 <= n && 0 <= a; n--, a--)
        if (o[n] !== d[a]) {
          if (n !== 1 || a !== 1)
            do
              if (n--, a--, 0 > a || o[n] !== d[a]) {
                var f = `
` + o[n].replace(" at new ", " at ");
                return e.displayName && f.includes("<anonymous>") && (f = f.replace("<anonymous>", e.displayName)), f;
              }
            while (1 <= n && 0 <= a);
          break;
        }
    }
  } finally {
    Cc = !1, Error.prepareStackTrace = l;
  }
  return (l = e ? e.displayName || e.name : "") ? Al(l) : "";
}
function Ng(e, t) {
  switch (e.tag) {
    case 26:
    case 27:
    case 5:
      return Al(e.type);
    case 16:
      return Al("Lazy");
    case 13:
      return e.child !== t && t !== null ? Al("Suspense Fallback") : Al("Suspense");
    case 19:
      return Al("SuspenseList");
    case 0:
    case 15:
      return Tc(e.type, !1);
    case 11:
      return Tc(e.type.render, !1);
    case 1:
      return Tc(e.type, !0);
    case 31:
      return Al("Activity");
    case 30:
      return Al("ViewTransition");
    default:
      return "";
  }
}
function qd(e) {
  try {
    var t = "", l = null;
    do
      t += Ng(e, l), l = e, e = e.return;
    while (e);
    return t;
  } catch (n) {
    return `
Error generating stack: ` + n.message + `
` + n.stack;
  }
}
var bu = Object.prototype.hasOwnProperty, Co = Xe.unstable_scheduleCallback, Ec = Xe.unstable_cancelCallback, _g = Xe.unstable_shouldYield, wg = Xe.unstable_requestPaint, wt = Xe.unstable_now, zg = Xe.unstable_getCurrentPriorityLevel, Kf = Xe.unstable_ImmediatePriority, $f = Xe.unstable_UserBlockingPriority, Ci = Xe.unstable_NormalPriority, Cg = Xe.unstable_LowPriority, Jf = Xe.unstable_IdlePriority, Tg = Xe.log, Eg = Xe.unstable_setDisableYieldValue, zs = null, zt = null;
function Bl(e) {
  if (typeof Tg == "function" && Eg(e), zt && typeof zt.setStrictMode == "function")
    try {
      zt.setStrictMode(zs, e);
    } catch {
    }
}
var Ct = Math.clz32 ? Math.clz32 : Rg, Mg = Math.log, Og = Math.LN2;
function Rg(e) {
  return e >>>= 0, e === 0 ? 32 : 31 - (Mg(e) / Og | 0) | 0;
}
var Hs = 256, qs = 262144, Gs = 4194304;
function fn(e) {
  var t = e & 42;
  if (t !== 0) return t;
  switch (e & -e) {
    case 1:
      return 1;
    case 2:
      return 2;
    case 4:
      return 4;
    case 8:
      return 8;
    case 16:
      return 16;
    case 32:
      return 32;
    case 64:
      return 64;
    case 128:
      return 128;
    case 256:
    case 512:
    case 1024:
    case 2048:
    case 4096:
    case 8192:
    case 16384:
    case 32768:
    case 65536:
    case 131072:
      return e & -e;
    case 262144:
    case 524288:
    case 1048576:
    case 2097152:
      return e & 3932160;
    case 4194304:
    case 8388608:
    case 16777216:
    case 33554432:
      return e & 62914560;
    case 67108864:
      return 67108864;
    case 134217728:
      return 134217728;
    case 268435456:
      return 268435456;
    case 536870912:
      return 536870912;
    case 1073741824:
      return 0;
    default:
      return e;
  }
}
function sc(e, t, l) {
  var n = e.pendingLanes;
  if (n === 0) return 0;
  var a = 0, s = e.suspendedLanes, c = e.pingedLanes;
  e = e.warmLanes;
  var u = n & 134217727;
  return u !== 0 ? (n = u & ~s, n !== 0 ? a = fn(n) : (c &= u, c !== 0 ? a = fn(c) : l || (l = u & ~e, l !== 0 && (a = fn(l))))) : (u = n & ~s, u !== 0 ? a = fn(u) : c !== 0 ? a = fn(c) : l || (l = n & ~e, l !== 0 && (a = fn(l)))), a === 0 ? 0 : t !== 0 && t !== a && !(t & s) && (s = a & -a, l = t & -t, s >= l || s === 32 && (l & 4194048) !== 0) ? t : a;
}
function Cs(e, t) {
  return (e.pendingLanes & ~(e.suspendedLanes & ~e.pingedLanes) & t) === 0;
}
function Ff(e, t) {
  t & 8 && (t |= t & 32);
  var l = e.entangledLanes;
  if (l !== 0)
    for (e = e.entanglements, l &= t; 0 < l; ) {
      var n = 31 - Ct(l), a = 1 << n;
      t |= e[n], l &= ~a;
    }
  return t;
}
function Ag(e, t) {
  switch (e) {
    case 1:
    case 2:
    case 4:
    case 8:
    case 64:
      return t + 250;
    case 16:
    case 32:
    case 128:
    case 256:
    case 512:
    case 1024:
    case 2048:
    case 4096:
    case 8192:
    case 16384:
    case 32768:
    case 65536:
    case 131072:
    case 262144:
    case 524288:
    case 1048576:
    case 2097152:
      return t + 5e3;
    case 4194304:
    case 8388608:
    case 16777216:
    case 33554432:
      return -1;
    case 67108864:
    case 134217728:
    case 268435456:
    case 536870912:
    case 1073741824:
      return -1;
    default:
      return -1;
  }
}
function Wf() {
  var e = Gs;
  return Gs <<= 1, !(Gs & 62914560) && (Gs = 4194304), e;
}
function Mc(e) {
  for (var t = [], l = 0; 31 > l; l++) t.push(e);
  return t;
}
function Ts(e, t) {
  e.pendingLanes |= t, t !== 268435456 && (e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0);
}
function kg(e, t, l, n, a, s) {
  var c = e.pendingLanes;
  e.pendingLanes = l, e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0, e.expiredLanes &= l, e.entangledLanes &= l, e.errorRecoveryDisabledLanes &= l, e.shellSuspendCounter = 0;
  var u = e.entanglements, o = e.expirationTimes, d = e.hiddenUpdates;
  for (l = c & ~l; 0 < l; ) {
    var f = 31 - Ct(l), p = 1 << f;
    u[f] = 0, o[f] = -1;
    var h = d[f];
    if (h !== null)
      for (d[f] = null, f = 0; f < h.length; f++) {
        var r = h[f];
        r !== null && (r.lane &= -536870913);
      }
    l &= ~p;
  }
  n !== 0 && If(e, n, 0), s !== 0 && a === 0 && e.tag !== 0 && (e.suspendedLanes |= s & ~(c & ~t));
}
function If(e, t, l) {
  e.pendingLanes |= t, e.suspendedLanes &= ~t;
  var n = 31 - Ct(t);
  e.entangledLanes |= t, e.entanglements[n] = e.entanglements[n] | 1073741824 | l & 261930;
}
function Pf(e, t) {
  var l = e.entangledLanes |= t;
  for (e = e.entanglements; l; ) {
    var n = 31 - Ct(l), a = 1 << n;
    a & t | e[n] & t && (e[n] |= t), l &= ~a;
  }
}
function eh(e, t) {
  var l = t & -t;
  return l = l & 42 ? 1 : To(l), l & (e.suspendedLanes | t) ? 0 : l;
}
function To(e) {
  switch (e) {
    case 2:
      e = 1;
      break;
    case 8:
      e = 4;
      break;
    case 32:
      e = 16;
      break;
    case 256:
    case 512:
    case 1024:
    case 2048:
    case 4096:
    case 8192:
    case 16384:
    case 32768:
    case 65536:
    case 131072:
    case 262144:
    case 524288:
    case 1048576:
    case 2097152:
    case 4194304:
    case 8388608:
    case 16777216:
    case 33554432:
      e = 128;
      break;
    case 268435456:
      e = 134217728;
      break;
    default:
      e = 0;
  }
  return e;
}
function Eo(e) {
  return e &= -e, 2 < e ? 8 < e ? e & 134217727 ? 32 : 268435456 : 8 : 2;
}
function th() {
  var e = me.p;
  return e !== 0 ? e : (e = window.event, e === void 0 ? 32 : Dp(e.type));
}
function Gd(e, t) {
  var l = me.p;
  try {
    return me.p = e, t();
  } finally {
    me.p = l;
  }
}
var Tl = Math.random().toString(36).slice(2), Fe = "__reactFiber$" + Tl, yt = "__reactProps$" + Tl, Ca = "__reactContainer$" + Tl, Vd = "__reactEvents$" + Tl, Dg = "__reactListeners$" + Tl, Ug = "__reactHandles$" + Tl, Yd = "__reactResources$" + Tl, Es = "__reactMarker$" + Tl, Ti = "__reactLoad$" + Tl;
function ic(e) {
  delete e[Fe], delete e[yt], delete e[Dg], delete e[Ug];
}
function gn(e) {
  var t;
  if (t = e[Fe]) return t;
  for (var l = e.parentNode; l; ) {
    if (t = l[Ca] || l[Fe]) {
      if (l = t.alternate, t.child !== null || l !== null && l.child !== null)
        for (e = sf(e); e !== null; ) {
          if (l = e[Fe]) return l;
          e = sf(e);
        }
      return t;
    }
    e = l, l = e.parentNode;
  }
  return null;
}
function Ta(e) {
  if (e = e[Fe] || e[Ca]) {
    var t = e.tag;
    if (t === 5 || t === 6 || t === 13 || t === 31 || t === 26 || t === 27 || t === 3)
      return e;
  }
  return null;
}
function Za(e) {
  var t = e.tag;
  if (t === 5 || t === 26 || t === 27 || t === 6) return e.stateNode;
  throw Error(A(33));
}
function ta(e) {
  var t = e[Yd];
  return t || (t = e[Yd] = { hoistableStyles: /* @__PURE__ */ new Map(), hoistableScripts: /* @__PURE__ */ new Map() }), t;
}
function Ke(e) {
  e[Es] = !0;
}
function lh(e) {
  e[Ti] = void 0;
}
var nh = /* @__PURE__ */ new Set(), ah = {};
function Rn(e, t) {
  fa(e, t), fa(e + "Capture", t);
}
function fa(e, t) {
  for (ah[e] = t, e = 0; e < t.length; e++)
    nh.add(t[e]);
}
var Lg = RegExp(
  "^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"
), Xd = {}, Qd = {};
function Bg(e) {
  return bu.call(Qd, e) ? !0 : bu.call(Xd, e) ? !1 : Lg.test(e) ? Qd[e] = !0 : (Xd[e] = !0, !1);
}
var fe = !1;
function Zd() {
  var e = fe;
  return fe = !1, e;
}
function si(e, t, l) {
  if (Bg(t))
    if (l === null) e.removeAttribute(t);
    else {
      switch (typeof l) {
        case "undefined":
        case "function":
        case "symbol":
          e.removeAttribute(t);
          return;
        case "boolean":
          var n = t.toLowerCase().slice(0, 5);
          if (n !== "data-" && n !== "aria-") {
            e.removeAttribute(t);
            return;
          }
      }
      e.setAttribute(t, l);
    }
}
function Vs(e, t, l) {
  if (l === null) e.removeAttribute(t);
  else {
    switch (typeof l) {
      case "undefined":
      case "function":
      case "symbol":
      case "boolean":
        e.removeAttribute(t);
        return;
    }
    e.setAttribute(t, l);
  }
}
function pl(e, t, l, n) {
  if (n === null) e.removeAttribute(l);
  else {
    switch (typeof n) {
      case "undefined":
      case "function":
      case "symbol":
      case "boolean":
        e.removeAttribute(l);
        return;
    }
    e.setAttributeNS(t, l, n);
  }
}
function St(e) {
  switch (typeof e) {
    case "bigint":
    case "boolean":
    case "number":
    case "string":
    case "undefined":
      return e;
    case "object":
      return e;
    default:
      return "";
  }
}
function sh(e) {
  var t = e.type;
  return (e = e.nodeName) && e.toLowerCase() === "input" && (t === "checkbox" || t === "radio");
}
function Hg(e, t, l) {
  var n = Object.getOwnPropertyDescriptor(
    e.constructor.prototype,
    t
  );
  if (!e.hasOwnProperty(t) && typeof n < "u" && typeof n.get == "function" && typeof n.set == "function") {
    var a = n.get, s = n.set;
    return Object.defineProperty(e, t, {
      configurable: !0,
      get: function() {
        return a.call(this);
      },
      set: function(c) {
        l = "" + c, s.call(this, c);
      }
    }), Object.defineProperty(e, t, {
      enumerable: n.enumerable
    }), {
      getValue: function() {
        return l;
      },
      setValue: function(c) {
        l = "" + c;
      },
      stopTracking: function() {
        e._valueTracker = null, delete e[t];
      }
    };
  }
}
function Su(e) {
  if (!e._valueTracker) {
    var t = sh(e) ? "checked" : "value";
    e._valueTracker = Hg(
      e,
      t,
      "" + e[t]
    );
  }
}
function ih(e) {
  if (!e) return !1;
  var t = e._valueTracker;
  if (!t) return !0;
  var l = t.getValue(), n = "";
  return e && (n = sh(e) ? e.checked ? "true" : "false" : e.value), e = n, e !== l ? (t.setValue(e), !0) : !1;
}
var qg = /[\n"\\]/g;
function Dt(e) {
  return e.replace(
    qg,
    function(t) {
      return "\\" + t.charCodeAt(0).toString(16) + " ";
    }
  );
}
function ju(e, t, l, n, a, s, c, u) {
  e.name = "", c != null && typeof c != "function" && typeof c != "symbol" && typeof c != "boolean" ? e.type = c : e.removeAttribute("type"), t != null ? c === "number" ? (t === 0 && e.value === "" || e.value != t) && (e.value = "" + St(t)) : e.value !== "" + St(t) && (e.value = "" + St(t)) : c !== "submit" && c !== "reset" || e.removeAttribute("value"), t != null ? c === "number" && e.value == t ? Oc(e, St(e.value)) : Oc(e, St(t)) : l != null ? Oc(e, St(l)) : n != null && e.removeAttribute("value"), a == null && s != null && (e.defaultChecked = !!s), a != null && (e.checked = a && typeof a != "function" && typeof a != "symbol"), u != null && typeof u != "function" && typeof u != "symbol" && typeof u != "boolean" ? e.name = "" + St(u) : e.removeAttribute("name");
}
function ch(e, t, l, n, a, s, c, u) {
  if (s != null && typeof s != "function" && typeof s != "symbol" && typeof s != "boolean" && (e.type = s), t != null || l != null) {
    if (!(s !== "submit" && s !== "reset" || t != null)) {
      Su(e);
      return;
    }
    l = l != null ? "" + St(l) : "", t = t != null ? "" + St(t) : l, u || t === e.value || (e.value = t), e.defaultValue = t;
  }
  n = n ?? a, n = typeof n != "function" && typeof n != "symbol" && !!n, e.checked = u ? e.checked : !!n, e.defaultChecked = !!n, c != null && typeof c != "function" && typeof c != "symbol" && typeof c != "boolean" && (e.name = c), Su(e);
}
function Oc(e, t) {
  e.defaultValue !== "" + t && (e.defaultValue = "" + t);
}
function la(e, t, l, n) {
  if (e = e.options, t) {
    t = {};
    for (var a = 0; a < l.length; a++)
      t["$" + l[a]] = !0;
    for (l = 0; l < e.length; l++)
      a = t.hasOwnProperty("$" + e[l].value), e[l].selected !== a && (e[l].selected = a), a && n && (e[l].defaultSelected = !0);
  } else {
    for (l = "" + St(l), t = null, a = 0; a < e.length; a++) {
      if (e[a].value === l) {
        e[a].selected = !0, n && (e[a].defaultSelected = !0);
        return;
      }
      t !== null || e[a].disabled || (t = e[a]);
    }
    t !== null && (t.selected = !0);
  }
}
function uh(e, t, l) {
  if (t != null && (t = "" + St(t), t !== e.value && (e.value = t), l == null)) {
    e.defaultValue !== t && (e.defaultValue = t);
    return;
  }
  e.defaultValue = l != null ? "" + St(l) : "";
}
function oh(e, t, l, n) {
  if (t == null) {
    if (n != null) {
      if (l != null) throw Error(A(92));
      if (Qa(n)) {
        if (1 < n.length) throw Error(A(93));
        n = n[0];
      }
      l = n;
    }
    l == null && (l = ""), t = l;
  }
  l = St(t), e.defaultValue = l, n = e.textContent, n === l && n !== "" && n !== null && (e.value = n), Su(e);
}
function ha(e, t) {
  if (t) {
    var l = e.firstChild;
    if (l && l === e.lastChild && l.nodeType === 3) {
      l.nodeValue = t;
      return;
    }
  }
  e.textContent = t;
}
var Gg = new Set(
  "animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(
    " "
  )
);
function Kd(e, t, l) {
  var n = t.indexOf("--") === 0;
  l == null || typeof l == "boolean" || l === "" ? n ? e.setProperty(t, "") : t === "float" ? e.cssFloat = "" : e[t] = "" : n ? e.setProperty(t, l) : typeof l != "number" || l === 0 || Gg.has(t) ? t === "float" ? e.cssFloat = l : e[t] = ("" + l).trim() : e[t] = l + "px";
}
function dh(e, t, l) {
  if (t != null && typeof t != "object")
    throw Error(A(62));
  if (e = e.style, l != null) {
    for (var n in l)
      !l.hasOwnProperty(n) || t != null && t.hasOwnProperty(n) || (n.indexOf("--") === 0 ? e.setProperty(n, "") : n === "float" ? e.cssFloat = "" : e[n] = "", fe = !0);
    for (var a in t)
      n = t[a], t.hasOwnProperty(a) && l[a] !== n && (Kd(e, a, n), fe = !0);
  } else
    for (var s in t)
      t.hasOwnProperty(s) && Kd(e, s, t[s]);
}
function Mo(e) {
  if (e.indexOf("-") === -1) return !1;
  switch (e) {
    case "annotation-xml":
    case "color-profile":
    case "font-face":
    case "font-face-src":
    case "font-face-uri":
    case "font-face-format":
    case "font-face-name":
    case "missing-glyph":
      return !1;
    default:
      return !0;
  }
}
var Vg = /* @__PURE__ */ new Map([
  ["acceptCharset", "accept-charset"],
  ["htmlFor", "for"],
  ["httpEquiv", "http-equiv"],
  ["crossOrigin", "crossorigin"],
  ["accentHeight", "accent-height"],
  ["alignmentBaseline", "alignment-baseline"],
  ["arabicForm", "arabic-form"],
  ["baselineShift", "baseline-shift"],
  ["capHeight", "cap-height"],
  ["clipPath", "clip-path"],
  ["clipRule", "clip-rule"],
  ["colorInterpolation", "color-interpolation"],
  ["colorInterpolationFilters", "color-interpolation-filters"],
  ["colorProfile", "color-profile"],
  ["colorRendering", "color-rendering"],
  ["dominantBaseline", "dominant-baseline"],
  ["enableBackground", "enable-background"],
  ["fillOpacity", "fill-opacity"],
  ["fillRule", "fill-rule"],
  ["floodColor", "flood-color"],
  ["floodOpacity", "flood-opacity"],
  ["fontFamily", "font-family"],
  ["fontSize", "font-size"],
  ["fontSizeAdjust", "font-size-adjust"],
  ["fontStretch", "font-stretch"],
  ["fontStyle", "font-style"],
  ["fontVariant", "font-variant"],
  ["fontWeight", "font-weight"],
  ["glyphName", "glyph-name"],
  ["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
  ["glyphOrientationVertical", "glyph-orientation-vertical"],
  ["horizAdvX", "horiz-adv-x"],
  ["horizOriginX", "horiz-origin-x"],
  ["imageRendering", "image-rendering"],
  ["letterSpacing", "letter-spacing"],
  ["lightingColor", "lighting-color"],
  ["markerEnd", "marker-end"],
  ["markerMid", "marker-mid"],
  ["markerStart", "marker-start"],
  ["maskType", "mask-type"],
  ["overlinePosition", "overline-position"],
  ["overlineThickness", "overline-thickness"],
  ["paintOrder", "paint-order"],
  ["panose-1", "panose-1"],
  ["pointerEvents", "pointer-events"],
  ["renderingIntent", "rendering-intent"],
  ["shapeRendering", "shape-rendering"],
  ["stopColor", "stop-color"],
  ["stopOpacity", "stop-opacity"],
  ["strikethroughPosition", "strikethrough-position"],
  ["strikethroughThickness", "strikethrough-thickness"],
  ["strokeDasharray", "stroke-dasharray"],
  ["strokeDashoffset", "stroke-dashoffset"],
  ["strokeLinecap", "stroke-linecap"],
  ["strokeLinejoin", "stroke-linejoin"],
  ["strokeMiterlimit", "stroke-miterlimit"],
  ["strokeOpacity", "stroke-opacity"],
  ["strokeWidth", "stroke-width"],
  ["textAnchor", "text-anchor"],
  ["textDecoration", "text-decoration"],
  ["textRendering", "text-rendering"],
  ["transformOrigin", "transform-origin"],
  ["underlinePosition", "underline-position"],
  ["underlineThickness", "underline-thickness"],
  ["unicodeBidi", "unicode-bidi"],
  ["unicodeRange", "unicode-range"],
  ["unitsPerEm", "units-per-em"],
  ["vAlphabetic", "v-alphabetic"],
  ["vHanging", "v-hanging"],
  ["vIdeographic", "v-ideographic"],
  ["vMathematical", "v-mathematical"],
  ["vectorEffect", "vector-effect"],
  ["vertAdvY", "vert-adv-y"],
  ["vertOriginX", "vert-origin-x"],
  ["vertOriginY", "vert-origin-y"],
  ["wordSpacing", "word-spacing"],
  ["writingMode", "writing-mode"],
  ["xmlnsXlink", "xmlns:xlink"],
  ["xHeight", "x-height"]
]), Yg = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
function ii(e) {
  return Yg.test("" + e) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : e;
}
function al() {
}
var Nu = null;
function Oo(e) {
  return e = e.target || e.srcElement || window, e.correspondingUseElement && (e = e.correspondingUseElement), e.nodeType === 3 ? e.parentNode : e;
}
var Zn = null, na = null;
function $d(e) {
  var t = Ta(e);
  if (t && (e = t.stateNode)) {
    var l = e[yt] || null;
    e: switch (e = t.stateNode, t.type) {
      case "input":
        if (ju(
          e,
          l.value,
          l.defaultValue,
          l.defaultValue,
          l.checked,
          l.defaultChecked,
          l.type,
          l.name
        ), t = l.name, l.type === "radio" && t != null) {
          for (l = e; l.parentNode; ) l = l.parentNode;
          for (l = l.querySelectorAll(
            'input[name="' + Dt(
              "" + t
            ) + '"][type="radio"]'
          ), t = 0; t < l.length; t++) {
            var n = l[t];
            if (n !== e && n.form === e.form) {
              var a = n[yt] || null;
              if (!a) throw Error(A(90));
              ju(
                n,
                a.value,
                a.defaultValue,
                a.defaultValue,
                a.checked,
                a.defaultChecked,
                a.type,
                a.name
              );
            }
          }
          for (t = 0; t < l.length; t++)
            n = l[t], n.form === e.form && ih(n);
        }
        break e;
      case "textarea":
        uh(e, l.value, l.defaultValue);
        break e;
      case "select":
        t = l.value, t != null && la(e, !!l.multiple, t, !1);
    }
  }
}
var Rc = !1;
function rh(e, t, l) {
  if (Rc) return e(t, l);
  Rc = !0;
  try {
    var n = e(t);
    return n;
  } finally {
    if (Rc = !1, (Zn !== null || na !== null) && (bc(), Zn && (t = Zn, e = na, na = Zn = null, $d(t), e)))
      for (t = 0; t < e.length; t++) $d(e[t]);
  }
}
function ds(e, t) {
  var l = e.stateNode;
  if (l === null) return null;
  var n = l[yt] || null;
  if (n === null) return null;
  l = n[t];
  e: switch (t) {
    case "onClick":
    case "onClickCapture":
    case "onDoubleClick":
    case "onDoubleClickCapture":
    case "onMouseDown":
    case "onMouseDownCapture":
    case "onMouseMove":
    case "onMouseMoveCapture":
    case "onMouseUp":
    case "onMouseUpCapture":
    case "onMouseEnter":
      (n = !n.disabled) || (e = e.type, n = !(e === "button" || e === "input" || e === "select" || e === "textarea")), e = !n;
      break e;
    default:
      e = !1;
  }
  if (e) return null;
  if (l && typeof l != "function")
    throw Error(
      A(231, t, typeof l)
    );
  return l;
}
var jl = !(typeof window > "u" || typeof window.document > "u" || typeof window.document.createElement > "u"), _u = !1;
if (jl)
  try {
    var La = {};
    Object.defineProperty(La, "passive", {
      get: function() {
        _u = !0;
      }
    }), window.addEventListener("test", La, La), window.removeEventListener("test", La, La);
  } catch {
    _u = !1;
  }
var Hl = null, Ro = null, ci = null;
function fh() {
  if (ci) return ci;
  var e, t = Ro, l = t.length, n, a = "value" in Hl ? Hl.value : Hl.textContent, s = a.length;
  for (e = 0; e < l && t[e] === a[e]; e++) ;
  var c = l - e;
  for (n = 1; n <= c && t[l - n] === a[s - n]; n++) ;
  return ci = a.slice(e, 1 < n ? 1 - n : void 0);
}
function ui(e) {
  var t = e.keyCode;
  return "charCode" in e ? (e = e.charCode, e === 0 && t === 13 && (e = 13)) : e = t, e === 10 && (e = 13), 32 <= e || e === 13 ? e : 0;
}
function Ys() {
  return !0;
}
function Jd() {
  return !1;
}
function rt(e) {
  function t(l, n, a, s, c) {
    this._reactName = l, this._targetInst = a, this.type = n, this.nativeEvent = s, this.target = c, this.currentTarget = null;
    for (var u in e)
      e.hasOwnProperty(u) && (l = e[u], this[u] = l ? l(s) : s[u]);
    return this.isDefaultPrevented = (s.defaultPrevented != null ? s.defaultPrevented : s.returnValue === !1) ? Ys : Jd, this.isPropagationStopped = Jd, this;
  }
  return Se(t.prototype, {
    preventDefault: function() {
      this.defaultPrevented = !0;
      var l = this.nativeEvent;
      l && (l.preventDefault ? l.preventDefault() : typeof l.returnValue != "unknown" && (l.returnValue = !1), this.isDefaultPrevented = Ys);
    },
    stopPropagation: function() {
      var l = this.nativeEvent;
      l && (l.stopPropagation ? l.stopPropagation() : typeof l.cancelBubble != "unknown" && (l.cancelBubble = !0), this.isPropagationStopped = Ys);
    },
    persist: function() {
    },
    isPersistent: Ys
  }), t;
}
var cn = {
  eventPhase: 0,
  bubbles: 0,
  cancelable: 0,
  timeStamp: function(e) {
    return e.timeStamp || Date.now();
  },
  defaultPrevented: 0,
  isTrusted: 0
}, cc = rt(cn), Ms = Se({}, cn, { view: 0, detail: 0 }), Xg = rt(Ms), Ac, kc, Ba, uc = Se({}, Ms, {
  screenX: 0,
  screenY: 0,
  clientX: 0,
  clientY: 0,
  pageX: 0,
  pageY: 0,
  ctrlKey: 0,
  shiftKey: 0,
  altKey: 0,
  metaKey: 0,
  getModifierState: Ao,
  button: 0,
  buttons: 0,
  relatedTarget: function(e) {
    return e.relatedTarget === void 0 ? e.fromElement === e.srcElement ? e.toElement : e.fromElement : e.relatedTarget;
  },
  movementX: function(e) {
    return "movementX" in e ? e.movementX : (e !== Ba && (Ba && e.type === "mousemove" ? (Ac = e.screenX - Ba.screenX, kc = e.screenY - Ba.screenY) : kc = Ac = 0, Ba = e), Ac);
  },
  movementY: function(e) {
    return "movementY" in e ? e.movementY : kc;
  }
}), Fd = rt(uc), Qg = Se({}, uc, { dataTransfer: 0 }), Zg = rt(Qg), Kg = Se({}, Ms, { relatedTarget: 0 }), Dc = rt(Kg), $g = Se({}, cn, {
  animationName: 0,
  elapsedTime: 0,
  pseudoElement: 0
}), Jg = rt($g), Fg = Se({}, cn, {
  clipboardData: function(e) {
    return "clipboardData" in e ? e.clipboardData : window.clipboardData;
  }
}), Wg = rt(Fg), Ig = Se({}, cn, { data: 0 }), Wd = rt(Ig), Pg = {
  Esc: "Escape",
  Spacebar: " ",
  Left: "ArrowLeft",
  Up: "ArrowUp",
  Right: "ArrowRight",
  Down: "ArrowDown",
  Del: "Delete",
  Win: "OS",
  Menu: "ContextMenu",
  Apps: "ContextMenu",
  Scroll: "ScrollLock",
  MozPrintableKey: "Unidentified"
}, ev = {
  8: "Backspace",
  9: "Tab",
  12: "Clear",
  13: "Enter",
  16: "Shift",
  17: "Control",
  18: "Alt",
  19: "Pause",
  20: "CapsLock",
  27: "Escape",
  32: " ",
  33: "PageUp",
  34: "PageDown",
  35: "End",
  36: "Home",
  37: "ArrowLeft",
  38: "ArrowUp",
  39: "ArrowRight",
  40: "ArrowDown",
  45: "Insert",
  46: "Delete",
  112: "F1",
  113: "F2",
  114: "F3",
  115: "F4",
  116: "F5",
  117: "F6",
  118: "F7",
  119: "F8",
  120: "F9",
  121: "F10",
  122: "F11",
  123: "F12",
  144: "NumLock",
  145: "ScrollLock",
  224: "Meta"
}, tv = {
  Alt: "altKey",
  Control: "ctrlKey",
  Meta: "metaKey",
  Shift: "shiftKey"
};
function lv(e) {
  var t = this.nativeEvent;
  return t.getModifierState ? t.getModifierState(e) : (e = tv[e]) ? !!t[e] : !1;
}
function Ao() {
  return lv;
}
var nv = Se({}, Ms, {
  key: function(e) {
    if (e.key) {
      var t = Pg[e.key] || e.key;
      if (t !== "Unidentified") return t;
    }
    return e.type === "keypress" ? (e = ui(e), e === 13 ? "Enter" : String.fromCharCode(e)) : e.type === "keydown" || e.type === "keyup" ? ev[e.keyCode] || "Unidentified" : "";
  },
  code: 0,
  location: 0,
  ctrlKey: 0,
  shiftKey: 0,
  altKey: 0,
  metaKey: 0,
  repeat: 0,
  locale: 0,
  getModifierState: Ao,
  charCode: function(e) {
    return e.type === "keypress" ? ui(e) : 0;
  },
  keyCode: function(e) {
    return e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
  },
  which: function(e) {
    return e.type === "keypress" ? ui(e) : e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
  }
}), av = rt(nv), sv = Se({}, uc, {
  pointerId: 0,
  width: 0,
  height: 0,
  pressure: 0,
  tangentialPressure: 0,
  tiltX: 0,
  tiltY: 0,
  twist: 0,
  pointerType: 0,
  isPrimary: 0
}), Id = rt(sv), iv = Se({}, cn, { submitter: 0 }), cv = rt(iv), uv = Se({}, Ms, {
  touches: 0,
  targetTouches: 0,
  changedTouches: 0,
  altKey: 0,
  metaKey: 0,
  ctrlKey: 0,
  shiftKey: 0,
  getModifierState: Ao
}), ov = rt(uv), dv = Se({}, cn, {
  propertyName: 0,
  elapsedTime: 0,
  pseudoElement: 0
}), rv = rt(dv), fv = Se({}, uc, {
  deltaX: function(e) {
    return "deltaX" in e ? e.deltaX : "wheelDeltaX" in e ? -e.wheelDeltaX : 0;
  },
  deltaY: function(e) {
    return "deltaY" in e ? e.deltaY : "wheelDeltaY" in e ? -e.wheelDeltaY : "wheelDelta" in e ? -e.wheelDelta : 0;
  },
  deltaZ: 0,
  deltaMode: 0
}), hv = rt(fv), mv = Se({}, cn, {
  newState: 0,
  oldState: 0,
  source: 0
}), pv = rt(mv), gv = [9, 13, 27, 32], ko = jl && "CompositionEvent" in window, Fa = null;
jl && "documentMode" in document && (Fa = document.documentMode);
var vv = jl && "TextEvent" in window && !Fa, hh = jl && (!ko || Fa && 8 < Fa && 11 >= Fa), Pd = " ", er = !1;
function mh(e, t) {
  switch (e) {
    case "keyup":
      return gv.indexOf(t.keyCode) !== -1;
    case "keydown":
      return t.keyCode !== 229;
    case "keypress":
    case "mousedown":
    case "focusout":
      return !0;
    default:
      return !1;
  }
}
function ph(e) {
  return e = e.detail, typeof e == "object" && "data" in e ? e.data : null;
}
var Kn = !1;
function yv(e, t) {
  switch (e) {
    case "compositionend":
      return ph(t);
    case "keypress":
      return t.which !== 32 ? null : (er = !0, Pd);
    case "textInput":
      return e = t.data, e === Pd && er ? null : e;
    default:
      return null;
  }
}
function xv(e, t) {
  if (Kn)
    return e === "compositionend" || !ko && mh(e, t) ? (e = fh(), ci = Ro = Hl = null, Kn = !1, e) : null;
  switch (e) {
    case "paste":
      return null;
    case "keypress":
      if (!(t.ctrlKey || t.altKey || t.metaKey) || t.ctrlKey && t.altKey) {
        if (t.char && 1 < t.char.length)
          return t.char;
        if (t.which) return String.fromCharCode(t.which);
      }
      return null;
    case "compositionend":
      return hh && t.locale !== "ko" ? null : t.data;
    default:
      return null;
  }
}
var bv = {
  color: !0,
  date: !0,
  datetime: !0,
  "datetime-local": !0,
  email: !0,
  month: !0,
  number: !0,
  password: !0,
  range: !0,
  search: !0,
  tel: !0,
  text: !0,
  time: !0,
  url: !0,
  week: !0
};
function tr(e) {
  var t = e && e.nodeName && e.nodeName.toLowerCase();
  return t === "input" ? !!bv[e.type] : t === "textarea";
}
function gh(e, t, l, n) {
  Zn ? na ? na.push(n) : na = [n] : Zn = n, t = Fi(t, "onChange"), 0 < t.length && (l = new cc(
    "onChange",
    "change",
    null,
    l,
    n
  ), e.push({ event: l, listeners: t }));
}
var Wa = null, rs = null;
function Sv(e) {
  rp(e, 0);
}
function oc(e) {
  var t = Za(e);
  if (ih(t)) return e;
}
function lr(e, t) {
  if (e === "change") return t;
}
var vh = !1;
if (jl) {
  var Uc;
  if (jl) {
    var Lc = "oninput" in document;
    if (!Lc) {
      var nr = document.createElement("div");
      nr.setAttribute("oninput", "return;"), Lc = typeof nr.oninput == "function";
    }
    Uc = Lc;
  } else Uc = !1;
  vh = Uc && (!document.documentMode || 9 < document.documentMode);
}
function ar() {
  Wa && (Wa.detachEvent("onpropertychange", yh), rs = Wa = null);
}
function yh(e) {
  if (e.propertyName === "value" && oc(rs)) {
    var t = [];
    gh(
      t,
      rs,
      e,
      Oo(e)
    ), rh(Sv, t);
  }
}
function jv(e, t, l) {
  e === "focusin" ? (ar(), Wa = t, rs = l, Wa.attachEvent("onpropertychange", yh)) : e === "focusout" && ar();
}
function Nv(e) {
  if (e === "selectionchange" || e === "keyup" || e === "keydown")
    return oc(rs);
}
function _v(e, t) {
  if (e === "click") return oc(t);
}
function wv(e, t) {
  if (e === "input" || e === "change")
    return oc(t);
}
function zv(e, t) {
  return e === t && (e !== 0 || 1 / e === 1 / t) || e !== e && t !== t;
}
var Et = typeof Object.is == "function" ? Object.is : zv;
function fs(e, t) {
  if (Et(e, t)) return !0;
  if (typeof e != "object" || e === null || typeof t != "object" || t === null)
    return !1;
  var l = Object.keys(e), n = Object.keys(t);
  if (l.length !== n.length) return !1;
  for (n = 0; n < l.length; n++) {
    var a = l[n];
    if (!bu.call(t, a) || !Et(e[a], t[a]))
      return !1;
  }
  return !0;
}
function wu(e) {
  if (e = e || (typeof document < "u" ? document : void 0), typeof e > "u") return null;
  try {
    return e.activeElement || e.body;
  } catch {
    return e.body;
  }
}
function sr(e) {
  for (; e && e.firstChild; ) e = e.firstChild;
  return e;
}
function ir(e, t) {
  var l = sr(e);
  e = 0;
  for (var n; l; ) {
    if (l.nodeType === 3) {
      if (n = e + l.textContent.length, e <= t && n >= t)
        return { node: l, offset: t - e };
      e = n;
    }
    e: {
      for (; l; ) {
        if (l.nextSibling) {
          l = l.nextSibling;
          break e;
        }
        l = l.parentNode;
      }
      l = void 0;
    }
    l = sr(l);
  }
}
function xh(e, t) {
  return e && t ? e === t ? !0 : e && e.nodeType === 3 ? !1 : t && t.nodeType === 3 ? xh(e, t.parentNode) : "contains" in e ? e.contains(t) : e.compareDocumentPosition ? !!(e.compareDocumentPosition(t) & 16) : !1 : !1;
}
function bh(e) {
  e = e != null && e.ownerDocument != null && e.ownerDocument.defaultView != null ? e.ownerDocument.defaultView : window;
  for (var t = wu(e.document); t instanceof e.HTMLIFrameElement; ) {
    try {
      var l = typeof t.contentWindow.location.href == "string";
    } catch {
      l = !1;
    }
    if (l) e = t.contentWindow;
    else break;
    t = wu(e.document);
  }
  return t;
}
function Do(e) {
  var t = e && e.nodeName && e.nodeName.toLowerCase();
  return t && (t === "input" && (e.type === "text" || e.type === "search" || e.type === "tel" || e.type === "url" || e.type === "password") || t === "textarea" || e.contentEditable === "true");
}
var Cv = jl && "documentMode" in document && 11 >= document.documentMode, $n = null, zu = null, Ia = null, Cu = !1;
function cr(e, t, l) {
  var n = l.window === l ? l.document : l.nodeType === 9 ? l : l.ownerDocument;
  Cu || $n == null || $n !== wu(n) || (n = $n, "selectionStart" in n && Do(n) ? n = { start: n.selectionStart, end: n.selectionEnd } : (n = (n.ownerDocument && n.ownerDocument.defaultView || window).getSelection(), n = {
    anchorNode: n.anchorNode,
    anchorOffset: n.anchorOffset,
    focusNode: n.focusNode,
    focusOffset: n.focusOffset
  }), Ia && fs(Ia, n) || (Ia = n, n = Fi(zu, "onSelect"), 0 < n.length && (t = new cc(
    "onSelect",
    "select",
    null,
    t,
    l
  ), e.push({ event: t, listeners: n }), t.target = $n)));
}
function dn(e, t) {
  var l = {};
  return l[e.toLowerCase()] = t.toLowerCase(), l["Webkit" + e] = "webkit" + t, l["Moz" + e] = "moz" + t, l;
}
var Jn = {
  animationend: dn("Animation", "AnimationEnd"),
  animationiteration: dn("Animation", "AnimationIteration"),
  animationstart: dn("Animation", "AnimationStart"),
  transitionrun: dn("Transition", "TransitionRun"),
  transitionstart: dn("Transition", "TransitionStart"),
  transitioncancel: dn("Transition", "TransitionCancel"),
  transitionend: dn("Transition", "TransitionEnd")
}, Bc = {}, Sh = {};
jl && (Sh = document.createElement("div").style, "AnimationEvent" in window || (delete Jn.animationend.animation, delete Jn.animationiteration.animation, delete Jn.animationstart.animation), "TransitionEvent" in window || delete Jn.transitionend.transition);
function An(e) {
  if (Bc[e]) return Bc[e];
  if (!Jn[e]) return e;
  var t = Jn[e], l;
  for (l in t)
    if (t.hasOwnProperty(l) && l in Sh)
      return Bc[e] = t[l];
  return e;
}
var jh = An("animationend"), Nh = An("animationiteration"), _h = An("animationstart"), Tv = An("transitionrun"), Ev = An("transitionstart"), Mv = An("transitioncancel"), wh = An("transitionend"), zh = /* @__PURE__ */ new Map(), Tu = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(
  " "
);
Tu.push("scrollEnd");
function $t(e, t) {
  zh.set(e, t), Rn(t, [e]);
}
var Ov = 0;
function Nl(e, t) {
  if (e.name != null && e.name !== "auto") return e.name;
  if (t.autoName !== null) return t.autoName;
  e = Kt.identifierPrefix;
  var l = Ov++;
  return e = "_" + e + "t_" + l.toString(32) + "_", t.autoName = e;
}
function ur(e) {
  if (e == null || typeof e == "string")
    return e;
  var t = null, l = da;
  if (l !== null)
    for (var n = 0; n < l.length; n++) {
      var a = e[l[n]];
      if (a != null) {
        if (a === "none") return "none";
        t = t == null ? a : t + (" " + a);
      }
    }
  return t ?? e.default;
}
function El(e, t) {
  return e = ur(e), t = ur(t), t == null ? e === "auto" ? null : e : t === "auto" ? null : t;
}
var Ei = typeof reportError == "function" ? reportError : function(e) {
  if (typeof window == "object" && typeof window.ErrorEvent == "function") {
    var t = new window.ErrorEvent("error", {
      bubbles: !0,
      cancelable: !0,
      message: typeof e == "object" && e !== null && typeof e.message == "string" ? String(e.message) : String(e),
      error: e
    });
    if (!window.dispatchEvent(t)) return;
  } else if (typeof process == "object" && typeof process.emit == "function") {
    process.emit("uncaughtException", e);
    return;
  }
  console.error(e);
}, Rt = [], Fn = 0, Uo = 0;
function dc() {
  for (var e = Fn, t = Uo = Fn = 0; t < e; ) {
    var l = Rt[t];
    Rt[t++] = null;
    var n = Rt[t];
    Rt[t++] = null;
    var a = Rt[t];
    Rt[t++] = null;
    var s = Rt[t];
    if (Rt[t++] = null, n !== null && a !== null) {
      var c = n.pending;
      c === null ? a.next = a : (a.next = c.next, c.next = a), n.pending = a;
    }
    s !== 0 && Ch(l, a, s);
  }
}
function rc(e, t, l, n) {
  Rt[Fn++] = e, Rt[Fn++] = t, Rt[Fn++] = l, Rt[Fn++] = n, Uo |= n, e.lanes |= n, e = e.alternate, e !== null && (e.lanes |= n);
}
function Lo(e, t, l, n) {
  return rc(e, t, l, n), Mi(e);
}
function kn(e, t) {
  return rc(e, null, null, t), Mi(e);
}
function Ch(e, t, l) {
  e.lanes |= l;
  var n = e.alternate;
  n !== null && (n.lanes |= l);
  for (var a = !1, s = e.return; s !== null; )
    s.childLanes |= l, n = s.alternate, n !== null && (n.childLanes |= l), s.tag === 22 && (e = s.stateNode, e === null || e._visibility & 1 || (a = !0)), e = s, s = s.return;
  return e.tag === 3 ? (s = e.stateNode, a && t !== null && (a = 31 - Ct(l), e = s.hiddenUpdates, n = e[a], n === null ? e[a] = [t] : n.push(t), t.lane = l | 536870912), s) : null;
}
function Mi(e) {
  if (50 < us)
    throw us = 0, yi = null, Error(A(185));
  for (var t = e.return; t !== null; )
    e = t, t = e.return;
  return e.tag === 3 ? e.stateNode : null;
}
var Wn = {};
function Rv(e, t, l, n) {
  this.tag = e, this.key = l, this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null, this.index = 0, this.refCleanup = this.ref = null, this.pendingProps = t, this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null, this.mode = n, this.subtreeFlags = this.flags = 0, this.deletions = null, this.childLanes = this.lanes = 0, this.alternate = null;
}
function pt(e, t, l, n) {
  return new Rv(e, t, l, n);
}
function Bo(e) {
  return e = e.prototype, !(!e || !e.isReactComponent);
}
function xl(e, t) {
  var l = e.alternate;
  return l === null ? (l = pt(
    e.tag,
    t,
    e.key,
    e.mode
  ), l.elementType = e.elementType, l.type = e.type, l.stateNode = e.stateNode, l.alternate = e, e.alternate = l) : (l.pendingProps = t, l.type = e.type, l.flags = 0, l.subtreeFlags = 0, l.deletions = null), l.flags = e.flags & 1206910976, l.childLanes = e.childLanes, l.lanes = e.lanes, l.child = e.child, l.memoizedProps = e.memoizedProps, l.memoizedState = e.memoizedState, l.updateQueue = e.updateQueue, t = e.dependencies, l.dependencies = t === null ? null : { lanes: t.lanes, firstContext: t.firstContext }, l.sibling = e.sibling, l.index = e.index, l.ref = e.ref, l.refCleanup = e.refCleanup, l;
}
function Th(e, t) {
  e.flags &= 1206910978;
  var l = e.alternate;
  return l === null ? (e.childLanes = 0, e.lanes = t, e.child = null, e.subtreeFlags = 0, e.memoizedProps = null, e.memoizedState = null, e.updateQueue = null, e.dependencies = null, e.stateNode = null) : (e.childLanes = l.childLanes, e.lanes = l.lanes, e.child = l.child, e.subtreeFlags = 0, e.deletions = null, e.memoizedProps = l.memoizedProps, e.memoizedState = l.memoizedState, e.updateQueue = l.updateQueue, e.type = l.type, t = l.dependencies, e.dependencies = t === null ? null : {
    lanes: t.lanes,
    firstContext: t.firstContext
  }), e;
}
function oi(e, t, l, n, a, s) {
  var c = 0;
  if (n = e, typeof n == "function") Bo(n) && (c = 1);
  else if (typeof n == "string")
    c = iy(
      e,
      l,
      cl.current
    ) ? 26 : e === "html" || e === "head" || e === "body" ? 27 : 5;
  else
    e: switch (n) {
      case pu:
        return e = pt(31, l, t, a), e.elementType = pu, e.lanes = s, e;
      case Xn:
        return xn(l.children, a, s, t);
      case Qf:
        c = 8, a |= 24;
        break;
      case fu:
        return e = pt(12, l, t, a | 2), e.elementType = fu, e.lanes = s, e;
      case hu:
        return e = pt(13, l, t, a), e.elementType = hu, e.lanes = s, e;
      case mu:
        return e = pt(19, l, t, a), e.elementType = mu, e.lanes = s, e;
      case xg:
      case gu:
        return e = a | 32, e = pt(30, l, t, e), e.elementType = gu, e.lanes = s, e.stateNode = {
          autoName: null,
          paired: null,
          clones: null,
          ref: null
        }, e;
      default:
        if (typeof n == "object" && n !== null)
          switch (n.$$typeof) {
            case nl:
              c = 10;
              break e;
            case Zf:
              c = 9;
              break e;
            case wo:
              c = 11;
              break e;
            case zo:
              c = 14;
              break e;
            case Dl:
              c = 16, n = null;
              break e;
          }
        c = 29, l = Error(
          A(130, e === null ? "null" : typeof e, "")
        ), n = null;
    }
  return t = pt(c, l, t, a), t.elementType = e, t.type = n, t.lanes = s, t;
}
function xn(e, t, l, n) {
  return e = pt(7, e, n, t), e.lanes = l, e;
}
function Hc(e, t, l) {
  return e = pt(6, e, null, t), e.lanes = l, e;
}
function Eh(e) {
  var t = pt(18, null, null, 0);
  return t.stateNode = e, t;
}
function qc(e, t, l) {
  return t = pt(
    4,
    e.children !== null ? e.children : [],
    e.key,
    t
  ), t.lanes = l, t.stateNode = {
    containerInfo: e.containerInfo,
    pendingChildren: null,
    implementation: e.implementation
  }, t;
}
var or = /* @__PURE__ */ new WeakMap();
function Ut(e, t) {
  if (typeof e == "object" && e !== null) {
    var l = or.get(e);
    return l !== void 0 ? l : (t = {
      value: e,
      source: t,
      stack: qd(t)
    }, or.set(e, t), t);
  }
  return {
    value: e,
    source: t,
    stack: qd(t)
  };
}
var In = [], Pn = 0, Oi = null, hs = 0, At = [], kt = 0, tn = null, sl = 1, il = "";
function vl(e, t) {
  In[Pn++] = hs, In[Pn++] = Oi, Oi = e, hs = t;
}
function Mh(e, t, l) {
  At[kt++] = sl, At[kt++] = il, At[kt++] = tn, tn = e;
  var n = sl;
  e = il;
  var a = 32 - Ct(n) - 1;
  n &= ~(1 << a), l += 1;
  var s = 32 - Ct(t) + a;
  if (30 < s) {
    var c = a - a % 5;
    s = (n & (1 << c) - 1).toString(32), n >>= c, a -= c, sl = 1 << 32 - Ct(t) + a | l << a | n, il = s + e;
  } else
    sl = 1 << s | l << a | n, il = e;
}
function fc(e) {
  e.return !== null && (vl(e, 1), Mh(e, 1, 0));
}
function Ho(e) {
  for (; e === Oi; )
    Oi = In[--Pn], In[Pn] = null, hs = In[--Pn], In[Pn] = null;
  for (; e === tn; )
    tn = At[--kt], At[kt] = null, il = At[--kt], At[kt] = null, sl = At[--kt], At[kt] = null;
}
function Oh(e, t) {
  At[kt++] = sl, At[kt++] = il, At[kt++] = tn, sl = t.id, il = t.overflow, tn = e;
}
var $e = null, Ne = null, se = !1, Zl = null, Lt = !1, Eu = Error(A(519));
function ln(e) {
  var t = Error(
    A(
      418,
      1 < arguments.length && arguments[1] !== void 0 && arguments[1] ? "text" : "HTML",
      ""
    )
  );
  throw ms(Ut(t, e)), Eu;
}
function dr(e) {
  var t = e.stateNode, l = e.type, n = e.memoizedProps;
  switch (t[Fe] = e, t[yt] = n, l) {
    case "dialog":
      ce("cancel", t), ce("close", t);
      break;
    case "iframe":
    case "object":
    case "embed":
      ce("load", t);
      break;
    case "video":
    case "audio":
      for (l = 0; l < ys.length; l++)
        ce(ys[l], t);
      break;
    case "source":
      ce("error", t);
      break;
    case "img":
    case "image":
    case "link":
      ce("error", t), ce("load", t);
      break;
    case "details":
      ce("toggle", t);
      break;
    case "input":
      ce("invalid", t), ch(
        t,
        n.value,
        n.defaultValue,
        n.checked,
        n.defaultChecked,
        n.type,
        n.name,
        !0
      );
      break;
    case "select":
      ce("invalid", t);
      break;
    case "textarea":
      ce("invalid", t), oh(t, n.value, n.defaultValue, n.children);
  }
  l = n.children, typeof l != "string" && typeof l != "number" && typeof l != "bigint" || t.textContent === "" + l || n.suppressHydrationWarning === !0 || hp(t.textContent, l) ? (n.popover != null && (ce("beforetoggle", t), ce("toggle", t)), n.onScroll != null && ce("scroll", t), n.onScrollEnd != null && ce("scrollend", t), n.onClick != null && (t.onclick = al), t = !0) : t = !1, t || ln(e, !0);
}
function Ri(e) {
  for ($e = e.return; $e; )
    switch ($e.tag) {
      case 5:
      case 31:
      case 13:
        Lt = !1;
        return;
      case 27:
      case 3:
        Lt = !0;
        return;
      default:
        $e = $e.return;
    }
}
function Un(e) {
  if (e !== $e) return !1;
  if (!se) return Ri(e), se = !0, !1;
  var t = e.tag, l;
  if ((l = t !== 3 && t !== 27) && ((l = t === 5) && (l = e.type, l = !(l !== "form" && l !== "button") || mo(e.type, e.memoizedProps)), l = !l), l && Ne && ln(e), Ri(e), t === 13) {
    if (e = e.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(A(317));
    Ne = af(e);
  } else if (t === 31) {
    if (e = e.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(A(317));
    Ne = af(e);
  } else
    t === 27 ? (t = Ne, un(e.type) ? (e = yo, yo = null, Ne = e) : Ne = t) : Ne = $e ? Bt(e.stateNode.nextSibling) : null;
  return !0;
}
function Nn() {
  Ne = $e = null, se = !1;
}
function Gc() {
  var e = Zl;
  return e !== null && (ht === null ? ht = e : ht.push.apply(
    ht,
    e
  ), Zl = null), e;
}
function ms(e) {
  Zl === null ? Zl = [e] : Zl.push(e);
}
var Mu = rl(null), Dn = null, yl = null;
function ql(e, t, l) {
  _e(Mu, t._currentValue), t._currentValue = l;
}
function bl(e) {
  e._currentValue = Mu.current, Ie(Mu);
}
function di(e, t, l) {
  for (; e !== null; ) {
    var n = e.alternate;
    if ((e.childLanes & t) !== t ? (e.childLanes |= t, n !== null && (n.childLanes |= t)) : n !== null && (n.childLanes & t) !== t && (n.childLanes |= t), e === l) break;
    e = e.return;
  }
}
function Ou(e, t, l, n) {
  var a = e.child;
  for (a !== null && (a.return = e); a !== null; ) {
    var s = a.dependencies;
    if (s !== null) {
      var c = a.child;
      s = s.firstContext;
      e: for (; s !== null; ) {
        var u = s;
        s = a;
        for (var o = 0; o < t.length; o++)
          if (u.context === t[o]) {
            s.lanes |= l, u = s.alternate, u !== null && (u.lanes |= l), di(
              s.return,
              l,
              e
            ), n || (c = null);
            break e;
          }
        s = u.next;
      }
    } else if (a.tag === 18) {
      if (c = a.return, c === null) throw Error(A(341));
      c.lanes |= l, s = c.alternate, s !== null && (s.lanes |= l), di(c, l, e), c = null;
    } else
      a.tag === 13 && a.memoizedState !== null && a.memoizedState.dehydrated === null ? (a.lanes |= l, c = a.alternate, c !== null && (c.lanes |= l), di(
        a.return,
        l,
        e
      ), c = a.child, c = c !== null ? c.sibling : null) : c = a.child;
    if (c !== null) c.return = a;
    else
      for (c = a; c !== null; ) {
        if (c === e) {
          c = null;
          break;
        }
        if (a = c.sibling, a !== null) {
          a.return = c.return, c = a;
          break;
        }
        c = c.return;
      }
    a = c;
  }
}
function _n(e, t, l, n) {
  e = null;
  for (var a = t, s = !1; a !== null; ) {
    if (!s) {
      if (a.flags & 524288) s = !0;
      else if (a.flags & 262144) break;
    }
    if (a.tag === 10) {
      var c = a.alternate;
      if (c === null) throw Error(A(387));
      if (c = c.memoizedProps, c !== null) {
        var u = a.type;
        Et(a.pendingProps.value, c.value) || (e !== null ? e.push(u) : e = [u]);
      }
    } else if (a === _i.current) {
      if (c = a.alternate, c === null) throw Error(A(387));
      c.memoizedState.memoizedState !== a.memoizedState.memoizedState && (e !== null ? e.push(Sa) : e = [Sa]);
    }
    a = a.return;
  }
  return e !== null && Ou(
    t,
    e,
    l,
    n
  ), t.flags |= 262144, e !== null;
}
function Ai(e) {
  for (e = e.firstContext; e !== null; ) {
    if (!Et(
      e.context._currentValue,
      e.memoizedValue
    ))
      return !0;
    e = e.next;
  }
  return !1;
}
function wn(e) {
  Dn = e, yl = null, e = e.dependencies, e !== null && (e.firstContext = null);
}
function We(e) {
  return Rh(Dn, e);
}
function Xs(e, t) {
  return Dn === null && wn(e), Rh(e, t);
}
function Rh(e, t) {
  var l = t._currentValue;
  if (t = { context: t, memoizedValue: l, next: null }, yl === null) {
    if (e === null) throw Error(A(308));
    yl = t, e.dependencies = { lanes: 0, firstContext: t }, e.flags |= 524288;
  } else yl = yl.next = t;
  return l;
}
var Av = typeof AbortController < "u" ? AbortController : function() {
  var e = [], t = this.signal = {
    aborted: !1,
    addEventListener: function(l, n) {
      e.push(n);
    }
  };
  this.abort = function() {
    t.aborted = !0, e.forEach(function(l) {
      return l();
    });
  };
}, kv = Xe.unstable_scheduleCallback, Dv = Xe.unstable_NormalPriority, He = {
  $$typeof: nl,
  Consumer: null,
  Provider: null,
  _currentValue: null,
  _currentValue2: null,
  _threadCount: 0
};
function qo() {
  return {
    controller: new Av(),
    data: /* @__PURE__ */ new Map(),
    refCount: 0
  };
}
function Os(e) {
  e.refCount--, e.refCount === 0 && kv(Dv, function() {
    e.controller.abort();
  });
}
function rr(e, t) {
  if (e.pendingLanes & 4194048) {
    var l = e.transitionTypes;
    for (l === null && (l = e.transitionTypes = []), e = 0; e < t.length; e++) {
      var n = t[e];
      l.indexOf(n) === -1 && l.push(n);
    }
  }
}
var Ka = null;
function Uv(e) {
  var t = e.transitionTypes;
  return e.transitionTypes = null, t;
}
var Pa = null, Ru = 0, zn = 0, aa = null;
function Lv(e, t) {
  if (Pa === null) {
    var l = Pa = [];
    Ru = 0, zn = md(), aa = {
      status: "pending",
      value: void 0,
      then: function(n) {
        l.push(n);
      }
    };
  }
  return Ru++, t.then(fr, fr), t;
}
function fr() {
  if (--Ru === 0 && (Ka = null, Pa !== null)) {
    aa !== null && (aa.status = "fulfilled");
    var e = Pa;
    Pa = null, zn = 0, aa = null;
    for (var t = 0; t < e.length; t++) (0, e[t])();
  }
}
function Bv(e, t) {
  var l = [], n = {
    status: "pending",
    value: null,
    reason: null,
    then: function(a) {
      l.push(a);
    }
  };
  return e.then(
    function() {
      n.status = "fulfilled", n.value = t;
      for (var a = 0; a < l.length; a++) (0, l[a])(t);
    },
    function(a) {
      for (n.status = "rejected", n.reason = a, a = 0; a < l.length; a++)
        (0, l[a])(void 0);
    }
  ), n;
}
var hr = P.S;
P.S = function(e, t) {
  if (Fm = wt(), typeof t == "object" && t !== null && typeof t.then == "function" && Lv(e, t), Ka !== null)
    for (var l = ya; l !== null; )
      rr(l, Ka), l = l.next;
  if (l = e.types, l !== null) {
    for (var n = ya; n !== null; )
      rr(n, l), n = n.next;
    if (zn !== 0) {
      n = Ka, n === null && (n = Ka = []);
      for (var a = 0; a < l.length; a++) {
        var s = l[a];
        n.indexOf(s) === -1 && n.push(s);
      }
    }
  }
  hr !== null && hr(e, t);
};
var bn = rl(null);
function Go() {
  var e = bn.current;
  return e !== null ? e : be.pooledCache;
}
function ri(e, t) {
  t === null ? _e(bn, bn.current) : _e(bn, t.pool);
}
function Ah() {
  var e = Go();
  return e === null ? null : { parent: He._currentValue, pool: e };
}
var Ea = Error(A(460)), Vo = Error(A(474)), hc = Error(A(542)), ki = { then: function() {
} };
function mr(e) {
  return e = e.status, e === "fulfilled" || e === "rejected";
}
function kh(e, t, l) {
  switch (l = e[l], l === void 0 ? e.push(t) : l !== t && (t.then(al, al), t = l), t.status) {
    case "fulfilled":
      return t.value;
    case "rejected":
      throw e = t.reason, gr(e), e === void 0 && !("reason" in t) ? Error(A(600)) : e;
    default:
      if (typeof t.status == "string") t.then(al, al);
      else {
        if (e = be, e !== null && 100 < e.shellSuspendCounter)
          throw Error(A(482));
        e = t, e.status = "pending", e.then(
          function(n) {
            if (t.status === "pending") {
              var a = t;
              a.status = "fulfilled", a.value = n;
            }
          },
          function(n) {
            if (t.status === "pending") {
              var a = t;
              a.status = "rejected", a.reason = n;
            }
          }
        );
      }
      switch (t.status) {
        case "fulfilled":
          return t.value;
        case "rejected":
          throw e = t.reason, gr(e), e;
      }
      throw Sn = t, Ea;
  }
}
function hn(e) {
  try {
    var t = e._init;
    return t(e._payload);
  } catch (l) {
    throw l !== null && typeof l == "object" && typeof l.then == "function" ? (Sn = l, Ea) : l;
  }
}
var Sn = null;
function pr() {
  if (Sn === null) throw Error(A(459));
  var e = Sn;
  return Sn = null, e;
}
function gr(e) {
  if (e === Ea || e === hc)
    throw Error(A(483));
}
var sa = null, ps = 0;
function Qs(e) {
  var t = ps;
  return ps += 1, sa === null && (sa = []), kh(sa, e, t);
}
function Rl(e, t) {
  t = t.props.ref, e.ref = t !== void 0 ? t : null;
}
function Zs(e, t) {
  throw t.$$typeof === yg ? Error(A(525)) : (e = Object.prototype.toString.call(t), Error(
    A(
      31,
      e === "[object Object]" ? "object with keys {" + Object.keys(t).join(", ") + "}" : e
    )
  ));
}
function Dh(e) {
  function t(x, m) {
    if (e) {
      var g = x.deletions;
      g === null ? (x.deletions = [m], x.flags |= 16) : g.push(m);
    }
  }
  function l(x, m) {
    if (!e) return null;
    for (; m !== null; )
      t(x, m), m = m.sibling;
    return null;
  }
  function n(x) {
    for (var m = /* @__PURE__ */ new Map(); x !== null; )
      x.key === null ? m.set(x.index, x) : m.set(x.key, x), x = x.sibling;
    return m;
  }
  function a(x, m) {
    return x = xl(x, m), x.index = 0, x.sibling = null, x;
  }
  function s(x, m, g) {
    return x.index = g, e ? (g = x.alternate, g !== null ? (g = g.index, g < m ? (x.flags |= 2, m) : g) : (x.flags |= 134217730, m)) : (x.flags |= 1048576, m);
  }
  function c(x) {
    return e && x.alternate === null && (x.flags |= 134217730), x;
  }
  function u(x, m, g, v) {
    return m === null || m.tag !== 6 ? (m = Hc(g, x.mode, v), m.return = x, m) : (m = a(m, g), m.return = x, m);
  }
  function o(x, m, g, v) {
    var _ = g.type;
    return _ === Xn ? (x = f(
      x,
      m,
      g.props.children,
      v,
      g.key
    ), Rl(x, g), x) : m !== null && (m.elementType === _ || typeof _ == "object" && _ !== null && _.$$typeof === Dl && hn(_) === m.type) ? (m = a(m, g.props), Rl(m, g), m.return = x, m) : (m = oi(
      g.type,
      g.key,
      g.props,
      null,
      x.mode,
      v
    ), Rl(m, g), m.return = x, m);
  }
  function d(x, m, g, v) {
    return m === null || m.tag !== 4 || m.stateNode.containerInfo !== g.containerInfo || m.stateNode.implementation !== g.implementation ? (m = qc(g, x.mode, v), m.return = x, m) : (m = a(m, g.children || []), m.return = x, m);
  }
  function f(x, m, g, v, _) {
    return m === null || m.tag !== 7 ? (m = xn(
      g,
      x.mode,
      v,
      _
    ), m.return = x, m) : (m = a(m, g), m.return = x, m);
  }
  function p(x, m, g) {
    if (typeof m == "string" && m !== "" || typeof m == "number" || typeof m == "bigint")
      return m = Hc(
        "" + m,
        x.mode,
        g
      ), m.return = x, m;
    if (typeof m == "object" && m !== null) {
      switch (m.$$typeof) {
        case Bs:
          return g = oi(
            m.type,
            m.key,
            m.props,
            null,
            x.mode,
            g
          ), Rl(g, m), g.return = x, g;
        case Xa:
          return m = qc(
            m,
            x.mode,
            g
          ), m.return = x, m;
        case Dl:
          return m = hn(m), p(x, m, g);
      }
      if (Qa(m) || Ua(m))
        return m = xn(
          m,
          x.mode,
          g,
          null
        ), m.return = x, m;
      if (typeof m.then == "function")
        return p(x, Qs(m), g);
      if (m.$$typeof === nl)
        return p(
          x,
          Xs(x, m),
          g
        );
      Zs(x, m);
    }
    return null;
  }
  function h(x, m, g, v) {
    var _ = m !== null ? m.key : null;
    if (typeof g == "string" && g !== "" || typeof g == "number" || typeof g == "bigint")
      return _ !== null ? null : u(x, m, "" + g, v);
    if (typeof g == "object" && g !== null) {
      switch (g.$$typeof) {
        case Bs:
          return g.key === _ ? o(x, m, g, v) : null;
        case Xa:
          return g.key === _ ? d(x, m, g, v) : null;
        case Dl:
          return g = hn(g), h(x, m, g, v);
      }
      if (Qa(g) || Ua(g))
        return _ !== null ? null : f(x, m, g, v, null);
      if (typeof g.then == "function")
        return h(
          x,
          m,
          Qs(g),
          v
        );
      if (g.$$typeof === nl)
        return h(
          x,
          m,
          Xs(x, g),
          v
        );
      Zs(x, g);
    }
    return null;
  }
  function r(x, m, g, v, _) {
    if (typeof v == "string" && v !== "" || typeof v == "number" || typeof v == "bigint")
      return x = x.get(g) || null, u(m, x, "" + v, _);
    if (typeof v == "object" && v !== null) {
      switch (v.$$typeof) {
        case Bs:
          return x = x.get(
            v.key === null ? g : v.key
          ) || null, o(m, x, v, _);
        case Xa:
          return x = x.get(
            v.key === null ? g : v.key
          ) || null, d(m, x, v, _);
        case Dl:
          return v = hn(v), r(
            x,
            m,
            g,
            v,
            _
          );
      }
      if (Qa(v) || Ua(v))
        return x = x.get(g) || null, f(m, x, v, _, null);
      if (typeof v.then == "function")
        return r(
          x,
          m,
          g,
          Qs(v),
          _
        );
      if (v.$$typeof === nl)
        return r(
          x,
          m,
          g,
          Xs(m, v),
          _
        );
      Zs(m, v);
    }
    return null;
  }
  function y(x, m, g, v) {
    for (var _ = null, T = null, z = m, j = m = 0, E = null; z !== null && j < g.length; j++) {
      z.index > j ? (E = z, z = null) : E = z.sibling;
      var B = h(
        x,
        z,
        g[j],
        v
      );
      if (B === null) {
        z === null && (z = E);
        break;
      }
      e && z && B.alternate === null && t(x, z), m = s(B, m, j), T === null ? _ = B : T.sibling = B, T = B, z = E;
    }
    if (j === g.length)
      return l(x, z), se && vl(x, j), _;
    if (z === null) {
      for (; j < g.length; j++)
        z = p(x, g[j], v), z !== null && (m = s(
          z,
          m,
          j
        ), T === null ? _ = z : T.sibling = z, T = z);
      return se && vl(x, j), _;
    }
    for (z = n(z); j < g.length; j++)
      E = r(
        z,
        x,
        j,
        g[j],
        v
      ), E !== null && (e && (B = E.alternate, B !== null && z.delete(B.key === null ? j : B.key)), m = s(
        E,
        m,
        j
      ), T === null ? _ = E : T.sibling = E, T = E);
    return e && z.forEach(function(k) {
      return t(x, k);
    }), se && vl(x, j), _;
  }
  function S(x, m, g, v) {
    if (g == null) throw Error(A(151));
    for (var _ = null, T = null, z = m, j = m = 0, E = null, B = g.next(); z !== null && !B.done; j++, B = g.next()) {
      z.index > j ? (E = z, z = null) : E = z.sibling;
      var k = h(x, z, B.value, v);
      if (k === null) {
        z === null && (z = E);
        break;
      }
      e && z && k.alternate === null && t(x, z), m = s(k, m, j), T === null ? _ = k : T.sibling = k, T = k, z = E;
    }
    if (B.done)
      return l(x, z), se && vl(x, j), _;
    if (z === null) {
      for (; !B.done; j++, B = g.next())
        B = p(x, B.value, v), B !== null && (m = s(B, m, j), T === null ? _ = B : T.sibling = B, T = B);
      return se && vl(x, j), _;
    }
    for (z = n(z); !B.done; j++, B = g.next())
      B = r(z, x, j, B.value, v), B !== null && (e && (E = B.alternate, E !== null && z.delete(
        E.key === null ? j : E.key
      )), m = s(B, m, j), T === null ? _ = B : T.sibling = B, T = B);
    return e && z.forEach(function(W) {
      return t(x, W);
    }), se && vl(x, j), _;
  }
  function w(x, m, g, v) {
    if (typeof g == "object" && g !== null && g.type === Xn && g.key === null && g.props.ref === void 0 && (g = g.props.children), typeof g == "object" && g !== null) {
      switch (g.$$typeof) {
        case Bs:
          e: {
            for (var _ = g.key; m !== null; ) {
              if (m.key === _) {
                if (_ = g.type, _ === Xn) {
                  if (m.tag === 7) {
                    l(
                      x,
                      m.sibling
                    ), v = a(
                      m,
                      g.props.children
                    ), Rl(v, g), v.return = x, x = v;
                    break e;
                  }
                } else if (m.elementType === _ || typeof _ == "object" && _ !== null && _.$$typeof === Dl && hn(_) === m.type) {
                  l(
                    x,
                    m.sibling
                  ), v = a(m, g.props), Rl(v, g), v.return = x, x = v;
                  break e;
                }
                l(x, m);
                break;
              } else t(x, m);
              m = m.sibling;
            }
            g.type === Xn ? (v = xn(
              g.props.children,
              x.mode,
              v,
              g.key
            ), Rl(v, g), v.return = x, x = v) : (v = oi(
              g.type,
              g.key,
              g.props,
              null,
              x.mode,
              v
            ), Rl(v, g), v.return = x, x = v);
          }
          return c(x);
        case Xa:
          e: {
            for (_ = g.key; m !== null; ) {
              if (m.key === _)
                if (m.tag === 4 && m.stateNode.containerInfo === g.containerInfo && m.stateNode.implementation === g.implementation) {
                  l(
                    x,
                    m.sibling
                  ), v = a(m, g.children || []), v.return = x, x = v;
                  break e;
                } else {
                  l(x, m);
                  break;
                }
              else t(x, m);
              m = m.sibling;
            }
            v = qc(g, x.mode, v), v.return = x, x = v;
          }
          return c(x);
        case Dl:
          return g = hn(g), w(
            x,
            m,
            g,
            v
          );
      }
      if (Qa(g))
        return y(
          x,
          m,
          g,
          v
        );
      if (Ua(g)) {
        if (_ = Ua(g), typeof _ != "function") throw Error(A(150));
        return g = _.call(g), S(
          x,
          m,
          g,
          v
        );
      }
      if (typeof g.then == "function")
        return w(
          x,
          m,
          Qs(g),
          v
        );
      if (g.$$typeof === nl)
        return w(
          x,
          m,
          Xs(x, g),
          v
        );
      Zs(x, g);
    }
    return typeof g == "string" && g !== "" || typeof g == "number" || typeof g == "bigint" ? (g = "" + g, m !== null && m.tag === 6 ? (l(x, m.sibling), v = a(m, g), v.return = x, x = v) : (l(x, m), v = Hc(g, x.mode, v), v.return = x, x = v), c(x)) : l(x, m);
  }
  return function(x, m, g, v) {
    try {
      ps = 0;
      var _ = w(
        x,
        m,
        g,
        v
      );
      return sa = null, _;
    } catch (z) {
      if (z === Ea || z === hc) throw z;
      var T = pt(29, z, null, x.mode);
      return T.lanes = v, T.return = x, T;
    } finally {
    }
  };
}
var Cn = Dh(!0), Uh = Dh(!1), Ul = !1;
function Yo(e) {
  e.updateQueue = {
    baseState: e.memoizedState,
    firstBaseUpdate: null,
    lastBaseUpdate: null,
    shared: { pending: null, lanes: 0, hiddenCallbacks: null },
    callbacks: null
  };
}
function Au(e, t) {
  e = e.updateQueue, t.updateQueue === e && (t.updateQueue = {
    baseState: e.baseState,
    firstBaseUpdate: e.firstBaseUpdate,
    lastBaseUpdate: e.lastBaseUpdate,
    shared: e.shared,
    callbacks: null
  });
}
function Kl(e) {
  return { lane: e, tag: 0, payload: null, callback: null, next: null };
}
function $l(e, t, l) {
  var n = e.updateQueue;
  if (n === null) return null;
  if (n = n.shared, he & 2) {
    var a = n.pending;
    return a === null ? t.next = t : (t.next = a.next, a.next = t), n.pending = t, t = Mi(e), Ch(e, null, l), t;
  }
  return rc(e, n, t, l), Mi(e);
}
function es(e, t, l) {
  if (t = t.updateQueue, t !== null && (t = t.shared, (l & 4194048) !== 0)) {
    var n = t.lanes;
    n &= e.pendingLanes, l |= n, t.lanes = l, Pf(e, l);
  }
}
function Vc(e, t) {
  var l = e.updateQueue, n = e.alternate;
  if (n !== null && (n = n.updateQueue, l === n)) {
    var a = null, s = null;
    if (l = l.firstBaseUpdate, l !== null) {
      do {
        var c = {
          lane: l.lane,
          tag: l.tag,
          payload: l.payload,
          callback: null,
          next: null
        };
        s === null ? a = s = c : s = s.next = c, l = l.next;
      } while (l !== null);
      s === null ? a = s = t : s = s.next = t;
    } else a = s = t;
    l = {
      baseState: n.baseState,
      firstBaseUpdate: a,
      lastBaseUpdate: s,
      shared: n.shared,
      callbacks: n.callbacks
    }, e.updateQueue = l;
    return;
  }
  e = l.lastBaseUpdate, e === null ? l.firstBaseUpdate = t : e.next = t, l.lastBaseUpdate = t;
}
var ku = !1;
function ts() {
  if (ku) {
    var e = aa;
    if (e !== null) throw e;
  }
}
function ls(e, t, l, n) {
  ku = !1;
  var a = e.updateQueue;
  Ul = !1;
  var s = a.firstBaseUpdate, c = a.lastBaseUpdate, u = a.shared.pending;
  if (u !== null) {
    a.shared.pending = null;
    var o = u, d = o.next;
    o.next = null, c === null ? s = d : c.next = d, c = o;
    var f = e.alternate;
    f !== null && (f = f.updateQueue, u = f.lastBaseUpdate, u !== c && (u === null ? f.firstBaseUpdate = d : u.next = d, f.lastBaseUpdate = o));
  }
  if (s !== null) {
    var p = a.baseState;
    c = 0, f = d = o = null, u = s;
    do {
      var h = u.lane & -536870913, r = h !== u.lane;
      if (r ? (oe & h) === h : (n & h) === h) {
        h !== 0 && h === zn && (ku = !0), f !== null && (f = f.next = {
          lane: 0,
          tag: u.tag,
          payload: u.payload,
          callback: null,
          next: null
        });
        e: {
          var y = e, S = u;
          h = t;
          var w = l;
          switch (S.tag) {
            case 1:
              if (y = S.payload, typeof y == "function") {
                p = y.call(w, p, h);
                break e;
              }
              p = y;
              break e;
            case 3:
              y.flags = y.flags & -65537 | 128;
            case 0:
              if (y = S.payload, h = typeof y == "function" ? y.call(w, p, h) : y, h == null) break e;
              p = Se({}, p, h);
              break e;
            case 2:
              Ul = !0;
          }
        }
        h = u.callback, h !== null && (e.flags |= 64, r && (e.flags |= 8192), r = a.callbacks, r === null ? a.callbacks = [h] : r.push(h));
      } else
        r = {
          lane: h,
          tag: u.tag,
          payload: u.payload,
          callback: u.callback,
          next: null
        }, f === null ? (d = f = r, o = p) : f = f.next = r, c |= h;
      if (u = u.next, u === null) {
        if (u = a.shared.pending, u === null)
          break;
        r = u, u = r.next, r.next = null, a.lastBaseUpdate = r, a.shared.pending = null;
      }
    } while (!0);
    f === null && (o = p), a.baseState = o, a.firstBaseUpdate = d, a.lastBaseUpdate = f, s === null && (a.shared.lanes = 0), sn |= c, e.lanes = c, e.memoizedState = p;
  }
}
function Lh(e, t) {
  if (typeof e != "function")
    throw Error(A(191, e));
  e.call(t);
}
function Bh(e, t) {
  var l = e.callbacks;
  if (l !== null)
    for (e.callbacks = null, e = 0; e < l.length; e++)
      Lh(l[e], t);
}
var nn = rl(null), Di = rl(0);
function vr(e, t) {
  e = Cl, _e(Di, e), _e(nn, t), Cl = e | t.baseLanes;
}
function Du() {
  _e(Di, Cl), _e(nn, nn.current);
}
function Xo() {
  Cl = Di.current, Ie(nn), Ie(Di);
}
var tt = rl(null), nt = null;
function Jl(e) {
  var t = e.alternate;
  _e(Pe, Pe.current & 1), _e(tt, e), nt === null && (t === null || nn.current !== null || t.memoizedState !== null) && (nt = e);
}
function Uu(e) {
  _e(Pe, Pe.current), _e(tt, e), nt === null && (nt = e);
}
function Hh(e) {
  e.tag === 22 ? (_e(Pe, Pe.current), _e(tt, e), nt === null && (nt = e)) : Fl();
}
function Fl() {
  _e(Pe, Pe.current), _e(tt, tt.current);
}
function jt(e) {
  Ie(tt), nt === e && (nt = null), Ie(Pe);
}
var Pe = rl(0);
function gs(e, t) {
  _e(tt, tt.current), _e(Pe, t);
}
function Qo(e) {
  Ie(Pe), Ie(tt), nt === e && (nt = null);
}
function Ui(e) {
  for (var t = e; t !== null; ) {
    if (t.tag === 13) {
      var l = t.memoizedState;
      if (l !== null && (l = l.dehydrated, l === null || vo(l) || yd(l)))
        return t;
    } else if (t.tag === 19 && t.memoizedProps.revealOrder !== "independent") {
      if (t.flags & 128) return t;
    } else if (t.child !== null) {
      t.child.return = t, t = t.child;
      continue;
    }
    if (t === e) break;
    for (; t.sibling === null; ) {
      if (t.return === null || t.return === e) return null;
      t = t.return;
    }
    t.sibling.return = t.return, t = t.sibling;
  }
  return null;
}
var _l = 0, le = null, xe = null, Be = null, Li = !1, ia = !1, Tn = !1, Bi = 0, vs = 0, ca = null, Hv = 0;
function Re() {
  throw Error(A(321));
}
function Zo(e, t) {
  if (t === null) return !1;
  for (var l = 0; l < t.length && l < e.length; l++)
    if (!Et(e[l], t[l])) return !1;
  return !0;
}
function Ko(e, t, l, n, a, s) {
  return _l = s, le = t, t.memoizedState = null, t.updateQueue = null, t.lanes = 0, P.H = e === null || e.memoizedState === null ? gm : vm, Tn = !1, s = l(n, a), Tn = !1, ia && (s = Gh(
    t,
    l,
    n,
    a
  )), qh(e), s;
}
function qh(e) {
  P.H = Hi;
  var t = xe !== null && xe.next !== null;
  if (_l = 0, Be = xe = le = null, Li = !1, vs = 0, ca = null, t) throw Error(A(300));
  e === null || qe || (e = e.dependencies, e !== null && Ai(e) && (qe = !0));
}
function Gh(e, t, l, n) {
  le = e;
  var a = 0;
  do {
    if (ia && (ca = null), vs = 0, ia = !1, 25 <= a) throw Error(A(301));
    if (a += 1, Be = xe = null, e.updateQueue != null) {
      var s = e.updateQueue;
      s.lastEffect = null, s.events = null, s.stores = null, s.memoCache != null && (s.memoCache.index = 0);
    }
    P.H = Kv, s = t(l, n);
  } while (ia);
  return s;
}
function qv() {
  var e = P.H, t = e.useState()[0];
  return t = typeof t.then == "function" ? Rs(t) : t, e = e.useState()[0], (xe !== null ? xe.memoizedState : null) !== e && (le.flags |= 1024), t;
}
function $o() {
  var e = Bi !== 0;
  return Bi = 0, e;
}
function Jo(e, t, l) {
  t.updateQueue = e.updateQueue, t.flags &= -2053, e.lanes &= ~l;
}
function Fo(e) {
  if (Li) {
    for (e = e.memoizedState; e !== null; ) {
      var t = e.queue;
      t !== null && (t.pending = null), e = e.next;
    }
    Li = !1;
  }
  _l = 0, Be = xe = le = null, ia = !1, vs = Bi = 0, ca = null;
}
function ut() {
  var e = {
    memoizedState: null,
    baseState: null,
    baseQueue: null,
    queue: null,
    next: null
  };
  return Be === null ? le.memoizedState = Be = e : Be = Be.next = e, Be;
}
function Ue() {
  if (xe === null) {
    var e = le.alternate;
    e = e !== null ? e.memoizedState : null;
  } else e = xe.next;
  var t = Be === null ? le.memoizedState : Be.next;
  if (t !== null)
    Be = t, xe = e;
  else {
    if (e === null)
      throw le.alternate === null ? Error(A(467)) : Error(A(310));
    xe = e, e = {
      memoizedState: xe.memoizedState,
      baseState: xe.baseState,
      baseQueue: xe.baseQueue,
      queue: xe.queue,
      next: null
    }, Be === null ? le.memoizedState = Be = e : Be = Be.next = e;
  }
  return Be;
}
function mc() {
  return { lastEffect: null, events: null, stores: null, memoCache: null };
}
function Rs(e) {
  var t = vs;
  return vs += 1, ca === null && (ca = []), e = kh(ca, e, t), t = le, (Be === null ? t.memoizedState : Be.next) === null && (t = t.alternate, P.H = t === null || t.memoizedState === null ? gm : vm), e;
}
function pc(e) {
  if (e !== null && typeof e == "object") {
    if (typeof e.then == "function") return Rs(e);
    if (e.$$typeof === Sg) return;
    if (e.$$typeof === nl) return We(e);
  }
  throw Error(A(438, String(e)));
}
function Wo(e) {
  var t = null, l = le.updateQueue;
  if (l !== null && (t = l.memoCache), t == null) {
    var n = le.alternate;
    n !== null && (n = n.updateQueue, n !== null && (n = n.memoCache, n != null && (t = {
      data: n.data.map(function(a) {
        return a.slice();
      }),
      index: 0
    })));
  }
  if (t == null && (t = { data: [], index: 0 }), l === null && (l = mc(), le.updateQueue = l), l.memoCache = t, l = t.data[t.index], l === void 0)
    for (l = t.data[t.index] = Array(e), n = 0; n < e; n++)
      l[n] = bg;
  return t.index++, l;
}
function wl(e, t) {
  return typeof t == "function" ? t(e) : t;
}
function fi(e) {
  var t = Ue();
  return Io(t, xe, e);
}
function Io(e, t, l) {
  var n = e.queue;
  if (n === null) throw Error(A(311));
  n.lastRenderedReducer = l;
  var a = e.baseQueue, s = n.pending;
  if (s !== null) {
    if (a !== null) {
      var c = a.next;
      a.next = s.next, s.next = c;
    }
    t.baseQueue = a = s, n.pending = null;
  }
  if (s = e.baseState, a === null) e.memoizedState = s;
  else {
    t = a.next;
    var u = c = null, o = null, d = t, f = !1;
    do {
      var p = d.lane & -536870913;
      if (p !== d.lane ? (oe & p) === p : (_l & p) === p) {
        var h = d.revertLane;
        if (h === 0)
          o !== null && (o = o.next = {
            lane: 0,
            revertLane: 0,
            gesture: null,
            action: d.action,
            hasEagerState: d.hasEagerState,
            eagerState: d.eagerState,
            next: null
          }), p === zn && (f = !0);
        else if ((_l & h) === h) {
          d = d.next, h === zn && (f = !0);
          continue;
        } else
          p = {
            lane: 0,
            revertLane: d.revertLane,
            gesture: null,
            action: d.action,
            hasEagerState: d.hasEagerState,
            eagerState: d.eagerState,
            next: null
          }, o === null ? (u = o = p, c = s) : o = o.next = p, le.lanes |= h, sn |= h;
        p = d.action, Tn && l(s, p), s = d.hasEagerState ? d.eagerState : l(s, p);
      } else
        h = {
          lane: p,
          revertLane: d.revertLane,
          gesture: d.gesture,
          action: d.action,
          hasEagerState: d.hasEagerState,
          eagerState: d.eagerState,
          next: null
        }, o === null ? (u = o = h, c = s) : o = o.next = h, le.lanes |= p, sn |= p;
      d = d.next;
    } while (d !== null && d !== t);
    if (o === null ? c = s : o.next = u, !Et(s, e.memoizedState) && (qe = !0, f && (l = aa, l !== null)))
      throw l;
    e.memoizedState = s, e.baseState = c, e.baseQueue = o, n.lastRenderedState = s;
  }
  return a === null && (n.lanes = 0), [e.memoizedState, n.dispatch];
}
function Yc(e) {
  var t = Ue(), l = t.queue;
  if (l === null) throw Error(A(311));
  l.lastRenderedReducer = e;
  var n = l.dispatch, a = l.pending, s = t.memoizedState;
  if (a !== null) {
    l.pending = null;
    var c = a = a.next;
    do
      s = e(s, c.action), c = c.next;
    while (c !== a);
    Et(s, t.memoizedState) || (qe = !0), t.memoizedState = s, t.baseQueue === null && (t.baseState = s), l.lastRenderedState = s;
  }
  return [s, n];
}
function Vh(e, t, l) {
  var n = le, a = Ue(), s = se;
  if (s) {
    if (l === void 0) throw Error(A(407));
    l = l();
  } else l = t();
  var c = !Et(
    (xe || a).memoizedState,
    l
  );
  if (c && (a.memoizedState = l, qe = !0), a = a.queue, Po(Qh.bind(null, n, a, e), [
    e
  ]), e = a.getSnapshot !== t || c || Be !== null && (Be.memoizedState.tag & 1) !== 0, ma(
    e ? 9 : 8,
    { destroy: void 0 },
    Xh.bind(null, n, a, l, t),
    null
  ), e) {
    if (n.flags |= 2048, be === null) throw Error(A(349));
    s || _l & 127 || Yh(n, t, l);
  }
  return l;
}
function Yh(e, t, l) {
  e.flags |= 16384, e = { getSnapshot: t, value: l }, t = le.updateQueue, t === null ? (t = mc(), le.updateQueue = t, t.stores = [e]) : (l = t.stores, l === null ? t.stores = [e] : l.push(e));
}
function Xh(e, t, l, n) {
  t.value = l, t.getSnapshot = n, Zh(t) && Kh(e);
}
function Qh(e, t, l) {
  return l(function() {
    Zh(t) && Kh(e);
  });
}
function Zh(e) {
  var t = e.getSnapshot;
  e = e.value;
  try {
    var l = t();
    return !Et(e, l);
  } catch {
    return !0;
  }
}
function Kh(e) {
  var t = kn(e, 2);
  t !== null && gt(t, e, 2);
}
function Lu(e) {
  var t = ut();
  if (typeof e == "function") {
    var l = e;
    if (e = l(), Tn) {
      Bl(!0);
      try {
        l();
      } finally {
        Bl(!1);
      }
    }
  }
  return t.memoizedState = t.baseState = e, t.queue = {
    pending: null,
    lanes: 0,
    dispatch: null,
    lastRenderedReducer: wl,
    lastRenderedState: e
  }, t;
}
function $h(e, t, l, n) {
  return e.baseState = l, Io(
    e,
    xe,
    typeof n == "function" ? n : wl
  );
}
function Gv(e, t, l, n, a) {
  if (vc(e)) throw Error(A(485));
  if (e = t.action, e !== null) {
    var s = {
      payload: a,
      action: e,
      next: null,
      isTransition: !0,
      status: "pending",
      value: null,
      reason: null,
      listeners: [],
      then: function(c) {
        s.listeners.push(c);
      }
    };
    P.T !== null ? l(!0) : s.isTransition = !1, n(s), l = t.pending, l === null ? (s.next = t.pending = s, Jh(t, s)) : (s.next = l.next, t.pending = l.next = s);
  }
}
function Jh(e, t) {
  var l = t.action, n = t.payload, a = e.state;
  if (t.isTransition) {
    var s = P.T, c = {};
    c.types = s !== null ? s.types : null, P.T = c;
    try {
      var u = l(a, n), o = P.S;
      o !== null && o(c, u), yr(e, t, u);
    } catch (d) {
      Bu(e, t, d);
    } finally {
      s !== null && c.types !== null && (s.types = c.types), P.T = s;
    }
  } else
    try {
      s = l(a, n), yr(e, t, s);
    } catch (d) {
      Bu(e, t, d);
    }
}
function yr(e, t, l) {
  l !== null && typeof l == "object" && typeof l.then == "function" ? l.then(
    function(n) {
      xr(e, t, n);
    },
    function(n) {
      return Bu(e, t, n);
    }
  ) : xr(e, t, l);
}
function xr(e, t, l) {
  t.status = "fulfilled", t.value = l, Fh(t), e.state = l, t = e.pending, t !== null && (l = t.next, l === t ? e.pending = null : (l = l.next, t.next = l, Jh(e, l)));
}
function Bu(e, t, l) {
  var n = e.pending;
  if (e.pending = null, n !== null) {
    n = n.next;
    do
      t.status = "rejected", t.reason = l, Fh(t), t = t.next;
    while (t !== n);
  }
  e.action = null;
}
function Fh(e) {
  e = e.listeners;
  for (var t = 0; t < e.length; t++) (0, e[t])();
}
function Wh(e, t) {
  return t;
}
function br(e, t) {
  if (se) {
    var l = be.formState;
    if (l !== null) {
      e: {
        var n = le;
        if (se) {
          if (Ne) {
            t: {
              for (var a = Ne, s = Lt; a.nodeType !== 8; ) {
                if (!s) {
                  a = null;
                  break t;
                }
                if (a = Bt(
                  a.nextSibling
                ), a === null) {
                  a = null;
                  break t;
                }
              }
              s = a.data, a = s === "F!" || s === "F" ? a : null;
            }
            if (a) {
              Ne = Bt(
                a.nextSibling
              ), n = a.data === "F!";
              break e;
            }
          }
          ln(n);
        }
        n = !1;
      }
      n && (t = l[0]);
    }
  }
  return l = ut(), l.memoizedState = l.baseState = t, n = {
    pending: null,
    lanes: 0,
    dispatch: null,
    lastRenderedReducer: Wh,
    lastRenderedState: t
  }, l.queue = n, l = hm.bind(
    null,
    le,
    n
  ), n.dispatch = l, n = Lu(!1), s = nd.bind(
    null,
    le,
    !1,
    n.queue
  ), n = ut(), a = {
    state: t,
    dispatch: null,
    action: e,
    pending: null
  }, n.queue = a, l = Gv.bind(
    null,
    le,
    a,
    s,
    l
  ), a.dispatch = l, n.memoizedState = e, [t, l, !1];
}
function Sr(e) {
  var t = Ue();
  return Ih(t, xe, e);
}
function Ih(e, t, l) {
  if (t = Io(
    e,
    t,
    Wh
  )[0], e = fi(wl)[0], typeof t == "object" && t !== null && typeof t.then == "function")
    try {
      var n = Rs(t);
    } catch (c) {
      throw c === Ea ? hc : c;
    }
  else n = t;
  t = Ue();
  var a = t.queue, s = a.dispatch;
  return l !== t.memoizedState && (le.flags |= 2048, ma(
    9,
    { destroy: void 0 },
    Vv.bind(null, a, l),
    null
  )), [n, s, e];
}
function Vv(e, t) {
  e.action = t;
}
function jr(e) {
  var t = Ue(), l = xe;
  if (l !== null)
    return Ih(t, l, e);
  Ue(), t = t.memoizedState, l = Ue();
  var n = l.queue.dispatch;
  return l.memoizedState = e, [t, n, !1];
}
function ma(e, t, l, n) {
  return e = { tag: e, create: l, deps: n, inst: t, next: null }, t = le.updateQueue, t === null && (t = mc(), le.updateQueue = t), l = t.lastEffect, l === null ? t.lastEffect = e.next = e : (n = l.next, l.next = e, e.next = n, t.lastEffect = e), e;
}
function Ph() {
  return Ue().memoizedState;
}
function hi(e, t, l, n) {
  var a = ut();
  le.flags |= e, a.memoizedState = ma(
    1 | t,
    { destroy: void 0 },
    l,
    n === void 0 ? null : n
  );
}
function gc(e, t, l, n) {
  var a = Ue();
  n = n === void 0 ? null : n;
  var s = a.memoizedState.inst;
  xe !== null && n !== null && Zo(n, xe.memoizedState.deps) ? a.memoizedState = ma(t, s, l, n) : (le.flags |= e, a.memoizedState = ma(
    1 | t,
    s,
    l,
    n
  ));
}
function Nr(e, t) {
  hi(8390656, 8, e, t);
}
function Po(e, t) {
  gc(2048, 8, e, t);
}
function Yv(e) {
  le.flags |= 4;
  var t = le.updateQueue;
  if (t === null)
    t = mc(), le.updateQueue = t, t.events = [e];
  else {
    var l = t.events;
    l === null ? t.events = [e] : l.push(e);
  }
}
function em(e) {
  var t = Ue().memoizedState;
  return Yv({ ref: t, nextImpl: e }), function() {
    if (he & 2) throw Error(A(440));
    return t.impl.apply(void 0, arguments);
  };
}
function tm(e, t) {
  return gc(4, 2, e, t);
}
function lm(e, t) {
  return gc(4, 4, e, t);
}
function nm(e, t) {
  if (typeof t == "function") {
    e = e();
    var l = t(e);
    return function() {
      typeof l == "function" ? l() : t(null);
    };
  }
  if (t != null)
    return e = e(), t.current = e, function() {
      t.current = null;
    };
}
function am(e, t, l) {
  l = l != null ? l.concat([e]) : null, gc(4, 4, nm.bind(null, t, e), l);
}
function ed() {
}
function sm(e, t) {
  var l = Ue();
  t = t === void 0 ? null : t;
  var n = l.memoizedState;
  return t !== null && Zo(t, n[1]) ? n[0] : (l.memoizedState = [e, t], e);
}
function im(e, t) {
  var l = Ue();
  t = t === void 0 ? null : t;
  var n = l.memoizedState;
  if (t !== null && Zo(t, n[1]))
    return n[0];
  if (n = e(), Tn) {
    Bl(!0);
    try {
      e();
    } finally {
      Bl(!1);
    }
  }
  return l.memoizedState = [n, t], n;
}
function td(e, t, l) {
  return l === void 0 || _l & 1073741824 && !(oe & 261930) ? e.memoizedState = t : (e.memoizedState = l, e = Im(), le.lanes |= e, sn |= e, l);
}
function cm(e, t, l, n) {
  return Et(l, t) ? l : nn.current !== null ? (e = td(e, l, n), Et(e, t) || (qe = !0), e) : !(_l & 106) || _l & 1073741824 && !(oe & 261930) ? (qe = !0, e.memoizedState = l) : (e = Im(), le.lanes |= e, sn |= e, t);
}
function um(e, t, l, n, a) {
  var s = me.p;
  me.p = s !== 0 && 8 > s ? s : 8;
  var c = P.T, u = {};
  u.types = c !== null ? c.types : null, P.T = u, nd(e, !1, t, l);
  try {
    var o = a(), d = P.S;
    if (d !== null && d(u, o), o !== null && typeof o == "object" && typeof o.then == "function") {
      var f = Bv(
        o,
        n
      );
      ns(
        e,
        t,
        f,
        Tt(e)
      );
    } else
      ns(
        e,
        t,
        n,
        Tt(e)
      );
  } catch (p) {
    ns(
      e,
      t,
      { then: function() {
      }, status: "rejected", reason: p },
      Tt()
    );
  } finally {
    me.p = s, c !== null && u.types !== null && (c.types = u.types), P.T = c;
  }
}
function Xv() {
}
function Hu(e, t, l, n) {
  if (e.tag !== 5) throw Error(A(476));
  var a = om(e).queue;
  um(
    e,
    a,
    t,
    yn,
    l === null ? Xv : function() {
      return dm(e), l(n);
    }
  );
}
function om(e) {
  var t = e.memoizedState;
  if (t !== null) return t;
  t = {
    memoizedState: yn,
    baseState: yn,
    baseQueue: null,
    queue: {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: wl,
      lastRenderedState: yn
    },
    next: null
  };
  var l = {};
  return t.next = {
    memoizedState: l,
    baseState: l,
    baseQueue: null,
    queue: {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: wl,
      lastRenderedState: l
    },
    next: null
  }, e.memoizedState = t, e = e.alternate, e !== null && (e.memoizedState = t), t;
}
function dm(e) {
  var t = om(e);
  t.next === null && (t = e.alternate.memoizedState), ns(
    e,
    t.next.queue,
    {},
    Tt()
  );
}
function ld() {
  return We(Sa);
}
function rm() {
  return Ue().memoizedState;
}
function fm() {
  return Ue().memoizedState;
}
function Qv(e) {
  for (var t = e.return; t !== null; ) {
    switch (t.tag) {
      case 24:
      case 3:
        var l = Tt();
        e = Kl(l);
        var n = $l(t, e, l);
        n !== null && (gt(n, t, l), es(n, t, l)), t = { cache: qo() }, e.payload = t;
        return;
    }
    t = t.return;
  }
}
function Zv(e, t, l) {
  var n = Tt();
  l = {
    lane: n,
    revertLane: 0,
    gesture: null,
    action: l,
    hasEagerState: !1,
    eagerState: null,
    next: null
  }, vc(e) ? mm(t, l) : (l = Lo(e, t, l, n), l !== null && (gt(l, e, n), pm(l, t, n)));
}
function hm(e, t, l) {
  var n = Tt();
  ns(e, t, l, n);
}
function ns(e, t, l, n) {
  var a = {
    lane: n,
    revertLane: 0,
    gesture: null,
    action: l,
    hasEagerState: !1,
    eagerState: null,
    next: null
  };
  if (vc(e)) mm(t, a);
  else {
    var s = e.alternate;
    if (e.lanes === 0 && (s === null || s.lanes === 0) && (s = t.lastRenderedReducer, s !== null))
      try {
        var c = t.lastRenderedState, u = s(c, l);
        if (a.hasEagerState = !0, a.eagerState = u, Et(u, c))
          return rc(e, t, a, 0), be === null && dc(), !1;
      } catch {
      } finally {
      }
    if (l = Lo(e, t, a, n), l !== null)
      return gt(l, e, n), pm(l, t, n), !0;
  }
  return !1;
}
function nd(e, t, l, n) {
  if (n = {
    lane: 2,
    revertLane: md(),
    gesture: null,
    action: n,
    hasEagerState: !1,
    eagerState: null,
    next: null
  }, vc(e)) {
    if (t) throw Error(A(479));
  } else
    t = Lo(
      e,
      l,
      n,
      2
    ), t !== null && gt(t, e, 2);
}
function vc(e) {
  var t = e.alternate;
  return e === le || t !== null && t === le;
}
function mm(e, t) {
  ia = Li = !0;
  var l = e.pending;
  l === null ? t.next = t : (t.next = l.next, l.next = t), e.pending = t;
}
function pm(e, t, l) {
  if (l & 4194048) {
    var n = t.lanes;
    n &= e.pendingLanes, l |= n, t.lanes = l, Pf(e, l);
  }
}
var Hi = {
  readContext: We,
  use: pc,
  useCallback: Re,
  useContext: Re,
  useEffect: Re,
  useImperativeHandle: Re,
  useLayoutEffect: Re,
  useInsertionEffect: Re,
  useMemo: Re,
  useReducer: Re,
  useRef: Re,
  useState: Re,
  useDebugValue: Re,
  useDeferredValue: Re,
  useTransition: Re,
  useSyncExternalStore: Re,
  useId: Re,
  useHostTransitionStatus: Re,
  useFormState: Re,
  useActionState: Re,
  useOptimistic: Re,
  useMemoCache: Re,
  useCacheRefresh: Re,
  useEffectEvent: Re
}, gm = {
  readContext: We,
  use: pc,
  useCallback: function(e, t) {
    return ut().memoizedState = [
      e,
      t === void 0 ? null : t
    ], e;
  },
  useContext: We,
  useEffect: Nr,
  useImperativeHandle: function(e, t, l) {
    l = l != null ? l.concat([e]) : null, hi(
      4194308,
      4,
      nm.bind(null, t, e),
      l
    );
  },
  useLayoutEffect: function(e, t) {
    return hi(4194308, 4, e, t);
  },
  useInsertionEffect: function(e, t) {
    hi(4, 2, e, t);
  },
  useMemo: function(e, t) {
    var l = ut();
    t = t === void 0 ? null : t;
    var n = e();
    if (Tn) {
      Bl(!0);
      try {
        e();
      } finally {
        Bl(!1);
      }
    }
    return l.memoizedState = [n, t], n;
  },
  useReducer: function(e, t, l) {
    var n = ut();
    if (l !== void 0) {
      var a = l(t);
      if (Tn) {
        Bl(!0);
        try {
          l(t);
        } finally {
          Bl(!1);
        }
      }
    } else a = t;
    return n.memoizedState = n.baseState = a, e = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: e,
      lastRenderedState: a
    }, n.queue = e, e = e.dispatch = Zv.bind(
      null,
      le,
      e
    ), [n.memoizedState, e];
  },
  useRef: function(e) {
    var t = ut();
    return e = { current: e }, t.memoizedState = e;
  },
  useState: function(e) {
    e = Lu(e);
    var t = e.queue, l = hm.bind(null, le, t);
    return t.dispatch = l, [e.memoizedState, l];
  },
  useDebugValue: ed,
  useDeferredValue: function(e, t) {
    var l = ut();
    return td(l, e, t);
  },
  useTransition: function() {
    var e = Lu(!1);
    return e = um.bind(
      null,
      le,
      e.queue,
      !0,
      !1
    ), ut().memoizedState = e, [!1, e];
  },
  useSyncExternalStore: function(e, t, l) {
    var n = le, a = ut();
    if (se) {
      if (l === void 0)
        throw Error(A(407));
      l = l();
    } else {
      if (l = t(), be === null)
        throw Error(A(349));
      oe & 127 || Yh(n, t, l);
    }
    a.memoizedState = l;
    var s = { value: l, getSnapshot: t };
    return a.queue = s, Nr(Qh.bind(null, n, s, e), [
      e
    ]), n.flags |= 2048, ma(
      9,
      { destroy: void 0 },
      Xh.bind(
        null,
        n,
        s,
        l,
        t
      ),
      null
    ), l;
  },
  useId: function() {
    var e = ut(), t = be.identifierPrefix;
    if (se) {
      var l = il, n = sl;
      l = (n & ~(1 << 32 - Ct(n) - 1)).toString(32) + l, t = "_" + t + "R_" + l, l = Bi++, 0 < l && (t += "H" + l.toString(32)), t += "_";
    } else
      l = Hv++, t = "_" + t + "r_" + l.toString(32) + "_";
    return e.memoizedState = t;
  },
  useHostTransitionStatus: ld,
  useFormState: br,
  useActionState: br,
  useOptimistic: function(e) {
    var t = ut();
    t.memoizedState = t.baseState = e;
    var l = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: null,
      lastRenderedState: null
    };
    return t.queue = l, t = nd.bind(
      null,
      le,
      !0,
      l
    ), l.dispatch = t, [e, t];
  },
  useMemoCache: Wo,
  useCacheRefresh: function() {
    return ut().memoizedState = Qv.bind(
      null,
      le
    );
  },
  useEffectEvent: function(e) {
    var t = ut(), l = { impl: e };
    return t.memoizedState = l, function() {
      if (he & 2)
        throw Error(A(440));
      return l.impl.apply(void 0, arguments);
    };
  }
}, vm = {
  readContext: We,
  use: pc,
  useCallback: sm,
  useContext: We,
  useEffect: Po,
  useImperativeHandle: am,
  useInsertionEffect: tm,
  useLayoutEffect: lm,
  useMemo: im,
  useReducer: fi,
  useRef: Ph,
  useState: function() {
    return fi(wl);
  },
  useDebugValue: ed,
  useDeferredValue: function(e, t) {
    var l = Ue();
    return cm(
      l,
      xe.memoizedState,
      e,
      t
    );
  },
  useTransition: function() {
    var e = fi(wl)[0], t = Ue().memoizedState;
    return [
      typeof e == "boolean" ? e : Rs(e),
      t
    ];
  },
  useSyncExternalStore: Vh,
  useId: rm,
  useHostTransitionStatus: ld,
  useFormState: Sr,
  useActionState: Sr,
  useOptimistic: function(e, t) {
    var l = Ue();
    return $h(l, xe, e, t);
  },
  useMemoCache: Wo,
  useCacheRefresh: fm,
  useEffectEvent: em
}, Kv = {
  readContext: We,
  use: pc,
  useCallback: sm,
  useContext: We,
  useEffect: Po,
  useImperativeHandle: am,
  useInsertionEffect: tm,
  useLayoutEffect: lm,
  useMemo: im,
  useReducer: Yc,
  useRef: Ph,
  useState: function() {
    return Yc(wl);
  },
  useDebugValue: ed,
  useDeferredValue: function(e, t) {
    var l = Ue();
    return xe === null ? td(l, e, t) : cm(
      l,
      xe.memoizedState,
      e,
      t
    );
  },
  useTransition: function() {
    var e = Yc(wl)[0], t = Ue().memoizedState;
    return [
      typeof e == "boolean" ? e : Rs(e),
      t
    ];
  },
  useSyncExternalStore: Vh,
  useId: rm,
  useHostTransitionStatus: ld,
  useFormState: jr,
  useActionState: jr,
  useOptimistic: function(e, t) {
    var l = Ue();
    return xe !== null ? $h(l, xe, e, t) : (l.baseState = e, [e, l.queue.dispatch]);
  },
  useMemoCache: Wo,
  useCacheRefresh: fm,
  useEffectEvent: em
};
function Xc(e, t, l, n) {
  t = e.memoizedState, l = l(n, t), l = l == null ? t : Se({}, t, l), e.memoizedState = l, e.lanes === 0 && (e.updateQueue.baseState = l);
}
var qu = {
  enqueueSetState: function(e, t, l) {
    e = e._reactInternals;
    var n = Tt(), a = Kl(n);
    a.payload = t, l != null && (a.callback = l), t = $l(e, a, n), t !== null && (gt(t, e, n), es(t, e, n));
  },
  enqueueReplaceState: function(e, t, l) {
    e = e._reactInternals;
    var n = Tt(), a = Kl(n);
    a.tag = 1, a.payload = t, l != null && (a.callback = l), t = $l(e, a, n), t !== null && (gt(t, e, n), es(t, e, n));
  },
  enqueueForceUpdate: function(e, t) {
    e = e._reactInternals;
    var l = Tt(), n = Kl(l);
    n.tag = 2, t != null && (n.callback = t), t = $l(e, n, l), t !== null && (gt(t, e, l), es(t, e, l));
  }
};
function _r(e, t, l, n, a, s, c) {
  return e = e.stateNode, typeof e.shouldComponentUpdate == "function" ? e.shouldComponentUpdate(n, s, c) : t.prototype && t.prototype.isPureReactComponent ? !fs(l, n) || !fs(a, s) : !0;
}
function wr(e, t, l, n) {
  e = t.state, typeof t.componentWillReceiveProps == "function" && t.componentWillReceiveProps(l, n), typeof t.UNSAFE_componentWillReceiveProps == "function" && t.UNSAFE_componentWillReceiveProps(l, n), t.state !== e && qu.enqueueReplaceState(t, t.state, null);
}
function En(e, t) {
  var l = t;
  if ("ref" in t) {
    l = {};
    for (var n in t)
      n !== "ref" && (l[n] = t[n]);
  }
  if (e = e.defaultProps) {
    l === t && (l = Se({}, l));
    for (var a in e)
      l[a] === void 0 && (l[a] = e[a]);
  }
  return l;
}
function ym(e) {
  Ei(e);
}
function xm(e) {
  console.error(e);
}
function bm(e) {
  Ei(e);
}
function qi(e, t) {
  try {
    var l = e.onUncaughtError;
    l(t.value, { componentStack: t.stack });
  } catch (n) {
    setTimeout(function() {
      throw n;
    });
  }
}
function zr(e, t, l) {
  try {
    var n = e.onCaughtError;
    n(l.value, {
      componentStack: l.stack,
      errorBoundary: t.tag === 1 ? t.stateNode : null
    });
  } catch (a) {
    setTimeout(function() {
      throw a;
    });
  }
}
function Gu(e, t, l) {
  return l = Kl(l), l.tag = 3, l.payload = { element: null }, l.callback = function() {
    qi(e, t);
  }, l;
}
function Sm(e) {
  return e = Kl(e), e.tag = 3, e;
}
function jm(e, t, l, n) {
  var a = l.type.getDerivedStateFromError;
  if (typeof a == "function") {
    var s = n.value;
    e.payload = function() {
      return a(s);
    }, e.callback = function() {
      zr(t, l, n);
    };
  }
  var c = l.stateNode;
  c !== null && typeof c.componentDidCatch == "function" && (e.callback = function() {
    zr(t, l, n), typeof a != "function" && (Wl === null ? Wl = /* @__PURE__ */ new Set([this]) : Wl.add(this));
    var u = n.stack;
    this.componentDidCatch(n.value, {
      componentStack: u !== null ? u : ""
    });
  });
}
function $v(e, t, l, n, a) {
  if (l.flags |= 32768, n !== null && typeof n == "object" && typeof n.then == "function") {
    if (t = l.alternate, t !== null && _n(
      t,
      l,
      a,
      !0
    ), l = tt.current, l !== null) {
      switch (l.tag) {
        case 31:
        case 13:
        case 19:
          return nt === null ? $i() : l.alternate === null && Ae === 0 && (Ae = 3), l.flags &= -257, l.flags |= 65536, l.lanes = a, n === ki ? l.flags |= 16384 : (t = l.updateQueue, t === null ? l.updateQueue = /* @__PURE__ */ new Set([n]) : t.add(n), Wc(e, n, a)), !1;
        case 22:
          return l.flags |= 65536, n === ki ? l.flags |= 16384 : (t = l.updateQueue, t === null ? (t = {
            transitions: null,
            markerInstances: null,
            retryQueue: /* @__PURE__ */ new Set([n])
          }, l.updateQueue = t) : (l = t.retryQueue, l === null ? t.retryQueue = /* @__PURE__ */ new Set([n]) : l.add(n)), Wc(e, n, a)), !1;
      }
      throw Error(A(435, l.tag));
    }
    return Wc(e, n, a), $i(), !1;
  }
  if (se)
    return t = tt.current, t !== null ? (!(t.flags & 65536) && (t.flags |= 256), t.flags |= 65536, t.lanes = a, n !== Eu && (e = Error(A(422), { cause: n }), ms(Ut(e, l)))) : (n !== Eu && (t = Error(A(423), {
      cause: n
    }), ms(
      Ut(t, l)
    )), e = e.current.alternate, e.flags |= 65536, a &= -a, e.lanes |= a, n = Ut(n, l), a = Gu(
      e.stateNode,
      n,
      a
    ), Vc(e, a), Ae !== 4 && (Ae = 2)), !1;
  var s = Error(A(520), { cause: n });
  if (s = Ut(s, l), cs === null ? cs = [s] : cs.push(s), Ae !== 4 && (Ae = 2), t === null) return !0;
  n = Ut(n, l), l = t;
  do {
    switch (l.tag) {
      case 3:
        return l.flags |= 65536, e = a & -a, l.lanes |= e, e = Gu(l.stateNode, n, e), Vc(l, e), !1;
      case 1:
        if (t = l.type, s = l.stateNode, !(l.flags & 128) && (typeof t.getDerivedStateFromError == "function" || s !== null && typeof s.componentDidCatch == "function" && (Wl === null || !Wl.has(s))))
          return l.flags |= 65536, a &= -a, l.lanes |= a, a = Sm(a), jm(
            a,
            e,
            l,
            n
          ), Vc(l, a), !1;
        break;
      case 22:
        if (l.memoizedState !== null)
          return l.flags |= 65536, !1;
    }
    l = l.return;
  } while (l !== null);
  return !1;
}
var ad = Error(A(461)), qe = !1;
function Ve(e, t, l, n) {
  t.child = e === null ? Uh(t, null, l, n) : Cn(
    t,
    e.child,
    l,
    n
  );
}
function Cr(e, t, l, n, a) {
  l = l.render;
  var s = t.ref;
  if ("ref" in n) {
    var c = {};
    for (var u in n)
      u !== "ref" && (c[u] = n[u]);
  } else c = n;
  return wn(t), n = Ko(
    e,
    t,
    l,
    c,
    s,
    a
  ), u = $o(), e !== null && !qe ? (Jo(e, t, a), zl(e, t, a)) : (se && u && fc(t), t.flags |= 1, Ve(e, t, n, a), t.child);
}
function Tr(e, t, l, n, a) {
  if (e === null) {
    var s = l.type;
    return typeof s == "function" && !Bo(s) && s.defaultProps === void 0 && l.compare === null ? (t.tag = 15, t.type = s, Nm(
      e,
      t,
      s,
      n,
      a
    )) : (e = oi(
      l.type,
      null,
      n,
      t,
      t.mode,
      a
    ), e.ref = t.ref, e.return = t, t.child = e);
  }
  if (s = e.child, !id(e, a)) {
    var c = s.memoizedProps;
    if (l = l.compare, l = l !== null ? l : fs, l(c, n) && e.ref === t.ref)
      return zl(e, t, a);
  }
  return t.flags |= 1, e = xl(s, n), e.ref = t.ref, e.return = t, t.child = e;
}
function Nm(e, t, l, n, a) {
  if (e !== null) {
    var s = e.memoizedProps;
    if (fs(s, n) && e.ref === t.ref)
      if (qe = !1, t.pendingProps = n = s, id(e, a))
        e.flags & 131072 && (qe = !0);
      else
        return t.lanes = e.lanes, zl(e, t, a);
  }
  return Vu(
    e,
    t,
    l,
    n,
    a
  );
}
function _m(e, t, l, n) {
  var a = n.children, s = e !== null ? e.memoizedState : null;
  if (e === null && t.stateNode === null && (t.stateNode = {
    _visibility: 1,
    _pendingMarkers: null,
    _retryCache: null,
    _transitions: null
  }), n.mode === "hidden") {
    if (t.flags & 128) {
      if (s = s !== null ? s.baseLanes | l : l, e !== null) {
        for (n = t.child = e.child, a = 0; n !== null; )
          a = a | n.lanes | n.childLanes, n = n.sibling;
        n = a & ~s;
      } else n = 0, t.child = null;
      return Er(
        e,
        t,
        s,
        l,
        n
      );
    }
    if (l & 536870912)
      t.memoizedState = { baseLanes: 0, cachePool: null }, e !== null && ri(
        t,
        s !== null ? s.cachePool : null
      ), s !== null ? vr(t, s) : Du(), Hh(t);
    else
      return n = t.lanes = 536870912, Er(
        e,
        t,
        s !== null ? s.baseLanes | l : l,
        l,
        n
      );
  } else
    s !== null ? (ri(t, s.cachePool), vr(t, s), Fl(), t.memoizedState = null) : (e !== null && ri(t, null), Du(), Fl());
  return Ve(e, t, a, l), t.child;
}
function as(e, t) {
  return e !== null && e.tag === 22 || t.stateNode !== null || (t.stateNode = {
    _visibility: 1,
    _pendingMarkers: null,
    _retryCache: null,
    _transitions: null
  }), t.sibling;
}
function Er(e, t, l, n, a) {
  var s = Go();
  return s = s === null ? null : { parent: He._currentValue, pool: s }, t.memoizedState = {
    baseLanes: l,
    cachePool: s
  }, e !== null && ri(t, null), Du(), Hh(t), e !== null && _n(e, t, n, !0), t.childLanes = a, null;
}
function mi(e, t) {
  return t = yc(
    { mode: t.mode, children: t.children },
    e.mode
  ), t.ref = e.ref, e.child = t, t.return = e, t;
}
function Mr(e, t, l) {
  return Cn(t, e.child, null, l), e = mi(t, t.pendingProps), e.flags |= 2, jt(t), t.memoizedState = null, e;
}
function Jv(e, t, l) {
  var n = t.pendingProps, a = (t.flags & 128) !== 0;
  if (t.flags &= -129, e === null) {
    if (se) {
      if (n.mode === "hidden")
        return e = mi(t, n), t.lanes = 536870912, e.memoizedState = { baseLanes: 0, cachePool: null }, as(null, e);
      if (Uu(t), (e = Ne) ? (e = Np(
        e,
        Lt
      ), e = e !== null && e.data === "&" ? e : null, e !== null && (t.memoizedState = {
        dehydrated: e,
        treeContext: tn !== null ? { id: sl, overflow: il } : null,
        retryLane: 536870912,
        hydrationErrors: null
      }, l = Eh(e), l.return = t, t.child = l, $e = t, Ne = null)) : e = null, e === null) throw ln(t);
      return t.lanes = 536870912, null;
    }
    return mi(t, n);
  }
  var s = e.memoizedState;
  if (s !== null) {
    var c = s.dehydrated;
    if (Uu(t), a)
      if (t.flags & 256)
        t.flags &= -257, t = Mr(
          e,
          t,
          l
        );
      else if (t.memoizedState !== null)
        t.child = e.child, t.flags |= 128, t = null;
      else throw Error(A(558));
    else if (qe || _n(e, t, l, !1), a = (l & e.childLanes) !== 0, qe || a) {
      if (nn.current === null) {
        if (n = be, n !== null && (c = eh(n, l), c !== 0 && c !== s.retryLane))
          throw s.retryLane = c, kn(e, c), gt(n, e, c), ad;
        $i();
      }
      t = Mr(
        e,
        t,
        l
      );
    } else
      e = s.treeContext, Ne = Bt(c.nextSibling), $e = t, se = !0, Zl = null, Lt = !1, e !== null && Oh(t, e), t = mi(t, n), t.flags |= 134221824;
    return t;
  }
  return e = xl(e.child, {
    mode: n.mode,
    children: n.children
  }), e.ref = t.ref, t.child = e, e.return = t, e;
}
function qn(e, t) {
  var l = t.ref;
  if (l === null)
    e !== null && e.ref !== null && (t.flags |= 4194816);
  else {
    if (typeof l != "function" && typeof l != "object")
      throw Error(A(284));
    (e === null || e.ref !== l) && (t.flags |= 4194816);
  }
}
function Vu(e, t, l, n, a) {
  return wn(t), l = Ko(
    e,
    t,
    l,
    n,
    void 0,
    a
  ), n = $o(), e !== null && !qe ? (Jo(e, t, a), zl(e, t, a)) : (se && n && fc(t), t.flags |= 1, Ve(e, t, l, a), t.child);
}
function Or(e, t, l, n, a, s) {
  return wn(t), t.updateQueue = null, l = Gh(
    t,
    n,
    l,
    a
  ), qh(e), n = $o(), e !== null && !qe ? (Jo(e, t, s), zl(e, t, s)) : (se && n && fc(t), t.flags |= 1, Ve(e, t, l, s), t.child);
}
function Rr(e, t, l, n, a) {
  if (wn(t), t.stateNode === null) {
    var s = Wn, c = l.contextType;
    typeof c == "object" && c !== null && (s = We(c)), s = new l(n, s), t.memoizedState = s.state !== null && s.state !== void 0 ? s.state : null, s.updater = qu, t.stateNode = s, s._reactInternals = t, s = t.stateNode, s.props = n, s.state = t.memoizedState, s.refs = {}, Yo(t), c = l.contextType, s.context = typeof c == "object" && c !== null ? We(c) : Wn, s.state = t.memoizedState, c = l.getDerivedStateFromProps, typeof c == "function" && (Xc(
      t,
      l,
      c,
      n
    ), s.state = t.memoizedState), typeof l.getDerivedStateFromProps == "function" || typeof s.getSnapshotBeforeUpdate == "function" || typeof s.UNSAFE_componentWillMount != "function" && typeof s.componentWillMount != "function" || (c = s.state, typeof s.componentWillMount == "function" && s.componentWillMount(), typeof s.UNSAFE_componentWillMount == "function" && s.UNSAFE_componentWillMount(), c !== s.state && qu.enqueueReplaceState(s, s.state, null), ls(t, n, s, a), ts(), s.state = t.memoizedState), typeof s.componentDidMount == "function" && (t.flags |= 4194308), n = !0;
  } else if (e === null) {
    s = t.stateNode;
    var u = t.memoizedProps, o = En(l, u);
    s.props = o;
    var d = s.context, f = l.contextType;
    c = Wn, typeof f == "object" && f !== null && (c = We(f));
    var p = l.getDerivedStateFromProps;
    f = typeof p == "function" || typeof s.getSnapshotBeforeUpdate == "function", u = t.pendingProps !== u, f || typeof s.UNSAFE_componentWillReceiveProps != "function" && typeof s.componentWillReceiveProps != "function" || (u || d !== c) && wr(
      t,
      s,
      n,
      c
    ), Ul = !1;
    var h = t.memoizedState;
    s.state = h, ls(t, n, s, a), ts(), d = t.memoizedState, u || h !== d || Ul ? (typeof p == "function" && (Xc(
      t,
      l,
      p,
      n
    ), d = t.memoizedState), (o = Ul || _r(
      t,
      l,
      o,
      n,
      h,
      d,
      c
    )) ? (f || typeof s.UNSAFE_componentWillMount != "function" && typeof s.componentWillMount != "function" || (typeof s.componentWillMount == "function" && s.componentWillMount(), typeof s.UNSAFE_componentWillMount == "function" && s.UNSAFE_componentWillMount()), typeof s.componentDidMount == "function" && (t.flags |= 4194308)) : (typeof s.componentDidMount == "function" && (t.flags |= 4194308), t.memoizedProps = n, t.memoizedState = d), s.props = n, s.state = d, s.context = c, n = o) : (typeof s.componentDidMount == "function" && (t.flags |= 4194308), n = !1);
  } else {
    s = t.stateNode, Au(e, t), c = t.memoizedProps, f = En(l, c), s.props = f, p = t.pendingProps, h = s.context, d = l.contextType, o = Wn, typeof d == "object" && d !== null && (o = We(d)), u = l.getDerivedStateFromProps, (d = typeof u == "function" || typeof s.getSnapshotBeforeUpdate == "function") || typeof s.UNSAFE_componentWillReceiveProps != "function" && typeof s.componentWillReceiveProps != "function" || (c !== p || h !== o) && wr(
      t,
      s,
      n,
      o
    ), Ul = !1, h = t.memoizedState, s.state = h, ls(t, n, s, a), ts();
    var r = t.memoizedState;
    c !== p || h !== r || Ul || e !== null && e.dependencies !== null && Ai(e.dependencies) ? (typeof u == "function" && (Xc(
      t,
      l,
      u,
      n
    ), r = t.memoizedState), (f = Ul || _r(
      t,
      l,
      f,
      n,
      h,
      r,
      o
    ) || e !== null && e.dependencies !== null && Ai(e.dependencies)) ? (d || typeof s.UNSAFE_componentWillUpdate != "function" && typeof s.componentWillUpdate != "function" || (typeof s.componentWillUpdate == "function" && s.componentWillUpdate(n, r, o), typeof s.UNSAFE_componentWillUpdate == "function" && s.UNSAFE_componentWillUpdate(
      n,
      r,
      o
    )), typeof s.componentDidUpdate == "function" && (t.flags |= 4), typeof s.getSnapshotBeforeUpdate == "function" && (t.flags |= 1024)) : (typeof s.componentDidUpdate != "function" || c === e.memoizedProps && h === e.memoizedState || (t.flags |= 4), typeof s.getSnapshotBeforeUpdate != "function" || c === e.memoizedProps && h === e.memoizedState || (t.flags |= 1024), t.memoizedProps = n, t.memoizedState = r), s.props = n, s.state = r, s.context = o, n = f) : (typeof s.componentDidUpdate != "function" || c === e.memoizedProps && h === e.memoizedState || (t.flags |= 4), typeof s.getSnapshotBeforeUpdate != "function" || c === e.memoizedProps && h === e.memoizedState || (t.flags |= 1024), n = !1);
  }
  return s = n, qn(e, t), n = (t.flags & 128) !== 0, s || n ? (s = t.stateNode, l = n && typeof l.getDerivedStateFromError != "function" ? null : s.render(), t.flags |= 1, e !== null && n ? (t.child = Cn(
    t,
    e.child,
    null,
    a
  ), t.child = Cn(
    t,
    null,
    l,
    a
  )) : Ve(e, t, l, a), t.memoizedState = s.state, e = t.child) : e = zl(
    e,
    t,
    a
  ), e;
}
function Ar(e, t, l, n) {
  return Nn(), t.flags |= 256, Ve(e, t, l, n), t.child;
}
var Yu = {
  dehydrated: null,
  treeContext: null,
  retryLane: 0,
  hydrationErrors: null
};
function Xu(e) {
  return { baseLanes: e, cachePool: Ah() };
}
function Qu(e, t, l) {
  return e = e !== null ? e.childLanes & ~l : 0, t && (e |= _t), e;
}
function wm(e, t, l) {
  var n = t.pendingProps, a = !1, s = (t.flags & 128) !== 0, c;
  if ((c = s) || (c = e !== null && e.memoizedState === null ? !1 : (Pe.current & 2) !== 0), c && (a = !0, t.flags &= -129), c = (t.flags & 32) !== 0, t.flags &= -33, e === null) {
    if (se) {
      if (a ? Jl(t) : Fl(), (e = Ne) ? (e = Np(
        e,
        Lt
      ), e = e !== null && e.data !== "&" ? e : null, e !== null && (t.memoizedState = {
        dehydrated: e,
        treeContext: tn !== null ? { id: sl, overflow: il } : null,
        retryLane: 536870912,
        hydrationErrors: null
      }, l = Eh(e), l.return = t, t.child = l, $e = t, Ne = null)) : e = null, e === null) throw ln(t);
      return yd(e) ? t.lanes = 32 : t.lanes = 536870912, null;
    }
    return s = n.children, n = n.fallback, a ? (Fl(), a = t.mode, s = yc(
      { mode: "hidden", children: s },
      a
    ), n = xn(
      n,
      a,
      l,
      null
    ), s.return = t, n.return = t, s.sibling = n, t.child = s, n = t.child, n.memoizedState = Xu(l), n.childLanes = Qu(
      e,
      c,
      l
    ), t.memoizedState = Yu, as(null, n)) : (Jl(t), sd(t, s));
  }
  var u = e.memoizedState;
  if (u !== null) {
    var o = u.dehydrated;
    if (o !== null)
      return Fv(
        e,
        t,
        s,
        c,
        n,
        o,
        u,
        l
      );
  }
  return a ? (Fl(), a = n.fallback, s = t.mode, u = e.child, o = u.sibling, n = xl(u, {
    mode: "hidden",
    children: n.children
  }), n.subtreeFlags = u.subtreeFlags & 1206910976, o !== null ? a = xl(o, a) : (a = xn(
    a,
    s,
    l,
    null
  ), a.flags |= 2), a.return = t, n.return = t, n.sibling = a, t.child = n, as(null, n), n = t.child, a = e.child.memoizedState, a === null ? a = Xu(l) : (s = a.cachePool, s !== null ? (u = He._currentValue, s = s.parent !== u ? { parent: u, pool: u } : s) : s = Ah(), a = {
    baseLanes: a.baseLanes | l,
    cachePool: s
  }), n.memoizedState = a, n.childLanes = Qu(
    e,
    c,
    l
  ), t.memoizedState = Yu, as(e.child, n)) : (Jl(t), l = e.child, e = l.sibling, l = xl(l, {
    mode: "visible",
    children: n.children
  }), l.return = t, l.sibling = null, e !== null && (c = t.deletions, c === null ? (t.deletions = [e], t.flags |= 16) : c.push(e)), t.child = l, t.memoizedState = null, l);
}
function sd(e, t) {
  return t = yc(
    { mode: "visible", children: t },
    e.mode
  ), t.return = e, e.child = t;
}
function yc(e, t) {
  return e = pt(22, e, null, t), e.lanes = 0, e;
}
function Ks(e, t, l) {
  return Cn(t, e.child, null, l), e = sd(
    t,
    t.pendingProps.children
  ), e.flags |= 2, t.memoizedState = null, e;
}
function Fv(e, t, l, n, a, s, c, u) {
  if (l)
    return t.flags & 256 ? (Jl(t), t.flags &= -257, Ks(
      e,
      t,
      u
    )) : t.memoizedState !== null ? (Fl(), t.child = e.child, t.flags |= 128, null) : (Fl(), s = a.fallback, c = t.mode, a = yc(
      { mode: "visible", children: a.children },
      c
    ), s = xn(
      s,
      c,
      u,
      null
    ), s.flags |= 2, a.return = t, s.return = t, a.sibling = s, t.child = a, Cn(t, e.child, null, u), a = t.child, a.memoizedState = Xu(u), a.childLanes = Qu(
      e,
      n,
      u
    ), t.memoizedState = Yu, as(null, a));
  if (Jl(t), yd(s)) {
    if (n = s.nextSibling && s.nextSibling.dataset, n) var o = n.dgst;
    return n = o, n !== "" && (a = Error(A(419)), a.stack = "", a.digest = n, ms({ value: a, source: null, stack: null })), Ks(
      e,
      t,
      u
    );
  }
  if (qe || _n(e, t, u, !1), n = (u & e.childLanes) !== 0, qe || n) {
    if (nn.current !== null)
      return Ks(
        e,
        t,
        u
      );
    if (n = be, n !== null && (a = eh(
      n,
      u
    ), a !== 0 && a !== c.retryLane))
      throw c.retryLane = a, kn(e, a), gt(n, e, a), ad;
    return vo(s) || $i(), Ks(
      e,
      t,
      u
    );
  }
  return vo(s) ? (t.flags |= 192, t.child = e.child, null) : (e = c.treeContext, Ne = Bt(s.nextSibling), $e = t, se = !0, Zl = null, Lt = !1, e !== null && Oh(t, e), t = sd(
    t,
    a.children
  ), t.flags |= 134221824, t);
}
function kr(e, t, l) {
  e.lanes |= t;
  var n = e.alternate;
  n !== null && (n.lanes |= t), di(e.return, t, l);
}
function Dr(e) {
  for (var t = null; e !== null; ) {
    var l = e.alternate;
    l !== null && Ui(l) === null && (t = e), e = e.sibling;
  }
  return t;
}
function $s(e, t, l, n, a, s) {
  var c = e.memoizedState;
  c === null ? e.memoizedState = {
    isBackwards: t,
    rendering: null,
    renderingStartTime: 0,
    last: n,
    tail: l,
    tailMode: a,
    treeForkCount: s
  } : (c.isBackwards = t, c.rendering = null, c.renderingStartTime = 0, c.last = n, c.tail = l, c.tailMode = a, c.treeForkCount = s);
}
function Qc(e) {
  var t = e.child;
  for (e.child = null; t !== null; ) {
    var l = t.sibling;
    t.sibling = e.child, e.child = t, t = l;
  }
}
function Zu(e, t, l) {
  var n = t.pendingProps, a = n.revealOrder, s = n.tail;
  n = n.children;
  var c = Pe.current;
  if (t.flags & 128)
    return gs(t, c), null;
  var u = (c & 2) !== 0;
  if (u ? (c = c & 1 | 2, t.flags |= 128) : c &= 1, gs(t, c), a === "backwards" && e !== null ? (Qc(e), Ve(e, t, n, l), Qc(e)) : Ve(e, t, n, l), n = se ? hs : 0, !u && e !== null && e.flags & 128)
    e: for (e = t.child; e !== null; ) {
      if (e.tag === 13)
        e.memoizedState !== null && kr(e, l, t);
      else if (e.tag === 19)
        kr(e, l, t);
      else if (e.child !== null) {
        e.child.return = e, e = e.child;
        continue;
      }
      if (e === t) break e;
      for (; e.sibling === null; ) {
        if (e.return === null || e.return === t)
          break e;
        e = e.return;
      }
      e.sibling.return = e.return, e = e.sibling;
    }
  switch (a) {
    case "backwards":
      l = Dr(t.child), l === null ? (a = t.child, t.child = null) : (a = l.sibling, l.sibling = null, Qc(t)), $s(
        t,
        !0,
        a,
        null,
        s,
        n
      );
      break;
    case "unstable_legacy-backwards":
      for (l = null, a = t.child, t.child = null; a !== null; ) {
        if (e = a.alternate, e !== null && Ui(e) === null) {
          t.child = a;
          break;
        }
        e = a.sibling, a.sibling = l, l = a, a = e;
      }
      $s(
        t,
        !0,
        l,
        null,
        s,
        n
      );
      break;
    case "together":
      $s(
        t,
        !1,
        null,
        null,
        void 0,
        n
      );
      break;
    case "independent":
      t.memoizedState = null;
      break;
    default:
      l = Dr(t.child), l === null ? (a = t.child, t.child = null) : (a = l.sibling, l.sibling = null), $s(
        t,
        !1,
        a,
        l,
        s,
        n
      );
  }
  return t.child;
}
function Ur(e, t, l) {
  var n = t.pendingProps;
  return ql(t, t.type, n.value), Ve(e, t, n.children, l), t.child;
}
function zl(e, t, l) {
  if (e !== null && (t.dependencies = e.dependencies), sn |= t.lanes, !(l & t.childLanes))
    if (e !== null) {
      if (_n(
        e,
        t,
        l,
        !1
      ), (l & t.childLanes) === 0)
        return null;
    } else return null;
  if (e !== null && t.child !== e.child)
    throw Error(A(153));
  if (t.child !== null) {
    for (e = t.child, l = xl(e, e.pendingProps), t.child = l, l.return = t; e.sibling !== null; )
      e = e.sibling, l = l.sibling = xl(e, e.pendingProps), l.return = t;
    l.sibling = null;
  }
  return t.child;
}
function id(e, t) {
  return e.lanes & t ? !0 : (e = e.dependencies, !!(e !== null && Ai(e)));
}
function Wv(e, t, l) {
  switch (t.tag) {
    case 3:
      wi(t, t.stateNode.containerInfo), ql(t, He, e.memoizedState.cache), Nn();
      break;
    case 27:
    case 5:
      xu(t);
      break;
    case 4:
      wi(t, t.stateNode.containerInfo);
      break;
    case 10:
      ql(
        t,
        t.type,
        t.memoizedProps.value
      );
      break;
    case 31:
      if (t.memoizedState !== null)
        return t.flags |= 128, Uu(t), null;
      break;
    case 13:
      var n = t.memoizedState;
      if (n !== null) {
        if (n.dehydrated !== null)
          return Jl(t), t.flags |= 128, null;
        n = _n(
          e,
          t,
          l,
          !1
        );
        var a = t.child.childLanes;
        return n || l & a ? wm(e, t, l) : (Jl(t), e = zl(
          e,
          t,
          l
        ), e !== null ? e.sibling : null);
      }
      Jl(t);
      break;
    case 19:
      if (t.flags & 128)
        return Zu(
          e,
          t,
          l
        );
      if (a = (e.flags & 128) !== 0, n = (l & t.childLanes) !== 0, n || (_n(
        e,
        t,
        l,
        !1
      ), n = (l & t.childLanes) !== 0), a) {
        if (n)
          return Zu(
            e,
            t,
            l
          );
        t.flags |= 128;
      }
      if (a = t.memoizedState, a !== null && (a.rendering = null, a.tail = null, a.lastEffect = null), gs(t, Pe.current), n) break;
      return null;
    case 22:
      return t.lanes = 0, _m(
        e,
        t,
        l,
        t.pendingProps
      );
    case 24:
      ql(t, He, e.memoizedState.cache);
  }
  return zl(e, t, l);
}
function zm(e, t, l) {
  if (e !== null)
    if (e.memoizedProps !== t.pendingProps)
      qe = !0;
    else {
      if (!id(e, l) && !(t.flags & 128))
        return qe = !1, Wv(
          e,
          t,
          l
        );
      qe = !!(e.flags & 131072);
    }
  else
    qe = !1, se && t.flags & 1048576 && Mh(t, hs, t.index);
  switch (t.lanes = 0, t.tag) {
    case 16:
      e: {
        var n = t.pendingProps;
        if (e = hn(t.elementType), t.type = e, typeof e == "function")
          Bo(e) ? (n = En(e, n), t.tag = 1, t = Rr(
            null,
            t,
            e,
            n,
            l
          )) : (t.tag = 0, t = Vu(
            null,
            t,
            e,
            n,
            l
          ));
        else {
          if (e != null) {
            var a = e.$$typeof;
            if (a === wo) {
              t.tag = 11, t = Cr(
                null,
                t,
                e,
                n,
                l
              );
              break e;
            } else if (a === zo) {
              t.tag = 14, t = Tr(
                null,
                t,
                e,
                n,
                l
              );
              break e;
            } else if (a === nl) {
              t.tag = 10, t.type = e, t = Ur(
                null,
                t,
                l
              );
              break e;
            }
          }
          throw t = vu(e) || e, Error(A(306, t, ""));
        }
      }
      return t;
    case 0:
      return Vu(
        e,
        t,
        t.type,
        t.pendingProps,
        l
      );
    case 1:
      return n = t.type, a = En(
        n,
        t.pendingProps
      ), Rr(
        e,
        t,
        n,
        a,
        l
      );
    case 3:
      e: {
        if (wi(
          t,
          t.stateNode.containerInfo
        ), e === null) throw Error(A(387));
        n = t.pendingProps;
        var s = t.memoizedState;
        a = s.element, Au(e, t), ls(t, n, null, l);
        var c = t.memoizedState;
        if (n = c.cache, ql(t, He, n), n !== s.cache && Ou(
          t,
          [He],
          l,
          !0
        ), ts(), n = c.element, s.isDehydrated)
          if (s = {
            element: n,
            isDehydrated: !1,
            cache: c.cache
          }, t.updateQueue.baseState = s, t.memoizedState = s, t.flags & 256) {
            t = Ar(
              e,
              t,
              n,
              l
            );
            break e;
          } else if (n !== a) {
            a = Ut(
              Error(A(424)),
              t
            ), ms(a), t = Ar(
              e,
              t,
              n,
              l
            );
            break e;
          } else {
            switch (e = t.stateNode.containerInfo, e.nodeType) {
              case 9:
                e = e.body;
                break;
              default:
                e = e.nodeName === "HTML" ? e.ownerDocument.body : e;
            }
            for (Ne = Bt(e.firstChild), $e = t, se = !0, Zl = null, Lt = !0, l = Uh(
              t,
              null,
              n,
              l
            ), t.child = l; l; )
              l.flags = l.flags & -3 | 134221824, l = l.sibling;
          }
        else {
          if (Nn(), n === a) {
            t = zl(
              e,
              t,
              l
            );
            break e;
          }
          Ve(e, t, n, l);
        }
        t = t.child;
      }
      return t;
    case 26:
      return qn(e, t), e === null ? (l = uf(
        t.type,
        null,
        t.pendingProps,
        null
      )) ? t.memoizedState = l : se || (t.stateNode = pp(
        t.type,
        t.pendingProps,
        Ql.current,
        t
      )) : t.memoizedState = uf(
        t.type,
        e.memoizedProps,
        t.pendingProps,
        e.memoizedState
      ), null;
    case 27:
      return xu(t), e === null && se && (n = t.stateNode = _p(
        t.type,
        t.pendingProps,
        Ql.current
      ), $e = t, Lt = !0, a = Ne, un(t.type) ? (yo = a, Ne = Bt(n.firstChild)) : Ne = a), Ve(
        e,
        t,
        t.pendingProps.children,
        l
      ), qn(e, t), e === null && (t.flags |= 4194304), t.child;
    case 5:
      return e === null && se && ((a = n = Ne) && (n = Q0(
        n,
        t.type,
        t.pendingProps,
        Lt
      ), n !== null ? (t.stateNode = n, $e = t, Ne = Bt(n.firstChild), Lt = !1, a = !0) : a = !1), a || ln(t)), xu(t), a = t.type, s = t.pendingProps, c = e !== null ? e.memoizedProps : null, n = s.children, mo(a, s) ? n = null : c !== null && mo(a, c) && (t.flags |= 32), t.memoizedState !== null && (a = Ko(
        e,
        t,
        qv,
        null,
        null,
        l
      ), Sa._currentValue = a), qn(e, t), Ve(e, t, n, l), t.child;
    case 6:
      return e === null && se && ((e = l = Ne) && (l = Z0(
        l,
        t.pendingProps,
        Lt
      ), l !== null ? (t.stateNode = l, $e = t, Ne = null, e = !0) : e = !1), e || ln(t)), null;
    case 13:
      return wm(e, t, l);
    case 4:
      return wi(
        t,
        t.stateNode.containerInfo
      ), n = t.pendingProps, e === null ? t.child = Cn(
        t,
        null,
        n,
        l
      ) : Ve(e, t, n, l), t.child;
    case 11:
      return Cr(
        e,
        t,
        t.type,
        t.pendingProps,
        l
      );
    case 7:
      return n = t.pendingProps, qn(e, t), Ve(e, t, n, l), t.child;
    case 8:
      return Ve(
        e,
        t,
        t.pendingProps.children,
        l
      ), t.child;
    case 12:
      return Ve(
        e,
        t,
        t.pendingProps.children,
        l
      ), t.child;
    case 10:
      return Ur(e, t, l);
    case 9:
      return a = t.type._context, n = t.pendingProps.children, wn(t), a = We(a), n = n(a), t.flags |= 1, Ve(e, t, n, l), t.child;
    case 14:
      return Tr(
        e,
        t,
        t.type,
        t.pendingProps,
        l
      );
    case 15:
      return Nm(
        e,
        t,
        t.type,
        t.pendingProps,
        l
      );
    case 19:
      return Zu(e, t, l);
    case 31:
      return Jv(e, t, l);
    case 22:
      return _m(
        e,
        t,
        l,
        t.pendingProps
      );
    case 24:
      return wn(t), n = We(He), e === null ? (a = Go(), a === null && (a = be, s = qo(), a.pooledCache = s, s.refCount++, s !== null && (a.pooledCacheLanes |= l), a = s), t.memoizedState = { parent: n, cache: a }, Yo(t), ql(t, He, a)) : (e.lanes & l && (Au(e, t), ls(t, null, null, l), ts()), a = e.memoizedState, s = t.memoizedState, a.parent !== n ? (a = { parent: n, cache: n }, t.memoizedState = a, t.lanes === 0 && (t.memoizedState = t.updateQueue.baseState = a), ql(t, He, n)) : (n = s.cache, ql(t, He, n), n !== a.cache && Ou(
        t,
        [He],
        l,
        !0
      ))), Ve(
        e,
        t,
        t.pendingProps.children,
        l
      ), t.child;
    case 30:
      return t.stateNode === null && (t.stateNode = {
        autoName: null,
        paired: null,
        clones: null,
        ref: null
      }), n = t.pendingProps, n.name != null && n.name !== "auto" ? t.flags |= e === null ? 18882560 : 18874368 : se && fc(t), e !== null && e.memoizedProps.name !== n.name ? t.flags |= 4194816 : qn(e, t), Ve(e, t, n.children, l), t.child;
    case 29:
      throw t.pendingProps;
  }
  throw Error(A(156, t.tag));
}
function gl(e) {
  e.flags |= 4;
}
function Zc(e, t, l, n, a) {
  var s;
  if ((s = (e.mode & 32) !== 0) && (s = l === null ? rf(t, n) : rf(t, n) && (n.src !== l.src || n.srcSet !== l.srcSet)), s) {
    if (e.flags |= 16777216, (a & 335544128) === a)
      if (e.stateNode.complete) e.flags |= 8192;
      else if (tp()) e.flags |= 8192;
      else
        throw Sn = ki, Vo;
  } else e.flags &= -16777217;
}
function Lr(e, t) {
  if (t.type !== "stylesheet" || t.state.loading & 4)
    e.flags &= -16777217;
  else if (e.flags |= 16777216, !Tp(t))
    if (tp()) e.flags |= 8192;
    else
      throw Sn = ki, Vo;
}
function Js(e, t) {
  t !== null && (e.flags |= 4), e.flags & 16384 && (t = e.tag !== 22 ? Wf() : 536870912, e.lanes |= t, pa |= t);
}
function Ha(e, t) {
  if (!se)
    switch (e.tailMode) {
      case "visible":
        break;
      case "collapsed":
        for (var l = e.tail, n = null; l !== null; )
          l.alternate !== null && (n = l), l = l.sibling;
        n === null ? t || e.tail === null ? e.tail = null : e.tail.sibling = null : n.sibling = null;
        break;
      default:
        for (t = e.tail, l = null; t !== null; )
          t.alternate !== null && (l = t), t = t.sibling;
        l === null ? e.tail = null : l.sibling = null;
    }
}
function je(e) {
  var t = e.alternate !== null && e.alternate.child === e.child, l = 0, n = 0;
  if (t)
    for (var a = e.child; a !== null; )
      l |= a.lanes | a.childLanes, n |= a.subtreeFlags & 1206910976, n |= a.flags & 1206910976, a.return = e, a = a.sibling;
  else
    for (a = e.child; a !== null; )
      l |= a.lanes | a.childLanes, n |= a.subtreeFlags, n |= a.flags, a.return = e, a = a.sibling;
  return e.subtreeFlags |= n, e.childLanes = l, t;
}
function Iv(e, t, l) {
  var n = t.pendingProps;
  switch (Ho(t), t.tag) {
    case 16:
    case 15:
    case 0:
    case 11:
    case 7:
    case 8:
    case 12:
    case 9:
    case 14:
      return je(t), null;
    case 1:
      return je(t), null;
    case 3:
      return l = t.stateNode, n = null, e !== null && (n = e.memoizedState.cache), t.memoizedState.cache !== n && (t.flags |= 2048), bl(He), ra(), l.pendingContext && (l.context = l.pendingContext, l.pendingContext = null), (e === null || e.child === null) && (Un(t) ? gl(t) : e === null || e.memoizedState.isDehydrated && !(t.flags & 256) || (t.flags |= 1024, Gc())), je(t), null;
    case 26:
      var a = t.type, s = t.memoizedState;
      return e === null ? (gl(t), s !== null ? (je(t), Lr(t, s)) : (je(t), Zc(
        t,
        a,
        null,
        n,
        l
      ))) : s ? s !== e.memoizedState ? (gl(t), je(t), Lr(t, s)) : (je(t), t.flags &= -16777217) : (e = e.memoizedProps, e !== n && gl(t), je(t), Zc(
        t,
        a,
        e,
        n,
        l
      )), null;
    case 27:
      if (zi(t), l = Ql.current, a = t.type, e !== null && t.stateNode != null)
        e.memoizedProps !== n && gl(t);
      else {
        if (!n) {
          if (t.stateNode === null)
            throw Error(A(166));
          return je(t), t.subtreeFlags &= -33554433, null;
        }
        e = cl.current, Un(t) ? dr(t) : (e = _p(a, n, l), t.stateNode = e, gl(t));
      }
      return je(t), t.subtreeFlags &= -33554433, null;
    case 5:
      if (zi(t), a = t.type, e !== null && t.stateNode != null)
        e.memoizedProps !== n && gl(t);
      else {
        if (!n) {
          if (t.stateNode === null)
            throw Error(A(166));
          return je(t), t.subtreeFlags &= -33554433, null;
        }
        if (s = cl.current, Un(t))
          dr(t);
        else {
          var c = bs(
            Ql.current
          );
          switch (s) {
            case 1:
              s = c.createElementNS(
                "http://www.w3.org/2000/svg",
                a
              );
              break;
            case 2:
              s = c.createElementNS(
                "http://www.w3.org/1998/Math/MathML",
                a
              );
              break;
            default:
              switch (a) {
                case "svg":
                  s = c.createElementNS(
                    "http://www.w3.org/2000/svg",
                    a
                  );
                  break;
                case "math":
                  s = c.createElementNS(
                    "http://www.w3.org/1998/Math/MathML",
                    a
                  );
                  break;
                case "script":
                  s = c.createElement("div"), s.innerHTML = "<script><\/script>", s = s.removeChild(
                    s.firstChild
                  );
                  break;
                case "select":
                  s = typeof n.is == "string" ? c.createElement("select", {
                    is: n.is
                  }) : c.createElement("select"), n.multiple ? s.multiple = !0 : n.size && (s.size = n.size);
                  break;
                default:
                  s = typeof n.is == "string" ? c.createElement(a, { is: n.is }) : c.createElement(a);
              }
          }
          s[Fe] = t, s[yt] = n;
          e: for (c = t.child; c !== null; ) {
            if (c.tag === 5 || c.tag === 6)
              s.appendChild(c.stateNode);
            else if (c.tag !== 4 && c.tag !== 27 && c.child !== null) {
              c.child.return = c, c = c.child;
              continue;
            }
            if (c === t) break e;
            for (; c.sibling === null; ) {
              if (c.return === null || c.return === t)
                break e;
              c = c.return;
            }
            c.sibling.return = c.return, c = c.sibling;
          }
          t.stateNode = s;
          e: switch (et(s, a, n), a) {
            case "button":
            case "input":
            case "select":
            case "textarea":
              n = !!n.autoFocus;
              break e;
            case "img":
              n = !0;
              break e;
            default:
              n = !1;
          }
          n && gl(t);
        }
      }
      return je(t), t.subtreeFlags &= -33554433, Zc(
        t,
        t.type,
        e === null ? null : e.memoizedProps,
        t.pendingProps,
        l
      ), null;
    case 6:
      if (e && t.stateNode != null)
        e.memoizedProps !== n && gl(t);
      else {
        if (typeof n != "string" && t.stateNode === null)
          throw Error(A(166));
        if (e = Ql.current, Un(t)) {
          if (e = t.stateNode, l = t.memoizedProps, n = null, a = $e, a !== null)
            switch (a.tag) {
              case 27:
              case 5:
                n = a.memoizedProps;
            }
          e[Fe] = t, e = !!(e.nodeValue === l || n !== null && n.suppressHydrationWarning === !0 || hp(e.nodeValue, l)), e || ln(t, !0);
        } else
          e = bs(e).createTextNode(
            n
          ), e[Fe] = t, t.stateNode = e;
      }
      return je(t), null;
    case 31:
      if (l = t.memoizedState, e === null || e.memoizedState !== null) {
        if (n = Un(t), l !== null) {
          if (e === null) {
            if (!n) throw Error(A(318));
            if (e = t.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(A(557));
            e[Fe] = t;
          } else
            Nn(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
          je(t), e = !1;
        } else
          l = Gc(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = l), e = !0;
        if (!e)
          return t.flags & 256 ? (jt(t), t) : (jt(t), null);
        if (t.flags & 128)
          throw Error(A(558));
      }
      return je(t), null;
    case 13:
      if (n = t.memoizedState, e === null || e.memoizedState !== null && e.memoizedState.dehydrated !== null) {
        if (a = Un(t), n !== null && n.dehydrated !== null) {
          if (e === null) {
            if (!a) throw Error(A(318));
            if (a = t.memoizedState, a = a !== null ? a.dehydrated : null, !a) throw Error(A(317));
            a[Fe] = t;
          } else
            Nn(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
          je(t), a = !1;
        } else
          a = Gc(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = a), a = !0;
        if (!a)
          return t.flags & 256 ? (jt(t), t) : (jt(t), null);
      }
      return jt(t), t.flags & 128 ? (t.lanes = l, t) : (l = n !== null, e = e !== null && e.memoizedState !== null, l && (n = t.child, a = null, n.alternate !== null && n.alternate.memoizedState !== null && n.alternate.memoizedState.cachePool !== null && (a = n.alternate.memoizedState.cachePool.pool), s = null, n.memoizedState !== null && n.memoizedState.cachePool !== null && (s = n.memoizedState.cachePool.pool), s !== a && (n.flags |= 2048)), l !== e && l && (t.child.flags |= 8192), Js(t, t.updateQueue), je(t), null);
    case 4:
      return ra(), e === null && pd(t.stateNode.containerInfo), t.flags |= 67108864, je(t), null;
    case 10:
      return bl(t.type), je(t), null;
    case 19:
      if (Qo(t), n = t.memoizedState, n === null) return je(t), null;
      if (a = (t.flags & 128) !== 0, s = n.rendering, s === null)
        if (a) Ha(n, !1);
        else {
          if (Ae !== 0 || e !== null && e.flags & 128)
            for (e = t.child; e !== null; ) {
              if (s = Ui(e), s !== null) {
                for (t.flags |= 128, Ha(n, !1), e = s.updateQueue, t.updateQueue = e, Js(t, e), t.subtreeFlags = 0, e = l, l = t.child; l !== null; )
                  Th(l, e), l = l.sibling;
                return gs(
                  t,
                  Pe.current & 1 | 2
                ), se && vl(t, n.treeForkCount), t.child;
              }
              e = e.sibling;
            }
          n.tail !== null && wt() > Zi && (t.flags |= 128, a = !0, Ha(n, !1), t.lanes = 4194304);
        }
      else {
        if (!a)
          if (e = Ui(s), e !== null) {
            if (t.flags |= 128, a = !0, e = e.updateQueue, t.updateQueue = e, Js(t, e), Ha(n, !0), n.tail === null && n.tailMode !== "collapsed" && n.tailMode !== "visible" && !s.alternate && !se)
              return je(t), null;
          } else
            2 * wt() - n.renderingStartTime > Zi && l !== 536870912 && (t.flags |= 128, a = !0, Ha(n, !1), t.lanes = 4194304);
        n.isBackwards ? (s.sibling = t.child, t.child = s) : (e = n.last, e !== null ? e.sibling = s : t.child = s, n.last = s);
      }
      if (n.tail !== null) {
        e = n.tail;
        e: {
          for (l = e; l !== null; ) {
            if (l.alternate !== null) {
              l = !1;
              break e;
            }
            l = l.sibling;
          }
          l = !0;
        }
        return n.rendering = e, n.tail = e.sibling, n.renderingStartTime = wt(), e.sibling = null, s = Pe.current, s = a ? s & 1 | 2 : s & 1, n.tailMode === "visible" || n.tailMode === "collapsed" || !l || se ? gs(t, s) : (l = s, _e(tt, t), _e(Pe, l), nt === null && (nt = t)), se && vl(t, n.treeForkCount), e;
      }
      return je(t), null;
    case 22:
    case 23:
      return jt(t), Xo(), n = t.memoizedState !== null, e !== null ? e.memoizedState !== null !== n && (t.flags |= 8192) : n && (t.flags |= 8192), n ? l & 536870912 && !(t.flags & 128) && (je(t), t.subtreeFlags & 6 && (t.flags |= 8192)) : je(t), l = t.updateQueue, l !== null && Js(t, l.retryQueue), l = null, e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (l = e.memoizedState.cachePool.pool), n = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (n = t.memoizedState.cachePool.pool), n !== l && (t.flags |= 2048), e !== null && Ie(bn), null;
    case 24:
      return l = null, e !== null && (l = e.memoizedState.cache), t.memoizedState.cache !== l && (t.flags |= 2048), bl(He), je(t), null;
    case 25:
      return null;
    case 30:
      return t.flags |= 33554432, je(t), null;
  }
  throw Error(A(156, t.tag));
}
function Pv(e, t) {
  switch (Ho(t), t.tag) {
    case 1:
      return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 3:
      return bl(He), ra(), e = t.flags, e & 65536 && !(e & 128) ? (t.flags = e & -65537 | 128, t) : null;
    case 26:
    case 27:
    case 5:
      return zi(t), null;
    case 31:
      if (t.memoizedState !== null) {
        if (jt(t), t.alternate === null)
          throw Error(A(340));
        Nn();
      }
      return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 13:
      if (jt(t), e = t.memoizedState, e !== null && e.dehydrated !== null) {
        if (t.alternate === null)
          throw Error(A(340));
        Nn();
      }
      return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 19:
      return Qo(t), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, e = t.memoizedState, e !== null && (e.rendering = null, e.tail = null), t.flags |= 4, t) : null;
    case 4:
      return ra(), null;
    case 10:
      return bl(t.type), null;
    case 22:
    case 23:
      return jt(t), Xo(), e !== null && Ie(bn), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 24:
      return bl(He), null;
    case 25:
      return null;
    default:
      return null;
  }
}
function Cm(e, t) {
  switch (Ho(t), t.tag) {
    case 3:
      bl(He), ra();
      break;
    case 26:
    case 27:
    case 5:
      zi(t);
      break;
    case 4:
      ra();
      break;
    case 31:
      t.memoizedState !== null && jt(t);
      break;
    case 13:
      jt(t);
      break;
    case 19:
      Qo(t);
      break;
    case 10:
      bl(t.type);
      break;
    case 22:
    case 23:
      jt(t), Xo(), e !== null && Ie(bn);
      break;
    case 24:
      bl(He);
  }
}
function As(e, t) {
  try {
    var l = t.updateQueue, n = l !== null ? l.lastEffect : null;
    if (n !== null) {
      var a = n.next;
      l = a;
      do {
        if ((l.tag & e) === e) {
          n = void 0;
          var s = l.create, c = l.inst;
          n = s(), c.destroy = n;
        }
        l = l.next;
      } while (l !== a);
    }
  } catch (u) {
    ye(t, t.return, u);
  }
}
function an(e, t, l) {
  try {
    var n = t.updateQueue, a = n !== null ? n.lastEffect : null;
    if (a !== null) {
      var s = a.next;
      n = s;
      do {
        if ((n.tag & e) === e) {
          var c = n.inst, u = c.destroy;
          if (u !== void 0) {
            c.destroy = void 0, a = t;
            var o = l, d = u;
            try {
              d();
            } catch (f) {
              ye(
                a,
                o,
                f
              );
            }
          }
        }
        n = n.next;
      } while (n !== s);
    }
  } catch (f) {
    ye(t, t.return, f);
  }
}
function Tm(e) {
  var t = e.updateQueue;
  if (t !== null) {
    var l = e.stateNode;
    try {
      Bh(t, l);
    } catch (n) {
      ye(e, e.return, n);
    }
  }
}
function Em(e, t, l) {
  l.props = En(
    e.type,
    e.memoizedProps
  ), l.state = e.memoizedState;
  try {
    l.componentWillUnmount();
  } catch (n) {
    ye(e, t, n);
  }
}
function tl(e, t) {
  try {
    var l = e.ref;
    if (l !== null) {
      switch (e.tag) {
        case 26:
        case 27:
        case 5:
          var n = e.stateNode;
          break;
        case 30:
          var a = e.stateNode, s = Nl(e.memoizedProps, a);
          (a.ref === null || a.ref.name !== s) && (a.ref = yp(s)), n = a.ref;
          break;
        case 7:
          if (e.stateNode === null) {
            var c = new Mt(e);
            vt(
              e.child,
              !1,
              Y0,
              c,
              void 0,
              void 0
            ), e.stateNode = c;
          }
          n = e.stateNode;
          break;
        default:
          n = e.stateNode;
      }
      typeof l == "function" ? e.refCleanup = l(n) : l.current = n;
    }
  } catch (u) {
    ye(e, t, u);
  }
}
function Je(e, t) {
  var l = e.ref, n = e.refCleanup;
  if (l !== null)
    if (typeof n == "function")
      try {
        n();
      } catch (a) {
        ye(e, t, a);
      } finally {
        e.refCleanup = null, e = e.alternate, e != null && (e.refCleanup = null);
      }
    else if (typeof l == "function")
      try {
        l(null);
      } catch (a) {
        ye(e, t, a);
      }
    else l.current = null;
}
function Gi(e, t) {
  if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && e.alternate === null && t !== null)
    for (var l = 0; l < t.length; l++)
      jp(
        e.stateNode,
        t[l]
      );
}
function Br(e) {
  for (var t = e.return; t !== null && (ud(t) && jp(e.stateNode, t.stateNode), !cd(t)); )
    t = t.return;
}
function ss(e) {
  for (var t = e.return; t !== null && (ud(t) && X0(e.stateNode, t.stateNode), !cd(t)); )
    t = t.return;
}
function cd(e) {
  return e.tag === 5 || e.tag === 3 || e.tag === 27;
}
function ud(e) {
  return e && e.tag === 7 && e.stateNode !== null;
}
function Ku(e) {
  var t = e.type, l = e.memoizedProps, n = e.stateNode;
  try {
    e: switch (t) {
      case "button":
      case "input":
      case "select":
      case "textarea":
        l.autoFocus && n.focus();
        break e;
      case "img":
        l.src ? n.src = l.src : l.srcSet && (n.srcset = l.srcSet);
    }
  } catch (a) {
    ye(e, e.return, a);
  }
}
function Kc(e, t, l) {
  try {
    var n = e.stateNode;
    w0(n, e.type, l, t), n[yt] = t;
  } catch (a) {
    ye(e, e.return, a);
  }
}
function Mm(e) {
  return e.tag === 5 || e.tag === 3 || e.tag === 26 || e.tag === 27 && un(e.type) || e.tag === 4;
}
function $c(e) {
  e: for (; ; ) {
    for (; e.sibling === null; ) {
      if (e.return === null || Mm(e.return)) return null;
      e = e.return;
    }
    for (e.sibling.return = e.return, e = e.sibling; e.tag !== 5 && e.tag !== 6 && e.tag !== 18; ) {
      if (e.tag === 27 && un(e.type) || e.flags & 2 || e.child === null || e.tag === 4) continue e;
      e.child.return = e, e = e.child;
    }
    if (!(e.flags & 2)) return e.stateNode;
  }
}
function $u(e, t, l, n) {
  var a = e.tag;
  if (a === 5 || a === 6)
    a = e.stateNode, t ? (l.nodeType === 9 ? l.body : l.nodeName === "HTML" ? l.ownerDocument.body : l).insertBefore(a, t) : (t = l.nodeType === 9 ? l.body : l.nodeName === "HTML" ? l.ownerDocument.body : l, t.appendChild(a), l = l._reactRootContainer, l != null || t.onclick !== null || (t.onclick = al)), Gi(e, n), fe = !0;
  else if (a !== 4 && (a === 27 && (Gi(e, n), n = null, un(e.type) && (l = e.stateNode, t = null)), e = e.child, e !== null))
    for ($u(
      e,
      t,
      l,
      n
    ), e = e.sibling; e !== null; )
      $u(
        e,
        t,
        l,
        n
      ), e = e.sibling;
}
function Vi(e, t, l, n) {
  var a = e.tag;
  if (a === 5 || a === 6)
    a = e.stateNode, t ? l.insertBefore(a, t) : l.appendChild(a), Gi(e, n), fe = !0;
  else if (a !== 4 && (a === 27 && (Gi(e, n), n = null, un(e.type) && (l = e.stateNode)), e = e.child, e !== null))
    for (Vi(
      e,
      t,
      l,
      n
    ), e = e.sibling; e !== null; )
      Vi(
        e,
        t,
        l,
        n
      ), e = e.sibling;
}
function Om(e) {
  var t = e.stateNode, l = e.memoizedProps;
  try {
    for (var n = e.type, a = t.attributes; a.length; )
      t.removeAttributeNode(a[0]);
    et(t, n, l), t[Fe] = e, t[yt] = l;
  } catch (s) {
    ye(e, e.return, s);
  }
}
var Yi = !1, Nt = null;
function Hr(e) {
  (e.tag === 30 || e.subtreeFlags & 33554432) && (Yi = !0);
}
var ll = null;
function qr() {
  var e = ll;
  return ll = null, e;
}
var mt = 0;
function Ma(e, t, l, n, a) {
  return mt = 0, Rm(
    e.child,
    t,
    l,
    n,
    a
  );
}
function Rm(e, t, l, n, a) {
  for (var s = !1; e !== null; ) {
    if (e.tag === 5) {
      var c = e.stateNode;
      if (n !== null) {
        var u = po(c);
        n.push(u), u.view && (s = !0);
      } else
        s || po(c).view && (s = !0);
      Yi = !0, gp(
        c,
        mt === 0 ? t : t + "_" + mt,
        l
      ), mt++;
    } else (e.tag !== 22 || e.memoizedState === null) && (e.tag === 30 && a || Rm(
      e.child,
      t,
      l,
      n,
      a
    ) && (s = !0));
    e = e.sibling;
  }
  return s;
}
function ol(e, t) {
  for (; e !== null; )
    e.tag === 5 ? vp(e.stateNode, e.memoizedProps) : (e.tag !== 22 || e.memoizedState === null) && (e.tag === 30 && t || ol(
      e.child,
      t
    )), e = e.sibling;
}
function pi(e) {
  if (e.subtreeFlags & 18874368)
    for (e = e.child; e !== null; ) {
      if ((e.tag !== 22 || e.memoizedState === null) && (pi(e), e.tag === 30 && (e.flags & 18874368) !== 0 && e.stateNode.paired)) {
        var t = e.memoizedProps;
        if (t.name == null || t.name === "auto")
          throw Error(A(544));
        var l = t.name;
        t = El(t.default, t.share), t !== "none" && (Ma(
          e,
          l,
          t,
          null,
          !1
        ) || ol(e.child, !1));
      }
      e = e.sibling;
    }
}
function Ju(e, t) {
  if (e.tag === 30) {
    var l = e.stateNode, n = e.memoizedProps, a = Nl(n, l), s = El(
      n.default,
      l.paired ? n.share : n.enter
    );
    s !== "none" ? Ma(e, a, s, null, !1) ? (pi(e), l.paired || t || ga(e, n.onEnter)) : ol(e.child, !1) : pi(e);
  } else if (e.subtreeFlags & 33554432)
    for (e = e.child; e !== null; )
      Ju(e, t), e = e.sibling;
  else pi(e);
}
function Fu(e) {
  if (Nt !== null && Nt.size !== 0) {
    var t = Nt;
    if (e.subtreeFlags & 18874368)
      for (e = e.child; e !== null; ) {
        if (e.tag !== 22 || e.memoizedState === null) {
          if (e.tag === 30 && e.flags & 18874368) {
            var l = e.memoizedProps, n = l.name;
            if (n != null && n !== "auto") {
              var a = t.get(n);
              if (a !== void 0) {
                var s = El(
                  l.default,
                  l.share
                );
                if (s !== "none" && (Ma(
                  e,
                  n,
                  s,
                  null,
                  !1
                ) ? (s = e.stateNode, a.paired = s, s.paired = a, ga(e, l.onShare)) : ol(e.child, !1)), t.delete(n), t.size === 0) break;
              }
            }
          }
          Fu(e);
        }
        e = e.sibling;
      }
  }
}
function Wu(e) {
  if (e.tag === 30) {
    var t = e.memoizedProps, l = Nl(t, e.stateNode), n = Nt !== null ? Nt.get(l) : void 0, a = El(
      t.default,
      n !== void 0 ? t.share : t.exit
    );
    a !== "none" && (Ma(e, l, a, null, !1) ? n !== void 0 ? (a = e.stateNode, n.paired = a, a.paired = n, Nt.delete(l), ga(e, t.onShare)) : ga(e, t.onExit) : ol(e.child, !1)), Nt !== null && Fu(e);
  } else if (e.subtreeFlags & 33554432)
    for (e = e.child; e !== null; )
      Wu(e), e = e.sibling;
  else
    Nt !== null && Fu(e);
}
function Am(e) {
  for (e = e.child; e !== null; ) {
    if (e.tag === 30) {
      var t = e.memoizedProps, l = Nl(t, e.stateNode);
      t = El(t.default, t.update), e.flags &= -5, t !== "none" && Ma(
        e,
        l,
        t,
        e.memoizedState = [],
        !1
      );
    } else
      e.subtreeFlags & 33554432 && Am(e);
    e = e.sibling;
  }
}
function Iu(e) {
  if (e.subtreeFlags & 18874368)
    for (e = e.child; e !== null; ) {
      if (e.tag !== 22 || e.memoizedState === null) {
        if (e.tag === 30 && e.flags & 18874368) {
          var t = e.stateNode;
          t.paired !== null && (t.paired = null, ol(e.child, !1));
        }
        Iu(e);
      }
      e = e.sibling;
    }
}
function gi(e) {
  if (e.tag === 30)
    e.stateNode.paired = null, ol(e.child, !1), Iu(e);
  else if (e.subtreeFlags & 33554432)
    for (e = e.child; e !== null; )
      gi(e), e = e.sibling;
  else Iu(e);
}
function km(e) {
  for (e = e.child; e !== null; )
    e.tag === 30 ? ol(e.child, !1) : e.subtreeFlags & 33554432 && km(e), e = e.sibling;
}
function od(e, t, l, n, a, s, c) {
  for (var u = !1; t !== null; ) {
    if (t.tag === 5) {
      var o = t.stateNode;
      if (s !== null && mt < s.length) {
        var d = s[mt], f = po(o);
        (d.view || f.view) && (u = !0);
        var p;
        if (p = (e.flags & 4) === 0)
          if (f.clip) p = !0;
          else {
            p = d.rect;
            var h = f.rect;
            p = p.y !== h.y || p.x !== h.x || p.height !== h.height || p.width !== h.width;
          }
        p && (e.flags |= 4), f.abs ? f = !d.abs : (d = d.rect, f = f.rect, f = d.height !== f.height || d.width !== f.width), f && (e.flags |= 32);
      } else e.flags |= 32;
      e.flags & 4 && gp(
        o,
        mt === 0 ? l : l + "_" + mt,
        a
      ), u && e.flags & 4 || (ll === null && (ll = []), ll.push(
        o,
        mt === 0 ? n : n + "_" + mt,
        t.memoizedProps
      )), mt++;
    } else (t.tag !== 22 || t.memoizedState === null) && (t.tag === 30 && c ? e.flags |= t.flags & 32 : od(
      e,
      t.child,
      l,
      n,
      a,
      s,
      c
    ) && (u = !0));
    t = t.sibling;
  }
  return u;
}
function Dm(e, t) {
  for (e = e.child; e !== null; ) {
    if (e.tag === 30) {
      var l = e.memoizedProps, n = e.stateNode, a = Nl(l, n), s = El(l.default, l.update), c;
      c = e.memoizedState, e.memoizedState = null, n = e;
      var u = e.child;
      mt = 0, a = od(
        n,
        u,
        a,
        a,
        s,
        c,
        !1
      ), e.flags & 4 && a && ga(e, l.onUpdate);
    } else
      e.subtreeFlags & 33554432 && Dm(e);
    e = e.sibling;
  }
}
var Qe = !1, pe = !1, It = !1, Jc = !1, Gr = typeof WeakSet == "function" ? WeakSet : Set, Ze = null, Pt = !1, $a = !1, Xi = !1, Pu = !1;
function e0(e, t, l) {
  if (e = e.containerInfo, fo = ja, e = bh(e), Do(e)) {
    if ("selectionStart" in e)
      var n = {
        start: e.selectionStart,
        end: e.selectionEnd
      };
    else
      e: {
        n = (n = e.ownerDocument) && n.defaultView || window;
        var a = n.getSelection && n.getSelection();
        if (a && a.rangeCount !== 0) {
          n = a.anchorNode;
          var s = a.anchorOffset, c = a.focusNode;
          a = a.focusOffset;
          try {
            n.nodeType, c.nodeType;
          } catch {
            n = null;
            break e;
          }
          var u = 0, o = -1, d = -1, f = 0, p = 0, h = e, r = null;
          t: for (; ; ) {
            for (var y; h !== n || s !== 0 && h.nodeType !== 3 || (o = u + s), h !== c || a !== 0 && h.nodeType !== 3 || (d = u + a), h.nodeType === 3 && (u += h.nodeValue.length), (y = h.firstChild) !== null; )
              r = h, h = y;
            for (; ; ) {
              if (h === e) break t;
              if (r === n && ++f === s && (o = u), r === c && ++p === a && (d = u), (y = h.nextSibling) !== null) break;
              h = r, r = h.parentNode;
            }
            h = y;
          }
          n = o === -1 || d === -1 ? null : { start: o, end: d };
        } else n = null;
      }
    n = n || { start: 0, end: 0 };
  } else n = null;
  for (ho = { focusedElem: e, selectionRange: n }, ja = !1, l = (l & 335544064) === l, Ze = t, t = l ? 9270 : 1024; Ze !== null; ) {
    if (e = Ze, l && (n = e.deletions, n !== null))
      for (s = 0; s < n.length; s++)
        l && Wu(n[s]);
    if (e.alternate === null && e.flags & 2)
      l && Hr(e), Fs(l);
    else {
      if (e.tag === 22) {
        if (n = e.alternate, e.memoizedState !== null) {
          n !== null && n.memoizedState === null && l && Wu(n), Fs(l);
          continue;
        } else if (n !== null && n.memoizedState !== null) {
          l && Hr(e), Fs(l);
          continue;
        }
      }
      n = e.child, e.subtreeFlags & t && n !== null ? (n.return = e, Ze = n) : (l && Am(e), Fs(l));
    }
  }
  Nt = null;
}
function Fs(e) {
  for (; Ze !== null; ) {
    var t = Ze, l = e, n = t.alternate, a = t.flags;
    switch (t.tag) {
      case 0:
      case 11:
      case 15:
        break;
      case 1:
        if (a & 1024 && n !== null) {
          l = void 0, a = n.memoizedProps, n = n.memoizedState;
          var s = t.stateNode;
          try {
            var c = En(
              t.type,
              a
            );
            l = s.getSnapshotBeforeUpdate(
              c,
              n
            ), s.__reactInternalSnapshotBeforeUpdate = l;
          } catch (u) {
            ye(t, t.return, u);
          }
        }
        break;
      case 3:
        if (a & 1024) {
          if (n = t.stateNode.containerInfo, l = n.nodeType, l === 9)
            go(n);
          else if (l === 1)
            switch (n.nodeName) {
              case "HEAD":
              case "HTML":
              case "BODY":
                go(n);
                break;
              default:
                n.textContent = "";
            }
        }
        break;
      case 5:
      case 26:
      case 27:
      case 6:
      case 4:
      case 17:
        break;
      case 30:
        l && n !== null && (l = Nl(
          n.memoizedProps,
          n.stateNode
        ), a = t.memoizedProps, a = El(a.default, a.update), a !== "none" && Ma(
          n,
          l,
          a,
          n.memoizedState = [],
          !0
        ));
        break;
      default:
        if (a & 1024) throw Error(A(163));
    }
    if (n = t.sibling, n !== null) {
      n.return = t.return, Ze = n;
      break;
    }
    Ze = t.return;
  }
}
function Um(e, t, l) {
  var n = l.flags;
  switch (l.tag) {
    case 0:
    case 11:
    case 15:
      el(e, l), n & 4 && As(5, l);
      break;
    case 1:
      if (el(e, l), n & 4)
        if (e = l.stateNode, t === null)
          try {
            e.componentDidMount();
          } catch (c) {
            ye(l, l.return, c);
          }
        else {
          var a = En(
            l.type,
            t.memoizedProps
          );
          t = t.memoizedState;
          try {
            e.componentDidUpdate(
              a,
              t,
              e.__reactInternalSnapshotBeforeUpdate
            );
          } catch (c) {
            ye(
              l,
              l.return,
              c
            );
          }
        }
      n & 64 && Tm(l), n & 512 && tl(l, l.return);
      break;
    case 3:
      if (el(e, l), n & 64 && (e = l.updateQueue, e !== null)) {
        if (t = null, l.child !== null)
          switch (l.child.tag) {
            case 27:
            case 5:
              t = l.child.stateNode;
              break;
            case 1:
              t = l.child.stateNode;
          }
        try {
          Bh(e, t);
        } catch (c) {
          ye(l, l.return, c);
        }
      }
      break;
    case 27:
      t === null && n & 4 && Om(l);
    case 26:
    case 5:
      el(e, l), t === null && n & 4 && Ku(l), n & 512 && tl(l, l.return);
      break;
    case 12:
      el(e, l);
      break;
    case 31:
      el(e, l), n & 4 && qm(e, l);
      break;
    case 13:
      el(e, l), n & 4 && Gm(e, l), n & 64 && (e = l.memoizedState, e !== null && (e = e.dehydrated, e !== null && (l = f0.bind(
        null,
        l
      ), K0(e, l))));
      break;
    case 22:
      if (n = l.memoizedState !== null || Qe, !n) {
        var s = t !== null && t.memoizedState !== null || pe;
        t = Qe, a = pe, Qe = n, (pe = s) && !a ? (n = 2, l.subtreeFlags & 8772 && (n |= 1), Yt(
          e,
          l,
          n
        )) : el(e, l), Qe = t, pe = a;
      }
      break;
    case 30:
      el(e, l), n & 512 && tl(l, l.return);
      break;
    case 7:
      n & 512 && tl(l, l.return);
    default:
      el(e, l);
  }
}
function eo(e, t) {
  for (e = e.child; e !== null; )
    Lm(e, t), e = e.sibling;
}
function Lm(e, t) {
  switch (e.tag) {
    case 5:
    case 26:
      try {
        var l = e.stateNode;
        if (t) {
          var n = l.style;
          typeof n.setProperty == "function" ? n.setProperty("display", "none", "important") : n.display = "none";
        } else {
          var a = e.stateNode, s = e.memoizedProps.style, c = s != null && s.hasOwnProperty("display") ? s.display : null;
          a.style.display = c == null || typeof c == "boolean" ? "" : ("" + c).trim();
        }
      } catch (o) {
        ye(e, e.return, o);
      }
      to(e, t);
      break;
    case 6:
      try {
        e.stateNode.nodeValue = t ? "" : e.memoizedProps, fe = !0;
      } catch (o) {
        ye(e, e.return, o);
      }
      break;
    case 18:
      try {
        var u = e.stateNode;
        t ? tf(u, !0) : tf(e.stateNode, !1);
      } catch (o) {
        ye(e, e.return, o);
      }
      break;
    case 22:
    case 23:
      e.memoizedState === null && eo(e, t);
      break;
    default:
      eo(e, t);
  }
}
function to(e, t) {
  if (e.subtreeFlags & 67108864)
    for (e = e.child; e !== null; ) {
      e: {
        var l = e, n = t;
        switch (l.tag) {
          case 4:
            Lm(l, n);
            break e;
          case 22:
            l.memoizedState === null && to(l, n);
            break e;
          default:
            to(l, n);
        }
      }
      e = e.sibling;
    }
}
function Bm(e) {
  var t = e.alternate;
  t !== null && (e.alternate = null, Bm(t)), e.child = null, e.deletions = null, e.sibling = null, e.tag === 5 && (t = e.stateNode, t !== null && ic(t)), e.stateNode = null, e.return = null, e.dependencies = null, e.memoizedProps = null, e.memoizedState = null, e.pendingProps = null, e.stateNode = null, e.updateQueue = null;
}
var Ce = null, ft = !1;
function Vt(e, t, l) {
  for (l = l.child; l !== null; )
    Hm(e, t, l), l = l.sibling;
}
function Hm(e, t, l) {
  if (zt && typeof zt.onCommitFiberUnmount == "function")
    try {
      zt.onCommitFiberUnmount(zs, l);
    } catch {
    }
  switch (l.tag) {
    case 26:
      pe || Je(l, t), Vt(
        e,
        t,
        l
      ), l.memoizedState ? l.memoizedState.count-- : l.stateNode && !pe && (l = l.stateNode, l.parentNode.removeChild(l));
      break;
    case 27:
      pe || Je(l, t), ss(l);
      var n = Ce, a = ft;
      un(l.type) && (Ce = l.stateNode, ft = !1), Vt(
        e,
        t,
        l
      ), wp(
        l.stateNode,
        l.type,
        l.memoizedProps
      ), Ce = n, ft = a;
      break;
    case 5:
      pe || Je(l, t), ss(l);
    case 6:
      if (l.tag === 6 && ss(l), n = Ce, a = ft, Ce = null, Vt(
        e,
        t,
        l
      ), Ce = n, ft = a, Ce !== null)
        if (ft)
          try {
            (Ce.nodeType === 9 ? Ce.body : Ce.nodeName === "HTML" ? Ce.ownerDocument.body : Ce).removeChild(l.stateNode), fe = !0;
          } catch (s) {
            ye(
              l,
              t,
              s
            );
          }
        else
          try {
            Ce.removeChild(l.stateNode), fe = !0;
          } catch (s) {
            ye(
              l,
              t,
              s
            );
          }
      break;
    case 18:
      Ce !== null && (ft ? (e = Ce, ef(
        e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e,
        l.stateNode
      ), Na(e)) : ef(Ce, l.stateNode));
      break;
    case 4:
      n = Ce, a = ft, Ce = l.stateNode.containerInfo, ft = !0, Vt(
        e,
        t,
        l
      ), Ce = n, ft = a;
      break;
    case 0:
    case 11:
    case 14:
    case 15:
      an(2, l, t), pe || an(4, l, t), Vt(
        e,
        t,
        l
      );
      break;
    case 1:
      pe || (Je(l, t), n = l.stateNode, typeof n.componentWillUnmount == "function" && Em(
        l,
        t,
        n
      )), Vt(
        e,
        t,
        l
      );
      break;
    case 21:
      Vt(
        e,
        t,
        l
      );
      break;
    case 22:
      pe = (n = pe) || l.memoizedState !== null, Vt(
        e,
        t,
        l
      ), pe = n;
      break;
    case 30:
      Je(l, t), Vt(
        e,
        t,
        l
      );
      break;
    case 7:
      pe || Je(l, t), Vt(
        e,
        t,
        l
      );
      break;
    default:
      Vt(
        e,
        t,
        l
      );
  }
}
function qm(e, t) {
  if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null))) {
    e = e.dehydrated;
    try {
      Na(e);
    } catch (l) {
      ye(t, t.return, l);
    }
  }
}
function Gm(e, t) {
  if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null && (e = e.dehydrated, e !== null))))
    try {
      Na(e);
    } catch (l) {
      ye(t, t.return, l);
    }
}
function t0(e) {
  switch (e.tag) {
    case 31:
    case 13:
    case 19:
      var t = e.stateNode;
      return t === null && (t = e.stateNode = new Gr()), t;
    case 22:
      return e = e.stateNode, t = e._retryCache, t === null && (t = e._retryCache = new Gr()), t;
    default:
      throw Error(A(435, e.tag));
  }
}
function Ws(e, t) {
  var l = t0(e);
  t.forEach(function(n) {
    if (!l.has(n)) {
      l.add(n);
      var a = h0.bind(null, e, n);
      n.then(a, a);
    }
  });
}
function it(e, t, l) {
  var n = t.deletions;
  if (n !== null)
    for (var a = 0; a < n.length; a++) {
      var s = n[a], c = e, u = t, o = u;
      e: for (; o !== null; ) {
        switch (o.tag) {
          case 27:
            if (un(o.type)) {
              Ce = o.stateNode, ft = !1;
              break e;
            }
            break;
          case 5:
            Ce = o.stateNode, ft = !1;
            break e;
          case 3:
          case 4:
            Ce = o.stateNode.containerInfo, ft = !0;
            break e;
        }
        o = o.return;
      }
      if (Ce === null) throw Error(A(160));
      Hm(c, u, s), Ce = null, ft = !1, c = s.alternate, c !== null && (c.return = null), s.return = null;
    }
  if (t.subtreeFlags & 13886)
    for (t = t.child; t !== null; )
      Vm(t, e, l), t = t.sibling;
}
var Qt = null;
function Vm(e, t, l) {
  var n = e.alternate, a = e.flags;
  switch (e.tag) {
    case 0:
    case 11:
    case 14:
    case 15:
      if (a & 4 && (n = e.updateQueue, n = n !== null ? n.events : null, n !== null))
        for (var s = 0; s < n.length; s++) {
          var c = n[s];
          c.ref.impl = c.nextImpl;
        }
      it(t, e, l), ct(e), a & 4 && (an(3, e, e.return), As(3, e), an(5, e, e.return));
      break;
    case 1:
      it(t, e, l), ct(e), a & 512 && (pe || n === null || Je(n, n.return)), a & 64 && Qe && (e = e.updateQueue, e !== null && (t = e.callbacks, t !== null && (l = e.shared.hiddenCallbacks, e.shared.hiddenCallbacks = l === null ? t : l.concat(t))));
      break;
    case 26:
      if (s = Qt, it(t, e, l), ct(e), a & 512 && (pe || n === null || Je(n, n.return)), a & 4)
        if (a = n !== null ? n.memoizedState : null, l = e.memoizedState, n === null)
          if (l === null)
            if (e.stateNode === null)
              if (Qe)
                e.stateNode = pp(
                  e.type,
                  e.memoizedProps,
                  t.containerInfo,
                  e
                );
              else {
                e: {
                  t = e.type, l = e.memoizedProps, a = s.ownerDocument || s;
                  t: switch (t) {
                    case "title":
                      n = a.getElementsByTagName("title")[0], (!n || n[Es] || n[Fe] || n.namespaceURI === "http://www.w3.org/2000/svg" || n.hasAttribute("itemprop")) && (n = a.createElement(t), a.head.insertBefore(
                        n,
                        a.querySelector("head > title")
                      )), et(n, t, l), n[Fe] = e, Ke(n), t = n;
                      break e;
                    case "link":
                      if (s = df(
                        "link",
                        "href",
                        a
                      ).get(t + (l.href || ""))) {
                        for (c = 0; c < s.length; c++)
                          if (n = s[c], n.getAttribute("href") === (l.href == null || l.href === "" ? null : l.href) && n.getAttribute("rel") === (l.rel == null ? null : l.rel) && n.getAttribute("title") === (l.title == null ? null : l.title) && n.getAttribute("crossorigin") === (l.crossOrigin == null ? null : l.crossOrigin)) {
                            s.splice(c, 1);
                            break t;
                          }
                      }
                      n = a.createElement(t), et(n, t, l), a.head.appendChild(n);
                      break;
                    case "meta":
                      if (s = df(
                        "meta",
                        "content",
                        a
                      ).get(t + (l.content || ""))) {
                        for (c = 0; c < s.length; c++)
                          if (n = s[c], n.getAttribute("content") === (l.content == null ? null : "" + l.content) && n.getAttribute("name") === (l.name == null ? null : l.name) && n.getAttribute("property") === (l.property == null ? null : l.property) && n.getAttribute("http-equiv") === (l.httpEquiv == null ? null : l.httpEquiv) && n.getAttribute("charset") === (l.charSet == null ? null : l.charSet)) {
                            s.splice(c, 1);
                            break t;
                          }
                      }
                      n = a.createElement(t), et(n, t, l), a.head.appendChild(n);
                      break;
                    default:
                      throw Error(A(468, t));
                  }
                  n[Fe] = e, Ke(n), t = n;
                }
                e.stateNode = t;
              }
            else
              Qe || xo(s, e.type, e.stateNode);
          else
            e.stateNode = of(
              s,
              l,
              e.memoizedProps
            );
        else
          a !== l ? (a === null ? (t = n.stateNode, t === null || pe || t.parentNode.removeChild(t)) : a.count--, l === null ? Qe || xo(s, e.type, e.stateNode) : of(s, l, e.memoizedProps)) : l === null && e.stateNode !== null && Kc(
            e,
            e.memoizedProps,
            n.memoizedProps
          );
      break;
    case 27:
      it(t, e, l), ct(e), a & 512 && (pe || n === null || Je(n, n.return)), n !== null && a & 4 && Kc(
        e,
        e.memoizedProps,
        n.memoizedProps
      );
      break;
    case 5:
      if (s = It, It = !1, it(t, e, l), It = s, ct(e), a & 512 && (pe || n === null || Je(n, n.return)), e.flags & 32) {
        t = e.stateNode;
        try {
          ha(t, ""), fe = !0;
        } catch (f) {
          ye(e, e.return, f);
        }
      }
      a & 4 && e.stateNode != null && (t = e.memoizedProps, Kc(
        e,
        t,
        n !== null ? n.memoizedProps : t
      )), a & 1024 && (Jc = !0);
      break;
    case 6:
      if (it(t, e, l), ct(e), a & 4) {
        if (e.stateNode === null)
          throw Error(A(162));
        t = e.memoizedProps, l = e.stateNode;
        try {
          l.nodeValue = t, fe = !0;
        } catch (f) {
          ye(e, e.return, f);
        }
      }
      break;
    case 3:
      if (fe = !1, bi = null, s = Qt, Qt = Ss(t.containerInfo), it(t, e, l), Qt = s, ct(e), a & 4 && n !== null && n.memoizedState.isDehydrated)
        try {
          Na(t.containerInfo);
        } catch (f) {
          ye(e, e.return, f);
        }
      Jc && (Jc = !1, Ym(e)), fe = !1;
      break;
    case 4:
      a = It, It = Qe, n = Zd(), s = Qt, Qt = Ss(
        e.stateNode.containerInfo
      ), it(t, e, l), ct(e), Qt = s, fe && $a && (Xi = !0), fe = n, It = a;
      break;
    case 12:
      it(t, e, l), ct(e);
      break;
    case 31:
      it(t, e, l), ct(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Ws(e, t)));
      break;
    case 13:
      it(t, e, l), ct(e), e.child.flags & 8192 && e.memoizedState !== null != (n !== null && n.memoizedState !== null) && (xc = wt()), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Ws(e, t)));
      break;
    case 22:
      s = e.memoizedState !== null, c = n !== null && n.memoizedState !== null;
      var u = Qe, o = pe, d = It;
      Qe = u || s, It = d || s, pe = o || c, it(t, e, l), pe = o, It = d, Qe = u, ct(e), a & 8192 && (t = e.stateNode, t._visibility = s ? t._visibility & -2 : t._visibility | 1, !s || n === null || c || Qe || pe || (t = c || pe, l = Qe, n = pe, Qe = s || Qe, pe = t, kl(e, 2), Qe = l, pe = n), !s && It || eo(e, s)), a & 4 && (t = e.updateQueue, t !== null && (l = t.retryQueue, l !== null && (t.retryQueue = null, Ws(e, l))));
      break;
    case 19:
      it(t, e, l), ct(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Ws(e, t)));
      break;
    case 30:
      a & 512 && (pe || n === null || Je(n, n.return)), a = Zd(), s = $a, c = (l & 335544064) === l, u = e.memoizedProps, $a = c && El(
        u.default,
        u.update
      ) !== "none", it(t, e, l), ct(e), c && n !== null && fe && (e.flags |= 4), $a = s, fe = a;
      break;
    case 21:
      break;
    case 7:
      a & 512 && (pe || n === null || Je(n, n.return)), n && n.stateNode !== null && (n.stateNode._fragmentFiber = e);
    default:
      it(t, e, l), ct(e);
  }
}
function ct(e) {
  var t = e.flags;
  if (t & 2) {
    try {
      for (var l, n = e.return; n !== null; ) {
        if (Mm(n)) {
          l = n;
          break;
        }
        n = n.return;
      }
      n = null;
      for (var a = e.return; a !== null; ) {
        if (ud(a)) {
          var s = a.stateNode;
          n === null ? n = [s] : n.push(s);
        }
        if (cd(a)) break;
        a = a.return;
      }
      var c = n;
      if (l == null) throw Error(A(160));
      switch (l.tag) {
        case 27:
          var u = l.stateNode, o = $c(e);
          Vi(
            e,
            o,
            u,
            c
          );
          break;
        case 5:
          var d = l.stateNode;
          l.flags & 32 && (ha(d, ""), l.flags &= -33);
          var f = $c(e);
          Vi(
            e,
            f,
            d,
            c
          );
          break;
        case 3:
        case 4:
          var p = l.stateNode.containerInfo, h = $c(e);
          $u(
            e,
            h,
            p,
            c
          );
          break;
        default:
          throw Error(A(161));
      }
    } catch (r) {
      ye(e, e.return, r);
    }
    e.flags &= -3;
  }
  t & 4096 && (e.flags &= -4097);
}
function Ym(e) {
  if (e.subtreeFlags & 1024)
    for (e = e.child; e !== null; ) {
      var t = e;
      Ym(t), t.tag === 5 && t.flags & 1024 && (t = t.stateNode, ja = !0, t.reset(), ja = !1), e = e.sibling;
    }
}
function Ln(e, t) {
  if (t.subtreeFlags & 9270)
    for (t = t.child; t !== null; )
      Xm(t, e), t = t.sibling;
  else Dm(t);
}
function Xm(e, t) {
  var l = e.alternate;
  if (l === null) Ju(e, !1);
  else
    switch (e.tag) {
      case 3:
        if (Pu = Pt = !1, qr(), Ln(t, e), !Pt && !Xi) {
          if (e = ll, e !== null)
            for (var n = 0; n < e.length; n += 3) {
              l = e[n];
              var a = e[n + 1];
              vp(l, e[n + 2]), l = l.ownerDocument.documentElement, l !== null && l.animate(
                { opacity: [0, 0], pointerEvents: ["none", "none"] },
                {
                  duration: 0,
                  fill: "forwards",
                  pseudoElement: "::view-transition-group(" + a + ")"
                }
              );
            }
          e = t.containerInfo, e = e.nodeType === 9 ? e.documentElement : e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "" && (e.style.viewTransitionName = "none", e.animate(
            { opacity: [0, 0], pointerEvents: ["none", "none"] },
            {
              duration: 0,
              fill: "forwards",
              pseudoElement: "::view-transition-group(root)"
            }
          ), e.animate(
            { width: [0, 0], height: [0, 0] },
            {
              duration: 0,
              fill: "forwards",
              pseudoElement: "::view-transition"
            }
          )), Pu = !0;
        }
        ll = null;
        break;
      case 5:
        Ln(t, e);
        break;
      case 4:
        n = Pt, Pt = !1, Ln(t, e), Pt && (Xi = !0), Pt = n;
        break;
      case 22:
        e.memoizedState === null && (l.memoizedState !== null ? Ju(e, !1) : Ln(t, e));
        break;
      case 30:
        n = Pt, a = qr(), Pt = !1, Ln(t, e), Pt && (e.flags |= 4);
        var s = e.memoizedProps, c = e.stateNode;
        t = Nl(s, c), c = Nl(l.memoizedProps, c);
        var u = El(s.default, s.update);
        u === "none" ? t = !1 : (s = l.memoizedState, l.memoizedState = null, l = e.child, mt = 0, t = od(
          e,
          l,
          t,
          c,
          u,
          s,
          !0
        ), mt !== (s === null ? 0 : s.length) && (e.flags |= 32)), e.flags & 4 && t ? (ga(
          e,
          e.memoizedProps.onUpdate
        ), ll = a) : a !== null && (a.push.apply(a, ll), ll = a), Pt = e.flags & 32 ? !0 : n;
        break;
      default:
        Ln(t, e);
    }
}
function el(e, t) {
  if (t.subtreeFlags & 8772)
    for (t = t.child; t !== null; )
      Um(e, t.alternate, t), t = t.sibling;
}
function kl(e, t) {
  for (e = e.child; e !== null; ) {
    var l = e, n = t;
    switch (l.tag) {
      case 0:
      case 11:
      case 14:
      case 15:
        an(4, l, l.return), kl(
          l,
          n
        );
        break;
      case 1:
        Je(l, l.return);
        var a = l.stateNode;
        typeof a.componentWillUnmount == "function" && Em(
          l,
          l.return,
          a
        ), kl(
          l,
          n
        );
        break;
      case 27:
        n & 2 && wp(
          l.stateNode,
          l.type,
          l.memoizedProps
        );
      case 5:
        Je(l, l.return), l.tag !== 5 && l.tag !== 27 || ss(l), kl(
          l,
          n
        );
        break;
      case 6:
        ss(l);
        break;
      case 26:
        Je(l, l.return), a = l.stateNode, l.memoizedState !== null || a === null || pe || a.parentNode.removeChild(a), kl(
          l,
          n
        );
        break;
      case 22:
        l.memoizedState === null && kl(
          l,
          n
        );
        break;
      case 30:
        Je(l, l.return), kl(
          l,
          n
        );
        break;
      case 7:
        Je(l, l.return);
      default:
        kl(
          l,
          n
        );
    }
    e = e.sibling;
  }
}
function Yt(e, t, l) {
  for (l = t.subtreeFlags & 8772 ? l : l & -2, t = t.child; t !== null; ) {
    var n = t.alternate, a = e, s = t, c = s.flags, u = (l & 1) !== 0;
    switch (s.tag) {
      case 0:
      case 11:
      case 15:
        Yt(
          a,
          s,
          l
        ), As(4, s);
        break;
      case 1:
        if (Yt(
          a,
          s,
          l
        ), n = s, a = n.stateNode, typeof a.componentDidMount == "function")
          try {
            a.componentDidMount();
          } catch (f) {
            ye(n, n.return, f);
          }
        if (n = s, a = n.updateQueue, a !== null) {
          var o = n.stateNode;
          try {
            var d = a.shared.hiddenCallbacks;
            if (d !== null)
              for (a.shared.hiddenCallbacks = null, a = 0; a < d.length; a++)
                Lh(d[a], o);
          } catch (f) {
            ye(n, n.return, f);
          }
        }
        u && c & 64 && Tm(s), tl(s, s.return);
        break;
      case 27:
        l & 2 && Om(s);
      case 5:
        s.tag !== 5 && s.tag !== 27 || Br(s), Yt(
          a,
          s,
          l
        ), u && n === null && c & 4 && Ku(s), tl(s, s.return);
        break;
      case 6:
        Br(s);
        break;
      case 26:
        o = s.stateNode, s.memoizedState !== null || o === null || Qe || xo(
          Ss(o.ownerDocument),
          s.type,
          o
        ), Yt(
          a,
          s,
          l
        ), u && n === null && c & 4 && Ku(s), tl(s, s.return);
        break;
      case 12:
        Yt(
          a,
          s,
          l
        );
        break;
      case 31:
        Yt(
          a,
          s,
          l
        ), u && c & 4 && qm(a, s);
        break;
      case 13:
        Yt(
          a,
          s,
          l
        ), u && c & 4 && Gm(a, s);
        break;
      case 22:
        s.memoizedState === null && Yt(
          a,
          s,
          l
        ), tl(s, s.return);
        break;
      case 30:
        Yt(
          a,
          s,
          l
        ), tl(s, s.return);
        break;
      case 7:
        tl(s, s.return);
      default:
        Yt(
          a,
          s,
          l
        );
    }
    t = t.sibling;
  }
}
function dd(e, t) {
  var l = null;
  e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (l = e.memoizedState.cachePool.pool), e = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (e = t.memoizedState.cachePool.pool), e !== l && (e != null && e.refCount++, l != null && Os(l));
}
function rd(e, t) {
  e = null, t.alternate !== null && (e = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== e && (t.refCount++, e != null && Os(e));
}
function Ot(e, t, l, n) {
  var a = (l & 335544064) === l;
  if (t.subtreeFlags & (a ? 10262 : 10256))
    for (t = t.child; t !== null; )
      Qm(
        e,
        t,
        l,
        n
      ), t = t.sibling;
  else a && km(t);
}
function Qm(e, t, l, n) {
  var a = (l & 335544064) === l;
  a && t.alternate === null && t.return !== null && t.return.alternate !== null && gi(t);
  var s = t.flags;
  switch (t.tag) {
    case 0:
    case 11:
    case 15:
      Ot(
        e,
        t,
        l,
        n
      ), s & 2048 && As(9, t);
      break;
    case 1:
      Ot(
        e,
        t,
        l,
        n
      );
      break;
    case 3:
      Ot(
        e,
        t,
        l,
        n
      ), a && Pu && (e = e.containerInfo, e = e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, e.style.viewTransitionName === "root" && (e.style.viewTransitionName = ""), e = e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "none" && (e.style.viewTransitionName = "")), s & 2048 && (s = null, t.alternate !== null && (s = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== s && (t.refCount++, s != null && Os(s)));
      break;
    case 12:
      if (s & 2048) {
        Ot(
          e,
          t,
          l,
          n
        ), s = t.stateNode;
        try {
          var c = t.memoizedProps, u = c.id, o = c.onPostCommit;
          typeof o == "function" && o(
            u,
            t.alternate === null ? "mount" : "update",
            s.passiveEffectDuration,
            -0
          );
        } catch (d) {
          ye(t, t.return, d);
        }
      } else
        Ot(
          e,
          t,
          l,
          n
        );
      break;
    case 31:
      Ot(
        e,
        t,
        l,
        n
      );
      break;
    case 13:
      Ot(
        e,
        t,
        l,
        n
      );
      break;
    case 23:
      break;
    case 22:
      c = t.stateNode, u = t.alternate, t.memoizedState !== null ? (a && u !== null && u.memoizedState === null && gi(u), c._visibility & 2 ? Ot(
        e,
        t,
        l,
        n
      ) : is(
        e,
        t
      )) : (a && u !== null && u.memoizedState !== null && gi(t), c._visibility & 2 ? Ot(
        e,
        t,
        l,
        n
      ) : (c._visibility |= 2, Gn(
        e,
        t,
        l,
        n,
        (t.subtreeFlags & 10256) !== 0 || !1
      ))), s & 2048 && dd(u, t);
      break;
    case 24:
      Ot(
        e,
        t,
        l,
        n
      ), s & 2048 && rd(t.alternate, t);
      break;
    case 30:
      a && (s = t.alternate, s !== null && (ol(s.child, !0), ol(t.child, !0))), Ot(
        e,
        t,
        l,
        n
      );
      break;
    default:
      Ot(
        e,
        t,
        l,
        n
      );
  }
}
function Gn(e, t, l, n, a) {
  for (a = a && ((t.subtreeFlags & 10256) !== 0 || !1), t = t.child; t !== null; ) {
    var s = e, c = t, u = l, o = n, d = c.flags;
    switch (c.tag) {
      case 0:
      case 11:
      case 15:
        Gn(
          s,
          c,
          u,
          o,
          a
        ), As(8, c);
        break;
      case 23:
        break;
      case 22:
        var f = c.stateNode;
        c.memoizedState !== null ? f._visibility & 2 ? Gn(
          s,
          c,
          u,
          o,
          a
        ) : is(
          s,
          c
        ) : (f._visibility |= 2, Gn(
          s,
          c,
          u,
          o,
          a
        )), a && d & 2048 && dd(
          c.alternate,
          c
        );
        break;
      case 24:
        Gn(
          s,
          c,
          u,
          o,
          a
        ), a && d & 2048 && rd(c.alternate, c);
        break;
      default:
        Gn(
          s,
          c,
          u,
          o,
          a
        );
    }
    t = t.sibling;
  }
}
function is(e, t) {
  if (t.subtreeFlags & 10256)
    for (t = t.child; t !== null; ) {
      var l = e, n = t, a = n.flags;
      switch (n.tag) {
        case 22:
          is(l, n), a & 2048 && dd(
            n.alternate,
            n
          );
          break;
        case 24:
          is(l, n), a & 2048 && rd(n.alternate, n);
          break;
        default:
          is(l, n);
      }
      t = t.sibling;
    }
}
var mn = 8192;
function rn(e, t, l) {
  if (e.subtreeFlags & mn)
    for (e = e.child; e !== null; )
      Zm(
        e,
        t,
        l
      ), e = e.sibling;
}
function Zm(e, t, l) {
  switch (e.tag) {
    case 26:
      rn(
        e,
        t,
        l
      ), e.flags & mn && (e.memoizedState !== null ? cy(
        l,
        Qt,
        e.memoizedState,
        e.memoizedProps
      ) : (e = e.stateNode, (t & 335544128) === t && ff(l, e)));
      break;
    case 5:
      rn(
        e,
        t,
        l
      ), e.flags & mn && (e = e.stateNode, (t & 335544128) === t && ff(l, e));
      break;
    case 3:
    case 4:
      var n = Qt;
      Qt = Ss(e.stateNode.containerInfo), rn(
        e,
        t,
        l
      ), Qt = n;
      break;
    case 22:
      e.memoizedState === null && (n = e.alternate, n !== null && n.memoizedState !== null ? (n = mn, mn = 16777216, rn(
        e,
        t,
        l
      ), mn = n) : rn(
        e,
        t,
        l
      ));
      break;
    case 30:
      if (e.flags & mn && (n = e.memoizedProps.name, n != null && n !== "auto")) {
        var a = e.stateNode;
        a.paired = null, Nt === null && (Nt = /* @__PURE__ */ new Map()), Nt.set(n, a);
      }
      rn(
        e,
        t,
        l
      );
      break;
    default:
      rn(
        e,
        t,
        l
      );
  }
}
function Km(e) {
  var t = e.alternate;
  if (t !== null && (e = t.child, e !== null)) {
    t.child = null;
    do
      t = e.sibling, e.sibling = null, e = t;
    while (e !== null);
  }
}
function qa(e) {
  var t = e.deletions;
  if (e.flags & 16) {
    if (t !== null)
      for (var l = 0; l < t.length; l++) {
        var n = t[l];
        Ze = n, Jm(
          n,
          e
        );
      }
    Km(e);
  }
  if (e.subtreeFlags & 10256)
    for (e = e.child; e !== null; )
      $m(e), e = e.sibling;
}
function $m(e) {
  switch (e.tag) {
    case 0:
    case 11:
    case 15:
      qa(e), e.flags & 2048 && an(9, e, e.return);
      break;
    case 3:
      qa(e);
      break;
    case 12:
      qa(e);
      break;
    case 22:
      var t = e.stateNode;
      e.memoizedState !== null && t._visibility & 2 && (e.return === null || e.return.tag !== 13) ? (t._visibility &= -3, vi(e)) : qa(e);
      break;
    default:
      qa(e);
  }
}
function vi(e) {
  var t = e.deletions;
  if (e.flags & 16) {
    if (t !== null)
      for (var l = 0; l < t.length; l++) {
        var n = t[l];
        Ze = n, Jm(
          n,
          e
        );
      }
    Km(e);
  }
  for (e = e.child; e !== null; ) {
    switch (t = e, t.tag) {
      case 0:
      case 11:
      case 15:
        an(8, t, t.return), vi(t);
        break;
      case 22:
        l = t.stateNode, l._visibility & 2 && (l._visibility &= -3, vi(t));
        break;
      default:
        vi(t);
    }
    e = e.sibling;
  }
}
function Jm(e, t) {
  for (; Ze !== null; ) {
    var l = Ze;
    switch (l.tag) {
      case 0:
      case 11:
      case 15:
        an(8, l, t);
        break;
      case 23:
      case 22:
        if (l.memoizedState !== null && l.memoizedState.cachePool !== null) {
          var n = l.memoizedState.cachePool.pool;
          n != null && n.refCount++;
        }
        break;
      case 24:
        Os(l.memoizedState.cache);
    }
    if (n = l.child, n !== null) n.return = l, Ze = n;
    else
      e: for (l = e; Ze !== null; ) {
        n = Ze;
        var a = n.sibling, s = n.return;
        if (Bm(n), n === l) {
          Ze = null;
          break e;
        }
        if (a !== null) {
          a.return = s, Ze = a;
          break e;
        }
        Ze = s;
      }
  }
}
var l0 = {
  getCacheForType: function(e) {
    var t = We(He), l = t.data.get(e);
    return l === void 0 && (l = e(), t.data.set(e, l)), l;
  },
  cacheSignal: function() {
    return We(He).controller.signal;
  }
}, n0 = typeof WeakMap == "function" ? WeakMap : Map, he = 0, be = null, ue = null, oe = 0, ge = 0, bt = null, Gl = !1, Oa = !1, fd = !1, Cl = 0, Ae = 0, sn = 0, jn = 0, Qi = 0, _t = 0, pa = 0, cs = null, ht = null, lo = !1, xc = 0, Fm = 0, Zi = 1 / 0, Ki = null, Wl = null, Te = 0, Kt = null, Mn = null, ul = 0, no = 0, ao = null, Wm = null, ua = null, oa = null, da = null, us = 0, yi = null;
function Tt() {
  return he & 2 && oe !== 0 ? oe & -oe : P.T !== null ? md() : th();
}
function Im() {
  if (_t === 0)
    if (!(oe & 536870912) || se) {
      var e = qs;
      qs <<= 1, !(qs & 3932160) && (qs = 262144), _t = e;
    } else _t = 536870912;
  return e = tt.current, e !== null && (e.flags |= 32), _t;
}
function ga(e, t) {
  if (t != null) {
    var l = e.stateNode, n = l.ref;
    n === null && (n = l.ref = yp(
      Nl(e.memoizedProps, l)
    )), oa === null && (oa = []), oa.push(t.bind(null, n));
  }
}
function gt(e, t, l) {
  (e === be && (ge === 2 || ge === 9) || e.cancelPendingCommit !== null) && (va(e, 0), Vl(
    e,
    oe,
    _t,
    !1
  )), Ts(e, l), (!(he & 2) || e !== be) && (e === be && (!(he & 2) && (jn |= l), Ae === 4 && Vl(
    e,
    oe,
    _t,
    !1
  )), fl(e));
}
function Pm(e, t, l) {
  if (he & 6) throw Error(A(327));
  var n = !l && (t & 127) === 0 && (t & e.expiredLanes) === 0 || Cs(e, t), a = n ? i0(e, t) : Fc(e, t, !0), s = n;
  do {
    if (a === 0) {
      Oa && !n && Vl(e, t, 0, !1);
      break;
    } else {
      if (l = e.current.alternate, s && !a0(l)) {
        a = Fc(e, t, !1), s = !1;
        continue;
      }
      if (a === 2) {
        if (s = t, e.errorRecoveryDisabledLanes & s)
          var c = 0;
        else
          c = e.pendingLanes & -536870913, c = c !== 0 ? c : c & 536870912 ? 536870912 : 0;
        if (c !== 0) {
          t = c;
          e: {
            var u = e;
            a = cs;
            var o = u.current.memoizedState.isDehydrated;
            if (o && (va(u, c).flags |= 256), c = Fc(
              u,
              c,
              !1
            ), c !== 2 && c !== 6) {
              if (fd && !o) {
                u.errorRecoveryDisabledLanes |= s, jn |= s, a = 4;
                break e;
              }
              s = ht, ht = a, s !== null && (ht === null ? ht = s : ht.push.apply(
                ht,
                s
              ));
            }
            a = c;
          }
          if (s = !1, a !== 2) continue;
        }
      }
      if (a === 1) {
        va(e, 0), Vl(e, t, 0, !0);
        break;
      }
      e: {
        switch (n = e, s = a, s) {
          case 0:
          case 1:
            throw Error(A(345));
          case 4:
            if ((t & 4194048) !== t && (t & 62914560) !== t)
              break;
          case 6:
            Vl(
              n,
              t,
              _t,
              !Gl
            );
            break e;
          case 2:
            ht = null;
            break;
          case 3:
          case 5:
            break;
          default:
            throw Error(A(329));
        }
        if ((t & 62914560) === t && (a = xc + 300 - wt(), 10 < a)) {
          if (Vl(
            n,
            t,
            _t,
            !Gl
          ), sc(n, 0, !0) !== 0) break e;
          ul = t, n.timeoutHandle = gd(
            Vr.bind(
              null,
              n,
              l,
              ht,
              Ki,
              lo,
              t,
              _t,
              jn,
              pa,
              Gl,
              s,
              "Throttled",
              -0,
              0
            ),
            a
          );
          break e;
        }
        Vr(
          n,
          l,
          ht,
          Ki,
          lo,
          t,
          _t,
          jn,
          pa,
          Gl,
          s,
          null,
          -0,
          0
        );
      }
    }
    break;
  } while (!0);
  fl(e);
}
function Vr(e, t, l, n, a, s, c, u, o, d, f, p, h, r) {
  e.timeoutHandle = -1;
  var y = t.subtreeFlags, S = (s & 335544064) === s;
  if (p = null, (S || y & 8192 || (y & 16785408) === 16785408) && (p = {
    stylesheets: null,
    count: 0,
    imgCount: 0,
    imgBytes: 0,
    suspenseyImages: [],
    waitingForImages: !0,
    waitingForViewTransition: !1,
    unsuspend: al
  }, Nt = null, Zm(
    t,
    s,
    p
  ), S && (y = p, S = e.containerInfo, S = (S.nodeType === 9 ? S : S.ownerDocument).__reactViewTransition, S != null && (y.count++, y.waitingForViewTransition = !0, y = js.bind(y), S.finished.then(y, y))), y = (s & 62914560) === s ? xc - wt() : (s & 4194048) === s ? Fm - wt() : 0, y = uy(
    p,
    y
  ), y !== null)) {
    ul = s, e.cancelPendingCommit = y(
      Xr.bind(
        null,
        e,
        t,
        s,
        l,
        n,
        a,
        c,
        u,
        o,
        d,
        f,
        p,
        null,
        h,
        r
      )
    ), Vl(e, s, c, !d);
    return;
  }
  Xr(
    e,
    t,
    s,
    l,
    n,
    a,
    c,
    u,
    o,
    d,
    f,
    p
  );
}
function a0(e) {
  for (var t = e; ; ) {
    var l = t.tag;
    if ((l === 0 || l === 11 || l === 15) && t.flags & 16384 && (l = t.updateQueue, l !== null && (l = l.stores, l !== null)))
      for (var n = 0; n < l.length; n++) {
        var a = l[n], s = a.getSnapshot;
        a = a.value;
        try {
          if (!Et(s(), a)) return !1;
        } catch {
          return !1;
        }
      }
    if (l = t.child, t.subtreeFlags & 16384 && l !== null)
      l.return = t, t = l;
    else {
      if (t === e) break;
      for (; t.sibling === null; ) {
        if (t.return === null || t.return === e) return !0;
        t = t.return;
      }
      t.sibling.return = t.return, t = t.sibling;
    }
  }
  return !0;
}
function Vl(e, t, l, n) {
  t = Ff(e, t), t &= ~Qi, t &= ~jn, e.suspendedLanes |= t, e.pingedLanes &= ~t, n && (e.warmLanes |= t), n = e.expirationTimes;
  for (var a = t; 0 < a; ) {
    var s = 31 - Ct(a), c = 1 << s;
    n[s] = -1, a &= ~c;
  }
  l !== 0 && If(e, l, t);
}
function bc() {
  return he & 6 ? !0 : (ks(0), !1);
}
function hd() {
  if (ue !== null) {
    if (ge === 0)
      var e = ue.return;
    else
      e = ue, yl = Dn = null, Fo(e), sa = null, ps = 0, e = ue;
    for (; e !== null; )
      Cm(e.alternate, e), e = e.return;
    ue = null;
  }
}
function va(e, t) {
  var l = e.timeoutHandle;
  return l !== -1 && (e.timeoutHandle = -1, T0(l)), l = e.cancelPendingCommit, l !== null && (e.cancelPendingCommit = null, l()), ul = 0, hd(), be = e, ue = l = xl(e.current, null), oe = t, ge = 0, bt = null, Gl = !1, Oa = Cs(e, t), fd = !1, pa = _t = Qi = jn = sn = Ae = 0, ht = cs = null, lo = !1, Cl = Ff(e, t), dc(), l;
}
function ep(e, t) {
  le = null, P.H = Hi, t === Ea || t === hc ? (t = pr(), ge = 3) : t === Vo ? (t = pr(), ge = 4) : ge = t === ad ? 8 : t !== null && typeof t == "object" && typeof t.then == "function" ? 6 : 1, bt = t, ue === null && (Ae = 1, qi(
    e,
    Ut(t, e.current)
  ));
}
function tp() {
  var e = tt.current;
  return e === null ? !0 : (oe & 4194048) === oe ? nt === null : (oe & 62914560) === oe || oe & 536870912 ? e === nt : !1;
}
function lp() {
  var e = P.H;
  return P.H = Hi, e === null ? Hi : e;
}
function np() {
  var e = P.A;
  return P.A = l0, e;
}
function $i() {
  Ae = 4, Gl || (oe & 4194048) !== oe && tt.current !== null || (Oa = !0), !(sn & 134217727) && !(jn & 134217727) || be === null || Vl(
    be,
    oe,
    _t,
    !1
  );
}
function Fc(e, t, l) {
  var n = he;
  he |= 2;
  var a = lp(), s = np();
  (be !== e || oe !== t) && (Ki = null, va(e, t)), t = !1;
  var c = Ae;
  e: do
    try {
      if (ge !== 0 && ue !== null) {
        var u = ue, o = bt;
        switch (ge) {
          case 8:
            hd(), c = 6;
            break e;
          case 3:
          case 2:
          case 9:
          case 6:
            tt.current === null && (t = !0);
            var d = ge;
            if (ge = 0, bt = null, ea(e, u, o, d), l && Oa) {
              c = 0;
              break e;
            }
            break;
          default:
            d = ge, ge = 0, bt = null, ea(e, u, o, d);
        }
      }
      s0(), c = Ae;
      break;
    } catch (f) {
      ep(e, f);
    }
  while (!0);
  return t && e.shellSuspendCounter++, yl = Dn = null, he = n, P.H = a, P.A = s, ue === null && (be = null, oe = 0, dc()), c;
}
function s0() {
  for (; ue !== null; ) ap(ue);
}
function i0(e, t) {
  var l = he;
  he |= 2;
  var n = lp(), a = np();
  be !== e || oe !== t ? (Ki = null, Zi = wt() + 500, va(e, t)) : Oa = Cs(
    e,
    t
  );
  e: do
    try {
      if (ge !== 0 && ue !== null) {
        t = ue;
        var s = bt;
        t: switch (ge) {
          case 1:
            ge = 0, bt = null, ea(e, t, s, 1);
            break;
          case 2:
          case 9:
            if (mr(s)) {
              ge = 0, bt = null, Yr(t);
              break;
            }
            t = function() {
              ge !== 2 && ge !== 9 || be !== e || (ge = 7), fl(e);
            }, s.then(t, t);
            break e;
          case 3:
            ge = 7;
            break e;
          case 4:
            ge = 5;
            break e;
          case 7:
            mr(s) ? (ge = 0, bt = null, Yr(t)) : (ge = 0, bt = null, ea(e, t, s, 7));
            break;
          case 5:
            var c = null;
            switch (ue.tag) {
              case 26:
                c = ue.memoizedState;
              case 5:
              case 27:
                var u = ue;
                if (c ? Tp(c) : u.stateNode.complete) {
                  ge = 0, bt = null;
                  var o = u.sibling;
                  if (o !== null) ue = o;
                  else {
                    var d = u.return;
                    d !== null ? (ue = d, Sc(d)) : ue = null;
                  }
                  break t;
                }
            }
            ge = 0, bt = null, ea(e, t, s, 5);
            break;
          case 6:
            ge = 0, bt = null, ea(e, t, s, 6);
            break;
          case 8:
            hd(), Ae = 6;
            break e;
          default:
            throw Error(A(462));
        }
      }
      c0();
      break;
    } catch (f) {
      ep(e, f);
    }
  while (!0);
  return yl = Dn = null, P.H = n, P.A = a, he = l, ue !== null ? 0 : (be = null, oe = 0, dc(), Ae);
}
function c0() {
  for (; ue !== null && !_g(); )
    ap(ue);
}
function ap(e) {
  var t = zm(e.alternate, e, Cl);
  e.memoizedProps = e.pendingProps, t === null ? Sc(e) : ue = t;
}
function Yr(e) {
  var t = e, l = t.alternate;
  switch (t.tag) {
    case 15:
    case 0:
      t = Or(
        l,
        t,
        t.pendingProps,
        t.type,
        void 0,
        oe
      );
      break;
    case 11:
      t = Or(
        l,
        t,
        t.pendingProps,
        t.type.render,
        t.ref,
        oe
      );
      break;
    case 5:
      Fo(t);
      var n = t;
      n === $e && (se ? (Ri(n), n.tag === 5 && n.stateNode != null && (Ne = n.stateNode)) : (Ri(n), se = !0));
    default:
      Cm(l, t), t = ue = Th(t, Cl), t = zm(l, t, Cl);
  }
  e.memoizedProps = e.pendingProps, t === null ? Sc(e) : ue = t;
}
function ea(e, t, l, n) {
  yl = Dn = null, Fo(t), sa = null, ps = 0;
  var a = t.return;
  try {
    if ($v(
      e,
      a,
      t,
      l,
      oe
    )) {
      Ae = 1, qi(
        e,
        Ut(l, e.current)
      ), ue = null;
      return;
    }
  } catch (s) {
    if (a !== null) throw ue = a, s;
    Ae = 1, qi(
      e,
      Ut(l, e.current)
    ), ue = null;
    return;
  }
  t.flags & 32768 ? (se || n === 1 ? e = !0 : Oa || oe & 536870912 ? e = !1 : (Gl = e = !0, (n === 2 || n === 9 || n === 3 || n === 6) && (n = tt.current, n !== null && n.tag === 13 && (n.flags |= 16384))), sp(t, e)) : Sc(t);
}
function Sc(e) {
  var t = e;
  do {
    if (t.flags & 32768) {
      sp(
        t,
        Gl
      );
      return;
    }
    e = t.return;
    var l = Iv(
      t.alternate,
      t,
      Cl
    );
    if (l !== null) {
      ue = l;
      return;
    }
    if (t = t.sibling, t !== null) {
      ue = t;
      return;
    }
    ue = t = e;
  } while (t !== null);
  Ae === 0 && (Ae = 5);
}
function sp(e, t) {
  do {
    var l = Pv(e.alternate, e);
    if (l !== null) {
      l.flags &= 32767, ue = l;
      return;
    }
    if (l = e.return, l !== null && (l.flags |= 32768, l.subtreeFlags = 0, l.deletions = null), !t && (e = e.sibling, e !== null)) {
      ue = e;
      return;
    }
    ue = e = l;
  } while (e !== null);
  Ae = 6, ue = null;
}
function Xr(e, t, l, n, a, s, c, u, o, d, f, p) {
  e.cancelPendingCommit = null;
  do
    jc();
  while (Te !== 0);
  if (he & 6) throw Error(A(327));
  if (t !== null) {
    if (t === e.current) throw Error(A(177));
    e === be && (ue = be = null, oe = 0), Mn = t, Kt = e, ul = l, ao = a, Wm = n, u0(
      e,
      t,
      l,
      c,
      u,
      o,
      p
    );
  }
}
function u0(e, t, l, n, a, s, c) {
  var u = t.lanes | t.childLanes;
  if (no = u, u |= Uo, kg(
    e,
    l,
    u,
    n,
    a,
    s
  ), oa = null, (l & 335544064) === l ? (da = Uv(e), n = 10262) : (da = null, n = 10256), t.subtreeFlags & n || t.flags & n ? (e.callbackNode = null, e.callbackPriority = 0, m0(Ci, function() {
    return uo(), null;
  })) : (e.callbackNode = null, e.callbackPriority = 0), Yi = !1, n = (t.flags & 13878) !== 0, t.subtreeFlags & 13878 || n) {
    n = P.T, P.T = null, a = me.p, me.p = 2, s = he, he |= 4;
    try {
      e0(e, t, l);
    } finally {
      he = s, me.p = a, P.T = n;
    }
  }
  Te = 1, Yi ? ua = k0(
    c,
    e.containerInfo,
    da,
    so,
    io,
    d0,
    co,
    uo,
    o0
  ) : (so(), io(), co());
}
function o0(e) {
  if (Te !== 0) {
    var t = Kt.onRecoverableError;
    t(e, { componentStack: null });
  }
}
function d0() {
  Te === 3 && (Te = 0, Xm(Mn, Kt), Te = 4);
}
function so() {
  if (Te === 1) {
    Te = 0;
    var e = Kt, t = Mn, l = ul, n = (t.flags & 13878) !== 0;
    if (t.subtreeFlags & 13878 || n) {
      n = P.T, P.T = null;
      var a = me.p;
      me.p = 2;
      var s = he;
      he |= 4;
      try {
        $a = Xi = !1, Vm(t, e, l), l = ho;
        var c = bh(e.containerInfo), u = l.focusedElem, o = l.selectionRange;
        if (c !== u && u && u.ownerDocument && xh(
          u.ownerDocument.documentElement,
          u
        )) {
          if (o !== null && Do(u)) {
            var d = o.start, f = o.end;
            if (f === void 0 && (f = d), "selectionStart" in u)
              u.selectionStart = d, u.selectionEnd = Math.min(
                f,
                u.value.length
              );
            else {
              var p = u.ownerDocument || document, h = p && p.defaultView || window;
              if (h.getSelection) {
                var r = h.getSelection(), y = u.textContent.length, S = Math.min(o.start, y), w = o.end === void 0 ? S : Math.min(o.end, y);
                !r.extend && S > w && (c = w, w = S, S = c);
                var x = ir(
                  u,
                  S
                ), m = ir(
                  u,
                  w
                );
                if (x && m && (r.rangeCount !== 1 || r.anchorNode !== x.node || r.anchorOffset !== x.offset || r.focusNode !== m.node || r.focusOffset !== m.offset)) {
                  var g = p.createRange();
                  g.setStart(x.node, x.offset), r.removeAllRanges(), S > w ? (r.addRange(g), r.extend(m.node, m.offset)) : (g.setEnd(m.node, m.offset), r.addRange(g));
                }
              }
            }
          }
          for (p = [], r = u; r = r.parentNode; )
            r.nodeType === 1 && p.push({
              element: r,
              left: r.scrollLeft,
              top: r.scrollTop
            });
          for (typeof u.focus == "function" && u.focus(), u = 0; u < p.length; u++) {
            var v = p[u];
            v.element.scrollLeft = v.left, v.element.scrollTop = v.top;
          }
        }
        ja = !!fo, ho = fo = null;
      } finally {
        he = s, me.p = a, P.T = n;
      }
    }
    e.current = t, Te = 2;
  }
}
function io() {
  if (Te === 2) {
    Te = 0;
    var e = Kt, t = Mn, l = (t.flags & 8772) !== 0;
    if (t.subtreeFlags & 8772 || l) {
      l = P.T, P.T = null;
      var n = me.p;
      me.p = 2;
      var a = he;
      he |= 4;
      try {
        Um(e, t.alternate, t);
      } finally {
        he = a, me.p = n, P.T = l;
      }
    }
    Te = 3;
  }
}
function co() {
  if (Te === 4 || Te === 3) {
    Te = 0;
    var e = ua;
    ua = null, wg();
    var t = Kt, l = Mn, n = ul, a = Wm, s = (n & 335544064) === n ? 10262 : 10256;
    if (l.subtreeFlags & s || l.flags & s ? Te = 5 : (Te = 0, Mn = Kt = null, ip(t, t.pendingLanes)), s = t.pendingLanes, s === 0 && (Wl = null), Eo(n), l = l.stateNode, zt && typeof zt.onCommitFiberRoot == "function")
      try {
        zt.onCommitFiberRoot(
          zs,
          l,
          void 0,
          (l.current.flags & 128) === 128
        );
      } catch {
      }
    if (a !== null) {
      l = P.T, s = me.p, me.p = 2, P.T = null;
      try {
        for (var c = t.onRecoverableError, u = 0; u < a.length; u++) {
          var o = a[u];
          c(o.value, {
            componentStack: o.stack
          });
        }
      } finally {
        P.T = l, me.p = s;
      }
    }
    if (a = oa, c = da, da = null, a !== null && (oa = null, c === null && (c = []), e !== null))
      for (o = 0; o < a.length; o++)
        l = (0, a[o])(
          c
        ), l !== void 0 && e.finished.finally(l);
    ul & 3 && jc(), fl(t), s = t.pendingLanes, n & 261930 && s & 42 ? t === yi ? us++ : (us = 0, yi = t) : (us = 0, yi = null), ks(0);
  }
}
function ip(e, t) {
  (e.pooledCacheLanes &= t) === 0 && (t = e.pooledCache, t != null && (e.pooledCache = null, Os(t)));
}
function jc() {
  return ua !== null && (ua.skipTransition(), ua = null), so(), io(), co(), uo();
}
function uo() {
  if (Te !== 5) return !1;
  var e = Kt, t = no;
  no = 0;
  var l = Eo(ul), n = P.T, a = me.p;
  try {
    me.p = 32 > l ? 32 : l, P.T = null, l = ao, ao = null;
    var s = Kt, c = ul;
    if (Te = 0, Mn = Kt = null, ul = 0, he & 6) throw Error(A(331));
    var u = he;
    if (he |= 4, $m(s.current), Qm(
      s,
      s.current,
      c,
      l
    ), he = u, ks(0, !1), zt && typeof zt.onPostCommitFiberRoot == "function")
      try {
        zt.onPostCommitFiberRoot(zs, s);
      } catch {
      }
    return !0;
  } finally {
    me.p = a, P.T = n, ip(e, t);
  }
}
function Qr(e, t, l) {
  t = Ut(l, t), t = Gu(e.stateNode, t, 2), e = $l(e, t, 2), e !== null && (Ts(e, 2), fl(e));
}
function ye(e, t, l) {
  if (e.tag === 3)
    Qr(e, e, l);
  else
    for (; t !== null; ) {
      if (t.tag === 3) {
        Qr(
          t,
          e,
          l
        );
        break;
      } else if (t.tag === 1) {
        var n = t.stateNode;
        if (typeof t.type.getDerivedStateFromError == "function" || typeof n.componentDidCatch == "function" && (Wl === null || !Wl.has(n))) {
          e = Ut(l, e), l = Sm(2), n = $l(t, l, 2), n !== null && (jm(
            l,
            n,
            t,
            e
          ), Ts(n, 2), fl(n));
          break;
        }
      }
      t = t.return;
    }
}
function Wc(e, t, l) {
  var n = e.pingCache;
  if (n === null) {
    n = e.pingCache = new n0();
    var a = /* @__PURE__ */ new Set();
    n.set(t, a);
  } else
    a = n.get(t), a === void 0 && (a = /* @__PURE__ */ new Set(), n.set(t, a));
  a.has(l) || (fd = !0, a.add(l), e = r0.bind(null, e, t, l), t.then(e, e));
}
function r0(e, t, l) {
  var n = e.pingCache;
  n !== null && n.delete(t), e.pingedLanes |= e.suspendedLanes & l, e.warmLanes &= ~l, be === e && (oe & l) === l && (Ae === 4 || Ae === 3 && (oe & 62914560) === oe && 300 > wt() - xc ? he & 2 ? Qi |= l : va(e, 0) : Qi |= l, pa === oe && (pa = 0)), fl(e);
}
function cp(e, t) {
  t === 0 && (t = Wf()), e = kn(e, t), e !== null && (Ts(e, t), fl(e));
}
function f0(e) {
  var t = e.memoizedState, l = 0;
  t !== null && (l = t.retryLane), cp(e, l);
}
function h0(e, t) {
  var l = 0;
  switch (e.tag) {
    case 31:
    case 13:
      var n = e.stateNode, a = e.memoizedState;
      a !== null && (l = a.retryLane);
      break;
    case 19:
      n = e.stateNode;
      break;
    case 22:
      n = e.stateNode._retryCache;
      break;
    default:
      throw Error(A(314));
  }
  n !== null && n.delete(t), cp(e, l);
}
function m0(e, t) {
  return Co(e, t);
}
var ya = null, Vn = null, oo = !1, Ji = !1, Ic = !1, Yl = 0;
function fl(e) {
  e !== Vn && e.next === null && (Vn === null ? ya = Vn = e : Vn = Vn.next = e), Ji = !0, oo || (oo = !0, g0());
}
function ks(e, t) {
  if (!Ic && Ji) {
    Ic = !0;
    do
      for (var l = !1, n = ya; n !== null; ) {
        if (e !== 0) {
          var a = n.pendingLanes;
          if (a === 0) var s = 0;
          else {
            var c = n.suspendedLanes, u = n.pingedLanes;
            s = (1 << 31 - Ct(42 | e) + 1) - 1, s &= a & ~(c & ~u), s = s & 201326741 ? s & 201326741 | 1 : s ? s | 2 : 0;
          }
          s !== 0 && (l = !0, Zr(n, s));
        } else
          s = oe, s = sc(
            n,
            n === be ? s : 0,
            n.cancelPendingCommit !== null || n.timeoutHandle !== -1
          ), !(s & 3) || Cs(n, s) || (l = !0, Zr(n, s));
        n = n.next;
      }
    while (l);
    Ic = !1;
  }
}
function p0() {
  up();
}
function up() {
  Ji = oo = !1;
  var e = 0;
  Yl !== 0 && C0() && (e = Yl);
  for (var t = wt(), l = null, n = ya; n !== null; ) {
    var a = n.next, s = op(n, t);
    s === 0 ? (n.next = null, l === null ? ya = a : l.next = a, a === null && (Vn = l)) : (l = n, (e !== 0 || s & 3) && (Ji = !0)), n = a;
  }
  Te !== 0 && Te !== 5 || ks(e), Yl !== 0 && (Yl = 0);
}
function op(e, t) {
  for (var l = e.suspendedLanes, n = e.pingedLanes, a = e.expirationTimes, s = e.pendingLanes & -62914561; 0 < s; ) {
    var c = 31 - Ct(s), u = 1 << c, o = a[c];
    o === -1 ? (!(u & l) || u & n) && (a[c] = Ag(u, t)) : o <= t && (e.expiredLanes |= u), s &= ~u;
  }
  if (t = be, l = oe, l = sc(
    e,
    e === t ? l : 0,
    e.cancelPendingCommit !== null || e.timeoutHandle !== -1
  ), n = e.callbackNode, l === 0 || e === t && (ge === 2 || ge === 9) || e.cancelPendingCommit !== null)
    return n !== null && n !== null && Ec(n), e.callbackNode = null, e.callbackPriority = 0;
  if (!(l & 3) || Cs(e, l)) {
    if (t = l & -l, t === e.callbackPriority) return t;
    switch (n !== null && Ec(n), Eo(l)) {
      case 2:
      case 8:
        l = $f;
        break;
      case 32:
        l = Ci;
        break;
      case 268435456:
        l = Jf;
        break;
      default:
        l = Ci;
    }
    return n = dp.bind(null, e), l = Co(l, n), e.callbackPriority = t, e.callbackNode = l, t;
  }
  return n !== null && n !== null && Ec(n), e.callbackPriority = 2, e.callbackNode = null, 2;
}
function dp(e, t) {
  if (Te !== 0 && Te !== 5)
    return e.callbackNode = null, e.callbackPriority = 0, null;
  var l = e.callbackNode;
  if (jc() && e.callbackNode !== l)
    return null;
  var n = oe;
  return n = sc(
    e,
    e === be ? n : 0,
    e.cancelPendingCommit !== null || e.timeoutHandle !== -1
  ), n === 0 ? null : (Pm(e, n, t), op(e, wt()), e.callbackNode != null && e.callbackNode === l ? dp.bind(null, e) : null);
}
function Zr(e, t) {
  if (jc()) return null;
  Pm(e, t, !0);
}
function g0() {
  E0(function() {
    he & 6 ? Co(
      Kf,
      p0
    ) : up();
  });
}
function md() {
  if (Yl === 0) {
    var e = zn;
    e === 0 && (e = Hs, Hs <<= 1, !(Hs & 261888) && (Hs = 256)), Yl = e;
  }
  return Yl;
}
function Kr(e) {
  return e == null || typeof e == "symbol" || typeof e == "boolean" ? null : typeof e == "function" ? e : ii(e);
}
function v0(e, t, l, n, a) {
  if (t === "submit" && l && l.stateNode === a) {
    var s = Kr(
      (a[yt] || null).action
    ), c = n.submitter;
    c && (t = (t = c[yt] || null) ? Kr(t.formAction) : c.getAttribute("formAction"), t !== null && (s = t, c = null));
    var u = new cc(
      "action",
      "action",
      null,
      n,
      a
    );
    e.push({
      event: u,
      listeners: [
        {
          instance: null,
          listener: function() {
            if (n.defaultPrevented) {
              if (Yl !== 0) {
                var o = new FormData(a, c);
                Hu(
                  l,
                  {
                    pending: !0,
                    data: o,
                    method: a.method,
                    action: s
                  },
                  null,
                  o
                );
              }
            } else
              typeof s == "function" && (u.preventDefault(), o = new FormData(a, c), Hu(
                l,
                {
                  pending: !0,
                  data: o,
                  method: a.method,
                  action: s
                },
                s,
                o
              ));
          },
          currentTarget: a
        }
      ]
    });
  }
}
for (var Pc = 0; Pc < Tu.length; Pc++) {
  var eu = Tu[Pc], y0 = eu.toLowerCase(), x0 = eu[0].toUpperCase() + eu.slice(1);
  $t(
    y0,
    "on" + x0
  );
}
$t(jh, "onAnimationEnd");
$t(Nh, "onAnimationIteration");
$t(_h, "onAnimationStart");
$t("dblclick", "onDoubleClick");
$t("focusin", "onFocus");
$t("focusout", "onBlur");
$t(Tv, "onTransitionRun");
$t(Ev, "onTransitionStart");
$t(Mv, "onTransitionCancel");
$t(wh, "onTransitionEnd");
fa("onMouseEnter", ["mouseout", "mouseover"]);
fa("onMouseLeave", ["mouseout", "mouseover"]);
fa("onPointerEnter", ["pointerout", "pointerover"]);
fa("onPointerLeave", ["pointerout", "pointerover"]);
Rn(
  "onChange",
  "change click focusin focusout input keydown keyup selectionchange".split(" ")
);
Rn(
  "onSelect",
  "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(
    " "
  )
);
Rn("onBeforeInput", [
  "compositionend",
  "keypress",
  "textInput",
  "paste"
]);
Rn(
  "onCompositionEnd",
  "compositionend focusout keydown keypress keyup mousedown".split(" ")
);
Rn(
  "onCompositionStart",
  "compositionstart focusout keydown keypress keyup mousedown".split(" ")
);
Rn(
  "onCompositionUpdate",
  "compositionupdate focusout keydown keypress keyup mousedown".split(" ")
);
var ys = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(
  " "
), b0 = new Set(
  "beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(ys)
);
function rp(e, t) {
  t = (t & 4) !== 0;
  for (var l = 0; l < e.length; l++) {
    var n = e[l], a = n.event;
    n = n.listeners;
    e: {
      var s = void 0;
      if (t)
        for (var c = n.length - 1; 0 <= c; c--) {
          var u = n[c], o = u.instance, d = u.currentTarget;
          if (u = u.listener, o !== s && a.isPropagationStopped())
            break e;
          s = u, a.currentTarget = d;
          try {
            s(a);
          } catch (f) {
            Ei(f);
          }
          a.currentTarget = null, s = o;
        }
      else
        for (c = 0; c < n.length; c++) {
          if (u = n[c], o = u.instance, d = u.currentTarget, u = u.listener, o !== s && a.isPropagationStopped())
            break e;
          s = u, a.currentTarget = d;
          try {
            s(a);
          } catch (f) {
            Ei(f);
          }
          a.currentTarget = null, s = o;
        }
    }
  }
}
function ce(e, t) {
  var l = t[Vd];
  l === void 0 && (l = t[Vd] = /* @__PURE__ */ new Set());
  var n = e + "__bubble";
  l.has(n) || (fp(t, e, 2, !1), l.add(n));
}
function tu(e, t, l) {
  var n = 0;
  t && (n |= 4), fp(
    l,
    e,
    n,
    t
  );
}
var Is = "_reactListening" + Math.random().toString(36).slice(2);
function pd(e) {
  if (!e[Is]) {
    e[Is] = !0, nh.forEach(function(l) {
      l !== "selectionchange" && (b0.has(l) || tu(l, !1, e), tu(l, !0, e));
    });
    var t = e.nodeType === 9 ? e : e.ownerDocument;
    t === null || t[Is] || (t[Is] = !0, tu("selectionchange", !1, t));
  }
}
function fp(e, t, l, n) {
  switch (Dp(t)) {
    case 2:
      var a = fy;
      break;
    case 8:
      a = hy;
      break;
    default:
      a = jd;
  }
  l = a.bind(
    null,
    t,
    l,
    e
  ), a = void 0, !_u || t !== "touchstart" && t !== "touchmove" && t !== "wheel" || (a = !0), n ? a !== void 0 ? e.addEventListener(t, l, {
    capture: !0,
    passive: a
  }) : e.addEventListener(t, l, !0) : a !== void 0 ? e.addEventListener(t, l, {
    passive: a
  }) : e.addEventListener(t, l, !1);
}
function lu(e, t, l, n, a) {
  var s = n;
  if (!(t & 1) && !(t & 2) && n !== null)
    e: for (; ; ) {
      if (n === null) return;
      var c = n.tag;
      if (c === 3 || c === 4) {
        var u = n.stateNode.containerInfo;
        if (u === a) break;
        if (c === 4)
          for (c = n.return; c !== null; ) {
            var o = c.tag;
            if ((o === 3 || o === 4) && c.stateNode.containerInfo === a)
              return;
            c = c.return;
          }
        for (; u !== null; ) {
          if (c = gn(u), c === null) return;
          if (o = c.tag, o === 5 || o === 6 || o === 26 || o === 27) {
            n = s = c;
            continue e;
          }
          u = u.parentNode;
        }
      }
      n = n.return;
    }
  rh(function() {
    var d = s, f = Oo(l), p = [];
    e: {
      var h = zh.get(e);
      if (h !== void 0) {
        var r = cc, y = e;
        switch (e) {
          case "keypress":
            if (ui(l) === 0) break e;
          case "keydown":
          case "keyup":
            r = av;
            break;
          case "focusin":
            y = "focus", r = Dc;
            break;
          case "focusout":
            y = "blur", r = Dc;
            break;
          case "beforeblur":
          case "afterblur":
            r = Dc;
            break;
          case "click":
            if (l.button === 2) break e;
          case "auxclick":
          case "dblclick":
          case "mousedown":
          case "mousemove":
          case "mouseup":
          case "mouseout":
          case "mouseover":
          case "contextmenu":
            r = Fd;
            break;
          case "drag":
          case "dragend":
          case "dragenter":
          case "dragexit":
          case "dragleave":
          case "dragover":
          case "dragstart":
          case "drop":
            r = Zg;
            break;
          case "touchcancel":
          case "touchend":
          case "touchmove":
          case "touchstart":
            r = ov;
            break;
          case jh:
          case Nh:
          case _h:
            r = Jg;
            break;
          case wh:
            r = rv;
            break;
          case "scroll":
          case "scrollend":
            r = Xg;
            break;
          case "wheel":
            r = hv;
            break;
          case "copy":
          case "cut":
          case "paste":
            r = Wg;
            break;
          case "gotpointercapture":
          case "lostpointercapture":
          case "pointercancel":
          case "pointerdown":
          case "pointermove":
          case "pointerout":
          case "pointerover":
          case "pointerup":
            r = Id;
            break;
          case "submit":
            r = cv;
            break;
          case "toggle":
          case "beforetoggle":
            r = pv;
        }
        var S = (t & 4) !== 0, w = !S && (e === "scroll" || e === "scrollend"), x = S ? h !== null ? h + "Capture" : null : h;
        S = [];
        for (var m = d, g; m !== null; ) {
          var v = m;
          if (g = v.stateNode, v = v.tag, v !== 5 && v !== 26 && v !== 27 || g === null || x === null || (v = ds(m, x), v != null && S.push(
            xs(m, v, g)
          )), w) break;
          m = m.return;
        }
        0 < S.length && (h = new r(
          h,
          y,
          null,
          l,
          f
        ), p.push({ event: h, listeners: S }));
      }
    }
    if (!(t & 7)) {
      e: {
        if (r = e === "mouseover" || e === "pointerover", h = e === "mouseout" || e === "pointerout", r && l !== Nu && (y = l.relatedTarget || l.fromElement) && (gn(y) || y[Ca]))
          break e;
        (h || r) && (y = f.window === f ? f : (r = f.ownerDocument) ? r.defaultView || r.parentWindow : window, h ? (r = l.relatedTarget || l.toElement, h = d, r = r ? gn(r) : null, r !== null && (w = ws(r), S = r.tag, r !== w || S !== 5 && S !== 27 && S !== 6) && (r = null)) : (h = null, r = d), h !== r && (S = Fd, v = "onMouseLeave", x = "onMouseEnter", m = "mouse", (e === "pointerout" || e === "pointerover") && (S = Id, v = "onPointerLeave", x = "onPointerEnter", m = "pointer"), w = h == null ? y : Za(h), g = r == null ? y : Za(r), y = new S(
          v,
          m + "leave",
          h,
          l,
          f
        ), y.target = w, y.relatedTarget = g, v = null, gn(f) === d && (S = new S(
          x,
          m + "enter",
          r,
          l,
          f
        ), S.target = g, S.relatedTarget = w, v = S), w = v, S = h && r ? ru(
          h,
          r,
          S0
        ) : null, h !== null && $r(
          p,
          y,
          h,
          S,
          !1
        ), r !== null && w !== null && $r(
          p,
          w,
          r,
          S,
          !0
        )));
      }
      e: {
        if (h = d ? Za(d) : window, r = h.nodeName && h.nodeName.toLowerCase(), r === "select" || r === "input" && h.type === "file")
          var _ = lr;
        else if (tr(h))
          if (vh)
            _ = wv;
          else {
            _ = Nv;
            var T = jv;
          }
        else
          r = h.nodeName, !r || r.toLowerCase() !== "input" || h.type !== "checkbox" && h.type !== "radio" ? d && Mo(d.elementType) && (_ = lr) : _ = _v;
        if (_ && (_ = _(e, d))) {
          gh(
            p,
            _,
            l,
            f
          );
          break e;
        }
        T && T(e, h, d);
      }
      switch (T = d ? Za(d) : window, e) {
        case "focusin":
          (tr(T) || T.contentEditable === "true") && ($n = T, zu = d, Ia = null);
          break;
        case "focusout":
          Ia = zu = $n = null;
          break;
        case "mousedown":
          Cu = !0;
          break;
        case "contextmenu":
        case "mouseup":
        case "dragend":
          Cu = !1, cr(p, l, f);
          break;
        case "selectionchange":
          if (Cv) break;
        case "keydown":
        case "keyup":
          cr(p, l, f);
      }
      var z;
      if (ko)
        e: {
          switch (e) {
            case "compositionstart":
              var j = "onCompositionStart";
              break e;
            case "compositionend":
              j = "onCompositionEnd";
              break e;
            case "compositionupdate":
              j = "onCompositionUpdate";
              break e;
          }
          j = void 0;
        }
      else
        Kn ? mh(e, l) && (j = "onCompositionEnd") : e === "keydown" && l.keyCode === 229 && (j = "onCompositionStart");
      j && (hh && l.locale !== "ko" && (Kn || j !== "onCompositionStart" ? j === "onCompositionEnd" && Kn && (z = fh()) : (Hl = f, Ro = "value" in Hl ? Hl.value : Hl.textContent, Kn = !0)), T = Fi(d, j), 0 < T.length && (j = new Wd(
        j,
        e,
        null,
        l,
        f
      ), p.push({ event: j, listeners: T }), z ? j.data = z : (z = ph(l), z !== null && (j.data = z)))), (z = vv ? yv(e, l) : xv(e, l)) && (j = Fi(d, "onBeforeInput"), 0 < j.length && (T = new Wd(
        "onBeforeInput",
        "beforeinput",
        null,
        l,
        f
      ), p.push({
        event: T,
        listeners: j
      }), T.data = z)), v0(
        p,
        e,
        d,
        l,
        f
      );
    }
    rp(p, t);
  });
}
function xs(e, t, l) {
  return {
    instance: e,
    listener: t,
    currentTarget: l
  };
}
function Fi(e, t) {
  for (var l = t + "Capture", n = []; e !== null; ) {
    var a = e, s = a.stateNode;
    if (a = a.tag, a !== 5 && a !== 26 && a !== 27 || s === null || (a = ds(e, l), a != null && n.unshift(
      xs(e, a, s)
    ), a = ds(e, t), a != null && n.push(
      xs(e, a, s)
    )), e.tag === 3) return n;
    e = e.return;
  }
  return [];
}
function S0(e) {
  if (e === null) return null;
  do
    e = e.return;
  while (e && e.tag !== 5 && e.tag !== 27);
  return e || null;
}
function $r(e, t, l, n, a) {
  for (var s = t._reactName, c = []; l !== null && l !== n; ) {
    var u = l, o = u.alternate, d = u.stateNode;
    if (u = u.tag, o !== null && o === n) break;
    u !== 5 && u !== 26 && u !== 27 || d === null || (o = d, a ? (d = ds(l, s), d != null && c.unshift(
      xs(l, d, o)
    )) : a || (d = ds(l, s), d != null && c.push(
      xs(l, d, o)
    ))), l = l.return;
  }
  c.length !== 0 && e.push({ event: t, listeners: c });
}
var j0 = /\r\n?/g, N0 = /\u0000|\uFFFD/g;
function Jr(e) {
  return (typeof e == "string" ? e : "" + e).replace(j0, `
`).replace(N0, "");
}
function hp(e, t) {
  return t = Jr(t), Jr(e) === t;
}
function ve(e, t, l, n, a, s) {
  switch (l) {
    case "children":
      if (typeof n == "string")
        t === "body" || t === "textarea" && n === "" || ha(e, n);
      else if (typeof n == "number" || typeof n == "bigint")
        t !== "body" && ha(e, "" + n);
      else return;
      break;
    case "className":
      Vs(e, "class", n);
      break;
    case "tabIndex":
      Vs(e, "tabindex", n);
      break;
    case "dir":
    case "role":
    case "viewBox":
    case "width":
    case "height":
      Vs(e, l, n);
      break;
    case "style":
      dh(e, n, s);
      return;
    case "data":
      if (t !== "object") {
        Vs(e, "data", n);
        break;
      }
    case "src":
    case "href":
      if (n === "" && (t !== "a" || l !== "href")) {
        e.removeAttribute(l);
        break;
      }
      if (n == null || typeof n == "function" || typeof n == "symbol" || typeof n == "boolean") {
        e.removeAttribute(l);
        break;
      }
      n = ii(n), e.setAttribute(l, n);
      break;
    case "action":
    case "formAction":
      if (typeof n == "function") {
        e.setAttribute(
          l,
          "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')"
        );
        break;
      } else
        typeof s == "function" && (l === "formAction" ? (t !== "input" && ve(e, t, "name", a.name, a, null), ve(
          e,
          t,
          "formEncType",
          a.formEncType,
          a,
          null
        ), ve(
          e,
          t,
          "formMethod",
          a.formMethod,
          a,
          null
        ), ve(
          e,
          t,
          "formTarget",
          a.formTarget,
          a,
          null
        )) : (ve(e, t, "encType", a.encType, a, null), ve(e, t, "method", a.method, a, null), ve(e, t, "target", a.target, a, null)));
      if (n == null || typeof n == "symbol" || typeof n == "boolean") {
        e.removeAttribute(l);
        break;
      }
      n = ii(n), e.setAttribute(l, n);
      break;
    case "onClick":
      n != null && (e.onclick = al);
      return;
    case "onScroll":
      n != null && ce("scroll", e);
      return;
    case "onScrollEnd":
      n != null && ce("scrollend", e);
      return;
    case "dangerouslySetInnerHTML":
      if (n != null) {
        if (typeof n != "object" || !("__html" in n))
          throw Error(A(61));
        if (l = n.__html, l != null) {
          if (a.children != null) throw Error(A(60));
          s?.__html !== l && (e.innerHTML = l);
        }
      }
      break;
    case "multiple":
      e.multiple = n && typeof n != "function" && typeof n != "symbol";
      break;
    case "muted":
      e.muted = n && typeof n != "function" && typeof n != "symbol";
      break;
    case "suppressContentEditableWarning":
    case "suppressHydrationWarning":
    case "defaultValue":
    case "defaultChecked":
    case "innerHTML":
    case "ref":
      break;
    case "autoFocus":
      break;
    case "xlinkHref":
      if (n == null || typeof n == "function" || typeof n == "boolean" || typeof n == "symbol") {
        e.removeAttribute("xlink:href");
        break;
      }
      l = ii(n), e.setAttributeNS(
        "http://www.w3.org/1999/xlink",
        "xlink:href",
        l
      );
      break;
    case "contentEditable":
    case "spellCheck":
    case "draggable":
    case "value":
    case "autoReverse":
    case "externalResourcesRequired":
    case "focusable":
    case "preserveAlpha":
      n != null && typeof n != "function" && typeof n != "symbol" ? e.setAttribute(l, n) : e.removeAttribute(l);
      break;
    case "inert":
    case "allowFullScreen":
    case "async":
    case "autoPlay":
    case "controls":
    case "credentialless":
    case "default":
    case "defer":
    case "disabled":
    case "disablePictureInPicture":
    case "disableRemotePlayback":
    case "formNoValidate":
    case "hidden":
    case "loop":
    case "noModule":
    case "noValidate":
    case "open":
    case "playsInline":
    case "readOnly":
    case "required":
    case "reversed":
    case "scoped":
    case "seamless":
    case "itemScope":
      n && typeof n != "function" && typeof n != "symbol" ? e.setAttribute(l, "") : e.removeAttribute(l);
      break;
    case "capture":
    case "download":
      n === !0 ? e.setAttribute(l, "") : n !== !1 && n != null && typeof n != "function" && typeof n != "symbol" ? e.setAttribute(l, n) : e.removeAttribute(l);
      break;
    case "cols":
    case "rows":
    case "size":
    case "span":
      n != null && typeof n != "function" && typeof n != "symbol" && !isNaN(n) && 1 <= n ? e.setAttribute(l, n) : e.removeAttribute(l);
      break;
    case "rowSpan":
    case "start":
      n == null || typeof n == "function" || typeof n == "symbol" || isNaN(n) ? e.removeAttribute(l) : e.setAttribute(l, n);
      break;
    case "popover":
      ce("beforetoggle", e), ce("toggle", e), si(e, "popover", n);
      break;
    case "xlinkActuate":
      pl(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:actuate",
        n
      );
      break;
    case "xlinkArcrole":
      pl(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:arcrole",
        n
      );
      break;
    case "xlinkRole":
      pl(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:role",
        n
      );
      break;
    case "xlinkShow":
      pl(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:show",
        n
      );
      break;
    case "xlinkTitle":
      pl(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:title",
        n
      );
      break;
    case "xlinkType":
      pl(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:type",
        n
      );
      break;
    case "xmlBase":
      pl(
        e,
        "http://www.w3.org/XML/1998/namespace",
        "xml:base",
        n
      );
      break;
    case "xmlLang":
      pl(
        e,
        "http://www.w3.org/XML/1998/namespace",
        "xml:lang",
        n
      );
      break;
    case "xmlSpace":
      pl(
        e,
        "http://www.w3.org/XML/1998/namespace",
        "xml:space",
        n
      );
      break;
    case "is":
      si(e, "is", n);
      break;
    case "innerText":
    case "textContent":
      return;
    default:
      if (!(2 < l.length) || l[0] !== "o" && l[0] !== "O" || l[1] !== "n" && l[1] !== "N")
        l = Vg.get(l) || l, si(e, l, n);
      else return;
  }
  fe = !0;
}
function ro(e, t, l, n, a, s) {
  switch (l) {
    case "style":
      dh(e, n, s);
      return;
    case "dangerouslySetInnerHTML":
      if (n != null) {
        if (typeof n != "object" || !("__html" in n))
          throw Error(A(61));
        if (l = n.__html, l != null) {
          if (a.children != null) throw Error(A(60));
          s?.__html !== l && (e.innerHTML = l);
        }
      }
      break;
    case "children":
      if (typeof n == "string") ha(e, n);
      else if (typeof n == "number" || typeof n == "bigint")
        ha(e, "" + n);
      else return;
      break;
    case "onScroll":
      n != null && ce("scroll", e);
      return;
    case "onScrollEnd":
      n != null && ce("scrollend", e);
      return;
    case "onClick":
      n != null && (e.onclick = al);
      return;
    case "suppressContentEditableWarning":
    case "suppressHydrationWarning":
    case "innerHTML":
    case "ref":
      return;
    case "innerText":
    case "textContent":
      return;
    default:
      if (!ah.hasOwnProperty(l))
        e: {
          if (l[0] === "o" && l[1] === "n" && (a = l.endsWith("Capture"), s = l.slice(2, a ? l.length - 7 : void 0), t = e[yt] || null, t = t != null ? t[l] : null, typeof t == "function" && e.removeEventListener(s, t, a), typeof n == "function")) {
            typeof t != "function" && t !== null && (l in e ? e[l] = null : e.hasAttribute(l) && e.removeAttribute(l)), e.addEventListener(s, n, a);
            break e;
          }
          fe = !0, l in e ? e[l] = n : n === !0 ? e.setAttribute(l, "") : si(e, l, n);
        }
      return;
  }
  fe = !0;
}
function et(e, t, l) {
  switch (t) {
    case "div":
    case "span":
    case "svg":
    case "path":
    case "a":
    case "g":
    case "p":
    case "li":
      break;
    case "img":
      ce("error", e), ce("load", e);
      var n = !1, a = !1, s;
      for (s in l)
        if (l.hasOwnProperty(s)) {
          var c = l[s];
          if (c != null)
            switch (s) {
              case "src":
                n = !0;
                break;
              case "srcSet":
                a = !0;
                break;
              case "children":
              case "dangerouslySetInnerHTML":
                throw Error(A(137, t));
              default:
                ve(e, t, s, c, l, null);
            }
        }
      a && ve(e, t, "srcSet", l.srcSet, l, null), n && ve(e, t, "src", l.src, l, null);
      return;
    case "input":
      ce("invalid", e);
      var u = s = c = a = null, o = null, d = null;
      for (n in l)
        if (l.hasOwnProperty(n)) {
          var f = l[n];
          if (f != null)
            switch (n) {
              case "name":
                a = f;
                break;
              case "type":
                c = f;
                break;
              case "checked":
                o = f;
                break;
              case "defaultChecked":
                d = f;
                break;
              case "value":
                s = f;
                break;
              case "defaultValue":
                u = f;
                break;
              case "children":
              case "dangerouslySetInnerHTML":
                if (f != null)
                  throw Error(A(137, t));
                break;
              default:
                ve(e, t, n, f, l, null);
            }
        }
      ch(
        e,
        s,
        u,
        o,
        d,
        c,
        a,
        !1
      );
      return;
    case "select":
      ce("invalid", e), n = c = s = null;
      for (a in l)
        if (l.hasOwnProperty(a) && (u = l[a], u != null))
          switch (a) {
            case "value":
              s = u;
              break;
            case "defaultValue":
              c = u;
              break;
            case "multiple":
              n = u;
            default:
              ve(e, t, a, u, l, null);
          }
      t = s, l = c, e.multiple = !!n, t != null ? la(e, !!n, t, !1) : l != null && la(e, !!n, l, !0);
      return;
    case "textarea":
      ce("invalid", e), s = a = n = null;
      for (c in l)
        if (l.hasOwnProperty(c) && (u = l[c], u != null))
          switch (c) {
            case "value":
              n = u;
              break;
            case "defaultValue":
              a = u;
              break;
            case "children":
              s = u;
              break;
            case "dangerouslySetInnerHTML":
              if (u != null) throw Error(A(91));
              break;
            default:
              ve(e, t, c, u, l, null);
          }
      oh(e, n, a, s);
      return;
    case "option":
      for (o in l)
        if (l.hasOwnProperty(o) && (n = l[o], n != null))
          switch (o) {
            case "selected":
              e.selected = n && typeof n != "function" && typeof n != "symbol";
              break;
            default:
              ve(e, t, o, n, l, null);
          }
      return;
    case "dialog":
      ce("beforetoggle", e), ce("toggle", e), ce("cancel", e), ce("close", e);
      break;
    case "iframe":
    case "object":
      ce("load", e);
      break;
    case "video":
    case "audio":
      for (n = 0; n < ys.length; n++)
        ce(ys[n], e);
      break;
    case "image":
      ce("error", e), ce("load", e);
      break;
    case "details":
      ce("toggle", e);
      break;
    case "embed":
    case "source":
    case "link":
      ce("error", e), ce("load", e);
    case "area":
    case "base":
    case "br":
    case "col":
    case "hr":
    case "keygen":
    case "meta":
    case "param":
    case "track":
    case "wbr":
    case "menuitem":
      for (d in l)
        if (l.hasOwnProperty(d) && (n = l[d], n != null))
          switch (d) {
            case "children":
            case "dangerouslySetInnerHTML":
              throw Error(A(137, t));
            default:
              ve(e, t, d, n, l, null);
          }
      return;
    default:
      if (Mo(t)) {
        for (f in l)
          l.hasOwnProperty(f) && (n = l[f], n !== void 0 && ro(
            e,
            t,
            f,
            n,
            l,
            void 0
          ));
        return;
      }
  }
  for (u in l)
    l.hasOwnProperty(u) && (n = l[u], n != null && ve(e, t, u, n, l, null));
}
var _0 = {};
function w0(e, t, l, n) {
  switch (t) {
    case "div":
    case "span":
    case "svg":
    case "path":
    case "a":
    case "g":
    case "p":
    case "li":
      break;
    case "input":
      var a = null, s = null, c = null, u = null, o = null, d = null, f = null;
      for (r in l) {
        var p = l[r];
        if (l.hasOwnProperty(r) && p != null)
          switch (r) {
            case "checked":
              break;
            case "value":
              break;
            case "defaultValue":
              o = p;
            default:
              n.hasOwnProperty(r) || ve(e, t, r, null, n, p);
          }
      }
      for (var h in n) {
        var r = n[h];
        if (p = l[h], n.hasOwnProperty(h) && (r != null || p != null))
          switch (h) {
            case "type":
              r !== p && (fe = !0), s = r;
              break;
            case "name":
              r !== p && (fe = !0), a = r;
              break;
            case "checked":
              r !== p && (fe = !0), d = r;
              break;
            case "defaultChecked":
              r !== p && (fe = !0), f = r;
              break;
            case "value":
              r !== p && (fe = !0), c = r;
              break;
            case "defaultValue":
              r !== p && (fe = !0), u = r;
              break;
            case "children":
            case "dangerouslySetInnerHTML":
              if (r != null)
                throw Error(A(137, t));
              break;
            default:
              r !== p && ve(
                e,
                t,
                h,
                r,
                n,
                p
              );
          }
      }
      ju(
        e,
        c,
        u,
        o,
        d,
        f,
        s,
        a
      );
      return;
    case "select":
      r = c = u = h = null;
      for (s in l)
        if (o = l[s], l.hasOwnProperty(s) && o != null)
          switch (s) {
            case "value":
              break;
            case "multiple":
              r = o;
            default:
              n.hasOwnProperty(s) || ve(
                e,
                t,
                s,
                null,
                n,
                o
              );
          }
      for (a in n)
        if (s = n[a], o = l[a], n.hasOwnProperty(a) && (s != null || o != null))
          switch (a) {
            case "value":
              s !== o && (fe = !0), h = s;
              break;
            case "defaultValue":
              s !== o && (fe = !0), u = s;
              break;
            case "multiple":
              s !== o && (fe = !0), c = s;
            default:
              s !== o && ve(
                e,
                t,
                a,
                s,
                n,
                o
              );
          }
      t = u, l = c, n = r, h != null ? la(e, !!l, h, !1) : !!n != !!l && (t != null ? la(e, !!l, t, !0) : la(e, !!l, l ? [] : "", !1));
      return;
    case "textarea":
      r = h = null;
      for (u in l)
        if (a = l[u], l.hasOwnProperty(u) && a != null && !n.hasOwnProperty(u))
          switch (u) {
            case "value":
              break;
            case "children":
              break;
            default:
              ve(e, t, u, null, n, a);
          }
      for (c in n)
        if (a = n[c], s = l[c], n.hasOwnProperty(c) && (a != null || s != null))
          switch (c) {
            case "value":
              a !== s && (fe = !0), h = a;
              break;
            case "defaultValue":
              a !== s && (fe = !0), r = a;
              break;
            case "children":
              break;
            case "dangerouslySetInnerHTML":
              if (a != null) throw Error(A(91));
              break;
            default:
              a !== s && ve(e, t, c, a, n, s);
          }
      uh(e, h, r);
      return;
    case "option":
      for (var y in l)
        if (h = l[y], l.hasOwnProperty(y) && h != null && !n.hasOwnProperty(y))
          switch (y) {
            case "selected":
              e.selected = !1;
              break;
            default:
              ve(
                e,
                t,
                y,
                null,
                n,
                h
              );
          }
      for (o in n)
        if (h = n[o], r = l[o], n.hasOwnProperty(o) && h !== r && (h != null || r != null))
          switch (o) {
            case "selected":
              h !== r && (fe = !0), e.selected = h && typeof h != "function" && typeof h != "symbol";
              break;
            default:
              ve(
                e,
                t,
                o,
                h,
                n,
                r
              );
          }
      return;
    case "img":
    case "link":
    case "area":
    case "base":
    case "br":
    case "col":
    case "embed":
    case "hr":
    case "keygen":
    case "meta":
    case "param":
    case "source":
    case "track":
    case "wbr":
    case "menuitem":
      for (var S in l)
        h = l[S], l.hasOwnProperty(S) && h != null && !n.hasOwnProperty(S) && ve(e, t, S, null, n, h);
      for (d in n)
        if (h = n[d], r = l[d], n.hasOwnProperty(d) && h !== r && (h != null || r != null))
          switch (d) {
            case "children":
            case "dangerouslySetInnerHTML":
              if (h != null)
                throw Error(A(137, t));
              break;
            default:
              ve(
                e,
                t,
                d,
                h,
                n,
                r
              );
          }
      return;
    default:
      if (Mo(t)) {
        for (var w in l)
          h = l[w], l.hasOwnProperty(w) && h !== void 0 && !n.hasOwnProperty(w) && ro(
            e,
            t,
            w,
            void 0,
            n,
            h
          );
        for (f in n)
          h = n[f], r = l[f], !n.hasOwnProperty(f) || h === r || h === void 0 && r === void 0 || ro(
            e,
            t,
            f,
            h,
            n,
            r
          );
        return;
      }
  }
  for (var x in l)
    h = l[x], l.hasOwnProperty(x) && h != null && !n.hasOwnProperty(x) && ve(e, t, x, null, n, h);
  for (p in n)
    h = n[p], r = l[p], !n.hasOwnProperty(p) || h === r || h == null && r == null || ve(e, t, p, h, n, r);
}
function Fr(e) {
  switch (e) {
    case "css":
    case "script":
    case "font":
    case "img":
    case "image":
    case "input":
    case "link":
      return !0;
    default:
      return !1;
  }
}
function z0() {
  if (typeof performance.getEntriesByType == "function") {
    for (var e = 0, t = 0, l = performance.getEntriesByType("resource"), n = 0; n < l.length; n++) {
      var a = l[n], s = a.transferSize, c = a.initiatorType, u = a.duration;
      if (s && u && Fr(c)) {
        for (c = 0, u = a.responseEnd, n += 1; n < l.length; n++) {
          var o = l[n], d = o.startTime;
          if (d > u) break;
          var f = o.transferSize, p = o.initiatorType;
          f && Fr(p) && (o = o.responseEnd, c += f * (o < u ? 1 : (u - d) / (o - d)));
        }
        if (--n, t += 8 * (s + c) / (a.duration / 1e3), e++, 10 < e) break;
      }
    }
    if (0 < e) return t / e / 1e6;
  }
  return navigator.connection && (e = navigator.connection.downlink, typeof e == "number") ? e : 5;
}
var fo = null, ho = null;
function bs(e) {
  return e.nodeType === 9 ? e : e.ownerDocument;
}
function Wr(e) {
  switch (e) {
    case "http://www.w3.org/2000/svg":
      return 1;
    case "http://www.w3.org/1998/Math/MathML":
      return 2;
    default:
      return 0;
  }
}
function mp(e, t) {
  if (e === 0)
    switch (t) {
      case "svg":
        return 1;
      case "math":
        return 2;
      default:
        return 0;
    }
  return e === 1 && t === "foreignObject" ? 0 : e;
}
function pp(e, t, l, n) {
  return l = bs(
    l
  ).createElement(e), l[Fe] = n, l[yt] = t, et(l, e, t), Ke(l), l;
}
function mo(e, t) {
  return e === "textarea" || e === "noscript" || typeof t.children == "string" || typeof t.children == "number" || typeof t.children == "bigint" || typeof t.dangerouslySetInnerHTML == "object" && t.dangerouslySetInnerHTML !== null && t.dangerouslySetInnerHTML.__html != null;
}
var nu = null;
function C0() {
  var e = window.event;
  return e && e.type === "popstate" ? e === nu ? !1 : (nu = e, !0) : (nu = null, !1);
}
var gd = typeof setTimeout == "function" ? setTimeout : void 0, T0 = typeof clearTimeout == "function" ? clearTimeout : void 0, Ir = typeof Promise == "function" ? Promise : void 0, Pr = typeof requestAnimationFrame == "function" ? requestAnimationFrame : gd, E0 = typeof queueMicrotask == "function" ? queueMicrotask : typeof Ir < "u" ? function(e) {
  return Ir.resolve(null).then(e).catch(M0);
} : gd;
function M0(e) {
  setTimeout(function() {
    throw e;
  });
}
function un(e) {
  return e === "head";
}
function ef(e, t) {
  var l = t, n = 0;
  do {
    var a = l.nextSibling;
    if (e.removeChild(l), a && a.nodeType === 8)
      if (l = a.data, l === "/$" || l === "/&") {
        if (n === 0) {
          e.removeChild(a), Na(t);
          return;
        }
        n--;
      } else if (l === "$" || l === "$?" || l === "$~" || l === "$!" || l === "&")
        n++;
      else if (l === "html")
        su(
          e.ownerDocument.documentElement
        );
      else if (l === "head") {
        l = e.ownerDocument.head, su(l);
        for (var s = l.firstChild; s; ) {
          var c = s.nextSibling, u = s.nodeName;
          s[Es] || u === "SCRIPT" || u === "STYLE" || u === "LINK" && s.rel.toLowerCase() === "stylesheet" || l.removeChild(s), s = c;
        }
      } else
        l === "body" && su(e.ownerDocument.body);
    l = a;
  } while (l);
  Na(t);
}
function tf(e, t) {
  var l = e;
  e = 0;
  do {
    var n = l.nextSibling;
    if (l.nodeType === 1 ? t ? (l._stashedDisplay = l.style.display, l.style.display = "none") : (l.style.display = l._stashedDisplay || "", l.getAttribute("style") === "" && l.removeAttribute("style")) : l.nodeType === 3 && (t ? (l._stashedText = l.nodeValue, l.nodeValue = "") : l.nodeValue = l._stashedText || ""), n && n.nodeType === 8)
      if (l = n.data, l === "/$") {
        if (e === 0) break;
        e--;
      } else
        l !== "$" && l !== "$?" && l !== "$~" && l !== "$!" || e++;
    l = n;
  } while (l);
}
function gp(e, t, l) {
  if (t = CSS.escape(t) !== t ? "r-" + btoa(t).replace(/=/g, "") : t, e.style.viewTransitionName = t, l != null && (e.style.viewTransitionClass = l), l = getComputedStyle(e), l.display === "inline") {
    if (t = e.getClientRects(), t.length === 1) var n = 1;
    else
      for (var a = n = 0; a < t.length; a++) {
        var s = t[a];
        0 < s.width && 0 < s.height && n++;
      }
    n === 1 && (e = e.style, e.display = t.length === 1 ? "inline-block" : "block", e.marginTop = "-" + l.paddingTop, e.marginBottom = "-" + l.paddingBottom);
  }
}
function vp(e, t) {
  e = e.style, t = t.style;
  var l = t != null ? t.hasOwnProperty("viewTransitionName") ? t.viewTransitionName : t.hasOwnProperty("view-transition-name") ? t["view-transition-name"] : null : null;
  e.viewTransitionName = l == null || typeof l == "boolean" ? "" : ("" + l).trim(), l = t != null ? t.hasOwnProperty("viewTransitionClass") ? t.viewTransitionClass : t.hasOwnProperty("view-transition-class") ? t["view-transition-class"] : null : null, e.viewTransitionClass = l == null || typeof l == "boolean" ? "" : ("" + l).trim(), e.display === "inline-block" && (t == null ? e.display = e.margin = "" : (l = t.display, e.display = l == null || typeof l == "boolean" ? "" : l, l = t.margin, l != null ? e.margin = l : (l = t.hasOwnProperty("marginTop") ? t.marginTop : t["margin-top"], e.marginTop = l == null || typeof l == "boolean" ? "" : l, t = t.hasOwnProperty("marginBottom") ? t.marginBottom : t["margin-bottom"], e.marginBottom = t == null || typeof t == "boolean" ? "" : t)));
}
function O0(e, t, l) {
  return l = l.ownerDocument.defaultView, {
    rect: e,
    abs: t.position === "absolute" || t.position === "fixed",
    clip: t.clipPath !== "none" || t.overflow !== "visible" || t.filter !== "none" || t.mask !== "none" || t.mask !== "none" || t.borderRadius !== "0px",
    view: 0 <= e.bottom && 0 <= e.right && e.top <= l.innerHeight && e.left <= l.innerWidth
  };
}
function po(e) {
  var t = e.getBoundingClientRect(), l = getComputedStyle(e);
  return O0(t, l, e);
}
function R0(e) {
  return e.documentElement.clientHeight;
}
function A0(e) {
  this.addEventListener("load", e), this.addEventListener("error", e);
}
function k0(e, t, l, n, a, s, c, u, o) {
  var d = t.nodeType === 9 ? t : t.ownerDocument;
  try {
    var f = d.startViewTransition({
      update: function() {
        var h = d.defaultView, r = h.navigation && h.navigation.transition, y = d.fonts.status;
        n();
        var S = [];
        if (y === "loaded" && (R0(d), d.fonts.status === "loading" && S.push(d.fonts.ready)), y = S.length, e !== null)
          for (var w = e.suspenseyImages, x = 0, m = 0; m < w.length; m++) {
            var g = w[m];
            if (!g.complete) {
              var v = g.getBoundingClientRect();
              if (0 < v.bottom && 0 < v.right && v.top < h.innerHeight && v.left < h.innerWidth) {
                if (x += Ep(g), x > Si) {
                  S.length = y;
                  break;
                }
                g = new Promise(
                  A0.bind(g)
                ), S.push(g);
              }
            }
          }
        if (0 < S.length)
          return h = Promise.race([
            Promise.all(S),
            new Promise(function(_) {
              return setTimeout(_, 500);
            })
          ]).then(a, a), (r ? Promise.allSettled([r.finished, h]) : h).then(s, s);
        if (a(), r)
          return r.finished.then(
            s,
            s
          );
        s();
      },
      types: l
    });
    d.__reactViewTransition = f;
    var p = [];
    return f.ready.then(
      function() {
        for (var h = d.documentElement.getAnimations({
          subtree: !0
        }), r = 0; r < h.length; r++) {
          var y = h[r], S = y.effect, w = S.pseudoElement;
          if (w != null && w.startsWith("::view-transition")) {
            p.push(y), y = S.getKeyframes();
            for (var x = w = void 0, m = !0, g = 0; g < y.length; g++) {
              var v = y[g], _ = v.width;
              if (w === void 0) w = _;
              else if (w !== _) {
                m = !1;
                break;
              }
              if (_ = v.height, x === void 0) x = _;
              else if (x !== _) {
                m = !1;
                break;
              }
              delete v.width, delete v.height, v.transform === "none" && delete v.transform;
            }
            m && w !== void 0 && x !== void 0 && (S.setKeyframes(y), m = getComputedStyle(
              S.target,
              S.pseudoElement
            ), m.width !== w || m.height !== x) && (m = y[0], m.width = w, m.height = x, m = y[y.length - 1], m.width = w, m.height = x, S.setKeyframes(y));
          }
        }
        c();
      },
      function(h) {
        d.__reactViewTransition === f && (d.__reactViewTransition = null);
        try {
          if (typeof h == "object" && h !== null)
            switch (h.name) {
              case "InvalidStateError":
                (h.message === "View transition was skipped because document visibility state is hidden." || h.message === "Skipping view transition because document visibility state has become hidden." || h.message === "Skipping view transition because viewport size changed." || h.message === "Transition was aborted because of invalid state") && (h = null);
            }
          h !== null && o(h);
        } finally {
          n(), a(), c();
        }
      }
    ), f.finished.finally(function() {
      for (var h = 0; h < p.length; h++)
        p[h].cancel();
      d.__reactViewTransition === f && (d.__reactViewTransition = null), u();
    }), f;
  } catch {
    return n(), a(), c(), null;
  }
}
function vn(e, t) {
  this._scope = document.documentElement, this._selector = "::view-transition-" + e + "(" + t + ")";
}
vn.prototype.animate = function(e, t) {
  return t = typeof t == "number" ? { duration: t } : Se({}, t), t.pseudoElement = this._selector, this._scope.animate(e, t);
};
vn.prototype.getAnimations = function() {
  for (var e = this._scope, t = this._selector, l = e.getAnimations({ subtree: !0 }), n = [], a = 0; a < l.length; a++) {
    var s = l[a].effect;
    s !== null && s.target === e && s.pseudoElement === t && n.push(l[a]);
  }
  return n;
};
vn.prototype.getComputedStyle = function() {
  return getComputedStyle(this._scope, this._selector);
};
function yp(e) {
  return {
    name: e,
    group: new vn("group", e),
    imagePair: new vn("image-pair", e),
    old: new vn("old", e),
    new: new vn("new", e)
  };
}
function Mt(e) {
  this._fragmentFiber = e, this._observers = this._eventListeners = null;
}
Mt.prototype.addEventListener = function(e, t, l) {
  var n = null, a = null;
  if (!(l != null && typeof l != "boolean" && (n = l.signal || null, n !== null && n.aborted))) {
    this._eventListeners === null && (this._eventListeners = []);
    var s = this._eventListeners;
    if (xp(s, e, t, l) === -1) {
      var c = this, u = t;
      l != null && typeof l != "boolean" && l.once === !0 && (u = function(o) {
        c.removeEventListener(
          e,
          t,
          l
        ), typeof t == "function" ? t.call(this, o) : t.handleEvent(o);
      }), n !== null && (a = c.removeEventListener.bind(
        c,
        e,
        t,
        l
      ), n.addEventListener("abort", a, { once: !0 }), a = n.removeEventListener.bind(n, "abort", a)), n = xa(l), s.push({
        type: e,
        listener: t,
        optionsOrUseCapture: l,
        attachedListener: u,
        cleanup: a
      }), vt(
        this._fragmentFiber.child,
        !1,
        D0,
        e,
        u,
        n
      );
    }
    this._eventListeners = s;
  }
};
function D0(e, t, l, n) {
  return Ye(e).addEventListener(
    t,
    l,
    n
  ), !1;
}
Mt.prototype.removeEventListener = function(e, t, l) {
  var n = this._eventListeners;
  if (n !== null && (t = xp(
    n,
    e,
    t,
    l
  ), t !== -1)) {
    var a = n[t];
    l = a.attachedListener;
    var s = a.cleanup;
    a = xa(a.optionsOrUseCapture), vt(
      this._fragmentFiber.child,
      !1,
      U0,
      e,
      l,
      a
    ), n.splice(t, 1), s !== null && s();
  }
};
function U0(e, t, l, n) {
  return Ye(e).removeEventListener(
    t,
    l,
    n
  ), !1;
}
function xa(e) {
  return e != null && typeof e != "boolean" && (e.once === !0 || e.signal instanceof AbortSignal) ? { capture: e.capture, passive: e.passive } : e;
}
function lf(e) {
  return e == null ? "c=0" : typeof e == "boolean" ? "c=" + (e ? "1" : "0") : "c=" + (e.capture ? "1" : "0");
}
function xp(e, t, l, n) {
  if (e.length === 0) return -1;
  n = lf(n);
  for (var a = 0; a < e.length; a++) {
    var s = e[a];
    if (s.type === t && s.listener === l && lf(s.optionsOrUseCapture) === n)
      return a;
  }
  return -1;
}
Mt.prototype.dispatchEvent = function(e) {
  var t = On(
    this._fragmentFiber
  );
  if (t === null) return !0;
  t = Ye(t);
  var l = this._eventListeners;
  if (l !== null && 0 < l.length || !e.bubbles) {
    var n = t.nodeType === 9 ? t.createComment("") : document.createTextNode("");
    if (l)
      for (var a = 0; a < l.length; a++) {
        var s = l[a];
        n.addEventListener(
          s.type,
          s.attachedListener,
          xa(s.optionsOrUseCapture)
        );
      }
    if (t.appendChild(n), e = n.dispatchEvent(e), l)
      for (a = 0; a < l.length; a++)
        s = l[a], n.removeEventListener(
          s.type,
          s.attachedListener,
          xa(s.optionsOrUseCapture)
        );
    return t.removeChild(n), e;
  }
  return t.dispatchEvent(e);
};
Mt.prototype.focus = function(e) {
  vt(
    this._fragmentFiber.child,
    !0,
    bp,
    e,
    void 0,
    void 0
  );
};
function bp(e, t) {
  return e.tag === 6 ? !1 : (e = Ye(e), $0(e, t));
}
Mt.prototype.focusLast = function(e) {
  var t = [];
  vt(
    this._fragmentFiber.child,
    !0,
    vd,
    t,
    void 0,
    void 0
  );
  for (var l = t.length - 1; 0 <= l && !bp(t[l], e); l--) ;
};
function vd(e, t) {
  return t.push(e), !1;
}
Mt.prototype.blur = function() {
  var e = On(
    this._fragmentFiber
  );
  e !== null && (e = Ye(e), e = bs(e).activeElement, e !== null && vt(
    this._fragmentFiber.child,
    !1,
    L0,
    e,
    void 0,
    void 0
  ));
};
function L0(e, t) {
  return e.tag === 6 ? !1 : (e = Ye(e), e === t || e.contains(t) ? (t.blur(), !0) : !1);
}
Mt.prototype.observeUsing = function(e) {
  this._observers === null && (this._observers = /* @__PURE__ */ new Set()), this._observers.add(e), vt(
    this._fragmentFiber.child,
    !1,
    B0,
    e,
    void 0,
    void 0
  );
};
function B0(e, t) {
  return e.tag === 6 || (e = Ye(e), t.observe(e)), !1;
}
Mt.prototype.unobserveUsing = function(e) {
  var t = this._observers;
  if (t !== null && t.has(e)) {
    t.delete(e), vt(
      this._fragmentFiber.child,
      !1,
      H0,
      e,
      void 0,
      void 0
    );
    for (var l = t = 0; l < Zt.length; l++) {
      var n = Zt[l];
      n.fragmentInstance === this && n.observer === e ? e.unobserve(n.instance) : Zt[t++] = n;
    }
    Zt.length = t;
  }
};
function H0(e, t) {
  return e.tag === 6 || (e = Ye(e), t.unobserve(e)), !1;
}
var Zt = [], au = !1;
function q0(e, t, l) {
  Zt.push({
    fragmentInstance: e,
    observer: t,
    instance: l
  }), au || (au = !0, J0(function() {
    au = !1;
    var n = Zt;
    Zt = [];
    for (var a = 0; a < n.length; a++) {
      var s = n[a];
      s.observer.unobserve(s.instance);
    }
  }));
}
Mt.prototype.getClientRects = function() {
  var e = [];
  return vt(
    this._fragmentFiber.child,
    !1,
    G0,
    e,
    void 0,
    void 0
  ), e;
};
function G0(e, t) {
  if (e.tag === 6) {
    e = e.stateNode;
    var l = e.ownerDocument.createRange();
    l.selectNodeContents(e), t.push.apply(t, l.getClientRects());
  } else
    e = Ye(e), t.push.apply(t, e.getClientRects());
  return !1;
}
Mt.prototype.getRootNode = function(e) {
  var t = On(
    this._fragmentFiber
  );
  return t === null ? this : Ye(t).getRootNode(e);
};
Mt.prototype.compareDocumentPosition = function(e) {
  var t = On(
    this._fragmentFiber
  );
  if (t === null) return Node.DOCUMENT_POSITION_DISCONNECTED;
  var l = [];
  vt(
    this._fragmentFiber.child,
    !1,
    vd,
    l,
    void 0,
    void 0
  );
  var n = Ye(t);
  if (l.length === 0) {
    if (l = n, Ud(this._fragmentFiber)) {
      e: {
        for (t = this._fragmentFiber.return; t !== null; ) {
          if (t.tag === 4) {
            t = t.stateNode.containerInfo;
            break e;
          }
          if (t.tag === 3 || t.tag === 5 || t.tag === 27)
            break;
          t = t.return;
        }
        t = null;
      }
      t != null && (l = t);
    }
    t = this._fragmentFiber;
    var a = n = l.compareDocumentPosition(e);
    return l === e ? a = Node.DOCUMENT_POSITION_CONTAINS : n & Node.DOCUMENT_POSITION_CONTAINED_BY && (l = Yf(t)[1], l === null ? a = Node.DOCUMENT_POSITION_PRECEDING : (e = Ye(l).compareDocumentPosition(
      e
    ), a = e === 0 || e & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)), a |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
  }
  t = Ye(l[0]), a = Ye(l[l.length - 1]);
  var s = Ud(this._fragmentFiber) ? t.parentElement : n;
  if (s == null)
    return Node.DOCUMENT_POSITION_DISCONNECTED;
  n = s.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_CONTAINED_BY, s = s.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_CONTAINED_BY;
  var c = t.compareDocumentPosition(e), u = a.compareDocumentPosition(e), o = c & Node.DOCUMENT_POSITION_CONTAINED_BY || u & Node.DOCUMENT_POSITION_CONTAINED_BY;
  return u = n && s && c & Node.DOCUMENT_POSITION_FOLLOWING && u & Node.DOCUMENT_POSITION_PRECEDING, t = n && t === e || s && a === e || o || u ? Node.DOCUMENT_POSITION_CONTAINED_BY : !n && t === e || !s && a === e ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : c, t & Node.DOCUMENT_POSITION_DISCONNECTED || t & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || V0(
    t,
    this._fragmentFiber,
    l[0],
    l[l.length - 1],
    e
  ) ? t : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
};
function V0(e, t, l, n, a) {
  var s = gn(a);
  if (e & Node.DOCUMENT_POSITION_CONTAINED_BY) {
    if (l = !!s)
      e: {
        for (; s !== null; ) {
          if (s.tag === 7 && (s === t || s.alternate === t)) {
            l = !0;
            break e;
          }
          s = s.return;
        }
        l = !1;
      }
    return l;
  }
  if (e & Node.DOCUMENT_POSITION_CONTAINS) {
    if (s === null)
      return s = a.ownerDocument, a === s || a === s.documentElement || a === s.body;
    e: {
      for (s = t, t = On(t); s !== null; ) {
        if (!(s.tag !== 5 && s.tag !== 3 && s.tag !== 27 || s !== t && s.alternate !== t)) {
          s = !0;
          break e;
        }
        s = s.return;
      }
      s = !1;
    }
    return s;
  }
  return e & Node.DOCUMENT_POSITION_PRECEDING ? ((t = !!s) && !(t = s === l) && (t = ru(
    l,
    s,
    Ld
  ), t === null ? t = !1 : (vt(
    t,
    !0,
    gg,
    s,
    l
  ), s = Yn, Yn = null, t = s !== null)), t) : e & Node.DOCUMENT_POSITION_FOLLOWING ? ((t = !!s) && !(t = s === n) && (t = ru(
    n,
    s,
    Ld
  ), t === null ? t = !1 : (vt(
    t,
    !0,
    vg,
    s,
    n
  ), s = Yn, du = Yn = null, t = s !== null)), t) : !1;
}
function nf(e, t) {
  var l = e.ownerDocument.createRange();
  l.selectNodeContents(e), e = l.getBoundingClientRect(), window.scrollTo(
    window.scrollX + e.left,
    t ? window.scrollY + e.top : window.scrollY + e.bottom - window.innerHeight
  );
}
Mt.prototype.scrollIntoView = function(e) {
  if (typeof e == "object") throw Error(A(566));
  var t = [];
  vt(
    this._fragmentFiber.child,
    !1,
    vd,
    t,
    void 0,
    void 0
  );
  var l = e !== !1;
  if (t.length === 0) {
    var n = Yf(
      this._fragmentFiber
    );
    if (n = l ? n[1] || n[0] || On(this._fragmentFiber) : n[0] || n[1], n === null) return;
    if (n.tag === 6) {
      e = Ye(n), nf(e, l);
      return;
    }
    if (n = Ye(n), n.nodeType !== 9) {
      if (n.nodeType === 11) {
        l = "host" in n ? n.host : null, l !== null && l.scrollIntoView(e);
        return;
      }
      n.scrollIntoView(e);
    }
  }
  for (n = l ? t.length - 1 : 0; n !== (l ? -1 : t.length); ) {
    var a = t[n];
    a.tag === 6 ? (a = Ye(a), nf(a, l)) : Ye(a).scrollIntoView(e), n += l ? -1 : 1;
  }
};
function Y0(e, t) {
  return e = Ye(e), Sp(e, t), !1;
}
function Sp(e, t) {
  e.reactFragments == null && (e.reactFragments = /* @__PURE__ */ new Set()), e.reactFragments.add(t);
}
function jp(e, t) {
  var l = t._eventListeners;
  if (l !== null)
    for (var n = 0; n < l.length; n++) {
      var a = l[n];
      e.addEventListener(
        a.type,
        a.attachedListener,
        xa(a.optionsOrUseCapture)
      );
    }
  e.nodeType !== 3 && (l = t._observers, l !== null && l.forEach(function(s) {
    for (var c = 0, u = 0; u < Zt.length; u++) {
      var o = Zt[u];
      (o.fragmentInstance !== t || o.observer !== s || o.instance !== e) && (Zt[c++] = o);
    }
    Zt.length = c, s.observe(e);
  }), Sp(e, t));
}
function X0(e, t) {
  var l = t._eventListeners;
  if (l !== null)
    for (var n = 0; n < l.length; n++) {
      var a = l[n];
      e.removeEventListener(
        a.type,
        a.attachedListener,
        xa(a.optionsOrUseCapture)
      );
    }
  e.nodeType !== 3 && (l = t._observers, l !== null && l.forEach(function(s) {
    typeof s.rootMargin == "string" ? q0(
      t,
      s,
      e
    ) : s.unobserve(e);
  }), e.reactFragments != null && e.reactFragments.delete(t));
}
function go(e) {
  var t = e.firstChild;
  for (t && t.nodeType === 10 && (t = t.nextSibling); t; ) {
    var l = t;
    switch (t = t.nextSibling, l.nodeName) {
      case "HTML":
      case "HEAD":
      case "BODY":
        go(l), ic(l);
        continue;
      case "SCRIPT":
      case "STYLE":
        continue;
      case "LINK":
        if (l.rel.toLowerCase() === "stylesheet") continue;
    }
    e.removeChild(l);
  }
}
function Q0(e, t, l, n) {
  for (; e.nodeType === 1; ) {
    var a = l;
    if (e.nodeName.toLowerCase() !== t.toLowerCase()) {
      if (!n && (e.nodeName !== "INPUT" || e.type !== "hidden"))
        break;
    } else if (n) {
      if (!e[Es])
        switch (t) {
          case "meta":
            if (!e.hasAttribute("itemprop")) break;
            return e;
          case "link":
            if (s = e.getAttribute("rel"), s === "stylesheet" && e.hasAttribute("data-precedence"))
              break;
            if (s !== a.rel || e.getAttribute("href") !== (a.href == null || a.href === "" ? null : a.href) || e.getAttribute("crossorigin") !== (a.crossOrigin == null ? null : a.crossOrigin) || e.getAttribute("title") !== (a.title == null ? null : a.title))
              break;
            return e;
          case "style":
            if (e.hasAttribute("data-precedence")) break;
            return e;
          case "script":
            if (s = e.getAttribute("src"), (s !== (a.src == null ? null : a.src) || e.getAttribute("type") !== (a.type == null ? null : a.type) || e.getAttribute("crossorigin") !== (a.crossOrigin == null ? null : a.crossOrigin)) && s && e.hasAttribute("async") && !e.hasAttribute("itemprop"))
              break;
            return e;
          default:
            return e;
        }
    } else if (t === "input" && e.type === "hidden") {
      var s = a.name == null ? null : "" + a.name;
      if (a.type === "hidden" && e.getAttribute("name") === s)
        return e;
    } else return e;
    if (e = Bt(e.nextSibling), e === null) break;
  }
  return null;
}
function Z0(e, t, l) {
  if (t === "") return null;
  for (; e.nodeType !== 3; )
    if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !l || (e = Bt(e.nextSibling), e === null)) return null;
  return e;
}
function Np(e, t) {
  for (; e.nodeType !== 8; )
    if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !t || (e = Bt(e.nextSibling), e === null)) return null;
  return e;
}
function vo(e) {
  return e.data === "$?" || e.data === "$~";
}
function yd(e) {
  return e.data === "$!" || e.data === "$?" && e.ownerDocument.readyState !== "loading";
}
function K0(e, t) {
  var l = e.ownerDocument;
  if (e.data === "$~") e._reactRetry = t;
  else if (e.data !== "$?" || l.readyState !== "loading")
    t();
  else {
    var n = function() {
      t(), l.removeEventListener("DOMContentLoaded", n);
    };
    l.addEventListener("DOMContentLoaded", n), e._reactRetry = n;
  }
}
function Bt(e) {
  for (; e != null; e = e.nextSibling) {
    var t = e.nodeType;
    if (t === 1 || t === 3) break;
    if (t === 8) {
      if (t = e.data, t === "$" || t === "$!" || t === "$?" || t === "$~" || t === "&" || t === "F!" || t === "F")
        break;
      if (t === "/$" || t === "/&") return null;
    }
  }
  return e;
}
var yo = null;
function af(e) {
  e = e.nextSibling;
  for (var t = 0; e; ) {
    if (e.nodeType === 8) {
      var l = e.data;
      if (l === "/$" || l === "/&") {
        if (t === 0)
          return Bt(e.nextSibling);
        t--;
      } else
        l !== "$" && l !== "$!" && l !== "$?" && l !== "$~" && l !== "&" || t++;
    }
    e = e.nextSibling;
  }
  return null;
}
function sf(e) {
  e = e.previousSibling;
  for (var t = 0; e; ) {
    if (e.nodeType === 8) {
      var l = e.data;
      if (l === "$" || l === "$!" || l === "$?" || l === "$~" || l === "&") {
        if (t === 0) return e;
        t--;
      } else l !== "/$" && l !== "/&" || t++;
    }
    e = e.previousSibling;
  }
  return null;
}
function $0(e, t) {
  function l() {
    n = !0;
  }
  if (e.ownerDocument.activeElement === e) return !0;
  var n = !1;
  try {
    e.ownerDocument.addEventListener("focus", l, !0), (e.focus || HTMLElement.prototype.focus).call(e, t);
  } finally {
    e.ownerDocument.removeEventListener("focus", l, !0);
  }
  return n;
}
function J0(e) {
  Pr(function() {
    Pr(function(t) {
      return e(t);
    });
  });
}
function _p(e, t, l) {
  switch (t = bs(l), e) {
    case "html":
      if (e = t.documentElement, !e) throw Error(A(452));
      return e;
    case "head":
      if (e = t.head, !e) throw Error(A(453));
      return e;
    case "body":
      if (e = t.body, !e) throw Error(A(454));
      return e;
    default:
      throw Error(A(451));
  }
}
function wp(e, t, l) {
  for (var n in l) {
    var a = l[n];
    l.hasOwnProperty(n) && a != null && ve(e, t, n, null, _0, a);
  }
  l.dangerouslySetInnerHTML != null && (e.textContent = ""), e.onclick === al && (e.onclick = null), ic(e);
}
function su(e) {
  for (var t = e.attributes; t.length; )
    e.removeAttributeNode(t[0]);
  ic(e);
}
var Ht = /* @__PURE__ */ new Map(), cf = /* @__PURE__ */ new Set();
function Ss(e) {
  if (typeof e.getRootNode == "function") {
    var t = e.getRootNode();
    if (t.nodeType === 9 || t.nodeType === 11) return t;
  }
  return e.nodeType === 9 ? e : e.ownerDocument;
}
var Ml = me.d;
me.d = {
  f: F0,
  r: W0,
  D: I0,
  C: P0,
  L: ey,
  m: ty,
  X: ny,
  S: ly,
  M: ay
};
function F0() {
  var e = Ml.f(), t = bc();
  return e || t;
}
function W0(e) {
  var t = Ta(e);
  t !== null && t.tag === 5 && t.type === "form" ? dm(t) : Ml.r(e);
}
var Ra = typeof document > "u" ? null : document;
function zp(e, t, l) {
  var n = Ra;
  if (n && typeof t == "string" && t) {
    var a = Dt(t);
    a = 'link[rel="' + e + '"][href="' + a + '"]', typeof l == "string" && (a += '[crossorigin="' + l + '"]'), cf.has(a) || (cf.add(a), e = { rel: e, crossOrigin: l, href: t }, n.querySelector(a) === null && (t = n.createElement("link"), et(t, "link", e), Ke(t), n.head.appendChild(t)));
  }
}
function I0(e) {
  Ml.D(e), zp("dns-prefetch", e, null);
}
function P0(e, t) {
  Ml.C(e, t), zp("preconnect", e, t);
}
function ey(e, t, l) {
  Ml.L(e, t, l);
  var n = Ra;
  if (n && e && t) {
    var a = 'link[rel="preload"][as="' + Dt(t) + '"]';
    t === "image" && l && l.imageSrcSet ? (a += '[imagesrcset="' + Dt(
      l.imageSrcSet
    ) + '"]', typeof l.imageSizes == "string" && (a += '[imagesizes="' + Dt(
      l.imageSizes
    ) + '"]')) : a += '[href="' + Dt(e) + '"]';
    var s = a;
    switch (t) {
      case "style":
        s = ba(e);
        break;
      case "script":
        s = Aa(e);
    }
    if (!(Ht.has(s) || (e = Se(
      {
        rel: "preload",
        href: t === "image" && l && l.imageSrcSet ? void 0 : e,
        as: t
      },
      l
    ), Ht.set(s, e), n.querySelector(a) !== null || t === "style" && n.querySelector(Ds(s)) || t === "script" && n.querySelector(Us(s))))) {
      var c = n.createElement("link");
      et(c, "link", e), t === "style" && (c[Ti] = !0, c.onload = c.onerror = function() {
        lh(c);
      }), Ke(c), n.head.appendChild(c);
    }
  }
}
function ty(e, t) {
  Ml.m(e, t);
  var l = Ra;
  if (l && e) {
    var n = t && typeof t.as == "string" ? t.as : "script", a = 'link[rel="modulepreload"][as="' + Dt(n) + '"][href="' + Dt(e) + '"]', s = a;
    switch (n) {
      case "audioworklet":
      case "paintworklet":
      case "serviceworker":
      case "sharedworker":
      case "worker":
      case "script":
        s = Aa(e);
    }
    if (!Ht.has(s) && (e = Se({ rel: "modulepreload", href: e }, t), Ht.set(s, e), l.querySelector(a) === null)) {
      switch (n) {
        case "audioworklet":
        case "paintworklet":
        case "serviceworker":
        case "sharedworker":
        case "worker":
        case "script":
          if (l.querySelector(Us(s)))
            return;
      }
      n = l.createElement("link"), et(n, "link", e), Ke(n), l.head.appendChild(n);
    }
  }
}
function ly(e, t, l) {
  Ml.S(e, t, l);
  var n = Ra;
  if (n && e) {
    var a = ta(n).hoistableStyles, s = ba(e);
    t = t || "default";
    var c = a.get(s);
    if (!c) {
      var u = { loading: 0, preload: null };
      if (c = n.querySelector(
        Ds(s)
      ))
        u.loading = 5;
      else {
        e = Se(
          { rel: "stylesheet", href: e, "data-precedence": t },
          l
        ), (l = Ht.get(s)) && xd(e, l);
        var o = c = n.createElement("link");
        Ke(o), et(o, "link", e), o._p = new Promise(function(d, f) {
          o.onload = d, o.onerror = f;
        }), o.addEventListener("load", function() {
          u.loading |= 1;
        }), o.addEventListener("error", function() {
          u.loading |= 2;
        }), u.loading |= 4, xi(c, t, n);
      }
      c = {
        type: "stylesheet",
        instance: c,
        count: 1,
        state: u
      }, a.set(s, c);
    }
  }
}
function ny(e, t) {
  Ml.X(e, t);
  var l = Ra;
  if (l && e) {
    var n = ta(l).hoistableScripts, a = Aa(e), s = n.get(a);
    s || (s = l.querySelector(Us(a)), s || (e = Se({ src: e, async: !0 }, t), (t = Ht.get(a)) && bd(e, t), s = l.createElement("script"), Ke(s), et(s, "link", e), l.head.appendChild(s)), s = {
      type: "script",
      instance: s,
      count: 1,
      state: null
    }, n.set(a, s));
  }
}
function ay(e, t) {
  Ml.M(e, t);
  var l = Ra;
  if (l && e) {
    var n = ta(l).hoistableScripts, a = Aa(e), s = n.get(a);
    s || (s = l.querySelector(Us(a)), s || (e = Se({ src: e, async: !0, type: "module" }, t), (t = Ht.get(a)) && bd(e, t), s = l.createElement("script"), Ke(s), et(s, "link", e), l.head.appendChild(s)), s = {
      type: "script",
      instance: s,
      count: 1,
      state: null
    }, n.set(a, s));
  }
}
function uf(e, t, l, n) {
  var a = (a = Ql.current) ? Ss(a) : null;
  if (!a) throw Error(A(446));
  switch (e) {
    case "meta":
    case "title":
      return null;
    case "style":
      return typeof l.precedence == "string" && typeof l.href == "string" ? (l = ba(l.href), t = ta(
        a
      ).hoistableStyles, n = t.get(l), n || (n = {
        type: "style",
        instance: null,
        count: 0,
        state: null
      }, t.set(l, n)), n) : { type: "void", instance: null, count: 0, state: null };
    case "link":
      if (l.rel === "stylesheet" && typeof l.href == "string" && typeof l.precedence == "string") {
        e = ba(l.href);
        var s = ta(
          a
        ).hoistableStyles, c = s.get(e);
        if (c || (a = a.ownerDocument || a, c = {
          type: "stylesheet",
          instance: null,
          count: 0,
          state: { loading: 0, preload: null }
        }, s.set(e, c), (s = a.querySelector(
          Ds(e)
        )) ? s._p || (c.instance = s, c.state.loading = 5) : (s = Ht.get(e), s || (s = {
          rel: "preload",
          as: "style",
          href: l.href,
          crossOrigin: l.crossOrigin,
          integrity: l.integrity,
          media: l.media,
          hrefLang: l.hrefLang,
          referrerPolicy: l.referrerPolicy
        }, Ht.set(e, s)), sy(
          a,
          e,
          s,
          c.state
        ))), t && n === null)
          throw Error(A(528, ""));
        return c;
      }
      if (t && n !== null)
        throw Error(A(529, ""));
      return null;
    case "script":
      return t = l.async, l = l.src, typeof l == "string" && t && typeof t != "function" && typeof t != "symbol" ? (l = Aa(l), t = ta(
        a
      ).hoistableScripts, n = t.get(l), n || (n = {
        type: "script",
        instance: null,
        count: 0,
        state: null
      }, t.set(l, n)), n) : { type: "void", instance: null, count: 0, state: null };
    default:
      throw Error(A(444, e));
  }
}
function ba(e) {
  return 'href="' + Dt(e) + '"';
}
function Ds(e) {
  return 'link[rel="stylesheet"][' + e + "]";
}
function Cp(e) {
  return Se({}, e, {
    "data-precedence": e.precedence,
    precedence: null
  });
}
function sy(e, t, l, n) {
  if (t = e.querySelector(
    'link[rel="preload"][as="style"][' + t + "]"
  )) {
    if (t[Ti] !== !0) {
      n.loading = 1;
      return;
    }
  } else
    t = e.createElement("link"), t[Ti] = !0, t.onload = t.onerror = lh.bind(null, t), et(t, "link", l), Ke(t), e.head.appendChild(t);
  n.preload = t, t.addEventListener("load", function() {
    return n.loading |= 1;
  }), t.addEventListener("error", function() {
    return n.loading |= 2;
  });
}
function Aa(e) {
  return '[src="' + Dt(e) + '"]';
}
function Us(e) {
  return "script[async]" + e;
}
function of(e, t, l) {
  if (t.count++, t.instance === null)
    switch (t.type) {
      case "style":
        var n = e.querySelector(
          'style[data-href~="' + Dt(l.href) + '"]'
        );
        if (n)
          return t.instance = n, Ke(n), n;
        var a = Se({}, l, {
          "data-href": l.href,
          "data-precedence": l.precedence,
          href: null,
          precedence: null
        });
        return n = (e.ownerDocument || e).createElement(
          "style"
        ), Ke(n), et(n, "style", a), xi(n, l.precedence, e), t.instance = n;
      case "stylesheet":
        a = ba(l.href);
        var s = e.querySelector(
          Ds(a)
        );
        if (s)
          return t.state.loading |= 4, t.instance = s, Ke(s), s;
        n = Cp(l), (a = Ht.get(a)) && xd(n, a), s = (e.ownerDocument || e).createElement("link"), Ke(s);
        var c = s;
        return c._p = new Promise(function(u, o) {
          c.onload = u, c.onerror = o;
        }), et(s, "link", n), t.state.loading |= 4, xi(s, l.precedence, e), t.instance = s;
      case "script":
        return s = Aa(l.src), (a = e.querySelector(
          Us(s)
        )) ? (t.instance = a, Ke(a), a) : (n = l, (a = Ht.get(s)) && (n = Se({}, l), bd(n, a)), e = e.ownerDocument || e, a = e.createElement("script"), Ke(a), et(a, "link", n), e.head.appendChild(a), t.instance = a);
      case "void":
        return null;
      default:
        throw Error(A(443, t.type));
    }
  else
    t.type === "stylesheet" && !(t.state.loading & 4) && (n = t.instance, t.state.loading |= 4, xi(n, l.precedence, e));
  return t.instance;
}
function xi(e, t, l) {
  for (var n = l.querySelectorAll(
    'link[rel="stylesheet"][data-precedence],style[data-precedence]'
  ), a = n.length ? n[n.length - 1] : null, s = a, c = 0; c < n.length; c++) {
    var u = n[c];
    if (u.dataset.precedence === t) s = u;
    else if (s !== a) break;
  }
  s ? s.parentNode.insertBefore(e, s.nextSibling) : (t = l.nodeType === 9 ? l.head : l, t.insertBefore(e, t.firstChild));
}
function xd(e, t) {
  e.crossOrigin == null && (e.crossOrigin = t.crossOrigin), e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy), e.title == null && (e.title = t.title);
}
function bd(e, t) {
  e.crossOrigin == null && (e.crossOrigin = t.crossOrigin), e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy), e.integrity == null && (e.integrity = t.integrity);
}
var bi = null;
function df(e, t, l) {
  if (bi === null) {
    var n = /* @__PURE__ */ new Map(), a = bi = /* @__PURE__ */ new Map();
    a.set(l, n);
  } else
    a = bi, n = a.get(l), n || (n = /* @__PURE__ */ new Map(), a.set(l, n));
  if (n.has(e)) return n;
  for (n.set(e, null), l = l.getElementsByTagName(e), a = 0; a < l.length; a++) {
    var s = l[a];
    if (!(s[Es] || s[Fe] || e === "link" && s.getAttribute("rel") === "stylesheet") && s.namespaceURI !== "http://www.w3.org/2000/svg") {
      var c = s.getAttribute(t) || "";
      c = e + c;
      var u = n.get(c);
      u ? u.push(s) : n.set(c, [s]);
    }
  }
  return n;
}
function xo(e, t, l) {
  e = e.ownerDocument || e, e.head.insertBefore(
    l,
    t === "title" ? e.querySelector("head > title") : null
  );
}
function iy(e, t, l) {
  if (l === 1 || t.itemProp != null) return !1;
  switch (e) {
    case "meta":
    case "title":
      return !0;
    case "style":
      if (typeof t.precedence != "string" || typeof t.href != "string" || t.href === "")
        break;
      return !0;
    case "link":
      if (typeof t.rel != "string" || typeof t.href != "string" || t.href === "" || t.onLoad || t.onError)
        break;
      switch (t.rel) {
        case "stylesheet":
          return e = t.disabled, typeof t.precedence == "string" && e == null;
        default:
          return !0;
      }
    case "script":
      if (t.async && typeof t.async != "function" && typeof t.async != "symbol" && !t.onLoad && !t.onError && t.src && typeof t.src == "string")
        return !0;
  }
  return !1;
}
function rf(e, t) {
  return e === "img" && t.src != null && t.src !== "" && t.onLoad == null && t.loading !== "lazy";
}
function Tp(e) {
  return !(e.type === "stylesheet" && !(e.state.loading & 3));
}
function Ep(e) {
  return (e.width || 100) * (e.height || 100) * (typeof devicePixelRatio == "number" ? devicePixelRatio : 1) * 0.25;
}
function ff(e, t) {
  typeof t.decode == "function" && (e.imgCount++, t.complete || (e.imgBytes += Ep(t), e.suspenseyImages.push(t)), e = oy.bind(e), t.decode().then(e, e));
}
function cy(e, t, l, n) {
  if (l.type === "stylesheet" && (typeof n.media != "string" || matchMedia(n.media).matches !== !1) && !(l.state.loading & 4)) {
    if (l.instance === null) {
      var a = ba(n.href), s = t.querySelector(
        Ds(a)
      );
      if (s) {
        t = s._p, t !== null && typeof t == "object" && typeof t.then == "function" && (e.count++, e = js.bind(e), t.then(e, e)), l.state.loading |= 4, l.instance = s, Ke(s);
        return;
      }
      s = t.ownerDocument || t, n = Cp(n), (a = Ht.get(a)) && xd(n, a), s = s.createElement("link"), Ke(s);
      var c = s;
      c._p = new Promise(function(u, o) {
        c.onload = u, c.onerror = o;
      }), et(s, "link", n), l.instance = s;
    }
    e.stylesheets === null && (e.stylesheets = /* @__PURE__ */ new Map()), e.stylesheets.set(l, t), (t = l.state.preload) && !(l.state.loading & 3) && (e.count++, l = js.bind(e), t.addEventListener("load", l), t.addEventListener("error", l));
  }
}
var Si = 0;
function uy(e, t) {
  return e.stylesheets && e.count === 0 && ji(e, e.stylesheets), 0 < e.count || 0 < e.imgCount ? function(l) {
    var n = setTimeout(function() {
      if (e.stylesheets && ji(e, e.stylesheets), e.unsuspend) {
        var s = e.unsuspend;
        e.unsuspend = null, s();
      }
    }, 6e4 + t);
    0 < e.imgBytes && Si === 0 && (Si = 62500 * z0());
    var a = setTimeout(
      function() {
        if (e.waitingForImages = !1, e.count === 0 && (e.stylesheets && ji(e, e.stylesheets), e.unsuspend)) {
          var s = e.unsuspend;
          e.unsuspend = null, s();
        }
      },
      (e.imgBytes > Si ? 50 : 800) + t
    );
    return e.unsuspend = l, function() {
      e.unsuspend = null, clearTimeout(n), clearTimeout(a);
    };
  } : null;
}
function Mp(e) {
  if (e.count === 0 && (e.imgCount === 0 || !e.waitingForImages)) {
    if (e.stylesheets) ji(e, e.stylesheets);
    else if (e.unsuspend) {
      var t = e.unsuspend;
      e.unsuspend = null, t();
    }
  }
}
function js() {
  this.count--, Mp(this);
}
function oy() {
  this.imgCount--, Mp(this);
}
var Wi = null;
function ji(e, t) {
  e.stylesheets = null, e.unsuspend !== null && (e.count++, Wi = /* @__PURE__ */ new Map(), t.forEach(dy, e), Wi = null, js.call(e));
}
function dy(e, t) {
  if (!(t.state.loading & 4)) {
    var l = Wi.get(e);
    if (l) var n = l.get(null);
    else {
      l = /* @__PURE__ */ new Map(), Wi.set(e, l);
      for (var a = e.querySelectorAll(
        "link[data-precedence],style[data-precedence]"
      ), s = 0; s < a.length; s++) {
        var c = a[s];
        (c.nodeName === "LINK" || c.getAttribute("media") !== "not all") && (l.set(c.dataset.precedence, c), n = c);
      }
      n && l.set(null, n);
    }
    a = t.instance, c = a.getAttribute("data-precedence"), s = l.get(c) || n, s === n && l.set(null, a), l.set(c, a), this.count++, n = js.bind(this), a.addEventListener("load", n), a.addEventListener("error", n), s ? s.parentNode.insertBefore(a, s.nextSibling) : (e = e.nodeType === 9 ? e.head : e, e.insertBefore(a, e.firstChild)), t.state.loading |= 4;
  }
}
var Sa = {
  $$typeof: nl,
  Provider: null,
  Consumer: null,
  _currentValue: yn,
  _currentValue2: yn,
  _threadCount: 0
};
function ry(e, t, l, n, a, s, c, u, o) {
  this.tag = 1, this.containerInfo = e, this.pingCache = this.current = this.pendingChildren = null, this.timeoutHandle = -1, this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null, this.callbackPriority = 0, this.expirationTimes = Mc(-1), this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0, this.entanglements = Mc(0), this.hiddenUpdates = Mc(null), this.identifierPrefix = n, this.onUncaughtError = a, this.onCaughtError = s, this.onRecoverableError = c, this.pooledCache = null, this.pooledCacheLanes = 0, this.formState = o, this.transitionTypes = null, this.incompleteTransitions = /* @__PURE__ */ new Map();
}
function Op(e, t, l, n, a, s, c, u, o, d, f, p) {
  return e = new ry(
    e,
    t,
    l,
    c,
    o,
    d,
    f,
    p,
    u
  ), t = 1, s === !0 && (t |= 24), s = pt(3, null, null, t), e.current = s, s.stateNode = e, t = qo(), t.refCount++, e.pooledCache = t, t.refCount++, s.memoizedState = {
    element: n,
    isDehydrated: l,
    cache: t
  }, Yo(s), e;
}
function Rp(e) {
  return e ? (e = Wn, e) : Wn;
}
function Ap(e, t, l, n, a, s) {
  a = Rp(a), n.context === null ? n.context = a : n.pendingContext = a, n = Kl(t), n.payload = { element: l }, s = s === void 0 ? null : s, s !== null && (n.callback = s), l = $l(e, n, t), l !== null && (gt(l, e, t), es(l, e, t));
}
function hf(e, t) {
  if (e = e.memoizedState, e !== null && e.dehydrated !== null) {
    var l = e.retryLane;
    e.retryLane = l !== 0 && l < t ? l : t;
  }
}
function Sd(e, t) {
  hf(e, t), (e = e.alternate) && hf(e, t);
}
function kp(e) {
  if (e.tag === 13 || e.tag === 31) {
    var t = kn(e, 67108864);
    t !== null && gt(t, e, 67108864), Sd(e, 67108864);
  }
}
function mf(e) {
  if (e.tag === 13 || e.tag === 31) {
    var t = Tt();
    t = To(t);
    var l = kn(e, t);
    l !== null && gt(l, e, t), Sd(e, t);
  }
}
var ja = !0;
function fy(e, t, l, n) {
  var a = P.T;
  P.T = null;
  var s = me.p;
  try {
    me.p = 2, jd(e, t, l, n);
  } finally {
    me.p = s, P.T = a;
  }
}
function hy(e, t, l, n) {
  var a = P.T;
  P.T = null;
  var s = me.p;
  try {
    me.p = 8, jd(e, t, l, n);
  } finally {
    me.p = s, P.T = a;
  }
}
function jd(e, t, l, n) {
  if (ja) {
    var a = bo(n);
    if (a === null)
      lu(
        e,
        t,
        n,
        Ii,
        l
      ), pf(e, n);
    else if (py(
      a,
      e,
      t,
      l,
      n
    ))
      n.stopPropagation();
    else if (pf(e, n), t & 4 && -1 < my.indexOf(e)) {
      for (; a !== null; ) {
        var s = Ta(a);
        if (s !== null)
          switch (s.tag) {
            case 3:
              if (s = s.stateNode, s.current.memoizedState.isDehydrated) {
                var c = fn(s.pendingLanes);
                if (c !== 0) {
                  var u = s;
                  for (u.pendingLanes |= 2, u.entangledLanes |= 2; c; ) {
                    var o = 1 << 31 - Ct(c);
                    u.entanglements[1] |= o, c &= ~o;
                  }
                  fl(s), !(he & 6) && (Zi = wt() + 500, ks(0));
                }
              }
              break;
            case 31:
            case 13:
              u = kn(s, 2), u !== null && gt(u, s, 2), bc(), Sd(s, 2);
          }
        if (s = bo(n), s === null && lu(
          e,
          t,
          n,
          Ii,
          l
        ), s === a) break;
        a = s;
      }
      a !== null && n.stopPropagation();
    } else
      lu(
        e,
        t,
        n,
        null,
        l
      );
  }
}
function bo(e) {
  return e = Oo(e), Nd(e);
}
var Ii = null;
function Nd(e) {
  if (Ii = null, e = gn(e), e !== null) {
    var t = ws(e);
    if (t === null) e = null;
    else {
      var l = t.tag;
      if (l === 13) {
        if (e = qf(t), e !== null) return e;
        e = null;
      } else if (l === 31) {
        if (e = Gf(t), e !== null) return e;
        e = null;
      } else if (l === 3) {
        if (t.stateNode.current.memoizedState.isDehydrated)
          return t.tag === 3 ? t.stateNode.containerInfo : null;
        e = null;
      } else t !== e && (e = null);
    }
  }
  return Ii = e, null;
}
function Dp(e) {
  switch (e) {
    case "beforetoggle":
    case "cancel":
    case "click":
    case "close":
    case "contextmenu":
    case "copy":
    case "cut":
    case "auxclick":
    case "dblclick":
    case "dragend":
    case "dragstart":
    case "drop":
    case "focusin":
    case "focusout":
    case "input":
    case "invalid":
    case "keydown":
    case "keypress":
    case "keyup":
    case "mousedown":
    case "mouseup":
    case "paste":
    case "pause":
    case "play":
    case "pointercancel":
    case "pointerdown":
    case "pointerup":
    case "ratechange":
    case "reset":
    case "seeked":
    case "submit":
    case "toggle":
    case "touchcancel":
    case "touchend":
    case "touchstart":
    case "volumechange":
    case "change":
    case "selectionchange":
    case "textInput":
    case "compositionstart":
    case "compositionend":
    case "compositionupdate":
    case "beforeblur":
    case "afterblur":
    case "beforeinput":
    case "blur":
    case "fullscreenchange":
    case "fullscreenerror":
    case "focus":
    case "hashchange":
    case "popstate":
    case "select":
    case "selectstart":
      return 2;
    case "drag":
    case "dragenter":
    case "dragexit":
    case "dragleave":
    case "dragover":
    case "mousemove":
    case "mouseout":
    case "mouseover":
    case "pointermove":
    case "pointerout":
    case "pointerover":
    case "resize":
    case "scroll":
    case "touchmove":
    case "wheel":
    case "mouseenter":
    case "mouseleave":
    case "pointerenter":
    case "pointerleave":
      return 8;
    case "message":
      switch (zg()) {
        case Kf:
          return 2;
        case $f:
          return 8;
        case Ci:
        case Cg:
          return 32;
        case Jf:
          return 268435456;
        default:
          return 32;
      }
    default:
      return 32;
  }
}
var So = !1, Il = null, Pl = null, en = null, Ns = /* @__PURE__ */ new Map(), _s = /* @__PURE__ */ new Map(), Ll = [], my = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(
  " "
);
function pf(e, t) {
  switch (e) {
    case "focusin":
    case "focusout":
      Il = null;
      break;
    case "dragenter":
    case "dragleave":
      Pl = null;
      break;
    case "mouseover":
    case "mouseout":
      en = null;
      break;
    case "pointerover":
    case "pointerout":
      Ns.delete(t.pointerId);
      break;
    case "gotpointercapture":
    case "lostpointercapture":
      _s.delete(t.pointerId);
  }
}
function Ga(e, t, l, n, a, s) {
  return e === null || e.nativeEvent !== s ? (e = {
    blockedOn: t,
    domEventName: l,
    eventSystemFlags: n,
    nativeEvent: s,
    targetContainers: [a]
  }, t !== null && (t = Ta(t), t !== null && kp(t)), e) : (e.eventSystemFlags |= n, t = e.targetContainers, a !== null && t.indexOf(a) === -1 && t.push(a), e);
}
function py(e, t, l, n, a) {
  switch (t) {
    case "focusin":
      return Il = Ga(
        Il,
        e,
        t,
        l,
        n,
        a
      ), !0;
    case "dragenter":
      return Pl = Ga(
        Pl,
        e,
        t,
        l,
        n,
        a
      ), !0;
    case "mouseover":
      return en = Ga(
        en,
        e,
        t,
        l,
        n,
        a
      ), !0;
    case "pointerover":
      var s = a.pointerId;
      return Ns.set(
        s,
        Ga(
          Ns.get(s) || null,
          e,
          t,
          l,
          n,
          a
        )
      ), !0;
    case "gotpointercapture":
      return s = a.pointerId, _s.set(
        s,
        Ga(
          _s.get(s) || null,
          e,
          t,
          l,
          n,
          a
        )
      ), !0;
  }
  return !1;
}
function Up(e) {
  var t = gn(e.target);
  if (t !== null) {
    var l = ws(t);
    if (l !== null) {
      if (t = l.tag, t === 13) {
        if (t = qf(l), t !== null) {
          e.blockedOn = t, Gd(e.priority, function() {
            mf(l);
          });
          return;
        }
      } else if (t === 31) {
        if (t = Gf(l), t !== null) {
          e.blockedOn = t, Gd(e.priority, function() {
            mf(l);
          });
          return;
        }
      } else if (t === 3 && l.stateNode.current.memoizedState.isDehydrated) {
        e.blockedOn = l.tag === 3 ? l.stateNode.containerInfo : null;
        return;
      }
    }
  }
  e.blockedOn = null;
}
function Ni(e) {
  if (e.blockedOn !== null) return !1;
  for (var t = e.targetContainers; 0 < t.length; ) {
    var l = bo(e.nativeEvent);
    if (l === null) {
      l = e.nativeEvent;
      var n = new l.constructor(
        l.type,
        l
      );
      Nu = n, l.target.dispatchEvent(n), Nu = null;
    } else
      return t = Ta(l), t !== null && kp(t), e.blockedOn = l, !1;
    t.shift();
  }
  return !0;
}
function gf(e, t, l) {
  Ni(e) && l.delete(t);
}
function gy() {
  So = !1, Il !== null && Ni(Il) && (Il = null), Pl !== null && Ni(Pl) && (Pl = null), en !== null && Ni(en) && (en = null), Ns.forEach(gf), _s.forEach(gf);
}
function Ps(e, t) {
  e.blockedOn === t && (e.blockedOn = null, So || (So = !0, Xe.unstable_scheduleCallback(
    Xe.unstable_NormalPriority,
    gy
  )));
}
var ei = null;
function vf(e) {
  ei !== e && (ei = e, Xe.unstable_scheduleCallback(
    Xe.unstable_NormalPriority,
    function() {
      ei === e && (ei = null);
      for (var t = 0; t < e.length; t += 3) {
        var l = e[t], n = e[t + 1], a = e[t + 2];
        if (typeof n != "function") {
          if (Nd(n || l) === null)
            continue;
          break;
        }
        var s = Ta(l);
        s !== null && (e.splice(t, 3), t -= 3, Hu(
          s,
          {
            pending: !0,
            data: a,
            method: l.method,
            action: n
          },
          n,
          a
        ));
      }
    }
  ));
}
function Na(e) {
  function t(o) {
    return Ps(o, e);
  }
  Il !== null && Ps(Il, e), Pl !== null && Ps(Pl, e), en !== null && Ps(en, e), Ns.forEach(t), _s.forEach(t);
  for (var l = 0; l < Ll.length; l++) {
    var n = Ll[l];
    n.blockedOn === e && (n.blockedOn = null);
  }
  for (; 0 < Ll.length && (l = Ll[0], l.blockedOn === null); )
    Up(l), l.blockedOn === null && Ll.shift();
  if (l = (e.ownerDocument || e).$$reactFormReplay, l != null)
    for (n = 0; n < l.length; n += 3) {
      var a = l[n], s = l[n + 1], c = a[yt] || null;
      if (typeof s == "function")
        c || vf(l);
      else if (c) {
        var u = null;
        if (s && s.hasAttribute("formAction")) {
          if (a = s, c = s[yt] || null)
            u = c.formAction;
          else if (Nd(a) !== null) continue;
        } else u = c.action;
        typeof u == "function" ? l[n + 1] = u : (l.splice(n, 3), n -= 3), vf(l);
      }
    }
}
function Lp() {
  function e(s) {
    s.canIntercept && s.info === "react-transition" && s.intercept({
      handler: function() {
        return new Promise(function(c) {
          return a = c;
        });
      },
      focusReset: "manual",
      scroll: "manual"
    });
  }
  function t() {
    a !== null && (a(), a = null), n || setTimeout(l, 20);
  }
  function l() {
    if (!n && !navigation.transition) {
      var s = navigation.currentEntry;
      s && s.url != null && navigation.navigate(s.url, {
        state: s.getState(),
        info: "react-transition",
        history: "replace"
      });
    }
  }
  if (typeof navigation == "object") {
    var n = !1, a = null;
    return navigation.addEventListener("navigate", e), navigation.addEventListener("navigatesuccess", t), navigation.addEventListener("navigateerror", t), setTimeout(l, 100), function() {
      n = !0, navigation.removeEventListener("navigate", e), navigation.removeEventListener("navigatesuccess", t), navigation.removeEventListener("navigateerror", t), a !== null && (a(), a = null);
    };
  }
}
function _d(e) {
  this._internalRoot = e;
}
Nc.prototype.render = _d.prototype.render = function(e) {
  var t = this._internalRoot;
  if (t === null) throw Error(A(409));
  var l = t.current, n = Tt();
  Ap(l, n, e, t, null, null);
};
Nc.prototype.unmount = _d.prototype.unmount = function() {
  var e = this._internalRoot;
  if (e !== null) {
    this._internalRoot = null;
    var t = e.containerInfo;
    Ap(e.current, 2, null, e, null, null), bc(), t[Ca] = null;
  }
};
function Nc(e) {
  this._internalRoot = e;
}
Nc.prototype.unstable_scheduleHydration = function(e) {
  if (e) {
    var t = th();
    e = { blockedOn: null, target: e, priority: t };
    for (var l = 0; l < Ll.length && t !== 0 && t < Ll[l].priority; l++) ;
    Ll.splice(l, 0, e), l === 0 && Up(e);
  }
};
var yf = Bf.version;
if (yf !== "19.3.1")
  throw Error(
    A(
      527,
      yf,
      "19.3.1"
    )
  );
me.findDOMNode = function(e) {
  var t = e._reactInternals;
  if (t === void 0)
    throw typeof e.render == "function" ? Error(A(188)) : (e = Object.keys(e).join(","), Error(A(268, e)));
  return e = pg(t), e = e !== null ? Vf(e) : null, e = e === null ? null : e.stateNode, e;
};
var vy = {
  bundleType: 0,
  version: "19.3.1",
  rendererPackageName: "react-dom",
  currentDispatcherRef: P,
  reconcilerVersion: "19.3.1"
};
if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
  var ti = __REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (!ti.isDisabled && ti.supportsFiber)
    try {
      zs = ti.inject(
        vy
      ), zt = ti;
    } catch {
    }
}
nc.createRoot = function(e, t) {
  if (!Hf(e)) throw Error(A(299));
  var l = !1, n = "", a = ym, s = xm, c = bm;
  return t != null && (t.unstable_strictMode === !0 && (l = !0), t.identifierPrefix !== void 0 && (n = t.identifierPrefix), t.onUncaughtError !== void 0 && (a = t.onUncaughtError), t.onCaughtError !== void 0 && (s = t.onCaughtError), t.onRecoverableError !== void 0 && (c = t.onRecoverableError)), t = Op(
    e,
    1,
    !1,
    null,
    null,
    l,
    n,
    null,
    a,
    s,
    c,
    Lp
  ), e[Ca] = t.current, pd(e), new _d(t);
};
nc.hydrateRoot = function(e, t, l) {
  if (!Hf(e)) throw Error(A(299));
  var n = !1, a = "", s = ym, c = xm, u = bm, o = null;
  return l != null && (l.unstable_strictMode === !0 && (n = !0), l.identifierPrefix !== void 0 && (a = l.identifierPrefix), l.onUncaughtError !== void 0 && (s = l.onUncaughtError), l.onCaughtError !== void 0 && (c = l.onCaughtError), l.onRecoverableError !== void 0 && (u = l.onRecoverableError), l.formState !== void 0 && (o = l.formState)), t = Op(
    e,
    1,
    !0,
    t,
    l ?? null,
    n,
    a,
    o,
    s,
    c,
    u,
    Lp
  ), t.context = Rp(null), l = t.current, n = Tt(), n = To(n), a = Kl(n), a.callback = null, $l(l, a, n), l = n, t.current.lanes = l, Ts(t, l), fl(t), e[Ca] = t.current, pd(e), new Nc(t);
};
nc.version = "19.3.1";
function Bp() {
  if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
    try {
      __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(Bp);
    } catch (e) {
      console.error(e);
    }
}
Bp(), Of.exports = nc;
var yy = Of.exports;
function xy(e) {
  try {
    return decodeURIComponent(e);
  } catch {
    return e;
  }
}
function by(e) {
  const t = /^#?L(\d+)(?:-L?(\d+))?$/i.exec(e.trim());
  if (!t)
    return {};
  const l = Number(t[1]), n = t[2] ? Number(t[2]) : l;
  return !Number.isFinite(l) || l < 1 ? {} : { lineStart: Math.min(l, n), lineEnd: Math.max(l, n) };
}
function Hp(e, t) {
  const [l, n = ""] = e.split("#"), [a, s = ""] = l.split("?"), c = new URLSearchParams(s);
  let u = a || "/";
  u.startsWith("/workspace/dev/apps/depot") && (u = u.slice(25) || "/");
  const o = u.split("/").filter(Boolean).map(xy);
  if (o.length === 0)
    return { kind: "repos", ws: t };
  if (o[0] !== "w" || !o[1])
    return { kind: "not-found", raw: e, ws: t };
  const d = o[1];
  if (o.length === 2 || o.length === 3 && o[2] === "repos")
    return { kind: "repos", ws: d };
  if (o[2] === "search")
    return { kind: "ws-search", ws: d, q: c.get("q") ?? "" };
  if (o[2] === "insights") {
    const r = c.get("window");
    return { kind: "ws-insights", ws: d, window: r === "7d" || r === "90d" ? r : "30d" };
  }
  if (o[2] !== "repos" || !o[3])
    return { kind: "not-found", raw: e, ws: d };
  const f = o[3], p = o.slice(4);
  if (p.length === 0)
    return { kind: "repo-home", ws: d, repoId: f };
  const h = p[0];
  if (h === "tree" && p[1])
    return { kind: "tree", ws: d, repoId: f, rev: p[1], path: p.slice(2).join("/") };
  if (h === "blob" && p[1]) {
    const { lineStart: r, lineEnd: y } = by(n);
    return { kind: "blob", ws: d, repoId: f, rev: p[1], path: p.slice(2).join("/"), lineStart: r, lineEnd: y };
  }
  if (h === "revs") {
    if (p.length === 1)
      return { kind: "revs", ws: d, repoId: f, branch: c.get("branch") ?? void 0 };
    if (p.length === 2)
      return { kind: "rev-detail", ws: d, repoId: f, rev: p[1] };
    if (p.length === 3 && p[2] === "checks")
      return { kind: "checks", ws: d, repoId: f, rev: p[1] };
  }
  if (h === "locks" && p.length === 1)
    return { kind: "locks", ws: d, repoId: f };
  if (h === "reviews") {
    if (p.length === 1) {
      const r = c.get("state");
      return {
        kind: "reviews",
        ws: d,
        repoId: f,
        state: r === "open" || r === "merged" || r === "closed" || r === "all" ? r : "open"
      };
    }
    if (p.length === 2) {
      const r = c.get("tab") === "files" ? "files" : "conversation";
      return { kind: "review-detail", ws: d, repoId: f, reviewId: p[1], tab: r };
    }
  }
  if (h === "compare") {
    let r = c.get("base") ?? "", y = c.get("head") ?? "";
    if (p[1] && p[1].includes("...")) {
      const [S, w] = p[1].split("...");
      r = S || r, y = w || y;
    }
    return { kind: "compare", ws: d, repoId: f, base: r, head: y };
  }
  if (h === "branches" && p.length === 1)
    return { kind: "branches", ws: d, repoId: f };
  if (h === "tags" && p.length === 1)
    return { kind: "tags", ws: d, repoId: f };
  if (h === "releases")
    return { kind: "releases", ws: d, repoId: f, releaseId: p[1] };
  if (h === "search")
    return { kind: "search", ws: d, repoId: f, q: c.get("q") ?? "" };
  if (h === "insights") {
    const r = c.get("window");
    return { kind: "insights", ws: d, repoId: f, window: r === "7d" || r === "90d" ? r : "30d" };
  }
  return h === "settings" && p[1] === "rules" ? { kind: "rulesets", ws: d, repoId: f } : { kind: "not-found", raw: e, ws: d };
}
function xf(e) {
  return e.split("/").filter(Boolean).map((t) => encodeURIComponent(t)).join("/");
}
function qp(e, t) {
  const l = encodeURIComponent(e), n = t ? `/w/${l}/repos/${encodeURIComponent(t)}` : `/w/${l}/repos`;
  return {
    repos: () => `/w/${l}/repos`,
    wsSearch: (a = "") => `/w/${l}/search${a ? `?q=${encodeURIComponent(a)}` : ""}`,
    wsInsights: (a = "30d") => `/w/${l}/insights?window=${a}`,
    repoHome: (a = t) => `/w/${l}/repos/${encodeURIComponent(a)}`,
    tree: (a, s = "", c = t) => `/w/${l}/repos/${encodeURIComponent(c)}/tree/${encodeURIComponent(a)}${s ? `/${xf(s)}` : ""}`,
    blob: (a, s, c, u, o = t) => {
      const d = c ? u && u !== c ? `#L${c}-L${u}` : `#L${c}` : "";
      return `/w/${l}/repos/${encodeURIComponent(o)}/blob/${encodeURIComponent(a)}/${xf(s)}${d}`;
    },
    revs: (a, s = t) => `/w/${l}/repos/${encodeURIComponent(s)}/revs${a ? `?branch=${encodeURIComponent(a)}` : ""}`,
    revDetail: (a, s = t) => `/w/${l}/repos/${encodeURIComponent(s)}/revs/${encodeURIComponent(a)}`,
    checks: (a, s = t) => `/w/${l}/repos/${encodeURIComponent(s)}/revs/${encodeURIComponent(a)}/checks`,
    locks: (a = t) => `/w/${l}/repos/${encodeURIComponent(a)}/locks`,
    reviews: (a, s = t) => `/w/${l}/repos/${encodeURIComponent(s)}/reviews${a ? `?state=${encodeURIComponent(a)}` : ""}`,
    reviewDetail: (a, s, c = t) => `/w/${l}/repos/${encodeURIComponent(c)}/reviews/${encodeURIComponent(a)}${s === "files" ? "?tab=files" : ""}`,
    compare: (a, s, c = t) => `/w/${l}/repos/${encodeURIComponent(c)}/compare/${encodeURIComponent(a)}...${encodeURIComponent(s)}`,
    branches: (a = t) => `/w/${l}/repos/${encodeURIComponent(a)}/branches`,
    tags: (a = t) => `/w/${l}/repos/${encodeURIComponent(a)}/tags`,
    releases: (a, s = t) => `/w/${l}/repos/${encodeURIComponent(s)}/releases${a ? `/${encodeURIComponent(a)}` : ""}`,
    search: (a = "", s = t) => `/w/${l}/repos/${encodeURIComponent(s)}/search${a ? `?q=${encodeURIComponent(a)}` : ""}`,
    insights: (a = "30d", s = t) => `/w/${l}/repos/${encodeURIComponent(s)}/insights?window=${a}`,
    rulesets: (a = t) => `/w/${l}/repos/${encodeURIComponent(a)}/settings/rules`,
    base: n
  };
}
function Sy(e, t) {
  const l = async (s, c, u = {}) => {
    if (t)
      return t(s, c, u);
    const o = e;
    if (typeof o.rawJson == "function")
      return await o.rawJson(s, c, u);
    throw new Error(`Endpoint ${s} ${c} requires upgraded @xenosystem/depot-sdk/api`);
  }, n = e, a = (s, c, u) => typeof n[s] == "function" ? n[s](...c) : l(u.method, u.path, { repoId: u.repoId, body: u.body });
  return {
    listRepos: (s, c) => e.repoList(s, c),
    createRepo: (s, c) => e.repoCreate(s, c),
    getRepo: (s) => e.repoView(s),
    listBranches: (s) => e.branchList(s),
    createBranch: (s, c) => a("branchCreate", [s, c], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/branches`,
      repoId: s,
      body: c
    }),
    deleteBranch: (s, c) => a("branchDelete", [s, c], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(s)}/branches/${encodeURIComponent(c)}`,
      repoId: s
    }),
    listTree: (s, c, u) => e.treeList(s, c, { path: u }),
    listPaths: (s, c, u, o) => {
      const d = new URLSearchParams();
      u && d.set("q", u), o && d.set("limit", String(o));
      const f = d.toString() ? `?${d.toString()}` : "";
      return a("revPaths", [s, c, { q: u, limit: o }], {
        method: "GET",
        path: `/repos/${encodeURIComponent(s)}/revs/${encodeURIComponent(c)}/paths${f}`,
        repoId: s
      });
    },
    getBlobBytes: async (s, c, u, o) => (await e.blobGet(s, c, u, {
      range: o ? `bytes=${o.start}-${o.end}` : void 0
    })).bytes,
    getAssetMeta: (s, c, u) => a("assetMeta", [s, c, u], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/revs/${encodeURIComponent(c)}/asset-meta?path=${encodeURIComponent(u)}`,
      repoId: s
    }),
    getBlame: (s, c, u) => a("revBlame", [s, c, u], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/revs/${encodeURIComponent(c)}/blame?path=${encodeURIComponent(u)}`,
      repoId: s
    }),
    listRevs: (s, c) => e.revList(s, c),
    getRev: (s, c) => e.revView(s, c),
    getDiff: (s, c) => e.diffRevs(s, c),
    compare: (s, c, u, o = "patch") => a("compareRevs", [s, { base: c, head: u, format: o }], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/compare?base=${encodeURIComponent(c)}&head=${encodeURIComponent(u)}&format=${encodeURIComponent(o)}`,
      repoId: s
    }),
    listLocks: (s) => e.lockList(s),
    acquireLocks: (s, c, u) => e.lockAcquire(s, { paths: c, branch: u }),
    releaseLocks: (s, c, u) => e.lockRelease(s, { paths: c, branch: u?.branch, force: u?.force }),
    listReviews: (s, c) => e.reviewList(s, { state: c }),
    createReview: (s, c) => e.reviewCreate(s, c),
    getReview: (s, c) => e.reviewView(s, c),
    getReviewDiff: async (s, c, u) => {
      if (u?.from_rev || u?.to_rev) {
        const d = new URLSearchParams();
        return u.from_rev && d.set("from_rev", u.from_rev), u.to_rev && d.set("to_rev", u.to_rev), u.format && d.set("format", u.format), a("reviewDiff", [s, c, u], {
          method: "GET",
          path: `/repos/${encodeURIComponent(s)}/reviews/${encodeURIComponent(c)}/diff?${d.toString()}`,
          repoId: s
        });
      }
      const o = await e.reviewDiff(s, c, { format: u?.format ?? "patch" });
      return { repo_id: s, to: c, changes: o.changes };
    },
    listReviewSnapshots: (s, c) => a("reviewSnapshots", [s, c], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/reviews/${encodeURIComponent(c)}/snapshots`,
      repoId: s
    }),
    listReviewComments: (s, c) => e.reviewComments(s, c),
    addReviewComment: (s, c, u) => e.reviewComment(s, c, u),
    resolveReviewComment: (s, c, u, o) => a("reviewResolveComment", [s, c, u, o], {
      method: "PATCH",
      path: `/repos/${encodeURIComponent(s)}/reviews/${encodeURIComponent(c)}/comments/${encodeURIComponent(u)}/resolve`,
      repoId: s,
      body: { resolved: o }
    }),
    applySuggestion: (s, c, u) => a("reviewApplySuggestion", [s, c, u], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/reviews/${encodeURIComponent(c)}/apply-suggestion`,
      repoId: s,
      body: u
    }),
    approveReview: (s, c) => e.reviewApprove(s, c),
    requestChangesReview: (s, c, u) => a("reviewRequestChanges", [s, c, u], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/reviews/${encodeURIComponent(c)}/request-changes`,
      repoId: s,
      body: u ? { body: u } : {}
    }),
    requestReviewers: (s, c, u) => a("reviewRequestReviewers", [s, c, u], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/reviews/${encodeURIComponent(c)}/request-reviewers`,
      repoId: s,
      body: { actor_ids: u }
    }),
    mergeReview: (s, c) => e.reviewMerge(s, c),
    closeReview: (s, c) => e.reviewClose(s, c),
    listChecks: (s, c) => e.revChecks(s, c),
    streamRunEvents: async (s, c, u) => {
      for await (const o of e.runEvents(s, c, { lastEventId: u.lastEventId, signal: u.signal }))
        u.onEvent(o);
    },
    submitAnnotationFeedback: (s, c, u) => a("annotationFeedback", [s, c, u], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/runs/${encodeURIComponent(c)}/annotations/feedback`,
      repoId: s,
      body: u
    }),
    listTags: (s) => a("tagList", [s], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/tags`,
      repoId: s
    }),
    createTag: (s, c) => a("tagCreate", [s, c], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/tags`,
      repoId: s,
      body: c
    }),
    deleteTag: (s, c) => a("tagDelete", [s, c], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(s)}/tags/${encodeURIComponent(c)}`,
      repoId: s
    }),
    listReleases: (s) => a("releaseList", [s], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/releases`,
      repoId: s
    }),
    createRelease: (s, c) => a("releaseCreate", [s, c], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/releases`,
      repoId: s,
      body: c
    }),
    updateRelease: (s, c, u) => a("releaseUpdate", [s, c, u], {
      method: "PATCH",
      path: `/repos/${encodeURIComponent(s)}/releases/${encodeURIComponent(c)}`,
      repoId: s,
      body: u
    }),
    deleteRelease: (s, c) => a("releaseDelete", [s, c], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(s)}/releases/${encodeURIComponent(c)}`,
      repoId: s
    }),
    listRulesets: (s) => a("rulesetList", [s], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/rulesets`,
      repoId: s
    }),
    createRuleset: (s, c) => a("rulesetCreate", [s, c], {
      method: "POST",
      path: `/repos/${encodeURIComponent(s)}/rulesets`,
      repoId: s,
      body: c
    }),
    updateRuleset: (s, c, u) => a("rulesetUpdate", [s, c, u], {
      method: "PATCH",
      path: `/repos/${encodeURIComponent(s)}/rulesets/${encodeURIComponent(c)}`,
      repoId: s,
      body: u
    }),
    deleteRuleset: (s, c) => a("rulesetDelete", [s, c], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(s)}/rulesets/${encodeURIComponent(c)}`,
      repoId: s
    }),
    searchRepo: (s, c) => {
      const u = new URLSearchParams({ q: c.q });
      return c.rev && u.set("rev", c.rev), c.path && u.set("path", c.path), c.ext && u.set("ext", c.ext), c.limit && u.set("limit", String(c.limit)), c.cursor && u.set("cursor", c.cursor), a("searchRepo", [s, c], {
        method: "GET",
        path: `/repos/${encodeURIComponent(s)}/search?${u.toString()}`,
        repoId: s
      });
    },
    searchWorkspace: (s, c) => {
      const u = new URLSearchParams({ q: c.q });
      return c.limit && u.set("limit", String(c.limit)), c.cursor && u.set("cursor", c.cursor), a("searchWorkspace", [s, c], {
        method: "GET",
        path: `/w/${encodeURIComponent(s)}/search?${u.toString()}`
      });
    },
    getRepoInsights: (s, c) => a("repoInsights", [s, c], {
      method: "GET",
      path: `/repos/${encodeURIComponent(s)}/insights?window=${encodeURIComponent(c)}`,
      repoId: s
    }),
    getWorkspaceInsights: (s, c) => a("workspaceInsights", [s, c], {
      method: "GET",
      path: `/w/${encodeURIComponent(s)}/insights?window=${encodeURIComponent(c)}`
    })
  };
}
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const jy = (e) => e.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase(), Gp = (...e) => e.filter((t, l, n) => !!t && t.trim() !== "" && n.indexOf(t) === l).join(" ").trim();
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Ny = {
  xmlns: "http://www.w3.org/2000/svg",
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round"
};
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const _y = b.forwardRef(
  ({
    color: e = "currentColor",
    size: t = 24,
    strokeWidth: l = 2,
    absoluteStrokeWidth: n,
    className: a = "",
    children: s,
    iconNode: c,
    ...u
  }, o) => b.createElement(
    "svg",
    {
      ref: o,
      ...Ny,
      width: t,
      height: t,
      stroke: e,
      strokeWidth: n ? Number(l) * 24 / Number(t) : l,
      className: Gp("lucide", a),
      ...u
    },
    [
      ...c.map(([d, f]) => b.createElement(d, f)),
      ...Array.isArray(s) ? s : [s]
    ]
  )
);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const I = (e, t) => {
  const l = b.forwardRef(
    ({ className: n, ...a }, s) => b.createElement(_y, {
      ref: s,
      iconNode: t,
      className: Gp(`lucide-${jy(e)}`, n),
      ...a
    })
  );
  return l.displayName = `${e}`, l;
};
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const wy = I("ArrowUp", [
  ["path", { d: "m5 12 7-7 7 7", key: "hav0vg" }],
  ["path", { d: "M12 19V5", key: "x0mq9r" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Vp = I("ChartColumn", [
  ["path", { d: "M3 3v16a2 2 0 0 0 2 2h16", key: "c24i48" }],
  ["path", { d: "M18 17V9", key: "2bz60n" }],
  ["path", { d: "M13 17V5", key: "1frdt8" }],
  ["path", { d: "M8 17v-3", key: "17ska0" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const zy = I("Check", [["path", { d: "M20 6 9 17l-5-5", key: "1gmf2c" }]]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const wd = I("ChevronDown", [
  ["path", { d: "m6 9 6 6 6-6", key: "qrunsl" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const zd = I("ChevronRight", [
  ["path", { d: "m9 18 6-6-6-6", key: "mthhwq" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Cd = I("CircleCheck", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
  ["path", { d: "m9 12 2 2 4-4", key: "dzmm74" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Yp = I("CircleX", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
  ["path", { d: "m15 9-6 6", key: "1uzhvr" }],
  ["path", { d: "m9 9 6 6", key: "z0biqf" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Cy = I("Clock", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
  ["polyline", { points: "12 6 12 12 16 14", key: "68esgv" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Xp = I("CodeXml", [
  ["path", { d: "m18 16 4-4-4-4", key: "1inbqp" }],
  ["path", { d: "m6 8-4 4 4 4", key: "15zrgr" }],
  ["path", { d: "m14.5 4-5 16", key: "e7oirm" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ty = I("Columns2", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", key: "afitv7" }],
  ["path", { d: "M12 3v18", key: "108xh3" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ey = I("Contrast", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
  ["path", { d: "M12 18a6 6 0 0 0 0-12v12z", key: "j4l70d" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const My = I("Copy", [
  ["rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2", key: "17jyea" }],
  ["path", { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2", key: "zix9uf" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Oy = I("Database", [
  ["ellipse", { cx: "12", cy: "5", rx: "9", ry: "3", key: "msslwz" }],
  ["path", { d: "M3 5V19A9 3 0 0 0 21 19V5", key: "1wlel7" }],
  ["path", { d: "M3 12A9 3 0 0 0 21 12", key: "mv7ke4" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ry = I("Download", [
  ["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", key: "ih7n3h" }],
  ["polyline", { points: "7 10 12 15 17 10", key: "2ggqvy" }],
  ["line", { x1: "12", x2: "12", y1: "15", y2: "3", key: "1vk2je" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Qp = I("ExternalLink", [
  ["path", { d: "M15 3h6v6", key: "1q9fwt" }],
  ["path", { d: "M10 14 21 3", key: "gplh6r" }],
  ["path", { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6", key: "a6xqqp" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const _c = I("FileCode2", [
  ["path", { d: "M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4", key: "1pf5j1" }],
  ["path", { d: "M14 2v4a2 2 0 0 0 2 2h4", key: "tnqrlb" }],
  ["path", { d: "m5 12-3 3 3 3", key: "oke12k" }],
  ["path", { d: "m9 18 3-3-3-3", key: "112psh" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const bf = I("FileText", [
  ["path", { d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", key: "1rqfz7" }],
  ["path", { d: "M14 2v4a2 2 0 0 0 2 2h4", key: "tnqrlb" }],
  ["path", { d: "M10 9H8", key: "b1mrlr" }],
  ["path", { d: "M16 13H8", key: "t4e002" }],
  ["path", { d: "M16 17H8", key: "z1uh3a" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ay = I("FolderGit2", [
  [
    "path",
    {
      d: "M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v5",
      key: "1w6njk"
    }
  ],
  ["circle", { cx: "13", cy: "12", r: "2", key: "1j92g6" }],
  ["path", { d: "M18 19c-2.8 0-5-2.2-5-5v8", key: "pkpw2h" }],
  ["circle", { cx: "20", cy: "19", r: "2", key: "1obnsp" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const ky = I("FolderOpen", [
  [
    "path",
    {
      d: "m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2",
      key: "usdka0"
    }
  ]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Zp = I("Folder", [
  [
    "path",
    {
      d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
      key: "1kt360"
    }
  ]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Kp = I("GitBranch", [
  ["line", { x1: "6", x2: "6", y1: "3", y2: "15", key: "17qcm7" }],
  ["circle", { cx: "18", cy: "6", r: "3", key: "1h7g24" }],
  ["circle", { cx: "6", cy: "18", r: "3", key: "fqmcym" }],
  ["path", { d: "M18 9a9 9 0 0 1-9 9", key: "n2h4wq" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const $p = I("GitCommitHorizontal", [
  ["circle", { cx: "12", cy: "12", r: "3", key: "1v7zrd" }],
  ["line", { x1: "3", x2: "9", y1: "12", y2: "12", key: "1dyftd" }],
  ["line", { x1: "15", x2: "21", y1: "12", y2: "12", key: "oup4p8" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Td = I("GitCompareArrows", [
  ["circle", { cx: "5", cy: "6", r: "3", key: "1qnov2" }],
  ["path", { d: "M12 6h5a2 2 0 0 1 2 2v7", key: "1yj91y" }],
  ["path", { d: "m15 9-3-3 3-3", key: "1lwv8l" }],
  ["circle", { cx: "19", cy: "18", r: "3", key: "1qljk2" }],
  ["path", { d: "M12 18H7a2 2 0 0 1-2-2V9", key: "16sdep" }],
  ["path", { d: "m9 15 3 3-3 3", key: "1m3kbl" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Dy = I("GitMerge", [
  ["circle", { cx: "18", cy: "18", r: "3", key: "1xkwt0" }],
  ["circle", { cx: "6", cy: "6", r: "3", key: "1lh9wr" }],
  ["path", { d: "M6 21V9a9 9 0 0 0 9 9", key: "7kw0sc" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Jp = I("GitPullRequest", [
  ["circle", { cx: "18", cy: "18", r: "3", key: "1xkwt0" }],
  ["circle", { cx: "6", cy: "6", r: "3", key: "1lh9wr" }],
  ["path", { d: "M13 6h3a2 2 0 0 1 2 2v7", key: "1yeb86" }],
  ["line", { x1: "6", x2: "6", y1: "9", y2: "21", key: "rroup" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Fp = I("HardDrive", [
  ["line", { x1: "22", x2: "2", y1: "12", y2: "12", key: "1y58io" }],
  [
    "path",
    {
      d: "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
      key: "oot6mr"
    }
  ],
  ["line", { x1: "6", x2: "6.01", y1: "16", y2: "16", key: "sgf278" }],
  ["line", { x1: "10", x2: "10.01", y1: "16", y2: "16", key: "1l4acy" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Uy = I("History", [
  ["path", { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", key: "1357e3" }],
  ["path", { d: "M3 3v5h5", key: "1xhq8a" }],
  ["path", { d: "M12 7v5l4 2", key: "1fdv2h" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ly = I("Keyboard", [
  ["path", { d: "M10 8h.01", key: "1r9ogq" }],
  ["path", { d: "M12 12h.01", key: "1mp3jc" }],
  ["path", { d: "M14 8h.01", key: "1primd" }],
  ["path", { d: "M16 12h.01", key: "1l6xoz" }],
  ["path", { d: "M18 8h.01", key: "emo2bl" }],
  ["path", { d: "M6 8h.01", key: "x9i8wu" }],
  ["path", { d: "M7 16h10", key: "wp8him" }],
  ["path", { d: "M8 12h.01", key: "czm47f" }],
  ["rect", { width: "20", height: "16", x: "2", y: "4", rx: "2", key: "18n3k1" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const By = I("Link2", [
  ["path", { d: "M9 17H7A5 5 0 0 1 7 7h2", key: "8i5ue5" }],
  ["path", { d: "M15 7h2a5 5 0 1 1 0 10h-2", key: "1b9ql8" }],
  ["line", { x1: "8", x2: "16", y1: "12", y2: "12", key: "1jonct" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Wp = I("LockOpen", [
  ["rect", { width: "18", height: "11", x: "3", y: "11", rx: "2", ry: "2", key: "1w4ew1" }],
  ["path", { d: "M7 11V7a5 5 0 0 1 9.9-1", key: "1mm8w8" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const dl = I("Lock", [
  ["rect", { width: "18", height: "11", x: "3", y: "11", rx: "2", ry: "2", key: "1w4ew1" }],
  ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4", key: "fwvmzm" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ip = I("MessageSquare", [
  ["path", { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", key: "1lielz" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Hy = I("Moon", [
  ["path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z", key: "a7tn18" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Pp = I("Package", [
  [
    "path",
    {
      d: "M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z",
      key: "1a0edw"
    }
  ],
  ["path", { d: "M12 22V12", key: "d0xqtd" }],
  ["path", { d: "m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7", key: "yx3hmr" }],
  ["path", { d: "m7.5 4.27 9 5.15", key: "1c824w" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const qy = I("PanelLeft", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", key: "afitv7" }],
  ["path", { d: "M9 3v18", key: "fh3hqa" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Gy = I("PanelRight", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", key: "afitv7" }],
  ["path", { d: "M15 3v18", key: "14nvp0" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const _a = I("Plus", [
  ["path", { d: "M5 12h14", key: "1ays0h" }],
  ["path", { d: "M12 5v14", key: "s699le" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Vy = I("Radio", [
  ["path", { d: "M4.9 19.1C1 15.2 1 8.8 4.9 4.9", key: "1vaf9d" }],
  ["path", { d: "M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5", key: "u1ii0m" }],
  ["circle", { cx: "12", cy: "12", r: "2", key: "1c9p78" }],
  ["path", { d: "M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5", key: "1j5fej" }],
  ["path", { d: "M19.1 4.9C23 8.8 23 15.1 19.1 19", key: "10b0cb" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Yy = I("Rows2", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", key: "afitv7" }],
  ["path", { d: "M3 12h18", key: "1i2n21" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const ka = I("Search", [
  ["circle", { cx: "11", cy: "11", r: "8", key: "4ej97u" }],
  ["path", { d: "m21 21-4.3-4.3", key: "1qie3q" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Xy = I("Settings", [
  [
    "path",
    {
      d: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",
      key: "1qme2f"
    }
  ],
  ["circle", { cx: "12", cy: "12", r: "3", key: "1v7zrd" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const eg = I("ShieldAlert", [
  [
    "path",
    {
      d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
      key: "oel41y"
    }
  ],
  ["path", { d: "M12 8v4", key: "1got3b" }],
  ["path", { d: "M12 16h.01", key: "1drbdi" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ed = I("ShieldCheck", [
  [
    "path",
    {
      d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
      key: "oel41y"
    }
  ],
  ["path", { d: "m9 12 2 2 4-4", key: "dzmm74" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const tg = I("Shield", [
  [
    "path",
    {
      d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
      key: "oel41y"
    }
  ]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Qy = I("Sparkles", [
  [
    "path",
    {
      d: "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",
      key: "4pj2yx"
    }
  ],
  ["path", { d: "M20 3v4", key: "1olli1" }],
  ["path", { d: "M22 5h-4", key: "1gvqau" }],
  ["path", { d: "M4 17v2", key: "vumght" }],
  ["path", { d: "M5 18H3", key: "zchphs" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Zy = I("Sun", [
  ["circle", { cx: "12", cy: "12", r: "4", key: "4exip2" }],
  ["path", { d: "M12 2v2", key: "tus03m" }],
  ["path", { d: "M12 20v2", key: "1lh1kg" }],
  ["path", { d: "m4.93 4.93 1.41 1.41", key: "149t6j" }],
  ["path", { d: "m17.66 17.66 1.41 1.41", key: "ptbguv" }],
  ["path", { d: "M2 12h2", key: "1t8f8n" }],
  ["path", { d: "M20 12h2", key: "1q8mjw" }],
  ["path", { d: "m6.34 17.66-1.41 1.41", key: "1m8zz5" }],
  ["path", { d: "m19.07 4.93-1.41 1.41", key: "1shlcs" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const lg = I("Tag", [
  [
    "path",
    {
      d: "M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z",
      key: "vktsd0"
    }
  ],
  ["circle", { cx: "7.5", cy: "7.5", r: ".5", fill: "currentColor", key: "kqv944" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Ky = I("ThumbsDown", [
  ["path", { d: "M17 14V2", key: "8ymqnk" }],
  [
    "path",
    {
      d: "M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
      key: "m61m77"
    }
  ]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const Pi = I("Trash2", [
  ["path", { d: "M3 6h18", key: "d0wm0j" }],
  ["path", { d: "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6", key: "4alrt4" }],
  ["path", { d: "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2", key: "v07s0e" }],
  ["line", { x1: "10", x2: "10", y1: "11", y2: "17", key: "1uufr5" }],
  ["line", { x1: "14", x2: "14", y1: "11", y2: "17", key: "xtxkd" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const wa = I("TriangleAlert", [
  [
    "path",
    {
      d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",
      key: "wmoenq"
    }
  ],
  ["path", { d: "M12 9v4", key: "juzpu7" }],
  ["path", { d: "M12 17h.01", key: "p32p05" }]
]);
/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
const $y = I("Wrench", [
  [
    "path",
    {
      d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
      key: "cbrjhi"
    }
  ]
]);
function Le(e) {
  if (e == null || !Number.isFinite(e))
    return "—";
  const t = e < 0 ? "-" : "", l = Math.abs(e);
  return l < 1024 ? `${t}${l} B` : l < 1024 * 1024 ? `${t}${(l / 1024).toFixed(1)} KiB` : l < 1024 * 1024 * 1024 ? `${t}${(l / (1024 * 1024)).toFixed(2)} MiB` : `${t}${(l / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
}
function wc(e, t) {
  const a = (t ?? 0) - (e ?? 0), s = a > 0 ? "+" : "", c = a >= 25 * 1024 * 1024;
  return { text: `${s}${Le(a)}`, delta: a, warn: c };
}
function jo(e) {
  if (e == null || !Number.isFinite(e))
    return "—";
  if (e < 1e3)
    return `${Math.round(e)} ms`;
  const t = e / 1e3;
  if (t < 60)
    return `${t.toFixed(1)} s`;
  const l = t / 60;
  return l < 60 ? `${l.toFixed(1)} m` : `${(l / 60).toFixed(1)} h`;
}
function dt(e) {
  if (e == null || e === "")
    return "—";
  let t;
  if (typeof e == "number" ? t = e > 1e12 ? e : e * 1e3 : t = Date.parse(e), !Number.isFinite(t))
    return String(e);
  const l = Date.now() - t, n = Math.abs(l), a = l >= 0 ? "ago" : "from now";
  return n < 6e4 ? "just now" : n < 36e5 ? `${Math.floor(n / 6e4)}m ${a}` : n < 864e5 ? `${Math.floor(n / 36e5)}h ${a}` : n < 30 * 864e5 ? `${Math.floor(n / 864e5)}d ${a}` : new Date(t).toISOString().slice(0, 10);
}
function iu(e, t = 24) {
  const l = e.locked_at, n = typeof l == "number" ? l > 1e12 ? l : l * 1e3 : Date.parse(l);
  return Number.isFinite(n) ? Date.now() - n > t * 36e5 : !1;
}
function qt(e) {
  return e ? typeof e == "string" ? e : e.id ? `${e.kind}:${e.id}` : e.kind : "unknown";
}
function Ee(e) {
  return e ? e.slice(0, 10) : "—";
}
function Da(e) {
  const t = e.split("/").pop() ?? e, l = t.lastIndexOf(".");
  return l >= 0 ? t.slice(l + 1).toLowerCase() : "";
}
const Jy = /* @__PURE__ */ new Set(["png", "webp", "jpg", "jpeg", "gif", "svg", "bmp", "avif"]), Fy = /* @__PURE__ */ new Set(["glb", "gltf", "obj"]), Wy = /* @__PURE__ */ new Set(["wav", "ogg", "mp3", "flac", "m4a"]), Iy = /* @__PURE__ */ new Set(["mp4", "webm", "mov"]), Py = /* @__PURE__ */ new Set(["uasset", "umap", "ubulk", "uptnl"]), ng = /* @__PURE__ */ new Set(["md", "markdown", "mdx"]), e1 = /* @__PURE__ */ new Set([
  "fbx",
  "blend",
  "psd",
  "tga",
  "exr",
  "hdr",
  "dds",
  "zip",
  "tar",
  "gz",
  "7z",
  "zst",
  "exe",
  "dll",
  "so",
  "dylib",
  "pdb",
  "lib",
  "wasm",
  "pdf",
  "ttf",
  "otf",
  "woff",
  "woff2",
  "pak"
]);
function ec(e, t) {
  const l = Da(e);
  return Jy.has(l) ? "image" : Fy.has(l) ? "model" : Wy.has(l) ? "audio" : Iy.has(l) ? "video" : Py.has(l) ? "uasset" : ng.has(l) ? "markdown" : t || e1.has(l) ? "binary" : "code";
}
function t1(e) {
  const t = (e.split("/").pop() ?? "").toLowerCase();
  if (t === "dockerfile")
    return "bash";
  if (t === "codeowners" || t === ".gitignore")
    return "ini";
  const l = Da(e);
  return {
    rs: "rust",
    cpp: "cpp",
    cc: "cpp",
    cxx: "cpp",
    hpp: "cpp",
    hh: "cpp",
    h: "cpp",
    c: "c",
    cs: "csharp",
    ts: "typescript",
    mts: "typescript",
    cts: "typescript",
    tsx: "tsx",
    js: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    jsx: "tsx",
    json: "json",
    toml: "toml",
    yaml: "yaml",
    yml: "yaml",
    py: "python",
    sql: "sql",
    hlsl: "hlsl",
    usf: "hlsl",
    ush: "hlsl",
    wgsl: "wgsl",
    md: "markdown",
    sh: "bash",
    bash: "bash",
    zsh: "bash",
    ps1: "powershell",
    psm1: "powershell",
    diff: "diff",
    patch: "diff",
    ini: "ini",
    cfg: "ini",
    uproject: "json",
    uplugin: "json",
    css: "css",
    html: "html"
  }[l] ?? "text";
}
function ag(e, t, l = 50) {
  const n = t.trim().toLowerCase();
  if (!n)
    return e.slice(0, l);
  const a = [], s = n.length;
  for (let c = 0; c < e.length; c++) {
    const u = e[c], o = u.toLowerCase();
    let d = 0, f = 0, p = -2;
    const h = o.lastIndexOf("/") + 1;
    for (let r = 0; r < o.length && d < s; r++)
      if (o.charCodeAt(r) === n.charCodeAt(d)) {
        let y = 1;
        r === p + 1 && (y += 6), (r === 0 || o.charCodeAt(r - 1) === 47 || o.charCodeAt(r - 1) === 95 || o.charCodeAt(r - 1) === 45 || o.charCodeAt(r - 1) === 46) && (y += 5), r >= h && (y += 4), f += y, p = r, d++;
      }
    d === s && a.push({ path: u, score: f * 1e3 - u.length });
  }
  return a.sort((c, u) => u.score - c.score), a.slice(0, l).map((c) => c.path);
}
function l1(e) {
  if (!e)
    return [];
  const t = /* @__PURE__ */ new Set(), l = /\bT-(\d{1,7})\b/g;
  let n;
  for (; (n = l.exec(e)) !== null; )
    t.add(`T-${n[1]}`);
  return [...t];
}
function n1(e) {
  const t = e.checks;
  if (!t || typeof t != "object")
    return [];
  const l = [];
  for (const [n, a] of Object.entries(t))
    if (n !== "annotations") {
      if (a && typeof a == "object" && !Array.isArray(a)) {
        const s = a, c = String(s.status ?? s.outcome ?? s.result ?? (s.ok === !0 ? "passed" : s.ok === !1 ? "failed" : e.status)).toLowerCase(), u = c.includes("pass") || c === "ok" || c === "clean" ? "passed" : c.includes("fail") || c === "error" || c === "blocked" ? "failed" : c.includes("warn") ? "warning" : c.includes("run") ? "running" : c.includes("skip") ? "skipped" : "queued", o = typeof s.duration_ms == "number" ? s.duration_ms : typeof s.elapsed_ms == "number" ? s.elapsed_ms : void 0, d = typeof s.exit_code == "number" ? s.exit_code : void 0, f = typeof s.summary == "string" ? s.summary : typeof s.message == "string" ? s.message : typeof s.command == "string" ? s.command : void 0, p = [];
        for (const [r, y] of Object.entries(s))
          ["status", "outcome", "result", "duration_ms", "elapsed_ms", "exit_code", "summary", "message", "output", "stdout", "stderr", "logs"].includes(r) || y != null && (typeof y == "string" || typeof y == "number" || typeof y == "boolean" ? p.push({ label: r, value: String(y) }) : Array.isArray(y) && p.push({ label: r, value: `${y.length} item${y.length === 1 ? "" : "s"}` }));
        const h = typeof s.stderr == "string" && s.stderr.trim() ? s.stderr : typeof s.stdout == "string" && s.stdout.trim() ? s.stdout : typeof s.output == "string" && s.output.trim() ? s.output : typeof s.logs == "string" && s.logs.trim() ? s.logs : void 0;
        l.push({ name: n, status: u, durationMs: o, exitCode: d, summary: f, details: p, rawSnippet: h });
      } else if (typeof a == "string" || typeof a == "boolean" || typeof a == "number") {
        const s = String(a).toLowerCase();
        l.push({
          name: n,
          status: s === "true" || s === "passed" || s === "ok" ? "passed" : s === "false" || s === "failed" ? "failed" : "queued",
          summary: String(a),
          details: []
        });
      }
    }
  return l;
}
function a1(e, t) {
  if (e.length >= 8 && e[0] === 137 && e[1] === 80 && e[2] === 78 && e[3] === 71)
    return "image/png";
  if (e.length >= 3 && e[0] === 255 && e[1] === 216 && e[2] === 255)
    return "image/jpeg";
  if (e.length >= 6 && e[0] === 71 && e[1] === 73 && e[2] === 70 && e[3] === 56)
    return "image/gif";
  if (e.length >= 12 && e[0] === 82 && e[1] === 73 && e[2] === 70 && e[3] === 70 && e[8] === 87 && e[9] === 69 && e[10] === 66 && e[11] === 80)
    return "image/webp";
  if (e.length >= 2 && e[0] === 66 && e[1] === 77)
    return "image/bmp";
  const l = new TextDecoder("utf-8", { fatal: !1 }).decode(e.subarray(0, Math.min(e.length, 512))).trimStart();
  return l.startsWith("<svg") || l.startsWith("<?xml") && l.includes("<svg") || t && Da(t) === "svg" && l.includes("<svg") ? "image/svg+xml" : null;
}
function s1(e) {
  const l = new TextDecoder("utf-8", { fatal: !1 }).decode(e).replace(/<!DOCTYPE[\s\S]*?>/gi, "").replace(/<!ENTITY[\s\S]*?>/gi, "").replace(/<(script|foreignObject|iframe|object|embed|audio|video|link|meta)\b[\s\S]*?<\/\1>/gi, "").replace(/<(script|foreignObject|iframe|object|embed|audio|video|link|meta)\b[^>]*\/?>/gi, "").replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/\s(xlink:)?href\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*')/gi, "").replace(/javascript\s*:/gi, "blocked:").replace(/data\s*:\s*text\/html/gi, "blocked:");
  return new TextEncoder().encode(l);
}
function i1(e, t) {
  const l = a1(e, t);
  if (!l)
    return null;
  const n = l === "image/svg+xml" ? s1(e) : e, a = new Uint8Array(n.byteLength);
  a.set(n);
  const s = new Blob([a.buffer], { type: l });
  return { url: URL.createObjectURL(s), mime: l };
}
function c1(e, t) {
  const l = e.split(/\r?\n/), n = [], a = Da(t), s = ng.has(a), c = Math.min(l.length, 25e3);
  for (let u = 0; u < c && n.length < 300; u++) {
    const o = l[u];
    if (s) {
      const f = /^(#{1,4})\s+(.+)$/.exec(o);
      f && n.push({ name: f[2].trim(), kind: "heading", line: u + 1 });
      continue;
    }
    let d;
    if (d = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(o))
      n.push({ name: d[1], kind: "fn", line: u + 1 });
    else if (d = /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_][\w]*)/.exec(o))
      n.push({ name: d[1], kind: "fn", line: u + 1 });
    else if (d = /^\s*(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/.exec(o))
      n.push({ name: d[1], kind: "class", line: u + 1 });
    else if (d = /^\s*(?:pub(?:\([^)]*\))?\s+)?struct\s+([A-Za-z_][\w]*)/.exec(o))
      n.push({ name: d[1], kind: "struct", line: u + 1 });
    else if (d = /^\s*(?:export\s+)?interface\s+([A-Za-z_$][\w$]*)/.exec(o))
      n.push({ name: d[1], kind: "interface", line: u + 1 });
    else if (d = /^\s*(?:pub(?:\([^)]*\))?\s+|export\s+)?enum\s+([A-Za-z_][\w]*)/.exec(o))
      n.push({ name: d[1], kind: "enum", line: u + 1 });
    else if (d = /^\s*(?:async\s+)?def\s+([A-Za-z_][\w]*)/.exec(o))
      n.push({ name: d[1], kind: "fn", line: u + 1 });
    else if ((d = /^\s*(?:UCLASS|USTRUCT|UENUM)\b/.exec(o)) && u + 1 < c) {
      const f = /(?:class|struct|enum)\s+(?:[A-Z0-9_]+_API\s+)?([A-Za-z_][\w]*)/.exec(l[u + 1]);
      f && n.push({ name: f[1], kind: "class", line: u + 2 });
    }
  }
  return n;
}
let Xt = null, u1 = 1;
const Xl = /* @__PURE__ */ new Map();
function o1() {
  if (typeof Worker > "u")
    return null;
  if (!Xt)
    try {
      Xt = new Worker(new URL(
        /* @vite-ignore */
        "/assets/highlight.worker-Ju56g3NR.js",
        import.meta.url
      ), { type: "module" }), Xt.onmessage = (e) => {
        const t = Xl.get(e.data.id);
        t && (Xl.delete(e.data.id), t.resolve(e.data.tokens));
      }, Xt.onerror = () => {
        for (const [, e] of Xl)
          e.resolve([]);
        Xl.clear(), Xt?.terminate(), Xt = null;
      };
    } catch {
      Xt = null;
    }
  return Xt;
}
const Sf = /\b(async|await|break|case|class|const|continue|def|default|elif|else|enum|export|extern|false|fn|for|from|function|if|impl|import|in|interface|let|match|mod|mut|new|null|pub|return|self|static|struct|switch|trait|true|try|type|typedef|uint32_t|int32_t|unsigned|use|var|virtual|void|while|yield)\b/g;
function cu(e) {
  return e.map((t) => {
    if (!t)
      return [];
    if (t.length > 4e3)
      return [[0, t.length, 0]];
    const l = t.trimStart();
    if (l.startsWith("//") || l.startsWith("#") || l.startsWith("/*") || l.startsWith("*"))
      return [[0, t.length, 1]];
    const n = [];
    let a = 0;
    Sf.lastIndex = 0;
    let s;
    for (; (s = Sf.exec(t)) !== null; )
      s.index > a && n.push([a, s.index, 0]), n.push([s.index, s.index + s[0].length, 2]), a = s.index + s[0].length;
    return a < t.length && n.push([a, t.length, 0]), n;
  });
}
async function d1(e, t) {
  if (t.length === 0)
    return [];
  if (e === "text")
    return t.map((n) => n.length > 0 ? [[0, n.length, 0]] : []);
  const l = o1();
  return l ? new Promise((n) => {
    const a = u1++, s = setTimeout(() => {
      Xl.delete(a) && n(cu(t));
    }, 6e3);
    Xl.set(a, {
      resolve: (c) => {
        clearTimeout(s), n(c.length === t.length ? c : cu(t));
      }
    }), l.postMessage({ id: a, lang: e, lines: t });
  }) : cu(t);
}
function sg() {
  Xt && (Xt.terminate(), Xt = null);
  for (const [, e] of Xl)
    e.resolve([]);
  Xl.clear();
}
function r1(e) {
  return typeof e == "object" ? e.key : e;
}
function f1(e, t) {
  const l = e.length;
  return new Proxy(e, {
    get(n, a, s) {
      if (typeof a == "string") {
        const c = a.charCodeAt(0);
        if (c >= 48 && c <= 57) {
          const u = +a;
          if (Number.isInteger(u) && u >= 0 && u < l) {
            let o = n[u];
            if (typeof o != "object") {
              const d = t[u * 2];
              o = n[u] = {
                index: u,
                key: o,
                start: d,
                size: t[u * 2 + 1],
                end: d + t[u * 2 + 1],
                lane: 0
              };
            }
            return o;
          }
        }
        if (a === "length") return l;
      }
      return Reflect.get(n, a, s);
    }
  });
}
function Bn(e, t, l) {
  let n = l.initialDeps ?? [], a, s = !0;
  function c() {
    const u = e();
    return (u.length !== n.length || u.some((d, f) => n[f] !== d)) && (n = u, a = t(...u), l?.onChange && !(s && l.skipInitialOnChange) && l.onChange(a), s = !1), a;
  }
  return c.updateDeps = (u) => {
    n = u;
  }, c;
}
function jf(e, t) {
  if (e === void 0)
    throw new Error("Unexpected undefined");
  return e;
}
const pn = (e, t) => Math.abs(e - t) < 1.01, h1 = (e, t, l) => {
  let n;
  return Object.assign(
    function(...a) {
      e.clearTimeout(n), n = e.setTimeout(() => t.apply(this, a), l);
    },
    {
      // The handle is closure-local, so a caller that has already
      // unsubscribed has no way to stop a queued call. Teardown paths use
      // this to drop the pending invocation instead of letting it land.
      cancel: () => {
        e.clearTimeout(n);
      }
    }
  );
};
function m1({
  offset: e,
  isScrolling: t,
  elementMax: l,
  holdOffset: n,
  scrollOffset: a,
  pendingWrite: s,
  clampedMaxAtWrite: c,
  ownWriteAt: u
}) {
  var o;
  return t && s === null && e === a ? "spurious" : s !== null && Math.abs(e - s.target) < 1.5 ? "readBack" : s !== null && !s.smooth && l !== null && s.target > l + n + 0.5 && Math.abs(e - (l + n)) < 1.5 || s !== null && !s.smooth && ((o = s.lowMaxes) != null && o.some((d) => Math.abs(e - d) < 1.5)) ? "clampedReadBack" : c !== null && Math.abs(e - c) < 1.5 ? "clampedEcho" : !t && u !== null && Math.abs(e - u) < 1.5 ? "restEcho" : "external";
}
const p1 = (e) => e === "smooth" || e === "smoothFinishing";
function g1({
  kind: e,
  offset: t,
  command: l,
  target: n
}) {
  let a;
  const s = () => a ?? (a = n());
  return e !== "spurious" && e !== "readBack" && // Our own write, clamped (`clampedReadBack`, #1310): the command is not
  // retired by it, and reconcile retargets below the new max.
  e !== "clampedReadBack" && l?.index != null && // Nothing has been written for a command waiting for the tail; these
  // are the fling's events.
  l.phase !== "queued" && // A non-smooth write lands at once, so any other scroll event is the
  // user's, even before reconcile saw the target reached (the target may
  // keep moving, or iOS ignored the write under a finger). A write the
  // browser clamped because the sizer hasn't grown yet reads back at the
  // max, which is also where the fresh target clamps, so the check below
  // keeps it reconciling (#1294). While a smooth scroll's animation may
  // still report, its events look like a user's, so it yields only once it
  // has landed.
  !p1(l.phase) && !pn(t, l.lastTargetOffset) && !pn(t, s()) && // Our own write reported again at rest (`restEcho`): nothing else has
  // moved the element, but reconcile writes only a target that moved. Once
  // the target has moved since the command wrote it, reconcile lands the
  // command there (with `scrollend`, a correction's echo arrives before
  // reconcile has run on the measurements behind it); while it has not,
  // nothing will bring the element back, and the command ends here.
  (e !== "restEcho" || s() === l.lastTargetOffset) && // A compensation write's clamped echo (#1258) keeps the command. The
  // order is deliberate, not tidiness: this clause stays after `target()`
  // (and `clampedReadBack` before it) because `target()` can rebuild the
  // measurements, so it must run for exactly the events it always did.
  e !== "clampedEcho";
}
const No = 40;
function v1(e) {
  const t = e[e.length - 1];
  if (t === void 0) return !1;
  let l = e.length - 2;
  for (; l >= 0 && t.t - e[l].t < No; ) l--;
  if (l < 0) return !1;
  const n = e[l];
  let a = l - 1;
  for (; a >= 0 && n.t - e[a].t < No; ) a--;
  if (a < 0) return !1;
  const s = e[a], c = (t.offset - n.offset) / (t.t - n.t), u = (n.offset - s.offset) / (n.t - s.t);
  return c * u >= 0 && Math.abs(c) >= 2 * Math.abs(u) && Math.abs(c) - Math.abs(u) >= 0.8;
}
function y1(e) {
  const t = e[e.length - 1];
  if (t === void 0) return !1;
  let l = e.length - 2;
  for (; l >= 0 && t.t - e[l].t < No; ) l--;
  if (l < 0) return !1;
  const n = e[l];
  return Math.abs(t.offset - n.offset) / (t.t - n.t) >= 0.05;
}
let Va;
const tc = () => {
  if (Va !== void 0) return Va;
  if (typeof navigator > "u") return Va = !1;
  if (/iP(hone|od|ad)/.test(navigator.userAgent)) return Va = !0;
  const e = navigator.maxTouchPoints;
  return Va = navigator.platform === "MacIntel" && e !== void 0 && e > 0;
};
let uu;
const x1 = () => uu !== void 0 ? uu : uu = tc() && typeof CSS < "u" && typeof CSS.supports == "function" && CSS.supports("overflow-anchor: auto"), b1 = () => !tc() || x1();
let li;
const S1 = () => {
  if (li !== void 0) return li;
  if (typeof navigator > "u") return li = !1;
  const e = navigator.userAgent;
  return li = /AppleWebKit/.test(e) && !/Chrome|Chromium|Android|jsdom|HappyDOM/.test(e);
}, Hn = {
  capture: !0,
  passive: !0
};
class j1 {
  constructor(t) {
    this.host = t, this._touch = null, this.inMotion = () => this._touch !== null && this._touch.phase !== "lateFling", this.dragging = () => {
      var l;
      return ((l = this._touch) == null ? void 0 : l.phase) === "down" && this._touch.moved;
    }, this.tail = () => {
      var l;
      return ((l = this._touch) == null ? void 0 : l.phase) === "tail" ? this._touch.moved ? "fling" : "tap" : null;
    }, this.onScroll = ({
      isScrolling: l,
      ownReadBack: n,
      moved: a,
      external: s
    }) => {
      var c, u, o;
      return l && ((c = this._touch) == null ? void 0 : c.phase) === "tail" ? this._openTail(this._touch.moved || !n, !1) : ((u = this._touch) == null ? void 0 : u.phase) === "lateFling" && (this.host.now() > this._touch.until ? this._touch = null : s && l && a && this._openTail(!0, !1)), !n && l && a && ((o = this._touch) == null ? void 0 : o.phase) === "down" ? (this._touch.moved = !0, !0) : !1;
    }, this.touchStart = () => {
      this.end(), this._touch = { phase: "down", moved: !1 };
    }, this.touchEnd = () => {
      var l;
      const n = ((l = this._touch) == null ? void 0 : l.phase) === "down" && this._touch.moved;
      this.end(), this._openTail(n, n);
    }, this.end = () => {
      var l;
      const n = this.host.getWindow();
      ((l = this._touch) == null ? void 0 : l.phase) === "tail" && n != null && n.clearTimeout(this._touch.timerId), this._touch = null;
    }, this.listen = (l) => {
      const n = () => this.touchStart(), a = () => this.touchEnd();
      return l.addEventListener("touchstart", n, Hn), l.addEventListener("touchend", a, Hn), l.addEventListener("touchcancel", a, Hn), () => {
        l.removeEventListener(
          "touchstart",
          n,
          Hn
        ), l.removeEventListener("touchend", a, Hn), l.removeEventListener(
          "touchcancel",
          a,
          Hn
        ), this.end();
      };
    }, this._openTail = (l, n) => {
      const a = this.host.getWindow();
      if (a == null) return;
      this.end();
      const s = {
        phase: "tail",
        moved: l,
        awaitingFling: n,
        // Only fires while this tail is current: `end` clears it otherwise.
        timerId: a.setTimeout(() => {
          if (this.host.tailStillMoving()) {
            this._openTail(s.moved, s.awaitingFling);
            return;
          }
          this._touch = s.awaitingFling ? { phase: "lateFling", until: this.host.now() + 1e3 } : null, this.host.onTailClosed();
        }, 150)
      };
      this._touch = s;
    };
  }
  get touch() {
    return this._touch;
  }
}
const Nf = (e) => {
  const { clientWidth: t, clientHeight: l } = e;
  return { width: t, height: l };
}, ig = (e) => {
  const t = /* @__PURE__ */ new Set();
  return {
    schedule: (l) => {
      const n = e.requestAnimationFrame(() => {
        t.delete(n), l();
      });
      t.add(n);
    },
    cancel: () => {
      t.forEach((l) => e.cancelAnimationFrame(l)), t.clear();
    }
  };
}, N1 = (e) => e, _1 = (e) => {
  const t = e.overscan * Math.max(e.lanes ?? 1, 1), l = Math.max(e.startIndex - t, 0), a = Math.min(e.endIndex + t, e.count - 1) - l + 1, s = new Array(a);
  for (let c = 0; c < a; c++)
    s[c] = l + c;
  return s;
}, w1 = (e, t) => {
  const l = e.scrollElement;
  if (!l)
    return;
  const n = e.targetWindow;
  if (!n)
    return;
  const a = (u) => {
    const { width: o, height: d } = u;
    t({ width: Math.round(o), height: Math.round(d) });
  };
  if (a(Nf(l)), !n.ResizeObserver)
    return () => {
    };
  const s = ig(n), c = new n.ResizeObserver(() => {
    const u = () => {
      a(Nf(l));
    };
    e.options.useAnimationFrameWithResizeObserver ? s.schedule(u) : u();
  });
  return c.observe(l, { box: "content-box" }), () => {
    c.unobserve(l), s.cancel();
  };
}, _o = {
  passive: !0
}, z1 = typeof window > "u" ? !0 : "onscrollend" in window, C1 = (e, t, l) => {
  const n = e.scrollElement;
  if (!n)
    return;
  const a = e.targetWindow;
  if (!a)
    return;
  const s = e.options.useScrollendEvent && z1;
  let c = 0;
  const u = s ? null : h1(
    a,
    () => t(l(n), !1),
    e.options.isScrollingResetDelay
  ), o = (p) => () => {
    c = l(n), u?.(), t(c, p);
  }, d = o(!0), f = o(!1);
  return n.addEventListener("scroll", d, _o), s && n.addEventListener("scrollend", f, _o), () => {
    n.removeEventListener("scroll", d), s && n.removeEventListener("scrollend", f), u?.cancel();
  };
}, T1 = (e, t) => C1(e, t, (l) => {
  const { horizontal: n, isRtl: a } = e.options;
  return n ? l.scrollLeft * (a && -1 || 1) : l.scrollTop;
}), E1 = (e, t, l) => {
  if (l.options.useCachedMeasurements) {
    const n = l.indexFromElement(e), a = l.options.getItemKey(n);
    return l.itemSizeCache.get(a) ?? l.options.estimateSize(n);
  }
  if (t?.borderBoxSize) {
    const n = t.borderBoxSize[0];
    if (n)
      return Math.round(
        n[l.options.horizontal ? "inlineSize" : "blockSize"]
      );
  }
  if (!t) {
    const n = l.indexFromElement(e), a = l.options.getItemKey(n), s = l.itemSizeCache.get(a);
    if (s !== void 0)
      return s;
  }
  return e[l.options.horizontal ? "offsetWidth" : "offsetHeight"];
}, M1 = (e, {
  adjustments: t = 0,
  behavior: l
}, n) => {
  var a;
  const { scrollElement: s, options: c } = n, u = e + t, o = c.horizontal && c.isRtl && s !== null && "ownerDocument" in s;
  (a = s?.scrollTo) == null || a.call(s, {
    [c.horizontal ? "left" : "top"]: o ? -u : u,
    behavior: l
  });
}, O1 = M1, _f = (e, t) => e === "smooth" ? t ? "smoothLanded" : "smooth" : "instant", Ya = (e) => e?.phase === "smooth" || e?.phase === "smoothLanded";
function R1(e, t, l, n) {
  if (t === 0) return !1;
  const a = n(0), s = /* @__PURE__ */ new Set();
  let c = 0;
  for (; c < e; ) {
    const o = l(c);
    if (o === a) break;
    s.add(o), c++;
  }
  const u = e - c;
  if (u === 0 || u >= t) return !1;
  for (let o = 0; o < u; o++)
    if (n(o) !== l(c + o)) return !1;
  for (let o = u; o < t; o++)
    if (s.has(n(o))) return !1;
  return !0;
}
class A1 {
  constructor(t) {
    this.unsubs = [], this.scrollElement = null, this.targetWindow = null, this.isScrolling = !1, this.scrollState = null, this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache = /* @__PURE__ */ new Map(), this.elementKeys = /* @__PURE__ */ new WeakMap(), this.itemSizeCacheVersion = 0, this.builtMeasurementOptions = null, this.builtItemSizeCacheVersion = -1, this.pendingResizes = [], this.laneAssignments = /* @__PURE__ */ new Map(), this.pendingMin = null, this.prevLanes = void 0, this.lanesChangedFlag = !1, this.lanesSettling = !1, this.initialMeasurementsCacheApplied = !1, this.pendingScrollAnchor = null, this.scrollRect = null, this.scrollOffset = null, this.scrollDirection = null, this._holdOffset = 0, this._wheelTimer = null, this._edgeFlushFrame = null, this._reportedOverscroll = !1, this._trailing = 0, this._drawnListEnd = 1 / 0, this._iosGesture = new j1({
      getWindow: () => this.targetWindow,
      now: () => this.now(),
      // The end of a fling can move less than a pixel per scroll event, so
      // events can stop for 150ms while the fling is still running (seen on
      // an iPhone, 27.0.1). A command waiting for it would then be written
      // into the fling and overridden. The element having moved since the
      // last event means it has not ended: wait again. Not while our own
      // write has yet to report: that moved it.
      tailStillMoving: () => {
        const l = this.scrollState;
        if (l?.phase !== "queued" || this.pendingWrite !== null)
          return !1;
        const n = this._readElementOffset();
        return n === null || this._lastElementOffset === null || Math.abs(n - this._lastElementOffset) < 1 ? !1 : (this._lastElementOffset = n, l.samples = [...l.samples ?? [], { t: this.now(), offset: n }], !0);
      },
      onTailClosed: () => {
        const l = this.scrollState;
        l?.phase === "queued" && y1(l.samples ?? []) && (this.scrollState = null), this._flushHoldIfReady(!0), this._writeAwaitingCommand(), this._retryClampedAdjustment();
      }
    }), this._lastElementOffset = null, this.pendingWrite = null, this._ownWriteAt = null, this._clampedAdjustment = null, this.elementsCache = /* @__PURE__ */ new Map(), this._resizeBatch = null, this._dropQueued = !1, this.now = () => {
      var l, n, a;
      return ((a = (n = (l = this.targetWindow) == null ? void 0 : l.performance) == null ? void 0 : n.now) == null ? void 0 : a.call(n)) ?? Date.now();
    }, this.observer = /* @__PURE__ */ (() => {
      let l = null, n = null, a = !1, s = !1;
      const c = /* @__PURE__ */ new Set(), u = () => {
        if (l)
          return l;
        const d = this.targetWindow;
        if (!d || !d.ResizeObserver)
          return null;
        const f = n = ig(d);
        return l = new d.ResizeObserver((p) => {
          const h = () => {
            const r = { sync: !1 };
            this._resizeBatch = r;
            try {
              p.forEach(o);
            } finally {
              this._resizeBatch = null, r.notify && (this.notify(r.sync), this._noteClampMax(), this._flushHoldIfReady(!0), this._retryClampedAdjustment(), this.measureElement(null));
            }
          };
          if (this.options.useAnimationFrameWithResizeObserver)
            f.schedule(h);
          else {
            a = !0;
            try {
              h();
            } finally {
              a = !1;
            }
          }
        });
      }, o = (d) => {
        const f = d.target, p = this.indexFromElement(f);
        if (!f.isConnected) {
          this.observer.unobserve(f);
          for (const [h, r] of this.elementsCache)
            if (r === f) {
              this.elementsCache.delete(h);
              break;
            }
          return;
        }
        this.isIndexInRange(p) && this.shouldMeasureDuringScroll(p) && this.resizeItem(p, this.options.measureElement(f, d, this));
      };
      return {
        disconnect: () => {
          var d;
          (d = u()) == null || d.disconnect(), n?.cancel(), c.clear(), s = !1, l = null, n = null;
        },
        observe: (d) => {
          const f = u();
          if (f) {
            if (!a) {
              f.observe(d, { box: "border-box" });
              return;
            }
            c.add(d), s || (s = !0, n?.schedule(() => {
              s = !1, c.forEach((p) => {
                p.isConnected && l?.observe(p, { box: "border-box" });
              }), c.clear();
            }));
          }
        },
        unobserve: (d) => {
          var f;
          c.delete(d), (f = u()) == null || f.unobserve(d);
        },
        isDelivering: () => a,
        asDelivery: (d) => {
          const f = a;
          a = !0;
          try {
            d();
          } finally {
            a = f;
          }
        }
      };
    })(), this.range = null, this.setOptions = (l) => {
      var n;
      const a = {
        debug: !1,
        initialOffset: 0,
        overscan: 1,
        paddingStart: 0,
        paddingEnd: 0,
        scrollPaddingStart: 0,
        scrollPaddingEnd: 0,
        horizontal: !1,
        getItemKey: N1,
        rangeExtractor: _1,
        onChange: () => {
        },
        measureElement: E1,
        initialRect: { width: 0, height: 0 },
        scrollMargin: 0,
        gap: 0,
        indexAttribute: "data-index",
        initialMeasurementsCache: [],
        lanes: 1,
        anchorTo: "start",
        followOnAppend: !1,
        scrollEndThreshold: 1,
        isScrollingResetDelay: 150,
        enabled: !0,
        isRtl: !1,
        useScrollendEvent: !1,
        useAnimationFrameWithResizeObserver: !1,
        laneAssignmentMode: "estimate",
        useCachedMeasurements: !1
      };
      for (const f in l) {
        const p = l[f];
        p !== void 0 && (a[f] = p);
      }
      const s = this.options;
      let c = null, u = null, o = !1;
      if (s !== void 0 && s.enabled && a.enabled && a.anchorTo === "end" && this.scrollElement !== null) {
        const f = s.count, p = a.count, h = this.getMeasurements(), r = ((n = this._singleLaneMeasurements) == null ? void 0 : n.items) ?? h, y = (g) => r1(r[g]), S = f > 0 ? y(0) : null, w = f > 0 ? y(f - 1) : null;
        if (p !== f || f > 0 && p > 0 && (a.getItemKey(0) !== S || a.getItemKey(p - 1) !== w)) {
          o = !0;
          const g = f > 0 ? this.getVirtualItemForOffset(this.getScrollOffset()) ?? h[0] : null;
          g && (c = [g.key, this.getScrollOffset() - g.start]);
          const v = a.followOnAppend === !0 ? "auto" : a.followOnAppend || null;
          v && p > 0 && this.isAtEnd(s.scrollEndThreshold) && (f === 0 || a.getItemKey(p - 1) !== w) && (p > f || R1(
            f,
            p,
            y,
            a.getItemKey
          )) && (u = v);
        }
      }
      this.options = a, o && (this.pendingMin = 0, this.itemSizeCacheVersion++);
      let d = null;
      if (c && this.scrollOffset !== null && !this._awaitingCommandReadBack()) {
        const [f, p] = c, h = this.getMeasurements(), { count: r, getItemKey: y } = this.options;
        let S = 0;
        for (; S < r && y(S) !== f; )
          S++;
        if (S < r) {
          const w = h[S];
          if (w) {
            const x = Math.max(0, w.start + p);
            !u && x !== this.scrollOffset && (d = x - this.scrollOffset, this.scrollOffset = x);
          }
        }
      }
      u ? this.pendingScrollAnchor = { kind: "follow", behavior: u } : d !== null && (this._canWriteScroll() ? this.pendingScrollAnchor = { kind: "anchor", delta: d } : (this._holdOffset += d, this._followAnchor(d)));
    }, this.notify = (l) => {
      var n, a;
      (a = (n = this.options).onChange) == null || a.call(n, this, l);
    }, this.maybeNotify = Bn(
      () => (this.calculateRange(), [
        this.isScrolling,
        this.range ? this.range.startIndex : null,
        this.range ? this.range.endIndex : null
      ]),
      (l) => {
        this.notify(l);
      },
      {
        key: !1,
        debug: () => this.options.debug,
        initialDeps: [
          this.isScrolling,
          this.range ? this.range.startIndex : null,
          this.range ? this.range.endIndex : null
        ]
      }
    ), this.cleanup = () => {
      var l;
      this.unsubs.filter(Boolean).forEach((n) => n()), this.unsubs = [], this.observer.disconnect(), this.rafId != null && this.targetWindow && (this.targetWindow.cancelAnimationFrame(this.rafId), this.rafId = null), this.scrollState = null, (l = this._momentumStop) == null || l.restore(), this._momentumStop = null, this.isScrolling = !1, this.scrollDirection = null, this._holdOffset = 0, this.targetWindow && (this._wheelTimer !== null && this.targetWindow.clearTimeout(this._wheelTimer), this._edgeFlushFrame !== null && this.targetWindow.cancelAnimationFrame(this._edgeFlushFrame)), this._wheelTimer = null, this._edgeFlushFrame = null, this._reportedOverscroll = !1, this._trailing = 0, this._clampedAdjustment = null, this.pendingWrite = null, this._ownWriteAt = null, this.scrollElement = null, this.targetWindow = null;
    }, this._didMount = () => () => {
      this.cleanup();
    }, this._willUpdate = () => {
      var l;
      const n = this.options.enabled ? this.options.getScrollElement() : null;
      if (this.scrollElement !== n) {
        if (this.cleanup(), !n) {
          this.maybeNotify();
          return;
        }
        this.scrollElement = n, this.scrollElement && "ownerDocument" in this.scrollElement ? this.targetWindow = this.scrollElement.ownerDocument.defaultView : this.targetWindow = ((l = this.scrollElement) == null ? void 0 : l.window) ?? null, this.elementsCache.forEach((c) => {
          this.observer.observe(c);
        });
        let s = !1;
        if (this.unsubs.push(
          this.options.observeElementRect(this, (c) => {
            this.scrollRect = c, this.maybeNotify(), s && this.measureElement(null);
          })
        ), s = !0, this.unsubs.push(
          this.options.observeElementOffset(this, (c, u) => {
            var o, d, f, p;
            const h = u ? this._elementMaxScrollOffset() : null;
            this._readTrailing(h);
            const r = this._reportedOverscroll;
            this._reportedOverscroll = c < 0 || h !== null && c > h + 1;
            const y = c;
            this._lastElementOffset = y, c = this._toLayoutOffset(c);
            const S = this._classifyScrollEvent(
              c,
              u,
              h
            );
            if (S === "spurious") return;
            S === "readBack" ? c = this.pendingWrite.target : S === "clampedReadBack" && ((o = this.scrollState) == null ? void 0 : o.index) != null && // Not `elementMax`: an adapter can report the read-back at rest.
            c < this.getMaxScrollOffset() - 1.5 ? this.scrollState.lastTargetOffset = c : g1({
              kind: S,
              offset: c,
              command: this.scrollState,
              target: () => this.getScrollStateTarget(this.scrollState)
            }) && (this.scrollState = null), this.pendingWrite = null, S === "readBack" || S === "clampedReadBack" || S === "clampedEcho" ? this._ownWriteAt = c : S !== "restEcho" && (this._ownWriteAt = null), this._clampedAdjustment !== null && Math.abs(c - this._clampedAdjustment.maxAtWrite) >= 1.5 && (this._clampedAdjustment = null);
            const w = this.getScrollOffset(), x = this.scrollDirection;
            this.scrollDirection = u ? w === c ? this.scrollDirection : w < c ? "forward" : "backward" : null, this.scrollOffset = c, this.isScrolling = u;
            const m = this.scrollState;
            if (m?.phase === "queued" && S === "external" && u)
              if (r || this._reportedOverscroll)
                m.samples = [];
              else {
                const g = this.now();
                m.samples = [
                  ...(m.samples ?? []).filter(
                    (v) => g - v.t <= 200
                  ),
                  { t: g, offset: y }
                ], (x !== null && this.scrollDirection !== x || v1(m.samples)) && (this.scrollState = null);
              }
            this._iosGesture.onScroll({
              isScrolling: u,
              ownReadBack: S === "readBack",
              moved: c !== w,
              // Neither our write's read-back nor a frame of our smooth
              // animation: the user or a fling moved it.
              external: S === "external" && ((d = this.scrollState) == null ? void 0 : d.phase) !== "smooth" && ((f = this.scrollState) == null ? void 0 : f.phase) !== "smoothFinishing"
            }) && // The user scrolls: a command still waiting for the tail is
            // theirs to override, like a written one would be.
            ((p = this.scrollState) == null ? void 0 : p.phase) === "queued" && (this.scrollState = null), this._flushHoldIfReady(!0), this._flushHoldAtTop(), this.scrollState && this.scheduleScrollReconcile(), this.maybeNotify();
          })
        ), "addEventListener" in this.scrollElement) {
          const c = this.scrollElement;
          if (this.unsubs.push(this._iosGesture.listen(c)), S1()) {
            const u = () => {
              const o = this.targetWindow;
              o !== null && (this._wheelTimer !== null && o.clearTimeout(this._wheelTimer), this._wheelTimer = o.setTimeout(() => {
                this._wheelTimer = null, this._flushHoldIfReady(!0), this._retryClampedAdjustment();
              }, 150), this._flushHoldAtTop());
            };
            c.addEventListener("wheel", u, _o), this.unsubs.push(() => c.removeEventListener("wheel", u));
          }
        }
        this._scrollToOffset(this.getScrollOffset()), this._readTrailing(this._elementMaxScrollOffset()), this.maybeNotify();
      }
      this._noteClampMax();
      const a = this.pendingScrollAnchor;
      this.pendingScrollAnchor = null, a && this.scrollElement && this.options.enabled && (a.kind === "anchor" ? this._canWriteScroll() ? Ya(this.scrollState) && !this._landedBeforeAnchor(this.scrollState, a.delta) || (this._followAnchor(a.delta), this._scrollToOffset(this.getScrollOffset())) : (this._holdOffset += a.delta, this._followAnchor(a.delta), this.notify(!1)) : this.scrollToEnd({ behavior: a.behavior })), this._flushHoldIfReady(!1), this._retryClampedAdjustment();
    }, this._classifyScrollEvent = (l, n, a) => {
      var s;
      return m1({
        offset: l,
        isScrolling: n,
        elementMax: a,
        holdOffset: this._holdOffset,
        scrollOffset: this.scrollOffset,
        pendingWrite: this.pendingWrite,
        clampedMaxAtWrite: ((s = this._clampedAdjustment) == null ? void 0 : s.maxAtWrite) ?? null,
        ownWriteAt: this._ownWriteAt
      });
    }, this._retryClampedAdjustment = () => {
      if (this._clampedAdjustment === null || !this.scrollElement || !this.options.enabled || !this._canWriteScroll())
        return;
      const { target: l, maxAtWrite: n } = this._clampedAdjustment, a = this.getMaxScrollOffset();
      a > n + 0.5 && (this._clampedAdjustment = l > a + 0.5 ? { target: l, maxAtWrite: a } : null, this._scrollToOffset(l));
    }, this._writeAwaitingCommand = () => {
      const l = this.scrollState;
      if (l === null || l.phase !== "queued") return;
      const { behavior: n } = l;
      this.getMeasurements();
      const a = this.getScrollStateTarget(l);
      l.lastTargetOffset = a, this._clampedAdjustment = null, l.phase = _f(
        n,
        l.index != null && pn(a, this.getScrollOffset())
      ), this._scrollToOffset(a, { behavior: n }), this.scheduleScrollReconcile();
    }, this._readElementOffset = () => {
      const l = this.scrollElement;
      if (l == null) return null;
      const { horizontal: n, isRtl: a } = this.options;
      return typeof l.scrollTop == "number" ? n ? l.scrollLeft * (a && -1 || 1) : l.scrollTop : typeof l.scrollY == "number" ? n ? l.scrollX : l.scrollY : null;
    }, this._canWriteScroll = () => !(tc() && this._iosGesture.inMotion()) && !this._reportedOverscroll && this._wheelTimer === null, this._holdAtTop = () => {
      if (this._holdOffset === 0) return !1;
      const l = this._readElementOffset();
      return l !== null && Math.min(l, l + this._holdOffset) < this.options.scrollMargin + 1;
    }, this._flushHoldAtTop = () => {
      const l = this.targetWindow;
      l === null || this._wheelTimer === null || this._edgeFlushFrame !== null || !this._holdAtTop() || (this._edgeFlushFrame = l.requestAnimationFrame(() => {
        this._edgeFlushFrame = l.requestAnimationFrame(() => {
          this._edgeFlushFrame = null, !(this._wheelTimer === null || !this._holdAtTop()) && (l.clearTimeout(this._wheelTimer), this._wheelTimer = null, this._flushHoldIfReady(!0), this._retryClampedAdjustment());
        });
      }));
    }, this._flushHoldIfReady = (l) => {
      var n;
      if (this._holdOffset === 0 || !this.scrollElement || !this.options.enabled || !this._canWriteScroll() || ((n = this.scrollState) == null ? void 0 : n.phase) === "smooth") return;
      this._holdOffset = 0, this.scrollOffset !== null && this.scrollOffset < 0 && (this.scrollOffset = 0), this.notify(l);
      const a = this.getCommandWrittenOffset() ?? this.getScrollOffset();
      this._clampedAdjustment = this._clampedBy(a), this._scrollToOffset(a);
    }, this.rafId = null, this.getSize = () => this.options.enabled ? (this.scrollRect = this.scrollRect ?? this.options.initialRect, this.scrollRect[this.options.horizontal ? "width" : "height"]) : (this.scrollRect = null, 0), this.getScrollOffset = () => this.options.enabled ? (this.scrollOffset = this.scrollOffset ?? (typeof this.options.initialOffset == "function" ? this.options.initialOffset(this) : this.options.initialOffset), this.scrollOffset) : (this.scrollOffset = null, 0), this.getMeasurementOptions = Bn(
      () => [
        this.options.count,
        this.options.paddingStart,
        this.options.scrollMargin,
        this.options.getItemKey,
        this.options.enabled,
        this.options.lanes,
        this.options.laneAssignmentMode,
        this.options.gap
      ],
      (l, n, a, s, c, u, o, d) => (this.prevLanes !== void 0 && this.prevLanes !== u && (this.lanesChangedFlag = !0), this.prevLanes = u, this.pendingMin = null, {
        count: l,
        paddingStart: n,
        scrollMargin: a,
        getItemKey: s,
        enabled: c,
        lanes: u,
        laneAssignmentMode: o,
        gap: d
      }),
      {
        key: !1
      }
    ), this.isIndexInRange = (l) => l >= 0 && l < this.options.count, this.getMeasurements = Bn(
      () => [this.getMeasurementOptions(), this.itemSizeCacheVersion],
      (l, n) => {
        var a;
        const {
          count: s,
          paddingStart: c,
          scrollMargin: u,
          getItemKey: o,
          enabled: d,
          lanes: f,
          laneAssignmentMode: p,
          gap: h
        } = l;
        this.builtMeasurementOptions = l, this.builtItemSizeCacheVersion = n, this.pendingResizes = [];
        const r = this.itemSizeCache;
        if (!d)
          return this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.initialMeasurementsCacheApplied = !1, [];
        if (this.laneAssignments.size > s)
          for (const g of this.laneAssignments.keys())
            g >= s && this.laneAssignments.delete(g);
        this.lanesChangedFlag && (this.lanesChangedFlag = !1, this.lanesSettling = !0, this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.pendingMin = null), !this.initialMeasurementsCacheApplied && this.measurementsCache.length === 0 && !this.lanesSettling && (this.initialMeasurementsCacheApplied = !0, this.measurementsCache = this.options.initialMeasurementsCache, this.measurementsCache.forEach((g) => {
          this.itemSizeCache.set(g.key, g.size);
        }));
        const y = this.lanesSettling ? 0 : this.pendingMin ?? 0;
        if (this.pendingMin = null, this.lanesSettling && this.measurementsCache.length === s && (this.lanesSettling = !1), f === 1) {
          const g = s * 2;
          let v = (a = this._singleLaneMeasurements) == null ? void 0 : a.flat;
          if (!v || v.length < g) {
            const j = new Float64Array(g);
            v && y > 0 && j.set(v.subarray(0, y * 2)), v = j;
          }
          const _ = y === 0 ? new Array(s) : this._singleLaneMeasurements.items.slice();
          let T;
          if (y === 0)
            T = c + u;
          else {
            const j = y - 1;
            T = v[j * 2] + v[j * 2 + 1] + h;
          }
          for (let j = y; j < s; j++) {
            const E = o(j);
            _[j] = E;
            const B = r.get(E), k = typeof B == "number" ? B : this.options.estimateSize(j);
            v[j * 2] = T, v[j * 2 + 1] = k, T += k + h;
          }
          this._singleLaneMeasurements = { flat: v, items: _ };
          const z = f1(_, v);
          return this.measurementsCache = z, z;
        }
        const S = this.measurementsCache.slice(0, y), w = new Array(f).fill(
          void 0
        ), x = new Float64Array(f);
        let m = 0;
        for (let g = 0; g < y; g++) {
          const v = S[g];
          v && (w[v.lane] === void 0 && m++, w[v.lane] = g, x[v.lane] = v.end);
        }
        for (let g = y; g < s; g++) {
          const v = o(g), _ = this.laneAssignments.get(g);
          let T, z;
          const j = p === "estimate" || r.has(v);
          if (_ !== void 0 && this.options.lanes > 1) {
            T = _;
            const W = w[T], Q = W !== void 0 ? S[W] : void 0;
            z = Q ? Q.end + h : c + u;
          } else if (m === f) {
            let W = 0, Q = x[0], te = w[0];
            for (let M = 1; M < f; M++) {
              const C = x[M];
              (C < Q || C === Q && w[M] < te) && (W = M, Q = C, te = w[M]);
            }
            T = W, z = Q + h, j && this.laneAssignments.set(g, T);
          } else
            T = g % this.options.lanes, z = c + u, j && this.laneAssignments.set(g, T);
          const E = r.get(v), B = typeof E == "number" ? E : this.options.estimateSize(g), k = z + B;
          S[g] = {
            index: g,
            start: z,
            size: B,
            end: k,
            key: v,
            lane: T
          }, w[T] === void 0 && m++, w[T] = g, x[T] = k;
        }
        return this.measurementsCache = S, S;
      },
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.calculateRange = Bn(
      () => [
        this.getMeasurements(),
        this.getSize(),
        this.getScrollOffset(),
        this.options.lanes,
        // scrollOffset is measured in the scroll element and the layout total
        // from the list start, so the list ends scrollMargin further down.
        this._getLayoutTotalSize() + this.options.scrollMargin,
        this._trailing
      ],
      (l, n, a, s, c, u) => {
        if (l.length === 0 || n === 0)
          return this.range = null, null;
        const o = Math.max(c + u - n, 0);
        return this.range = D1(
          l,
          n,
          Math.min(a, o),
          s,
          // Pass the typed array so binary search + forward-walk can read
          // start/end directly from Float64Array, skipping the Proxy traps.
          s === 1 && this._singleLaneMeasurements !== null ? this._singleLaneMeasurements.flat : null
        ), this.range;
      },
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.getVirtualIndexes = Bn(
      () => {
        let l = null, n = null;
        const a = this.calculateRange();
        return a && (l = a.startIndex, n = a.endIndex), this.maybeNotify.updateDeps([this.isScrolling, l, n]), [
          this.options.rangeExtractor,
          this.options.overscan,
          this.options.count,
          l,
          n,
          this.options.lanes
        ];
      },
      (l, n, a, s, c, u) => s === null || c === null ? [] : l({
        startIndex: s,
        endIndex: c,
        overscan: n,
        count: a,
        lanes: u
      }),
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.indexFromElement = (l) => {
      const n = this.options.indexAttribute, a = l.getAttribute(n);
      return a ? parseInt(a, 10) : (console.warn(
        `Missing attribute name '${n}={index}' on measured element.`
      ), -1);
    }, this.shouldMeasureDuringScroll = (l) => {
      var n;
      if (!Ya(this.scrollState))
        return !0;
      const a = this.scrollState.index ?? ((n = this.getVirtualItemForOffset(this.scrollState.lastTargetOffset)) == null ? void 0 : n.index);
      if (a !== void 0 && this.range) {
        const s = Math.max(
          this.options.overscan,
          Math.ceil((this.range.endIndex - this.range.startIndex) / 2)
        ), c = Math.max(0, a - s), u = Math.min(
          this.options.count - 1,
          a + s
        );
        return l >= c && l <= u;
      }
      return !0;
    }, this.dropDisconnected = () => {
      this.elementsCache.forEach((l, n) => {
        l.isConnected || (this.observer.unobserve(l), this.elementsCache.delete(n));
      });
    }, this.measureElement = (l) => {
      if (!l) {
        this.dropDisconnected(), this._dropQueued || (this._dropQueued = !0, queueMicrotask(() => {
          this._dropQueued = !1, this.dropDisconnected();
        }));
        return;
      }
      if (!l.isConnected && !l.getAttribute(this.options.indexAttribute)) {
        const c = this.observer.isDelivering();
        queueMicrotask(() => {
          l.getAttribute(this.options.indexAttribute) ? c ? this.observer.asDelivery(() => this.measureElement(l)) : this.measureElement(l) : this.indexFromElement(l);
        });
        return;
      }
      const n = this.indexFromElement(l);
      if (!this.isIndexInRange(n)) return;
      const a = this.options.getItemKey(n), s = this.elementsCache.get(a);
      if (s !== l) {
        s && this.observer.unobserve(s);
        const c = this.elementKeys.get(l);
        c !== void 0 && this.elementsCache.get(c) === l && (this.elementsCache.delete(c), this.observer.unobserve(l)), this.observer.observe(l), this.elementsCache.set(a, l), this.elementKeys.set(l, a);
      }
      l.isConnected && (!this.isScrolling || this.scrollState) && this.shouldMeasureDuringScroll(n) && this.resizeItem(n, this.options.measureElement(l, void 0, this));
    }, this.onlyPendingResizesSinceBuild = () => this.itemSizeCacheVersion === this.builtItemSizeCacheVersion + this.pendingResizes.length, this.canShiftFromPendingResizes = () => this.options.lanes === 1 && this._singleLaneMeasurements !== null && this.shouldAdjustScrollPositionOnItemSizeChange === void 0 && !this.lanesChangedFlag && !this.lanesSettling && this.getMeasurementOptions() === this.builtMeasurementOptions && this.onlyPendingResizesSinceBuild(), this.resizeItem = (l, n) => {
      var a, s, c;
      if (!this.isIndexInRange(l)) return;
      (this.getMeasurementOptions() !== this.builtMeasurementOptions || !this.onlyPendingResizesSinceBuild()) && this.getMeasurements();
      let u = 0;
      if ((a = this._resizeBatch) != null && a.sync)
        if (this.canShiftFromPendingResizes())
          for (const y of this.pendingResizes)
            y.index < l && (u += y.delta);
        else
          this.getMeasurements();
      let o, d, f;
      const p = (s = this._singleLaneMeasurements) == null ? void 0 : s.flat;
      if (this.options.lanes === 1 && p != null)
        f = this.options.getItemKey(l), d = p[l * 2] + u, o = p[l * 2 + 1];
      else {
        const y = this.measurementsCache[l];
        if (!y) return;
        f = y.key, d = y.start, o = y.size;
      }
      const h = this.itemSizeCache.get(f) ?? o, r = n - h;
      if (r !== 0) {
        const y = this.options.anchorTo === "end" && !Ya(this.scrollState) && this.getVirtualDistanceFromEnd() <= this.options.scrollEndThreshold, S = y ? this._getLayoutTotalSize() : 0, w = this.getScrollOffset(), m = !this.itemSizeCache.has(f) ? (
          // First measurement: compensate any item whose top sits above the
          // fold — the estimate→actual delta must be corrected regardless of
          // scroll direction, since the whole estimated block was above it.
          d < w
        ) : (
          // Re-measurement: only compensate an item that is ENTIRELY above the
          // fold. An item that merely *spans* the fold (top above, bottom
          // below — e.g. a streaming chat message growing at its bottom)
          // changes size *below* the anchor point, so shifting scrollTop by the
          // delta would drag the viewport downward on every growth (#1218).
          // Also skip during backward scroll to avoid the "items jump while
          // scrolling up" cascade.
          d + h <= w && this.scrollDirection !== "backward"
        ), g = !Ya(this.scrollState) && (this.shouldAdjustScrollPositionOnItemSizeChange !== void 0 ? this.shouldAdjustScrollPositionOnItemSizeChange(
          // The callback expects a VirtualItem; build one lazily only
          // when the consumer actually supplied a custom predicate.
          this.measurementsCache[l] ?? {
            index: l,
            key: f,
            start: d,
            size: o,
            end: d + o,
            lane: 0
          },
          r,
          this
        ) : m);
        (this.pendingMin === null || l < this.pendingMin) && (this.pendingMin = l), this.itemSizeCache.set(f, n), this.itemSizeCacheVersion++, this.pendingResizes.push({ index: l, delta: r });
        let v = !1;
        if (this._awaitingCommandReadBack() || (y ? v = this.applyScrollAdjustment(
          this._getLayoutTotalSize() - S
        ) : g && (v = this.applyScrollAdjustment(r))), this._resizeBatch) {
          this._resizeBatch.notify = !0, (c = this._resizeBatch).sync || (c.sync = v);
          return;
        }
        this.notify(v), this._noteClampMax(), this._flushHoldIfReady(!0), this._retryClampedAdjustment();
      } else if (this.options.lanes > 1 && !this.options.useCachedMeasurements && !this.laneAssignments.has(l)) {
        const y = this.getMeasurements()[l];
        y && this.laneAssignments.set(l, y.lane);
      }
    }, this.getVirtualItems = Bn(
      () => [this.getVirtualIndexes(), this.getMeasurements(), this._holdOffset],
      (l, n, a) => {
        const s = [];
        for (let c = 0, u = l.length; c < u; c++) {
          const o = l[c], d = n[o];
          s.push(
            a === 0 ? d : {
              ...d,
              start: d.start - a,
              end: d.end - a
            }
          );
        }
        return s;
      },
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.getVirtualItemForOffset = (l) => {
      var n;
      const a = this.getMeasurements();
      if (a.length === 0)
        return;
      const s = (n = this._singleLaneMeasurements) == null ? void 0 : n.flat, c = this.options.lanes === 1 && s != null, u = cg(
        0,
        a.length - 1,
        c ? (o) => s[o * 2] : (o) => jf(a[o]).start,
        l
      );
      return jf(a[u]);
    }, this._noteClampMax = () => {
      if (!this._awaitingCommandReadBack()) return;
      const l = this._elementMaxScrollOffset();
      if (l === null) return;
      const n = this.pendingWrite, a = Math.max(l, 0) + this._holdOffset;
      if (a >= n.target) return;
      const s = n.lowMaxes ?? (n.lowMaxes = []);
      s[s.length - 1] !== a && s.push(a);
    }, this.getMaxScrollOffset = () => (this._elementMaxScrollOffset() ?? 0) + this._holdOffset, this._toLayoutOffset = (l) => {
      var n;
      let a = l + this._holdOffset;
      return ((n = this.pendingScrollAnchor) == null ? void 0 : n.kind) === "anchor" && (a += this.pendingScrollAnchor.delta), a;
    }, this._readTrailing = (l) => {
      if (l === null) return;
      const n = l + this.getSize() - this._drawnListEnd;
      this._trailing = n > 0 ? n : 0;
    }, this._elementMaxScrollOffset = () => {
      const l = this.scrollElement;
      if (l === null) return null;
      if ("scrollHeight" in l)
        return this.options.horizontal ? l.scrollWidth - l.clientWidth : l.scrollHeight - l.clientHeight;
      if ("document" in l) {
        const n = l.document.documentElement;
        return this.options.horizontal ? n.scrollWidth - l.innerWidth : n.scrollHeight - l.innerHeight;
      }
      return null;
    }, this._momentumStop = null, this._stopMomentum = (l) => {
      const n = this.scrollElement, a = this.targetWindow;
      if (n === null || a === null) return;
      const s = "document" in n ? n.document.scrollingElement : n;
      if (!s?.style) return;
      if (this._momentumStop) {
        this._momentumStop.done = l;
        return;
      }
      const { style: c } = s, u = this.options.horizontal ? "overflow-x" : "overflow-y", o = c.getPropertyValue(u), d = c.getPropertyPriority(u), f = () => this.options.horizontal ? s.clientHeight : s.clientWidth, p = f();
      if (c.setProperty(u, "hidden", "important"), f() !== p) {
        c.setProperty(u, o, d);
        return;
      }
      const h = {
        // False when the app replaced the hidden value: the fling may not
        // have stopped.
        restore: () => c.getPropertyValue(u) !== "hidden" || c.getPropertyPriority(u) !== "important" ? !1 : (c.setProperty(u, o, d), !0),
        done: l
      };
      this._momentumStop = h, a.requestAnimationFrame(
        () => a.requestAnimationFrame(() => {
          this._momentumStop === h && (this._momentumStop = null, h.restore() && h.done());
        })
      );
    }, this._clampedBy = (l) => {
      const n = this._elementMaxScrollOffset();
      if (n === null) return null;
      const a = n + this._holdOffset;
      return l > a + 0.5 ? { target: l, maxAtWrite: a } : null;
    }, this.getVirtualDistanceFromEnd = () => Math.max(
      this._getLayoutTotalSize() + this.options.scrollMargin - this.getSize() - this.getScrollOffset(),
      0
    ), this.getDistanceFromEnd = () => Math.max(this.getMaxScrollOffset() - this.getScrollOffset(), 0), this.isAtEnd = (l = this.options.scrollEndThreshold) => this.getDistanceFromEnd() <= l, this.getOffsetForAlignment = (l, n, a = 0) => {
      if (!this.scrollElement) return 0;
      const s = this.getSize(), c = this.getScrollOffset();
      n === "auto" && (n = l >= c + s ? "end" : "start"), n === "center" ? l += (a - s) / 2 : n === "end" && (l -= s);
      const u = this.getMaxScrollOffset();
      return Math.max(Math.min(u, l), 0);
    }, this.getOffsetForIndex = (l, n = "auto") => {
      l = Math.max(0, Math.min(l, this.options.count - 1));
      const a = this.getSize(), s = this.getScrollOffset(), c = this.getMeasurements()[l];
      if (!c) return;
      if (n === "auto")
        if (c.end >= s + a - this.options.scrollPaddingEnd)
          n = "end";
        else if (c.start <= s + this.options.scrollPaddingStart)
          n = "start";
        else
          return [s, n];
      if (n === "end" && l === this.options.count - 1) {
        const o = this.getMaxScrollOffset(), d = o - this.options.paddingEnd + this.options.scrollPaddingEnd;
        return [Math.max(Math.min(d, o), 0), n];
      }
      const u = n === "end" ? c.end + this.options.scrollPaddingEnd : c.start - this.options.scrollPaddingStart;
      return [
        this.getOffsetForAlignment(u, n, c.size),
        n
      ];
    }, this.scrollToOffset = (l, { align: n = "start", behavior: a = "auto" } = {}) => {
      this._startScroll(
        { index: null, align: n },
        this.getOffsetForAlignment(l, n),
        a,
        "absolute"
      );
    }, this.scrollToIndex = (l, {
      align: n = "auto",
      behavior: a = "auto"
    } = {}) => {
      l = Math.max(0, Math.min(l, this.options.count - 1));
      const s = this.getOffsetForIndex(l, n);
      if (!s) return;
      const [c, u] = s;
      this._startScroll({ index: l, align: u }, c, a, "absolute");
    }, this.scrollBy = (l, { behavior: n = "auto" } = {}) => {
      const a = this.getOffsetForAlignment(
        (this.getCommandWrittenOffset() ?? this.getScrollOffset()) + l,
        "start"
      );
      this._startScroll(
        { index: null, align: "start" },
        a,
        n,
        "relative"
      );
    }, this.scrollToEnd = ({ behavior: l = "auto" } = {}) => {
      if (this.options.count > 0) {
        this._startScroll(
          { index: this.options.count - 1, align: "end", toEnd: !0 },
          Math.max(this.getMaxScrollOffset(), 0),
          l,
          "absolute"
        );
        return;
      }
      this.scrollToOffset(Math.max(this.getTotalSize() - this.getSize(), 0), {
        behavior: l
      });
    }, this.cancelScroll = () => {
      this.rafId != null && this.targetWindow && (this.targetWindow.cancelAnimationFrame(this.rafId), this.rafId = null), this.scrollState = null;
    }, this.getTotalSize = () => {
      const l = Math.max(this._getLayoutTotalSize() - this._holdOffset, 0);
      return this._drawnListEnd = l + this.options.scrollMargin, l;
    }, this._getLayoutTotalSize = () => {
      var l, n;
      const a = this.getMeasurements();
      let s;
      if (a.length === 0)
        s = this.options.scrollMargin + this.options.paddingStart;
      else if (this.options.lanes === 1) {
        const c = a.length - 1, u = (l = this._singleLaneMeasurements) == null ? void 0 : l.flat;
        u != null ? s = u[c * 2] + u[c * 2 + 1] : s = ((n = a[c]) == null ? void 0 : n.end) ?? 0;
      } else {
        const c = Array(this.options.lanes).fill(null);
        let u = a.length - 1;
        for (; u >= 0 && c.some((o) => o === null); ) {
          const o = a[u];
          c[o.lane] === null && (c[o.lane] = o.end), u--;
        }
        s = Math.max(...c.filter((o) => o !== null));
      }
      return Math.max(
        s - this.options.scrollMargin + this.options.paddingEnd,
        0
      );
    }, this.takeSnapshot = () => {
      const l = [];
      if (this.itemSizeCache.size === 0) return l;
      const n = this.getMeasurements();
      for (const a of n)
        a && this.itemSizeCache.has(a.key) && l.push({
          index: a.index,
          key: a.key,
          start: a.start,
          size: a.size,
          end: a.end,
          lane: a.lane
        });
      return l;
    }, this._scrollToOffset = (l, {
      adjustments: n,
      behavior: a
    } = {}) => {
      const s = {
        target: l + (n ?? 0),
        smooth: a === "smooth"
      };
      return this.pendingWrite = s, this.options.scrollToFn(
        l - this._holdOffset,
        { behavior: a, adjustments: n },
        this
      ), s;
    }, this.getCommandWrittenOffset = () => this.scrollState !== null && this.pendingWrite !== null && !this.pendingWrite.smooth ? this.pendingWrite.target : null, this._awaitingCommandReadBack = () => {
      const l = this.getCommandWrittenOffset();
      return !(tc() && this._iosGesture.dragging()) && l !== null && !pn(l, this.getScrollOffset());
    }, this._followOffsetTarget = (l) => {
      this.scrollState !== null && this.scrollState.index == null && (this.scrollState.lastTargetOffset += l);
    }, this._landedBeforeAnchor = (l, n) => l.phase !== "queued" && (l.stableFrames > 0 || pn(this.getScrollOffset() - n, l.lastTargetOffset)), this._followAnchor = (l) => {
      this._followOffsetTarget(l);
      const n = this.scrollState;
      n?.index != null && !n.toEnd && this._landedBeforeAnchor(n, l) && (this.scrollState = null);
    }, this.measure = () => {
      this.pendingMin = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.itemSizeCacheVersion++, this.notify(!1);
    }, this.setOptions(t);
  }
  /**
   * @deprecated Always 0: a scroll correction is folded into `scrollOffset`
   * at once, so there is never an outstanding adjustment to add to it. Read
   * `scrollOffset` alone.
   */
  get scrollAdjustments() {
    return 0;
  }
  // Returns `true` when it performed a synchronous `scrollTop` write this
  // tick, `false` when the delta was zero or the write was deferred (iOS).
  // `resizeItem` uses that to decide whether the follow-up `notify` must be
  // synchronous so the grown transforms commit in the same paint (#1227).
  applyScrollAdjustment(t, l) {
    if (t === 0) return !1;
    if (this._followOffsetTarget(t), this._canWriteScroll()) {
      const n = this.getScrollOffset();
      this._clampedAdjustment = this._clampedBy(n + t);
      const a = this._scrollToOffset(n, {
        adjustments: t,
        behavior: l
      });
      return this.scrollOffset !== null && (this.pendingWrite === a && (this.scrollOffset += t), this.scrollOffset < 0 && (this.scrollOffset = 0)), !0;
    } else
      return this._holdOffset += t, this.scrollOffset !== null && (this.scrollOffset += t), !0;
  }
  scheduleScrollReconcile() {
    if (!this.targetWindow) {
      this.scrollState = null;
      return;
    }
    this.rafId == null && (this.rafId = this.targetWindow.requestAnimationFrame(() => {
      this.rafId = null, this.reconcileScroll();
    }));
  }
  getScrollStateTarget(t) {
    const l = t.toEnd ? [Math.max(this.getMaxScrollOffset(), 0)] : t.index != null ? this.getOffsetForIndex(t.index, t.align) : void 0;
    return l ? l[0] : t.lastTargetOffset;
  }
  reconcileScroll() {
    if (!this.scrollState || !this.scrollElement) return;
    if (this.now() - this.scrollState.startedAt > 5e3) {
      this.scrollState = null;
      return;
    }
    if (this.scrollState.phase === "queued") {
      this.scheduleScrollReconcile();
      return;
    }
    this.getMeasurements();
    const n = this.getScrollStateTarget(this.scrollState), a = this.scrollState.index == null ? 1 : this.options.useAnimationFrameWithResizeObserver ? 3 : 2, s = n !== this.scrollState.lastTargetOffset;
    if (!s && pn(n, this.getScrollOffset())) {
      if (this.scrollState.phase === "smooth" ? this.scrollState.phase = "smoothLanded" : this.scrollState.phase === "smoothFinishing" && (this.scrollState.phase = "instant"), this.scrollState.stableFrames++, this.scrollState.stableFrames >= a) {
        this.getScrollOffset() !== n && this._scrollToOffset(n, { behavior: "auto" }), this.scrollState = null;
        return;
      }
    } else if (this.scrollState.stableFrames = 0, s) {
      const c = this.getSize() || 600, u = Math.abs(n - this.getScrollOffset()), o = Ya(this.scrollState) && u > c;
      this.scrollState.lastTargetOffset = n, o ? this.scrollState.phase = "smooth" : this.scrollState.phase === "smooth" ? this.scrollState.phase = "smoothFinishing" : this.scrollState.phase === "smoothLanded" && (this.scrollState.phase = "instant"), this._scrollToOffset(n, {
        behavior: o ? "smooth" : "auto"
      });
    }
    this.scheduleScrollReconcile();
  }
  // Every scroll command starts here: it becomes the in-flight command,
  // writes its first target and leaves reconcile to retarget and retire it.
  //
  // Targets are layout offsets. A correction held for the wheel is written
  // before the command (below). One held for a touch or a bounce is not
  // dropped by a command: the write lands the element `_holdOffset` short
  // of the target, under the rows exposed shifted by the same amount, and
  // the flush moves both together once a write is possible. Unless the
  // target is less than the hold (below).
  //
  // An index or end target that is already at its offset starts a smooth
  // scroll as landed; an offset target never does, so its first scroll
  // event is read as the user's (see the scroll handler in `_willUpdate`).
  _startScroll(t, l, n, a) {
    this._wheelTimer !== null && this.targetWindow && (this.targetWindow.clearTimeout(this._wheelTimer), this._wheelTimer = null, this.scrollState = null, this._flushHoldIfReady(!0)), this.pendingScrollAnchor = null, this._clampedAdjustment = null;
    const s = this._iosGesture.tail();
    if (a === "absolute" && s !== null) {
      if (s === "fling" && b1()) {
        this._stopMomentum(() => {
          const c = this.scrollState;
          c?.phase !== "queued" || // A finger came down: it owns the scroll until it lifts.
          this._iosGesture.tail() !== "fling" || // In a bounce WebKit can drop the write (#1287): the tail
          // decides, as without the stop. (Not `flingCaught`: our stop
          // also ends the fling at speed, so a slow frame would read as
          // a catch and the tail would drop the command.)
          this._reportedOverscroll || (this._iosGesture.end(), this._flushHoldIfReady(!0), this._writeAwaitingCommand());
        }), this.scrollState = {
          ...t,
          startedAt: this.now(),
          lastTargetOffset: l,
          stableFrames: 0,
          phase: "queued",
          behavior: n,
          samples: []
        }, this.scheduleScrollReconcile();
        return;
      }
      this._iosGesture.end();
    }
    l < this._holdOffset && this._canWriteScroll() && (this.scrollState = null, this._flushHoldIfReady(!0), this._clampedAdjustment = null, l = Math.min(l, Math.max(this.getMaxScrollOffset(), 0))), this.scrollState = {
      ...t,
      startedAt: this.now(),
      lastTargetOffset: l,
      stableFrames: 0,
      behavior: n,
      phase: _f(
        n,
        t.index != null && pn(l, this.getScrollOffset())
      )
    }, this._scrollToOffset(l, { behavior: n }), this.scheduleScrollReconcile();
  }
}
const cg = (e, t, l, n) => {
  for (; e <= t; ) {
    const a = (e + t) / 2 | 0, s = l(a);
    if (s < n)
      e = a + 1;
    else if (s > n)
      t = a - 1;
    else
      return a;
  }
  return e > 0 ? e - 1 : 0;
};
function k1(e, t, l) {
  let n = 0;
  for (; n <= t; ) {
    const a = (n + t) / 2 | 0, s = e[a * 2];
    if (s < l)
      n = a + 1;
    else if (s > l)
      t = a - 1;
    else
      return a;
  }
  return n > 0 ? n - 1 : 0;
}
function D1(e, t, l, n, a) {
  const s = e.length - 1;
  if (e.length <= n)
    return { startIndex: 0, endIndex: s };
  if (n === 1 && a !== null) {
    const d = k1(
      a,
      s,
      l
    );
    let f = d;
    const p = l + t;
    for (; f < s && a[f * 2] + a[f * 2 + 1] < p; )
      f++;
    return { startIndex: d, endIndex: f };
  }
  let u = cg(0, s, (d) => e[d].start, l), o = u;
  if (n === 1)
    for (; o < s && e[o].end < l + t; )
      o++;
  else if (n > 1) {
    const d = Array(n).fill(0);
    for (; o < s && d.some((p) => p < l + t); ) {
      const p = e[o];
      d[p.lane] = p.end, o++;
    }
    const f = Array(n).fill(l + t);
    for (; u >= 0 && f.some((p) => p >= l); ) {
      const p = e[u];
      f[p.lane] = p.start, u--;
    }
    u = Math.max(0, u - u % n), o = Math.min(s, o + (n - 1 - o % n));
  }
  return { startIndex: u, endIndex: o };
}
const ou = typeof document < "u" ? b.useLayoutEffect : b.useEffect;
function U1({
  useFlushSync: e = !0,
  directDomUpdates: t = !1,
  directDomUpdatesMode: l = "transform",
  ...n
}) {
  const [, a] = b.useReducer((r) => r + 1, 0), s = b.useRef(a).current, c = b.useRef({
    enabled: t,
    mode: l,
    container: null,
    lastSize: null,
    // Keyed by the element itself so a remounted node (same key, new DOM
    // node — e.g. when `enabled` is toggled off then on) is treated as fresh
    // and gets its style written.
    lastPositions: /* @__PURE__ */ new WeakMap(),
    prevRange: null
  });
  c.current.enabled = t, c.current.mode = l;
  const u = b.useRef(!1), o = (r) => {
    const y = c.current;
    if (!y.enabled || !y.container) return;
    const S = r.getTotalSize();
    if (S !== y.lastSize) {
      y.lastSize = S;
      const w = r.options.horizontal ? "width" : "height";
      y.container.style[w] = `${S}px`;
    }
  }, d = (r, y, S) => {
    const w = c.current, x = !!r.options.horizontal, m = y.start - r.options.scrollMargin;
    w.lastPositions.get(S) !== m && (w.lastPositions.set(S, m), w.mode === "transform" ? S.style.transform = x ? `translate3d(${m}px, 0, 0)` : `translate3d(0, ${m}px, 0)` : S.style[x ? "left" : "top"] = `${m}px`);
  }, f = (r) => {
    const y = c.current;
    if (!(!y.enabled || !y.container)) {
      o(r);
      for (const S of r.getVirtualItems()) {
        const w = r.elementsCache.get(S.key);
        w && d(r, S, w);
      }
    }
  }, p = {
    ...n,
    onChange: (r, y) => {
      var S;
      const w = c.current;
      let x = !0;
      if (w.enabled) {
        f(r);
        const m = r.range, g = w.prevRange;
        x = !g || g.isScrolling !== r.isScrolling || g.startIndex !== m?.startIndex || g.endIndex !== m?.endIndex, x && (w.prevRange = m ? {
          startIndex: m.startIndex,
          endIndex: m.endIndex,
          isScrolling: r.isScrolling
        } : null);
      }
      x && (e && y && !u.current ? Lf.flushSync(s) : s()), (S = n.onChange) == null || S.call(n, r, y);
    }
  }, [h] = b.useState(() => {
    const r = new A1(p), y = r.measureElement;
    return r.measureElement = (S) => {
      u.current = !0;
      try {
        y(S);
      } finally {
        u.current = !1;
      }
      const w = c.current;
      if (S !== null && w.enabled && w.container) {
        const x = r.measurementsCache[r.indexFromElement(S)];
        x && d(r, x, S);
      }
    }, Object.assign(r, {
      containerRef: (S) => {
        const w = c.current;
        w.container = S, w.lastSize = null, S !== null && f(r);
      }
    });
  });
  return h.setOptions(p), ou(() => h._didMount(), []), ou(() => (o(h), h._willUpdate())), ou(() => {
    f(h);
  }), h;
}
function Md(e) {
  return U1({
    observeElementRect: w1,
    observeElementOffset: T1,
    scrollToFn: O1,
    ...e
  });
}
const L1 = 200;
function B1({ client: e, repoId: t, rev: l, activePath: n, locks: a, modifiedPaths: s, onOpenDir: c, onOpenFile: u, onOpenQuickFinder: o }) {
  const [d, f] = b.useState({}), [p, h] = b.useState(() => /* @__PURE__ */ new Set()), [r, y] = b.useState(() => /* @__PURE__ */ new Set()), [S, w] = b.useState(""), [x, m] = b.useState(0), [g, v] = b.useState(null), _ = b.useRef(null), T = b.useMemo(() => new Set(a.map((M) => M.path)), [a]), z = b.useCallback(async (M) => {
    y((C) => new Set(C).add(M));
    try {
      const D = [...(await e.listTree(t, l, M)).entries].sort((U, V) => U.kind !== V.kind ? U.kind === "directory" ? -1 : 1 : U.name.localeCompare(V.name));
      f((U) => ({ ...U, [M]: D })), M === "" && v(null);
    } catch (C) {
      M === "" && v(String(C));
    } finally {
      y((C) => {
        const D = new Set(C);
        return D.delete(M), D;
      });
    }
  }, [e, t, l]);
  b.useEffect(() => {
    f({}), h(/* @__PURE__ */ new Set()), t && l && z("");
  }, [t, l, z]), b.useEffect(() => {
    if (!n || !t || !l)
      return;
    const M = n.split("/").filter(Boolean);
    if (M.length <= 1)
      return;
    const C = [];
    for (let D = 0; D < M.length - 1; D++)
      C.push(M.slice(0, D + 1).join("/"));
    h((D) => {
      const U = new Set(D);
      for (const V of C)
        U.add(V);
      return U;
    });
    for (const D of C)
      !d[D] && !r.has(D) && z(D);
  }, [n, t, l, d, r, z]);
  const j = b.useMemo(() => {
    const M = [], C = (D, U) => {
      const V = d[D];
      if (V)
        for (const $ of V) {
          const ae = $.kind === "directory" && p.has($.path);
          M.push({ entry: $, depth: U, expanded: ae, loading: r.has($.path) }), ae && C($.path, U + 1);
        }
    };
    return C("", 0), M;
  }, [d, p, r]), E = b.useMemo(() => {
    const M = S.trim();
    if (!M)
      return j;
    const C = j.map((U) => U.entry.path), D = new Set(ag(C, M, 300));
    return j.filter((U) => D.has(U.entry.path));
  }, [j, S]), B = E.length >= L1, k = Md({
    count: B ? E.length : 0,
    getScrollElement: () => _.current,
    estimateSize: () => 26,
    overscan: 16
  }), W = b.useCallback((M) => {
    if (M.entry.kind === "directory") {
      const C = !p.has(M.entry.path);
      h((D) => {
        const U = new Set(D);
        return C ? U.add(M.entry.path) : U.delete(M.entry.path), U;
      }), C && !d[M.entry.path] && z(M.entry.path), c(M.entry.path);
    } else
      u(M.entry.path);
  }, [p, d, z, c, u]), Q = (M) => {
    if (E.length !== 0) {
      if (M.key === "ArrowDown")
        M.preventDefault(), m((C) => Math.min(E.length - 1, C + 1));
      else if (M.key === "ArrowUp")
        M.preventDefault(), m((C) => Math.max(0, C - 1));
      else if (M.key === "Enter" || M.key === " ") {
        M.preventDefault();
        const C = E[x];
        C && W(C);
      } else if (M.key === "ArrowRight") {
        const C = E[x];
        C && C.entry.kind === "directory" && !C.expanded && (M.preventDefault(), W(C));
      } else if (M.key === "ArrowLeft") {
        const C = E[x];
        C && C.entry.kind === "directory" && C.expanded && (M.preventDefault(), W(C));
      }
    }
  }, te = (M, C, D) => {
    const U = M.entry.kind === "directory", V = M.entry.path === n, $ = T.has(M.entry.path) || !!M.entry.locked_by, ie = s?.has(M.entry.path);
    return i.jsxs("button", { type: "button", role: "treeitem", "aria-level": M.depth + 1, "aria-expanded": U ? M.expanded : void 0, "aria-selected": V, tabIndex: C === x ? 0 : -1, "data-testid": `tree-entry-${M.entry.name}`, className: "dp-tree-row", style: { ...D, paddingLeft: `${8 + M.depth * 14}px` }, onClick: () => {
      m(C), W(M);
    }, title: M.entry.path, children: [U ? M.expanded ? i.jsx(wd, { size: 13, className: "dp-muted" }) : i.jsx(zd, { size: 13, className: "dp-muted" }) : i.jsx("span", { style: { width: 13, display: "inline-block" } }), U ? M.expanded ? i.jsx(ky, { size: 14, style: { color: "var(--dp-accent)", flexShrink: 0 } }) : i.jsx(Zp, { size: 14, style: { color: "var(--dp-accent)", flexShrink: 0 } }) : i.jsx(_c, { size: 14, className: "dp-muted", style: { flexShrink: 0 } }), i.jsx("span", { style: { overflow: "hidden", textOverflow: "ellipsis", flex: "1 1 auto" }, children: M.entry.name }), $ && i.jsx(dl, { size: 11, style: { color: "var(--dp-warn)", flexShrink: 0 }, "aria-label": "Locked" }), ie && i.jsx("span", { style: {
      width: 6,
      height: 6,
      borderRadius: "1px",
      background: "var(--dp-accent)",
      flexShrink: 0
    }, "aria-label": "Modified" })] }, M.entry.path);
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }, children: [i.jsx("div", { className: "dp-tree-toolbar", children: i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [i.jsx("input", { type: "search", className: "dp-input", style: { flex: "1 1 auto" }, placeholder: "Filter tree...", "aria-label": "Filter loaded file tree", value: S, onChange: (M) => w(M.target.value) }), o && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", title: "Fuzzy jump to any file (t)", onClick: o, "data-testid": "quick-file-finder-btn", children: [i.jsx(ka, { size: 12 }), i.jsx("span", { className: "dp-kbd", children: "t" })] })] }) }), g ? i.jsx("div", { className: "dp-panel-body dp-muted", style: { fontSize: 12 }, children: g }) : i.jsx("div", { ref: _, className: "dp-tree-scroll", role: "tree", "aria-label": "Repository file tree", onKeyDown: Q, children: E.length === 0 ? i.jsx("div", { className: "dp-panel-body dp-muted", style: { fontSize: 12 }, children: r.has("") ? "Loading tree..." : "Empty directory" }) : B ? i.jsx("div", { style: { height: k.getTotalSize(), position: "relative", width: "100%" }, children: k.getVirtualItems().map((M) => te(E[M.index], M.index, {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    transform: `translateY(${M.start}px)`
  })) }) : E.map((M, C) => te(M, C)) })] });
}
function H1({ open: e, commands: t, onClose: l }) {
  const [n, a] = b.useState(""), [s, c] = b.useState(0), u = b.useRef(null);
  b.useEffect(() => {
    e && (a(""), c(0), requestAnimationFrame(() => u.current?.focus()));
  }, [e]);
  const o = b.useMemo(() => {
    const f = n.trim().toLowerCase();
    return f ? t.filter((p) => `${p.section} ${p.label} ${p.detail ?? ""}`.toLowerCase().includes(f)).slice(0, 40) : t.slice(0, 40);
  }, [t, n]);
  if (b.useEffect(() => {
    s >= o.length && c(0);
  }, [o.length, s]), !e)
    return null;
  const d = (f) => {
    if (f.key === "Escape")
      f.preventDefault(), l();
    else if (f.key === "ArrowDown")
      f.preventDefault(), c((p) => o.length ? (p + 1) % o.length : 0);
    else if (f.key === "ArrowUp")
      f.preventDefault(), c((p) => o.length ? (p - 1 + o.length) % o.length : 0);
    else if (f.key === "Enter") {
      f.preventDefault();
      const p = o[s];
      p && (l(), p.run());
    }
  };
  return i.jsx("div", { className: "dp-modal-backdrop", role: "dialog", "aria-modal": "true", "aria-label": "XENO Depot Command Palette", "data-testid": "depot-command-palette", onClick: (f) => {
    f.target === f.currentTarget && l();
  }, onKeyDown: d, children: i.jsxs("div", { className: "dp-modal", children: [i.jsxs("div", { className: "dp-row", style: { padding: "8px 12px", borderBottom: "1px solid var(--dp-border)" }, children: [i.jsx(ka, { size: 14, className: "dp-muted" }), i.jsx("input", { ref: u, type: "text", className: "dp-input", style: { flex: 1, border: "none", background: "transparent" }, placeholder: "Jump to repository, branch, view, or command...", "aria-label": "Command palette search", value: n, onChange: (f) => a(f.target.value), "data-testid": "command-palette-input" }), i.jsx("span", { className: "dp-kbd", children: "ESC" })] }), i.jsx("div", { className: "dp-modal-list", role: "listbox", children: o.length === 0 ? i.jsx("div", { className: "dp-panel-body dp-muted", children: "No matching commands." }) : o.map((f, p) => i.jsxs("button", { type: "button", role: "option", "aria-selected": p === s, className: "dp-modal-item", onClick: () => {
    l(), f.run();
  }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8, minWidth: 0 }, children: [i.jsx("span", { className: "dp-badge", children: f.section }), i.jsx("span", { children: f.label }), f.detail && i.jsx("span", { className: "dp-muted dp-mono", style: { fontSize: 11 }, children: f.detail })] }), f.shortcut && i.jsx("span", { className: "dp-kbd", children: f.shortcut })] }, f.id)) })] }) });
}
function q1({ open: e, onClose: t }) {
  if (!e)
    return null;
  const l = [
    ["Cmd / Ctrl + K", "Open Command Palette"],
    ["t", "Fuzzy File Finder across repository"],
    ["/", "Focus repository or workspace Search"],
    ["y", "Copy & lock canonical revision permalink"],
    ["[", "Toggle Left File Tree rail"],
    ["]", "Toggle Right Inspector / Telemetry rail"],
    ["b", "Toggle Blame gutter in Code View"],
    ["n / p", "Jump to Next / Previous diff hunk"],
    ["j / k", "Select Next / Previous list row"],
    ["?", "Show or close this shortcut reference"]
  ];
  return i.jsx("div", { className: "dp-modal-backdrop", role: "dialog", "aria-modal": "true", "aria-label": "Keyboard Shortcuts", "data-testid": "depot-shortcuts-modal", onClick: (n) => {
    n.target === n.currentTarget && t();
  }, children: i.jsxs("div", { className: "dp-modal", style: { width: "min(480px, 100%)" }, children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsx("span", { children: "Keyboard Shortcuts" }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: t, children: "Close" })] }), i.jsx("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 6 }, children: l.map(([n, a]) => i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", padding: "4px 0", borderBottom: "1px solid var(--dp-border)" }, children: [i.jsx("span", { children: a }), i.jsx("span", { className: "dp-kbd", children: n })] }, n)) })] }) });
}
function G1({ open: e, client: t, repoId: l, rev: n, onSelectPath: a, onClose: s }) {
  const [c, u] = b.useState(""), [o, d] = b.useState([]), [f, p] = b.useState(0), [h, r] = b.useState(null), [y, S] = b.useState(!1), [w, x] = b.useState(0), m = b.useRef(null);
  b.useEffect(() => {
    if (!e)
      return;
    u(""), x(0), r(null), requestAnimationFrame(() => m.current?.focus());
    let _ = !1;
    return S(!0), t.listPaths(l, n, "", 500).then((T) => {
      _ || (d(T.paths), p(T.total));
    }).catch(async () => {
      try {
        const T = await t.listTree(l, n, "");
        if (!_) {
          const z = T.entries.filter((j) => j.kind === "file").map((j) => j.path);
          d(z), p(z.length);
        }
      } catch {
      }
    }).finally(() => {
      _ || S(!1);
    }), () => {
      _ = !0;
    };
  }, [e, t, l, n]), b.useEffect(() => {
    if (!e || !c.trim() || f <= o.length) {
      r(null);
      return;
    }
    let _ = !1;
    const T = setTimeout(() => {
      t.listPaths(l, n, c.trim(), 50).then((z) => {
        _ || r(z.paths);
      }).catch(() => {
      });
    }, 60);
    return () => {
      _ = !0, clearTimeout(T);
    };
  }, [e, c, f, o.length, t, l, n]);
  const g = b.useMemo(() => h || ag(o, c, 50), [h, o, c]);
  if (b.useEffect(() => {
    w >= g.length && x(0);
  }, [g.length, w]), !e)
    return null;
  const v = (_) => {
    if (_.key === "Escape")
      _.preventDefault(), s();
    else if (_.key === "ArrowDown")
      _.preventDefault(), x((T) => g.length ? (T + 1) % g.length : 0);
    else if (_.key === "ArrowUp")
      _.preventDefault(), x((T) => g.length ? (T - 1 + g.length) % g.length : 0);
    else if (_.key === "Enter") {
      _.preventDefault();
      const T = g[w];
      T && (s(), a(T));
    }
  };
  return i.jsx("div", { className: "dp-modal-backdrop", role: "dialog", "aria-modal": "true", "aria-label": "Fuzzy File Finder", "data-testid": "quick-file-finder", onClick: (_) => {
    _.target === _.currentTarget && s();
  }, onKeyDown: v, children: i.jsxs("div", { className: "dp-modal", children: [i.jsxs("div", { className: "dp-row", style: { padding: "8px 12px", borderBottom: "1px solid var(--dp-border)" }, children: [i.jsx(ka, { size: 14, className: "dp-muted" }), i.jsx("input", { ref: m, type: "text", className: "dp-input", style: { flex: 1, border: "none", background: "transparent" }, placeholder: `Find file in repository (${f.toLocaleString()} indexed)...`, "aria-label": "Fuzzy find file path", value: c, onChange: (_) => u(_.target.value), "data-testid": "quick-file-finder-input" }), i.jsx("span", { className: "dp-kbd", children: "ESC" })] }), i.jsx("div", { className: "dp-modal-list", role: "listbox", children: y && g.length === 0 ? i.jsx("div", { className: "dp-panel-body dp-muted", children: "Loading repository paths..." }) : g.length === 0 ? i.jsxs("div", { className: "dp-panel-body dp-muted", children: ['No files match "', c, '".'] }) : g.map((_, T) => i.jsx("button", { type: "button", role: "option", "aria-selected": T === w, className: "dp-modal-item", onClick: () => {
    s(), a(_);
  }, children: i.jsxs("span", { className: "dp-row", style: { gap: 6, minWidth: 0 }, children: [i.jsx(_c, { size: 13, className: "dp-muted" }), i.jsx("span", { className: "dp-mono", style: { fontSize: 12, overflow: "hidden", textOverflow: "ellipsis" }, children: _ })] }) }, _)) })] }) });
}
function V1({ repos: e, loading: t, error: l, filter: n, onFilterChange: a, onOpenRepo: s, onCreateRepo: c, onOpenWorkspaceSearch: u, onOpenWorkspaceInsights: o }) {
  const [d, f] = b.useState(""), [p, h] = b.useState(!1), [r, y] = b.useState(""), [S, w] = b.useState(""), [x, m] = b.useState(!1), [g, v] = b.useState(null), _ = b.useMemo(() => {
    const z = d.trim().toLowerCase();
    return e.filter((j) => n === "volumes" && (j.size_bytes ?? 0) < 50 * 1024 * 1024 && !/citadel|island|dominion|realm|foundry|volume/i.test(j.name) || n === "code" && (j.size_bytes ?? 0) >= 500 * 1024 * 1024 ? !1 : z ? j.name.toLowerCase().includes(z) || (j.description ?? "").toLowerCase().includes(z) || j.repo_id.toLowerCase().includes(z) : !0);
  }, [e, n, d]), T = async (z) => {
    if (z.preventDefault(), !!r.trim()) {
      m(!0), v(null);
      try {
        await c({ name: r.trim(), description: S.trim() || void 0 }), y(""), w(""), h(!1);
      } catch (j) {
        v(String(j));
      } finally {
        m(!1);
      }
    }
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("h1", { style: { margin: 0, fontSize: 16, fontWeight: 700 }, children: "Repositories" }), i.jsx("span", { className: "dp-badge dp-mono", children: e.length })] }), i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsxs("button", { type: "button", className: "dp-btn", onClick: o, "data-testid": "ws-insights-btn", children: [i.jsx(Vp, { size: 13 }), " Workspace Insights"] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-primary", onClick: () => h((z) => !z), "data-testid": "create-repo-toggle", children: [i.jsx(_a, { size: 13 }), " New repository"] })] })] }), p && i.jsxs("form", { onSubmit: (z) => void T(z), className: "dp-panel", style: { padding: 12, display: "flex", flexDirection: "column", gap: 8 }, children: [i.jsx("strong", { style: { fontSize: 13 }, children: "Create repository" }), g && i.jsx("div", { className: "dp-banner dp-banner-err", children: g }), i.jsxs("div", { className: "dp-row", children: [i.jsx("input", { type: "text", className: "dp-input", style: { flex: "1 1 220px" }, placeholder: "Repository name (e.g. command-citadel)", value: r, onChange: (z) => y(z.target.value), required: !0, "data-testid": "create-repo-name" }), i.jsx("input", { type: "text", className: "dp-input", style: { flex: "2 1 320px" }, placeholder: "Description (optional)", value: S, onChange: (z) => w(z.target.value) }), i.jsx("button", { type: "submit", className: "dp-btn dp-btn-primary", disabled: x, "data-testid": "create-repo-submit", children: x ? "Creating..." : "Create" }), i.jsx("button", { type: "button", className: "dp-btn", onClick: () => h(!1), children: "Cancel" })] })] }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 6, flex: "1 1 260px" }, children: [i.jsx("input", { type: "search", className: "dp-input", style: { flex: "1 1 240px", maxWidth: 420 }, placeholder: "Filter repositories by name or ID...", "aria-label": "Filter repositories", value: d, onChange: (z) => f(z.target.value), onKeyDown: (z) => {
    z.key === "Enter" && d.trim() && _.length === 0 && u(d.trim());
  } }), d.trim() && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => u(d.trim()), children: [i.jsx(ka, { size: 12 }), ' Search code for "', d.trim(), '"'] })] }), i.jsx("div", { className: "dp-row", style: { gap: 4 }, children: ["all", "code", "volumes"].map((z) => i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${n === z ? "dp-btn-primary" : ""}`, onClick: () => a(z), children: z === "all" ? "All" : z === "code" ? "Code" : "Volumes / Large" }, z)) })] }), l && i.jsx("div", { className: "dp-banner dp-banner-err", children: l }), i.jsx("div", { className: "dp-panel", children: i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Repository" }), i.jsx("th", { children: "Default Branch" }), i.jsx("th", { children: "Size" }), i.jsx("th", { children: "Created" }), i.jsx("th", { children: "ID" })] }) }), i.jsx("tbody", { children: t && e.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 5, className: "dp-muted", children: "Loading workspace repositories..." }) }) : _.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 5, className: "dp-muted", children: "No repositories match this filter." }) }) : _.map((z) => i.jsxs("tr", { style: { cursor: "pointer" }, onClick: () => s(z), children: [i.jsx("td", { children: i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx(Ay, { size: 14, style: { color: "var(--dp-accent)", flexShrink: 0 } }), i.jsxs("div", { style: { display: "flex", flexDirection: "column" }, children: [i.jsx("button", { type: "button", className: "dp-crumb-btn", style: { padding: 0, textAlign: "left", color: "var(--dp-ink)" }, "data-testid": `repo-item-${z.name}`, onClick: (j) => {
    j.stopPropagation(), s(z);
  }, children: z.name }), z.description && i.jsx("span", { className: "dp-muted", style: { fontSize: 11.5 }, children: z.description })] })] }) }), i.jsx("td", { children: i.jsx("span", { className: "dp-badge dp-mono", children: z.default_branch || "main" }) }), i.jsx("td", { className: "dp-mono", children: Le(z.size_bytes) }), i.jsx("td", { className: "dp-muted", children: dt(z.created_at) }), i.jsxs("td", { className: "dp-mono dp-muted", style: { fontSize: 11 }, children: [z.repo_id.slice(0, 12), "…"] })] }, z.repo_id)) })] }) }) })] });
}
const Y1 = Sl.lazy(() => import("./GfmMarkdownInner-CXogWfaE.js"));
function za(e) {
  return i.jsx(b.Suspense, { fallback: i.jsx("div", { className: "dp-muted", style: { fontSize: 12 }, children: "Rendering Markdown..." }), children: i.jsx(Y1, { ...e }) });
}
const wf = [
  "dp-tok-plain",
  // 0
  "dp-tok-comment",
  // 1
  "dp-tok-keyword",
  // 2
  "dp-tok-string",
  // 3
  "dp-tok-number",
  // 4
  "dp-tok-fn",
  // 5
  "dp-tok-type",
  // 6
  "dp-tok-var",
  // 7
  "dp-tok-op",
  // 8
  "dp-tok-punct",
  // 9
  "dp-tok-tag",
  // 10
  "dp-tok-attr"
  // 11
], zf = 20;
function X1({ path: e, rev: t, text: l, lineStart: n, lineEnd: a, showBlame: s = !1, blameLines: c = null, blameLoading: u = !1, onToggleBlame: o, onSelectLines: d, onCopyPermalink: f, onNavigateRev: p }) {
  const h = b.useMemo(() => l.split(/\r?\n/), [l]), r = b.useMemo(() => t1(e), [e]), [y, S] = b.useState(null), [w, x] = b.useState(!1), [m, g] = b.useState(n ?? null), v = b.useRef(null);
  b.useEffect(() => {
    let M = !1;
    return S(null), d1(r, h).then((C) => {
      M || S(C);
    }), () => {
      M = !0;
    };
  }, [r, h]);
  const _ = b.useMemo(() => {
    const M = /* @__PURE__ */ new Map();
    if (c)
      for (const C of c)
        M.set(C.line, C);
    return M;
  }, [c]), T = Md({
    count: h.length,
    getScrollElement: () => v.current,
    estimateSize: () => zf,
    overscan: 20
  });
  b.useEffect(() => {
    n && n >= 1 && n <= h.length && T.scrollToIndex(n - 1, { align: "center" });
  }, [n, h.length, T]);
  const z = h.length * zf, j = b.useMemo(() => {
    let M = 80;
    for (let C = 0; C < h.length; C++)
      h[C].length > M && (M = h[C].length);
    return Math.min(M, 400);
  }, [h]), E = T.getVirtualItems(), B = E.length > 0 ? E[0].index : 0, k = b.useMemo(() => {
    for (let M = B; M >= Math.max(0, B - 120); M--) {
      const C = h[M];
      if (/^(?:export\s+|pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:function|fn|class|struct|interface|enum|def|impl)\s+\S+/.test(C))
        return { line: M + 1, text: C.trim().slice(0, 120) };
    }
    return null;
  }, [h, B]), W = (M, C) => {
    if (C && m !== null) {
      const D = Math.min(m, M), U = Math.max(m, M);
      d?.(D, U);
    } else
      g(M), d?.(M, M);
  }, Q = async () => {
    try {
      await navigator.clipboard.writeText(l), x(!0), setTimeout(() => x(!1), 1600);
    } catch {
    }
  }, te = s ? 260 : 58;
  return i.jsxs("div", { className: "dp-code-shell", children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-mono", style: { fontSize: 12 }, children: e }), i.jsxs("span", { className: "dp-badge dp-mono", children: [h.length.toLocaleString(), " lines"] }), i.jsx("span", { className: "dp-badge dp-mono", children: r }), y === null && r !== "text" && i.jsx("span", { className: "dp-muted", style: { fontSize: 11 }, children: "highlighting..." })] }), i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [o && i.jsxs("button", { type: "button", className: `dp-btn dp-btn-xs ${s ? "dp-btn-primary" : ""}`, onClick: o, "data-testid": "toggle-blame-btn", title: "Toggle line blame (b)", children: [i.jsx($p, { size: 12 }), "Blame ", u ? "..." : ""] }), f && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: f, title: "Copy canonical revision permalink (y)", "data-testid": "copy-permalink-btn", children: [i.jsx(By, { size: 12 }), "Permalink ", i.jsx("span", { className: "dp-kbd", children: "y" })] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => void Q(), "data-testid": "copy-raw-btn", children: [i.jsx(My, { size: 12 }), w ? "Copied" : "Copy"] })] })] }), k && i.jsxs("div", { style: {
    padding: "3px 12px",
    background: "var(--dp-surface)",
    borderBottom: "1px solid var(--dp-border)",
    fontSize: 11.5,
    display: "flex",
    alignItems: "center",
    gap: 8
  }, children: [i.jsxs("span", { className: "dp-muted dp-mono", children: ["L", k.line] }), i.jsx("span", { className: "dp-mono", style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: k.text })] }), i.jsx("div", { ref: v, className: "dp-code-scroll", "data-testid": "code-scroll-container", children: i.jsxs("div", { className: "dp-code-stage", style: { height: z }, children: [i.jsx("div", { className: "dp-code-gutter", style: { width: te, height: z }, children: E.map((M) => {
    const C = M.index + 1, D = !!(n && a && C >= n && C <= a), U = s ? _.get(C) : void 0;
    return i.jsxs("button", { type: "button", className: `dp-code-ln ${D ? "active" : ""}`, style: { top: M.start }, onClick: (V) => W(C, V.shiftKey), children: [s && i.jsx("span", { style: {
      flex: "1 1 auto",
      textAlign: "left",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      fontSize: 11
    }, title: U ? `${U.rev} · ${U.author} · ${U.summary ?? ""}` : "", onClick: (V) => {
      U?.rev && p && (V.stopPropagation(), p(U.rev));
    }, children: U ? `${Ee(U.rev)} ${U.author.slice(0, 10)} · ${dt(U.committed_at)}` : "—" }), i.jsx("span", { children: C })] }, M.key);
  }) }), i.jsxs("div", { className: "dp-code-body-wrap", style: { minWidth: `${j + 6}ch`, height: z }, children: [i.jsx("textarea", { readOnly: !0, spellCheck: !1, "aria-label": `File contents of ${e} at ${Ee(t)}`, "data-testid": "blob-content", className: "dp-code-textarea", value: l, style: { height: z, minWidth: `${j + 6}ch` } }), i.jsx("div", { className: "dp-code-overlay", "aria-hidden": "true", children: E.map((M) => {
    const C = h[M.index] ?? "", D = M.index + 1, U = !!(n && a && D >= n && D <= a), V = y?.[M.index];
    return i.jsx("div", { className: `dp-code-vline ${U ? "selected" : ""}`, style: { top: M.start }, children: V && V.length > 0 ? V.map(($, ie) => {
      const ae = wf[$[2]] ?? wf[0];
      return i.jsx("span", { className: ae, "data-code-text": C.slice($[0], $[1]) }, ie);
    }) : i.jsx("span", { className: "dp-tok-plain", "data-code-text": C }) }, M.key);
  }) })] })] }) })] });
}
const Q1 = 25 * 1024 * 1024;
function Z1(e) {
  return new Promise((t, l) => {
    const n = new Image();
    n.decoding = "async", n.onload = () => t({ width: n.naturalWidth, height: n.naturalHeight, img: n }), n.onerror = () => l(new Error("Failed to decode image")), n.src = e;
  });
}
function K1({ client: e, repoId: t, path: l, baseRev: n, headRev: a, action: s, sizeBefore: c, sizeAfter: u }) {
  const [o, d] = b.useState("2up"), [f, p] = b.useState(50), [h, r] = b.useState(50), [y, S] = b.useState(null), [w, x] = b.useState(null), [m, g] = b.useState(null), [v, _] = b.useState(!0), [T, z] = b.useState(null), j = b.useRef([]), E = b.useRef({ oldImg: null, newImg: null }), B = b.useRef(null);
  b.useEffect(() => {
    let Q = !1;
    for (const te of j.current)
      URL.revokeObjectURL(te);
    return j.current = [], E.current = { oldImg: null, newImg: null }, S(null), x(null), g(null), z(null), _(!0), (async () => {
      try {
        const te = async (V) => {
          const $ = await e.getBlobBytes(t, V, l);
          if ($.byteLength > Q1)
            throw new Error(`Image exceeds 25 MiB preview cap (${Le($.byteLength)})`);
          const ie = i1($, l);
          if (!ie)
            throw new Error("Invalid or unsupported image magic bytes");
          j.current.push(ie.url);
          const { width: ae, height: G, img: F } = await Z1(ie.url);
          return { meta: { url: ie.url, mime: ie.mime, bytes: $.byteLength, width: ae, height: G }, img: F };
        }, M = !!n && s !== "added", C = s !== "deleted", [D, U] = await Promise.all([
          M && n ? te(n).catch(() => null) : Promise.resolve(null),
          C ? te(a).catch(() => null) : Promise.resolve(null)
        ]);
        if (Q)
          return;
        D && (E.current.oldImg = D.img, S(D.meta)), U && (E.current.newImg = U.img, x(U.meta)), !D && !U && z("Image could not be loaded from either revision.");
      } catch (te) {
        Q || z(String(te));
      } finally {
        Q || _(!1);
      }
    })(), () => {
      Q = !0;
      for (const te of j.current)
        URL.revokeObjectURL(te);
      j.current = [], E.current = { oldImg: null, newImg: null };
    };
  }, [e, t, l, n, a, s]), b.useEffect(() => {
    if (o !== "diff")
      return;
    const { oldImg: Q, newImg: te } = E.current, M = B.current;
    if (!Q || !te || !M)
      return;
    const C = Math.min(1024, Math.max(Q.naturalWidth, te.naturalWidth, 1)), D = Math.min(1024, Math.max(Q.naturalHeight, te.naturalHeight, 1));
    M.width = C, M.height = D;
    const U = M.getContext("2d");
    if (!U)
      return;
    const V = document.createElement("canvas");
    V.width = C, V.height = D;
    const $ = V.getContext("2d"), ie = document.createElement("canvas");
    ie.width = C, ie.height = D;
    const ae = ie.getContext("2d");
    if (!$ || !ae)
      return;
    $.drawImage(Q, 0, 0, C, D), ae.drawImage(te, 0, 0, C, D);
    const G = $.getImageData(0, 0, C, D).data, F = ae.getImageData(0, 0, C, D).data, ke = U.createImageData(C, D), Me = ke.data;
    let Z = 0;
    const de = C * D;
    for (let J = 0; J < G.length; J += 4) {
      const De = Math.abs(G[J] - F[J]), O = Math.abs(G[J + 1] - F[J + 1]), Oe = Math.abs(G[J + 2] - F[J + 2]), Y = Math.abs(G[J + 3] - F[J + 3]), q = Math.max(De, O, Oe, Y);
      q > 4 ? (Z++, Me[J] = 255, Me[J + 1] = Math.max(40, 220 - q), Me[J + 2] = 72, Me[J + 3] = 255) : (Me[J] = Math.round(F[J] * 0.25), Me[J + 1] = Math.round(F[J + 1] * 0.25), Me[J + 2] = Math.round(F[J + 2] * 0.25), Me[J + 3] = 255);
    }
    U.putImageData(ke, 0, 0), g({
      changedPct: Math.round(Z / Math.max(de, 1) * 1e4) / 100,
      changedPixels: Z,
      totalPixels: de
    });
  }, [o, y, w]);
  const k = wc(c ?? y?.bytes, u ?? w?.bytes), W = !!(y && w);
  return i.jsxs("div", { className: "dp-panel", "data-testid": `image-diff-${l}`, children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-badge dp-badge-accent", children: "IMAGE" }), y && i.jsxs("span", { className: "dp-mono dp-muted", style: { fontSize: 11.5 }, children: ["Old: ", y.width, "×", y.height, " (", Le(y.bytes), ")"] }), w && i.jsxs("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: ["New: ", w.width, "×", w.height, " (", Le(w.bytes), ")"] }), W && i.jsx("span", { className: `dp-badge ${k.warn ? "dp-badge-warn" : ""}`, children: k.text })] }), W && i.jsx("div", { className: "dp-row", style: { gap: 4 }, children: ["2up", "swipe", "onion", "diff"].map((Q) => i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${o === Q ? "dp-btn-primary" : ""}`, onClick: () => d(Q), "data-testid": `image-mode-${Q}`, children: Q === "2up" ? "2-Up" : Q === "swipe" ? "Swipe" : Q === "onion" ? "Onion Skin" : "Pixel Diff" }, Q)) })] }), i.jsx("div", { className: "dp-panel-body", style: { background: "var(--dp-well)" }, children: v ? i.jsx("div", { className: "dp-muted", children: "Loading image asset..." }) : T ? i.jsx("div", { className: "dp-banner dp-banner-err", children: T }) : W ? o === "2up" ? i.jsxs("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }, children: [i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [i.jsx("span", { className: "dp-badge dp-badge-err", children: "Before" }), i.jsx("img", { src: y.url, alt: `${l} before`, style: { width: "100%", maxHeight: 380, objectFit: "contain", border: "1px solid var(--dp-border)" } })] }), i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [i.jsx("span", { className: "dp-badge dp-badge-ok", children: "After" }), i.jsx("img", { src: w.url, alt: `${l} after`, style: { width: "100%", maxHeight: 380, objectFit: "contain", border: "1px solid var(--dp-border)" } })] })] }) : o === "swipe" ? i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }, children: [i.jsxs("div", { style: { position: "relative", display: "inline-block", maxWidth: "100%", border: "1px solid var(--dp-border)" }, children: [i.jsx("img", { src: y.url, alt: `${l} before`, style: { display: "block", maxWidth: "100%", maxHeight: 420 } }), i.jsx("div", { style: {
    position: "absolute",
    inset: 0,
    clipPath: `inset(0 0 0 ${f}%)`,
    pointerEvents: "none"
  }, children: i.jsx("img", { src: w.url, alt: `${l} after`, style: { display: "block", width: "100%", height: "100%", objectFit: "contain" } }) }), i.jsx("div", { style: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: `${f}%`,
    width: 2,
    background: "var(--dp-accent)",
    pointerEvents: "none"
  } })] }), i.jsxs("label", { className: "dp-row", style: { gap: 8, width: "min(420px, 100%)" }, children: [i.jsx("span", { className: "dp-muted", style: { fontSize: 11.5 }, children: "Before" }), i.jsx("input", { type: "range", min: 0, max: 100, value: f, onChange: (Q) => p(Number(Q.target.value)), style: { flex: 1 }, "aria-label": "Swipe split position" }), i.jsxs("span", { className: "dp-muted", style: { fontSize: 11.5 }, children: ["After (", f, "%)"] })] })] }) : o === "onion" ? i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }, children: [i.jsxs("div", { style: { position: "relative", display: "inline-block", maxWidth: "100%", border: "1px solid var(--dp-border)" }, children: [i.jsx("img", { src: y.url, alt: `${l} before`, style: { display: "block", maxWidth: "100%", maxHeight: 420 } }), i.jsx("img", { src: w.url, alt: `${l} after overlay`, style: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "contain",
    opacity: h / 100
  } })] }), i.jsxs("label", { className: "dp-row", style: { gap: 8, width: "min(420px, 100%)" }, children: [i.jsx("span", { className: "dp-muted", style: { fontSize: 11.5 }, children: "Opacity" }), i.jsx("input", { type: "range", min: 0, max: 100, value: h, onChange: (Q) => r(Number(Q.target.value)), style: { flex: 1 }, "aria-label": "Onion skin opacity" }), i.jsxs("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: [h, "%"] })] })] }) : i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }, children: [m && i.jsx("div", { className: "dp-row", children: i.jsxs("span", { className: "dp-badge dp-badge-warn", "data-testid": "image-pixel-diff-pct", children: [m.changedPct, "% pixels changed (", m.changedPixels.toLocaleString(), " / ", m.totalPixels.toLocaleString(), ")"] }) }), i.jsx("canvas", { ref: B, style: { maxWidth: "100%", maxHeight: 420, border: "1px solid var(--dp-border)" }, "data-testid": "image-pixel-diff-canvas" })] }) : i.jsx("div", { style: { display: "flex", justifyContent: "center", padding: 8 }, children: i.jsx("img", { src: (w ?? y).url, alt: l, style: { maxWidth: "100%", maxHeight: 420, objectFit: "contain", border: "1px solid var(--dp-border)" } }) }) })] });
}
function $1({ client: e, repoId: t, path: l, rev: n, baseRev: a }) {
  const s = b.useRef(null), [c, u] = b.useState(!1), [o, d] = b.useState(!1), [f, p] = b.useState("new"), [h, r] = b.useState(null), [y, S] = b.useState(!0), [w, x] = b.useState(null), m = b.useRef(!1), g = b.useRef(null), v = b.useRef(null);
  return b.useEffect(() => {
    m.current = c, v.current?.();
  }, [c]), b.useEffect(() => {
    const _ = g.current;
    _ && (_.visible = o), v.current?.();
  }, [o]), b.useEffect(() => {
    let _ = !1, T = 0, z = null;
    S(!0), x(null), r(null);
    const j = f === "old" && a ? a : n;
    return (async () => {
      try {
        const E = await e.getBlobBytes(t, j, l);
        if (_)
          return;
        const B = s.current;
        if (!B)
          return;
        const k = await import("./three-viewer-C6ib5jIl.js").then((we) => we.t), { OrbitControls: W } = await import("./three-viewer-C6ib5jIl.js").then((we) => we.O), { GLTFLoader: Q } = await import("./three-viewer-C6ib5jIl.js").then((we) => we.G), { OBJLoader: te } = await import("./three-viewer-C6ib5jIl.js").then((we) => we.a);
        if (_)
          return;
        const M = Math.max(320, B.clientWidth || 640), C = 340, D = new k.Scene();
        D.background = new k.Color("#0a0b0d");
        const U = new k.PerspectiveCamera(45, M / C, 0.01, 2e3), V = new k.WebGLRenderer({ antialias: !0, preserveDrawingBuffer: !0 });
        V.setSize(M, C), V.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)), B.innerHTML = "", B.appendChild(V.domElement);
        const $ = new W(U, V.domElement);
        $.enableDamping = !0, D.add(new k.HemisphereLight(14477567, 1843242, 1.4));
        const ie = new k.DirectionalLight(16777215, 1.8);
        ie.position.set(5, 8, 6), D.add(ie);
        const ae = new k.DirectionalLight(5814271, 0.8);
        ae.position.set(-6, 4, -5), D.add(ae);
        const G = new k.GridHelper(10, 20, 3817292, 1843242);
        D.add(G);
        let F;
        if (Da(l) === "obj") {
          const we = new TextDecoder("utf-8", { fatal: !1 }).decode(E);
          F = new te().parse(we);
        } else {
          const we = new Uint8Array(E.byteLength);
          we.set(E), F = (await new Promise((ne, xt) => {
            new Q().parse(we.buffer, "", ne, xt);
          })).scene;
        }
        if (_) {
          V.dispose();
          return;
        }
        let Me = 0, Z = 0;
        const de = /* @__PURE__ */ new Set(), J = [];
        F.traverse((we) => {
          const ze = we;
          if (ze.isMesh && ze.geometry) {
            J.push(ze);
            const ne = ze.geometry.getAttribute("position");
            ne && (Me += ne.count);
            const xt = ze.geometry.getIndex();
            if (Z += xt ? Math.floor(xt.count / 3) : ne ? Math.floor(ne.count / 3) : 0, Array.isArray(ze.material))
              for (const Gt of ze.material)
                de.add(Gt);
            else ze.material && de.add(ze.material);
          }
        }), D.add(F);
        const De = new k.Box3().setFromObject(F), O = De.getCenter(new k.Vector3()), Oe = De.getSize(new k.Vector3()), Y = Math.max(Oe.x, Oe.y, Oe.z, 0.5);
        U.position.set(O.x + Y * 1.4, O.y + Y * 0.9, O.z + Y * 1.6), $.target.copy(O), $.update();
        const q = new k.BoxHelper(F, 5814271);
        q.visible = o, D.add(q), g.current = q, r({ vertices: Me, triangles: Z, materials: de.size, bytes: E.byteLength }), S(!1);
        const Ge = () => {
          if (!_) {
            for (const we of J) {
              const ze = Array.isArray(we.material) ? we.material : [we.material];
              for (const ne of ze)
                ne && "wireframe" in ne && (ne.wireframe = m.current);
            }
            V.render(D, U);
          }
        }, Jt = () => {
          _ || T || (T = requestAnimationFrame(() => {
            T = 0, Ge();
          }));
        };
        $.enableDamping = !1, $.addEventListener("change", Jt), v.current = Jt, Ge(), z = () => {
          v.current = null, cancelAnimationFrame(T), $.removeEventListener("change", Jt), $.dispose(), D.traverse((we) => {
            const ze = we;
            ze.geometry && ze.geometry.dispose();
            const ne = Array.isArray(ze.material) ? ze.material : ze.material ? [ze.material] : [];
            for (const xt of ne) {
              for (const Gt of Object.values(xt))
                Gt && typeof Gt.dispose == "function" && Gt.dispose();
              xt.dispose();
            }
          }), V.dispose(), V.domElement.parentNode === B && B.removeChild(V.domElement), g.current = null;
        };
      } catch (E) {
        _ || (x(`3D preview unavailable: ${String(E)}`), S(!1));
      }
    })(), () => {
      _ = !0, z?.();
    };
  }, [e, t, l, n, a, f, o]), i.jsxs("div", { className: "dp-panel", "data-testid": `model3d-viewer-${l}`, children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-badge dp-badge-accent", children: "3D TURNTABLE" }), h && i.jsxs(i.Fragment, { children: [i.jsxs("span", { className: "dp-badge dp-mono", children: [h.triangles.toLocaleString(), " tris"] }), i.jsxs("span", { className: "dp-badge dp-mono", children: [h.vertices.toLocaleString(), " verts"] }), i.jsxs("span", { className: "dp-badge dp-mono", children: [h.materials, " mat"] }), i.jsx("span", { className: "dp-muted dp-mono", style: { fontSize: 11.5 }, children: Le(h.bytes) })] })] }), i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [a && i.jsxs(i.Fragment, { children: [i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${f === "old" ? "dp-btn-primary" : ""}`, onClick: () => p("old"), children: "Before" }), i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${f === "new" ? "dp-btn-primary" : ""}`, onClick: () => p("new"), children: "After" })] }), i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${c ? "dp-btn-primary" : ""}`, onClick: () => u((_) => !_), "data-testid": "model3d-wireframe-btn", children: "Wireframe" }), i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${o ? "dp-btn-primary" : ""}`, onClick: () => d((_) => !_), children: "Bounds" })] })] }), i.jsxs("div", { style: { position: "relative", minHeight: 340, background: "var(--dp-well)" }, children: [y && i.jsx("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }, className: "dp-muted", children: "Loading Three.js 3D turntable..." }), w && i.jsx("div", { className: "dp-panel-body dp-banner dp-banner-warn", children: w }), i.jsx("div", { ref: s, style: { width: "100%", height: 340 } })] })] });
}
function J1(e, t) {
  const l = Da(e);
  return t === "video" ? l === "webm" ? "video/webm" : "video/mp4" : l === "wav" ? "audio/wav" : l === "ogg" ? "audio/ogg" : l === "flac" ? "audio/flac" : "audio/mpeg";
}
function F1({ client: e, repoId: t, path: l, kind: n, baseRev: a, headRev: s, sizeBefore: c, sizeAfter: u }) {
  const [o, d] = b.useState(null), [f, p] = b.useState(null), [h, r] = b.useState(null), y = b.useRef([]), S = b.useRef(null);
  b.useEffect(() => {
    let x = !1;
    for (const g of y.current)
      URL.revokeObjectURL(g);
    y.current = [], d(null), p(null), r(null);
    const m = J1(l, n);
    return (async () => {
      try {
        const g = async (T) => {
          const z = await e.getBlobBytes(t, T, l), j = new Uint8Array(z.byteLength);
          j.set(z);
          const E = URL.createObjectURL(new Blob([j.buffer], { type: m }));
          return y.current.push(E), { url: E, bytes: j };
        }, [v, _] = await Promise.all([
          a ? g(a).catch(() => null) : Promise.resolve(null),
          g(s).catch(() => null)
        ]);
        if (x)
          return;
        if (v && d(v.url), _ && (p(_.url), n === "audio" && S.current)) {
          const T = S.current, z = T.getContext("2d");
          if (z) {
            const j = T.width, E = T.height;
            z.fillStyle = "#0a0b0d", z.fillRect(0, 0, j, E), z.fillStyle = "#58b7ff";
            const B = Math.max(1, Math.floor(_.bytes.length / j));
            for (let k = 0; k < j; k++) {
              let W = 0;
              const Q = k * B;
              for (let M = 0; M < B && Q + M < _.bytes.length; M += 4) {
                const C = Math.abs(_.bytes[Q + M] - 128) / 128;
                C > W && (W = C);
              }
              const te = Math.max(2, W * (E - 8));
              z.fillRect(k, (E - te) / 2, 1, te);
            }
          }
        }
      } catch (g) {
        x || r(String(g));
      }
    })(), () => {
      x = !0;
      for (const g of y.current)
        URL.revokeObjectURL(g);
      y.current = [];
    };
  }, [e, t, l, n, a, s]);
  const w = wc(c, u);
  return i.jsxs("div", { className: "dp-panel", "data-testid": `media-diff-${l}`, children: [i.jsx("div", { className: "dp-panel-header", children: i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-badge dp-badge-accent", children: n.toUpperCase() }), i.jsx("span", { className: "dp-mono", style: { fontSize: 12 }, children: l }), u !== void 0 && i.jsx("span", { className: "dp-muted dp-mono", children: Le(u) }), a && i.jsx("span", { className: "dp-badge", children: w.text })] }) }), i.jsxs("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 10 }, children: [h && i.jsx("div", { className: "dp-banner dp-banner-err", children: h }), n === "audio" && i.jsx("canvas", { ref: S, width: 560, height: 64, style: { width: "100%", height: 64, border: "1px solid var(--dp-border)" } }), i.jsxs("div", { style: { display: "grid", gridTemplateColumns: o && f ? "1fr 1fr" : "1fr", gap: 10 }, children: [o && i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [i.jsx("span", { className: "dp-badge dp-badge-err", children: "Before" }), n === "video" ? i.jsx("video", { src: o, controls: !0, style: { width: "100%", maxHeight: 320, background: "#000" } }) : i.jsx("audio", { src: o, controls: !0, style: { width: "100%" } })] }), f && i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [i.jsx("span", { className: "dp-badge dp-badge-ok", children: "After" }), n === "video" ? i.jsx("video", { src: f, controls: !0, style: { width: "100%", maxHeight: 320, background: "#000" } }) : i.jsx("audio", { src: f, controls: !0, style: { width: "100%" } })] })] })] })] });
}
function W1({ client: e, repoId: t, path: l, baseRev: n, headRev: a, sizeBefore: s, sizeAfter: c, lock: u, onOpenInUnrealDiff: o }) {
  const [d, f] = b.useState(null), [p, h] = b.useState(null), [r, y] = b.useState(!0), [S, w] = b.useState(null);
  b.useEffect(() => {
    let T = !1;
    return y(!0), Promise.all([
      n ? e.getAssetMeta(t, n, l).catch(() => null) : Promise.resolve(null),
      e.getAssetMeta(t, a, l).catch(() => null)
    ]).then(([z, j]) => {
      T || (f(z), h(j), y(!1));
    }), () => {
      T = !0;
    };
  }, [e, t, l, n, a]);
  const { addedImports: x, removedImports: m } = b.useMemo(() => {
    const T = new Set(d?.ue?.imports ?? []), z = new Set(p?.ue?.imports ?? []);
    return {
      addedImports: [...z].filter((j) => !T.has(j)),
      removedImports: [...T].filter((j) => !z.has(j))
    };
  }, [d, p]), g = wc(s ?? d?.size_bytes, c ?? p?.size_bytes), v = p?.ue ?? d?.ue, _ = async () => {
    if (o) {
      const T = await o({ repoId: t, path: l, fromRev: n, toRev: a });
      w(T.launched ? "Launched Unreal Engine Asset Diff." : T.reason ?? "No local Unreal clone matched.");
    } else
      w(`Run locally: xeno-depot diff ${t} --path "${l}" --to ${Ee(a)}`);
  };
  return i.jsxs("div", { className: "dp-panel", "data-testid": `uasset-diff-${l}`, children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-badge dp-badge-accent", children: "UNREAL ASSET" }), i.jsx("span", { className: "dp-mono", style: { fontSize: 12 }, children: l }), v?.version_label && i.jsx("span", { className: "dp-badge dp-mono", children: v.version_label }), v?.asset_class && i.jsx("span", { className: "dp-badge", children: v.asset_class }), i.jsxs("span", { className: `dp-badge ${g.warn ? "dp-badge-warn" : ""}`, "data-testid": "uasset-delta-badge", children: [g.warn && i.jsx(wa, { size: 11 }), " ", g.text] }), u && i.jsxs("span", { className: "dp-badge dp-badge-warn", children: [i.jsx(dl, { size: 11 }), " Locked by ", qt(u.owner)] })] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-primary", onClick: () => void _(), "data-testid": "open-unreal-diff-btn", children: [i.jsx(Qp, { size: 12 }), " Open in Unreal Diff"] })] }), i.jsxs("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 10 }, children: [S && i.jsx("div", { className: "dp-banner dp-banner-ok dp-mono", style: { fontSize: 11.5 }, children: S }), r ? i.jsx("div", { className: "dp-muted", children: "Inspecting `.uasset` header (bounded ≤ 192 KiB Range read)..." }) : i.jsxs(i.Fragment, { children: [i.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }, children: [i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsx("div", { className: "dp-rail-title", children: "Size" }), i.jsxs("div", { className: "dp-mono", style: { fontSize: 13 }, children: [d ? `${Le(d.size_bytes)} → ` : "", Le(p?.size_bytes ?? c)] })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsx("div", { className: "dp-rail-title", children: "UE Header" }), i.jsx("div", { className: "dp-mono", style: { fontSize: 13 }, children: v ? v.magic_valid ? v.version_label : "Non-standard magic" : "Metadata pending" })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsx("div", { className: "dp-rail-title", children: "Names / Exports / Imports" }), i.jsx("div", { className: "dp-mono", style: { fontSize: 13 }, children: v ? `${v.name_count ?? "—"} / ${v.export_count ?? "—"} / ${v.import_count ?? "—"}` : "—" })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsx("div", { className: "dp-rail-title", children: "Range Budget" }), i.jsxs("div", { className: "dp-mono", style: { fontSize: 13 }, children: [p?.bytes_read !== void 0 ? `${Le(p.bytes_read)} (${p.range_reads ?? 1} reads)` : "—", p?.partial_header ? " · partial" : ""] })] })] }), g.warn && i.jsx("div", { className: "dp-banner dp-banner-warn", children: i.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(wa, { size: 14 }), " Size regression alert: asset grew by ", g.text, " (≥ 25 MiB threshold). Verify texture compression / mipmaps before merge."] }) }), (x.length > 0 || m.length > 0) && i.jsxs("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }, children: [i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsxs("div", { className: "dp-rail-title", style: { color: "var(--dp-ok)" }, children: ["Added Dependencies (", x.length, ")"] }), i.jsx("div", { className: "dp-mono", style: { fontSize: 11.5, maxHeight: 120, overflowY: "auto", marginTop: 4 }, children: x.length === 0 ? i.jsx("span", { className: "dp-muted", children: "None" }) : x.map((T) => i.jsxs("div", { children: ["+ ", T] }, T)) })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsxs("div", { className: "dp-rail-title", style: { color: "var(--dp-err)" }, children: ["Removed Dependencies (", m.length, ")"] }), i.jsx("div", { className: "dp-mono", style: { fontSize: 11.5, maxHeight: 120, overflowY: "auto", marginTop: 4 }, children: m.length === 0 ? i.jsx("span", { className: "dp-muted", children: "None" }) : m.map((T) => i.jsxs("div", { children: ["- ", T] }, T)) })] })] }), !n && (p?.ue?.imports?.length ?? 0) > 0 && i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsxs("div", { className: "dp-rail-title", children: ["Package Dependencies (", p.ue.imports.length, ")"] }), i.jsx("div", { className: "dp-mono", style: { fontSize: 11.5, maxHeight: 140, overflowY: "auto", marginTop: 4 }, children: p.ue.imports.map((T) => i.jsx("div", { children: T }, T)) })] })] })] })] });
}
function ug({ client: e, repoId: t, baseRev: l, headRev: n, change: a, lock: s, onOpenInUnrealDiff: c }) {
  const u = ec(a.path, a.binary);
  if (u === "image")
    return i.jsx(K1, { client: e, repoId: t, path: a.path, baseRev: l, headRev: n, action: a.action, sizeBefore: a.size_before ?? a.from_size, sizeAfter: a.size_after ?? a.size });
  if (u === "model")
    return i.jsx($1, { client: e, repoId: t, path: a.path, rev: n, baseRev: a.action === "added" ? void 0 : l });
  if (u === "audio" || u === "video")
    return i.jsx(F1, { client: e, repoId: t, path: a.path, kind: u, baseRev: a.action === "added" ? void 0 : l, headRev: n, sizeBefore: a.size_before ?? a.from_size, sizeAfter: a.size_after ?? a.size });
  if (u === "uasset")
    return i.jsx(W1, { client: e, repoId: t, path: a.path, baseRev: a.action === "added" ? void 0 : l, headRev: n, sizeBefore: a.size_before ?? a.from_size, sizeAfter: a.size_after ?? a.size, lock: s, onOpenInUnrealDiff: c });
  const o = wc(a.size_before ?? a.from_size, a.size_after ?? a.size);
  return i.jsx("div", { className: "dp-panel", style: { padding: 10 }, children: i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("span", { className: "dp-badge", children: "BINARY FILE" }), i.jsx("span", { className: "dp-mono", children: a.path }), i.jsxs("span", { className: "dp-muted dp-mono", children: [Le(a.size_before ?? a.from_size), " → ", Le(a.size_after ?? a.size)] }), i.jsx("span", { className: `dp-badge ${o.warn ? "dp-badge-warn" : ""}`, children: o.text }), s && i.jsxs("span", { className: "dp-badge dp-badge-warn", children: [i.jsx(dl, { size: 11 }), " Locked by ", qt(s.owner)] })] }), a.sha256_after && i.jsxs("span", { className: "dp-mono dp-muted", style: { fontSize: 11 }, children: ["sha256:", a.sha256_after.slice(0, 14), "…"] })] }) });
}
const I1 = 4 * 1024 * 1024;
function P1({ client: e, repoId: t, rev: l, mode: n, currentPath: a, lineStart: s, lineEnd: c, locks: u, showBlame: o, onToggleBlame: d, onOpenDir: f, onOpenFile: p, onSelectLines: h, onCopyPermalink: r, onNavigateRev: y, onSymbolsChange: S, onOpenInUnrealDiff: w }) {
  const [x, m] = b.useState([]), [g, v] = b.useState(null), [_, T] = b.useState(void 0), [z, j] = b.useState(null), [E, B] = b.useState(!1), [k, W] = b.useState(0), [Q, te] = b.useState(!1), [M, C] = b.useState(null), [D, U] = b.useState(!1), [V, $] = b.useState(!1), [ie, ae] = b.useState(null), G = b.useMemo(() => {
    const Z = /* @__PURE__ */ new Map();
    for (const de of u)
      Z.set(de.path, de);
    return Z;
  }, [u]);
  b.useEffect(() => {
    if (n !== "tree" || !t || !l)
      return;
    let Z = !1;
    return $(!0), ae(null), v(null), T(void 0), S?.([]), e.listTree(t, l, a).then(async (de) => {
      if (Z)
        return;
      const J = [...de.entries].sort((O, Oe) => O.kind !== Oe.kind ? O.kind === "directory" ? -1 : 1 : O.name.localeCompare(Oe.name));
      m(J);
      const De = J.find((O) => O.kind === "file" && /^readme(?:\.md|\.markdown)?$/i.test(O.name));
      if (De && (De.size ?? 0) <= 512 * 1024)
        try {
          const O = await e.getBlobBytes(t, l, De.path);
          !Z && !O.includes(0) && (T(De.path), v(new TextDecoder("utf-8", { fatal: !1 }).decode(O)));
        } catch {
        }
    }).catch((de) => {
      Z || ae(String(de));
    }).finally(() => {
      Z || $(!1);
    }), () => {
      Z = !0;
    };
  }, [n, e, t, l, a, S]);
  const F = b.useMemo(() => ec(a, E), [a, E]);
  b.useEffect(() => {
    if (n !== "blob" || !t || !l || !a)
      return;
    const Z = ec(a);
    if (Z === "image" || Z === "model" || Z === "audio" || Z === "video" || Z === "uasset") {
      j(null), B(!0), S?.([]);
      return;
    }
    let de = !1;
    return $(!0), ae(null), j(null), B(!1), C(null), e.getBlobBytes(t, l, a).then((J) => {
      if (de)
        return;
      if (W(J.byteLength), J.byteLength > I1 || J.subarray(0, 8192).includes(0)) {
        B(!0), S?.([]);
        return;
      }
      const O = new TextDecoder("utf-8", { fatal: !1 }).decode(J);
      j(O), S?.(c1(O, a));
    }).catch((J) => {
      de || ae(String(J));
    }).finally(() => {
      de || $(!1);
    }), () => {
      de = !0;
    };
  }, [n, e, t, l, a, S]), b.useEffect(() => {
    if (n !== "blob" || !o || !t || !l || !a || E)
      return;
    let Z = !1;
    return U(!0), e.getBlame(t, l, a).then((de) => {
      Z || C(de.lines);
    }).catch(() => {
      Z || C([]);
    }).finally(() => {
      Z || U(!1);
    }), () => {
      Z = !0;
    };
  }, [n, o, e, t, l, a, E]);
  const ke = b.useMemo(() => {
    const Z = a.split("/").filter(Boolean);
    return Z.map((de, J) => ({
      name: de,
      path: Z.slice(0, J + 1).join("/"),
      isLast: J === Z.length - 1
    }));
  }, [a]), Me = b.useMemo(() => {
    const Z = a.split("/").filter(Boolean);
    return Z.pop(), Z.join("/");
  }, [a]);
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => f(""), children: "root" }), ke.map((Z) => i.jsxs(Sl.Fragment, { children: [i.jsx("span", { className: "dp-crumb-sep", children: "/" }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs dp-mono", disabled: Z.isLast && n === "blob", onClick: () => Z.isLast && n === "blob" ? void 0 : f(Z.path), children: Z.name })] }, Z.path)), a && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-ghost", onClick: () => f(Me), "data-testid": "tree-up-btn", children: [i.jsx(wy, { size: 12 }), " Up"] })] }), ie && i.jsx("div", { className: "dp-banner dp-banner-err", children: ie }), n === "tree" ? i.jsxs(i.Fragment, { children: [i.jsx("div", { className: "dp-panel", children: i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Name" }), i.jsx("th", { children: "Kind" }), i.jsx("th", { children: "Size" }), i.jsx("th", { children: "Lock" })] }) }), i.jsx("tbody", { children: V && x.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 4, className: "dp-muted", children: "Loading directory..." }) }) : x.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 4, className: "dp-muted", children: "This directory is empty." }) }) : x.map((Z) => {
    const de = G.get(Z.path);
    return i.jsxs("tr", { style: { cursor: "pointer" }, onClick: () => Z.kind === "directory" ? f(Z.path) : p(Z.path), children: [i.jsx("td", { children: i.jsxs("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { display: "inline-flex", alignItems: "center", gap: 6, padding: 0, maxWidth: "none" }, "data-testid": `tree-entry-${Z.name}`, onClick: (J) => {
      J.stopPropagation(), Z.kind === "directory" ? f(Z.path) : p(Z.path);
    }, children: [Z.kind === "directory" ? i.jsx(Zp, { size: 14, style: { color: "var(--dp-accent)" } }) : i.jsx(_c, { size: 14, className: "dp-muted" }), i.jsx("span", { children: Z.name })] }) }), i.jsx("td", { className: "dp-muted", children: Z.kind }), i.jsx("td", { className: "dp-mono dp-muted", children: Z.kind === "directory" ? "—" : Le(Z.size) }), i.jsx("td", { children: de || Z.locked_by ? i.jsxs("span", { className: "dp-badge dp-badge-warn", children: [i.jsx(dl, { size: 11 }), " Locked"] }) : i.jsx("span", { className: "dp-muted", children: "—" }) })] }, Z.path);
  }) })] }) }) }), g !== null && i.jsxs("div", { className: "dp-panel", "data-testid": "readme-card", children: [i.jsx("div", { className: "dp-panel-header", children: i.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(bf, { size: 13 }), " ", _ ?? "README.md"] }) }), i.jsx("div", { className: "dp-panel-body", children: i.jsx(za, { markdown: g, client: e, repoId: t, rev: l, basePath: _, onNavigateRelative: (Z) => p(Z) }) })] })] }) : V ? i.jsxs("div", { className: "dp-panel dp-panel-body dp-muted", children: ["Loading file ", a, "..."] }) : E || F === "image" || F === "model" || F === "audio" || F === "video" || F === "uasset" ? i.jsx(ug, { client: e, repoId: t, headRev: l, change: {
    path: a,
    action: "modified",
    binary: !0,
    size_after: k || void 0
  }, lock: G.get(a), onOpenInUnrealDiff: w }) : F === "markdown" && !Q && z !== null ? i.jsxs("div", { className: "dp-panel", children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsx("span", { className: "dp-mono", children: a }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => te(!0), children: [i.jsx(Xp, { size: 12 }), " Raw source"] })] }), i.jsx("div", { className: "dp-panel-body", children: i.jsx(za, { markdown: z, client: e, repoId: t, rev: l, basePath: a, onNavigateRelative: (Z) => p(Z) }) })] }) : z !== null ? i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [F === "markdown" && i.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => te(!1), children: [i.jsx(bf, { size: 12 }), " Rendered Markdown"] }) }), i.jsx(X1, { path: a, rev: l, text: z, lineStart: s, lineEnd: c, showBlame: o, blameLines: M, blameLoading: D, onToggleBlame: d, onSelectLines: h, onCopyPermalink: r, onNavigateRev: y })] }) : null] });
}
function ex(e, t) {
  if (e.length > 2e3 || t.length > 2e3)
    return {
      oldWords: [{ text: e, changed: !1 }],
      newWords: [{ text: t, changed: !1 }]
    };
  let l = 0;
  const n = Math.min(e.length, t.length);
  for (; l < n && e.charCodeAt(l) === t.charCodeAt(l); )
    l++;
  let a = 0;
  for (; a < n - l && e.charCodeAt(e.length - 1 - a) === t.charCodeAt(t.length - 1 - a); )
    a++;
  const s = e.length - a, c = t.length - a, u = [];
  l > 0 && u.push({ text: e.slice(0, l), changed: !1 }), s > l && u.push({ text: e.slice(l, s), changed: !0 }), a > 0 && u.push({ text: e.slice(s), changed: !1 });
  const o = [];
  return l > 0 && o.push({ text: t.slice(0, l), changed: !1 }), c > l && o.push({ text: t.slice(l, c), changed: !0 }), a > 0 && o.push({ text: t.slice(c), changed: !1 }), { oldWords: u, newWords: o };
}
const tx = /^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/;
function lx(e) {
  const t = [], l = [], n = [], a = [];
  let s = 0, c = 0;
  if (!e.patch)
    return { change: e, unified: t, split: l, additions: s, deletions: c, hunkIndicesUnified: n, hunkIndicesSplit: a };
  const u = e.patch.split(/\r?\n/);
  let o = 0, d = 0;
  const f = [], p = [], h = () => {
    if (f.length === 0 && p.length === 0)
      return;
    const r = Math.max(f.length, p.length);
    for (let y = 0; y < r; y++) {
      const S = f[y], w = p[y];
      if (S && w) {
        const { oldWords: x, newWords: m } = ex(S.text, w.text);
        t[S.uIdx].words = x, t[w.uIdx].words = m, l.push({
          kind: "pair",
          left: { kind: "del", line: S.line, text: S.text, words: x },
          right: { kind: "add", line: w.line, text: w.text, words: m }
        });
      } else S ? l.push({ kind: "pair", left: { kind: "del", line: S.line, text: S.text } }) : w && l.push({ kind: "pair", right: { kind: "add", line: w.line, text: w.text } });
    }
    f.length = 0, p.length = 0;
  };
  for (let r = 0; r < u.length; r++) {
    const y = u[r];
    if (y.startsWith("diff --git") || y.startsWith("--- ") || y.startsWith("+++ ") || y.startsWith("index "))
      continue;
    const S = tx.exec(y);
    if (S) {
      h(), o = Number(S[1]), d = Number(S[2]), n.push(t.length), t.push({ kind: "hunk", oldLine: null, newLine: null, text: y }), a.push(l.length), l.push({ kind: "hunk", hunkText: y });
      continue;
    }
    if (y.startsWith("-")) {
      const w = y.slice(1), x = t.length;
      t.push({ kind: "del", oldLine: o, newLine: null, text: w }), f.push({ line: o, text: w, uIdx: x }), o++, c++;
    } else if (y.startsWith("+")) {
      const w = y.slice(1), x = t.length;
      t.push({ kind: "add", oldLine: null, newLine: d, text: w }), p.push({ line: d, text: w, uIdx: x }), d++, s++;
    } else if (y.startsWith(" ")) {
      h();
      const w = y.slice(1);
      t.push({ kind: "ctx", oldLine: o, newLine: d, text: w }), l.push({
        kind: "pair",
        left: { kind: "ctx", line: o, text: w },
        right: { kind: "ctx", line: d, text: w }
      }), o++, d++;
    } else y.startsWith("\\ No newline");
  }
  return h(), { change: e, unified: t, split: l, additions: s, deletions: c, hunkIndicesUnified: n, hunkIndicesSplit: a };
}
function nx(e, t, l) {
  return !t || t.length === 0 ? e : t.map((n, a) => n.changed ? i.jsx("span", { className: l, children: n.text }, a) : i.jsx(Sl.Fragment, { children: n.text }, a));
}
const ax = Sl.memo(function({ filePath: t, row: l, canComment: n, hasThread: a, annotationCount: s }) {
  if (l.kind === "hunk")
    return i.jsxs("div", { className: "dp-diff-line dp-diff-hunk", "data-dp-hunk": "1", "data-dp-file": t, children: [i.jsx("span", { className: "dp-diff-num", children: "…" }), i.jsx("span", { className: "dp-diff-num", children: "…" }), i.jsx("span", { className: "dp-diff-sign", children: "@@" }), i.jsx("span", { className: "dp-diff-code", children: l.text })] });
  const c = l.kind === "add" ? "dp-diff-line dp-diff-add" : l.kind === "del" ? "dp-diff-line dp-diff-del" : "dp-diff-line", u = l.kind === "add" ? "+" : l.kind === "del" ? "-" : " ", o = l.kind === "del" ? "old" : "new", d = l.kind === "del" ? l.oldLine : l.newLine, f = l.kind === "add" ? "dp-diff-wadd" : "dp-diff-wdel";
  return i.jsxs("div", { className: c, "data-dp-file": t, "data-dp-side": o, "data-dp-line": d ?? "", children: [i.jsx("span", { className: "dp-diff-num", children: l.oldLine ?? "" }), i.jsx("span", { className: "dp-diff-num", children: l.newLine ?? "" }), i.jsx("span", { className: "dp-diff-sign", children: n && d !== null ? i.jsx("button", { type: "button", className: "dp-diff-add-comment-btn", "aria-label": `Comment on ${t} line ${d}`, "data-dp-action": "comment", "data-dp-file": t, "data-dp-side": o, "data-dp-line": d, style: a || s > 0 ? { opacity: 1 } : void 0, children: s > 0 ? "!" : "+" }) : u }), i.jsx("span", { className: "dp-diff-code", children: l.kind === "ctx" ? l.text : nx(l.text, l.words, f) })] });
});
function Cf(e, t, l) {
  return !t || t.length === 0 ? e : t.map((n, a) => n.changed ? i.jsx("span", { className: l, children: n.text }, a) : i.jsx(Sl.Fragment, { children: n.text }, a));
}
const sx = Sl.memo(function({ filePath: t, row: l, canComment: n, hasLeftThread: a, hasRightThread: s, rightAnnotationCount: c }) {
  if (l.kind === "hunk")
    return i.jsxs("div", { className: "dp-diff-line dp-diff-hunk", "data-dp-hunk": "1", "data-dp-file": t, children: [i.jsx("span", { className: "dp-diff-num", children: "…" }), i.jsx("span", { className: "dp-diff-num", children: "…" }), i.jsx("span", { className: "dp-diff-sign", children: "@@" }), i.jsx("span", { className: "dp-diff-code", children: l.hunkText ?? "" })] });
  const u = l.left, o = l.right, d = u?.kind === "del" ? "dp-diff-del" : "", f = o?.kind === "add" ? "dp-diff-add" : "";
  return i.jsxs("div", { className: "dp-diff-split", "data-dp-file": t, "data-dp-line": o?.line ?? u?.line ?? "", children: [i.jsx("span", { className: `dp-diff-num ${d}`, children: u?.line ?? "" }), i.jsx("span", { className: `dp-diff-sign ${d}`, children: n && u ? i.jsx("button", { type: "button", className: "dp-diff-add-comment-btn", "aria-label": `Comment on old ${t} line ${u.line}`, "data-dp-action": "comment", "data-dp-file": t, "data-dp-side": "old", "data-dp-line": u.line, style: a ? { opacity: 1 } : void 0, children: "+" }) : u?.kind === "del" ? "-" : "" }), i.jsx("span", { className: `dp-diff-code ${d}`, style: { borderRight: "1px solid var(--dp-border)" }, children: u ? u.kind === "del" ? Cf(u.text, u.words, "dp-diff-wdel") : u.text : "" }), i.jsx("span", { className: `dp-diff-num ${f}`, children: o?.line ?? "" }), i.jsx("span", { className: `dp-diff-sign ${f}`, children: n && o ? i.jsx("button", { type: "button", className: "dp-diff-add-comment-btn", "aria-label": `Comment on new ${t} line ${o.line}`, "data-dp-action": "comment", "data-dp-file": t, "data-dp-side": "new", "data-dp-line": o.line, style: s || c > 0 ? { opacity: 1 } : void 0, children: c > 0 ? "!" : "+" }) : o?.kind === "add" ? "+" : "" }), i.jsx("span", { className: `dp-diff-code ${f}`, children: o ? o.kind === "add" ? Cf(o.text, o.words, "dp-diff-wadd") : o.text : "" })] });
}), ix = 2500, cx = 50, ux = 10;
function Tf(e) {
  if (!e || typeof window > "u")
    return {};
  try {
    const t = window.localStorage.getItem(`depot:viewed:${e}`);
    return t ? JSON.parse(t) : {};
  } catch {
    return {};
  }
}
function ox(e, t) {
  if (!(!e || typeof window > "u"))
    try {
      window.localStorage.setItem(`depot:viewed:${e}`, JSON.stringify(t));
    } catch {
    }
}
function Od({ client: e, repoId: t, baseRev: l, headRev: n, changes: a, locks: s = [], viewedScopeKey: c, comments: u = [], annotations: o = [], hunkJumpSignal: d, canComment: f = !1, canApplySuggestion: p = !1, onAddComment: h, onResolveThread: r, onApplySuggestion: y, onAnnotationFeedback: S, onOpenInUnrealDiff: w, onOpenFile: x }) {
  const [m, g] = b.useState("split"), [v, _] = b.useState(() => /* @__PURE__ */ new Set()), [T, z] = b.useState(() => Tf(c)), [j, E] = b.useState(null), [B, k] = b.useState(""), [W, Q] = b.useState(""), [te, M] = b.useState(!1), [C, D] = b.useState(!1), [U, V] = b.useState(null), [$, ie] = b.useState(null), ae = b.useRef(null), G = b.useRef(-1);
  b.useEffect(() => {
    z(Tf(c));
  }, [c]);
  const F = b.useMemo(() => a.map(lx), [a]), ke = b.useMemo(() => {
    const R = /* @__PURE__ */ new Map(), K = /* @__PURE__ */ new Map(), H = [];
    for (const X of u) {
      if (!X.path || !X.line_start)
        continue;
      const ee = X.thread_id || X.in_reply_to || X.comment_id, N = K.get(ee);
      N ? N.push(X) : (K.set(ee, [X]), H.push(X));
    }
    for (const X of H) {
      const ee = X.path, L = `${X.side === "old" ? "old" : "new"}:${X.line_start}`;
      let re = R.get(ee);
      re || (re = /* @__PURE__ */ new Map(), R.set(ee, re));
      const Ft = re.get(L) ?? [];
      Ft.push(K.get(X.thread_id || X.comment_id) ?? [X]), re.set(L, Ft);
    }
    return R;
  }, [u]), Me = b.useMemo(() => {
    const R = /* @__PURE__ */ new Map();
    for (const K of o) {
      let H = R.get(K.path);
      H || (H = /* @__PURE__ */ new Map(), R.set(K.path, H));
      const X = H.get(K.start_line) ?? [];
      X.push(K), H.set(K.start_line, X);
    }
    return R;
  }, [o]), Z = b.useMemo(() => {
    const R = /* @__PURE__ */ new Map();
    for (const K of s)
      R.set(K.path, K);
    return R;
  }, [s]), de = b.useCallback((R) => {
    const K = R.sha256_after || `${R.action}:${R.size_after ?? 0}`;
    return T[R.path] === K;
  }, [T]), { items: J, totalCodeLines: De, totalAdditions: O, totalDeletions: Oe } = b.useMemo(() => {
    const R = [];
    let K = 0, H = 0, X = 0;
    for (let ee = 0; ee < F.length; ee++) {
      const N = F[ee];
      H += N.additions, X += N.deletions;
      const L = N.change.path, re = v.has(L) || de(N.change);
      if (R.push({ kind: "file-header", fileIdx: ee, parsed: N }), re)
        continue;
      const Ft = ec(L, N.change.binary);
      if (N.change.binary || Ft === "image" || Ft === "model" || Ft === "audio" || Ft === "video" || Ft === "uasset" || !N.change.patch) {
        R.push({ kind: "binary-card", fileIdx: ee, parsed: N });
        continue;
      }
      const hl = ke.get(L), Wt = Me.get(L);
      if (m === "unified") {
        K += N.unified.length;
        for (let on = 0; on < N.unified.length; on++) {
          const ml = N.unified[on];
          R.push({ kind: "u-line", fileIdx: ee, filePath: L, row: ml });
          const lt = ml.kind === "del" ? "old" : "new", st = ml.kind === "del" ? ml.oldLine : ml.newLine;
          if (st !== null) {
            lt === "new" && Wt?.has(st) && R.push({ kind: "inline-annotations", filePath: L, line: st, annotations: Wt.get(st) });
            const Ad = `${lt}:${st}`;
            hl?.has(Ad) && R.push({ kind: "inline-threads", filePath: L, side: lt, line: st, threads: hl.get(Ad) }), j && j.filePath === L && j.side === lt && j.line === st && R.push({ kind: "inline-composer", filePath: L, side: lt, line: st });
          }
        }
      } else {
        K += N.split.length;
        for (let on = 0; on < N.split.length; on++) {
          const ml = N.split[on];
          R.push({ kind: "s-line", fileIdx: ee, filePath: L, row: ml });
          const lt = ml.right?.line, st = ml.left?.line;
          lt !== void 0 && Wt?.has(lt) && R.push({ kind: "inline-annotations", filePath: L, line: lt, annotations: Wt.get(lt) }), st !== void 0 && hl?.has(`old:${st}`) && R.push({ kind: "inline-threads", filePath: L, side: "old", line: st, threads: hl.get(`old:${st}`) }), lt !== void 0 && hl?.has(`new:${lt}`) && R.push({ kind: "inline-threads", filePath: L, side: "new", line: lt, threads: hl.get(`new:${lt}`) }), j && j.filePath === L && (j.side === "old" && st === j.line ? R.push({ kind: "inline-composer", filePath: L, side: "old", line: st }) : j.side === "new" && lt === j.line && R.push({ kind: "inline-composer", filePath: L, side: "new", line: lt }));
        }
      }
    }
    return { items: R, totalCodeLines: K, totalAdditions: H, totalDeletions: X };
  }, [F, v, de, m, ke, Me, j]), Y = De >= ix || F.length >= cx, q = b.useCallback((R) => {
    const K = J[R];
    return !K || K.kind === "u-line" || K.kind === "s-line" ? 20 : K.kind === "file-header" ? 36 : K.kind === "binary-card" ? 340 : K.kind === "inline-annotations" ? 92 : K.kind === "inline-threads" ? 148 : 190;
  }, [J]), Ge = Md({
    count: Y ? J.length : 0,
    getScrollElement: () => ae.current,
    estimateSize: q,
    overscan: 24
  }), Jt = b.useCallback((R) => {
    if (R === m)
      return;
    let K = null, H = null;
    if (Y) {
      const X = Ge.getVirtualItems();
      for (const ee of X) {
        const N = J[ee.index];
        if (N?.kind === "u-line") {
          K = N.filePath, H = N.row.newLine ?? N.row.oldLine;
          break;
        }
        if (N?.kind === "s-line") {
          K = N.filePath, H = N.row.right?.line ?? N.row.left?.line ?? null;
          break;
        }
      }
    } else if (ae.current) {
      const X = ae.current.getBoundingClientRect().top, ee = ae.current.querySelectorAll("[data-dp-file][data-dp-line]");
      for (const N of ee)
        if (N.getBoundingClientRect().top >= X - 4) {
          K = N.getAttribute("data-dp-file");
          const L = Number(N.getAttribute("data-dp-line"));
          H = Number.isFinite(L) && L > 0 ? L : null;
          break;
        }
    }
    g(R), K && H !== null && requestAnimationFrame(() => {
      const X = ae.current;
      if (X)
        if (Y) {
          const ee = J.findIndex((N) => N.kind === "u-line" && N.filePath === K && (N.row.newLine === H || N.row.oldLine === H) || N.kind === "s-line" && N.filePath === K && (N.row.right?.line === H || N.row.left?.line === H));
          ee >= 0 && Ge.scrollToIndex(ee, { align: "start" });
        } else
          X.querySelector(`[data-dp-file="${CSS.escape(K)}"][data-dp-line="${H}"]`)?.scrollIntoView({ block: "start" });
    });
  }, [m, Y, Ge, J]);
  b.useEffect(() => {
    if (!d)
      return;
    const R = [];
    for (let ee = 0; ee < J.length; ee++) {
      const N = J[ee];
      (N.kind === "u-line" && N.row.kind === "hunk" || N.kind === "s-line" && N.row.kind === "hunk") && R.push(ee);
    }
    if (R.length === 0)
      return;
    const K = G.current, H = d.dir === "next" ? (K + 1) % R.length : (K - 1 + R.length) % R.length;
    G.current = H;
    const X = R[H];
    Y ? Ge.scrollToIndex(X, { align: "start" }) : ae.current && ae.current.querySelectorAll('[data-dp-hunk="1"]')[H]?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [d, J, Y, Ge]);
  const we = b.useCallback((R) => {
    const K = R.target?.closest("[data-dp-action]");
    if (!K)
      return;
    if (K.getAttribute("data-dp-action") === "comment") {
      const X = K.getAttribute("data-dp-file") ?? "", ee = K.getAttribute("data-dp-side") === "old" ? "old" : "new", N = Number(K.getAttribute("data-dp-line") ?? "0");
      X && N > 0 && (E({ filePath: X, side: ee, line: N }), k(""), Q(""));
    }
  }, []), ze = (R) => {
    _((K) => {
      const H = new Set(K);
      return H.has(R) ? H.delete(R) : H.add(R), H;
    });
  }, ne = (R) => {
    const K = R.sha256_after || `${R.action}:${R.size_after ?? 0}`;
    z((H) => {
      const X = { ...H };
      return X[R.path] === K ? delete X[R.path] : X[R.path] = K, ox(c, X), X;
    });
  }, xt = () => {
    if (F.length > ux && !C) {
      D(!0);
      return;
    }
    D(!1), _(/* @__PURE__ */ new Set());
  }, Gt = async (R) => {
    if (R.preventDefault(), !(!j || !h || !B.trim())) {
      M(!0);
      try {
        await h({
          path: j.filePath,
          side: j.side,
          line_start: j.line,
          line_end: j.line,
          body: B.trim(),
          suggested_patch: W.trim() ? W : void 0
        }), E(null), k(""), Q("");
      } finally {
        M(!1);
      }
    }
  }, Ls = (R, K) => {
    if (R.kind === "file-header") {
      const H = R.parsed, X = H.change.path, ee = de(H.change), N = v.has(X) || ee;
      return i.jsxs("div", { className: "dp-diff-file-hdr", "data-testid": `diff-file-${X}`, children: [i.jsxs("div", { className: "dp-row", style: { gap: 6, minWidth: 0 }, children: [i.jsx("button", { type: "button", className: "dp-btn dp-btn-ghost dp-btn-xs", "aria-expanded": !N, "aria-label": `Toggle ${X}`, onClick: () => ze(X), children: N ? i.jsx(zd, { size: 13 }) : i.jsx(wd, { size: 13 }) }), i.jsx("span", { className: "dp-badge", children: H.change.action }), i.jsx("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { maxWidth: "none", fontSize: 12 }, onClick: () => x?.(X), title: X, children: X }), H.additions > 0 && i.jsxs("span", { className: "dp-badge dp-badge-ok dp-mono", children: ["+", H.additions] }), H.deletions > 0 && i.jsxs("span", { className: "dp-badge dp-badge-err dp-mono", children: ["-", H.deletions] }), H.change.binary && i.jsx("span", { className: "dp-badge dp-badge-accent", children: "BINARY" }), H.change.size_after !== void 0 && i.jsx("span", { className: "dp-muted dp-mono", style: { fontSize: 11 }, children: Le(H.change.size_after) })] }), i.jsxs("label", { className: "dp-row", style: { gap: 5, fontSize: 11.5, cursor: "pointer" }, children: [i.jsx("input", { type: "checkbox", checked: ee, onChange: () => ne(H.change), "data-testid": `diff-viewed-${X}` }), i.jsx("span", { children: "Viewed" })] })] }, K);
    }
    if (R.kind === "binary-card")
      return i.jsx("div", { style: { padding: 10, background: "var(--dp-ground)", borderBottom: "1px solid var(--dp-border)" }, children: i.jsx(ug, { client: e, repoId: t, baseRev: l, headRev: n, change: R.parsed.change, lock: Z.get(R.parsed.change.path), onOpenInUnrealDiff: w }) }, K);
    if (R.kind === "u-line") {
      const H = R.row.kind === "del" ? "old" : "new", X = R.row.kind === "del" ? R.row.oldLine : R.row.newLine, ee = X !== null && !!ke.get(R.filePath)?.has(`${H}:${X}`), N = H === "new" && X !== null ? Me.get(R.filePath)?.get(X)?.length ?? 0 : 0;
      return i.jsx(ax, { filePath: R.filePath, row: R.row, canComment: f, hasThread: ee, annotationCount: N }, K);
    }
    if (R.kind === "s-line") {
      const H = R.row.left?.line, X = R.row.right?.line, ee = ke.get(R.filePath), N = H !== void 0 && !!ee?.has(`old:${H}`), L = X !== void 0 && !!ee?.has(`new:${X}`), re = X !== void 0 ? Me.get(R.filePath)?.get(X)?.length ?? 0 : 0;
      return i.jsx(sx, { filePath: R.filePath, row: R.row, canComment: f, hasLeftThread: N, hasRightThread: L, rightAnnotationCount: re }, K);
    }
    return R.kind === "inline-annotations" ? i.jsx("div", { style: {
      padding: "8px 14px",
      background: "var(--dp-surface)",
      borderTop: "1px solid var(--dp-border)",
      borderBottom: "1px solid var(--dp-border)",
      display: "flex",
      flexDirection: "column",
      gap: 6
    }, "data-testid": `inline-annotations-${R.filePath}-${R.line}`, children: R.annotations.map((H, X) => i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(wa, { size: 13, style: { color: H.severity === "error" ? "var(--dp-err)" : "var(--dp-warn)" } }), i.jsx("span", { className: `dp-badge ${H.severity === "error" ? "dp-badge-err" : "dp-badge-warn"}`, children: H.severity.toUpperCase() }), i.jsx("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: H.rule_id }), i.jsxs("span", { className: "dp-muted", style: { fontSize: 11 }, children: ["L", H.start_line] })] }), S && i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", "data-testid": `ann-please-fix-${H.rule_id}-${H.start_line}`, onClick: () => {
      S(H, "please_fix").then(() => ie(`Marked ${H.rule_id} at L${H.start_line} as "Please fix"`));
    }, children: [i.jsx($y, { size: 11 }), " Please fix ", H.please_fix_count ? `(${H.please_fix_count})` : ""] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-ghost", "data-testid": `ann-not-useful-${H.rule_id}-${H.start_line}`, onClick: () => {
      S(H, "not_useful").then(() => ie(`Recorded "Not useful" telemetry for ${H.rule_id}`));
    }, children: [i.jsx(Ky, { size: 11 }), " Not useful ", H.not_useful_count ? `(${H.not_useful_count})` : ""] })] })] }), i.jsx("div", { style: { marginTop: 4, fontSize: 12.5 }, children: H.message })] }, `${H.rule_id}-${X}`)) }, K) : R.kind === "inline-threads" ? i.jsx("div", { style: {
      padding: "8px 16px",
      background: "var(--dp-surface)",
      borderTop: "1px solid var(--dp-border)",
      borderBottom: "1px solid var(--dp-border)",
      display: "flex",
      flexDirection: "column",
      gap: 8
    }, children: R.threads.map((H) => {
      const X = H[0], ee = !!X.resolved_by;
      return i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", marginBottom: 6 }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(Ip, { size: 12, style: { color: "var(--dp-accent)" } }), i.jsxs("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: [R.filePath, ":", R.line, " (", R.side, ")"] }), ee && i.jsx("span", { className: "dp-badge dp-badge-ok", children: "Resolved" })] }), r && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", disabled: U === X.comment_id, onClick: () => {
        V(X.comment_id), r(X.comment_id, !ee).finally(() => V(null));
      }, children: [i.jsx(zy, { size: 11 }), " ", ee ? "Reopen" : "Resolve thread"] })] }), H.map((N) => i.jsxs("div", { style: { padding: "6px 0", borderTop: "1px solid var(--dp-border)" }, children: [i.jsxs("div", { className: "dp-row", style: { fontSize: 11.5, marginBottom: 4 }, children: [i.jsx("strong", { children: qt(N.author) }), i.jsx("span", { className: "dp-muted", children: dt(N.created_at) })] }), i.jsx(za, { markdown: N.body, client: e, repoId: t, rev: n }), N.suggested_patch && i.jsxs("div", { className: "dp-panel", style: { marginTop: 6 }, children: [i.jsxs("div", { className: "dp-panel-header", style: { padding: "4px 8px" }, children: [i.jsxs("span", { className: "dp-row", style: { gap: 4 }, children: [i.jsx(Qy, { size: 12, style: { color: "var(--dp-accent)" } }), " Suggested edit"] }), p && y && i.jsx("button", { type: "button", className: "dp-btn dp-btn-primary dp-btn-xs", disabled: U === N.comment_id, "data-testid": `apply-suggestion-${N.comment_id}`, onClick: () => {
        V(N.comment_id), y(N.comment_id).finally(() => V(null));
      }, children: "Apply Suggestion" })] }), i.jsx("pre", { className: "dp-mono", style: { margin: 0, padding: 8, background: "var(--dp-well)", overflowX: "auto", fontSize: 12 }, children: N.suggested_patch })] })] }, N.comment_id))] }, X.comment_id);
    }) }, K) : i.jsxs("form", { onSubmit: (H) => void Gt(H), style: {
      padding: "10px 16px",
      background: "var(--dp-surface-elev)",
      borderTop: "1px solid var(--dp-accent)",
      borderBottom: "1px solid var(--dp-border)",
      display: "flex",
      flexDirection: "column",
      gap: 8
    }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("strong", { style: { fontSize: 12 }, children: ["Comment on ", i.jsxs("span", { className: "dp-mono", children: [R.filePath, ":", R.line] }), " (", R.side, ")"] }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-ghost", onClick: () => E(null), children: "Cancel" })] }), i.jsx("textarea", { className: "dp-textarea", placeholder: "Write review comment (GFM Markdown supported)...", value: B, onChange: (H) => k(H.target.value), "data-testid": "inline-comment-body", required: !0 }), i.jsx("textarea", { className: "dp-textarea", style: { minHeight: 48 }, placeholder: "Optional replacement line(s) for 1-click Apply Suggestion...", value: W, onChange: (H) => Q(H.target.value), "data-testid": "inline-comment-suggestion" }), i.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: i.jsx("button", { type: "submit", className: "dp-btn dp-btn-primary", disabled: te, "data-testid": "inline-comment-submit", children: te ? "Posting..." : "Post line comment" }) })] }, K);
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [i.jsxs("div", { className: "dp-diff-toolbar", children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsxs("strong", { children: [F.length, " changed file", F.length === 1 ? "" : "s"] }), i.jsxs("span", { className: "dp-badge dp-badge-ok dp-mono", children: ["+", O] }), i.jsxs("span", { className: "dp-badge dp-badge-err dp-mono", children: ["-", Oe] }), Y && i.jsxs("span", { className: "dp-badge dp-badge-accent", "data-testid": "diff-virtualized-badge", children: ["Virtualized (", De.toLocaleString(), " lines)"] })] }), i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsxs("button", { type: "button", className: `dp-btn dp-btn-xs ${m === "split" ? "dp-btn-primary" : ""}`, onClick: () => Jt("split"), "data-testid": "diff-mode-split", children: [i.jsx(Ty, { size: 12 }), " Split"] }), i.jsxs("button", { type: "button", className: `dp-btn dp-btn-xs ${m === "unified" ? "dp-btn-primary" : ""}`, onClick: () => Jt("unified"), "data-testid": "diff-mode-unified", children: [i.jsx(Yy, { size: 12 }), " Unified"] }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => _(new Set(F.map((R) => R.change.path))), children: "Collapse all" }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: xt, children: C ? `Confirm expand ${F.length} files` : "Expand all" })] })] }), $ && i.jsxs("div", { className: "dp-banner dp-banner-ok", children: [i.jsx("span", { children: $ }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-ghost", onClick: () => ie(null), children: "Dismiss" })] }), i.jsx("div", { ref: ae, className: "dp-panel", style: { maxHeight: Y ? "72vh" : void 0, overflowY: Y ? "auto" : "visible" }, onClick: we, "data-testid": "diff-scroll-container", children: J.length === 0 ? i.jsx("div", { className: "dp-panel-body dp-muted", children: "No file changes in this diff." }) : Y ? i.jsx("div", { style: { height: Ge.getTotalSize(), position: "relative", width: "100%" }, children: Ge.getVirtualItems().map((R) => i.jsx("div", { "data-index": R.index, ref: Ge.measureElement, style: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    transform: `translateY(${R.start}px)`
  }, children: Ls(J[R.index], R.key) }, R.key)) }) : J.map((R, K) => Ls(R, K)) })] });
}
function dx({ client: e, repoId: t, branch: l, onOpenRev: n, onOpenChecks: a }) {
  const [s, c] = b.useState([]), [u, o] = b.useState(!0), [d, f] = b.useState(null);
  return b.useEffect(() => {
    let p = !1;
    return o(!0), f(null), e.listRevs(t, { branch: l, limit: 50 }).then((h) => {
      p || c(h.revs);
    }).catch((h) => {
      p || f(String(h));
    }).finally(() => {
      p || o(!1);
    }), () => {
      p = !0;
    };
  }, [e, t, l]), i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("h2", { style: { margin: 0, fontSize: 15 }, children: ["Revisions ", l ? `(${l})` : ""] }), i.jsxs("span", { className: "dp-badge dp-mono", children: [s.length, " shown"] })] }), d && i.jsx("div", { className: "dp-banner dp-banner-err", children: d }), i.jsx("div", { className: "dp-panel", children: i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Revision" }), i.jsx("th", { children: "Message" }), i.jsx("th", { children: "Author" }), i.jsx("th", { children: "Committed" }), i.jsx("th", { children: "Actions" })] }) }), i.jsx("tbody", { children: u && s.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 5, className: "dp-muted", children: "Loading revisions..." }) }) : s.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 5, className: "dp-muted", children: "No revisions found." }) }) : s.map((p) => i.jsxs("tr", { "data-testid": `rev-row-${p.rev.slice(0, 8)}`, children: [i.jsx("td", { children: i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-mono", onClick: () => n(p.rev), children: [i.jsx($p, { size: 12 }), " ", Ee(p.rev)] }) }), i.jsx("td", { children: p.message || i.jsx("span", { className: "dp-muted", children: "(no message)" }) }), i.jsx("td", { className: "dp-muted", children: qt(p.author) }), i.jsx("td", { className: "dp-muted", children: dt(p.committed_at) }), i.jsx("td", { children: i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => a(p.rev), children: [i.jsx(Ed, { size: 12 }), " Checks"] }) })] }, p.rev)) })] }) }) })] });
}
function rx({ client: e, repoId: t, rev: l, locks: n, hunkJumpSignal: a, onOpenChecks: s, onOpenFile: c, onOpenInUnrealDiff: u }) {
  const [o, d] = b.useState(null), [f, p] = b.useState([]), [h, r] = b.useState(!0), [y, S] = b.useState(null);
  b.useEffect(() => {
    let x = !1;
    return r(!0), S(null), Promise.all([
      e.getRev(t, l),
      e.getDiff(t, { to: l, format: "patch" }).catch(() => ({ repo_id: t, to: l, changes: [] }))
    ]).then(([m, g]) => {
      x || (d(m), p(g.changes));
    }).catch((m) => {
      x || S(String(m));
    }).finally(() => {
      x || r(!1);
    }), () => {
      x = !0;
    };
  }, [e, t, l]);
  const w = o?.parents?.[0];
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsx("div", { className: "dp-panel", style: { padding: 12 }, children: i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("span", { className: "dp-badge dp-badge-accent dp-mono", children: Ee(l) }), i.jsx("strong", { children: o?.message || "Revision" })] }), i.jsxs("div", { className: "dp-row dp-muted", style: { fontSize: 12 }, children: [i.jsxs("span", { children: ["Author: ", qt(o?.author)] }), i.jsxs("span", { children: ["Committed: ", dt(o?.committed_at)] }), w && i.jsxs("span", { className: "dp-mono", children: ["Parent: ", Ee(w)] })] })] }), i.jsxs("button", { type: "button", className: "dp-btn", onClick: () => s(l), children: [i.jsx(Ed, { size: 13 }), " Gate CI Checks"] })] }) }), y && i.jsx("div", { className: "dp-banner dp-banner-err", children: y }), h ? i.jsx("div", { className: "dp-panel dp-panel-body dp-muted", children: "Loading Merkle diff..." }) : i.jsx(Od, { client: e, repoId: t, baseRev: w, headRev: l, changes: f, locks: n, viewedScopeKey: `rev:${t}:${l}`, hunkJumpSignal: a, onOpenFile: c, onOpenInUnrealDiff: u })] });
}
function ni(e) {
  return e === "passed" ? "dp-badge dp-badge-ok" : e === "failed" || e === "error" || e === "timed_out" ? "dp-badge dp-badge-err" : e === "warning" || e === "running" || e === "queued" ? "dp-badge dp-badge-warn" : "dp-badge";
}
function fx({ client: e, repoId: t, rev: l, onAnnotationFeedback: n }) {
  const [a, s] = b.useState([]), [c, u] = b.useState(null), [o, d] = b.useState(() => /* @__PURE__ */ new Set()), [f, p] = b.useState([]), [h, r] = b.useState(!1), [y, S] = b.useState(!0), [w, x] = b.useState(null);
  b.useEffect(() => {
    let v = !1;
    return S(!0), x(null), e.listChecks(t, l).then((_) => {
      v || (s(_.runs), u(_.runs[0]?.run_id ?? null));
    }).catch((_) => {
      v || x(String(_));
    }).finally(() => {
      v || S(!1);
    }), () => {
      v = !0;
    };
  }, [e, t, l]);
  const m = a.find((v) => v.run_id === c) ?? a[0] ?? null;
  b.useEffect(() => {
    if (!m || m.status !== "running" && m.status !== "queued") {
      r(!1);
      return;
    }
    const v = new AbortController();
    return r(!0), p([]), e.streamRunEvents(t, m.run_id, {
      signal: v.signal,
      onEvent: (_) => {
        p((T) => [...T.slice(-199), _]);
      }
    }).catch(() => {
    }).finally(() => {
      v.signal.aborted || r(!1);
    }), () => {
      v.abort();
    };
  }, [e, t, m?.run_id, m?.status]);
  const g = (v) => {
    d((_) => {
      const T = new Set(_);
      return T.has(v) ? T.delete(v) : T.add(v), T;
    });
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "checks-view", children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Gate CI Checks" }), i.jsx("span", { className: "dp-badge dp-mono", children: Ee(l) }), h && i.jsxs("span", { className: "dp-badge dp-badge-accent", children: [i.jsx(Vy, { size: 11 }), " Live SSE"] })] }), i.jsxs("span", { className: "dp-muted", style: { fontSize: 12 }, children: [a.length, " run", a.length === 1 ? "" : "s"] })] }), w && i.jsx("div", { className: "dp-banner dp-banner-err", children: w }), y ? i.jsx("div", { className: "dp-panel dp-panel-body dp-muted", children: "Loading Gate CI check runs..." }) : a.length === 0 ? i.jsxs("div", { className: "dp-panel dp-panel-body dp-muted", children: ["No Gate CI runs recorded for revision ", Ee(l), "."] }) : i.jsxs("div", { style: { display: "grid", gridTemplateColumns: a.length > 1 ? "240px minmax(0, 1fr)" : "1fr", gap: 12 }, children: [a.length > 1 && i.jsxs("div", { className: "dp-panel", children: [i.jsx("div", { className: "dp-panel-header", children: "Runs" }), a.map((v) => i.jsxs("button", { type: "button", className: "dp-modal-item", "aria-selected": v.run_id === m?.run_id, onClick: () => u(v.run_id), children: [i.jsx("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: v.run_id.slice(0, 12) }), i.jsx("span", { className: ni(v.status), children: v.status })] }, v.run_id))] }), m && i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [i.jsx("div", { className: "dp-panel", style: { padding: 12 }, children: i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [m.status === "passed" ? i.jsx(Cd, { size: 16, style: { color: "var(--dp-ok)" } }) : m.status === "failed" || m.status === "error" ? i.jsx(Yp, { size: 16, style: { color: "var(--dp-err)" } }) : i.jsx(Cy, { size: 16, style: { color: "var(--dp-warn)" } }), i.jsx("strong", { className: "dp-mono", children: m.run_id }), i.jsx("span", { className: ni(m.status), children: m.status })] }), i.jsxs("span", { className: "dp-muted", style: { fontSize: 12 }, children: ["Started ", dt(m.created_at), m.finished_at ? ` · Finished ${dt(m.finished_at)}` : ""] })] }) }), i.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, "data-testid": "gate-stage-cards", children: n1(m).map((v) => {
    const _ = `${m.run_id}:${v.name}`, T = o.has(_) || v.status === "failed";
    return i.jsxs("div", { className: "dp-panel", "data-testid": `gate-stage-${v.name}`, children: [i.jsxs("button", { type: "button", className: "dp-panel-header", style: { width: "100%", border: "none", cursor: "pointer", textAlign: "left", color: "var(--dp-ink)" }, "aria-expanded": T, onClick: () => g(_), children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [T ? i.jsx(wd, { size: 14 }) : i.jsx(zd, { size: 14 }), i.jsx("span", { style: { textTransform: "capitalize" }, children: v.name }), i.jsx("span", { className: ni(v.status), children: v.status }), v.exitCode !== void 0 && i.jsxs("span", { className: "dp-mono dp-muted", children: ["exit ", v.exitCode] })] }), i.jsx("span", { className: "dp-mono dp-muted", style: { fontSize: 11.5 }, children: jo(v.durationMs) })] }), T && i.jsxs("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 8 }, children: [v.summary && i.jsx("div", { style: { fontSize: 12.5 }, children: v.summary }), v.details.length > 0 && i.jsx("div", { className: "dp-row", style: { gap: 8 }, children: v.details.map((z) => i.jsxs("span", { className: "dp-badge dp-mono", children: [z.label, ": ", z.value] }, z.label)) }), v.rawSnippet && i.jsx("pre", { className: "dp-mono", style: { margin: 0, padding: 10, background: "var(--dp-well)", border: "1px solid var(--dp-border)", overflowX: "auto", fontSize: 11.5, maxHeight: 260 }, children: v.rawSnippet })] })] }, _);
  }) }), m.annotations && m.annotations.length > 0 && i.jsxs("div", { className: "dp-panel", children: [i.jsx("div", { className: "dp-panel-header", children: i.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(wa, { size: 13, style: { color: "var(--dp-warn)" } }), "Structured Annotations (", m.annotations.length, ")"] }) }), i.jsx("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 6 }, children: m.annotations.map((v, _) => i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: ni(v.severity === "error" ? "failed" : "warning"), children: v.severity }), i.jsxs("span", { className: "dp-mono", children: [v.path, ":", v.start_line] }), i.jsx("span", { className: "dp-badge dp-mono", children: v.rule_id })] }), n && i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => void n(m.run_id, v, "please_fix"), children: "Please fix" }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-ghost", onClick: () => void n(m.run_id, v, "not_useful"), children: "Not useful" })] })] }), i.jsx("div", { style: { marginTop: 4 }, children: v.message })] }, `${v.rule_id}-${_}`)) })] }), f.length > 0 && i.jsxs("div", { className: "dp-panel", "aria-live": "polite", children: [i.jsxs("div", { className: "dp-panel-header", children: ["Live Gate Stream (", f.length, " events)"] }), i.jsx("pre", { className: "dp-mono", style: { margin: 0, padding: 10, background: "var(--dp-well)", maxHeight: 200, overflowY: "auto", fontSize: 11.5 }, children: f.map((v, _) => `${v.event ?? "message"}: ${v.data}`).join(`
`) })] })] })] })] });
}
function hx({ locks: e, loading: t, onAcquire: l, onRelease: n }) {
  const [a, s] = b.useState("src/index.js"), [c, u] = b.useState(!1), [o, d] = b.useState(!1), f = b.useMemo(() => e.filter((r) => iu(r)).length, [e]), p = b.useMemo(() => c ? e.filter((r) => iu(r)) : e, [e, c]), h = async (r) => {
    if (r.preventDefault(), !!a.trim()) {
      d(!0);
      try {
        await l(a.trim());
      } finally {
        d(!1);
      }
    }
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Exclusive Locks" }), i.jsxs("span", { className: "dp-badge dp-mono", children: [e.length, " active"] }), f > 0 && i.jsxs("span", { className: "dp-badge dp-badge-warn", children: [i.jsx(wa, { size: 11 }), " ", f, " stale (> 24h)"] })] }), i.jsxs("label", { className: "dp-row", style: { gap: 5, fontSize: 12, cursor: "pointer" }, children: [i.jsx("input", { type: "checkbox", checked: c, onChange: (r) => u(r.target.checked) }), i.jsx("span", { children: "Stale (> 24h) only" })] })] }), i.jsx("form", { onSubmit: (r) => void h(r), className: "dp-panel", style: { padding: 10 }, children: i.jsxs("div", { className: "dp-row", children: [i.jsx("input", { type: "text", className: "dp-input dp-mono", style: { flex: "1 1 280px" }, placeholder: "Path to lock (e.g. Content/Maps/Main.umap or src/index.js)", value: a, onChange: (r) => s(r.target.value), "data-testid": "lock-path-input" }), i.jsxs("button", { type: "submit", className: "dp-btn dp-btn-primary", disabled: o, "data-testid": "acquire-lock-btn", children: [i.jsx(dl, { size: 12 }), " Acquire lock"] })] }) }), i.jsx("div", { className: "dp-panel", children: i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Path" }), i.jsx("th", { children: "Branch" }), i.jsx("th", { children: "Holder" }), i.jsx("th", { children: "Age" }), i.jsx("th", { children: "Action" })] }) }), i.jsx("tbody", { children: t && e.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 5, className: "dp-muted", children: "Loading locks..." }) }) : p.length === 0 ? i.jsx("tr", { children: i.jsxs("td", { colSpan: 5, className: "dp-muted", children: ["No active locks", c ? " older than 24h" : "", "."] }) }) : p.map((r) => {
    const y = iu(r);
    return i.jsxs("tr", { children: [i.jsx("td", { className: "dp-mono", children: i.jsxs("span", { className: "dp-badge dp-badge-warn", "data-testid": `lock-badge-${r.path}`, children: [i.jsx(dl, { size: 11 }), " ", r.path] }) }), i.jsx("td", { className: "dp-mono dp-muted", children: r.branch }), i.jsx("td", { className: "dp-mono", children: qt(r.owner) }), i.jsx("td", { children: i.jsxs("span", { className: y ? "dp-badge dp-badge-err" : "dp-muted", children: [dt(r.locked_at), y ? " (stale)" : ""] }) }), i.jsx("td", { children: i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", "data-testid": `release-lock-${r.path}`, onClick: () => void n(r.path), children: [i.jsx(Wp, { size: 11 }), " Release"] }) })] }, `${r.branch}:${r.path}`);
  }) })] }) }) })] });
}
function mx({ client: e, repoId: t, branches: l, initialState: n = "open", onOpenReview: a }) {
  const [s, c] = b.useState(n), [u, o] = b.useState([]), [d, f] = b.useState(!0), [p, h] = b.useState(!1), [r, y] = b.useState(""), [S, w] = b.useState(""), [x, m] = b.useState(""), [g, v] = b.useState("main"), [_, T] = b.useState(null), z = b.useCallback(async () => {
    f(!0), T(null);
    try {
      const E = await e.listReviews(t, s);
      o(E.reviews);
    } catch (E) {
      T(String(E));
    } finally {
      f(!1);
    }
  }, [e, t, s]);
  b.useEffect(() => {
    z();
  }, [z]), b.useEffect(() => {
    if (!x && l.length > 0) {
      const E = l.find((B) => B.name !== "main") ?? l[0];
      m(E.name);
    }
  }, [l, x]);
  const j = async (E) => {
    if (E.preventDefault(), !(!r.trim() || !x)) {
      T(null);
      try {
        const B = await e.createReview(t, {
          title: r.trim(),
          body: S.trim() || void 0,
          source_branch: x,
          target_branch: g || "main"
        });
        h(!1), y(""), w(""), a(B.review_id);
      } catch (B) {
        T(String(B));
      }
    }
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Reviews" }), ["open", "merged", "closed", "all"].map((E) => i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${s === E ? "dp-btn-primary" : ""}`, onClick: () => c(E), children: E }, E))] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-primary", onClick: () => h((E) => !E), "data-testid": "new-review-btn", children: [i.jsx(_a, { size: 13 }), " New review"] })] }), p && i.jsxs("form", { onSubmit: (E) => void j(E), className: "dp-panel", style: { padding: 12, display: "flex", flexDirection: "column", gap: 8 }, children: [i.jsx("strong", { children: "Open Review" }), i.jsxs("div", { className: "dp-row", children: [i.jsx("select", { className: "dp-select", value: x, onChange: (E) => m(E.target.value), "aria-label": "Source branch", children: l.map((E) => i.jsx("option", { value: E.name, children: E.name }, E.branch_id)) }), i.jsx("span", { className: "dp-muted", children: "→" }), i.jsx("select", { className: "dp-select", value: g, onChange: (E) => v(E.target.value), "aria-label": "Target branch", children: l.map((E) => i.jsx("option", { value: E.name, children: E.name }, E.branch_id)) }), i.jsx("input", { type: "text", className: "dp-input", style: { flex: "1 1 280px" }, placeholder: "Review title (mention T-123 to link XENO Tasks)", value: r, onChange: (E) => y(E.target.value), required: !0, "data-testid": "review-title-input" })] }), i.jsx("textarea", { className: "dp-textarea", placeholder: "Description (GFM Markdown supported, multi-line)...", value: S, onChange: (E) => w(E.target.value) }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: [i.jsx("button", { type: "button", className: "dp-btn", onClick: () => h(!1), children: "Cancel" }), i.jsx("button", { type: "submit", className: "dp-btn dp-btn-primary", children: "Create review" })] })] }), _ && i.jsx("div", { className: "dp-banner dp-banner-err", children: _ }), i.jsx("div", { className: "dp-panel", children: i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "#" }), i.jsx("th", { children: "Review" }), i.jsx("th", { children: "Branches" }), i.jsx("th", { children: "State" }), i.jsx("th", { children: "Checks" }), i.jsx("th", { children: "Updated" })] }) }), i.jsx("tbody", { children: d && u.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 6, className: "dp-muted", children: "Loading reviews..." }) }) : u.length === 0 ? i.jsx("tr", { children: i.jsxs("td", { colSpan: 6, className: "dp-muted", children: ["No ", s === "all" ? "" : `${s} `, "reviews."] }) }) : u.map((E) => i.jsxs("tr", { style: { cursor: "pointer" }, onClick: () => a(E.review_id), children: [i.jsxs("td", { className: "dp-mono dp-muted", children: ["#", E.number] }), i.jsx("td", { children: i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(Jp, { size: 13, style: { color: E.state === "merged" ? "var(--dp-accent)" : E.state === "open" ? "var(--dp-ok)" : "var(--dp-ink-muted)" } }), i.jsx("strong", { children: E.title || `Review #${E.number}` })] }) }), i.jsxs("td", { className: "dp-mono", style: { fontSize: 11.5 }, children: [E.source_branch, " → ", E.target_branch] }), i.jsx("td", { children: i.jsx("span", { className: `dp-badge ${E.state === "open" ? "dp-badge-ok" : E.state === "merged" ? "dp-badge-accent" : ""}`, children: E.state }) }), i.jsx("td", { children: i.jsx("span", { className: `dp-badge ${E.checks === "passed" ? "dp-badge-ok" : E.checks === "failed" ? "dp-badge-err" : ""}`, children: E.checks ?? "none" }) }), i.jsx("td", { className: "dp-muted", children: dt(E.updated_at ?? E.created_at) })] }, E.review_id)) })] }) }) })] });
}
function px({ client: e, workspaceId: t, repoId: l, reviewId: n, initialTab: a = "conversation", locks: s, hunkJumpSignal: c, resolveTaskSummaries: u, onOpenFile: o, onOpenInUnrealDiff: d, onReviewLoaded: f }) {
  const [p, h] = b.useState(a), [r, y] = b.useState(null), [S, w] = b.useState([]), [x, m] = b.useState([]), [g, v] = b.useState([]), [_, T] = b.useState([]), [z, j] = b.useState(""), [E, B] = b.useState(""), [k, W] = b.useState(""), [Q, te] = b.useState(null), [M, C] = b.useState(null), D = Sl.useRef(f);
  D.current = f;
  const U = Sl.useRef(u);
  U.current = u;
  const V = b.useCallback(async () => {
    te("Loading review...");
    try {
      const [G, F, ke] = await Promise.all([
        e.getReview(l, n),
        e.listReviewComments(l, n).catch(() => ({ comments: [] })),
        e.listReviewSnapshots(l, n).catch(() => ({ review_id: n, snapshots: [] }))
      ]);
      y(G), w(F.comments), v(ke.snapshots);
      const [Me, Z] = await Promise.all([
        e.getReviewDiff(l, n, {
          from_rev: z || void 0,
          to_rev: E || void 0,
          format: "patch"
        }).catch(() => ({ repo_id: l, to: G.head_rev, changes: [] })),
        G.head_rev ? e.listChecks(l, G.head_rev).catch(() => ({ repo_id: l, rev: G.head_rev, runs: [] })) : Promise.resolve({ repo_id: l, rev: "", runs: [] })
      ]);
      m(Me.changes);
      const de = [];
      for (const De of Z.runs)
        if (De.annotations)
          for (const O of De.annotations)
            de.push({ ...O, run_id: O.run_id ?? De.run_id });
      T(de);
      const J = l1(`${G.title ?? ""}
${G.body ?? ""}`);
      if (J.length > 0 && U.current)
        try {
          const De = await U.current(t, J);
          D.current?.(G, J.map((O) => De[O]).filter((O) => !!O));
        } catch {
          D.current?.(G, []);
        }
      else
        D.current?.(G, []);
    } catch (G) {
      C({ kind: "err", text: String(G) });
    } finally {
      te(null);
    }
  }, [e, t, l, n, z, E]);
  b.useEffect(() => {
    V();
  }, [V]);
  const $ = b.useMemo(() => S.filter((G) => !G.line_start), [S]), ie = async (G, F) => {
    te(G), C(null);
    try {
      await F(), C({ kind: "ok", text: `${G} succeeded.` }), await V();
    } catch (ke) {
      C({ kind: "err", text: String(ke) });
    } finally {
      te(null);
    }
  }, ae = async (G) => {
    G.preventDefault(), k.trim() && await ie("Post comment", async () => {
      await e.addReviewComment(l, n, { body: k.trim() }), W("");
    });
  };
  return !r && Q ? i.jsxs("div", { className: "dp-panel dp-panel-body dp-muted", children: ["Loading review ", n, "..."] }) : r ? i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsx("div", { className: "dp-panel", style: { padding: 12 }, children: i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("span", { className: `dp-badge ${r.state === "open" ? "dp-badge-ok" : r.state === "merged" ? "dp-badge-accent" : ""}`, children: r.state.toUpperCase() }), i.jsxs("strong", { style: { fontSize: 15 }, children: ["#", r.number, " ", r.title] })] }), i.jsxs("div", { className: "dp-row dp-muted", style: { fontSize: 12 }, children: [i.jsxs("span", { className: "dp-mono", children: [r.source_branch, " → ", r.target_branch] }), i.jsxs("span", { children: ["Head ", i.jsx("span", { className: "dp-mono", children: Ee(r.head_rev) })] }), i.jsxs("span", { children: ["Author: ", qt(r.author)] }), i.jsxs("span", { children: ["Updated ", dt(r.updated_at ?? r.created_at)] })] })] }), r.state === "open" && i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsxs("button", { type: "button", className: "dp-btn", disabled: !!Q, onClick: () => void ie("Approve", () => e.approveReview(l, n)), "data-testid": "review-approve-btn", children: [i.jsx(Cd, { size: 13, style: { color: "var(--dp-ok)" } }), " Approve"] }), i.jsxs("button", { type: "button", className: "dp-btn", disabled: !!Q, onClick: () => void ie("Request changes", () => e.requestChangesReview(l, n)), "data-testid": "review-request-changes-btn", children: [i.jsx(eg, { size: 13, style: { color: "var(--dp-warn)" } }), " Request changes"] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-primary", disabled: !!Q, onClick: () => void ie("Merge", () => e.mergeReview(l, n)), "data-testid": "review-merge-btn", children: [i.jsx(Dy, { size: 13 }), " Merge"] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-danger", disabled: !!Q, onClick: () => void ie("Close", () => e.closeReview(l, n)), children: [i.jsx(Yp, { size: 13 }), " Close"] })] })] }) }), M && i.jsx("div", { className: `dp-banner ${M.kind === "ok" ? "dp-banner-ok" : "dp-banner-err"}`, children: M.text }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", borderBottom: "1px solid var(--dp-border)" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 2 }, children: [i.jsxs("button", { type: "button", role: "tab", "aria-selected": p === "conversation", className: `dp-tab ${p === "conversation" ? "active" : ""}`, onClick: () => h("conversation"), "data-testid": "review-tab-conversation", children: [i.jsx(Ip, { size: 13 }), " Conversation ", i.jsx("span", { className: "dp-tab-count", children: S.length })] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": p === "files", className: `dp-tab ${p === "files" ? "active" : ""}`, onClick: () => h("files"), "data-testid": "review-tab-files", children: ["Files changed ", i.jsx("span", { className: "dp-tab-count", children: x.length })] })] }), p === "files" && g.length > 0 && i.jsxs("div", { className: "dp-row", style: { gap: 6, paddingBottom: 4 }, children: [i.jsx("span", { className: "dp-muted", style: { fontSize: 11.5 }, children: "Snapshots:" }), i.jsxs("select", { className: "dp-select dp-mono", "aria-label": "Compare from snapshot", value: z, onChange: (G) => j(G.target.value), "data-testid": "review-snapshot-from", children: [i.jsxs("option", { value: "", children: ["Base (", Ee(r.base_rev), ")"] }), g.map((G) => i.jsxs("option", { value: G.head_rev, children: ["v", G.seq, " (", Ee(G.head_rev), ")"] }, G.seq))] }), i.jsx("span", { className: "dp-muted", children: "→" }), i.jsxs("select", { className: "dp-select dp-mono", "aria-label": "Compare to snapshot", value: E, onChange: (G) => B(G.target.value), "data-testid": "review-snapshot-to", children: [i.jsxs("option", { value: "", children: ["Latest (", Ee(r.head_rev), ")"] }), g.map((G) => i.jsxs("option", { value: G.head_rev, children: ["v", G.seq, " (", Ee(G.head_rev), ")"] }, G.seq))] })] })] }), p === "conversation" ? i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [r.body && i.jsxs("div", { className: "dp-panel", children: [i.jsx("div", { className: "dp-panel-header", children: "Description" }), i.jsx("div", { className: "dp-panel-body", children: i.jsx(za, { markdown: r.body, client: e, repoId: l, rev: r.head_rev }) })] }), $.map((G) => i.jsxs("div", { className: "dp-panel", children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsx("span", { children: qt(G.author) }), i.jsx("span", { className: "dp-muted", children: dt(G.created_at) })] }), i.jsx("div", { className: "dp-panel-body", children: i.jsx(za, { markdown: G.body, client: e, repoId: l, rev: r.head_rev }) })] }, G.comment_id)), i.jsxs("form", { onSubmit: (G) => void ae(G), className: "dp-panel", style: { padding: 12, display: "flex", flexDirection: "column", gap: 8 }, children: [i.jsx("textarea", { className: "dp-textarea", placeholder: "Leave a review comment (GFM Markdown supported)...", value: k, onChange: (G) => W(G.target.value), "data-testid": "review-comment-input" }), i.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: i.jsx("button", { type: "submit", className: "dp-btn dp-btn-primary", disabled: !!Q, "data-testid": "review-comment-submit", children: "Comment" }) })] })] }) : i.jsx(Od, { client: e, repoId: l, baseRev: z || r.base_rev, headRev: E || r.head_rev, changes: x, locks: s, viewedScopeKey: `review:${r.review_id}:${E || r.head_rev}`, comments: S, annotations: _, hunkJumpSignal: c, canComment: r.state === "open", canApplySuggestion: r.state === "open", onAddComment: async (G) => {
    await e.addReviewComment(l, n, { ...G, snapshot_rev: r.head_rev }), await V();
  }, onResolveThread: async (G, F) => {
    await e.resolveReviewComment(l, n, G, F), await V();
  }, onApplySuggestion: async (G) => {
    await ie("Apply Suggestion", () => e.applySuggestion(l, n, { comment_id: G, expected_head_rev: r.head_rev }));
  }, onAnnotationFeedback: async (G, F) => {
    G.run_id && await e.submitAnnotationFeedback(l, G.run_id, {
      rule_id: G.rule_id,
      path: G.path,
      line: G.start_line,
      verdict: F
    });
  }, onOpenFile: o, onOpenInUnrealDiff: d })] }) : i.jsx("div", { className: "dp-banner dp-banner-err", children: M?.text ?? "Review not found." });
}
function gx({ client: e, repoId: t, branches: l, baseId: n, headId: a, locks: s, hunkJumpSignal: c, onChangeCompare: u, onOpenFile: o, onOpenInUnrealDiff: d }) {
  const [f, p] = b.useState(n || l[0]?.branch_id || ""), [h, r] = b.useState(a || l[1]?.branch_id || l[0]?.branch_id || ""), [y, S] = b.useState(null), [w, x] = b.useState(!1), [m, g] = b.useState(null);
  return b.useEffect(() => {
    n && p(n), a && r(a);
  }, [n, a]), b.useEffect(() => {
    if (!f || !h)
      return;
    let v = !1;
    return x(!0), g(null), e.compare(t, f, h, "patch").then((_) => {
      v || S(_);
    }).catch((_) => {
      v || g(String(_));
    }).finally(() => {
      v || x(!1);
    }), () => {
      v = !0;
    };
  }, [e, t, f, h]), i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsx("div", { className: "dp-panel", style: { padding: 10 }, children: i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx(Td, { size: 15, style: { color: "var(--dp-accent)" } }), i.jsx("strong", { children: "Compare" }), i.jsx("select", { className: "dp-select dp-mono", "aria-label": "Base branch or revision", value: f, onChange: (v) => {
    p(v.target.value), u(v.target.value, h);
  }, children: l.map((v) => i.jsxs("option", { value: v.branch_id, children: [v.name, " (", Ee(v.tip), ")"] }, v.branch_id)) }), i.jsx("span", { className: "dp-muted", children: "..." }), i.jsx("select", { className: "dp-select dp-mono", "aria-label": "Head branch or revision", value: h, onChange: (v) => {
    r(v.target.value), u(f, v.target.value);
  }, children: l.map((v) => i.jsxs("option", { value: v.branch_id, children: [v.name, " (", Ee(v.tip), ")"] }, v.branch_id)) }), y && i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsxs("span", { className: "dp-badge dp-badge-ok dp-mono", children: [y.ahead_by, " ahead"] }), i.jsxs("span", { className: "dp-badge dp-mono", children: [y.behind_by, " behind"] }), y.merge_base && i.jsxs("span", { className: "dp-muted dp-mono", style: { fontSize: 11.5 }, children: ["base ", Ee(y.merge_base)] })] })] }) }), m && i.jsx("div", { className: "dp-banner dp-banner-err", children: m }), w ? i.jsx("div", { className: "dp-panel dp-panel-body dp-muted", children: "Computing Merkle comparison..." }) : y ? i.jsxs(i.Fragment, { children: [y.commits.length > 0 && i.jsxs("div", { className: "dp-panel", children: [i.jsxs("div", { className: "dp-panel-header", children: ["Commits (", y.commits.length, ")"] }), i.jsx("div", { className: "dp-table-wrap", children: i.jsx("table", { className: "dp-table", children: i.jsx("tbody", { children: y.commits.map((v) => i.jsxs("tr", { children: [i.jsx("td", { className: "dp-mono", style: { width: 110 }, children: Ee(v.rev) }), i.jsx("td", { children: v.message || "(no message)" }), i.jsx("td", { className: "dp-muted", children: qt(v.author) }), i.jsx("td", { className: "dp-muted", children: dt(v.committed_at) })] }, v.rev)) }) }) })] }), i.jsx(Od, { client: e, repoId: t, baseRev: y.merge_base ?? y.base, headRev: y.head, changes: y.changes, locks: s, viewedScopeKey: `cmp:${t}:${y.base}:${y.head}`, hunkJumpSignal: c, onOpenFile: o, onOpenInUnrealDiff: d })] }) : null] });
}
function vx({ mode: e, client: t, repoId: l, branches: n, defaultBranch: a = "main", onRefreshBranches: s, onOpenBranchTree: c, onCompareBranch: u, onSwitchMode: o }) {
  const [d, f] = b.useState([]), [p, h] = b.useState(""), [r, y] = b.useState(n[0]?.tip ?? ""), [S, w] = b.useState(""), [x, m] = b.useState(!1), [g, v] = b.useState(null), _ = n.find((k) => k.name === a) ?? n[0];
  b.useEffect(() => {
    !r && n[0]?.tip && y(n[0].tip);
  }, [n, r]);
  const T = b.useCallback(async () => {
    try {
      const k = await t.listTags(l);
      f(k.tags);
    } catch {
      f([]);
    }
  }, [t, l]);
  b.useEffect(() => {
    e === "tags" && T();
  }, [e, T]);
  const z = async (k) => {
    if (k.preventDefault(), !(!p.trim() || !r)) {
      m(!0), v(null);
      try {
        await t.createBranch(l, { name: p.trim(), from_rev: r }), h(""), await s(), v({ kind: "ok", text: `Created branch ${p.trim()}.` });
      } catch (W) {
        v({ kind: "err", text: String(W) });
      } finally {
        m(!1);
      }
    }
  }, j = async (k) => {
    m(!0), v(null);
    try {
      await t.deleteBranch(l, k.branch_id), await s(), v({ kind: "ok", text: `Deleted branch ${k.name}.` });
    } catch (W) {
      v({ kind: "err", text: String(W) });
    } finally {
      m(!1);
    }
  }, E = async (k) => {
    if (k.preventDefault(), !(!p.trim() || !r)) {
      m(!0), v(null);
      try {
        await t.createTag(l, { name: p.trim(), target_rev: r, message: S.trim() || void 0 }), h(""), w(""), await T(), v({ kind: "ok", text: `Created immutable tag ${p.trim()}.` });
      } catch (W) {
        v({ kind: "err", text: String(W) });
      } finally {
        m(!1);
      }
    }
  }, B = async (k) => {
    m(!0), v(null);
    try {
      await t.deleteTag(l, k), await T(), v({ kind: "ok", text: `Deleted tag ${k}.` });
    } catch (W) {
      v({ kind: "err", text: String(W) });
    } finally {
      m(!1);
    }
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsxs("button", { type: "button", className: `dp-btn ${e === "branches" ? "dp-btn-primary" : ""}`, onClick: () => o("branches"), children: [i.jsx(Kp, { size: 13 }), " Branches (", n.length, ")"] }), i.jsxs("button", { type: "button", className: `dp-btn ${e === "tags" ? "dp-btn-primary" : ""}`, onClick: () => o("tags"), children: [i.jsx(lg, { size: 13 }), " Tags (", d.length, ")"] })] }), g && i.jsx("div", { className: `dp-banner ${g.kind === "ok" ? "dp-banner-ok" : "dp-banner-err"}`, children: g.text }), e === "branches" ? i.jsxs(i.Fragment, { children: [i.jsx("form", { onSubmit: (k) => void z(k), className: "dp-panel", style: { padding: 10 }, children: i.jsxs("div", { className: "dp-row", children: [i.jsx("input", { type: "text", className: "dp-input", style: { flex: "1 1 200px" }, placeholder: "New branch name (e.g. feat/asset-diff)", value: p, onChange: (k) => h(k.target.value), required: !0 }), i.jsx("select", { className: "dp-select dp-mono", value: r, onChange: (k) => y(k.target.value), "aria-label": "Source revision", children: n.map((k) => i.jsxs("option", { value: k.tip, children: ["from ", k.name, " (", Ee(k.tip), ")"] }, k.branch_id)) }), i.jsxs("button", { type: "submit", className: "dp-btn dp-btn-primary", disabled: x, children: [i.jsx(_a, { size: 12 }), " Create branch"] })] }) }), i.jsx("div", { className: "dp-panel", children: i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Branch" }), i.jsx("th", { children: "Tip" }), i.jsx("th", { children: "Protection" }), i.jsx("th", { children: "Actions" })] }) }), i.jsx("tbody", { children: n.map((k) => i.jsxs("tr", { children: [i.jsxs("td", { children: [i.jsx("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { padding: 0 }, onClick: () => c(k.tip), children: k.name }), k.name === a && i.jsx("span", { className: "dp-badge dp-badge-accent", style: { marginLeft: 6 }, children: "default" })] }), i.jsx("td", { className: "dp-mono dp-muted", children: Ee(k.tip) }), i.jsx("td", { children: k.protected ? i.jsxs("span", { className: "dp-badge dp-badge-ok", children: [i.jsx(tg, { size: 11 }), " Protected"] }) : i.jsx("span", { className: "dp-muted", children: "—" }) }), i.jsx("td", { children: i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [_ && _.branch_id !== k.branch_id && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => u(_.branch_id, k.branch_id), children: [i.jsx(Td, { size: 11 }), " Compare"] }), !k.protected && k.name !== a && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-danger", disabled: x, onClick: () => void j(k), children: [i.jsx(Pi, { size: 11 }), " Delete"] })] }) })] }, k.branch_id)) })] }) }) })] }) : i.jsxs(i.Fragment, { children: [i.jsxs("form", { onSubmit: (k) => void E(k), className: "dp-panel", style: { padding: 10, display: "flex", flexDirection: "column", gap: 8 }, children: [i.jsxs("div", { className: "dp-row", children: [i.jsx("input", { type: "text", className: "dp-input dp-mono", style: { flex: "1 1 180px" }, placeholder: "Tag name (e.g. v1.0.0-r1)", value: p, onChange: (k) => h(k.target.value), required: !0 }), i.jsx("select", { className: "dp-select dp-mono", value: r, onChange: (k) => y(k.target.value), "aria-label": "Target revision", children: n.map((k) => i.jsxs("option", { value: k.tip, children: [k.name, " (", Ee(k.tip), ")"] }, k.branch_id)) }), i.jsxs("button", { type: "submit", className: "dp-btn dp-btn-primary", disabled: x, children: [i.jsx(_a, { size: 12 }), " Create tag"] })] }), i.jsx("input", { type: "text", className: "dp-input", placeholder: "Annotation message (optional)", value: S, onChange: (k) => w(k.target.value) })] }), i.jsx("div", { className: "dp-panel", children: i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Tag" }), i.jsx("th", { children: "Revision" }), i.jsx("th", { children: "Message" }), i.jsx("th", { children: "Created" }), i.jsx("th", { children: "Action" })] }) }), i.jsx("tbody", { children: d.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 5, className: "dp-muted", children: "No tags yet." }) }) : d.map((k) => i.jsxs("tr", { children: [i.jsx("td", { className: "dp-mono", children: i.jsx("strong", { children: k.name }) }), i.jsx("td", { children: i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs dp-mono", onClick: () => c(k.target_rev), children: Ee(k.target_rev) }) }), i.jsx("td", { className: "dp-muted", children: k.message || "—" }), i.jsx("td", { className: "dp-muted", children: dt(k.created_at) }), i.jsx("td", { children: i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-danger", disabled: x, onClick: () => void B(k.name), children: [i.jsx(Pi, { size: 11 }), " Delete"] }) })] }, k.name)) })] }) }) })] })] });
}
function yx({ client: e, repoId: t, selectedReleaseId: l }) {
  const [n, a] = b.useState([]), [s, c] = b.useState([]), [u, o] = b.useState(!1), [d, f] = b.useState(""), [p, h] = b.useState(""), [r, y] = b.useState(""), [S, w] = b.useState(!1), [x, m] = b.useState(""), [g, v] = b.useState(null), _ = b.useCallback(async () => {
    try {
      const [j, E] = await Promise.all([
        e.listReleases(t).catch(() => ({ repo_id: t, releases: [] })),
        e.listTags(t).catch(() => ({ repo_id: t, tags: [] }))
      ]);
      a(j.releases), c(E.tags), !d && E.tags[0] && f(E.tags[0].name);
    } catch (j) {
      v({ kind: "err", text: String(j) });
    }
  }, [e, t, d]);
  b.useEffect(() => {
    _();
  }, [_]);
  const T = async (j) => {
    if (j.preventDefault(), !(!d || !p.trim())) {
      v(null);
      try {
        await e.createRelease(t, {
          tag_name: d,
          title: p.trim(),
          notes: r.trim() || void 0,
          prerelease: S,
          gate_run_id: x.trim() || void 0
        }), o(!1), h(""), y(""), m(""), v({ kind: "ok", text: `Published release for tag ${d}.` }), await _();
      } catch (E) {
        v({ kind: "err", text: String(E) });
      }
    }
  }, z = l ? n.filter((j) => j.release_id === l) : n;
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Releases" }), i.jsx("span", { className: "dp-badge dp-mono", children: n.length })] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-primary", onClick: () => o((j) => !j), children: [i.jsx(_a, { size: 13 }), " Draft release"] })] }), g && i.jsx("div", { className: `dp-banner ${g.kind === "ok" ? "dp-banner-ok" : "dp-banner-err"}`, children: g.text }), u && i.jsxs("form", { onSubmit: (j) => void T(j), className: "dp-panel", style: { padding: 12, display: "flex", flexDirection: "column", gap: 8 }, children: [i.jsx("strong", { children: "Publish Release" }), i.jsxs("div", { className: "dp-row", children: [i.jsxs("select", { className: "dp-select dp-mono", value: d, onChange: (j) => f(j.target.value), "aria-label": "Tag name", required: !0, children: [i.jsx("option", { value: "", children: "Select tag..." }), s.map((j) => i.jsx("option", { value: j.name, children: j.name }, j.name))] }), i.jsx("input", { type: "text", className: "dp-input", style: { flex: "1 1 240px" }, placeholder: "Release title (e.g. R1 Early Access)", value: p, onChange: (j) => h(j.target.value), required: !0 }), i.jsx("input", { type: "text", className: "dp-input dp-mono", placeholder: "Gate Run ID (optional)", value: x, onChange: (j) => m(j.target.value) }), i.jsxs("label", { className: "dp-row", style: { gap: 4, fontSize: 12 }, children: [i.jsx("input", { type: "checkbox", checked: S, onChange: (j) => w(j.target.checked) }), "Pre-release"] })] }), i.jsx("textarea", { className: "dp-textarea", placeholder: "Release notes (GFM Markdown)...", value: r, onChange: (j) => y(j.target.value) }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: [i.jsx("button", { type: "button", className: "dp-btn", onClick: () => o(!1), children: "Cancel" }), i.jsx("button", { type: "submit", className: "dp-btn dp-btn-primary", children: "Publish release" })] })] }), z.length === 0 ? i.jsx("div", { className: "dp-panel dp-panel-body dp-muted", children: "No releases published yet. Create an annotated tag first, then attach a release." }) : z.map((j) => i.jsxs("div", { className: "dp-panel", children: [i.jsxs("div", { className: "dp-panel-header", children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx(Pp, { size: 14, style: { color: "var(--dp-accent)" } }), i.jsx("strong", { children: j.title }), i.jsxs("span", { className: "dp-badge dp-mono", children: [i.jsx(lg, { size: 11 }), " ", j.tag_name] }), j.prerelease && i.jsx("span", { className: "dp-badge dp-badge-warn", children: "Pre-release" }), j.gate_run_id && i.jsxs("span", { className: "dp-badge dp-badge-ok dp-mono", children: ["Gate: ", j.gate_run_id] })] }), i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx("span", { className: "dp-muted", style: { fontSize: 11.5 }, children: dt(j.created_at) }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-danger", onClick: () => void e.deleteRelease(t, j.release_id).then(_), children: [i.jsx(Pi, { size: 11 }), " Delete"] })] })] }), i.jsxs("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 10 }, children: [j.notes ? i.jsx(za, { markdown: j.notes }) : i.jsx("span", { className: "dp-muted", children: "No release notes." }), j.assets && j.assets.length > 0 && i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, children: [i.jsxs("div", { className: "dp-rail-title", style: { marginBottom: 4 }, children: ["Assets (", j.assets.length, ")"] }), j.assets.map((E) => i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", padding: "4px 0", borderTop: "1px solid var(--dp-border)" }, children: [i.jsx("span", { className: "dp-mono", children: E.name }), i.jsx("span", { className: "dp-mono dp-muted", children: Le(E.size_bytes) })] }, E.name))] })] })] }, j.release_id))] });
}
function Ef({ client: e, workspaceId: t, repoId: l, initialQuery: n, onUpdateQuery: a, onOpenHit: s }) {
  const [c, u] = b.useState(n), [o, d] = b.useState(""), [f, p] = b.useState(""), [h, r] = b.useState(null), [y, S] = b.useState(!1), [w, x] = b.useState(null);
  b.useEffect(() => {
    u(n);
  }, [n]), b.useEffect(() => {
    const g = n.trim();
    if (!g) {
      r(null);
      return;
    }
    let v = !1;
    return S(!0), x(null), (l ? e.searchRepo(l, { q: g, path: o || void 0, ext: f || void 0, limit: 100 }) : e.searchWorkspace(t, { q: g, limit: 100 })).then((T) => {
      v || r(T);
    }).catch((T) => {
      v || x(String(T));
    }).finally(() => {
      v || S(!1);
    }), () => {
      v = !0;
    };
  }, [e, t, l, n, o, f]);
  const m = (g) => {
    g.preventDefault(), a(c.trim());
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [i.jsx("form", { onSubmit: m, className: "dp-panel", style: { padding: 10 }, children: i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx(ka, { size: 14, className: "dp-muted" }), i.jsx("input", { type: "search", className: "dp-input dp-mono", style: { flex: "2 1 280px" }, placeholder: l ? "Search code, symbols, regex (/re/), or .uasset metadata..." : "Search across authorized workspace repositories...", value: c, onChange: (g) => u(g.target.value), "data-testid": "search-query-input" }), l && i.jsxs(i.Fragment, { children: [i.jsx("input", { type: "text", className: "dp-input dp-mono", style: { flex: "1 1 140px" }, placeholder: "path: (e.g. src/)", value: o, onChange: (g) => d(g.target.value) }), i.jsx("input", { type: "text", className: "dp-input dp-mono", style: { width: 90 }, placeholder: "ext: rs", value: f, onChange: (g) => p(g.target.value) })] }), i.jsx("button", { type: "submit", className: "dp-btn dp-btn-primary", "data-testid": "search-submit-btn", children: "Search" })] }) }), w && i.jsx("div", { className: "dp-banner dp-banner-err", children: w }), h && h.index_status === "building" && i.jsx("div", { className: "dp-banner dp-banner-warn", children: "Search index is warming incrementally in the background — partial results shown. Re-run in a moment for full coverage." }), y ? i.jsx("div", { className: "dp-panel dp-panel-body dp-muted", children: "Searching index..." }) : h ? i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [i.jsxs("span", { children: [i.jsx("strong", { children: h.total }), " result", h.total === 1 ? "" : "s", " for ", i.jsxs("span", { className: "dp-mono", children: ['"', h.query, '"'] })] }), i.jsxs("span", { className: "dp-muted dp-mono", children: [h.took_ms, " ms · index: ", h.index_status] })] }), h.hits.length === 0 ? i.jsx("div", { className: "dp-panel dp-panel-body dp-muted", children: "No matching code, symbols, or assets found." }) : h.hits.map((g, v) => i.jsxs("div", { className: "dp-panel", children: [i.jsxs("div", { className: "dp-panel-header", style: { padding: "6px 10px" }, children: [i.jsxs("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { display: "inline-flex", alignItems: "center", gap: 6, padding: 0, maxWidth: "none" }, onClick: () => s(g), children: [i.jsx(_c, { size: 13, style: { color: "var(--dp-accent)" } }), g.repo_name ? `${g.repo_name} / ` : "", g.path, g.line ? `:${g.line}` : ""] }), i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [i.jsx("span", { className: "dp-badge", children: g.kind }), g.symbol && i.jsx("span", { className: "dp-badge dp-badge-accent dp-mono", children: g.symbol }), g.asset_class && i.jsx("span", { className: "dp-badge dp-badge-ok", children: g.asset_class })] })] }), g.snippet && i.jsx("pre", { className: "dp-mono", style: { margin: 0, padding: "8px 10px", background: "var(--dp-well)", overflowX: "auto", fontSize: 12 }, children: g.snippet })] }, `${g.repo_id}:${g.path}:${g.line ?? v}`))] }) : i.jsxs("div", { className: "dp-panel dp-panel-body dp-muted", children: ["Enter a query above. Supports literal tokens, ", i.jsx("span", { className: "dp-mono", children: "/regex/" }), ", symbol definitions, and Unreal ", i.jsx("span", { className: "dp-mono", children: ".uasset" }), " dependency names."] })] });
}
const ai = ["#58b7ff", "#46d18a", "#ffa657", "#d2a8ff", "#ff8e86", "#79c0ff", "#9aa1b0"];
function lc({ slices: e, title: t }) {
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [i.jsx("div", { className: "dp-rail-title", children: t }), e.length === 0 ? i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "No composition data yet." }) : i.jsxs(i.Fragment, { children: [i.jsx("div", { className: "dp-sparkbar", role: "img", "aria-label": t, children: e.map((l, n) => i.jsx("div", { style: {
    width: `${Math.max(1, l.pct)}%`,
    background: l.color || ai[n % ai.length]
  }, title: `${l.name}: ${l.pct.toFixed(1)}% (${Le(l.bytes)})` }, l.name)) }), i.jsx("div", { className: "dp-row", style: { gap: 8, fontSize: 11.5 }, children: e.slice(0, 6).map((l, n) => i.jsxs("span", { className: "dp-row", style: { gap: 4 }, children: [i.jsx("span", { style: {
    width: 8,
    height: 8,
    borderRadius: 1,
    background: l.color || ai[n % ai.length]
  } }), i.jsx("span", { children: l.name }), i.jsxs("span", { className: "dp-muted dp-mono", children: [l.pct.toFixed(1), "%"] })] }, l.name)) })] })] });
}
function Mf({ client: e, workspaceId: t, repoId: l, window: n, onWindowChange: a, onOpenRepo: s }) {
  const [c, u] = b.useState(null), [o, d] = b.useState(null), [f, p] = b.useState(!0), [h, r] = b.useState(null);
  return b.useEffect(() => {
    let y = !1;
    return p(!0), r(null), (l ? e.getRepoInsights(l, n) : e.getWorkspaceInsights(t, n)).then((w) => {
      y || (l ? u(w) : d(w));
    }).catch((w) => {
      y || r(String(w));
    }).finally(() => {
      y || p(!1);
    }), () => {
      y = !0;
    };
  }, [e, t, l, n]), i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "insights-view", children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: l ? "Repository Insights" : "Workspace Insights" }), i.jsx("div", { className: "dp-row", style: { gap: 4 }, children: ["7d", "30d", "90d"].map((y) => i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${n === y ? "dp-btn-primary" : ""}`, onClick: () => a(y), children: y }, y)) })] }), h && i.jsx("div", { className: "dp-banner dp-banner-err", children: h }), f ? i.jsx("div", { className: "dp-panel dp-panel-body dp-muted", children: "Computing storage, pulse, and review telemetry..." }) : l && c ? i.jsxs(i.Fragment, { children: [i.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 10 }, children: [i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsx("div", { className: "dp-rail-title", children: "Logical Size / Files" }), i.jsx("div", { className: "dp-mono", style: { fontSize: 16, fontWeight: 700, marginTop: 4 }, children: Le(c.logical_bytes) }), i.jsxs("div", { className: "dp-muted dp-mono", style: { fontSize: 11.5 }, children: [c.file_count.toLocaleString(), " files"] })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsx("div", { className: "dp-rail-title", children: "R2 Deduplicated Chunks" }), i.jsx("div", { className: "dp-mono", style: { fontSize: 16, fontWeight: 700, marginTop: 4 }, children: c.dedup_chunk_count.toLocaleString() }), i.jsxs("div", { className: "dp-muted dp-mono", style: { fontSize: 11.5 }, children: ["DO SQLite: ", c.do_sqlite_pct.toFixed(2), "% of 10 GB"] })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsx("div", { className: "dp-rail-title", children: "Review Latency (p50 / p95)" }), i.jsxs("div", { className: "dp-mono", style: { fontSize: 16, fontWeight: 700, marginTop: 4 }, children: [jo(c.review_latency_p50_ms), " / ", jo(c.review_latency_p95_ms)] }), i.jsxs("div", { className: "dp-muted", style: { fontSize: 11.5 }, children: [c.open_reviews, " open · ", c.merged_reviews, " merged"] })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsx("div", { className: "dp-rail-title", children: "Exclusive Locks" }), i.jsx("div", { className: "dp-mono", style: { fontSize: 16, fontWeight: 700, marginTop: 4 }, children: c.active_locks }), i.jsxs("div", { className: c.stale_locks.length > 0 ? "dp-badge dp-badge-warn" : "dp-muted", style: { fontSize: 11.5 }, children: [c.stale_locks.length, " stale (> 24h)"] })] })] }), i.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 10 }, children: [i.jsx("div", { className: "dp-panel", style: { padding: 12 }, children: i.jsx(lc, { slices: c.languages, title: "Language Composition" }) }), i.jsx("div", { className: "dp-panel", style: { padding: 12 }, children: i.jsx(lc, { slices: c.assets, title: "Asset Type Breakdown" }) })] }), i.jsxs("div", { className: "dp-panel", children: [i.jsxs("div", { className: "dp-panel-header", children: ["Activity Pulse (", n, ")"] }), i.jsx("div", { className: "dp-panel-body", children: c.pulse.length === 0 ? i.jsx("div", { className: "dp-muted", children: "No push/review events in this window." }) : i.jsx("div", { style: { display: "flex", alignItems: "flex-end", gap: 4, height: 110, paddingTop: 12 }, children: (() => {
    const y = Math.max(1, ...c.pulse.map((S) => S.pushes + S.reviews_merged + S.reviews_opened));
    return c.pulse.map((S) => {
      const w = S.pushes + S.reviews_merged + S.reviews_opened, x = Math.max(4, Math.round(w / y * 90));
      return i.jsx("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }, title: `${S.day}: ${S.pushes} pushes, ${S.reviews_opened} reviews opened, ${S.reviews_merged} merged`, children: i.jsx("div", { style: { width: "100%", maxWidth: 20, height: x, background: "var(--dp-accent)", borderRadius: 1 } }) }, S.day);
    });
  })() }) })] }), i.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }, children: [i.jsxs("div", { className: "dp-panel", children: [i.jsx("div", { className: "dp-panel-header", children: "Top Contributors" }), i.jsx("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 6 }, children: c.top_contributors.length === 0 ? i.jsx("span", { className: "dp-muted", children: "No recorded activity." }) : c.top_contributors.map((y) => i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsx("span", { className: "dp-mono", children: y.actor }), i.jsxs("span", { className: "dp-badge dp-mono", children: [y.events, " events"] })] }, y.actor)) })] }), i.jsxs("div", { className: "dp-panel", children: [i.jsx("div", { className: "dp-panel-header", children: i.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(dl, { size: 13, style: { color: "var(--dp-warn)" } }), " Stale Locks (> 24h)"] }) }), i.jsx("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 6 }, children: c.stale_locks.length === 0 ? i.jsx("span", { className: "dp-muted", children: "Zero stale locks." }) : c.stale_locks.map((y) => i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [i.jsx("span", { className: "dp-mono", children: y.path }), i.jsxs("span", { className: "dp-muted", children: [qt(y.owner), " · ", dt(y.locked_at)] })] }, y.path)) })] }), i.jsxs("div", { className: "dp-panel", children: [i.jsx("div", { className: "dp-panel-header", children: i.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [i.jsx(wa, { size: 13 }), " Tricorder Rule Noise"] }) }), i.jsx("div", { className: "dp-panel-body", style: { display: "flex", flexDirection: "column", gap: 6 }, children: c.rule_noise.length === 0 ? i.jsx("span", { className: "dp-muted", children: "No annotation feedback recorded yet." }) : c.rule_noise.map((y) => i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [i.jsx("span", { className: "dp-mono", children: y.rule_id }), i.jsxs("span", { className: `dp-badge ${y.noise_pct >= 25 ? "dp-badge-warn" : "dp-badge-ok"}`, children: [y.noise_pct.toFixed(0), "% noise (", y.please_fix, " fix / ", y.not_useful, " noisy)"] })] }, y.rule_id)) })] })] })] }) : o ? i.jsxs(i.Fragment, { children: [i.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }, children: [i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsxs("div", { className: "dp-rail-title", children: [i.jsx(Fp, { size: 11 }), " Workspace Logical Size"] }), i.jsx("div", { className: "dp-mono", style: { fontSize: 16, fontWeight: 700, marginTop: 4 }, children: Le(o.total_logical_bytes) }), i.jsxs("div", { className: "dp-muted", children: [o.repo_count, " repositories"] })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsxs("div", { className: "dp-rail-title", children: [i.jsx(Oy, { size: 11 }), " Deduplicated Chunks / DO"] }), i.jsx("div", { className: "dp-mono", style: { fontSize: 16, fontWeight: 700, marginTop: 4 }, children: o.dedup_chunk_count.toLocaleString() }), i.jsxs("div", { className: `dp-mono ${o.do_sqlite_pct >= 50 ? "dp-badge dp-badge-warn" : "dp-muted"}`, style: { fontSize: 11.5 }, children: ["DO SQLite: ", o.do_sqlite_pct.toFixed(2), "%"] })] }), i.jsxs("div", { className: "dp-panel", style: { padding: 10 }, children: [i.jsx("div", { className: "dp-rail-title", children: "Open Reviews / Locks" }), i.jsxs("div", { className: "dp-mono", style: { fontSize: 16, fontWeight: 700, marginTop: 4 }, children: [o.open_reviews, " / ", o.active_locks] }), i.jsxs("div", { className: "dp-muted", children: [o.stale_lock_count, " stale locks"] })] })] }), i.jsxs("div", { className: "dp-panel", children: [i.jsx("div", { className: "dp-panel-header", children: "Repositories Breakdown" }), i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Repository" }), i.jsx("th", { children: "Files" }), i.jsx("th", { children: "Logical Size" }), i.jsx("th", { children: "Open Reviews" }), i.jsx("th", { children: "Active Locks" })] }) }), i.jsx("tbody", { children: o.repos.map((y) => i.jsxs("tr", { style: { cursor: "pointer" }, onClick: () => s?.(y.repo_id), children: [i.jsx("td", { children: i.jsx("strong", { children: y.name }) }), i.jsx("td", { className: "dp-mono", children: y.file_count.toLocaleString() }), i.jsx("td", { className: "dp-mono", children: Le(y.logical_bytes) }), i.jsx("td", { className: "dp-mono", children: y.open_reviews }), i.jsx("td", { className: "dp-mono", children: y.active_locks })] }, y.repo_id)) })] }) })] })] }) : null] });
}
function xx({ client: e, repoId: t }) {
  const [l, n] = b.useState([]), [a, s] = b.useState("main"), [c, u] = b.useState(1), [o, d] = b.useState(!0), [f, p] = b.useState(!0), [h, r] = b.useState(!0), [y, S] = b.useState(!0), [w, x] = b.useState("**/*.uasset, **/*.umap"), [m, g] = b.useState(!1), [v, _] = b.useState(null), T = b.useCallback(async () => {
    try {
      const j = await e.listRulesets(t);
      n(j.rulesets);
    } catch (j) {
      _({ kind: "err", text: String(j) });
    }
  }, [e, t]);
  b.useEffect(() => {
    T();
  }, [T]);
  const z = async (j) => {
    if (j.preventDefault(), !!a.trim()) {
      g(!0), _(null);
      try {
        const E = w.split(/[,\r\n]+/).map((B) => B.trim()).filter(Boolean);
        await e.createRuleset(t, {
          pattern: a.trim(),
          require_approvals: Math.max(0, Number(c) || 0),
          require_codeowners: o,
          require_gate_checks: f,
          require_audit_pass: h,
          block_force_push: y,
          exclusive_lock_globs: E
        }), _({ kind: "ok", text: `Saved branch ruleset for "${a.trim()}".` }), await T();
      } catch (E) {
        _({ kind: "err", text: String(E) });
      } finally {
        g(!1);
      }
    }
  };
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "rulesets-view", children: [i.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [i.jsx(tg, { size: 15, style: { color: "var(--dp-accent)" } }), i.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Branch Protection Rulesets" })] }), i.jsx("div", { className: "dp-muted", style: { fontSize: 12 }, children: "Enforced fail-closed at both the REST API (review merge, branch delete) and the Lore gRPC `depot-server` push/delete hooks." }), v && i.jsx("div", { className: `dp-banner ${v.kind === "ok" ? "dp-banner-ok" : "dp-banner-err"}`, children: v.text }), i.jsxs("form", { onSubmit: (j) => void z(j), className: "dp-panel", style: { padding: 12, display: "flex", flexDirection: "column", gap: 10 }, children: [i.jsx("strong", { children: "Add Ruleset" }), i.jsxs("div", { className: "dp-row", children: [i.jsxs("label", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-muted", children: "Branch glob:" }), i.jsx("input", { type: "text", className: "dp-input dp-mono", value: a, onChange: (j) => s(j.target.value), required: !0, "data-testid": "ruleset-pattern-input" })] }), i.jsxs("label", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-muted", children: "Min approvals:" }), i.jsx("input", { type: "number", min: 0, max: 10, className: "dp-input dp-mono", style: { width: 64 }, value: c, onChange: (j) => u(Number(j.target.value)) })] })] }), i.jsxs("div", { className: "dp-row", style: { gap: 14 }, children: [i.jsxs("label", { className: "dp-row", style: { gap: 5 }, children: [i.jsx("input", { type: "checkbox", checked: y, onChange: (j) => S(j.target.checked) }), " Block force push"] }), i.jsxs("label", { className: "dp-row", style: { gap: 5 }, children: [i.jsx("input", { type: "checkbox", checked: o, onChange: (j) => d(j.target.checked) }), " Require CODEOWNERS"] }), i.jsxs("label", { className: "dp-row", style: { gap: 5 }, children: [i.jsx("input", { type: "checkbox", checked: f, onChange: (j) => p(j.target.checked) }), " Require Gate CI pass"] }), i.jsxs("label", { className: "dp-row", style: { gap: 5 }, children: [i.jsx("input", { type: "checkbox", checked: h, onChange: (j) => r(j.target.checked) }), " Require Audit pass"] })] }), i.jsxs("label", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "Exclusive lock globs (comma-separated, enforced on push):" }), i.jsx("input", { type: "text", className: "dp-input dp-mono", value: w, onChange: (j) => x(j.target.value) })] }), i.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: i.jsxs("button", { type: "submit", className: "dp-btn dp-btn-primary", disabled: m, "data-testid": "ruleset-save-btn", children: [i.jsx(_a, { size: 12 }), " Save ruleset"] }) })] }), i.jsxs("div", { className: "dp-panel", children: [i.jsxs("div", { className: "dp-panel-header", children: ["Active Rulesets (", l.length, ")"] }), i.jsx("div", { className: "dp-table-wrap", children: i.jsxs("table", { className: "dp-table", children: [i.jsx("thead", { children: i.jsxs("tr", { children: [i.jsx("th", { children: "Pattern" }), i.jsx("th", { children: "Approvals" }), i.jsx("th", { children: "Guards" }), i.jsx("th", { children: "Lock Globs" }), i.jsx("th", { children: "Action" })] }) }), i.jsx("tbody", { children: l.length === 0 ? i.jsx("tr", { children: i.jsx("td", { colSpan: 5, className: "dp-muted", children: "No rulesets configured yet." }) }) : l.map((j) => i.jsxs("tr", { children: [i.jsx("td", { className: "dp-mono", children: i.jsx("strong", { children: j.pattern }) }), i.jsx("td", { className: "dp-mono", children: j.require_approvals }), i.jsx("td", { children: i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [j.block_force_push && i.jsx("span", { className: "dp-badge dp-badge-ok", children: "no-force-push" }), j.require_codeowners && i.jsx("span", { className: "dp-badge dp-badge-accent", children: "CODEOWNERS" }), j.require_gate_checks && i.jsx("span", { className: "dp-badge", children: "Gate CI" }), j.require_audit_pass && i.jsx("span", { className: "dp-badge", children: "Audit" })] }) }), i.jsx("td", { className: "dp-mono dp-muted", style: { fontSize: 11.5 }, children: j.exclusive_lock_globs.length > 0 ? j.exclusive_lock_globs.join(", ") : "—" }), i.jsx("td", { children: i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-danger", onClick: () => void e.deleteRuleset(t, j.ruleset_id).then(T), children: [i.jsx(Pi, { size: 11 }), " Delete"] }) })] }, j.ruleset_id)) })] }) })] })] });
}
function bx({ mode: e, repo: t, insights: l, locks: n, latestCheck: a, blobPath: s, symbols: c = [], reviewDetail: u, linkedTasks: o = [], onJumpSymbolLine: d, onQuickLock: f, onQuickUnlock: p, onOpenExternal: h }) {
  if (e === "review" && u) {
    const r = u.participants ?? [], y = u.merge_blockers ?? [];
    return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "right-rail-review", children: [i.jsxs("div", { className: "dp-rail-section", children: [i.jsx("div", { className: "dp-rail-title", children: "Reviewers & CODEOWNERS" }), r.length === 0 ? i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "No reviewers assigned yet." }) : r.map((S) => i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [i.jsx("span", { className: "dp-mono", children: S.actor_id }), i.jsxs("span", { className: `dp-badge ${S.state === "approved" ? "dp-badge-ok" : S.state === "changes_requested" ? "dp-badge-err" : ""}`, children: [S.role === "codeowner" ? "OWNER · " : "", S.state] })] }, S.actor_id))] }), i.jsxs("div", { className: "dp-rail-section", children: [i.jsx("div", { className: "dp-rail-title", children: "Merge Gate Checklist" }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [i.jsx("span", { children: "Gate CI" }), i.jsx("span", { className: `dp-badge ${u.checks === "passed" ? "dp-badge-ok" : u.checks === "failed" ? "dp-badge-err" : ""}`, children: u.checks ?? "none" })] }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [i.jsx("span", { children: "Unresolved threads" }), i.jsx("span", { className: `dp-badge ${(u.unresolved_threads ?? 0) === 0 ? "dp-badge-ok" : "dp-badge-warn"}`, children: u.unresolved_threads ?? 0 })] }), y.length > 0 ? y.map((S) => i.jsxs("div", { className: "dp-row", style: { gap: 6, color: "var(--dp-warn)", fontSize: 11.5 }, children: [i.jsx(eg, { size: 12 }), " ", i.jsx("span", { children: S })] }, S)) : i.jsxs("div", { className: "dp-row", style: { gap: 6, color: "var(--dp-ok)", fontSize: 12 }, children: [i.jsx(Cd, { size: 13 }), " Ready to fast-forward merge"] })] }), i.jsxs("div", { className: "dp-rail-section", children: [i.jsx("div", { className: "dp-rail-title", children: "Linked XENO Tasks" }), o.length === 0 ? i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "Mention `T-123` in the review title or body to link tasks." }) : o.map((S) => i.jsxs("div", { className: "dp-panel", style: { padding: 8 }, "data-testid": `linked-task-${S.key}`, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsx("span", { className: "dp-badge dp-badge-accent dp-mono", children: S.key }), i.jsx("span", { className: "dp-badge", children: S.status })] }), i.jsx("div", { style: { fontSize: 12, marginTop: 4 }, children: S.title }), S.url && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-ghost", style: { marginTop: 4, paddingLeft: 0 }, onClick: () => h ? h(S.url) : window.open(S.url, "_blank", "noopener,noreferrer"), children: [i.jsx(Qp, { size: 11 }), " Open in XENO Tasks"] })] }, S.key))] })] });
  }
  if (e === "blob" && s) {
    const r = n.find((y) => y.path === s);
    return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "right-rail-blob", children: [i.jsxs("div", { className: "dp-rail-section", children: [i.jsx("div", { className: "dp-rail-title", children: "File Lock" }), r ? i.jsxs(i.Fragment, { children: [i.jsxs("div", { className: "dp-badge dp-badge-warn", children: [i.jsx(dl, { size: 11 }), " Locked by ", qt(r.owner)] }), p && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => p(s), children: [i.jsx(Wp, { size: 12 }), " Release lock"] })] }) : i.jsxs(i.Fragment, { children: [i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "Unlocked" }), f && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => f(s), children: [i.jsx(dl, { size: 12 }), " Lock file"] })] })] }), i.jsxs("div", { className: "dp-rail-section", children: [i.jsxs("div", { className: "dp-rail-title", children: ["Symbol Outline (", c.length, ")"] }), c.length === 0 ? i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "No symbols indexed for this file." }) : i.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 2, maxHeight: 360, overflowY: "auto" }, children: c.map((y) => i.jsxs("button", { type: "button", className: "dp-tree-row", style: { height: 24, paddingLeft: 4 }, onClick: () => d?.(y.line), children: [i.jsx("span", { className: "dp-badge dp-mono", style: { fontSize: 10 }, children: y.kind }), i.jsx("span", { className: "dp-mono", style: { fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", flex: 1 }, children: y.name }), i.jsxs("span", { className: "dp-muted dp-mono", style: { fontSize: 10.5 }, children: [":", y.line] })] }, `${y.line}:${y.name}`)) })] })] });
  }
  return i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "right-rail-repo", children: [i.jsxs("div", { className: "dp-rail-section", children: [i.jsx("div", { className: "dp-rail-title", children: "About" }), i.jsx("div", { style: { fontSize: 12.5 }, children: t?.description || "XENO Depot repository backed by Lore chunked storage." }), t && i.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [i.jsx("span", { className: "dp-badge dp-mono", children: t.default_branch || "main" }), t.size_bytes !== void 0 && i.jsx("span", { className: "dp-badge dp-mono", children: Le(t.size_bytes) })] })] }), i.jsx("div", { className: "dp-rail-section", children: i.jsx(lc, { slices: l?.languages ?? [], title: "Languages" }) }), l && l.assets.length > 0 && i.jsx("div", { className: "dp-rail-section", children: i.jsx(lc, { slices: l.assets, title: "Assets" }) }), i.jsxs("div", { className: "dp-rail-section", children: [i.jsx("div", { className: "dp-rail-title", children: "Storage & Dedup" }), l ? i.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }, children: [i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsx("span", { className: "dp-muted", children: "Logical" }), i.jsxs("span", { className: "dp-mono", children: [Le(l.logical_bytes), " (", l.file_count.toLocaleString(), " files)"] })] }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsx("span", { className: "dp-muted", children: "R2 chunks" }), i.jsx("span", { className: "dp-mono", children: l.dedup_chunk_count.toLocaleString() })] }), i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [i.jsx("span", { className: "dp-muted", children: "DO SQLite" }), i.jsxs("span", { className: "dp-mono", children: [l.do_sqlite_pct.toFixed(2), "%"] })] })] }) : i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "Telemetry loads automatically." })] }), i.jsxs("div", { className: "dp-rail-section", children: [i.jsx("div", { className: "dp-rail-title", children: "Latest Gate CI" }), a ? i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [i.jsx("span", { className: "dp-mono", children: a.run_id.slice(0, 12) }), i.jsx("span", { className: `dp-badge ${a.status === "passed" ? "dp-badge-ok" : a.status === "failed" ? "dp-badge-err" : "dp-badge-warn"}`, children: a.status })] }) : i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "No checks on current tip." })] }), i.jsxs("div", { className: "dp-rail-section", children: [i.jsxs("div", { className: "dp-rail-title", children: ["Active Locks (", n.length, ")"] }), n.length === 0 ? i.jsx("span", { className: "dp-muted", style: { fontSize: 12 }, children: "No active file locks." }) : n.slice(0, 5).map((r) => i.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 11.5 }, children: [i.jsx("span", { className: "dp-mono", style: { overflow: "hidden", textOverflow: "ellipsis" }, children: r.path }), i.jsx("span", { className: "dp-muted", children: qt(r.owner) })] }, r.path))] })] });
}
function Sx(e) {
  if (!e)
    return !1;
  const t = e.tagName.toLowerCase();
  return t === "input" || t === "textarea" || t === "select" ? !0 : !!e.isContentEditable;
}
function jx({ host: e }) {
  const [t, l] = b.useState(() => e.getRoute()), [n, a] = b.useState(() => e.theme()), [s, c] = b.useState(() => typeof window > "u" ? !0 : window.innerWidth > 860), [u, o] = b.useState(() => typeof window > "u" ? !0 : window.innerWidth > 1280), [d, f] = b.useState(!1), [p, h] = b.useState(!1), [r, y] = b.useState(!1), [S, w] = b.useState(!1), [x, m] = b.useState(null), [g, v] = b.useState(null), [_, T] = b.useState([]), [z, j] = b.useState(!1), [E, B] = b.useState(null), [k, W] = b.useState("all"), [Q, te] = b.useState(null), [M, C] = b.useState([]), [D, U] = b.useState([]), [V, $] = b.useState(0), [ie, ae] = b.useState(null), [G, F] = b.useState(null), [ke, Me] = b.useState([]), [Z, de] = b.useState(null), [J, De] = b.useState([]);
  b.useEffect(() => {
    const N = e.onRouteChange((re) => l(re)), L = e.onThemeChange((re) => a(re));
    return () => {
      N(), L(), sg();
    };
  }, [e]);
  const O = b.useMemo(() => Hp(t, e.defaultWorkspaceId), [t, e.defaultWorkspaceId]), Oe = O.ws, Y = "repoId" in O ? O.repoId : void 0, q = b.useMemo(() => qp(Oe, Y), [Oe, Y]), Ge = b.useCallback((N, L) => {
    v({ kind: N, text: L });
  }, []), Jt = b.useCallback(async () => {
    j(!0), B(null);
    try {
      const N = await e.client.listRepos(Oe, { limit: 200 });
      T(N.repos);
    } catch (N) {
      B(String(N));
    } finally {
      j(!1);
    }
  }, [e.client, Oe]);
  b.useEffect(() => {
    Jt();
  }, [Jt]);
  const we = b.useCallback(async (N) => {
    try {
      const [L, re, Ft, Rd] = await Promise.all([
        e.client.getRepo(N),
        e.client.listBranches(N).catch(() => ({ repo_id: N, branches: [] })),
        e.client.listLocks(N).catch(() => ({ repo_id: N, locks: [] })),
        e.client.listReviews(N, "open").catch(() => ({ reviews: [] }))
      ]);
      te(L), C(re.branches), U(Ft.locks), $(Rd.reviews.length);
      const hl = re.branches.find((Wt) => Wt.name === (L.default_branch || "main")) ?? re.branches[0];
      hl?.tip ? e.client.listChecks(N, hl.tip).then((Wt) => ae(Wt.runs[0] ?? null)).catch(() => ae(null)) : ae(null), e.client.getRepoInsights(N, "30d").then((Wt) => F(Wt)).catch(() => F(null));
    } catch (L) {
      Ge("err", String(L));
    }
  }, [e.client, Ge]);
  b.useEffect(() => {
    if (!Y) {
      te(null), C([]), U([]), F(null), ae(null);
      return;
    }
    we(Y);
  }, [Y, we]);
  const ze = b.useMemo(() => {
    if (M.length === 0)
      return null;
    if (O.kind === "tree" || O.kind === "blob") {
      const N = M.find((L) => L.tip === O.rev);
      if (N)
        return N;
    }
    return M.find((N) => N.name === (Q?.default_branch || "main")) ?? M[0];
  }, [M, O, Q]), ne = b.useMemo(() => O.kind === "tree" || O.kind === "blob" || O.kind === "rev-detail" || O.kind === "checks" ? O.rev : ze?.tip ?? "", [O, ze]), xt = b.useCallback(() => {
    if (!Y || !ne)
      return;
    const N = O.kind === "blob" ? q.blob(ne, O.path, O.lineStart, O.lineEnd) : O.kind === "tree" ? q.tree(ne, O.path) : q.tree(ne, "");
    e.navigate(N, { replace: !0 });
    const L = typeof window < "u" && e.kind === "web" ? `${window.location.origin}${N}` : N;
    navigator.clipboard?.writeText(L).catch(() => {
    }), Ge("ok", `Canonical permalink locked & copied (${Ee(ne)})`);
  }, [Y, ne, O, q, e, Ge]), Gt = b.useCallback(() => {
    const N = ["dark", "light", "high-contrast"], L = N[(N.indexOf(n) + 1) % N.length];
    a(L), e.setTheme?.(L);
  }, [n, e]);
  b.useEffect(() => {
    const N = (L) => {
      if ((L.metaKey || L.ctrlKey) && L.key.toLowerCase() === "k") {
        L.preventDefault(), L.stopPropagation(), f((re) => !re), h(!1), y(!1);
        return;
      }
      if (!(L.metaKey || L.ctrlKey || L.altKey) && !Sx(document.activeElement)) {
        if (L.key === "Escape") {
          f(!1), h(!1), y(!1);
          return;
        }
        if (L.key === "?") {
          L.preventDefault(), L.stopPropagation(), y((re) => !re);
          return;
        }
        if (L.key === "[") {
          L.preventDefault(), c((re) => !re);
          return;
        }
        if (L.key === "]") {
          L.preventDefault(), o((re) => !re);
          return;
        }
        if (L.key === "t" && Y && ne) {
          L.preventDefault(), h(!0);
          return;
        }
        if (L.key === "/") {
          L.preventDefault(), e.navigate(Y ? q.search("") : q.wsSearch(""));
          return;
        }
        if (L.key === "y" && Y && ne) {
          L.preventDefault(), xt();
          return;
        }
        if (L.key === "b" && O.kind === "blob") {
          L.preventDefault(), w((re) => !re);
          return;
        }
        if (L.key === "n") {
          m({ dir: "next", nonce: Date.now() });
          return;
        }
        L.key === "p" && m({ dir: "prev", nonce: Date.now() });
      }
    };
    return window.addEventListener("keydown", N, !0), () => window.removeEventListener("keydown", N, !0);
  }, [Y, ne, O.kind, e, q, xt]);
  const Ls = b.useMemo(() => {
    const N = [
      { id: "go-repos", section: "Navigate", label: "All Repositories", run: () => e.navigate(q.repos()) },
      { id: "go-ws-search", section: "Navigate", label: "Workspace Code & Asset Search", shortcut: "/", run: () => e.navigate(q.wsSearch("")) },
      { id: "go-ws-insights", section: "Navigate", label: "Workspace Insights & Storage Telemetry", run: () => e.navigate(q.wsInsights()) },
      { id: "toggle-left", section: "View", label: "Toggle Left File Tree Rail", shortcut: "[", run: () => c((L) => !L) },
      { id: "toggle-right", section: "View", label: "Toggle Right Inspector Rail", shortcut: "]", run: () => o((L) => !L) },
      { id: "cycle-theme", section: "Theme", label: `Switch Theme (current: ${n})`, run: Gt },
      { id: "show-keys", section: "Help", label: "Keyboard Shortcuts Reference", shortcut: "?", run: () => y(!0) }
    ];
    if (Y) {
      N.push({ id: "find-file", section: "Repo", label: "Fuzzy File Finder", shortcut: "t", run: () => h(!0) }, { id: "repo-code", section: "Repo", label: "Code & File Tree", run: () => e.navigate(q.repoHome()) }, { id: "repo-revs", section: "Repo", label: "Revisions History", run: () => e.navigate(q.revs()) }, { id: "repo-reviews", section: "Repo", label: "Reviews", run: () => e.navigate(q.reviews()) }, { id: "repo-locks", section: "Repo", label: "Exclusive Locks", run: () => e.navigate(q.locks()) }, { id: "repo-branches", section: "Repo", label: "Branches & Tags", run: () => e.navigate(q.branches()) }, { id: "repo-releases", section: "Repo", label: "Releases", run: () => e.navigate(q.releases()) }, { id: "repo-insights", section: "Repo", label: "Repository Insights", run: () => e.navigate(q.insights()) }, { id: "repo-rulesets", section: "Repo", label: "Branch Protection Rulesets", run: () => e.navigate(q.rulesets()) });
      for (const L of M)
        N.push({
          id: `branch-${L.branch_id}`,
          section: "Branch",
          label: L.name,
          detail: Ee(L.tip),
          run: () => e.navigate(q.tree(L.tip, ""))
        });
    }
    for (const L of _)
      N.push({
        id: `repo-${L.repo_id}`,
        section: "Repository",
        label: L.name,
        detail: L.default_branch,
        run: () => e.navigate(q.repoHome(L.repo_id))
      });
    return N;
  }, [e, q, n, Gt, Y, M, _]), R = b.useMemo(() => O.kind === "repo-home" || O.kind === "tree" || O.kind === "blob" ? "files" : O.kind === "revs" || O.kind === "rev-detail" ? "history" : O.kind === "reviews" || O.kind === "review-detail" ? "reviews" : O.kind === "locks" ? "locks" : O.kind === "checks" ? "checks" : O.kind === "branches" || O.kind === "tags" || O.kind === "compare" ? "branches" : O.kind === "releases" ? "releases" : O.kind === "insights" ? "insights" : O.kind === "rulesets" ? "rulesets" : O.kind === "search" ? "search" : "files", [O.kind]), K = async (N) => {
    if (!Y)
      return;
    await e.client.acquireLocks(Y, [N]);
    const L = await e.client.listLocks(Y);
    U(L.locks), Ge("ok", `Locked ${N}`);
  }, H = async (N, L) => {
    if (!Y)
      return;
    await e.client.releaseLocks(Y, [N], { force: L });
    const re = await e.client.listLocks(Y);
    U(re.locks), Ge("ok", `Released lock on ${N}`);
  }, X = O.kind === "review-detail" ? "review" : O.kind === "blob" ? "blob" : "repo", ee = !!Y && !e.localModeActive;
  return i.jsxs("div", { className: "dp-root", "data-theme": n, "data-testid": "depot-shell", children: [i.jsxs("header", { className: "dp-topbar", children: [i.jsxs("div", { className: "dp-topbar-left", children: [i.jsx("button", { type: "button", className: "dp-btn dp-btn-ghost dp-btn-xs", "aria-label": "Toggle left rail", onClick: () => c((N) => !N), title: "Toggle Left Rail ([)", children: i.jsx(qy, { size: 14 }) }), i.jsx("button", { type: "button", className: "dp-brand", onClick: () => {
    e.onToggleLocalMode?.(!1), e.navigate(q.repos());
  }, children: "XENO DEPOT" }), Q && i.jsxs(i.Fragment, { children: [i.jsx("span", { className: "dp-crumb-sep", children: "/" }), i.jsx("button", { type: "button", className: "dp-crumb-btn", "data-testid": "active-repo-name", onClick: () => {
    e.onToggleLocalMode?.(!1), e.navigate(q.repoHome(Q.repo_id));
  }, children: Q.name }), M.length > 0 && i.jsx("select", { className: "dp-select dp-mono dp-hide-mobile", "aria-label": "Active branch", value: ze?.tip ?? "", onChange: (N) => {
    N.target.value && e.navigate(q.tree(N.target.value, ""));
  }, children: M.map((N) => i.jsxs("option", { value: N.tip, children: [N.name, N.protected ? " (protected)" : ""] }, N.branch_id)) })] })] }), i.jsxs("div", { className: "dp-topbar-right", children: [e.localPanelSlot && i.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [i.jsx("button", { type: "button", className: `dp-btn dp-btn-xs ${e.localModeActive ? "" : "dp-btn-primary"}`, "data-testid": "mode-cloud", onClick: () => e.onToggleLocalMode?.(!1), children: "Cloud" }), i.jsxs("button", { type: "button", className: `dp-btn dp-btn-xs ${e.localModeActive ? "dp-btn-primary" : ""}`, "data-testid": "mode-local", onClick: () => e.onToggleLocalMode?.(!0), children: [i.jsx(Fp, { size: 12 }), " Local"] })] }), Q && e.onCloneRequested && !e.localModeActive && i.jsxs("button", { type: "button", className: "dp-btn dp-btn-primary dp-btn-xs", "data-testid": "clone-btn", onClick: () => e.onCloneRequested?.(Q), children: [i.jsx(Ry, { size: 12 }), " Clone local"] }), i.jsxs("button", { type: "button", className: "dp-btn dp-btn-xs dp-hide-mobile", onClick: () => e.navigate(Y ? q.search("") : q.wsSearch("")), title: "Search code & assets (/)", children: [i.jsx(ka, { size: 12 }), " Search ", i.jsx("span", { className: "dp-kbd", children: "/" })] }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs", onClick: () => f(!0), "data-testid": "open-command-palette-btn", title: "Command Palette (Cmd/Ctrl+K)", children: i.jsx("span", { className: "dp-kbd", children: "⌘K" }) }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-ghost dp-btn-xs", onClick: Gt, "aria-label": `Theme: ${n}`, title: `Switch theme (current: ${n})`, "data-testid": "theme-cycle-btn", children: n === "dark" ? i.jsx(Hy, { size: 13 }) : n === "light" ? i.jsx(Zy, { size: 13 }) : i.jsx(Ey, { size: 13 }) }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-ghost dp-btn-xs dp-hide-mobile", onClick: () => y(!0), "aria-label": "Keyboard shortcuts", title: "Keyboard shortcuts (?)", children: i.jsx(Ly, { size: 13 }) }), ee && i.jsx("button", { type: "button", className: "dp-btn dp-btn-ghost dp-btn-xs", "aria-label": "Toggle right inspector rail", onClick: () => o((N) => !N), title: "Toggle Right Rail (])", children: i.jsx(Gy, { size: 14 }) }), e.extraTopBarRight] })] }), Q && !e.localModeActive && i.jsxs("nav", { className: "dp-subnav", role: "tablist", "aria-label": "Repository navigation", children: [i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "files", "data-testid": "tab-files", className: `dp-tab ${R === "files" ? "active" : ""}`, onClick: () => e.navigate(q.repoHome(Q.repo_id)), children: [i.jsx(Xp, { size: 13 }), " Code"] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "history", "data-testid": "tab-history", className: `dp-tab ${R === "history" ? "active" : ""}`, onClick: () => e.navigate(q.revs()), children: [i.jsx(Uy, { size: 13 }), " Revisions"] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "reviews", "data-testid": "tab-reviews", className: `dp-tab ${R === "reviews" ? "active" : ""}`, onClick: () => e.navigate(q.reviews("open")), children: [i.jsx(Jp, { size: 13 }), " Reviews ", i.jsx("span", { className: "dp-tab-count", children: V })] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "locks", "data-testid": "tab-locks", className: `dp-tab ${R === "locks" ? "active" : ""}`, onClick: () => e.navigate(q.locks()), children: [i.jsx(dl, { size: 13 }), " Locks ", i.jsx("span", { className: "dp-tab-count", children: D.length })] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "checks", "data-testid": "tab-checks", className: `dp-tab ${R === "checks" ? "active" : ""}`, onClick: () => e.navigate(q.checks(ne || "HEAD")), children: [i.jsx(Ed, { size: 13 }), " Checks"] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "branches", "data-testid": "tab-branches", className: `dp-tab ${R === "branches" ? "active" : ""}`, onClick: () => e.navigate(q.branches()), children: [i.jsx(Kp, { size: 13 }), " Branches & Tags ", i.jsx("span", { className: "dp-tab-count", children: M.length })] }), M.length >= 2 && i.jsxs("button", { type: "button", role: "tab", "aria-selected": O.kind === "compare", "data-testid": "tab-compare", className: `dp-tab ${O.kind === "compare" ? "active" : ""}`, onClick: () => e.navigate(q.compare(M[0].branch_id, M[1].branch_id)), children: [i.jsx(Td, { size: 13 }), " Compare"] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "releases", "data-testid": "tab-releases", className: `dp-tab ${R === "releases" ? "active" : ""}`, onClick: () => e.navigate(q.releases()), children: [i.jsx(Pp, { size: 13 }), " Releases"] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "insights", "data-testid": "tab-insights", className: `dp-tab ${R === "insights" ? "active" : ""}`, onClick: () => e.navigate(q.insights()), children: [i.jsx(Vp, { size: 13 }), " Insights"] }), i.jsxs("button", { type: "button", role: "tab", "aria-selected": R === "rulesets", "data-testid": "tab-rulesets", className: `dp-tab ${R === "rulesets" ? "active" : ""}`, onClick: () => e.navigate(q.rulesets()), children: [i.jsx(Xy, { size: 13 }), " Rulesets"] })] }), e.localModeActive && e.localPanelSlot ? i.jsx("main", { className: "dp-main", style: { flex: 1 }, children: e.localPanelSlot }) : i.jsxs("div", { className: "dp-grid", "data-left": s ? "open" : "closed", "data-right": ee && u ? "open" : "closed", children: [s && i.jsx("aside", { className: "dp-rail-left", "aria-label": Y ? "File tree navigation" : "Workspace navigation", children: Y && ne ? i.jsx(B1, { client: e.client, repoId: Y, rev: ne, activePath: O.kind === "tree" || O.kind === "blob" ? O.path : "", locks: D, onOpenDir: (N) => e.navigate(q.tree(ne, N)), onOpenFile: (N) => e.navigate(q.blob(ne, N)), onOpenQuickFinder: () => h(!0) }) : i.jsxs("div", { style: { padding: 10, display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }, children: [i.jsx("div", { className: "dp-rail-title", children: "Workspace Views" }), i.jsxs("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "repos" && k === "all", style: { paddingLeft: 8 }, onClick: () => {
    W("all"), e.navigate(q.repos());
  }, children: ["All Repositories (", _.length, ")"] }), i.jsx("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "repos" && k === "volumes", style: { paddingLeft: 8 }, onClick: () => {
    W("volumes"), e.navigate(q.repos());
  }, children: "Volumes / Large Assets" }), i.jsx("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "ws-search", style: { paddingLeft: 8 }, onClick: () => e.navigate(q.wsSearch("")), children: "Workspace Search" }), i.jsx("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "ws-insights", style: { paddingLeft: 8 }, onClick: () => e.navigate(q.wsInsights()), children: "Workspace Insights" }), i.jsx("div", { className: "dp-rail-title", style: { marginTop: 8 }, children: "Quick Jump" }), _.slice(0, 20).map((N) => i.jsx("button", { type: "button", className: "dp-tree-row", style: { paddingLeft: 8 }, onClick: () => e.navigate(q.repoHome(N.repo_id)), children: N.name }, N.repo_id))] }) }), i.jsxs("main", { className: "dp-main", children: [g && i.jsxs("div", { className: `dp-banner ${g.kind === "ok" ? "dp-banner-ok" : "dp-banner-err"}`, "data-testid": "status-banner", children: [i.jsx("span", { children: g.text }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-xs dp-btn-ghost", onClick: () => v(null), children: "Dismiss" })] }), O.kind === "repos" && i.jsx(V1, { workspaceId: Oe, repos: _, loading: z, error: E, filter: k, onFilterChange: W, onOpenRepo: (N) => e.navigate(q.repoHome(N.repo_id)), onCreateRepo: async (N) => {
    const L = await e.client.createRepo(Oe, N);
    await Jt(), e.navigate(q.repoHome(L.repo_id));
  }, onOpenWorkspaceSearch: (N) => e.navigate(q.wsSearch(N)), onOpenWorkspaceInsights: () => e.navigate(q.wsInsights()) }), O.kind === "ws-search" && i.jsx(Ef, { client: e.client, workspaceId: Oe, initialQuery: O.q, onUpdateQuery: (N) => e.navigate(q.wsSearch(N)), onOpenHit: (N) => e.navigate(q.blob(N.rev, N.path, N.line, N.line, N.repo_id)) }), O.kind === "ws-insights" && i.jsx(Mf, { client: e.client, workspaceId: Oe, window: O.window, onWindowChange: (N) => e.navigate(q.wsInsights(N)), onOpenRepo: (N) => e.navigate(q.repoHome(N)) }), (O.kind === "repo-home" || O.kind === "tree" || O.kind === "blob") && Y && (ne ? i.jsx(P1, { client: e.client, repoId: Y, rev: ne, mode: O.kind === "blob" ? "blob" : "tree", currentPath: O.kind === "tree" || O.kind === "blob" ? O.path : "", lineStart: O.kind === "blob" ? O.lineStart : void 0, lineEnd: O.kind === "blob" ? O.lineEnd : void 0, locks: D, showBlame: S, onToggleBlame: () => w((N) => !N), onOpenDir: (N) => e.navigate(q.tree(ne, N)), onOpenFile: (N) => e.navigate(q.blob(ne, N)), onSelectLines: (N, L) => {
    O.kind === "blob" && e.navigate(q.blob(ne, O.path, N, L), { replace: !0 });
  }, onCopyPermalink: xt, onNavigateRev: (N) => e.navigate(q.revDetail(N)), onSymbolsChange: Me, onOpenInUnrealDiff: e.openInUnrealDiff }) : i.jsxs("div", { className: "dp-panel dp-panel-body dp-muted", children: ["Repository has no commits yet. Clone or push an initial revision with ", i.jsx("span", { className: "dp-mono", children: "xeno-depot push" }), "."] })), O.kind === "revs" && Y && i.jsx(dx, { client: e.client, repoId: Y, branch: O.branch, onOpenRev: (N) => e.navigate(q.revDetail(N)), onOpenChecks: (N) => e.navigate(q.checks(N)) }), O.kind === "rev-detail" && Y && i.jsx(rx, { client: e.client, repoId: Y, rev: O.rev, locks: D, hunkJumpSignal: x, onOpenChecks: (N) => e.navigate(q.checks(N)), onOpenFile: (N) => e.navigate(q.blob(O.rev, N)), onOpenInUnrealDiff: e.openInUnrealDiff }), O.kind === "checks" && Y && i.jsx(fx, { client: e.client, repoId: Y, rev: O.rev === "HEAD" ? ne : O.rev, onAnnotationFeedback: async (N, L, re) => {
    await e.client.submitAnnotationFeedback(Y, N, {
      rule_id: L.rule_id,
      path: L.path,
      line: L.start_line,
      verdict: re
    }), Ge("ok", `Feedback recorded (${re})`);
  } }), O.kind === "locks" && Y && i.jsx(hx, { locks: D, loading: !1, onAcquire: K, onRelease: H }), O.kind === "reviews" && Y && i.jsx(mx, { client: e.client, repoId: Y, branches: M, initialState: O.state, onOpenReview: (N) => e.navigate(q.reviewDetail(N)) }), O.kind === "review-detail" && Y && i.jsx(px, { client: e.client, workspaceId: Oe, repoId: Y, reviewId: O.reviewId, initialTab: O.tab, locks: D, hunkJumpSignal: x, resolveTaskSummaries: e.resolveTaskSummaries, onOpenFile: (N) => e.navigate(q.blob(Z?.head_rev || ne, N)), onOpenInUnrealDiff: e.openInUnrealDiff, onReviewLoaded: (N, L) => {
    de(N), De(L);
  } }), O.kind === "compare" && Y && i.jsx(gx, { client: e.client, repoId: Y, branches: M, baseId: O.base, headId: O.head, locks: D, hunkJumpSignal: x, onChangeCompare: (N, L) => e.navigate(q.compare(N, L), { replace: !0 }), onOpenFile: (N) => e.navigate(q.blob(ne, N)), onOpenInUnrealDiff: e.openInUnrealDiff }), (O.kind === "branches" || O.kind === "tags") && Y && i.jsx(vx, { mode: O.kind, client: e.client, repoId: Y, branches: M, defaultBranch: Q?.default_branch, onRefreshBranches: async () => {
    const N = await e.client.listBranches(Y);
    C(N.branches);
  }, onOpenBranchTree: (N) => e.navigate(q.tree(N, "")), onCompareBranch: (N, L) => e.navigate(q.compare(N, L)), onSwitchMode: (N) => e.navigate(N === "branches" ? q.branches() : q.tags()) }), O.kind === "releases" && Y && i.jsx(yx, { client: e.client, repoId: Y, selectedReleaseId: O.releaseId }), O.kind === "search" && Y && i.jsx(Ef, { client: e.client, workspaceId: Oe, repoId: Y, initialQuery: O.q, onUpdateQuery: (N) => e.navigate(q.search(N)), onOpenHit: (N) => e.navigate(q.blob(N.rev, N.path, N.line, N.line)) }), O.kind === "insights" && Y && i.jsx(Mf, { client: e.client, workspaceId: Oe, repoId: Y, window: O.window, onWindowChange: (N) => e.navigate(q.insights(N)) }), O.kind === "rulesets" && Y && i.jsx(xx, { client: e.client, repoId: Y }), O.kind === "not-found" && i.jsxs("div", { className: "dp-panel dp-panel-body", "data-testid": "depot-not-found", children: [i.jsx("h2", { style: { marginTop: 0 }, children: "Not found" }), i.jsx("p", { className: "dp-muted", children: "The requested repository or path does not exist or you do not have access." }), i.jsx("button", { type: "button", className: "dp-btn dp-btn-primary", onClick: () => e.navigate(q.repos()), children: "Back to Repositories" })] })] }), ee && u && i.jsx("aside", { className: "dp-rail-right", "aria-label": "Repository telemetry and inspector", children: i.jsx(bx, { mode: X, repo: Q, insights: G, locks: D, latestCheck: ie, blobPath: O.kind === "blob" ? O.path : void 0, symbols: ke, reviewDetail: Z, linkedTasks: J, onJumpSymbolLine: (N) => {
    O.kind === "blob" && e.navigate(q.blob(O.rev, O.path, N, N), { replace: !0 });
  }, onQuickLock: (N) => void K(N), onQuickUnlock: (N) => void H(N), onOpenExternal: e.openExternal }) })] }), i.jsx(H1, { open: d, commands: Ls, onClose: () => f(!1) }), Y && ne && i.jsx(G1, { open: p, client: e.client, repoId: Y, rev: ne, onSelectPath: (N) => e.navigate(q.blob(ne, N)), onClose: () => h(!1) }), i.jsx(q1, { open: r, onClose: () => y(!1) })] });
}
function Nx(e, t) {
  let l = yy.createRoot(e);
  return l.render(Sl.createElement(jx, { host: t })), {
    unmount() {
      l && (l.unmount(), l = null), sg();
    }
  };
}
const _x = {
  mount: Nx,
  createSdkUiClient: Sy,
  parseDepotRoute: Hp,
  depotRoutes: qp,
  version: "0.1.0"
};
typeof window < "u" && (window.XenoDepotUi = _x);
export {
  Sy as a,
  _x as b,
  i1 as c,
  qp as d,
  Nx as m,
  Hp as p
};
