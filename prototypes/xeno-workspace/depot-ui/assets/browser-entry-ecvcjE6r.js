import { r as v, j as s, R as nl } from "./markdown-gfm-DSRerS-E.js";
var t0 = { exports: {} }, ar = {}, n0 = { exports: {} }, l0 = {};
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
  function t(C, L) {
    var B = C.length;
    C.push(L);
    e: for (; 0 < B; ) {
      var K = B - 1 >>> 1, J = C[K];
      if (0 < a(J, L))
        C[K] = L, C[B] = J, B = K;
      else break e;
    }
  }
  function n(C) {
    return C.length === 0 ? null : C[0];
  }
  function l(C) {
    if (C.length === 0) return null;
    var L = C[0], B = C.pop();
    if (B !== L) {
      C[0] = B;
      e: for (var K = 0, J = C.length, he = J >>> 1; K < he; ) {
        var se = 2 * (K + 1) - 1, G = C[se], ce = se + 1, we = C[ce];
        if (0 > a(G, B))
          ce < J && 0 > a(we, G) ? (C[K] = we, C[ce] = B, K = ce) : (C[K] = G, C[se] = B, K = se);
        else if (ce < J && 0 > a(we, B))
          C[K] = we, C[ce] = B, K = ce;
        else break e;
      }
    }
    return L;
  }
  function a(C, L) {
    var B = C.sortIndex - L.sortIndex;
    return B !== 0 ? B : C.id - L.id;
  }
  if (e.unstable_now = void 0, typeof performance == "object" && typeof performance.now == "function") {
    var i = performance;
    e.unstable_now = function() {
      return i.now();
    };
  } else {
    var o = Date, r = o.now();
    e.unstable_now = function() {
      return o.now() - r;
    };
  }
  var c = [], u = [], d = 1, m = null, h = 3, f = !1, g = !1, S = !1, z = !1, y = typeof setTimeout == "function" ? setTimeout : null, p = typeof clearTimeout == "function" ? clearTimeout : null, x = typeof setImmediate < "u" ? setImmediate : null;
  function b(C) {
    for (var L = n(u); L !== null; ) {
      if (L.callback === null) l(u);
      else if (L.startTime <= C)
        l(u), L.sortIndex = L.expirationTime, t(c, L);
      else break;
      L = n(u);
    }
  }
  function w(C) {
    if (S = !1, b(C), !g)
      if (n(c) !== null)
        g = !0, T || (T = !0, ee());
      else {
        var L = n(u);
        L !== null && M(w, L.startTime - C);
      }
  }
  var T = !1, N = -1, _ = 5, R = -1;
  function H() {
    return z ? !0 : !(e.unstable_now() - R < _);
  }
  function D() {
    if (z = !1, T) {
      var C = e.unstable_now();
      R = C;
      var L = !0;
      try {
        e: {
          g = !1, S && (S = !1, p(N), N = -1), f = !0;
          var B = h;
          try {
            t: {
              for (b(C), m = n(c); m !== null && !(m.expirationTime > C && H()); ) {
                var K = m.callback;
                if (typeof K == "function") {
                  m.callback = null, h = m.priorityLevel;
                  var J = K(
                    m.expirationTime <= C
                  );
                  if (C = e.unstable_now(), typeof J == "function") {
                    m.callback = J, b(C), L = !0;
                    break t;
                  }
                  m === n(c) && l(c), b(C);
                } else l(c);
                m = n(c);
              }
              if (m !== null) L = !0;
              else {
                var he = n(u);
                he !== null && M(
                  w,
                  he.startTime - C
                ), L = !1;
              }
            }
            break e;
          } finally {
            m = null, h = B, f = !1;
          }
          L = void 0;
        }
      } finally {
        L ? ee() : T = !1;
      }
    }
  }
  var ee;
  if (typeof x == "function")
    ee = function() {
      x(D);
    };
  else if (typeof MessageChannel < "u") {
    var X = new MessageChannel(), re = X.port2;
    X.port1.onmessage = D, ee = function() {
      re.postMessage(null);
    };
  } else
    ee = function() {
      y(D, 0);
    };
  function M(C, L) {
    N = y(function() {
      C(e.unstable_now());
    }, L);
  }
  e.unstable_IdlePriority = 5, e.unstable_ImmediatePriority = 1, e.unstable_LowPriority = 4, e.unstable_NormalPriority = 3, e.unstable_Profiling = null, e.unstable_UserBlockingPriority = 2, e.unstable_cancelCallback = function(C) {
    C.callback = null;
  }, e.unstable_forceFrameRate = function(C) {
    0 > C || 125 < C ? console.error(
      "forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"
    ) : _ = 0 < C ? Math.floor(1e3 / C) : 5;
  }, e.unstable_getCurrentPriorityLevel = function() {
    return h;
  }, e.unstable_next = function(C) {
    switch (h) {
      case 1:
      case 2:
      case 3:
        var L = 3;
        break;
      default:
        L = h;
    }
    var B = h;
    h = L;
    try {
      return C();
    } finally {
      h = B;
    }
  }, e.unstable_requestPaint = function() {
    z = !0;
  }, e.unstable_runWithPriority = function(C, L) {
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
    var B = h;
    h = C;
    try {
      return L();
    } finally {
      h = B;
    }
  }, e.unstable_scheduleCallback = function(C, L, B) {
    var K = e.unstable_now();
    switch (typeof B == "object" && B !== null ? (B = B.delay, B = typeof B == "number" && 0 < B ? K + B : K) : B = K, C) {
      case 1:
        var J = -1;
        break;
      case 2:
        J = 250;
        break;
      case 5:
        J = 1073741823;
        break;
      case 4:
        J = 1e4;
        break;
      default:
        J = 5e3;
    }
    return J = B + J, C = {
      id: d++,
      callback: L,
      priorityLevel: C,
      startTime: B,
      expirationTime: J,
      sortIndex: -1
    }, B > K ? (C.sortIndex = B, t(u, C), n(c) === null && C === n(u) && (S ? (p(N), N = -1) : S = !0, M(w, B - K))) : (C.sortIndex = J, t(c, C), g || f || (g = !0, T || (T = !0, ee()))), C;
  }, e.unstable_shouldYield = H, e.unstable_wrapCallback = function(C) {
    var L = h;
    return function() {
      var B = h;
      h = L;
      try {
        return C.apply(this, arguments);
      } finally {
        h = B;
      }
    };
  };
})(l0);
n0.exports = l0;
var Cg = n0.exports, a0 = { exports: {} }, Nt = {};
/**
 * @license React
 * react-dom.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var Ng = v;
function i0(e) {
  var t = "https://react.dev/errors/" + e;
  if (1 < arguments.length) {
    t += "?args[]=" + encodeURIComponent(arguments[1]);
    for (var n = 2; n < arguments.length; n++)
      t += "&args[]=" + encodeURIComponent(arguments[n]);
  }
  return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
}
function ml() {
}
var Ot = {
  d: {
    f: ml,
    r: function() {
      throw Error(i0(522));
    },
    D: ml,
    C: ml,
    L: ml,
    m: ml,
    X: ml,
    S: ml,
    M: ml
  },
  p: 0,
  findDOMNode: null
}, kg = Symbol.for("react.portal"), Tg = Symbol.for("react.recoverable"), qd = Symbol.for("react.optimistic_key");
function Eg(e, t, n) {
  var l = 3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
  return {
    $$typeof: kg,
    key: l == null ? null : l === qd ? qd : "" + l,
    children: e,
    containerInfo: t,
    implementation: n
  };
}
var Vi = Ng.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
function ir(e, t) {
  if (e === "font") return "";
  if (typeof t == "string")
    return t === "use-credentials" ? t : "";
}
Nt.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = Ot;
Nt.browser = function(e) {
  return { $$typeof: Tg, _reason: e };
};
Nt.createPortal = function(e, t) {
  var n = 2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
  if (!t || t.nodeType !== 1 && t.nodeType !== 9 && t.nodeType !== 11)
    throw Error(i0(299));
  return Eg(e, t, null, n);
};
Nt.flushSync = function(e) {
  var t = Vi.T, n = Ot.p;
  try {
    if (Vi.T = null, Ot.p = 2, e) return e();
  } finally {
    Vi.T = t, Ot.p = n, Ot.d.f();
  }
};
Nt.preconnect = function(e, t) {
  typeof e == "string" && (t ? (t = t.crossOrigin, t = typeof t == "string" ? t === "use-credentials" ? t : "" : void 0) : t = null, Ot.d.C(e, t));
};
Nt.prefetchDNS = function(e) {
  typeof e == "string" && Ot.d.D(e);
};
Nt.preinit = function(e, t) {
  if (typeof e == "string" && t && typeof t.as == "string") {
    var n = t.as, l = ir(n, t.crossOrigin), a = typeof t.integrity == "string" ? t.integrity : void 0, i = typeof t.fetchPriority == "string" ? t.fetchPriority : void 0;
    n === "style" ? Ot.d.S(
      e,
      typeof t.precedence == "string" ? t.precedence : void 0,
      {
        crossOrigin: l,
        integrity: a,
        fetchPriority: i
      }
    ) : n === "script" && Ot.d.X(e, {
      crossOrigin: l,
      integrity: a,
      fetchPriority: i,
      nonce: typeof t.nonce == "string" ? t.nonce : void 0
    });
  }
};
Nt.preinitModule = function(e, t) {
  if (typeof e == "string")
    if (typeof t == "object" && t !== null) {
      if (t.as == null || t.as === "script") {
        var n = ir(
          t.as,
          t.crossOrigin
        );
        Ot.d.M(e, {
          crossOrigin: n,
          integrity: typeof t.integrity == "string" ? t.integrity : void 0,
          nonce: typeof t.nonce == "string" ? t.nonce : void 0,
          fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
        });
      }
    } else t == null && Ot.d.M(e);
};
Nt.preload = function(e, t) {
  if (typeof e == "string" && typeof t == "object" && t !== null && typeof t.as == "string") {
    var n = t.as, l = ir(n, t.crossOrigin);
    Ot.d.L(e, n, {
      crossOrigin: l,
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
Nt.preloadModule = function(e, t) {
  if (typeof e == "string")
    if (t) {
      var n = ir(t.as, t.crossOrigin);
      Ot.d.m(e, {
        as: typeof t.as == "string" && t.as !== "script" ? t.as : void 0,
        crossOrigin: n,
        integrity: typeof t.integrity == "string" ? t.integrity : void 0,
        nonce: typeof t.nonce == "string" ? t.nonce : void 0,
        fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
      });
    } else Ot.d.m(e);
};
Nt.requestFormReset = function(e) {
  Ot.d.r(e);
};
Nt.unstable_batchedUpdates = function(e, t) {
  return e(t);
};
Nt.useFormState = function(e, t, n) {
  return Vi.H.useFormState(e, t, n);
};
Nt.useFormStatus = function() {
  return Vi.H.useHostTransitionStatus();
};
Nt.version = "19.3.1";
function s0() {
  if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
    try {
      __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(s0);
    } catch (e) {
      console.error(e);
    }
}
s0(), a0.exports = Nt;
var o0 = a0.exports;
/**
 * @license React
 * react-dom-client.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var rt = Cg, r0 = v, Mg = o0;
function A(e) {
  var t = "https://react.dev/errors/" + e;
  if (1 < arguments.length) {
    t += "?args[]=" + encodeURIComponent(arguments[1]);
    for (var n = 2; n < arguments.length; n++)
      t += "&args[]=" + encodeURIComponent(arguments[n]);
  }
  return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
}
function c0(e) {
  return !(!e || e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11);
}
function ws(e) {
  for (var t = e, n = t; n && !n.alternate; )
    t = n, t.flags & 4098 && (e = t.return), n = t.return;
  for (; t.return; ) t = t.return;
  return t.tag === 3 ? e : null;
}
function u0(e) {
  if (e.tag === 13) {
    var t = e.memoizedState;
    if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
  }
  return null;
}
function d0(e) {
  if (e.tag === 31) {
    var t = e.memoizedState;
    if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
  }
  return null;
}
function Gd(e) {
  if (ws(e) !== e)
    throw Error(A(188));
}
function Rg(e) {
  var t = e.alternate;
  if (!t) {
    if (t = ws(e), t === null) throw Error(A(188));
    return t !== e ? null : e;
  }
  for (var n = e, l = t; ; ) {
    var a = n.return;
    if (a === null) break;
    var i = a.alternate;
    if (i === null) {
      if (l = a.return, l !== null) {
        n = l;
        continue;
      }
      break;
    }
    if (a.child === i.child) {
      for (i = a.child; i; ) {
        if (i === n) return Gd(a), e;
        if (i === l) return Gd(a), t;
        i = i.sibling;
      }
      throw Error(A(188));
    }
    if (n.return !== l.return) n = a, l = i;
    else {
      for (var o = !1, r = a.child; r; ) {
        if (r === n) {
          o = !0, n = a, l = i;
          break;
        }
        if (r === l) {
          o = !0, l = a, n = i;
          break;
        }
        r = r.sibling;
      }
      if (!o) {
        for (r = i.child; r; ) {
          if (r === n) {
            o = !0, n = i, l = a;
            break;
          }
          if (r === l) {
            o = !0, l = i, n = a;
            break;
          }
          r = r.sibling;
        }
        if (!o) throw Error(A(189));
      }
    }
    if (n.alternate !== l) throw Error(A(190));
  }
  if (n.tag !== 3) throw Error(A(188));
  return n.stateNode.current === n ? e : t;
}
function f0(e) {
  var t = e.tag;
  if (t === 5 || t === 26 || t === 27 || t === 6) return e;
  for (e = e.child; e !== null; ) {
    if (t = f0(e), t !== null) return t;
    e = e.sibling;
  }
  return null;
}
function Ht(e, t, n, l, a, i) {
  for (; e !== null; ) {
    if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && n(e, l, a, i) || (e.tag !== 22 || e.memoizedState === null) && (t || e.tag !== 5 && e.tag !== 27) && Ht(
      e.child,
      t,
      n,
      l,
      a,
      i
    ))
      return !0;
    e = e.sibling;
  }
  return !1;
}
function ga(e) {
  for (e = e.return; e !== null; ) {
    if (e.tag === 3 || e.tag === 5 || e.tag === 27) return e;
    e = e.return;
  }
  return null;
}
function Vd(e) {
  var t = !1;
  for (e = e.return; e !== null && (e.tag === 4 && (t = !0), !(e.tag === 3 || e.tag === 5 || e.tag === 27)); )
    e = e.return;
  return t;
}
function h0(e) {
  var t = [null, null], n = ga(e);
  return n === null || m0(
    t,
    e,
    n.child,
    { foundSelf: !1 }
  ), t;
}
function m0(e, t, n, l) {
  for (; n !== null; ) {
    if (n === t) l.foundSelf = !0;
    else if (n.tag === 5 || n.tag === 27 || n.tag === 6) {
      if (l.foundSelf) return e[1] = n, !0;
      e[0] = n;
    } else if ((n.tag !== 22 || n.memoizedState === null) && m0(
      e,
      t,
      n.child,
      l
    ))
      return !0;
    n = n.sibling;
  }
  return !1;
}
function ot(e) {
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
var Ma = null, xc = null;
function Og(e, t, n) {
  return e === n ? !0 : e === t ? (Ma = e, !0) : !1;
}
function Ag(e, t, n) {
  return e === n ? (xc = e, !1) : e === t ? (xc !== null && (Ma = e), !0) : !1;
}
function Yd(e) {
  if (e === null) return null;
  do
    e = e === null ? null : e.return;
  while (e && e.tag !== 5 && e.tag !== 27 && e.tag !== 3);
  return e || null;
}
function vc(e, t, n) {
  for (var l = 0, a = e; a; a = n(a)) l++;
  a = 0;
  for (var i = t; i; i = n(i)) a++;
  for (; 0 < l - a; ) e = n(e), l--;
  for (; 0 < a - l; ) t = n(t), a--;
  for (; l--; ) {
    if (e === t || t !== null && e === t.alternate)
      return e;
    e = n(e), t = n(t);
  }
  return null;
}
var $e = Object.assign, Dg = Symbol.for("react.element"), Bs = Symbol.for("react.transitional.element"), Bi = Symbol.for("react.portal"), Ra = Symbol.for("react.fragment"), p0 = Symbol.for("react.strict_mode"), yc = Symbol.for("react.profiler"), g0 = Symbol.for("react.consumer"), Rn = Symbol.for("react.context"), Ou = Symbol.for("react.forward_ref"), bc = Symbol.for("react.suspense"), Sc = Symbol.for("react.suspense_list"), Au = Symbol.for("react.memo"), bl = Symbol.for("react.lazy"), jc = Symbol.for("react.activity"), $g = Symbol.for("react.legacy_hidden"), Lg = Symbol.for("react.memo_cache_sentinel"), wc = Symbol.for("react.view_transition"), Bg = Symbol.for("react.recoverable"), Xd = Symbol.iterator;
function Ni(e) {
  return e === null || typeof e != "object" ? null : (e = Xd && e[Xd] || e["@@iterator"], typeof e == "function" ? e : null);
}
var Ug = Symbol.for("react.client.reference");
function _c(e) {
  if (e == null) return null;
  if (typeof e == "function")
    return e.$$typeof === Ug ? null : e.displayName || e.name || null;
  if (typeof e == "string") return e;
  switch (e) {
    case Ra:
      return "Fragment";
    case yc:
      return "Profiler";
    case p0:
      return "StrictMode";
    case bc:
      return "Suspense";
    case Sc:
      return "SuspenseList";
    case jc:
      return "Activity";
    case wc:
      return "ViewTransition";
  }
  if (typeof e == "object")
    switch (e.$$typeof) {
      case Bi:
        return "Portal";
      case Rn:
        return e.displayName || "Context";
      case g0:
        return (e._context.displayName || "Context") + ".Consumer";
      case Ou:
        var t = e.render;
        return e = e.displayName, e || (e = t.displayName || t.name || "", e = e !== "" ? "ForwardRef(" + e + ")" : "ForwardRef"), e;
      case Au:
        return t = e.displayName || null, t !== null ? t : _c(e.type) || "Memo";
      case bl:
        t = e._payload, e = e._init;
        try {
          return _c(e(t));
        } catch {
        }
    }
  return null;
}
var Ui = Array.isArray, oe = r0.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, Ne = Mg.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, la = {
  pending: !1,
  data: null,
  method: null,
  action: null
}, zc = [], Oa = -1;
function Gn(e) {
  return { current: e };
}
function yt(e) {
  0 > Oa || (e.current = zc[Oa], zc[Oa] = null, Oa--);
}
function He(e, t) {
  Oa++, zc[Oa] = e.current, e.current = t;
}
var $n = Gn(null), is = Gn(null), El = Gn(null), No = Gn(null);
function ko(e, t) {
  switch (He(El, t), He(is, e), He($n, null), t.nodeType) {
    case 9:
    case 11:
      e = (e = t.documentElement) && (e = e.namespaceURI) ? ih(e) : 0;
      break;
    default:
      if (e = t.tagName, t = t.namespaceURI)
        t = ih(t), e = Bp(t, e);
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
  yt($n), He($n, e);
}
function ni() {
  yt($n), yt(is), yt(El);
}
function Cc(e) {
  var t = e.memoizedState;
  t !== null && (fi._currentValue = t.memoizedState, He(No, e)), t = $n.current;
  var n = Bp(t, e.type);
  t !== n && (He(is, e), He($n, n));
}
function To(e) {
  is.current === e && (yt($n), yt(is)), No.current === e && (yt(No), fi._currentValue = la);
}
var kr, Qd;
function vl(e) {
  if (kr === void 0)
    try {
      throw Error();
    } catch (n) {
      var t = n.stack.trim().match(/\n( *(at )?)/);
      kr = t && t[1] || "", Qd = -1 < n.stack.indexOf(`
    at`) ? " (<anonymous>)" : -1 < n.stack.indexOf("@") ? "@unknown:0:0" : "";
    }
  return `
` + kr + e + Qd;
}
var Tr = !1;
function Er(e, t) {
  if (!e || Tr) return "";
  Tr = !0;
  var n = Error.prepareStackTrace;
  Error.prepareStackTrace = void 0;
  try {
    var l = {
      DetermineComponentFrameRoot: function() {
        try {
          if (t) {
            var m = function() {
              throw Error();
            };
            if (Object.defineProperty(m.prototype, "props", {
              set: function() {
                throw Error();
              }
            }), typeof Reflect == "object" && Reflect.construct) {
              try {
                Reflect.construct(m, []);
              } catch (g) {
                var h = g;
              }
              Reflect.construct(e, [], m);
            } else {
              try {
                m.call();
              } catch (g) {
                h = g;
              }
              m = !1;
              try {
                var f = Object.getOwnPropertyDescriptor(
                  e.prototype,
                  "props"
                );
                Object.defineProperty(e.prototype, "props", {
                  configurable: !0,
                  set: function() {
                    throw Error();
                  }
                }), m = !0, new e();
              } finally {
                m && (f !== void 0 ? Object.defineProperty(e.prototype, "props", f) : delete e.prototype.props);
              }
            }
          } else {
            try {
              throw Error();
            } catch (g) {
              h = g;
            }
            (m = e()) && typeof m.catch == "function" && m.catch(function() {
            });
          }
        } catch (g) {
          if (g && h && typeof g.stack == "string")
            return [g.stack, h.stack];
        }
        return [null, null];
      }
    };
    l.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
    var a = Object.getOwnPropertyDescriptor(
      l.DetermineComponentFrameRoot,
      "name"
    );
    a && a.configurable && Object.defineProperty(
      l.DetermineComponentFrameRoot,
      "name",
      { value: "DetermineComponentFrameRoot" }
    );
    var i = l.DetermineComponentFrameRoot(), o = i[0], r = i[1];
    if (o && r) {
      var c = o.split(`
`), u = r.split(`
`);
      for (a = l = 0; l < c.length && !c[l].includes("DetermineComponentFrameRoot"); )
        l++;
      for (; a < u.length && !u[a].includes(
        "DetermineComponentFrameRoot"
      ); )
        a++;
      if (l === c.length || a === u.length)
        for (l = c.length - 1, a = u.length - 1; 1 <= l && 0 <= a && c[l] !== u[a]; )
          a--;
      for (; 1 <= l && 0 <= a; l--, a--)
        if (c[l] !== u[a]) {
          if (l !== 1 || a !== 1)
            do
              if (l--, a--, 0 > a || c[l] !== u[a]) {
                var d = `
` + c[l].replace(" at new ", " at ");
                return e.displayName && d.includes("<anonymous>") && (d = d.replace("<anonymous>", e.displayName)), d;
              }
            while (1 <= l && 0 <= a);
          break;
        }
    }
  } finally {
    Tr = !1, Error.prepareStackTrace = n;
  }
  return (n = e ? e.displayName || e.name : "") ? vl(n) : "";
}
function Hg(e, t) {
  switch (e.tag) {
    case 26:
    case 27:
    case 5:
      return vl(e.type);
    case 16:
      return vl("Lazy");
    case 13:
      return e.child !== t && t !== null ? vl("Suspense Fallback") : vl("Suspense");
    case 19:
      return vl("SuspenseList");
    case 0:
    case 15:
      return Er(e.type, !1);
    case 11:
      return Er(e.type.render, !1);
    case 1:
      return Er(e.type, !0);
    case 31:
      return vl("Activity");
    case 30:
      return vl("ViewTransition");
    default:
      return "";
  }
}
function Zd(e) {
  try {
    var t = "", n = null;
    do
      t += Hg(e, n), n = e, e = e.return;
    while (e);
    return t;
  } catch (l) {
    return `
Error generating stack: ` + l.message + `
` + l.stack;
  }
}
var Nc = Object.prototype.hasOwnProperty, Du = rt.unstable_scheduleCallback, Mr = rt.unstable_cancelCallback, qg = rt.unstable_shouldYield, Gg = rt.unstable_requestPaint, It = rt.unstable_now, Vg = rt.unstable_getCurrentPriorityLevel, x0 = rt.unstable_ImmediatePriority, v0 = rt.unstable_UserBlockingPriority, Eo = rt.unstable_NormalPriority, Yg = rt.unstable_LowPriority, y0 = rt.unstable_IdlePriority, Xg = rt.log, Qg = rt.unstable_setDisableYieldValue, _s = null, Wt = null;
function wl(e) {
  if (typeof Xg == "function" && Qg(e), Wt && typeof Wt.setStrictMode == "function")
    try {
      Wt.setStrictMode(_s, e);
    } catch {
    }
}
var Pt = Math.clz32 ? Math.clz32 : Fg, Zg = Math.log, Kg = Math.LN2;
function Fg(e) {
  return e >>>= 0, e === 0 ? 32 : 31 - (Zg(e) / Kg | 0) | 0;
}
var Us = 256, Hs = 262144, qs = 4194304;
function Il(e) {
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
function sr(e, t, n) {
  var l = e.pendingLanes;
  if (l === 0) return 0;
  var a = 0, i = e.suspendedLanes, o = e.pingedLanes;
  e = e.warmLanes;
  var r = l & 134217727;
  return r !== 0 ? (l = r & ~i, l !== 0 ? a = Il(l) : (o &= r, o !== 0 ? a = Il(o) : n || (n = r & ~e, n !== 0 && (a = Il(n))))) : (r = l & ~i, r !== 0 ? a = Il(r) : o !== 0 ? a = Il(o) : n || (n = l & ~e, n !== 0 && (a = Il(n)))), a === 0 ? 0 : t !== 0 && t !== a && !(t & i) && (i = a & -a, n = t & -t, i >= n || i === 32 && (n & 4194048) !== 0) ? t : a;
}
function zs(e, t) {
  return (e.pendingLanes & ~(e.suspendedLanes & ~e.pingedLanes) & t) === 0;
}
function b0(e, t) {
  t & 8 && (t |= t & 32);
  var n = e.entangledLanes;
  if (n !== 0)
    for (e = e.entanglements, n &= t; 0 < n; ) {
      var l = 31 - Pt(n), a = 1 << l;
      t |= e[l], n &= ~a;
    }
  return t;
}
function Jg(e, t) {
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
function S0() {
  var e = qs;
  return qs <<= 1, !(qs & 62914560) && (qs = 4194304), e;
}
function Rr(e) {
  for (var t = [], n = 0; 31 > n; n++) t.push(e);
  return t;
}
function Cs(e, t) {
  e.pendingLanes |= t, t !== 268435456 && (e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0);
}
function Ig(e, t, n, l, a, i) {
  var o = e.pendingLanes;
  e.pendingLanes = n, e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0, e.expiredLanes &= n, e.entangledLanes &= n, e.errorRecoveryDisabledLanes &= n, e.shellSuspendCounter = 0;
  var r = e.entanglements, c = e.expirationTimes, u = e.hiddenUpdates;
  for (n = o & ~n; 0 < n; ) {
    var d = 31 - Pt(n), m = 1 << d;
    r[d] = 0, c[d] = -1;
    var h = u[d];
    if (h !== null)
      for (u[d] = null, d = 0; d < h.length; d++) {
        var f = h[d];
        f !== null && (f.lane &= -536870913);
      }
    n &= ~m;
  }
  l !== 0 && j0(e, l, 0), i !== 0 && a === 0 && e.tag !== 0 && (e.suspendedLanes |= i & ~(o & ~t));
}
function j0(e, t, n) {
  e.pendingLanes |= t, e.suspendedLanes &= ~t;
  var l = 31 - Pt(t);
  e.entangledLanes |= t, e.entanglements[l] = e.entanglements[l] | 1073741824 | n & 261930;
}
function w0(e, t) {
  var n = e.entangledLanes |= t;
  for (e = e.entanglements; n; ) {
    var l = 31 - Pt(n), a = 1 << l;
    a & t | e[l] & t && (e[l] |= t), n &= ~a;
  }
}
function _0(e, t) {
  var n = t & -t;
  return n = n & 42 ? 1 : $u(n), n & (e.suspendedLanes | t) ? 0 : n;
}
function $u(e) {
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
function Lu(e) {
  return e &= -e, 2 < e ? 8 < e ? e & 134217727 ? 32 : 268435456 : 8 : 2;
}
function z0() {
  var e = Ne.p;
  return e !== 0 ? e : (e = window.event, e === void 0 ? 32 : ig(e.type));
}
function Kd(e, t) {
  var n = Ne.p;
  try {
    return Ne.p = e, t();
  } finally {
    Ne.p = n;
  }
}
var ul = Math.random().toString(36).slice(2), xt = "__reactFiber$" + ul, qt = "__reactProps$" + ul, gi = "__reactContainer$" + ul, Fd = "__reactEvents$" + ul, Wg = "__reactListeners$" + ul, Pg = "__reactHandles$" + ul, Jd = "__reactResources$" + ul, Ns = "__reactMarker$" + ul, Mo = "__reactLoad$" + ul;
function or(e) {
  delete e[xt], delete e[qt], delete e[Wg], delete e[Pg];
}
function ta(e) {
  var t;
  if (t = e[xt]) return t;
  for (var n = e.parentNode; n; ) {
    if (t = n[gi] || n[xt]) {
      if (n = t.alternate, t.child !== null || n !== null && n.child !== null)
        for (e = hh(e); e !== null; ) {
          if (n = e[xt]) return n;
          e = hh(e);
        }
      return t;
    }
    e = n, n = e.parentNode;
  }
  return null;
}
function xi(e) {
  if (e = e[xt] || e[gi]) {
    var t = e.tag;
    if (t === 5 || t === 6 || t === 13 || t === 31 || t === 26 || t === 27 || t === 3)
      return e;
  }
  return null;
}
function Hi(e) {
  var t = e.tag;
  if (t === 5 || t === 26 || t === 27 || t === 6) return e.stateNode;
  throw Error(A(33));
}
function Xa(e) {
  var t = e[Jd];
  return t || (t = e[Jd] = { hoistableStyles: /* @__PURE__ */ new Map(), hoistableScripts: /* @__PURE__ */ new Map() }), t;
}
function dt(e) {
  e[Ns] = !0;
}
function C0(e) {
  e[Mo] = void 0;
}
var N0 = /* @__PURE__ */ new Set(), k0 = {};
function xa(e, t) {
  li(e, t), li(e + "Capture", t);
}
function li(e, t) {
  for (k0[e] = t, e = 0; e < t.length; e++)
    N0.add(t[e]);
}
var ex = RegExp(
  "^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"
), Id = {}, Wd = {};
function tx(e) {
  return Nc.call(Wd, e) ? !0 : Nc.call(Id, e) ? !1 : ex.test(e) ? Wd[e] = !0 : (Id[e] = !0, !1);
}
var je = !1;
function Pd() {
  var e = je;
  return je = !1, e;
}
function so(e, t, n) {
  if (tx(t))
    if (n === null) e.removeAttribute(t);
    else {
      switch (typeof n) {
        case "undefined":
        case "function":
        case "symbol":
          e.removeAttribute(t);
          return;
        case "boolean":
          var l = t.toLowerCase().slice(0, 5);
          if (l !== "data-" && l !== "aria-") {
            e.removeAttribute(t);
            return;
          }
      }
      e.setAttribute(t, n);
    }
}
function Gs(e, t, n) {
  if (n === null) e.removeAttribute(t);
  else {
    switch (typeof n) {
      case "undefined":
      case "function":
      case "symbol":
      case "boolean":
        e.removeAttribute(t);
        return;
    }
    e.setAttribute(t, n);
  }
}
function Kn(e, t, n, l) {
  if (l === null) e.removeAttribute(n);
  else {
    switch (typeof l) {
      case "undefined":
      case "function":
      case "symbol":
      case "boolean":
        e.removeAttribute(n);
        return;
    }
    e.setAttributeNS(t, n, l);
  }
}
function Zt(e) {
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
function T0(e) {
  var t = e.type;
  return (e = e.nodeName) && e.toLowerCase() === "input" && (t === "checkbox" || t === "radio");
}
function nx(e, t, n) {
  var l = Object.getOwnPropertyDescriptor(
    e.constructor.prototype,
    t
  );
  if (!e.hasOwnProperty(t) && typeof l < "u" && typeof l.get == "function" && typeof l.set == "function") {
    var a = l.get, i = l.set;
    return Object.defineProperty(e, t, {
      configurable: !0,
      get: function() {
        return a.call(this);
      },
      set: function(o) {
        n = "" + o, i.call(this, o);
      }
    }), Object.defineProperty(e, t, {
      enumerable: l.enumerable
    }), {
      getValue: function() {
        return n;
      },
      setValue: function(o) {
        n = "" + o;
      },
      stopTracking: function() {
        e._valueTracker = null, delete e[t];
      }
    };
  }
}
function kc(e) {
  if (!e._valueTracker) {
    var t = T0(e) ? "checked" : "value";
    e._valueTracker = nx(
      e,
      t,
      "" + e[t]
    );
  }
}
function E0(e) {
  if (!e) return !1;
  var t = e._valueTracker;
  if (!t) return !0;
  var n = t.getValue(), l = "";
  return e && (l = T0(e) ? e.checked ? "true" : "false" : e.value), e = l, e !== n ? (t.setValue(e), !0) : !1;
}
var lx = /[\n"\\]/g;
function un(e) {
  return e.replace(
    lx,
    function(t) {
      return "\\" + t.charCodeAt(0).toString(16) + " ";
    }
  );
}
function Tc(e, t, n, l, a, i, o, r) {
  e.name = "", o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" ? e.type = o : e.removeAttribute("type"), t != null ? o === "number" ? (t === 0 && e.value === "" || e.value != t) && (e.value = "" + Zt(t)) : e.value !== "" + Zt(t) && (e.value = "" + Zt(t)) : o !== "submit" && o !== "reset" || e.removeAttribute("value"), t != null ? o === "number" && e.value == t ? Or(e, Zt(e.value)) : Or(e, Zt(t)) : n != null ? Or(e, Zt(n)) : l != null && e.removeAttribute("value"), a == null && i != null && (e.defaultChecked = !!i), a != null && (e.checked = a && typeof a != "function" && typeof a != "symbol"), r != null && typeof r != "function" && typeof r != "symbol" && typeof r != "boolean" ? e.name = "" + Zt(r) : e.removeAttribute("name");
}
function M0(e, t, n, l, a, i, o, r) {
  if (i != null && typeof i != "function" && typeof i != "symbol" && typeof i != "boolean" && (e.type = i), t != null || n != null) {
    if (!(i !== "submit" && i !== "reset" || t != null)) {
      kc(e);
      return;
    }
    n = n != null ? "" + Zt(n) : "", t = t != null ? "" + Zt(t) : n, r || t === e.value || (e.value = t), e.defaultValue = t;
  }
  l = l ?? a, l = typeof l != "function" && typeof l != "symbol" && !!l, e.checked = r ? e.checked : !!l, e.defaultChecked = !!l, o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" && (e.name = o), kc(e);
}
function Or(e, t) {
  e.defaultValue !== "" + t && (e.defaultValue = "" + t);
}
function Qa(e, t, n, l) {
  if (e = e.options, t) {
    t = {};
    for (var a = 0; a < n.length; a++)
      t["$" + n[a]] = !0;
    for (n = 0; n < e.length; n++)
      a = t.hasOwnProperty("$" + e[n].value), e[n].selected !== a && (e[n].selected = a), a && l && (e[n].defaultSelected = !0);
  } else {
    for (n = "" + Zt(n), t = null, a = 0; a < e.length; a++) {
      if (e[a].value === n) {
        e[a].selected = !0, l && (e[a].defaultSelected = !0);
        return;
      }
      t !== null || e[a].disabled || (t = e[a]);
    }
    t !== null && (t.selected = !0);
  }
}
function R0(e, t, n) {
  if (t != null && (t = "" + Zt(t), t !== e.value && (e.value = t), n == null)) {
    e.defaultValue !== t && (e.defaultValue = t);
    return;
  }
  e.defaultValue = n != null ? "" + Zt(n) : "";
}
function O0(e, t, n, l) {
  if (t == null) {
    if (l != null) {
      if (n != null) throw Error(A(92));
      if (Ui(l)) {
        if (1 < l.length) throw Error(A(93));
        l = l[0];
      }
      n = l;
    }
    n == null && (n = ""), t = n;
  }
  n = Zt(t), e.defaultValue = n, l = e.textContent, l === n && l !== "" && l !== null && (e.value = l), kc(e);
}
function ai(e, t) {
  if (t) {
    var n = e.firstChild;
    if (n && n === e.lastChild && n.nodeType === 3) {
      n.nodeValue = t;
      return;
    }
  }
  e.textContent = t;
}
var ax = new Set(
  "animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(
    " "
  )
);
function ef(e, t, n) {
  var l = t.indexOf("--") === 0;
  n == null || typeof n == "boolean" || n === "" ? l ? e.setProperty(t, "") : t === "float" ? e.cssFloat = "" : e[t] = "" : l ? e.setProperty(t, n) : typeof n != "number" || n === 0 || ax.has(t) ? t === "float" ? e.cssFloat = n : e[t] = ("" + n).trim() : e[t] = n + "px";
}
function A0(e, t, n) {
  if (t != null && typeof t != "object")
    throw Error(A(62));
  if (e = e.style, n != null) {
    for (var l in n)
      !n.hasOwnProperty(l) || t != null && t.hasOwnProperty(l) || (l.indexOf("--") === 0 ? e.setProperty(l, "") : l === "float" ? e.cssFloat = "" : e[l] = "", je = !0);
    for (var a in t)
      l = t[a], t.hasOwnProperty(a) && n[a] !== l && (ef(e, a, l), je = !0);
  } else
    for (var i in t)
      t.hasOwnProperty(i) && ef(e, i, t[i]);
}
function Bu(e) {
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
var ix = /* @__PURE__ */ new Map([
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
]), sx = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
function oo(e) {
  return sx.test("" + e) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : e;
}
function On() {
}
var Ec = null;
function Uu(e) {
  return e = e.target || e.srcElement || window, e.correspondingUseElement && (e = e.correspondingUseElement), e.nodeType === 3 ? e.parentNode : e;
}
var Aa = null, Za = null;
function tf(e) {
  var t = xi(e);
  if (t && (e = t.stateNode)) {
    var n = e[qt] || null;
    e: switch (e = t.stateNode, t.type) {
      case "input":
        if (Tc(
          e,
          n.value,
          n.defaultValue,
          n.defaultValue,
          n.checked,
          n.defaultChecked,
          n.type,
          n.name
        ), t = n.name, n.type === "radio" && t != null) {
          for (n = e; n.parentNode; ) n = n.parentNode;
          for (n = n.querySelectorAll(
            'input[name="' + un(
              "" + t
            ) + '"][type="radio"]'
          ), t = 0; t < n.length; t++) {
            var l = n[t];
            if (l !== e && l.form === e.form) {
              var a = l[qt] || null;
              if (!a) throw Error(A(90));
              Tc(
                l,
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
          for (t = 0; t < n.length; t++)
            l = n[t], l.form === e.form && E0(l);
        }
        break e;
      case "textarea":
        R0(e, n.value, n.defaultValue);
        break e;
      case "select":
        t = n.value, t != null && Qa(e, !!n.multiple, t, !1);
    }
  }
}
var Ar = !1;
function D0(e, t, n) {
  if (Ar) return e(t, n);
  Ar = !0;
  try {
    var l = e(t);
    return l;
  } finally {
    if (Ar = !1, (Aa !== null || Za !== null) && (Sr(), Aa && (t = Aa, e = Za, Za = Aa = null, tf(t), e)))
      for (t = 0; t < e.length; t++) tf(e[t]);
  }
}
function ss(e, t) {
  var n = e.stateNode;
  if (n === null) return null;
  var l = n[qt] || null;
  if (l === null) return null;
  n = l[t];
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
      (l = !l.disabled) || (e = e.type, l = !(e === "button" || e === "input" || e === "select" || e === "textarea")), e = !l;
      break e;
    default:
      e = !1;
  }
  if (e) return null;
  if (n && typeof n != "function")
    throw Error(
      A(231, t, typeof n)
    );
  return n;
}
var ll = !(typeof window > "u" || typeof window.document > "u" || typeof window.document.createElement > "u"), Mc = !1;
if (ll)
  try {
    var ki = {};
    Object.defineProperty(ki, "passive", {
      get: function() {
        Mc = !0;
      }
    }), window.addEventListener("test", ki, ki), window.removeEventListener("test", ki, ki);
  } catch {
    Mc = !1;
  }
var _l = null, Hu = null, ro = null;
function $0() {
  if (ro) return ro;
  var e, t = Hu, n = t.length, l, a = "value" in _l ? _l.value : _l.textContent, i = a.length;
  for (e = 0; e < n && t[e] === a[e]; e++) ;
  var o = n - e;
  for (l = 1; l <= o && t[n - l] === a[i - l]; l++) ;
  return ro = a.slice(e, 1 < l ? 1 - l : void 0);
}
function co(e) {
  var t = e.keyCode;
  return "charCode" in e ? (e = e.charCode, e === 0 && t === 13 && (e = 13)) : e = t, e === 10 && (e = 13), 32 <= e || e === 13 ? e : 0;
}
function Vs() {
  return !0;
}
function nf() {
  return !1;
}
function At(e) {
  function t(n, l, a, i, o) {
    this._reactName = n, this._targetInst = a, this.type = l, this.nativeEvent = i, this.target = o, this.currentTarget = null;
    for (var r in e)
      e.hasOwnProperty(r) && (n = e[r], this[r] = n ? n(i) : i[r]);
    return this.isDefaultPrevented = (i.defaultPrevented != null ? i.defaultPrevented : i.returnValue === !1) ? Vs : nf, this.isPropagationStopped = nf, this;
  }
  return $e(t.prototype, {
    preventDefault: function() {
      this.defaultPrevented = !0;
      var n = this.nativeEvent;
      n && (n.preventDefault ? n.preventDefault() : typeof n.returnValue != "unknown" && (n.returnValue = !1), this.isDefaultPrevented = Vs);
    },
    stopPropagation: function() {
      var n = this.nativeEvent;
      n && (n.stopPropagation ? n.stopPropagation() : typeof n.cancelBubble != "unknown" && (n.cancelBubble = !0), this.isPropagationStopped = Vs);
    },
    persist: function() {
    },
    isPersistent: Vs
  }), t;
}
var Xl = {
  eventPhase: 0,
  bubbles: 0,
  cancelable: 0,
  timeStamp: function(e) {
    return e.timeStamp || Date.now();
  },
  defaultPrevented: 0,
  isTrusted: 0
}, rr = At(Xl), ks = $e({}, Xl, { view: 0, detail: 0 }), ox = At(ks), Dr, $r, Ti, cr = $e({}, ks, {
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
  getModifierState: qu,
  button: 0,
  buttons: 0,
  relatedTarget: function(e) {
    return e.relatedTarget === void 0 ? e.fromElement === e.srcElement ? e.toElement : e.fromElement : e.relatedTarget;
  },
  movementX: function(e) {
    return "movementX" in e ? e.movementX : (e !== Ti && (Ti && e.type === "mousemove" ? (Dr = e.screenX - Ti.screenX, $r = e.screenY - Ti.screenY) : $r = Dr = 0, Ti = e), Dr);
  },
  movementY: function(e) {
    return "movementY" in e ? e.movementY : $r;
  }
}), lf = At(cr), rx = $e({}, cr, { dataTransfer: 0 }), cx = At(rx), ux = $e({}, ks, { relatedTarget: 0 }), Lr = At(ux), dx = $e({}, Xl, {
  animationName: 0,
  elapsedTime: 0,
  pseudoElement: 0
}), fx = At(dx), hx = $e({}, Xl, {
  clipboardData: function(e) {
    return "clipboardData" in e ? e.clipboardData : window.clipboardData;
  }
}), mx = At(hx), px = $e({}, Xl, { data: 0 }), af = At(px), gx = {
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
}, xx = {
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
}, vx = {
  Alt: "altKey",
  Control: "ctrlKey",
  Meta: "metaKey",
  Shift: "shiftKey"
};
function yx(e) {
  var t = this.nativeEvent;
  return t.getModifierState ? t.getModifierState(e) : (e = vx[e]) ? !!t[e] : !1;
}
function qu() {
  return yx;
}
var bx = $e({}, ks, {
  key: function(e) {
    if (e.key) {
      var t = gx[e.key] || e.key;
      if (t !== "Unidentified") return t;
    }
    return e.type === "keypress" ? (e = co(e), e === 13 ? "Enter" : String.fromCharCode(e)) : e.type === "keydown" || e.type === "keyup" ? xx[e.keyCode] || "Unidentified" : "";
  },
  code: 0,
  location: 0,
  ctrlKey: 0,
  shiftKey: 0,
  altKey: 0,
  metaKey: 0,
  repeat: 0,
  locale: 0,
  getModifierState: qu,
  charCode: function(e) {
    return e.type === "keypress" ? co(e) : 0;
  },
  keyCode: function(e) {
    return e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
  },
  which: function(e) {
    return e.type === "keypress" ? co(e) : e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
  }
}), Sx = At(bx), jx = $e({}, cr, {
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
}), sf = At(jx), wx = $e({}, Xl, { submitter: 0 }), _x = At(wx), zx = $e({}, ks, {
  touches: 0,
  targetTouches: 0,
  changedTouches: 0,
  altKey: 0,
  metaKey: 0,
  ctrlKey: 0,
  shiftKey: 0,
  getModifierState: qu
}), Cx = At(zx), Nx = $e({}, Xl, {
  propertyName: 0,
  elapsedTime: 0,
  pseudoElement: 0
}), kx = At(Nx), Tx = $e({}, cr, {
  deltaX: function(e) {
    return "deltaX" in e ? e.deltaX : "wheelDeltaX" in e ? -e.wheelDeltaX : 0;
  },
  deltaY: function(e) {
    return "deltaY" in e ? e.deltaY : "wheelDeltaY" in e ? -e.wheelDeltaY : "wheelDelta" in e ? -e.wheelDelta : 0;
  },
  deltaZ: 0,
  deltaMode: 0
}), Ex = At(Tx), Mx = $e({}, Xl, {
  newState: 0,
  oldState: 0,
  source: 0
}), Rx = At(Mx), Ox = [9, 13, 27, 32], Gu = ll && "CompositionEvent" in window, Yi = null;
ll && "documentMode" in document && (Yi = document.documentMode);
var Ax = ll && "TextEvent" in window && !Yi, L0 = ll && (!Gu || Yi && 8 < Yi && 11 >= Yi), of = " ", rf = !1;
function B0(e, t) {
  switch (e) {
    case "keyup":
      return Ox.indexOf(t.keyCode) !== -1;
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
function U0(e) {
  return e = e.detail, typeof e == "object" && "data" in e ? e.data : null;
}
var Da = !1;
function Dx(e, t) {
  switch (e) {
    case "compositionend":
      return U0(t);
    case "keypress":
      return t.which !== 32 ? null : (rf = !0, of);
    case "textInput":
      return e = t.data, e === of && rf ? null : e;
    default:
      return null;
  }
}
function $x(e, t) {
  if (Da)
    return e === "compositionend" || !Gu && B0(e, t) ? (e = $0(), ro = Hu = _l = null, Da = !1, e) : null;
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
      return L0 && t.locale !== "ko" ? null : t.data;
    default:
      return null;
  }
}
var Lx = {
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
function cf(e) {
  var t = e && e.nodeName && e.nodeName.toLowerCase();
  return t === "input" ? !!Lx[e.type] : t === "textarea";
}
function H0(e, t, n, l) {
  Aa ? Za ? Za.push(l) : Za = [l] : Aa = l, t = Po(t, "onChange"), 0 < t.length && (n = new rr(
    "onChange",
    "change",
    null,
    n,
    l
  ), e.push({ event: n, listeners: t }));
}
var Xi = null, os = null;
function Bx(e) {
  Dp(e, 0);
}
function ur(e) {
  var t = Hi(e);
  if (E0(t)) return e;
}
function uf(e, t) {
  if (e === "change") return t;
}
var q0 = !1;
if (ll) {
  var Br;
  if (ll) {
    var Ur = "oninput" in document;
    if (!Ur) {
      var df = document.createElement("div");
      df.setAttribute("oninput", "return;"), Ur = typeof df.oninput == "function";
    }
    Br = Ur;
  } else Br = !1;
  q0 = Br && (!document.documentMode || 9 < document.documentMode);
}
function ff() {
  Xi && (Xi.detachEvent("onpropertychange", G0), os = Xi = null);
}
function G0(e) {
  if (e.propertyName === "value" && ur(os)) {
    var t = [];
    H0(
      t,
      os,
      e,
      Uu(e)
    ), D0(Bx, t);
  }
}
function Ux(e, t, n) {
  e === "focusin" ? (ff(), Xi = t, os = n, Xi.attachEvent("onpropertychange", G0)) : e === "focusout" && ff();
}
function Hx(e) {
  if (e === "selectionchange" || e === "keyup" || e === "keydown")
    return ur(os);
}
function qx(e, t) {
  if (e === "click") return ur(t);
}
function Gx(e, t) {
  if (e === "input" || e === "change")
    return ur(t);
}
function Vx(e, t) {
  return e === t && (e !== 0 || 1 / e === 1 / t) || e !== e && t !== t;
}
var tn = typeof Object.is == "function" ? Object.is : Vx;
function rs(e, t) {
  if (tn(e, t)) return !0;
  if (typeof e != "object" || e === null || typeof t != "object" || t === null)
    return !1;
  var n = Object.keys(e), l = Object.keys(t);
  if (n.length !== l.length) return !1;
  for (l = 0; l < n.length; l++) {
    var a = n[l];
    if (!Nc.call(t, a) || !tn(e[a], t[a]))
      return !1;
  }
  return !0;
}
function Rc(e) {
  if (e = e || (typeof document < "u" ? document : void 0), typeof e > "u") return null;
  try {
    return e.activeElement || e.body;
  } catch {
    return e.body;
  }
}
function hf(e) {
  for (; e && e.firstChild; ) e = e.firstChild;
  return e;
}
function mf(e, t) {
  var n = hf(e);
  e = 0;
  for (var l; n; ) {
    if (n.nodeType === 3) {
      if (l = e + n.textContent.length, e <= t && l >= t)
        return { node: n, offset: t - e };
      e = l;
    }
    e: {
      for (; n; ) {
        if (n.nextSibling) {
          n = n.nextSibling;
          break e;
        }
        n = n.parentNode;
      }
      n = void 0;
    }
    n = hf(n);
  }
}
function V0(e, t) {
  return e && t ? e === t ? !0 : e && e.nodeType === 3 ? !1 : t && t.nodeType === 3 ? V0(e, t.parentNode) : "contains" in e ? e.contains(t) : e.compareDocumentPosition ? !!(e.compareDocumentPosition(t) & 16) : !1 : !1;
}
function Y0(e) {
  e = e != null && e.ownerDocument != null && e.ownerDocument.defaultView != null ? e.ownerDocument.defaultView : window;
  for (var t = Rc(e.document); t instanceof e.HTMLIFrameElement; ) {
    try {
      var n = typeof t.contentWindow.location.href == "string";
    } catch {
      n = !1;
    }
    if (n) e = t.contentWindow;
    else break;
    t = Rc(e.document);
  }
  return t;
}
function Vu(e) {
  var t = e && e.nodeName && e.nodeName.toLowerCase();
  return t && (t === "input" && (e.type === "text" || e.type === "search" || e.type === "tel" || e.type === "url" || e.type === "password") || t === "textarea" || e.contentEditable === "true");
}
var Yx = ll && "documentMode" in document && 11 >= document.documentMode, $a = null, Oc = null, Qi = null, Ac = !1;
function pf(e, t, n) {
  var l = n.window === n ? n.document : n.nodeType === 9 ? n : n.ownerDocument;
  Ac || $a == null || $a !== Rc(l) || (l = $a, "selectionStart" in l && Vu(l) ? l = { start: l.selectionStart, end: l.selectionEnd } : (l = (l.ownerDocument && l.ownerDocument.defaultView || window).getSelection(), l = {
    anchorNode: l.anchorNode,
    anchorOffset: l.anchorOffset,
    focusNode: l.focusNode,
    focusOffset: l.focusOffset
  }), Qi && rs(Qi, l) || (Qi = l, l = Po(Oc, "onSelect"), 0 < l.length && (t = new rr(
    "onSelect",
    "select",
    null,
    t,
    n
  ), e.push({ event: t, listeners: l }), t.target = $a)));
}
function Zl(e, t) {
  var n = {};
  return n[e.toLowerCase()] = t.toLowerCase(), n["Webkit" + e] = "webkit" + t, n["Moz" + e] = "moz" + t, n;
}
var La = {
  animationend: Zl("Animation", "AnimationEnd"),
  animationiteration: Zl("Animation", "AnimationIteration"),
  animationstart: Zl("Animation", "AnimationStart"),
  transitionrun: Zl("Transition", "TransitionRun"),
  transitionstart: Zl("Transition", "TransitionStart"),
  transitioncancel: Zl("Transition", "TransitionCancel"),
  transitionend: Zl("Transition", "TransitionEnd")
}, Hr = {}, X0 = {};
ll && (X0 = document.createElement("div").style, "AnimationEvent" in window || (delete La.animationend.animation, delete La.animationiteration.animation, delete La.animationstart.animation), "TransitionEvent" in window || delete La.transitionend.transition);
function va(e) {
  if (Hr[e]) return Hr[e];
  if (!La[e]) return e;
  var t = La[e], n;
  for (n in t)
    if (t.hasOwnProperty(n) && n in X0)
      return Hr[e] = t[n];
  return e;
}
var Q0 = va("animationend"), Z0 = va("animationiteration"), K0 = va("animationstart"), Xx = va("transitionrun"), Qx = va("transitionstart"), Zx = va("transitioncancel"), F0 = va("transitionend"), J0 = /* @__PURE__ */ new Map(), Dc = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(
  " "
);
Dc.push("scrollEnd");
function _n(e, t) {
  J0.set(e, t), xa(t, [e]);
}
var Kx = 0;
function al(e, t) {
  if (e.name != null && e.name !== "auto") return e.name;
  if (t.autoName !== null) return t.autoName;
  e = wn.identifierPrefix;
  var n = Kx++;
  return e = "_" + e + "t_" + n.toString(32) + "_", t.autoName = e;
}
function gf(e) {
  if (e == null || typeof e == "string")
    return e;
  var t = null, n = ei;
  if (n !== null)
    for (var l = 0; l < n.length; l++) {
      var a = e[n[l]];
      if (a != null) {
        if (a === "none") return "none";
        t = t == null ? a : t + (" " + a);
      }
    }
  return t ?? e.default;
}
function dl(e, t) {
  return e = gf(e), t = gf(t), t == null ? e === "auto" ? null : e : t === "auto" ? null : t;
}
var Ro = typeof reportError == "function" ? reportError : function(e) {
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
}, on = [], Ba = 0, Yu = 0;
function dr() {
  for (var e = Ba, t = Yu = Ba = 0; t < e; ) {
    var n = on[t];
    on[t++] = null;
    var l = on[t];
    on[t++] = null;
    var a = on[t];
    on[t++] = null;
    var i = on[t];
    if (on[t++] = null, l !== null && a !== null) {
      var o = l.pending;
      o === null ? a.next = a : (a.next = o.next, o.next = a), l.pending = a;
    }
    i !== 0 && I0(n, a, i);
  }
}
function fr(e, t, n, l) {
  on[Ba++] = e, on[Ba++] = t, on[Ba++] = n, on[Ba++] = l, Yu |= l, e.lanes |= l, e = e.alternate, e !== null && (e.lanes |= l);
}
function Xu(e, t, n, l) {
  return fr(e, t, n, l), Oo(e);
}
function ya(e, t) {
  return fr(e, null, null, t), Oo(e);
}
function I0(e, t, n) {
  e.lanes |= n;
  var l = e.alternate;
  l !== null && (l.lanes |= n);
  for (var a = !1, i = e.return; i !== null; )
    i.childLanes |= n, l = i.alternate, l !== null && (l.childLanes |= n), i.tag === 22 && (e = i.stateNode, e === null || e._visibility & 1 || (a = !0)), e = i, i = i.return;
  return e.tag === 3 ? (i = e.stateNode, a && t !== null && (a = 31 - Pt(n), e = i.hiddenUpdates, l = e[a], l === null ? e[a] = [t] : l.push(t), t.lane = n | 536870912), i) : null;
}
function Oo(e) {
  if (50 < ns)
    throw ns = 0, bo = null, Error(A(185));
  for (var t = e.return; t !== null; )
    e = t, t = e.return;
  return e.tag === 3 ? e.stateNode : null;
}
var Ua = {};
function Fx(e, t, n, l) {
  this.tag = e, this.key = n, this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null, this.index = 0, this.refCleanup = this.ref = null, this.pendingProps = t, this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null, this.mode = l, this.subtreeFlags = this.flags = 0, this.deletions = null, this.childLanes = this.lanes = 0, this.alternate = null;
}
function Bt(e, t, n, l) {
  return new Fx(e, t, n, l);
}
function Qu(e) {
  return e = e.prototype, !(!e || !e.isReactComponent);
}
function el(e, t) {
  var n = e.alternate;
  return n === null ? (n = Bt(
    e.tag,
    t,
    e.key,
    e.mode
  ), n.elementType = e.elementType, n.type = e.type, n.stateNode = e.stateNode, n.alternate = e, e.alternate = n) : (n.pendingProps = t, n.type = e.type, n.flags = 0, n.subtreeFlags = 0, n.deletions = null), n.flags = e.flags & 1206910976, n.childLanes = e.childLanes, n.lanes = e.lanes, n.child = e.child, n.memoizedProps = e.memoizedProps, n.memoizedState = e.memoizedState, n.updateQueue = e.updateQueue, t = e.dependencies, n.dependencies = t === null ? null : { lanes: t.lanes, firstContext: t.firstContext }, n.sibling = e.sibling, n.index = e.index, n.ref = e.ref, n.refCleanup = e.refCleanup, n;
}
function W0(e, t) {
  e.flags &= 1206910978;
  var n = e.alternate;
  return n === null ? (e.childLanes = 0, e.lanes = t, e.child = null, e.subtreeFlags = 0, e.memoizedProps = null, e.memoizedState = null, e.updateQueue = null, e.dependencies = null, e.stateNode = null) : (e.childLanes = n.childLanes, e.lanes = n.lanes, e.child = n.child, e.subtreeFlags = 0, e.deletions = null, e.memoizedProps = n.memoizedProps, e.memoizedState = n.memoizedState, e.updateQueue = n.updateQueue, e.type = n.type, t = n.dependencies, e.dependencies = t === null ? null : {
    lanes: t.lanes,
    firstContext: t.firstContext
  }), e;
}
function uo(e, t, n, l, a, i) {
  var o = 0;
  if (l = e, typeof l == "function") Qu(l) && (o = 1);
  else if (typeof l == "string")
    o = wy(
      e,
      n,
      $n.current
    ) ? 26 : e === "html" || e === "head" || e === "body" ? 27 : 5;
  else
    e: switch (l) {
      case jc:
        return e = Bt(31, n, t, a), e.elementType = jc, e.lanes = i, e;
      case Ra:
        return aa(n.children, a, i, t);
      case p0:
        o = 8, a |= 24;
        break;
      case yc:
        return e = Bt(12, n, t, a | 2), e.elementType = yc, e.lanes = i, e;
      case bc:
        return e = Bt(13, n, t, a), e.elementType = bc, e.lanes = i, e;
      case Sc:
        return e = Bt(19, n, t, a), e.elementType = Sc, e.lanes = i, e;
      case $g:
      case wc:
        return e = a | 32, e = Bt(30, n, t, e), e.elementType = wc, e.lanes = i, e.stateNode = {
          autoName: null,
          paired: null,
          clones: null,
          ref: null
        }, e;
      default:
        if (typeof l == "object" && l !== null)
          switch (l.$$typeof) {
            case Rn:
              o = 10;
              break e;
            case g0:
              o = 9;
              break e;
            case Ou:
              o = 11;
              break e;
            case Au:
              o = 14;
              break e;
            case bl:
              o = 16, l = null;
              break e;
          }
        o = 29, n = Error(
          A(130, e === null ? "null" : typeof e, "")
        ), l = null;
    }
  return t = Bt(o, n, t, a), t.elementType = e, t.type = l, t.lanes = i, t;
}
function aa(e, t, n, l) {
  return e = Bt(7, e, l, t), e.lanes = n, e;
}
function qr(e, t, n) {
  return e = Bt(6, e, null, t), e.lanes = n, e;
}
function P0(e) {
  var t = Bt(18, null, null, 0);
  return t.stateNode = e, t;
}
function Gr(e, t, n) {
  return t = Bt(
    4,
    e.children !== null ? e.children : [],
    e.key,
    t
  ), t.lanes = n, t.stateNode = {
    containerInfo: e.containerInfo,
    pendingChildren: null,
    implementation: e.implementation
  }, t;
}
var xf = /* @__PURE__ */ new WeakMap();
function dn(e, t) {
  if (typeof e == "object" && e !== null) {
    var n = xf.get(e);
    return n !== void 0 ? n : (t = {
      value: e,
      source: t,
      stack: Zd(t)
    }, xf.set(e, t), t);
  }
  return {
    value: e,
    source: t,
    stack: Zd(t)
  };
}
var Ha = [], qa = 0, Ao = null, cs = 0, rn = [], cn = 0, Hl = null, An = 1, Dn = "";
function In(e, t) {
  Ha[qa++] = cs, Ha[qa++] = Ao, Ao = e, cs = t;
}
function em(e, t, n) {
  rn[cn++] = An, rn[cn++] = Dn, rn[cn++] = Hl, Hl = e;
  var l = An;
  e = Dn;
  var a = 32 - Pt(l) - 1;
  l &= ~(1 << a), n += 1;
  var i = 32 - Pt(t) + a;
  if (30 < i) {
    var o = a - a % 5;
    i = (l & (1 << o) - 1).toString(32), l >>= o, a -= o, An = 1 << 32 - Pt(t) + a | n << a | l, Dn = i + e;
  } else
    An = 1 << i | n << a | l, Dn = e;
}
function hr(e) {
  e.return !== null && (In(e, 1), em(e, 1, 0));
}
function Zu(e) {
  for (; e === Ao; )
    Ao = Ha[--qa], Ha[qa] = null, cs = Ha[--qa], Ha[qa] = null;
  for (; e === Hl; )
    Hl = rn[--cn], rn[cn] = null, Dn = rn[--cn], rn[cn] = null, An = rn[--cn], rn[cn] = null;
}
function tm(e, t) {
  rn[cn++] = An, rn[cn++] = Dn, rn[cn++] = Hl, An = t.id, Dn = t.overflow, Hl = e;
}
var ft = null, Ue = null, me = !1, Ml = null, fn = !1, $c = Error(A(519));
function ql(e) {
  var t = Error(
    A(
      418,
      1 < arguments.length && arguments[1] !== void 0 && arguments[1] ? "text" : "HTML",
      ""
    )
  );
  throw us(dn(t, e)), $c;
}
function vf(e) {
  var t = e.stateNode, n = e.type, l = e.memoizedProps;
  switch (t[xt] = e, t[qt] = l, n) {
    case "dialog":
      pe("cancel", t), pe("close", t);
      break;
    case "iframe":
    case "object":
    case "embed":
      pe("load", t);
      break;
    case "video":
    case "audio":
      for (n = 0; n < ms.length; n++)
        pe(ms[n], t);
      break;
    case "source":
      pe("error", t);
      break;
    case "img":
    case "image":
    case "link":
      pe("error", t), pe("load", t);
      break;
    case "details":
      pe("toggle", t);
      break;
    case "input":
      pe("invalid", t), M0(
        t,
        l.value,
        l.defaultValue,
        l.checked,
        l.defaultChecked,
        l.type,
        l.name,
        !0
      );
      break;
    case "select":
      pe("invalid", t);
      break;
    case "textarea":
      pe("invalid", t), O0(t, l.value, l.defaultValue, l.children);
  }
  n = l.children, typeof n != "string" && typeof n != "number" && typeof n != "bigint" || t.textContent === "" + n || l.suppressHydrationWarning === !0 || Lp(t.textContent, n) ? (l.popover != null && (pe("beforetoggle", t), pe("toggle", t)), l.onScroll != null && pe("scroll", t), l.onScrollEnd != null && pe("scrollend", t), l.onClick != null && (t.onclick = On), t = !0) : t = !1, t || ql(e, !0);
}
function Do(e) {
  for (ft = e.return; ft; )
    switch (ft.tag) {
      case 5:
      case 31:
      case 13:
        fn = !1;
        return;
      case 27:
      case 3:
        fn = !0;
        return;
      default:
        ft = ft.return;
    }
}
function ja(e) {
  if (e !== ft) return !1;
  if (!me) return Do(e), me = !0, !1;
  var t = e.tag, n;
  if ((n = t !== 3 && t !== 27) && ((n = t === 5) && (n = e.type, n = !(n !== "form" && n !== "button") || bu(e.type, e.memoizedProps)), n = !n), n && Ue && ql(e), Do(e), t === 13) {
    if (e = e.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(A(317));
    Ue = fh(e);
  } else if (t === 31) {
    if (e = e.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(A(317));
    Ue = fh(e);
  } else
    t === 27 ? (t = Ue, Ql(e.type) ? (e = _u, _u = null, Ue = e) : Ue = t) : Ue = ft ? hn(e.stateNode.nextSibling) : null;
  return !0;
}
function ra() {
  Ue = ft = null, me = !1;
}
function Vr() {
  var e = Ml;
  return e !== null && ($t === null ? $t = e : $t.push.apply(
    $t,
    e
  ), Ml = null), e;
}
function us(e) {
  Ml === null ? Ml = [e] : Ml.push(e);
}
var Lc = Gn(null), ba = null, Pn = null;
function zl(e, t, n) {
  He(Lc, t._currentValue), t._currentValue = n;
}
function tl(e) {
  e._currentValue = Lc.current, yt(Lc);
}
function fo(e, t, n) {
  for (; e !== null; ) {
    var l = e.alternate;
    if ((e.childLanes & t) !== t ? (e.childLanes |= t, l !== null && (l.childLanes |= t)) : l !== null && (l.childLanes & t) !== t && (l.childLanes |= t), e === n) break;
    e = e.return;
  }
}
function Bc(e, t, n, l) {
  var a = e.child;
  for (a !== null && (a.return = e); a !== null; ) {
    var i = a.dependencies;
    if (i !== null) {
      var o = a.child;
      i = i.firstContext;
      e: for (; i !== null; ) {
        var r = i;
        i = a;
        for (var c = 0; c < t.length; c++)
          if (r.context === t[c]) {
            i.lanes |= n, r = i.alternate, r !== null && (r.lanes |= n), fo(
              i.return,
              n,
              e
            ), l || (o = null);
            break e;
          }
        i = r.next;
      }
    } else if (a.tag === 18) {
      if (o = a.return, o === null) throw Error(A(341));
      o.lanes |= n, i = o.alternate, i !== null && (i.lanes |= n), fo(o, n, e), o = null;
    } else
      a.tag === 13 && a.memoizedState !== null && a.memoizedState.dehydrated === null ? (a.lanes |= n, o = a.alternate, o !== null && (o.lanes |= n), fo(
        a.return,
        n,
        e
      ), o = a.child, o = o !== null ? o.sibling : null) : o = a.child;
    if (o !== null) o.return = a;
    else
      for (o = a; o !== null; ) {
        if (o === e) {
          o = null;
          break;
        }
        if (a = o.sibling, a !== null) {
          a.return = o.return, o = a;
          break;
        }
        o = o.return;
      }
    a = o;
  }
}
function ca(e, t, n, l) {
  e = null;
  for (var a = t, i = !1; a !== null; ) {
    if (!i) {
      if (a.flags & 524288) i = !0;
      else if (a.flags & 262144) break;
    }
    if (a.tag === 10) {
      var o = a.alternate;
      if (o === null) throw Error(A(387));
      if (o = o.memoizedProps, o !== null) {
        var r = a.type;
        tn(a.pendingProps.value, o.value) || (e !== null ? e.push(r) : e = [r]);
      }
    } else if (a === No.current) {
      if (o = a.alternate, o === null) throw Error(A(387));
      o.memoizedState.memoizedState !== a.memoizedState.memoizedState && (e !== null ? e.push(fi) : e = [fi]);
    }
    a = a.return;
  }
  return e !== null && Bc(
    t,
    e,
    n,
    l
  ), t.flags |= 262144, e !== null;
}
function $o(e) {
  for (e = e.firstContext; e !== null; ) {
    if (!tn(
      e.context._currentValue,
      e.memoizedValue
    ))
      return !0;
    e = e.next;
  }
  return !1;
}
function ua(e) {
  ba = e, Pn = null, e = e.dependencies, e !== null && (e.firstContext = null);
}
function vt(e) {
  return nm(ba, e);
}
function Ys(e, t) {
  return ba === null && ua(e), nm(e, t);
}
function nm(e, t) {
  var n = t._currentValue;
  if (t = { context: t, memoizedValue: n, next: null }, Pn === null) {
    if (e === null) throw Error(A(308));
    Pn = t, e.dependencies = { lanes: 0, firstContext: t }, e.flags |= 524288;
  } else Pn = Pn.next = t;
  return n;
}
var Jx = typeof AbortController < "u" ? AbortController : function() {
  var e = [], t = this.signal = {
    aborted: !1,
    addEventListener: function(n, l) {
      e.push(l);
    }
  };
  this.abort = function() {
    t.aborted = !0, e.forEach(function(n) {
      return n();
    });
  };
}, Ix = rt.unstable_scheduleCallback, Wx = rt.unstable_NormalPriority, lt = {
  $$typeof: Rn,
  Consumer: null,
  Provider: null,
  _currentValue: null,
  _currentValue2: null,
  _threadCount: 0
};
function Ku() {
  return {
    controller: new Jx(),
    data: /* @__PURE__ */ new Map(),
    refCount: 0
  };
}
function Ts(e) {
  e.refCount--, e.refCount === 0 && Ix(Wx, function() {
    e.controller.abort();
  });
}
function yf(e, t) {
  if (e.pendingLanes & 4194048) {
    var n = e.transitionTypes;
    for (n === null && (n = e.transitionTypes = []), e = 0; e < t.length; e++) {
      var l = t[e];
      n.indexOf(l) === -1 && n.push(l);
    }
  }
}
var qi = null;
function Px(e) {
  var t = e.transitionTypes;
  return e.transitionTypes = null, t;
}
var Zi = null, Uc = 0, da = 0, Ka = null;
function ev(e, t) {
  if (Zi === null) {
    var n = Zi = [];
    Uc = 0, da = jd(), Ka = {
      status: "pending",
      value: void 0,
      then: function(l) {
        n.push(l);
      }
    };
  }
  return Uc++, t.then(bf, bf), t;
}
function bf() {
  if (--Uc === 0 && (qi = null, Zi !== null)) {
    Ka !== null && (Ka.status = "fulfilled");
    var e = Zi;
    Zi = null, da = 0, Ka = null;
    for (var t = 0; t < e.length; t++) (0, e[t])();
  }
}
function tv(e, t) {
  var n = [], l = {
    status: "pending",
    value: null,
    reason: null,
    then: function(a) {
      n.push(a);
    }
  };
  return e.then(
    function() {
      l.status = "fulfilled", l.value = t;
      for (var a = 0; a < n.length; a++) (0, n[a])(t);
    },
    function(a) {
      for (l.status = "rejected", l.reason = a, a = 0; a < n.length; a++)
        (0, n[a])(void 0);
    }
  ), l;
}
var Sf = oe.S;
oe.S = function(e, t) {
  if (bp = It(), typeof t == "object" && t !== null && typeof t.then == "function" && ev(e, t), qi !== null)
    for (var n = ci; n !== null; )
      yf(n, qi), n = n.next;
  if (n = e.types, n !== null) {
    for (var l = ci; l !== null; )
      yf(l, n), l = l.next;
    if (da !== 0) {
      l = qi, l === null && (l = qi = []);
      for (var a = 0; a < n.length; a++) {
        var i = n[a];
        l.indexOf(i) === -1 && l.push(i);
      }
    }
  }
  Sf !== null && Sf(e, t);
};
var ia = Gn(null);
function Fu() {
  var e = ia.current;
  return e !== null ? e : De.pooledCache;
}
function ho(e, t) {
  t === null ? He(ia, ia.current) : He(ia, t.pool);
}
function lm() {
  var e = Fu();
  return e === null ? null : { parent: lt._currentValue, pool: e };
}
var vi = Error(A(460)), Ju = Error(A(474)), mr = Error(A(542)), Lo = { then: function() {
} };
function jf(e) {
  return e = e.status, e === "fulfilled" || e === "rejected";
}
function am(e, t, n) {
  switch (n = e[n], n === void 0 ? e.push(t) : n !== t && (t.then(On, On), t = n), t.status) {
    case "fulfilled":
      return t.value;
    case "rejected":
      throw e = t.reason, _f(e), e === void 0 && !("reason" in t) ? Error(A(600)) : e;
    default:
      if (typeof t.status == "string") t.then(On, On);
      else {
        if (e = De, e !== null && 100 < e.shellSuspendCounter)
          throw Error(A(482));
        e = t, e.status = "pending", e.then(
          function(l) {
            if (t.status === "pending") {
              var a = t;
              a.status = "fulfilled", a.value = l;
            }
          },
          function(l) {
            if (t.status === "pending") {
              var a = t;
              a.status = "rejected", a.reason = l;
            }
          }
        );
      }
      switch (t.status) {
        case "fulfilled":
          return t.value;
        case "rejected":
          throw e = t.reason, _f(e), e;
      }
      throw sa = t, vi;
  }
}
function Wl(e) {
  try {
    var t = e._init;
    return t(e._payload);
  } catch (n) {
    throw n !== null && typeof n == "object" && typeof n.then == "function" ? (sa = n, vi) : n;
  }
}
var sa = null;
function wf() {
  if (sa === null) throw Error(A(459));
  var e = sa;
  return sa = null, e;
}
function _f(e) {
  if (e === vi || e === mr)
    throw Error(A(483));
}
var Fa = null, ds = 0;
function Xs(e) {
  var t = ds;
  return ds += 1, Fa === null && (Fa = []), am(Fa, e, t);
}
function pl(e, t) {
  t = t.props.ref, e.ref = t !== void 0 ? t : null;
}
function Qs(e, t) {
  throw t.$$typeof === Dg ? Error(A(525)) : (e = Object.prototype.toString.call(t), Error(
    A(
      31,
      e === "[object Object]" ? "object with keys {" + Object.keys(t).join(", ") + "}" : e
    )
  ));
}
function im(e) {
  function t(y, p) {
    if (e) {
      var x = y.deletions;
      x === null ? (y.deletions = [p], y.flags |= 16) : x.push(p);
    }
  }
  function n(y, p) {
    if (!e) return null;
    for (; p !== null; )
      t(y, p), p = p.sibling;
    return null;
  }
  function l(y) {
    for (var p = /* @__PURE__ */ new Map(); y !== null; )
      y.key === null ? p.set(y.index, y) : p.set(y.key, y), y = y.sibling;
    return p;
  }
  function a(y, p) {
    return y = el(y, p), y.index = 0, y.sibling = null, y;
  }
  function i(y, p, x) {
    return y.index = x, e ? (x = y.alternate, x !== null ? (x = x.index, x < p ? (y.flags |= 2, p) : x) : (y.flags |= 134217730, p)) : (y.flags |= 1048576, p);
  }
  function o(y) {
    return e && y.alternate === null && (y.flags |= 134217730), y;
  }
  function r(y, p, x, b) {
    return p === null || p.tag !== 6 ? (p = qr(x, y.mode, b), p.return = y, p) : (p = a(p, x), p.return = y, p);
  }
  function c(y, p, x, b) {
    var w = x.type;
    return w === Ra ? (y = d(
      y,
      p,
      x.props.children,
      b,
      x.key
    ), pl(y, x), y) : p !== null && (p.elementType === w || typeof w == "object" && w !== null && w.$$typeof === bl && Wl(w) === p.type) ? (p = a(p, x.props), pl(p, x), p.return = y, p) : (p = uo(
      x.type,
      x.key,
      x.props,
      null,
      y.mode,
      b
    ), pl(p, x), p.return = y, p);
  }
  function u(y, p, x, b) {
    return p === null || p.tag !== 4 || p.stateNode.containerInfo !== x.containerInfo || p.stateNode.implementation !== x.implementation ? (p = Gr(x, y.mode, b), p.return = y, p) : (p = a(p, x.children || []), p.return = y, p);
  }
  function d(y, p, x, b, w) {
    return p === null || p.tag !== 7 ? (p = aa(
      x,
      y.mode,
      b,
      w
    ), p.return = y, p) : (p = a(p, x), p.return = y, p);
  }
  function m(y, p, x) {
    if (typeof p == "string" && p !== "" || typeof p == "number" || typeof p == "bigint")
      return p = qr(
        "" + p,
        y.mode,
        x
      ), p.return = y, p;
    if (typeof p == "object" && p !== null) {
      switch (p.$$typeof) {
        case Bs:
          return x = uo(
            p.type,
            p.key,
            p.props,
            null,
            y.mode,
            x
          ), pl(x, p), x.return = y, x;
        case Bi:
          return p = Gr(
            p,
            y.mode,
            x
          ), p.return = y, p;
        case bl:
          return p = Wl(p), m(y, p, x);
      }
      if (Ui(p) || Ni(p))
        return p = aa(
          p,
          y.mode,
          x,
          null
        ), p.return = y, p;
      if (typeof p.then == "function")
        return m(y, Xs(p), x);
      if (p.$$typeof === Rn)
        return m(
          y,
          Ys(y, p),
          x
        );
      Qs(y, p);
    }
    return null;
  }
  function h(y, p, x, b) {
    var w = p !== null ? p.key : null;
    if (typeof x == "string" && x !== "" || typeof x == "number" || typeof x == "bigint")
      return w !== null ? null : r(y, p, "" + x, b);
    if (typeof x == "object" && x !== null) {
      switch (x.$$typeof) {
        case Bs:
          return x.key === w ? c(y, p, x, b) : null;
        case Bi:
          return x.key === w ? u(y, p, x, b) : null;
        case bl:
          return x = Wl(x), h(y, p, x, b);
      }
      if (Ui(x) || Ni(x))
        return w !== null ? null : d(y, p, x, b, null);
      if (typeof x.then == "function")
        return h(
          y,
          p,
          Xs(x),
          b
        );
      if (x.$$typeof === Rn)
        return h(
          y,
          p,
          Ys(y, x),
          b
        );
      Qs(y, x);
    }
    return null;
  }
  function f(y, p, x, b, w) {
    if (typeof b == "string" && b !== "" || typeof b == "number" || typeof b == "bigint")
      return y = y.get(x) || null, r(p, y, "" + b, w);
    if (typeof b == "object" && b !== null) {
      switch (b.$$typeof) {
        case Bs:
          return y = y.get(
            b.key === null ? x : b.key
          ) || null, c(p, y, b, w);
        case Bi:
          return y = y.get(
            b.key === null ? x : b.key
          ) || null, u(p, y, b, w);
        case bl:
          return b = Wl(b), f(
            y,
            p,
            x,
            b,
            w
          );
      }
      if (Ui(b) || Ni(b))
        return y = y.get(x) || null, d(p, y, b, w, null);
      if (typeof b.then == "function")
        return f(
          y,
          p,
          x,
          Xs(b),
          w
        );
      if (b.$$typeof === Rn)
        return f(
          y,
          p,
          x,
          Ys(p, b),
          w
        );
      Qs(p, b);
    }
    return null;
  }
  function g(y, p, x, b) {
    for (var w = null, T = null, N = p, _ = p = 0, R = null; N !== null && _ < x.length; _++) {
      N.index > _ ? (R = N, N = null) : R = N.sibling;
      var H = h(
        y,
        N,
        x[_],
        b
      );
      if (H === null) {
        N === null && (N = R);
        break;
      }
      e && N && H.alternate === null && t(y, N), p = i(H, p, _), T === null ? w = H : T.sibling = H, T = H, N = R;
    }
    if (_ === x.length)
      return n(y, N), me && In(y, _), w;
    if (N === null) {
      for (; _ < x.length; _++)
        N = m(y, x[_], b), N !== null && (p = i(
          N,
          p,
          _
        ), T === null ? w = N : T.sibling = N, T = N);
      return me && In(y, _), w;
    }
    for (N = l(N); _ < x.length; _++)
      R = f(
        N,
        y,
        _,
        x[_],
        b
      ), R !== null && (e && (H = R.alternate, H !== null && N.delete(H.key === null ? _ : H.key)), p = i(
        R,
        p,
        _
      ), T === null ? w = R : T.sibling = R, T = R);
    return e && N.forEach(function(D) {
      return t(y, D);
    }), me && In(y, _), w;
  }
  function S(y, p, x, b) {
    if (x == null) throw Error(A(151));
    for (var w = null, T = null, N = p, _ = p = 0, R = null, H = x.next(); N !== null && !H.done; _++, H = x.next()) {
      N.index > _ ? (R = N, N = null) : R = N.sibling;
      var D = h(y, N, H.value, b);
      if (D === null) {
        N === null && (N = R);
        break;
      }
      e && N && D.alternate === null && t(y, N), p = i(D, p, _), T === null ? w = D : T.sibling = D, T = D, N = R;
    }
    if (H.done)
      return n(y, N), me && In(y, _), w;
    if (N === null) {
      for (; !H.done; _++, H = x.next())
        H = m(y, H.value, b), H !== null && (p = i(H, p, _), T === null ? w = H : T.sibling = H, T = H);
      return me && In(y, _), w;
    }
    for (N = l(N); !H.done; _++, H = x.next())
      H = f(N, y, _, H.value, b), H !== null && (e && (R = H.alternate, R !== null && N.delete(
        R.key === null ? _ : R.key
      )), p = i(H, p, _), T === null ? w = H : T.sibling = H, T = H);
    return e && N.forEach(function(ee) {
      return t(y, ee);
    }), me && In(y, _), w;
  }
  function z(y, p, x, b) {
    if (typeof x == "object" && x !== null && x.type === Ra && x.key === null && x.props.ref === void 0 && (x = x.props.children), typeof x == "object" && x !== null) {
      switch (x.$$typeof) {
        case Bs:
          e: {
            for (var w = x.key; p !== null; ) {
              if (p.key === w) {
                if (w = x.type, w === Ra) {
                  if (p.tag === 7) {
                    n(
                      y,
                      p.sibling
                    ), b = a(
                      p,
                      x.props.children
                    ), pl(b, x), b.return = y, y = b;
                    break e;
                  }
                } else if (p.elementType === w || typeof w == "object" && w !== null && w.$$typeof === bl && Wl(w) === p.type) {
                  n(
                    y,
                    p.sibling
                  ), b = a(p, x.props), pl(b, x), b.return = y, y = b;
                  break e;
                }
                n(y, p);
                break;
              } else t(y, p);
              p = p.sibling;
            }
            x.type === Ra ? (b = aa(
              x.props.children,
              y.mode,
              b,
              x.key
            ), pl(b, x), b.return = y, y = b) : (b = uo(
              x.type,
              x.key,
              x.props,
              null,
              y.mode,
              b
            ), pl(b, x), b.return = y, y = b);
          }
          return o(y);
        case Bi:
          e: {
            for (w = x.key; p !== null; ) {
              if (p.key === w)
                if (p.tag === 4 && p.stateNode.containerInfo === x.containerInfo && p.stateNode.implementation === x.implementation) {
                  n(
                    y,
                    p.sibling
                  ), b = a(p, x.children || []), b.return = y, y = b;
                  break e;
                } else {
                  n(y, p);
                  break;
                }
              else t(y, p);
              p = p.sibling;
            }
            b = Gr(x, y.mode, b), b.return = y, y = b;
          }
          return o(y);
        case bl:
          return x = Wl(x), z(
            y,
            p,
            x,
            b
          );
      }
      if (Ui(x))
        return g(
          y,
          p,
          x,
          b
        );
      if (Ni(x)) {
        if (w = Ni(x), typeof w != "function") throw Error(A(150));
        return x = w.call(x), S(
          y,
          p,
          x,
          b
        );
      }
      if (typeof x.then == "function")
        return z(
          y,
          p,
          Xs(x),
          b
        );
      if (x.$$typeof === Rn)
        return z(
          y,
          p,
          Ys(y, x),
          b
        );
      Qs(y, x);
    }
    return typeof x == "string" && x !== "" || typeof x == "number" || typeof x == "bigint" ? (x = "" + x, p !== null && p.tag === 6 ? (n(y, p.sibling), b = a(p, x), b.return = y, y = b) : (n(y, p), b = qr(x, y.mode, b), b.return = y, y = b), o(y)) : n(y, p);
  }
  return function(y, p, x, b) {
    try {
      ds = 0;
      var w = z(
        y,
        p,
        x,
        b
      );
      return Fa = null, w;
    } catch (N) {
      if (N === vi || N === mr) throw N;
      var T = Bt(29, N, null, y.mode);
      return T.lanes = b, T.return = y, T;
    } finally {
    }
  };
}
var fa = im(!0), sm = im(!1), Sl = !1;
function Iu(e) {
  e.updateQueue = {
    baseState: e.memoizedState,
    firstBaseUpdate: null,
    lastBaseUpdate: null,
    shared: { pending: null, lanes: 0, hiddenCallbacks: null },
    callbacks: null
  };
}
function Hc(e, t) {
  e = e.updateQueue, t.updateQueue === e && (t.updateQueue = {
    baseState: e.baseState,
    firstBaseUpdate: e.firstBaseUpdate,
    lastBaseUpdate: e.lastBaseUpdate,
    shared: e.shared,
    callbacks: null
  });
}
function Rl(e) {
  return { lane: e, tag: 0, payload: null, callback: null, next: null };
}
function Ol(e, t, n) {
  var l = e.updateQueue;
  if (l === null) return null;
  if (l = l.shared, Ce & 2) {
    var a = l.pending;
    return a === null ? t.next = t : (t.next = a.next, a.next = t), l.pending = t, t = Oo(e), I0(e, null, n), t;
  }
  return fr(e, l, t, n), Oo(e);
}
function Ki(e, t, n) {
  if (t = t.updateQueue, t !== null && (t = t.shared, (n & 4194048) !== 0)) {
    var l = t.lanes;
    l &= e.pendingLanes, n |= l, t.lanes = n, w0(e, n);
  }
}
function Yr(e, t) {
  var n = e.updateQueue, l = e.alternate;
  if (l !== null && (l = l.updateQueue, n === l)) {
    var a = null, i = null;
    if (n = n.firstBaseUpdate, n !== null) {
      do {
        var o = {
          lane: n.lane,
          tag: n.tag,
          payload: n.payload,
          callback: null,
          next: null
        };
        i === null ? a = i = o : i = i.next = o, n = n.next;
      } while (n !== null);
      i === null ? a = i = t : i = i.next = t;
    } else a = i = t;
    n = {
      baseState: l.baseState,
      firstBaseUpdate: a,
      lastBaseUpdate: i,
      shared: l.shared,
      callbacks: l.callbacks
    }, e.updateQueue = n;
    return;
  }
  e = n.lastBaseUpdate, e === null ? n.firstBaseUpdate = t : e.next = t, n.lastBaseUpdate = t;
}
var qc = !1;
function Fi() {
  if (qc) {
    var e = Ka;
    if (e !== null) throw e;
  }
}
function Ji(e, t, n, l) {
  qc = !1;
  var a = e.updateQueue;
  Sl = !1;
  var i = a.firstBaseUpdate, o = a.lastBaseUpdate, r = a.shared.pending;
  if (r !== null) {
    a.shared.pending = null;
    var c = r, u = c.next;
    c.next = null, o === null ? i = u : o.next = u, o = c;
    var d = e.alternate;
    d !== null && (d = d.updateQueue, r = d.lastBaseUpdate, r !== o && (r === null ? d.firstBaseUpdate = u : r.next = u, d.lastBaseUpdate = c));
  }
  if (i !== null) {
    var m = a.baseState;
    o = 0, d = u = c = null, r = i;
    do {
      var h = r.lane & -536870913, f = h !== r.lane;
      if (f ? (xe & h) === h : (l & h) === h) {
        h !== 0 && h === da && (qc = !0), d !== null && (d = d.next = {
          lane: 0,
          tag: r.tag,
          payload: r.payload,
          callback: null,
          next: null
        });
        e: {
          var g = e, S = r;
          h = t;
          var z = n;
          switch (S.tag) {
            case 1:
              if (g = S.payload, typeof g == "function") {
                m = g.call(z, m, h);
                break e;
              }
              m = g;
              break e;
            case 3:
              g.flags = g.flags & -65537 | 128;
            case 0:
              if (g = S.payload, h = typeof g == "function" ? g.call(z, m, h) : g, h == null) break e;
              m = $e({}, m, h);
              break e;
            case 2:
              Sl = !0;
          }
        }
        h = r.callback, h !== null && (e.flags |= 64, f && (e.flags |= 8192), f = a.callbacks, f === null ? a.callbacks = [h] : f.push(h));
      } else
        f = {
          lane: h,
          tag: r.tag,
          payload: r.payload,
          callback: r.callback,
          next: null
        }, d === null ? (u = d = f, c = m) : d = d.next = f, o |= h;
      if (r = r.next, r === null) {
        if (r = a.shared.pending, r === null)
          break;
        f = r, r = f.next, f.next = null, a.lastBaseUpdate = f, a.shared.pending = null;
      }
    } while (!0);
    d === null && (c = m), a.baseState = c, a.firstBaseUpdate = u, a.lastBaseUpdate = d, i === null && (a.shared.lanes = 0), Yl |= o, e.lanes = o, e.memoizedState = m;
  }
}
function om(e, t) {
  if (typeof e != "function")
    throw Error(A(191, e));
  e.call(t);
}
function rm(e, t) {
  var n = e.callbacks;
  if (n !== null)
    for (e.callbacks = null, e = 0; e < n.length; e++)
      om(n[e], t);
}
var Gl = Gn(null), Bo = Gn(0);
function zf(e, t) {
  e = rl, He(Bo, e), He(Gl, t), rl = e | t.baseLanes;
}
function Gc() {
  He(Bo, rl), He(Gl, Gl.current);
}
function Wu() {
  rl = Bo.current, yt(Gl), yt(Bo);
}
var jt = Gn(null), zt = null;
function Al(e) {
  var t = e.alternate;
  He(bt, bt.current & 1), He(jt, e), zt === null && (t === null || Gl.current !== null || t.memoizedState !== null) && (zt = e);
}
function Vc(e) {
  He(bt, bt.current), He(jt, e), zt === null && (zt = e);
}
function cm(e) {
  e.tag === 22 ? (He(bt, bt.current), He(jt, e), zt === null && (zt = e)) : Dl();
}
function Dl() {
  He(bt, bt.current), He(jt, jt.current);
}
function Kt(e) {
  yt(jt), zt === e && (zt = null), yt(bt);
}
var bt = Gn(0);
function fs(e, t) {
  He(jt, jt.current), He(bt, t);
}
function Pu(e) {
  yt(bt), yt(jt), zt === e && (zt = null);
}
function Uo(e) {
  for (var t = e; t !== null; ) {
    if (t.tag === 13) {
      var n = t.memoizedState;
      if (n !== null && (n = n.dehydrated, n === null || wu(n) || Cd(n)))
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
var il = 0, de = null, Ae = null, nt = null, Ho = !1, Ja = !1, ha = !1, qo = 0, hs = 0, Ia = null, nv = 0;
function Xe() {
  throw Error(A(321));
}
function ed(e, t) {
  if (t === null) return !1;
  for (var n = 0; n < t.length && n < e.length; n++)
    if (!tn(e[n], t[n])) return !1;
  return !0;
}
function td(e, t, n, l, a, i) {
  return il = i, de = t, t.memoizedState = null, t.updateQueue = null, t.lanes = 0, oe.H = e === null || e.memoizedState === null ? Hm : qm, ha = !1, i = n(l, a), ha = !1, Ja && (i = dm(
    t,
    n,
    l,
    a
  )), um(e), i;
}
function um(e) {
  oe.H = Go;
  var t = Ae !== null && Ae.next !== null;
  if (il = 0, nt = Ae = de = null, Ho = !1, hs = 0, Ia = null, t) throw Error(A(300));
  e === null || at || (e = e.dependencies, e !== null && $o(e) && (at = !0));
}
function dm(e, t, n, l) {
  de = e;
  var a = 0;
  do {
    if (Ja && (Ia = null), hs = 0, Ja = !1, 25 <= a) throw Error(A(301));
    if (a += 1, nt = Ae = null, e.updateQueue != null) {
      var i = e.updateQueue;
      i.lastEffect = null, i.events = null, i.stores = null, i.memoCache != null && (i.memoCache.index = 0);
    }
    oe.H = uv, i = t(n, l);
  } while (Ja);
  return i;
}
function lv() {
  var e = oe.H, t = e.useState()[0];
  return t = typeof t.then == "function" ? Es(t) : t, e = e.useState()[0], (Ae !== null ? Ae.memoizedState : null) !== e && (de.flags |= 1024), t;
}
function nd() {
  var e = qo !== 0;
  return qo = 0, e;
}
function ld(e, t, n) {
  t.updateQueue = e.updateQueue, t.flags &= -2053, e.lanes &= ~n;
}
function ad(e) {
  if (Ho) {
    for (e = e.memoizedState; e !== null; ) {
      var t = e.queue;
      t !== null && (t.pending = null), e = e.next;
    }
    Ho = !1;
  }
  il = 0, nt = Ae = de = null, Ja = !1, hs = qo = 0, Ia = null;
}
function Rt() {
  var e = {
    memoizedState: null,
    baseState: null,
    baseQueue: null,
    queue: null,
    next: null
  };
  return nt === null ? de.memoizedState = nt = e : nt = nt.next = e, nt;
}
function Ie() {
  if (Ae === null) {
    var e = de.alternate;
    e = e !== null ? e.memoizedState : null;
  } else e = Ae.next;
  var t = nt === null ? de.memoizedState : nt.next;
  if (t !== null)
    nt = t, Ae = e;
  else {
    if (e === null)
      throw de.alternate === null ? Error(A(467)) : Error(A(310));
    Ae = e, e = {
      memoizedState: Ae.memoizedState,
      baseState: Ae.baseState,
      baseQueue: Ae.baseQueue,
      queue: Ae.queue,
      next: null
    }, nt === null ? de.memoizedState = nt = e : nt = nt.next = e;
  }
  return nt;
}
function pr() {
  return { lastEffect: null, events: null, stores: null, memoCache: null };
}
function Es(e) {
  var t = hs;
  return hs += 1, Ia === null && (Ia = []), e = am(Ia, e, t), t = de, (nt === null ? t.memoizedState : nt.next) === null && (t = t.alternate, oe.H = t === null || t.memoizedState === null ? Hm : qm), e;
}
function gr(e) {
  if (e !== null && typeof e == "object") {
    if (typeof e.then == "function") return Es(e);
    if (e.$$typeof === Bg) return;
    if (e.$$typeof === Rn) return vt(e);
  }
  throw Error(A(438, String(e)));
}
function id(e) {
  var t = null, n = de.updateQueue;
  if (n !== null && (t = n.memoCache), t == null) {
    var l = de.alternate;
    l !== null && (l = l.updateQueue, l !== null && (l = l.memoCache, l != null && (t = {
      data: l.data.map(function(a) {
        return a.slice();
      }),
      index: 0
    })));
  }
  if (t == null && (t = { data: [], index: 0 }), n === null && (n = pr(), de.updateQueue = n), n.memoCache = t, n = t.data[t.index], n === void 0)
    for (n = t.data[t.index] = Array(e), l = 0; l < e; l++)
      n[l] = Lg;
  return t.index++, n;
}
function sl(e, t) {
  return typeof t == "function" ? t(e) : t;
}
function mo(e) {
  var t = Ie();
  return sd(t, Ae, e);
}
function sd(e, t, n) {
  var l = e.queue;
  if (l === null) throw Error(A(311));
  l.lastRenderedReducer = n;
  var a = e.baseQueue, i = l.pending;
  if (i !== null) {
    if (a !== null) {
      var o = a.next;
      a.next = i.next, i.next = o;
    }
    t.baseQueue = a = i, l.pending = null;
  }
  if (i = e.baseState, a === null) e.memoizedState = i;
  else {
    t = a.next;
    var r = o = null, c = null, u = t, d = !1;
    do {
      var m = u.lane & -536870913;
      if (m !== u.lane ? (xe & m) === m : (il & m) === m) {
        var h = u.revertLane;
        if (h === 0)
          c !== null && (c = c.next = {
            lane: 0,
            revertLane: 0,
            gesture: null,
            action: u.action,
            hasEagerState: u.hasEagerState,
            eagerState: u.eagerState,
            next: null
          }), m === da && (d = !0);
        else if ((il & h) === h) {
          u = u.next, h === da && (d = !0);
          continue;
        } else
          m = {
            lane: 0,
            revertLane: u.revertLane,
            gesture: null,
            action: u.action,
            hasEagerState: u.hasEagerState,
            eagerState: u.eagerState,
            next: null
          }, c === null ? (r = c = m, o = i) : c = c.next = m, de.lanes |= h, Yl |= h;
        m = u.action, ha && n(i, m), i = u.hasEagerState ? u.eagerState : n(i, m);
      } else
        h = {
          lane: m,
          revertLane: u.revertLane,
          gesture: u.gesture,
          action: u.action,
          hasEagerState: u.hasEagerState,
          eagerState: u.eagerState,
          next: null
        }, c === null ? (r = c = h, o = i) : c = c.next = h, de.lanes |= m, Yl |= m;
      u = u.next;
    } while (u !== null && u !== t);
    if (c === null ? o = i : c.next = r, !tn(i, e.memoizedState) && (at = !0, d && (n = Ka, n !== null)))
      throw n;
    e.memoizedState = i, e.baseState = o, e.baseQueue = c, l.lastRenderedState = i;
  }
  return a === null && (l.lanes = 0), [e.memoizedState, l.dispatch];
}
function Xr(e) {
  var t = Ie(), n = t.queue;
  if (n === null) throw Error(A(311));
  n.lastRenderedReducer = e;
  var l = n.dispatch, a = n.pending, i = t.memoizedState;
  if (a !== null) {
    n.pending = null;
    var o = a = a.next;
    do
      i = e(i, o.action), o = o.next;
    while (o !== a);
    tn(i, t.memoizedState) || (at = !0), t.memoizedState = i, t.baseQueue === null && (t.baseState = i), n.lastRenderedState = i;
  }
  return [i, l];
}
function fm(e, t, n) {
  var l = de, a = Ie(), i = me;
  if (i) {
    if (n === void 0) throw Error(A(407));
    n = n();
  } else n = t();
  var o = !tn(
    (Ae || a).memoizedState,
    n
  );
  if (o && (a.memoizedState = n, at = !0), a = a.queue, od(pm.bind(null, l, a, e), [
    e
  ]), e = a.getSnapshot !== t || o || nt !== null && (nt.memoizedState.tag & 1) !== 0, ii(
    e ? 9 : 8,
    { destroy: void 0 },
    mm.bind(null, l, a, n, t),
    null
  ), e) {
    if (l.flags |= 2048, De === null) throw Error(A(349));
    i || il & 127 || hm(l, t, n);
  }
  return n;
}
function hm(e, t, n) {
  e.flags |= 16384, e = { getSnapshot: t, value: n }, t = de.updateQueue, t === null ? (t = pr(), de.updateQueue = t, t.stores = [e]) : (n = t.stores, n === null ? t.stores = [e] : n.push(e));
}
function mm(e, t, n, l) {
  t.value = n, t.getSnapshot = l, gm(t) && xm(e);
}
function pm(e, t, n) {
  return n(function() {
    gm(t) && xm(e);
  });
}
function gm(e) {
  var t = e.getSnapshot;
  e = e.value;
  try {
    var n = t();
    return !tn(e, n);
  } catch {
    return !0;
  }
}
function xm(e) {
  var t = ya(e, 2);
  t !== null && Ut(t, e, 2);
}
function Yc(e) {
  var t = Rt();
  if (typeof e == "function") {
    var n = e;
    if (e = n(), ha) {
      wl(!0);
      try {
        n();
      } finally {
        wl(!1);
      }
    }
  }
  return t.memoizedState = t.baseState = e, t.queue = {
    pending: null,
    lanes: 0,
    dispatch: null,
    lastRenderedReducer: sl,
    lastRenderedState: e
  }, t;
}
function vm(e, t, n, l) {
  return e.baseState = n, sd(
    e,
    Ae,
    typeof l == "function" ? l : sl
  );
}
function av(e, t, n, l, a) {
  if (vr(e)) throw Error(A(485));
  if (e = t.action, e !== null) {
    var i = {
      payload: a,
      action: e,
      next: null,
      isTransition: !0,
      status: "pending",
      value: null,
      reason: null,
      listeners: [],
      then: function(o) {
        i.listeners.push(o);
      }
    };
    oe.T !== null ? n(!0) : i.isTransition = !1, l(i), n = t.pending, n === null ? (i.next = t.pending = i, ym(t, i)) : (i.next = n.next, t.pending = n.next = i);
  }
}
function ym(e, t) {
  var n = t.action, l = t.payload, a = e.state;
  if (t.isTransition) {
    var i = oe.T, o = {};
    o.types = i !== null ? i.types : null, oe.T = o;
    try {
      var r = n(a, l), c = oe.S;
      c !== null && c(o, r), Cf(e, t, r);
    } catch (u) {
      Xc(e, t, u);
    } finally {
      i !== null && o.types !== null && (i.types = o.types), oe.T = i;
    }
  } else
    try {
      i = n(a, l), Cf(e, t, i);
    } catch (u) {
      Xc(e, t, u);
    }
}
function Cf(e, t, n) {
  n !== null && typeof n == "object" && typeof n.then == "function" ? n.then(
    function(l) {
      Nf(e, t, l);
    },
    function(l) {
      return Xc(e, t, l);
    }
  ) : Nf(e, t, n);
}
function Nf(e, t, n) {
  t.status = "fulfilled", t.value = n, bm(t), e.state = n, t = e.pending, t !== null && (n = t.next, n === t ? e.pending = null : (n = n.next, t.next = n, ym(e, n)));
}
function Xc(e, t, n) {
  var l = e.pending;
  if (e.pending = null, l !== null) {
    l = l.next;
    do
      t.status = "rejected", t.reason = n, bm(t), t = t.next;
    while (t !== l);
  }
  e.action = null;
}
function bm(e) {
  e = e.listeners;
  for (var t = 0; t < e.length; t++) (0, e[t])();
}
function Sm(e, t) {
  return t;
}
function kf(e, t) {
  if (me) {
    var n = De.formState;
    if (n !== null) {
      e: {
        var l = de;
        if (me) {
          if (Ue) {
            t: {
              for (var a = Ue, i = fn; a.nodeType !== 8; ) {
                if (!i) {
                  a = null;
                  break t;
                }
                if (a = hn(
                  a.nextSibling
                ), a === null) {
                  a = null;
                  break t;
                }
              }
              i = a.data, a = i === "F!" || i === "F" ? a : null;
            }
            if (a) {
              Ue = hn(
                a.nextSibling
              ), l = a.data === "F!";
              break e;
            }
          }
          ql(l);
        }
        l = !1;
      }
      l && (t = n[0]);
    }
  }
  return n = Rt(), n.memoizedState = n.baseState = t, l = {
    pending: null,
    lanes: 0,
    dispatch: null,
    lastRenderedReducer: Sm,
    lastRenderedState: t
  }, n.queue = l, n = Lm.bind(
    null,
    de,
    l
  ), l.dispatch = n, l = Yc(!1), i = dd.bind(
    null,
    de,
    !1,
    l.queue
  ), l = Rt(), a = {
    state: t,
    dispatch: null,
    action: e,
    pending: null
  }, l.queue = a, n = av.bind(
    null,
    de,
    a,
    i,
    n
  ), a.dispatch = n, l.memoizedState = e, [t, n, !1];
}
function Tf(e) {
  var t = Ie();
  return jm(t, Ae, e);
}
function jm(e, t, n) {
  if (t = sd(
    e,
    t,
    Sm
  )[0], e = mo(sl)[0], typeof t == "object" && t !== null && typeof t.then == "function")
    try {
      var l = Es(t);
    } catch (o) {
      throw o === vi ? mr : o;
    }
  else l = t;
  t = Ie();
  var a = t.queue, i = a.dispatch;
  return n !== t.memoizedState && (de.flags |= 2048, ii(
    9,
    { destroy: void 0 },
    iv.bind(null, a, n),
    null
  )), [l, i, e];
}
function iv(e, t) {
  e.action = t;
}
function Ef(e) {
  var t = Ie(), n = Ae;
  if (n !== null)
    return jm(t, n, e);
  Ie(), t = t.memoizedState, n = Ie();
  var l = n.queue.dispatch;
  return n.memoizedState = e, [t, l, !1];
}
function ii(e, t, n, l) {
  return e = { tag: e, create: n, deps: l, inst: t, next: null }, t = de.updateQueue, t === null && (t = pr(), de.updateQueue = t), n = t.lastEffect, n === null ? t.lastEffect = e.next = e : (l = n.next, n.next = e, e.next = l, t.lastEffect = e), e;
}
function wm() {
  return Ie().memoizedState;
}
function po(e, t, n, l) {
  var a = Rt();
  de.flags |= e, a.memoizedState = ii(
    1 | t,
    { destroy: void 0 },
    n,
    l === void 0 ? null : l
  );
}
function xr(e, t, n, l) {
  var a = Ie();
  l = l === void 0 ? null : l;
  var i = a.memoizedState.inst;
  Ae !== null && l !== null && ed(l, Ae.memoizedState.deps) ? a.memoizedState = ii(t, i, n, l) : (de.flags |= e, a.memoizedState = ii(
    1 | t,
    i,
    n,
    l
  ));
}
function Mf(e, t) {
  po(8390656, 8, e, t);
}
function od(e, t) {
  xr(2048, 8, e, t);
}
function sv(e) {
  de.flags |= 4;
  var t = de.updateQueue;
  if (t === null)
    t = pr(), de.updateQueue = t, t.events = [e];
  else {
    var n = t.events;
    n === null ? t.events = [e] : n.push(e);
  }
}
function _m(e) {
  var t = Ie().memoizedState;
  return sv({ ref: t, nextImpl: e }), function() {
    if (Ce & 2) throw Error(A(440));
    return t.impl.apply(void 0, arguments);
  };
}
function zm(e, t) {
  return xr(4, 2, e, t);
}
function Cm(e, t) {
  return xr(4, 4, e, t);
}
function Nm(e, t) {
  if (typeof t == "function") {
    e = e();
    var n = t(e);
    return function() {
      typeof n == "function" ? n() : t(null);
    };
  }
  if (t != null)
    return e = e(), t.current = e, function() {
      t.current = null;
    };
}
function km(e, t, n) {
  n = n != null ? n.concat([e]) : null, xr(4, 4, Nm.bind(null, t, e), n);
}
function rd() {
}
function Tm(e, t) {
  var n = Ie();
  t = t === void 0 ? null : t;
  var l = n.memoizedState;
  return t !== null && ed(t, l[1]) ? l[0] : (n.memoizedState = [e, t], e);
}
function Em(e, t) {
  var n = Ie();
  t = t === void 0 ? null : t;
  var l = n.memoizedState;
  if (t !== null && ed(t, l[1]))
    return l[0];
  if (l = e(), ha) {
    wl(!0);
    try {
      e();
    } finally {
      wl(!1);
    }
  }
  return n.memoizedState = [l, t], l;
}
function cd(e, t, n) {
  return n === void 0 || il & 1073741824 && !(xe & 261930) ? e.memoizedState = t : (e.memoizedState = n, e = jp(), de.lanes |= e, Yl |= e, n);
}
function Mm(e, t, n, l) {
  return tn(n, t) ? n : Gl.current !== null ? (e = cd(e, n, l), tn(e, t) || (at = !0), e) : !(il & 106) || il & 1073741824 && !(xe & 261930) ? (at = !0, e.memoizedState = n) : (e = jp(), de.lanes |= e, Yl |= e, t);
}
function Rm(e, t, n, l, a) {
  var i = Ne.p;
  Ne.p = i !== 0 && 8 > i ? i : 8;
  var o = oe.T, r = {};
  r.types = o !== null ? o.types : null, oe.T = r, dd(e, !1, t, n);
  try {
    var c = a(), u = oe.S;
    if (u !== null && u(r, c), c !== null && typeof c == "object" && typeof c.then == "function") {
      var d = tv(
        c,
        l
      );
      Ii(
        e,
        t,
        d,
        en(e)
      );
    } else
      Ii(
        e,
        t,
        l,
        en(e)
      );
  } catch (m) {
    Ii(
      e,
      t,
      { then: function() {
      }, status: "rejected", reason: m },
      en()
    );
  } finally {
    Ne.p = i, o !== null && r.types !== null && (o.types = r.types), oe.T = o;
  }
}
function ov() {
}
function Qc(e, t, n, l) {
  if (e.tag !== 5) throw Error(A(476));
  var a = Om(e).queue;
  Rm(
    e,
    a,
    t,
    la,
    n === null ? ov : function() {
      return Am(e), n(l);
    }
  );
}
function Om(e) {
  var t = e.memoizedState;
  if (t !== null) return t;
  t = {
    memoizedState: la,
    baseState: la,
    baseQueue: null,
    queue: {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: sl,
      lastRenderedState: la
    },
    next: null
  };
  var n = {};
  return t.next = {
    memoizedState: n,
    baseState: n,
    baseQueue: null,
    queue: {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: sl,
      lastRenderedState: n
    },
    next: null
  }, e.memoizedState = t, e = e.alternate, e !== null && (e.memoizedState = t), t;
}
function Am(e) {
  var t = Om(e);
  t.next === null && (t = e.alternate.memoizedState), Ii(
    e,
    t.next.queue,
    {},
    en()
  );
}
function ud() {
  return vt(fi);
}
function Dm() {
  return Ie().memoizedState;
}
function $m() {
  return Ie().memoizedState;
}
function rv(e) {
  for (var t = e.return; t !== null; ) {
    switch (t.tag) {
      case 24:
      case 3:
        var n = en();
        e = Rl(n);
        var l = Ol(t, e, n);
        l !== null && (Ut(l, t, n), Ki(l, t, n)), t = { cache: Ku() }, e.payload = t;
        return;
    }
    t = t.return;
  }
}
function cv(e, t, n) {
  var l = en();
  n = {
    lane: l,
    revertLane: 0,
    gesture: null,
    action: n,
    hasEagerState: !1,
    eagerState: null,
    next: null
  }, vr(e) ? Bm(t, n) : (n = Xu(e, t, n, l), n !== null && (Ut(n, e, l), Um(n, t, l)));
}
function Lm(e, t, n) {
  var l = en();
  Ii(e, t, n, l);
}
function Ii(e, t, n, l) {
  var a = {
    lane: l,
    revertLane: 0,
    gesture: null,
    action: n,
    hasEagerState: !1,
    eagerState: null,
    next: null
  };
  if (vr(e)) Bm(t, a);
  else {
    var i = e.alternate;
    if (e.lanes === 0 && (i === null || i.lanes === 0) && (i = t.lastRenderedReducer, i !== null))
      try {
        var o = t.lastRenderedState, r = i(o, n);
        if (a.hasEagerState = !0, a.eagerState = r, tn(r, o))
          return fr(e, t, a, 0), De === null && dr(), !1;
      } catch {
      } finally {
      }
    if (n = Xu(e, t, a, l), n !== null)
      return Ut(n, e, l), Um(n, t, l), !0;
  }
  return !1;
}
function dd(e, t, n, l) {
  if (l = {
    lane: 2,
    revertLane: jd(),
    gesture: null,
    action: l,
    hasEagerState: !1,
    eagerState: null,
    next: null
  }, vr(e)) {
    if (t) throw Error(A(479));
  } else
    t = Xu(
      e,
      n,
      l,
      2
    ), t !== null && Ut(t, e, 2);
}
function vr(e) {
  var t = e.alternate;
  return e === de || t !== null && t === de;
}
function Bm(e, t) {
  Ja = Ho = !0;
  var n = e.pending;
  n === null ? t.next = t : (t.next = n.next, n.next = t), e.pending = t;
}
function Um(e, t, n) {
  if (n & 4194048) {
    var l = t.lanes;
    l &= e.pendingLanes, n |= l, t.lanes = n, w0(e, n);
  }
}
var Go = {
  readContext: vt,
  use: gr,
  useCallback: Xe,
  useContext: Xe,
  useEffect: Xe,
  useImperativeHandle: Xe,
  useLayoutEffect: Xe,
  useInsertionEffect: Xe,
  useMemo: Xe,
  useReducer: Xe,
  useRef: Xe,
  useState: Xe,
  useDebugValue: Xe,
  useDeferredValue: Xe,
  useTransition: Xe,
  useSyncExternalStore: Xe,
  useId: Xe,
  useHostTransitionStatus: Xe,
  useFormState: Xe,
  useActionState: Xe,
  useOptimistic: Xe,
  useMemoCache: Xe,
  useCacheRefresh: Xe,
  useEffectEvent: Xe
}, Hm = {
  readContext: vt,
  use: gr,
  useCallback: function(e, t) {
    return Rt().memoizedState = [
      e,
      t === void 0 ? null : t
    ], e;
  },
  useContext: vt,
  useEffect: Mf,
  useImperativeHandle: function(e, t, n) {
    n = n != null ? n.concat([e]) : null, po(
      4194308,
      4,
      Nm.bind(null, t, e),
      n
    );
  },
  useLayoutEffect: function(e, t) {
    return po(4194308, 4, e, t);
  },
  useInsertionEffect: function(e, t) {
    po(4, 2, e, t);
  },
  useMemo: function(e, t) {
    var n = Rt();
    t = t === void 0 ? null : t;
    var l = e();
    if (ha) {
      wl(!0);
      try {
        e();
      } finally {
        wl(!1);
      }
    }
    return n.memoizedState = [l, t], l;
  },
  useReducer: function(e, t, n) {
    var l = Rt();
    if (n !== void 0) {
      var a = n(t);
      if (ha) {
        wl(!0);
        try {
          n(t);
        } finally {
          wl(!1);
        }
      }
    } else a = t;
    return l.memoizedState = l.baseState = a, e = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: e,
      lastRenderedState: a
    }, l.queue = e, e = e.dispatch = cv.bind(
      null,
      de,
      e
    ), [l.memoizedState, e];
  },
  useRef: function(e) {
    var t = Rt();
    return e = { current: e }, t.memoizedState = e;
  },
  useState: function(e) {
    e = Yc(e);
    var t = e.queue, n = Lm.bind(null, de, t);
    return t.dispatch = n, [e.memoizedState, n];
  },
  useDebugValue: rd,
  useDeferredValue: function(e, t) {
    var n = Rt();
    return cd(n, e, t);
  },
  useTransition: function() {
    var e = Yc(!1);
    return e = Rm.bind(
      null,
      de,
      e.queue,
      !0,
      !1
    ), Rt().memoizedState = e, [!1, e];
  },
  useSyncExternalStore: function(e, t, n) {
    var l = de, a = Rt();
    if (me) {
      if (n === void 0)
        throw Error(A(407));
      n = n();
    } else {
      if (n = t(), De === null)
        throw Error(A(349));
      xe & 127 || hm(l, t, n);
    }
    a.memoizedState = n;
    var i = { value: n, getSnapshot: t };
    return a.queue = i, Mf(pm.bind(null, l, i, e), [
      e
    ]), l.flags |= 2048, ii(
      9,
      { destroy: void 0 },
      mm.bind(
        null,
        l,
        i,
        n,
        t
      ),
      null
    ), n;
  },
  useId: function() {
    var e = Rt(), t = De.identifierPrefix;
    if (me) {
      var n = Dn, l = An;
      n = (l & ~(1 << 32 - Pt(l) - 1)).toString(32) + n, t = "_" + t + "R_" + n, n = qo++, 0 < n && (t += "H" + n.toString(32)), t += "_";
    } else
      n = nv++, t = "_" + t + "r_" + n.toString(32) + "_";
    return e.memoizedState = t;
  },
  useHostTransitionStatus: ud,
  useFormState: kf,
  useActionState: kf,
  useOptimistic: function(e) {
    var t = Rt();
    t.memoizedState = t.baseState = e;
    var n = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: null,
      lastRenderedState: null
    };
    return t.queue = n, t = dd.bind(
      null,
      de,
      !0,
      n
    ), n.dispatch = t, [e, t];
  },
  useMemoCache: id,
  useCacheRefresh: function() {
    return Rt().memoizedState = rv.bind(
      null,
      de
    );
  },
  useEffectEvent: function(e) {
    var t = Rt(), n = { impl: e };
    return t.memoizedState = n, function() {
      if (Ce & 2)
        throw Error(A(440));
      return n.impl.apply(void 0, arguments);
    };
  }
}, qm = {
  readContext: vt,
  use: gr,
  useCallback: Tm,
  useContext: vt,
  useEffect: od,
  useImperativeHandle: km,
  useInsertionEffect: zm,
  useLayoutEffect: Cm,
  useMemo: Em,
  useReducer: mo,
  useRef: wm,
  useState: function() {
    return mo(sl);
  },
  useDebugValue: rd,
  useDeferredValue: function(e, t) {
    var n = Ie();
    return Mm(
      n,
      Ae.memoizedState,
      e,
      t
    );
  },
  useTransition: function() {
    var e = mo(sl)[0], t = Ie().memoizedState;
    return [
      typeof e == "boolean" ? e : Es(e),
      t
    ];
  },
  useSyncExternalStore: fm,
  useId: Dm,
  useHostTransitionStatus: ud,
  useFormState: Tf,
  useActionState: Tf,
  useOptimistic: function(e, t) {
    var n = Ie();
    return vm(n, Ae, e, t);
  },
  useMemoCache: id,
  useCacheRefresh: $m,
  useEffectEvent: _m
}, uv = {
  readContext: vt,
  use: gr,
  useCallback: Tm,
  useContext: vt,
  useEffect: od,
  useImperativeHandle: km,
  useInsertionEffect: zm,
  useLayoutEffect: Cm,
  useMemo: Em,
  useReducer: Xr,
  useRef: wm,
  useState: function() {
    return Xr(sl);
  },
  useDebugValue: rd,
  useDeferredValue: function(e, t) {
    var n = Ie();
    return Ae === null ? cd(n, e, t) : Mm(
      n,
      Ae.memoizedState,
      e,
      t
    );
  },
  useTransition: function() {
    var e = Xr(sl)[0], t = Ie().memoizedState;
    return [
      typeof e == "boolean" ? e : Es(e),
      t
    ];
  },
  useSyncExternalStore: fm,
  useId: Dm,
  useHostTransitionStatus: ud,
  useFormState: Ef,
  useActionState: Ef,
  useOptimistic: function(e, t) {
    var n = Ie();
    return Ae !== null ? vm(n, Ae, e, t) : (n.baseState = e, [e, n.queue.dispatch]);
  },
  useMemoCache: id,
  useCacheRefresh: $m,
  useEffectEvent: _m
};
function Qr(e, t, n, l) {
  t = e.memoizedState, n = n(l, t), n = n == null ? t : $e({}, t, n), e.memoizedState = n, e.lanes === 0 && (e.updateQueue.baseState = n);
}
var Zc = {
  enqueueSetState: function(e, t, n) {
    e = e._reactInternals;
    var l = en(), a = Rl(l);
    a.payload = t, n != null && (a.callback = n), t = Ol(e, a, l), t !== null && (Ut(t, e, l), Ki(t, e, l));
  },
  enqueueReplaceState: function(e, t, n) {
    e = e._reactInternals;
    var l = en(), a = Rl(l);
    a.tag = 1, a.payload = t, n != null && (a.callback = n), t = Ol(e, a, l), t !== null && (Ut(t, e, l), Ki(t, e, l));
  },
  enqueueForceUpdate: function(e, t) {
    e = e._reactInternals;
    var n = en(), l = Rl(n);
    l.tag = 2, t != null && (l.callback = t), t = Ol(e, l, n), t !== null && (Ut(t, e, n), Ki(t, e, n));
  }
};
function Rf(e, t, n, l, a, i, o) {
  return e = e.stateNode, typeof e.shouldComponentUpdate == "function" ? e.shouldComponentUpdate(l, i, o) : t.prototype && t.prototype.isPureReactComponent ? !rs(n, l) || !rs(a, i) : !0;
}
function Of(e, t, n, l) {
  e = t.state, typeof t.componentWillReceiveProps == "function" && t.componentWillReceiveProps(n, l), typeof t.UNSAFE_componentWillReceiveProps == "function" && t.UNSAFE_componentWillReceiveProps(n, l), t.state !== e && Zc.enqueueReplaceState(t, t.state, null);
}
function ma(e, t) {
  var n = t;
  if ("ref" in t) {
    n = {};
    for (var l in t)
      l !== "ref" && (n[l] = t[l]);
  }
  if (e = e.defaultProps) {
    n === t && (n = $e({}, n));
    for (var a in e)
      n[a] === void 0 && (n[a] = e[a]);
  }
  return n;
}
function Gm(e) {
  Ro(e);
}
function Vm(e) {
  console.error(e);
}
function Ym(e) {
  Ro(e);
}
function Vo(e, t) {
  try {
    var n = e.onUncaughtError;
    n(t.value, { componentStack: t.stack });
  } catch (l) {
    setTimeout(function() {
      throw l;
    });
  }
}
function Af(e, t, n) {
  try {
    var l = e.onCaughtError;
    l(n.value, {
      componentStack: n.stack,
      errorBoundary: t.tag === 1 ? t.stateNode : null
    });
  } catch (a) {
    setTimeout(function() {
      throw a;
    });
  }
}
function Kc(e, t, n) {
  return n = Rl(n), n.tag = 3, n.payload = { element: null }, n.callback = function() {
    Vo(e, t);
  }, n;
}
function Xm(e) {
  return e = Rl(e), e.tag = 3, e;
}
function Qm(e, t, n, l) {
  var a = n.type.getDerivedStateFromError;
  if (typeof a == "function") {
    var i = l.value;
    e.payload = function() {
      return a(i);
    }, e.callback = function() {
      Af(t, n, l);
    };
  }
  var o = n.stateNode;
  o !== null && typeof o.componentDidCatch == "function" && (e.callback = function() {
    Af(t, n, l), typeof a != "function" && ($l === null ? $l = /* @__PURE__ */ new Set([this]) : $l.add(this));
    var r = l.stack;
    this.componentDidCatch(l.value, {
      componentStack: r !== null ? r : ""
    });
  });
}
function dv(e, t, n, l, a) {
  if (n.flags |= 32768, l !== null && typeof l == "object" && typeof l.then == "function") {
    if (t = n.alternate, t !== null && ca(
      t,
      n,
      a,
      !0
    ), n = jt.current, n !== null) {
      switch (n.tag) {
        case 31:
        case 13:
        case 19:
          return zt === null ? Io() : n.alternate === null && Qe === 0 && (Qe = 3), n.flags &= -257, n.flags |= 65536, n.lanes = a, l === Lo ? n.flags |= 16384 : (t = n.updateQueue, t === null ? n.updateQueue = /* @__PURE__ */ new Set([l]) : t.add(l), Pr(e, l, a)), !1;
        case 22:
          return n.flags |= 65536, l === Lo ? n.flags |= 16384 : (t = n.updateQueue, t === null ? (t = {
            transitions: null,
            markerInstances: null,
            retryQueue: /* @__PURE__ */ new Set([l])
          }, n.updateQueue = t) : (n = t.retryQueue, n === null ? t.retryQueue = /* @__PURE__ */ new Set([l]) : n.add(l)), Pr(e, l, a)), !1;
      }
      throw Error(A(435, n.tag));
    }
    return Pr(e, l, a), Io(), !1;
  }
  if (me)
    return t = jt.current, t !== null ? (!(t.flags & 65536) && (t.flags |= 256), t.flags |= 65536, t.lanes = a, l !== $c && (e = Error(A(422), { cause: l }), us(dn(e, n)))) : (l !== $c && (t = Error(A(423), {
      cause: l
    }), us(
      dn(t, n)
    )), e = e.current.alternate, e.flags |= 65536, a &= -a, e.lanes |= a, l = dn(l, n), a = Kc(
      e.stateNode,
      l,
      a
    ), Yr(e, a), Qe !== 4 && (Qe = 2)), !1;
  var i = Error(A(520), { cause: l });
  if (i = dn(i, n), ts === null ? ts = [i] : ts.push(i), Qe !== 4 && (Qe = 2), t === null) return !0;
  l = dn(l, n), n = t;
  do {
    switch (n.tag) {
      case 3:
        return n.flags |= 65536, e = a & -a, n.lanes |= e, e = Kc(n.stateNode, l, e), Yr(n, e), !1;
      case 1:
        if (t = n.type, i = n.stateNode, !(n.flags & 128) && (typeof t.getDerivedStateFromError == "function" || i !== null && typeof i.componentDidCatch == "function" && ($l === null || !$l.has(i))))
          return n.flags |= 65536, a &= -a, n.lanes |= a, a = Xm(a), Qm(
            a,
            e,
            n,
            l
          ), Yr(n, a), !1;
        break;
      case 22:
        if (n.memoizedState !== null)
          return n.flags |= 65536, !1;
    }
    n = n.return;
  } while (n !== null);
  return !1;
}
var fd = Error(A(461)), at = !1;
function st(e, t, n, l) {
  t.child = e === null ? sm(t, null, n, l) : fa(
    t,
    e.child,
    n,
    l
  );
}
function Df(e, t, n, l, a) {
  n = n.render;
  var i = t.ref;
  if ("ref" in l) {
    var o = {};
    for (var r in l)
      r !== "ref" && (o[r] = l[r]);
  } else o = l;
  return ua(t), l = td(
    e,
    t,
    n,
    o,
    i,
    a
  ), r = nd(), e !== null && !at ? (ld(e, t, a), ol(e, t, a)) : (me && r && hr(t), t.flags |= 1, st(e, t, l, a), t.child);
}
function $f(e, t, n, l, a) {
  if (e === null) {
    var i = n.type;
    return typeof i == "function" && !Qu(i) && i.defaultProps === void 0 && n.compare === null ? (t.tag = 15, t.type = i, Zm(
      e,
      t,
      i,
      l,
      a
    )) : (e = uo(
      n.type,
      null,
      l,
      t,
      t.mode,
      a
    ), e.ref = t.ref, e.return = t, t.child = e);
  }
  if (i = e.child, !md(e, a)) {
    var o = i.memoizedProps;
    if (n = n.compare, n = n !== null ? n : rs, n(o, l) && e.ref === t.ref)
      return ol(e, t, a);
  }
  return t.flags |= 1, e = el(i, l), e.ref = t.ref, e.return = t, t.child = e;
}
function Zm(e, t, n, l, a) {
  if (e !== null) {
    var i = e.memoizedProps;
    if (rs(i, l) && e.ref === t.ref)
      if (at = !1, t.pendingProps = l = i, md(e, a))
        e.flags & 131072 && (at = !0);
      else
        return t.lanes = e.lanes, ol(e, t, a);
  }
  return Fc(
    e,
    t,
    n,
    l,
    a
  );
}
function Km(e, t, n, l) {
  var a = l.children, i = e !== null ? e.memoizedState : null;
  if (e === null && t.stateNode === null && (t.stateNode = {
    _visibility: 1,
    _pendingMarkers: null,
    _retryCache: null,
    _transitions: null
  }), l.mode === "hidden") {
    if (t.flags & 128) {
      if (i = i !== null ? i.baseLanes | n : n, e !== null) {
        for (l = t.child = e.child, a = 0; l !== null; )
          a = a | l.lanes | l.childLanes, l = l.sibling;
        l = a & ~i;
      } else l = 0, t.child = null;
      return Lf(
        e,
        t,
        i,
        n,
        l
      );
    }
    if (n & 536870912)
      t.memoizedState = { baseLanes: 0, cachePool: null }, e !== null && ho(
        t,
        i !== null ? i.cachePool : null
      ), i !== null ? zf(t, i) : Gc(), cm(t);
    else
      return l = t.lanes = 536870912, Lf(
        e,
        t,
        i !== null ? i.baseLanes | n : n,
        n,
        l
      );
  } else
    i !== null ? (ho(t, i.cachePool), zf(t, i), Dl(), t.memoizedState = null) : (e !== null && ho(t, null), Gc(), Dl());
  return st(e, t, a, n), t.child;
}
function Wi(e, t) {
  return e !== null && e.tag === 22 || t.stateNode !== null || (t.stateNode = {
    _visibility: 1,
    _pendingMarkers: null,
    _retryCache: null,
    _transitions: null
  }), t.sibling;
}
function Lf(e, t, n, l, a) {
  var i = Fu();
  return i = i === null ? null : { parent: lt._currentValue, pool: i }, t.memoizedState = {
    baseLanes: n,
    cachePool: i
  }, e !== null && ho(t, null), Gc(), cm(t), e !== null && ca(e, t, l, !0), t.childLanes = a, null;
}
function go(e, t) {
  return t = yr(
    { mode: t.mode, children: t.children },
    e.mode
  ), t.ref = e.ref, e.child = t, t.return = e, t;
}
function Bf(e, t, n) {
  return fa(t, e.child, null, n), e = go(t, t.pendingProps), e.flags |= 2, Kt(t), t.memoizedState = null, e;
}
function fv(e, t, n) {
  var l = t.pendingProps, a = (t.flags & 128) !== 0;
  if (t.flags &= -129, e === null) {
    if (me) {
      if (l.mode === "hidden")
        return e = go(t, l), t.lanes = 536870912, e.memoizedState = { baseLanes: 0, cachePool: null }, Wi(null, e);
      if (Vc(t), (e = Ue) ? (e = Zp(
        e,
        fn
      ), e = e !== null && e.data === "&" ? e : null, e !== null && (t.memoizedState = {
        dehydrated: e,
        treeContext: Hl !== null ? { id: An, overflow: Dn } : null,
        retryLane: 536870912,
        hydrationErrors: null
      }, n = P0(e), n.return = t, t.child = n, ft = t, Ue = null)) : e = null, e === null) throw ql(t);
      return t.lanes = 536870912, null;
    }
    return go(t, l);
  }
  var i = e.memoizedState;
  if (i !== null) {
    var o = i.dehydrated;
    if (Vc(t), a)
      if (t.flags & 256)
        t.flags &= -257, t = Bf(
          e,
          t,
          n
        );
      else if (t.memoizedState !== null)
        t.child = e.child, t.flags |= 128, t = null;
      else throw Error(A(558));
    else if (at || ca(e, t, n, !1), a = (n & e.childLanes) !== 0, at || a) {
      if (Gl.current === null) {
        if (l = De, l !== null && (o = _0(l, n), o !== 0 && o !== i.retryLane))
          throw i.retryLane = o, ya(e, o), Ut(l, e, o), fd;
        Io();
      }
      t = Bf(
        e,
        t,
        n
      );
    } else
      e = i.treeContext, Ue = hn(o.nextSibling), ft = t, me = !0, Ml = null, fn = !1, e !== null && tm(t, e), t = go(t, l), t.flags |= 134221824;
    return t;
  }
  return e = el(e.child, {
    mode: l.mode,
    children: l.children
  }), e.ref = t.ref, t.child = e, e.return = t, e;
}
function ka(e, t) {
  var n = t.ref;
  if (n === null)
    e !== null && e.ref !== null && (t.flags |= 4194816);
  else {
    if (typeof n != "function" && typeof n != "object")
      throw Error(A(284));
    (e === null || e.ref !== n) && (t.flags |= 4194816);
  }
}
function Fc(e, t, n, l, a) {
  return ua(t), n = td(
    e,
    t,
    n,
    l,
    void 0,
    a
  ), l = nd(), e !== null && !at ? (ld(e, t, a), ol(e, t, a)) : (me && l && hr(t), t.flags |= 1, st(e, t, n, a), t.child);
}
function Uf(e, t, n, l, a, i) {
  return ua(t), t.updateQueue = null, n = dm(
    t,
    l,
    n,
    a
  ), um(e), l = nd(), e !== null && !at ? (ld(e, t, i), ol(e, t, i)) : (me && l && hr(t), t.flags |= 1, st(e, t, n, i), t.child);
}
function Hf(e, t, n, l, a) {
  if (ua(t), t.stateNode === null) {
    var i = Ua, o = n.contextType;
    typeof o == "object" && o !== null && (i = vt(o)), i = new n(l, i), t.memoizedState = i.state !== null && i.state !== void 0 ? i.state : null, i.updater = Zc, t.stateNode = i, i._reactInternals = t, i = t.stateNode, i.props = l, i.state = t.memoizedState, i.refs = {}, Iu(t), o = n.contextType, i.context = typeof o == "object" && o !== null ? vt(o) : Ua, i.state = t.memoizedState, o = n.getDerivedStateFromProps, typeof o == "function" && (Qr(
      t,
      n,
      o,
      l
    ), i.state = t.memoizedState), typeof n.getDerivedStateFromProps == "function" || typeof i.getSnapshotBeforeUpdate == "function" || typeof i.UNSAFE_componentWillMount != "function" && typeof i.componentWillMount != "function" || (o = i.state, typeof i.componentWillMount == "function" && i.componentWillMount(), typeof i.UNSAFE_componentWillMount == "function" && i.UNSAFE_componentWillMount(), o !== i.state && Zc.enqueueReplaceState(i, i.state, null), Ji(t, l, i, a), Fi(), i.state = t.memoizedState), typeof i.componentDidMount == "function" && (t.flags |= 4194308), l = !0;
  } else if (e === null) {
    i = t.stateNode;
    var r = t.memoizedProps, c = ma(n, r);
    i.props = c;
    var u = i.context, d = n.contextType;
    o = Ua, typeof d == "object" && d !== null && (o = vt(d));
    var m = n.getDerivedStateFromProps;
    d = typeof m == "function" || typeof i.getSnapshotBeforeUpdate == "function", r = t.pendingProps !== r, d || typeof i.UNSAFE_componentWillReceiveProps != "function" && typeof i.componentWillReceiveProps != "function" || (r || u !== o) && Of(
      t,
      i,
      l,
      o
    ), Sl = !1;
    var h = t.memoizedState;
    i.state = h, Ji(t, l, i, a), Fi(), u = t.memoizedState, r || h !== u || Sl ? (typeof m == "function" && (Qr(
      t,
      n,
      m,
      l
    ), u = t.memoizedState), (c = Sl || Rf(
      t,
      n,
      c,
      l,
      h,
      u,
      o
    )) ? (d || typeof i.UNSAFE_componentWillMount != "function" && typeof i.componentWillMount != "function" || (typeof i.componentWillMount == "function" && i.componentWillMount(), typeof i.UNSAFE_componentWillMount == "function" && i.UNSAFE_componentWillMount()), typeof i.componentDidMount == "function" && (t.flags |= 4194308)) : (typeof i.componentDidMount == "function" && (t.flags |= 4194308), t.memoizedProps = l, t.memoizedState = u), i.props = l, i.state = u, i.context = o, l = c) : (typeof i.componentDidMount == "function" && (t.flags |= 4194308), l = !1);
  } else {
    i = t.stateNode, Hc(e, t), o = t.memoizedProps, d = ma(n, o), i.props = d, m = t.pendingProps, h = i.context, u = n.contextType, c = Ua, typeof u == "object" && u !== null && (c = vt(u)), r = n.getDerivedStateFromProps, (u = typeof r == "function" || typeof i.getSnapshotBeforeUpdate == "function") || typeof i.UNSAFE_componentWillReceiveProps != "function" && typeof i.componentWillReceiveProps != "function" || (o !== m || h !== c) && Of(
      t,
      i,
      l,
      c
    ), Sl = !1, h = t.memoizedState, i.state = h, Ji(t, l, i, a), Fi();
    var f = t.memoizedState;
    o !== m || h !== f || Sl || e !== null && e.dependencies !== null && $o(e.dependencies) ? (typeof r == "function" && (Qr(
      t,
      n,
      r,
      l
    ), f = t.memoizedState), (d = Sl || Rf(
      t,
      n,
      d,
      l,
      h,
      f,
      c
    ) || e !== null && e.dependencies !== null && $o(e.dependencies)) ? (u || typeof i.UNSAFE_componentWillUpdate != "function" && typeof i.componentWillUpdate != "function" || (typeof i.componentWillUpdate == "function" && i.componentWillUpdate(l, f, c), typeof i.UNSAFE_componentWillUpdate == "function" && i.UNSAFE_componentWillUpdate(
      l,
      f,
      c
    )), typeof i.componentDidUpdate == "function" && (t.flags |= 4), typeof i.getSnapshotBeforeUpdate == "function" && (t.flags |= 1024)) : (typeof i.componentDidUpdate != "function" || o === e.memoizedProps && h === e.memoizedState || (t.flags |= 4), typeof i.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && h === e.memoizedState || (t.flags |= 1024), t.memoizedProps = l, t.memoizedState = f), i.props = l, i.state = f, i.context = c, l = d) : (typeof i.componentDidUpdate != "function" || o === e.memoizedProps && h === e.memoizedState || (t.flags |= 4), typeof i.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && h === e.memoizedState || (t.flags |= 1024), l = !1);
  }
  return i = l, ka(e, t), l = (t.flags & 128) !== 0, i || l ? (i = t.stateNode, n = l && typeof n.getDerivedStateFromError != "function" ? null : i.render(), t.flags |= 1, e !== null && l ? (t.child = fa(
    t,
    e.child,
    null,
    a
  ), t.child = fa(
    t,
    null,
    n,
    a
  )) : st(e, t, n, a), t.memoizedState = i.state, e = t.child) : e = ol(
    e,
    t,
    a
  ), e;
}
function qf(e, t, n, l) {
  return ra(), t.flags |= 256, st(e, t, n, l), t.child;
}
var Jc = {
  dehydrated: null,
  treeContext: null,
  retryLane: 0,
  hydrationErrors: null
};
function Ic(e) {
  return { baseLanes: e, cachePool: lm() };
}
function Wc(e, t, n) {
  return e = e !== null ? e.childLanes & ~n : 0, t && (e |= Jt), e;
}
function Fm(e, t, n) {
  var l = t.pendingProps, a = !1, i = (t.flags & 128) !== 0, o;
  if ((o = i) || (o = e !== null && e.memoizedState === null ? !1 : (bt.current & 2) !== 0), o && (a = !0, t.flags &= -129), o = (t.flags & 32) !== 0, t.flags &= -33, e === null) {
    if (me) {
      if (a ? Al(t) : Dl(), (e = Ue) ? (e = Zp(
        e,
        fn
      ), e = e !== null && e.data !== "&" ? e : null, e !== null && (t.memoizedState = {
        dehydrated: e,
        treeContext: Hl !== null ? { id: An, overflow: Dn } : null,
        retryLane: 536870912,
        hydrationErrors: null
      }, n = P0(e), n.return = t, t.child = n, ft = t, Ue = null)) : e = null, e === null) throw ql(t);
      return Cd(e) ? t.lanes = 32 : t.lanes = 536870912, null;
    }
    return i = l.children, l = l.fallback, a ? (Dl(), a = t.mode, i = yr(
      { mode: "hidden", children: i },
      a
    ), l = aa(
      l,
      a,
      n,
      null
    ), i.return = t, l.return = t, i.sibling = l, t.child = i, l = t.child, l.memoizedState = Ic(n), l.childLanes = Wc(
      e,
      o,
      n
    ), t.memoizedState = Jc, Wi(null, l)) : (Al(t), hd(t, i));
  }
  var r = e.memoizedState;
  if (r !== null) {
    var c = r.dehydrated;
    if (c !== null)
      return hv(
        e,
        t,
        i,
        o,
        l,
        c,
        r,
        n
      );
  }
  return a ? (Dl(), a = l.fallback, i = t.mode, r = e.child, c = r.sibling, l = el(r, {
    mode: "hidden",
    children: l.children
  }), l.subtreeFlags = r.subtreeFlags & 1206910976, c !== null ? a = el(c, a) : (a = aa(
    a,
    i,
    n,
    null
  ), a.flags |= 2), a.return = t, l.return = t, l.sibling = a, t.child = l, Wi(null, l), l = t.child, a = e.child.memoizedState, a === null ? a = Ic(n) : (i = a.cachePool, i !== null ? (r = lt._currentValue, i = i.parent !== r ? { parent: r, pool: r } : i) : i = lm(), a = {
    baseLanes: a.baseLanes | n,
    cachePool: i
  }), l.memoizedState = a, l.childLanes = Wc(
    e,
    o,
    n
  ), t.memoizedState = Jc, Wi(e.child, l)) : (Al(t), n = e.child, e = n.sibling, n = el(n, {
    mode: "visible",
    children: l.children
  }), n.return = t, n.sibling = null, e !== null && (o = t.deletions, o === null ? (t.deletions = [e], t.flags |= 16) : o.push(e)), t.child = n, t.memoizedState = null, n);
}
function hd(e, t) {
  return t = yr(
    { mode: "visible", children: t },
    e.mode
  ), t.return = e, e.child = t;
}
function yr(e, t) {
  return e = Bt(22, e, null, t), e.lanes = 0, e;
}
function Zs(e, t, n) {
  return fa(t, e.child, null, n), e = hd(
    t,
    t.pendingProps.children
  ), e.flags |= 2, t.memoizedState = null, e;
}
function hv(e, t, n, l, a, i, o, r) {
  if (n)
    return t.flags & 256 ? (Al(t), t.flags &= -257, Zs(
      e,
      t,
      r
    )) : t.memoizedState !== null ? (Dl(), t.child = e.child, t.flags |= 128, null) : (Dl(), i = a.fallback, o = t.mode, a = yr(
      { mode: "visible", children: a.children },
      o
    ), i = aa(
      i,
      o,
      r,
      null
    ), i.flags |= 2, a.return = t, i.return = t, a.sibling = i, t.child = a, fa(t, e.child, null, r), a = t.child, a.memoizedState = Ic(r), a.childLanes = Wc(
      e,
      l,
      r
    ), t.memoizedState = Jc, Wi(null, a));
  if (Al(t), Cd(i)) {
    if (l = i.nextSibling && i.nextSibling.dataset, l) var c = l.dgst;
    return l = c, l !== "" && (a = Error(A(419)), a.stack = "", a.digest = l, us({ value: a, source: null, stack: null })), Zs(
      e,
      t,
      r
    );
  }
  if (at || ca(e, t, r, !1), l = (r & e.childLanes) !== 0, at || l) {
    if (Gl.current !== null)
      return Zs(
        e,
        t,
        r
      );
    if (l = De, l !== null && (a = _0(
      l,
      r
    ), a !== 0 && a !== o.retryLane))
      throw o.retryLane = a, ya(e, a), Ut(l, e, a), fd;
    return wu(i) || Io(), Zs(
      e,
      t,
      r
    );
  }
  return wu(i) ? (t.flags |= 192, t.child = e.child, null) : (e = o.treeContext, Ue = hn(i.nextSibling), ft = t, me = !0, Ml = null, fn = !1, e !== null && tm(t, e), t = hd(
    t,
    a.children
  ), t.flags |= 134221824, t);
}
function Gf(e, t, n) {
  e.lanes |= t;
  var l = e.alternate;
  l !== null && (l.lanes |= t), fo(e.return, t, n);
}
function Vf(e) {
  for (var t = null; e !== null; ) {
    var n = e.alternate;
    n !== null && Uo(n) === null && (t = e), e = e.sibling;
  }
  return t;
}
function Ks(e, t, n, l, a, i) {
  var o = e.memoizedState;
  o === null ? e.memoizedState = {
    isBackwards: t,
    rendering: null,
    renderingStartTime: 0,
    last: l,
    tail: n,
    tailMode: a,
    treeForkCount: i
  } : (o.isBackwards = t, o.rendering = null, o.renderingStartTime = 0, o.last = l, o.tail = n, o.tailMode = a, o.treeForkCount = i);
}
function Zr(e) {
  var t = e.child;
  for (e.child = null; t !== null; ) {
    var n = t.sibling;
    t.sibling = e.child, e.child = t, t = n;
  }
}
function Pc(e, t, n) {
  var l = t.pendingProps, a = l.revealOrder, i = l.tail;
  l = l.children;
  var o = bt.current;
  if (t.flags & 128)
    return fs(t, o), null;
  var r = (o & 2) !== 0;
  if (r ? (o = o & 1 | 2, t.flags |= 128) : o &= 1, fs(t, o), a === "backwards" && e !== null ? (Zr(e), st(e, t, l, n), Zr(e)) : st(e, t, l, n), l = me ? cs : 0, !r && e !== null && e.flags & 128)
    e: for (e = t.child; e !== null; ) {
      if (e.tag === 13)
        e.memoizedState !== null && Gf(e, n, t);
      else if (e.tag === 19)
        Gf(e, n, t);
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
      n = Vf(t.child), n === null ? (a = t.child, t.child = null) : (a = n.sibling, n.sibling = null, Zr(t)), Ks(
        t,
        !0,
        a,
        null,
        i,
        l
      );
      break;
    case "unstable_legacy-backwards":
      for (n = null, a = t.child, t.child = null; a !== null; ) {
        if (e = a.alternate, e !== null && Uo(e) === null) {
          t.child = a;
          break;
        }
        e = a.sibling, a.sibling = n, n = a, a = e;
      }
      Ks(
        t,
        !0,
        n,
        null,
        i,
        l
      );
      break;
    case "together":
      Ks(
        t,
        !1,
        null,
        null,
        void 0,
        l
      );
      break;
    case "independent":
      t.memoizedState = null;
      break;
    default:
      n = Vf(t.child), n === null ? (a = t.child, t.child = null) : (a = n.sibling, n.sibling = null), Ks(
        t,
        !1,
        a,
        n,
        i,
        l
      );
  }
  return t.child;
}
function Yf(e, t, n) {
  var l = t.pendingProps;
  return zl(t, t.type, l.value), st(e, t, l.children, n), t.child;
}
function ol(e, t, n) {
  if (e !== null && (t.dependencies = e.dependencies), Yl |= t.lanes, !(n & t.childLanes))
    if (e !== null) {
      if (ca(
        e,
        t,
        n,
        !1
      ), (n & t.childLanes) === 0)
        return null;
    } else return null;
  if (e !== null && t.child !== e.child)
    throw Error(A(153));
  if (t.child !== null) {
    for (e = t.child, n = el(e, e.pendingProps), t.child = n, n.return = t; e.sibling !== null; )
      e = e.sibling, n = n.sibling = el(e, e.pendingProps), n.return = t;
    n.sibling = null;
  }
  return t.child;
}
function md(e, t) {
  return e.lanes & t ? !0 : (e = e.dependencies, !!(e !== null && $o(e)));
}
function mv(e, t, n) {
  switch (t.tag) {
    case 3:
      ko(t, t.stateNode.containerInfo), zl(t, lt, e.memoizedState.cache), ra();
      break;
    case 27:
    case 5:
      Cc(t);
      break;
    case 4:
      ko(t, t.stateNode.containerInfo);
      break;
    case 10:
      zl(
        t,
        t.type,
        t.memoizedProps.value
      );
      break;
    case 31:
      if (t.memoizedState !== null)
        return t.flags |= 128, Vc(t), null;
      break;
    case 13:
      var l = t.memoizedState;
      if (l !== null) {
        if (l.dehydrated !== null)
          return Al(t), t.flags |= 128, null;
        l = ca(
          e,
          t,
          n,
          !1
        );
        var a = t.child.childLanes;
        return l || n & a ? Fm(e, t, n) : (Al(t), e = ol(
          e,
          t,
          n
        ), e !== null ? e.sibling : null);
      }
      Al(t);
      break;
    case 19:
      if (t.flags & 128)
        return Pc(
          e,
          t,
          n
        );
      if (a = (e.flags & 128) !== 0, l = (n & t.childLanes) !== 0, l || (ca(
        e,
        t,
        n,
        !1
      ), l = (n & t.childLanes) !== 0), a) {
        if (l)
          return Pc(
            e,
            t,
            n
          );
        t.flags |= 128;
      }
      if (a = t.memoizedState, a !== null && (a.rendering = null, a.tail = null, a.lastEffect = null), fs(t, bt.current), l) break;
      return null;
    case 22:
      return t.lanes = 0, Km(
        e,
        t,
        n,
        t.pendingProps
      );
    case 24:
      zl(t, lt, e.memoizedState.cache);
  }
  return ol(e, t, n);
}
function Jm(e, t, n) {
  if (e !== null)
    if (e.memoizedProps !== t.pendingProps)
      at = !0;
    else {
      if (!md(e, n) && !(t.flags & 128))
        return at = !1, mv(
          e,
          t,
          n
        );
      at = !!(e.flags & 131072);
    }
  else
    at = !1, me && t.flags & 1048576 && em(t, cs, t.index);
  switch (t.lanes = 0, t.tag) {
    case 16:
      e: {
        var l = t.pendingProps;
        if (e = Wl(t.elementType), t.type = e, typeof e == "function")
          Qu(e) ? (l = ma(e, l), t.tag = 1, t = Hf(
            null,
            t,
            e,
            l,
            n
          )) : (t.tag = 0, t = Fc(
            null,
            t,
            e,
            l,
            n
          ));
        else {
          if (e != null) {
            var a = e.$$typeof;
            if (a === Ou) {
              t.tag = 11, t = Df(
                null,
                t,
                e,
                l,
                n
              );
              break e;
            } else if (a === Au) {
              t.tag = 14, t = $f(
                null,
                t,
                e,
                l,
                n
              );
              break e;
            } else if (a === Rn) {
              t.tag = 10, t.type = e, t = Yf(
                null,
                t,
                n
              );
              break e;
            }
          }
          throw t = _c(e) || e, Error(A(306, t, ""));
        }
      }
      return t;
    case 0:
      return Fc(
        e,
        t,
        t.type,
        t.pendingProps,
        n
      );
    case 1:
      return l = t.type, a = ma(
        l,
        t.pendingProps
      ), Hf(
        e,
        t,
        l,
        a,
        n
      );
    case 3:
      e: {
        if (ko(
          t,
          t.stateNode.containerInfo
        ), e === null) throw Error(A(387));
        l = t.pendingProps;
        var i = t.memoizedState;
        a = i.element, Hc(e, t), Ji(t, l, null, n);
        var o = t.memoizedState;
        if (l = o.cache, zl(t, lt, l), l !== i.cache && Bc(
          t,
          [lt],
          n,
          !0
        ), Fi(), l = o.element, i.isDehydrated)
          if (i = {
            element: l,
            isDehydrated: !1,
            cache: o.cache
          }, t.updateQueue.baseState = i, t.memoizedState = i, t.flags & 256) {
            t = qf(
              e,
              t,
              l,
              n
            );
            break e;
          } else if (l !== a) {
            a = dn(
              Error(A(424)),
              t
            ), us(a), t = qf(
              e,
              t,
              l,
              n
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
            for (Ue = hn(e.firstChild), ft = t, me = !0, Ml = null, fn = !0, n = sm(
              t,
              null,
              l,
              n
            ), t.child = n; n; )
              n.flags = n.flags & -3 | 134221824, n = n.sibling;
          }
        else {
          if (ra(), l === a) {
            t = ol(
              e,
              t,
              n
            );
            break e;
          }
          st(e, t, l, n);
        }
        t = t.child;
      }
      return t;
    case 26:
      return ka(e, t), e === null ? (n = ph(
        t.type,
        null,
        t.pendingProps,
        null
      )) ? t.memoizedState = n : me || (t.stateNode = Up(
        t.type,
        t.pendingProps,
        El.current,
        t
      )) : t.memoizedState = ph(
        t.type,
        e.memoizedProps,
        t.pendingProps,
        e.memoizedState
      ), null;
    case 27:
      return Cc(t), e === null && me && (l = t.stateNode = Kp(
        t.type,
        t.pendingProps,
        El.current
      ), ft = t, fn = !0, a = Ue, Ql(t.type) ? (_u = a, Ue = hn(l.firstChild)) : Ue = a), st(
        e,
        t,
        t.pendingProps.children,
        n
      ), ka(e, t), e === null && (t.flags |= 4194304), t.child;
    case 5:
      return e === null && me && ((a = l = Ue) && (l = ry(
        l,
        t.type,
        t.pendingProps,
        fn
      ), l !== null ? (t.stateNode = l, ft = t, Ue = hn(l.firstChild), fn = !1, a = !0) : a = !1), a || ql(t)), Cc(t), a = t.type, i = t.pendingProps, o = e !== null ? e.memoizedProps : null, l = i.children, bu(a, i) ? l = null : o !== null && bu(a, o) && (t.flags |= 32), t.memoizedState !== null && (a = td(
        e,
        t,
        lv,
        null,
        null,
        n
      ), fi._currentValue = a), ka(e, t), st(e, t, l, n), t.child;
    case 6:
      return e === null && me && ((e = n = Ue) && (n = cy(
        n,
        t.pendingProps,
        fn
      ), n !== null ? (t.stateNode = n, ft = t, Ue = null, e = !0) : e = !1), e || ql(t)), null;
    case 13:
      return Fm(e, t, n);
    case 4:
      return ko(
        t,
        t.stateNode.containerInfo
      ), l = t.pendingProps, e === null ? t.child = fa(
        t,
        null,
        l,
        n
      ) : st(e, t, l, n), t.child;
    case 11:
      return Df(
        e,
        t,
        t.type,
        t.pendingProps,
        n
      );
    case 7:
      return l = t.pendingProps, ka(e, t), st(e, t, l, n), t.child;
    case 8:
      return st(
        e,
        t,
        t.pendingProps.children,
        n
      ), t.child;
    case 12:
      return st(
        e,
        t,
        t.pendingProps.children,
        n
      ), t.child;
    case 10:
      return Yf(e, t, n);
    case 9:
      return a = t.type._context, l = t.pendingProps.children, ua(t), a = vt(a), l = l(a), t.flags |= 1, st(e, t, l, n), t.child;
    case 14:
      return $f(
        e,
        t,
        t.type,
        t.pendingProps,
        n
      );
    case 15:
      return Zm(
        e,
        t,
        t.type,
        t.pendingProps,
        n
      );
    case 19:
      return Pc(e, t, n);
    case 31:
      return fv(e, t, n);
    case 22:
      return Km(
        e,
        t,
        n,
        t.pendingProps
      );
    case 24:
      return ua(t), l = vt(lt), e === null ? (a = Fu(), a === null && (a = De, i = Ku(), a.pooledCache = i, i.refCount++, i !== null && (a.pooledCacheLanes |= n), a = i), t.memoizedState = { parent: l, cache: a }, Iu(t), zl(t, lt, a)) : (e.lanes & n && (Hc(e, t), Ji(t, null, null, n), Fi()), a = e.memoizedState, i = t.memoizedState, a.parent !== l ? (a = { parent: l, cache: l }, t.memoizedState = a, t.lanes === 0 && (t.memoizedState = t.updateQueue.baseState = a), zl(t, lt, l)) : (l = i.cache, zl(t, lt, l), l !== a.cache && Bc(
        t,
        [lt],
        n,
        !0
      ))), st(
        e,
        t,
        t.pendingProps.children,
        n
      ), t.child;
    case 30:
      return t.stateNode === null && (t.stateNode = {
        autoName: null,
        paired: null,
        clones: null,
        ref: null
      }), l = t.pendingProps, l.name != null && l.name !== "auto" ? t.flags |= e === null ? 18882560 : 18874368 : me && hr(t), e !== null && e.memoizedProps.name !== l.name ? t.flags |= 4194816 : ka(e, t), st(e, t, l.children, n), t.child;
    case 29:
      throw t.pendingProps;
  }
  throw Error(A(156, t.tag));
}
function Fn(e) {
  e.flags |= 4;
}
function Kr(e, t, n, l, a) {
  var i;
  if ((i = (e.mode & 32) !== 0) && (i = n === null ? vh(t, l) : vh(t, l) && (l.src !== n.src || l.srcSet !== n.srcSet)), i) {
    if (e.flags |= 16777216, (a & 335544128) === a)
      if (e.stateNode.complete) e.flags |= 8192;
      else if (zp()) e.flags |= 8192;
      else
        throw sa = Lo, Ju;
  } else e.flags &= -16777217;
}
function Xf(e, t) {
  if (t.type !== "stylesheet" || t.state.loading & 4)
    e.flags &= -16777217;
  else if (e.flags |= 16777216, !Wp(t))
    if (zp()) e.flags |= 8192;
    else
      throw sa = Lo, Ju;
}
function Fs(e, t) {
  t !== null && (e.flags |= 4), e.flags & 16384 && (t = e.tag !== 22 ? S0() : 536870912, e.lanes |= t, si |= t);
}
function Ei(e, t) {
  if (!me)
    switch (e.tailMode) {
      case "visible":
        break;
      case "collapsed":
        for (var n = e.tail, l = null; n !== null; )
          n.alternate !== null && (l = n), n = n.sibling;
        l === null ? t || e.tail === null ? e.tail = null : e.tail.sibling = null : l.sibling = null;
        break;
      default:
        for (t = e.tail, n = null; t !== null; )
          t.alternate !== null && (n = t), t = t.sibling;
        n === null ? e.tail = null : n.sibling = null;
    }
}
function Le(e) {
  var t = e.alternate !== null && e.alternate.child === e.child, n = 0, l = 0;
  if (t)
    for (var a = e.child; a !== null; )
      n |= a.lanes | a.childLanes, l |= a.subtreeFlags & 1206910976, l |= a.flags & 1206910976, a.return = e, a = a.sibling;
  else
    for (a = e.child; a !== null; )
      n |= a.lanes | a.childLanes, l |= a.subtreeFlags, l |= a.flags, a.return = e, a = a.sibling;
  return e.subtreeFlags |= l, e.childLanes = n, t;
}
function pv(e, t, n) {
  var l = t.pendingProps;
  switch (Zu(t), t.tag) {
    case 16:
    case 15:
    case 0:
    case 11:
    case 7:
    case 8:
    case 12:
    case 9:
    case 14:
      return Le(t), null;
    case 1:
      return Le(t), null;
    case 3:
      return n = t.stateNode, l = null, e !== null && (l = e.memoizedState.cache), t.memoizedState.cache !== l && (t.flags |= 2048), tl(lt), ni(), n.pendingContext && (n.context = n.pendingContext, n.pendingContext = null), (e === null || e.child === null) && (ja(t) ? Fn(t) : e === null || e.memoizedState.isDehydrated && !(t.flags & 256) || (t.flags |= 1024, Vr())), Le(t), null;
    case 26:
      var a = t.type, i = t.memoizedState;
      return e === null ? (Fn(t), i !== null ? (Le(t), Xf(t, i)) : (Le(t), Kr(
        t,
        a,
        null,
        l,
        n
      ))) : i ? i !== e.memoizedState ? (Fn(t), Le(t), Xf(t, i)) : (Le(t), t.flags &= -16777217) : (e = e.memoizedProps, e !== l && Fn(t), Le(t), Kr(
        t,
        a,
        e,
        l,
        n
      )), null;
    case 27:
      if (To(t), n = El.current, a = t.type, e !== null && t.stateNode != null)
        e.memoizedProps !== l && Fn(t);
      else {
        if (!l) {
          if (t.stateNode === null)
            throw Error(A(166));
          return Le(t), t.subtreeFlags &= -33554433, null;
        }
        e = $n.current, ja(t) ? vf(t) : (e = Kp(a, l, n), t.stateNode = e, Fn(t));
      }
      return Le(t), t.subtreeFlags &= -33554433, null;
    case 5:
      if (To(t), a = t.type, e !== null && t.stateNode != null)
        e.memoizedProps !== l && Fn(t);
      else {
        if (!l) {
          if (t.stateNode === null)
            throw Error(A(166));
          return Le(t), t.subtreeFlags &= -33554433, null;
        }
        if (i = $n.current, ja(t))
          vf(t);
        else {
          var o = gs(
            El.current
          );
          switch (i) {
            case 1:
              i = o.createElementNS(
                "http://www.w3.org/2000/svg",
                a
              );
              break;
            case 2:
              i = o.createElementNS(
                "http://www.w3.org/1998/Math/MathML",
                a
              );
              break;
            default:
              switch (a) {
                case "svg":
                  i = o.createElementNS(
                    "http://www.w3.org/2000/svg",
                    a
                  );
                  break;
                case "math":
                  i = o.createElementNS(
                    "http://www.w3.org/1998/Math/MathML",
                    a
                  );
                  break;
                case "script":
                  i = o.createElement("div"), i.innerHTML = "<script><\/script>", i = i.removeChild(
                    i.firstChild
                  );
                  break;
                case "select":
                  i = typeof l.is == "string" ? o.createElement("select", {
                    is: l.is
                  }) : o.createElement("select"), l.multiple ? i.multiple = !0 : l.size && (i.size = l.size);
                  break;
                default:
                  i = typeof l.is == "string" ? o.createElement(a, { is: l.is }) : o.createElement(a);
              }
          }
          i[xt] = t, i[qt] = l;
          e: for (o = t.child; o !== null; ) {
            if (o.tag === 5 || o.tag === 6)
              i.appendChild(o.stateNode);
            else if (o.tag !== 4 && o.tag !== 27 && o.child !== null) {
              o.child.return = o, o = o.child;
              continue;
            }
            if (o === t) break e;
            for (; o.sibling === null; ) {
              if (o.return === null || o.return === t)
                break e;
              o = o.return;
            }
            o.sibling.return = o.return, o = o.sibling;
          }
          t.stateNode = i;
          e: switch (St(i, a, l), a) {
            case "button":
            case "input":
            case "select":
            case "textarea":
              l = !!l.autoFocus;
              break e;
            case "img":
              l = !0;
              break e;
            default:
              l = !1;
          }
          l && Fn(t);
        }
      }
      return Le(t), t.subtreeFlags &= -33554433, Kr(
        t,
        t.type,
        e === null ? null : e.memoizedProps,
        t.pendingProps,
        n
      ), null;
    case 6:
      if (e && t.stateNode != null)
        e.memoizedProps !== l && Fn(t);
      else {
        if (typeof l != "string" && t.stateNode === null)
          throw Error(A(166));
        if (e = El.current, ja(t)) {
          if (e = t.stateNode, n = t.memoizedProps, l = null, a = ft, a !== null)
            switch (a.tag) {
              case 27:
              case 5:
                l = a.memoizedProps;
            }
          e[xt] = t, e = !!(e.nodeValue === n || l !== null && l.suppressHydrationWarning === !0 || Lp(e.nodeValue, n)), e || ql(t, !0);
        } else
          e = gs(e).createTextNode(
            l
          ), e[xt] = t, t.stateNode = e;
      }
      return Le(t), null;
    case 31:
      if (n = t.memoizedState, e === null || e.memoizedState !== null) {
        if (l = ja(t), n !== null) {
          if (e === null) {
            if (!l) throw Error(A(318));
            if (e = t.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(A(557));
            e[xt] = t;
          } else
            ra(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
          Le(t), e = !1;
        } else
          n = Vr(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = n), e = !0;
        if (!e)
          return t.flags & 256 ? (Kt(t), t) : (Kt(t), null);
        if (t.flags & 128)
          throw Error(A(558));
      }
      return Le(t), null;
    case 13:
      if (l = t.memoizedState, e === null || e.memoizedState !== null && e.memoizedState.dehydrated !== null) {
        if (a = ja(t), l !== null && l.dehydrated !== null) {
          if (e === null) {
            if (!a) throw Error(A(318));
            if (a = t.memoizedState, a = a !== null ? a.dehydrated : null, !a) throw Error(A(317));
            a[xt] = t;
          } else
            ra(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
          Le(t), a = !1;
        } else
          a = Vr(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = a), a = !0;
        if (!a)
          return t.flags & 256 ? (Kt(t), t) : (Kt(t), null);
      }
      return Kt(t), t.flags & 128 ? (t.lanes = n, t) : (n = l !== null, e = e !== null && e.memoizedState !== null, n && (l = t.child, a = null, l.alternate !== null && l.alternate.memoizedState !== null && l.alternate.memoizedState.cachePool !== null && (a = l.alternate.memoizedState.cachePool.pool), i = null, l.memoizedState !== null && l.memoizedState.cachePool !== null && (i = l.memoizedState.cachePool.pool), i !== a && (l.flags |= 2048)), n !== e && n && (t.child.flags |= 8192), Fs(t, t.updateQueue), Le(t), null);
    case 4:
      return ni(), e === null && wd(t.stateNode.containerInfo), t.flags |= 67108864, Le(t), null;
    case 10:
      return tl(t.type), Le(t), null;
    case 19:
      if (Pu(t), l = t.memoizedState, l === null) return Le(t), null;
      if (a = (t.flags & 128) !== 0, i = l.rendering, i === null)
        if (a) Ei(l, !1);
        else {
          if (Qe !== 0 || e !== null && e.flags & 128)
            for (e = t.child; e !== null; ) {
              if (i = Uo(e), i !== null) {
                for (t.flags |= 128, Ei(l, !1), e = i.updateQueue, t.updateQueue = e, Fs(t, e), t.subtreeFlags = 0, e = n, n = t.child; n !== null; )
                  W0(n, e), n = n.sibling;
                return fs(
                  t,
                  bt.current & 1 | 2
                ), me && In(t, l.treeForkCount), t.child;
              }
              e = e.sibling;
            }
          l.tail !== null && It() > Fo && (t.flags |= 128, a = !0, Ei(l, !1), t.lanes = 4194304);
        }
      else {
        if (!a)
          if (e = Uo(i), e !== null) {
            if (t.flags |= 128, a = !0, e = e.updateQueue, t.updateQueue = e, Fs(t, e), Ei(l, !0), l.tail === null && l.tailMode !== "collapsed" && l.tailMode !== "visible" && !i.alternate && !me)
              return Le(t), null;
          } else
            2 * It() - l.renderingStartTime > Fo && n !== 536870912 && (t.flags |= 128, a = !0, Ei(l, !1), t.lanes = 4194304);
        l.isBackwards ? (i.sibling = t.child, t.child = i) : (e = l.last, e !== null ? e.sibling = i : t.child = i, l.last = i);
      }
      if (l.tail !== null) {
        e = l.tail;
        e: {
          for (n = e; n !== null; ) {
            if (n.alternate !== null) {
              n = !1;
              break e;
            }
            n = n.sibling;
          }
          n = !0;
        }
        return l.rendering = e, l.tail = e.sibling, l.renderingStartTime = It(), e.sibling = null, i = bt.current, i = a ? i & 1 | 2 : i & 1, l.tailMode === "visible" || l.tailMode === "collapsed" || !n || me ? fs(t, i) : (n = i, He(jt, t), He(bt, n), zt === null && (zt = t)), me && In(t, l.treeForkCount), e;
      }
      return Le(t), null;
    case 22:
    case 23:
      return Kt(t), Wu(), l = t.memoizedState !== null, e !== null ? e.memoizedState !== null !== l && (t.flags |= 8192) : l && (t.flags |= 8192), l ? n & 536870912 && !(t.flags & 128) && (Le(t), t.subtreeFlags & 6 && (t.flags |= 8192)) : Le(t), n = t.updateQueue, n !== null && Fs(t, n.retryQueue), n = null, e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), l = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (l = t.memoizedState.cachePool.pool), l !== n && (t.flags |= 2048), e !== null && yt(ia), null;
    case 24:
      return n = null, e !== null && (n = e.memoizedState.cache), t.memoizedState.cache !== n && (t.flags |= 2048), tl(lt), Le(t), null;
    case 25:
      return null;
    case 30:
      return t.flags |= 33554432, Le(t), null;
  }
  throw Error(A(156, t.tag));
}
function gv(e, t) {
  switch (Zu(t), t.tag) {
    case 1:
      return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 3:
      return tl(lt), ni(), e = t.flags, e & 65536 && !(e & 128) ? (t.flags = e & -65537 | 128, t) : null;
    case 26:
    case 27:
    case 5:
      return To(t), null;
    case 31:
      if (t.memoizedState !== null) {
        if (Kt(t), t.alternate === null)
          throw Error(A(340));
        ra();
      }
      return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 13:
      if (Kt(t), e = t.memoizedState, e !== null && e.dehydrated !== null) {
        if (t.alternate === null)
          throw Error(A(340));
        ra();
      }
      return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 19:
      return Pu(t), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, e = t.memoizedState, e !== null && (e.rendering = null, e.tail = null), t.flags |= 4, t) : null;
    case 4:
      return ni(), null;
    case 10:
      return tl(t.type), null;
    case 22:
    case 23:
      return Kt(t), Wu(), e !== null && yt(ia), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
    case 24:
      return tl(lt), null;
    case 25:
      return null;
    default:
      return null;
  }
}
function Im(e, t) {
  switch (Zu(t), t.tag) {
    case 3:
      tl(lt), ni();
      break;
    case 26:
    case 27:
    case 5:
      To(t);
      break;
    case 4:
      ni();
      break;
    case 31:
      t.memoizedState !== null && Kt(t);
      break;
    case 13:
      Kt(t);
      break;
    case 19:
      Pu(t);
      break;
    case 10:
      tl(t.type);
      break;
    case 22:
    case 23:
      Kt(t), Wu(), e !== null && yt(ia);
      break;
    case 24:
      tl(lt);
  }
}
function Ms(e, t) {
  try {
    var n = t.updateQueue, l = n !== null ? n.lastEffect : null;
    if (l !== null) {
      var a = l.next;
      n = a;
      do {
        if ((n.tag & e) === e) {
          l = void 0;
          var i = n.create, o = n.inst;
          l = i(), o.destroy = l;
        }
        n = n.next;
      } while (n !== a);
    }
  } catch (r) {
    Me(t, t.return, r);
  }
}
function Vl(e, t, n) {
  try {
    var l = t.updateQueue, a = l !== null ? l.lastEffect : null;
    if (a !== null) {
      var i = a.next;
      l = i;
      do {
        if ((l.tag & e) === e) {
          var o = l.inst, r = o.destroy;
          if (r !== void 0) {
            o.destroy = void 0, a = t;
            var c = n, u = r;
            try {
              u();
            } catch (d) {
              Me(
                a,
                c,
                d
              );
            }
          }
        }
        l = l.next;
      } while (l !== i);
    }
  } catch (d) {
    Me(t, t.return, d);
  }
}
function Wm(e) {
  var t = e.updateQueue;
  if (t !== null) {
    var n = e.stateNode;
    try {
      rm(t, n);
    } catch (l) {
      Me(e, e.return, l);
    }
  }
}
function Pm(e, t, n) {
  n.props = ma(
    e.type,
    e.memoizedProps
  ), n.state = e.memoizedState;
  try {
    n.componentWillUnmount();
  } catch (l) {
    Me(e, t, l);
  }
}
function En(e, t) {
  try {
    var n = e.ref;
    if (n !== null) {
      switch (e.tag) {
        case 26:
        case 27:
        case 5:
          var l = e.stateNode;
          break;
        case 30:
          var a = e.stateNode, i = al(e.memoizedProps, a);
          (a.ref === null || a.ref.name !== i) && (a.ref = Gp(i)), l = a.ref;
          break;
        case 7:
          if (e.stateNode === null) {
            var o = new nn(e);
            Ht(
              e.child,
              !1,
              sy,
              o,
              void 0,
              void 0
            ), e.stateNode = o;
          }
          l = e.stateNode;
          break;
        default:
          l = e.stateNode;
      }
      typeof n == "function" ? e.refCleanup = n(l) : n.current = l;
    }
  } catch (r) {
    Me(e, t, r);
  }
}
function gt(e, t) {
  var n = e.ref, l = e.refCleanup;
  if (n !== null)
    if (typeof l == "function")
      try {
        l();
      } catch (a) {
        Me(e, t, a);
      } finally {
        e.refCleanup = null, e = e.alternate, e != null && (e.refCleanup = null);
      }
    else if (typeof n == "function")
      try {
        n(null);
      } catch (a) {
        Me(e, t, a);
      }
    else n.current = null;
}
function Yo(e, t) {
  if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && e.alternate === null && t !== null)
    for (var n = 0; n < t.length; n++)
      Qp(
        e.stateNode,
        t[n]
      );
}
function Qf(e) {
  for (var t = e.return; t !== null && (gd(t) && Qp(e.stateNode, t.stateNode), !pd(t)); )
    t = t.return;
}
function Pi(e) {
  for (var t = e.return; t !== null && (gd(t) && oy(e.stateNode, t.stateNode), !pd(t)); )
    t = t.return;
}
function pd(e) {
  return e.tag === 5 || e.tag === 3 || e.tag === 27;
}
function gd(e) {
  return e && e.tag === 7 && e.stateNode !== null;
}
function eu(e) {
  var t = e.type, n = e.memoizedProps, l = e.stateNode;
  try {
    e: switch (t) {
      case "button":
      case "input":
      case "select":
      case "textarea":
        n.autoFocus && l.focus();
        break e;
      case "img":
        n.src ? l.src = n.src : n.srcSet && (l.srcset = n.srcSet);
    }
  } catch (a) {
    Me(e, e.return, a);
  }
}
function Fr(e, t, n) {
  try {
    var l = e.stateNode;
    Gv(l, e.type, n, t), l[qt] = t;
  } catch (a) {
    Me(e, e.return, a);
  }
}
function ep(e) {
  return e.tag === 5 || e.tag === 3 || e.tag === 26 || e.tag === 27 && Ql(e.type) || e.tag === 4;
}
function Jr(e) {
  e: for (; ; ) {
    for (; e.sibling === null; ) {
      if (e.return === null || ep(e.return)) return null;
      e = e.return;
    }
    for (e.sibling.return = e.return, e = e.sibling; e.tag !== 5 && e.tag !== 6 && e.tag !== 18; ) {
      if (e.tag === 27 && Ql(e.type) || e.flags & 2 || e.child === null || e.tag === 4) continue e;
      e.child.return = e, e = e.child;
    }
    if (!(e.flags & 2)) return e.stateNode;
  }
}
function tu(e, t, n, l) {
  var a = e.tag;
  if (a === 5 || a === 6)
    a = e.stateNode, t ? (n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n).insertBefore(a, t) : (t = n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n, t.appendChild(a), n = n._reactRootContainer, n != null || t.onclick !== null || (t.onclick = On)), Yo(e, l), je = !0;
  else if (a !== 4 && (a === 27 && (Yo(e, l), l = null, Ql(e.type) && (n = e.stateNode, t = null)), e = e.child, e !== null))
    for (tu(
      e,
      t,
      n,
      l
    ), e = e.sibling; e !== null; )
      tu(
        e,
        t,
        n,
        l
      ), e = e.sibling;
}
function Xo(e, t, n, l) {
  var a = e.tag;
  if (a === 5 || a === 6)
    a = e.stateNode, t ? n.insertBefore(a, t) : n.appendChild(a), Yo(e, l), je = !0;
  else if (a !== 4 && (a === 27 && (Yo(e, l), l = null, Ql(e.type) && (n = e.stateNode)), e = e.child, e !== null))
    for (Xo(
      e,
      t,
      n,
      l
    ), e = e.sibling; e !== null; )
      Xo(
        e,
        t,
        n,
        l
      ), e = e.sibling;
}
function tp(e) {
  var t = e.stateNode, n = e.memoizedProps;
  try {
    for (var l = e.type, a = t.attributes; a.length; )
      t.removeAttributeNode(a[0]);
    St(t, l, n), t[xt] = e, t[qt] = n;
  } catch (i) {
    Me(e, e.return, i);
  }
}
var Qo = !1, Ft = null;
function Zf(e) {
  (e.tag === 30 || e.subtreeFlags & 33554432) && (Qo = !0);
}
var Mn = null;
function Kf() {
  var e = Mn;
  return Mn = null, e;
}
var Lt = 0;
function yi(e, t, n, l, a) {
  return Lt = 0, np(
    e.child,
    t,
    n,
    l,
    a
  );
}
function np(e, t, n, l, a) {
  for (var i = !1; e !== null; ) {
    if (e.tag === 5) {
      var o = e.stateNode;
      if (l !== null) {
        var r = Su(o);
        l.push(r), r.view && (i = !0);
      } else
        i || Su(o).view && (i = !0);
      Qo = !0, Hp(
        o,
        Lt === 0 ? t : t + "_" + Lt,
        n
      ), Lt++;
    } else (e.tag !== 22 || e.memoizedState === null) && (e.tag === 30 && a || np(
      e.child,
      t,
      n,
      l,
      a
    ) && (i = !0));
    e = e.sibling;
  }
  return i;
}
function Bn(e, t) {
  for (; e !== null; )
    e.tag === 5 ? qp(e.stateNode, e.memoizedProps) : (e.tag !== 22 || e.memoizedState === null) && (e.tag === 30 && t || Bn(
      e.child,
      t
    )), e = e.sibling;
}
function xo(e) {
  if (e.subtreeFlags & 18874368)
    for (e = e.child; e !== null; ) {
      if ((e.tag !== 22 || e.memoizedState === null) && (xo(e), e.tag === 30 && (e.flags & 18874368) !== 0 && e.stateNode.paired)) {
        var t = e.memoizedProps;
        if (t.name == null || t.name === "auto")
          throw Error(A(544));
        var n = t.name;
        t = dl(t.default, t.share), t !== "none" && (yi(
          e,
          n,
          t,
          null,
          !1
        ) || Bn(e.child, !1));
      }
      e = e.sibling;
    }
}
function nu(e, t) {
  if (e.tag === 30) {
    var n = e.stateNode, l = e.memoizedProps, a = al(l, n), i = dl(
      l.default,
      n.paired ? l.share : l.enter
    );
    i !== "none" ? yi(e, a, i, null, !1) ? (xo(e), n.paired || t || oi(e, l.onEnter)) : Bn(e.child, !1) : xo(e);
  } else if (e.subtreeFlags & 33554432)
    for (e = e.child; e !== null; )
      nu(e, t), e = e.sibling;
  else xo(e);
}
function lu(e) {
  if (Ft !== null && Ft.size !== 0) {
    var t = Ft;
    if (e.subtreeFlags & 18874368)
      for (e = e.child; e !== null; ) {
        if (e.tag !== 22 || e.memoizedState === null) {
          if (e.tag === 30 && e.flags & 18874368) {
            var n = e.memoizedProps, l = n.name;
            if (l != null && l !== "auto") {
              var a = t.get(l);
              if (a !== void 0) {
                var i = dl(
                  n.default,
                  n.share
                );
                if (i !== "none" && (yi(
                  e,
                  l,
                  i,
                  null,
                  !1
                ) ? (i = e.stateNode, a.paired = i, i.paired = a, oi(e, n.onShare)) : Bn(e.child, !1)), t.delete(l), t.size === 0) break;
              }
            }
          }
          lu(e);
        }
        e = e.sibling;
      }
  }
}
function au(e) {
  if (e.tag === 30) {
    var t = e.memoizedProps, n = al(t, e.stateNode), l = Ft !== null ? Ft.get(n) : void 0, a = dl(
      t.default,
      l !== void 0 ? t.share : t.exit
    );
    a !== "none" && (yi(e, n, a, null, !1) ? l !== void 0 ? (a = e.stateNode, l.paired = a, a.paired = l, Ft.delete(n), oi(e, t.onShare)) : oi(e, t.onExit) : Bn(e.child, !1)), Ft !== null && lu(e);
  } else if (e.subtreeFlags & 33554432)
    for (e = e.child; e !== null; )
      au(e), e = e.sibling;
  else
    Ft !== null && lu(e);
}
function lp(e) {
  for (e = e.child; e !== null; ) {
    if (e.tag === 30) {
      var t = e.memoizedProps, n = al(t, e.stateNode);
      t = dl(t.default, t.update), e.flags &= -5, t !== "none" && yi(
        e,
        n,
        t,
        e.memoizedState = [],
        !1
      );
    } else
      e.subtreeFlags & 33554432 && lp(e);
    e = e.sibling;
  }
}
function iu(e) {
  if (e.subtreeFlags & 18874368)
    for (e = e.child; e !== null; ) {
      if (e.tag !== 22 || e.memoizedState === null) {
        if (e.tag === 30 && e.flags & 18874368) {
          var t = e.stateNode;
          t.paired !== null && (t.paired = null, Bn(e.child, !1));
        }
        iu(e);
      }
      e = e.sibling;
    }
}
function vo(e) {
  if (e.tag === 30)
    e.stateNode.paired = null, Bn(e.child, !1), iu(e);
  else if (e.subtreeFlags & 33554432)
    for (e = e.child; e !== null; )
      vo(e), e = e.sibling;
  else iu(e);
}
function ap(e) {
  for (e = e.child; e !== null; )
    e.tag === 30 ? Bn(e.child, !1) : e.subtreeFlags & 33554432 && ap(e), e = e.sibling;
}
function xd(e, t, n, l, a, i, o) {
  for (var r = !1; t !== null; ) {
    if (t.tag === 5) {
      var c = t.stateNode;
      if (i !== null && Lt < i.length) {
        var u = i[Lt], d = Su(c);
        (u.view || d.view) && (r = !0);
        var m;
        if (m = (e.flags & 4) === 0)
          if (d.clip) m = !0;
          else {
            m = u.rect;
            var h = d.rect;
            m = m.y !== h.y || m.x !== h.x || m.height !== h.height || m.width !== h.width;
          }
        m && (e.flags |= 4), d.abs ? d = !u.abs : (u = u.rect, d = d.rect, d = u.height !== d.height || u.width !== d.width), d && (e.flags |= 32);
      } else e.flags |= 32;
      e.flags & 4 && Hp(
        c,
        Lt === 0 ? n : n + "_" + Lt,
        a
      ), r && e.flags & 4 || (Mn === null && (Mn = []), Mn.push(
        c,
        Lt === 0 ? l : l + "_" + Lt,
        t.memoizedProps
      )), Lt++;
    } else (t.tag !== 22 || t.memoizedState === null) && (t.tag === 30 && o ? e.flags |= t.flags & 32 : xd(
      e,
      t.child,
      n,
      l,
      a,
      i,
      o
    ) && (r = !0));
    t = t.sibling;
  }
  return r;
}
function ip(e, t) {
  for (e = e.child; e !== null; ) {
    if (e.tag === 30) {
      var n = e.memoizedProps, l = e.stateNode, a = al(n, l), i = dl(n.default, n.update), o;
      o = e.memoizedState, e.memoizedState = null, l = e;
      var r = e.child;
      Lt = 0, a = xd(
        l,
        r,
        a,
        a,
        i,
        o,
        !1
      ), e.flags & 4 && a && oi(e, n.onUpdate);
    } else
      e.subtreeFlags & 33554432 && ip(e);
    e = e.sibling;
  }
}
var ct = !1, ke = !1, Nn = !1, Ir = !1, Ff = typeof WeakSet == "function" ? WeakSet : Set, ut = null, kn = !1, Gi = !1, Zo = !1, su = !1;
function xv(e, t, n) {
  if (e = e.containerInfo, vu = hi, e = Y0(e), Vu(e)) {
    if ("selectionStart" in e)
      var l = {
        start: e.selectionStart,
        end: e.selectionEnd
      };
    else
      e: {
        l = (l = e.ownerDocument) && l.defaultView || window;
        var a = l.getSelection && l.getSelection();
        if (a && a.rangeCount !== 0) {
          l = a.anchorNode;
          var i = a.anchorOffset, o = a.focusNode;
          a = a.focusOffset;
          try {
            l.nodeType, o.nodeType;
          } catch {
            l = null;
            break e;
          }
          var r = 0, c = -1, u = -1, d = 0, m = 0, h = e, f = null;
          t: for (; ; ) {
            for (var g; h !== l || i !== 0 && h.nodeType !== 3 || (c = r + i), h !== o || a !== 0 && h.nodeType !== 3 || (u = r + a), h.nodeType === 3 && (r += h.nodeValue.length), (g = h.firstChild) !== null; )
              f = h, h = g;
            for (; ; ) {
              if (h === e) break t;
              if (f === l && ++d === i && (c = r), f === o && ++m === a && (u = r), (g = h.nextSibling) !== null) break;
              h = f, f = h.parentNode;
            }
            h = g;
          }
          l = c === -1 || u === -1 ? null : { start: c, end: u };
        } else l = null;
      }
    l = l || { start: 0, end: 0 };
  } else l = null;
  for (yu = { focusedElem: e, selectionRange: l }, hi = !1, n = (n & 335544064) === n, ut = t, t = n ? 9270 : 1024; ut !== null; ) {
    if (e = ut, n && (l = e.deletions, l !== null))
      for (i = 0; i < l.length; i++)
        n && au(l[i]);
    if (e.alternate === null && e.flags & 2)
      n && Zf(e), Js(n);
    else {
      if (e.tag === 22) {
        if (l = e.alternate, e.memoizedState !== null) {
          l !== null && l.memoizedState === null && n && au(l), Js(n);
          continue;
        } else if (l !== null && l.memoizedState !== null) {
          n && Zf(e), Js(n);
          continue;
        }
      }
      l = e.child, e.subtreeFlags & t && l !== null ? (l.return = e, ut = l) : (n && lp(e), Js(n));
    }
  }
  Ft = null;
}
function Js(e) {
  for (; ut !== null; ) {
    var t = ut, n = e, l = t.alternate, a = t.flags;
    switch (t.tag) {
      case 0:
      case 11:
      case 15:
        break;
      case 1:
        if (a & 1024 && l !== null) {
          n = void 0, a = l.memoizedProps, l = l.memoizedState;
          var i = t.stateNode;
          try {
            var o = ma(
              t.type,
              a
            );
            n = i.getSnapshotBeforeUpdate(
              o,
              l
            ), i.__reactInternalSnapshotBeforeUpdate = n;
          } catch (r) {
            Me(t, t.return, r);
          }
        }
        break;
      case 3:
        if (a & 1024) {
          if (l = t.stateNode.containerInfo, n = l.nodeType, n === 9)
            ju(l);
          else if (n === 1)
            switch (l.nodeName) {
              case "HEAD":
              case "HTML":
              case "BODY":
                ju(l);
                break;
              default:
                l.textContent = "";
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
        n && l !== null && (n = al(
          l.memoizedProps,
          l.stateNode
        ), a = t.memoizedProps, a = dl(a.default, a.update), a !== "none" && yi(
          l,
          n,
          a,
          l.memoizedState = [],
          !0
        ));
        break;
      default:
        if (a & 1024) throw Error(A(163));
    }
    if (l = t.sibling, l !== null) {
      l.return = t.return, ut = l;
      break;
    }
    ut = t.return;
  }
}
function sp(e, t, n) {
  var l = n.flags;
  switch (n.tag) {
    case 0:
    case 11:
    case 15:
      Tn(e, n), l & 4 && Ms(5, n);
      break;
    case 1:
      if (Tn(e, n), l & 4)
        if (e = n.stateNode, t === null)
          try {
            e.componentDidMount();
          } catch (o) {
            Me(n, n.return, o);
          }
        else {
          var a = ma(
            n.type,
            t.memoizedProps
          );
          t = t.memoizedState;
          try {
            e.componentDidUpdate(
              a,
              t,
              e.__reactInternalSnapshotBeforeUpdate
            );
          } catch (o) {
            Me(
              n,
              n.return,
              o
            );
          }
        }
      l & 64 && Wm(n), l & 512 && En(n, n.return);
      break;
    case 3:
      if (Tn(e, n), l & 64 && (e = n.updateQueue, e !== null)) {
        if (t = null, n.child !== null)
          switch (n.child.tag) {
            case 27:
            case 5:
              t = n.child.stateNode;
              break;
            case 1:
              t = n.child.stateNode;
          }
        try {
          rm(e, t);
        } catch (o) {
          Me(n, n.return, o);
        }
      }
      break;
    case 27:
      t === null && l & 4 && tp(n);
    case 26:
    case 5:
      Tn(e, n), t === null && l & 4 && eu(n), l & 512 && En(n, n.return);
      break;
    case 12:
      Tn(e, n);
      break;
    case 31:
      Tn(e, n), l & 4 && up(e, n);
      break;
    case 13:
      Tn(e, n), l & 4 && dp(e, n), l & 64 && (e = n.memoizedState, e !== null && (e = e.dehydrated, e !== null && (n = Tv.bind(
        null,
        n
      ), uy(e, n))));
      break;
    case 22:
      if (l = n.memoizedState !== null || ct, !l) {
        var i = t !== null && t.memoizedState !== null || ke;
        t = ct, a = ke, ct = l, (ke = i) && !a ? (l = 2, n.subtreeFlags & 8772 && (l |= 1), vn(
          e,
          n,
          l
        )) : Tn(e, n), ct = t, ke = a;
      }
      break;
    case 30:
      Tn(e, n), l & 512 && En(n, n.return);
      break;
    case 7:
      l & 512 && En(n, n.return);
    default:
      Tn(e, n);
  }
}
function ou(e, t) {
  for (e = e.child; e !== null; )
    op(e, t), e = e.sibling;
}
function op(e, t) {
  switch (e.tag) {
    case 5:
    case 26:
      try {
        var n = e.stateNode;
        if (t) {
          var l = n.style;
          typeof l.setProperty == "function" ? l.setProperty("display", "none", "important") : l.display = "none";
        } else {
          var a = e.stateNode, i = e.memoizedProps.style, o = i != null && i.hasOwnProperty("display") ? i.display : null;
          a.style.display = o == null || typeof o == "boolean" ? "" : ("" + o).trim();
        }
      } catch (c) {
        Me(e, e.return, c);
      }
      ru(e, t);
      break;
    case 6:
      try {
        e.stateNode.nodeValue = t ? "" : e.memoizedProps, je = !0;
      } catch (c) {
        Me(e, e.return, c);
      }
      break;
    case 18:
      try {
        var r = e.stateNode;
        t ? ch(r, !0) : ch(e.stateNode, !1);
      } catch (c) {
        Me(e, e.return, c);
      }
      break;
    case 22:
    case 23:
      e.memoizedState === null && ou(e, t);
      break;
    default:
      ou(e, t);
  }
}
function ru(e, t) {
  if (e.subtreeFlags & 67108864)
    for (e = e.child; e !== null; ) {
      e: {
        var n = e, l = t;
        switch (n.tag) {
          case 4:
            op(n, l);
            break e;
          case 22:
            n.memoizedState === null && ru(n, l);
            break e;
          default:
            ru(n, l);
        }
      }
      e = e.sibling;
    }
}
function rp(e) {
  var t = e.alternate;
  t !== null && (e.alternate = null, rp(t)), e.child = null, e.deletions = null, e.sibling = null, e.tag === 5 && (t = e.stateNode, t !== null && or(t)), e.stateNode = null, e.return = null, e.dependencies = null, e.memoizedProps = null, e.memoizedState = null, e.pendingProps = null, e.stateNode = null, e.updateQueue = null;
}
var Ge = null, Dt = !1;
function xn(e, t, n) {
  for (n = n.child; n !== null; )
    cp(e, t, n), n = n.sibling;
}
function cp(e, t, n) {
  if (Wt && typeof Wt.onCommitFiberUnmount == "function")
    try {
      Wt.onCommitFiberUnmount(_s, n);
    } catch {
    }
  switch (n.tag) {
    case 26:
      ke || gt(n, t), xn(
        e,
        t,
        n
      ), n.memoizedState ? n.memoizedState.count-- : n.stateNode && !ke && (n = n.stateNode, n.parentNode.removeChild(n));
      break;
    case 27:
      ke || gt(n, t), Pi(n);
      var l = Ge, a = Dt;
      Ql(n.type) && (Ge = n.stateNode, Dt = !1), xn(
        e,
        t,
        n
      ), Fp(
        n.stateNode,
        n.type,
        n.memoizedProps
      ), Ge = l, Dt = a;
      break;
    case 5:
      ke || gt(n, t), Pi(n);
    case 6:
      if (n.tag === 6 && Pi(n), l = Ge, a = Dt, Ge = null, xn(
        e,
        t,
        n
      ), Ge = l, Dt = a, Ge !== null)
        if (Dt)
          try {
            (Ge.nodeType === 9 ? Ge.body : Ge.nodeName === "HTML" ? Ge.ownerDocument.body : Ge).removeChild(n.stateNode), je = !0;
          } catch (i) {
            Me(
              n,
              t,
              i
            );
          }
        else
          try {
            Ge.removeChild(n.stateNode), je = !0;
          } catch (i) {
            Me(
              n,
              t,
              i
            );
          }
      break;
    case 18:
      Ge !== null && (Dt ? (e = Ge, rh(
        e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e,
        n.stateNode
      ), mi(e)) : rh(Ge, n.stateNode));
      break;
    case 4:
      l = Ge, a = Dt, Ge = n.stateNode.containerInfo, Dt = !0, xn(
        e,
        t,
        n
      ), Ge = l, Dt = a;
      break;
    case 0:
    case 11:
    case 14:
    case 15:
      Vl(2, n, t), ke || Vl(4, n, t), xn(
        e,
        t,
        n
      );
      break;
    case 1:
      ke || (gt(n, t), l = n.stateNode, typeof l.componentWillUnmount == "function" && Pm(
        n,
        t,
        l
      )), xn(
        e,
        t,
        n
      );
      break;
    case 21:
      xn(
        e,
        t,
        n
      );
      break;
    case 22:
      ke = (l = ke) || n.memoizedState !== null, xn(
        e,
        t,
        n
      ), ke = l;
      break;
    case 30:
      gt(n, t), xn(
        e,
        t,
        n
      );
      break;
    case 7:
      ke || gt(n, t), xn(
        e,
        t,
        n
      );
      break;
    default:
      xn(
        e,
        t,
        n
      );
  }
}
function up(e, t) {
  if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null))) {
    e = e.dehydrated;
    try {
      mi(e);
    } catch (n) {
      Me(t, t.return, n);
    }
  }
}
function dp(e, t) {
  if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null && (e = e.dehydrated, e !== null))))
    try {
      mi(e);
    } catch (n) {
      Me(t, t.return, n);
    }
}
function vv(e) {
  switch (e.tag) {
    case 31:
    case 13:
    case 19:
      var t = e.stateNode;
      return t === null && (t = e.stateNode = new Ff()), t;
    case 22:
      return e = e.stateNode, t = e._retryCache, t === null && (t = e._retryCache = new Ff()), t;
    default:
      throw Error(A(435, e.tag));
  }
}
function Is(e, t) {
  var n = vv(e);
  t.forEach(function(l) {
    if (!n.has(l)) {
      n.add(l);
      var a = Ev.bind(null, e, l);
      l.then(a, a);
    }
  });
}
function Tt(e, t, n) {
  var l = t.deletions;
  if (l !== null)
    for (var a = 0; a < l.length; a++) {
      var i = l[a], o = e, r = t, c = r;
      e: for (; c !== null; ) {
        switch (c.tag) {
          case 27:
            if (Ql(c.type)) {
              Ge = c.stateNode, Dt = !1;
              break e;
            }
            break;
          case 5:
            Ge = c.stateNode, Dt = !1;
            break e;
          case 3:
          case 4:
            Ge = c.stateNode.containerInfo, Dt = !0;
            break e;
        }
        c = c.return;
      }
      if (Ge === null) throw Error(A(160));
      cp(o, r, i), Ge = null, Dt = !1, o = i.alternate, o !== null && (o.return = null), i.return = null;
    }
  if (t.subtreeFlags & 13886)
    for (t = t.child; t !== null; )
      fp(t, e, n), t = t.sibling;
}
var bn = null;
function fp(e, t, n) {
  var l = e.alternate, a = e.flags;
  switch (e.tag) {
    case 0:
    case 11:
    case 14:
    case 15:
      if (a & 4 && (l = e.updateQueue, l = l !== null ? l.events : null, l !== null))
        for (var i = 0; i < l.length; i++) {
          var o = l[i];
          o.ref.impl = o.nextImpl;
        }
      Tt(t, e, n), Et(e), a & 4 && (Vl(3, e, e.return), Ms(3, e), Vl(5, e, e.return));
      break;
    case 1:
      Tt(t, e, n), Et(e), a & 512 && (ke || l === null || gt(l, l.return)), a & 64 && ct && (e = e.updateQueue, e !== null && (t = e.callbacks, t !== null && (n = e.shared.hiddenCallbacks, e.shared.hiddenCallbacks = n === null ? t : n.concat(t))));
      break;
    case 26:
      if (i = bn, Tt(t, e, n), Et(e), a & 512 && (ke || l === null || gt(l, l.return)), a & 4)
        if (a = l !== null ? l.memoizedState : null, n = e.memoizedState, l === null)
          if (n === null)
            if (e.stateNode === null)
              if (ct)
                e.stateNode = Up(
                  e.type,
                  e.memoizedProps,
                  t.containerInfo,
                  e
                );
              else {
                e: {
                  t = e.type, n = e.memoizedProps, a = i.ownerDocument || i;
                  t: switch (t) {
                    case "title":
                      l = a.getElementsByTagName("title")[0], (!l || l[Ns] || l[xt] || l.namespaceURI === "http://www.w3.org/2000/svg" || l.hasAttribute("itemprop")) && (l = a.createElement(t), a.head.insertBefore(
                        l,
                        a.querySelector("head > title")
                      )), St(l, t, n), l[xt] = e, dt(l), t = l;
                      break e;
                    case "link":
                      if (i = xh(
                        "link",
                        "href",
                        a
                      ).get(t + (n.href || ""))) {
                        for (o = 0; o < i.length; o++)
                          if (l = i[o], l.getAttribute("href") === (n.href == null || n.href === "" ? null : n.href) && l.getAttribute("rel") === (n.rel == null ? null : n.rel) && l.getAttribute("title") === (n.title == null ? null : n.title) && l.getAttribute("crossorigin") === (n.crossOrigin == null ? null : n.crossOrigin)) {
                            i.splice(o, 1);
                            break t;
                          }
                      }
                      l = a.createElement(t), St(l, t, n), a.head.appendChild(l);
                      break;
                    case "meta":
                      if (i = xh(
                        "meta",
                        "content",
                        a
                      ).get(t + (n.content || ""))) {
                        for (o = 0; o < i.length; o++)
                          if (l = i[o], l.getAttribute("content") === (n.content == null ? null : "" + n.content) && l.getAttribute("name") === (n.name == null ? null : n.name) && l.getAttribute("property") === (n.property == null ? null : n.property) && l.getAttribute("http-equiv") === (n.httpEquiv == null ? null : n.httpEquiv) && l.getAttribute("charset") === (n.charSet == null ? null : n.charSet)) {
                            i.splice(o, 1);
                            break t;
                          }
                      }
                      l = a.createElement(t), St(l, t, n), a.head.appendChild(l);
                      break;
                    default:
                      throw Error(A(468, t));
                  }
                  l[xt] = e, dt(l), t = l;
                }
                e.stateNode = t;
              }
            else
              ct || zu(i, e.type, e.stateNode);
          else
            e.stateNode = gh(
              i,
              n,
              e.memoizedProps
            );
        else
          a !== n ? (a === null ? (t = l.stateNode, t === null || ke || t.parentNode.removeChild(t)) : a.count--, n === null ? ct || zu(i, e.type, e.stateNode) : gh(i, n, e.memoizedProps)) : n === null && e.stateNode !== null && Fr(
            e,
            e.memoizedProps,
            l.memoizedProps
          );
      break;
    case 27:
      Tt(t, e, n), Et(e), a & 512 && (ke || l === null || gt(l, l.return)), l !== null && a & 4 && Fr(
        e,
        e.memoizedProps,
        l.memoizedProps
      );
      break;
    case 5:
      if (i = Nn, Nn = !1, Tt(t, e, n), Nn = i, Et(e), a & 512 && (ke || l === null || gt(l, l.return)), e.flags & 32) {
        t = e.stateNode;
        try {
          ai(t, ""), je = !0;
        } catch (d) {
          Me(e, e.return, d);
        }
      }
      a & 4 && e.stateNode != null && (t = e.memoizedProps, Fr(
        e,
        t,
        l !== null ? l.memoizedProps : t
      )), a & 1024 && (Ir = !0);
      break;
    case 6:
      if (Tt(t, e, n), Et(e), a & 4) {
        if (e.stateNode === null)
          throw Error(A(162));
        t = e.memoizedProps, n = e.stateNode;
        try {
          n.nodeValue = t, je = !0;
        } catch (d) {
          Me(e, e.return, d);
        }
      }
      break;
    case 3:
      if (je = !1, jo = null, i = bn, bn = xs(t.containerInfo), Tt(t, e, n), bn = i, Et(e), a & 4 && l !== null && l.memoizedState.isDehydrated)
        try {
          mi(t.containerInfo);
        } catch (d) {
          Me(e, e.return, d);
        }
      Ir && (Ir = !1, hp(e)), je = !1;
      break;
    case 4:
      a = Nn, Nn = ct, l = Pd(), i = bn, bn = xs(
        e.stateNode.containerInfo
      ), Tt(t, e, n), Et(e), bn = i, je && Gi && (Zo = !0), je = l, Nn = a;
      break;
    case 12:
      Tt(t, e, n), Et(e);
      break;
    case 31:
      Tt(t, e, n), Et(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Is(e, t)));
      break;
    case 13:
      Tt(t, e, n), Et(e), e.child.flags & 8192 && e.memoizedState !== null != (l !== null && l.memoizedState !== null) && (br = It()), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Is(e, t)));
      break;
    case 22:
      i = e.memoizedState !== null, o = l !== null && l.memoizedState !== null;
      var r = ct, c = ke, u = Nn;
      ct = r || i, Nn = u || i, ke = c || o, Tt(t, e, n), ke = c, Nn = u, ct = r, Et(e), a & 8192 && (t = e.stateNode, t._visibility = i ? t._visibility & -2 : t._visibility | 1, !i || l === null || o || ct || ke || (t = o || ke, n = ct, l = ke, ct = i || ct, ke = t, yl(e, 2), ct = n, ke = l), !i && Nn || ou(e, i)), a & 4 && (t = e.updateQueue, t !== null && (n = t.retryQueue, n !== null && (t.retryQueue = null, Is(e, n))));
      break;
    case 19:
      Tt(t, e, n), Et(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Is(e, t)));
      break;
    case 30:
      a & 512 && (ke || l === null || gt(l, l.return)), a = Pd(), i = Gi, o = (n & 335544064) === n, r = e.memoizedProps, Gi = o && dl(
        r.default,
        r.update
      ) !== "none", Tt(t, e, n), Et(e), o && l !== null && je && (e.flags |= 4), Gi = i, je = a;
      break;
    case 21:
      break;
    case 7:
      a & 512 && (ke || l === null || gt(l, l.return)), l && l.stateNode !== null && (l.stateNode._fragmentFiber = e);
    default:
      Tt(t, e, n), Et(e);
  }
}
function Et(e) {
  var t = e.flags;
  if (t & 2) {
    try {
      for (var n, l = e.return; l !== null; ) {
        if (ep(l)) {
          n = l;
          break;
        }
        l = l.return;
      }
      l = null;
      for (var a = e.return; a !== null; ) {
        if (gd(a)) {
          var i = a.stateNode;
          l === null ? l = [i] : l.push(i);
        }
        if (pd(a)) break;
        a = a.return;
      }
      var o = l;
      if (n == null) throw Error(A(160));
      switch (n.tag) {
        case 27:
          var r = n.stateNode, c = Jr(e);
          Xo(
            e,
            c,
            r,
            o
          );
          break;
        case 5:
          var u = n.stateNode;
          n.flags & 32 && (ai(u, ""), n.flags &= -33);
          var d = Jr(e);
          Xo(
            e,
            d,
            u,
            o
          );
          break;
        case 3:
        case 4:
          var m = n.stateNode.containerInfo, h = Jr(e);
          tu(
            e,
            h,
            m,
            o
          );
          break;
        default:
          throw Error(A(161));
      }
    } catch (f) {
      Me(e, e.return, f);
    }
    e.flags &= -3;
  }
  t & 4096 && (e.flags &= -4097);
}
function hp(e) {
  if (e.subtreeFlags & 1024)
    for (e = e.child; e !== null; ) {
      var t = e;
      hp(t), t.tag === 5 && t.flags & 1024 && (t = t.stateNode, hi = !0, t.reset(), hi = !1), e = e.sibling;
    }
}
function wa(e, t) {
  if (t.subtreeFlags & 9270)
    for (t = t.child; t !== null; )
      mp(t, e), t = t.sibling;
  else ip(t);
}
function mp(e, t) {
  var n = e.alternate;
  if (n === null) nu(e, !1);
  else
    switch (e.tag) {
      case 3:
        if (su = kn = !1, Kf(), wa(t, e), !kn && !Zo) {
          if (e = Mn, e !== null)
            for (var l = 0; l < e.length; l += 3) {
              n = e[l];
              var a = e[l + 1];
              qp(n, e[l + 2]), n = n.ownerDocument.documentElement, n !== null && n.animate(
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
          )), su = !0;
        }
        Mn = null;
        break;
      case 5:
        wa(t, e);
        break;
      case 4:
        l = kn, kn = !1, wa(t, e), kn && (Zo = !0), kn = l;
        break;
      case 22:
        e.memoizedState === null && (n.memoizedState !== null ? nu(e, !1) : wa(t, e));
        break;
      case 30:
        l = kn, a = Kf(), kn = !1, wa(t, e), kn && (e.flags |= 4);
        var i = e.memoizedProps, o = e.stateNode;
        t = al(i, o), o = al(n.memoizedProps, o);
        var r = dl(i.default, i.update);
        r === "none" ? t = !1 : (i = n.memoizedState, n.memoizedState = null, n = e.child, Lt = 0, t = xd(
          e,
          n,
          t,
          o,
          r,
          i,
          !0
        ), Lt !== (i === null ? 0 : i.length) && (e.flags |= 32)), e.flags & 4 && t ? (oi(
          e,
          e.memoizedProps.onUpdate
        ), Mn = a) : a !== null && (a.push.apply(a, Mn), Mn = a), kn = e.flags & 32 ? !0 : l;
        break;
      default:
        wa(t, e);
    }
}
function Tn(e, t) {
  if (t.subtreeFlags & 8772)
    for (t = t.child; t !== null; )
      sp(e, t.alternate, t), t = t.sibling;
}
function yl(e, t) {
  for (e = e.child; e !== null; ) {
    var n = e, l = t;
    switch (n.tag) {
      case 0:
      case 11:
      case 14:
      case 15:
        Vl(4, n, n.return), yl(
          n,
          l
        );
        break;
      case 1:
        gt(n, n.return);
        var a = n.stateNode;
        typeof a.componentWillUnmount == "function" && Pm(
          n,
          n.return,
          a
        ), yl(
          n,
          l
        );
        break;
      case 27:
        l & 2 && Fp(
          n.stateNode,
          n.type,
          n.memoizedProps
        );
      case 5:
        gt(n, n.return), n.tag !== 5 && n.tag !== 27 || Pi(n), yl(
          n,
          l
        );
        break;
      case 6:
        Pi(n);
        break;
      case 26:
        gt(n, n.return), a = n.stateNode, n.memoizedState !== null || a === null || ke || a.parentNode.removeChild(a), yl(
          n,
          l
        );
        break;
      case 22:
        n.memoizedState === null && yl(
          n,
          l
        );
        break;
      case 30:
        gt(n, n.return), yl(
          n,
          l
        );
        break;
      case 7:
        gt(n, n.return);
      default:
        yl(
          n,
          l
        );
    }
    e = e.sibling;
  }
}
function vn(e, t, n) {
  for (n = t.subtreeFlags & 8772 ? n : n & -2, t = t.child; t !== null; ) {
    var l = t.alternate, a = e, i = t, o = i.flags, r = (n & 1) !== 0;
    switch (i.tag) {
      case 0:
      case 11:
      case 15:
        vn(
          a,
          i,
          n
        ), Ms(4, i);
        break;
      case 1:
        if (vn(
          a,
          i,
          n
        ), l = i, a = l.stateNode, typeof a.componentDidMount == "function")
          try {
            a.componentDidMount();
          } catch (d) {
            Me(l, l.return, d);
          }
        if (l = i, a = l.updateQueue, a !== null) {
          var c = l.stateNode;
          try {
            var u = a.shared.hiddenCallbacks;
            if (u !== null)
              for (a.shared.hiddenCallbacks = null, a = 0; a < u.length; a++)
                om(u[a], c);
          } catch (d) {
            Me(l, l.return, d);
          }
        }
        r && o & 64 && Wm(i), En(i, i.return);
        break;
      case 27:
        n & 2 && tp(i);
      case 5:
        i.tag !== 5 && i.tag !== 27 || Qf(i), vn(
          a,
          i,
          n
        ), r && l === null && o & 4 && eu(i), En(i, i.return);
        break;
      case 6:
        Qf(i);
        break;
      case 26:
        c = i.stateNode, i.memoizedState !== null || c === null || ct || zu(
          xs(c.ownerDocument),
          i.type,
          c
        ), vn(
          a,
          i,
          n
        ), r && l === null && o & 4 && eu(i), En(i, i.return);
        break;
      case 12:
        vn(
          a,
          i,
          n
        );
        break;
      case 31:
        vn(
          a,
          i,
          n
        ), r && o & 4 && up(a, i);
        break;
      case 13:
        vn(
          a,
          i,
          n
        ), r && o & 4 && dp(a, i);
        break;
      case 22:
        i.memoizedState === null && vn(
          a,
          i,
          n
        ), En(i, i.return);
        break;
      case 30:
        vn(
          a,
          i,
          n
        ), En(i, i.return);
        break;
      case 7:
        En(i, i.return);
      default:
        vn(
          a,
          i,
          n
        );
    }
    t = t.sibling;
  }
}
function vd(e, t) {
  var n = null;
  e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), e = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (e = t.memoizedState.cachePool.pool), e !== n && (e != null && e.refCount++, n != null && Ts(n));
}
function yd(e, t) {
  e = null, t.alternate !== null && (e = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== e && (t.refCount++, e != null && Ts(e));
}
function an(e, t, n, l) {
  var a = (n & 335544064) === n;
  if (t.subtreeFlags & (a ? 10262 : 10256))
    for (t = t.child; t !== null; )
      pp(
        e,
        t,
        n,
        l
      ), t = t.sibling;
  else a && ap(t);
}
function pp(e, t, n, l) {
  var a = (n & 335544064) === n;
  a && t.alternate === null && t.return !== null && t.return.alternate !== null && vo(t);
  var i = t.flags;
  switch (t.tag) {
    case 0:
    case 11:
    case 15:
      an(
        e,
        t,
        n,
        l
      ), i & 2048 && Ms(9, t);
      break;
    case 1:
      an(
        e,
        t,
        n,
        l
      );
      break;
    case 3:
      an(
        e,
        t,
        n,
        l
      ), a && su && (e = e.containerInfo, e = e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, e.style.viewTransitionName === "root" && (e.style.viewTransitionName = ""), e = e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "none" && (e.style.viewTransitionName = "")), i & 2048 && (i = null, t.alternate !== null && (i = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== i && (t.refCount++, i != null && Ts(i)));
      break;
    case 12:
      if (i & 2048) {
        an(
          e,
          t,
          n,
          l
        ), i = t.stateNode;
        try {
          var o = t.memoizedProps, r = o.id, c = o.onPostCommit;
          typeof c == "function" && c(
            r,
            t.alternate === null ? "mount" : "update",
            i.passiveEffectDuration,
            -0
          );
        } catch (u) {
          Me(t, t.return, u);
        }
      } else
        an(
          e,
          t,
          n,
          l
        );
      break;
    case 31:
      an(
        e,
        t,
        n,
        l
      );
      break;
    case 13:
      an(
        e,
        t,
        n,
        l
      );
      break;
    case 23:
      break;
    case 22:
      o = t.stateNode, r = t.alternate, t.memoizedState !== null ? (a && r !== null && r.memoizedState === null && vo(r), o._visibility & 2 ? an(
        e,
        t,
        n,
        l
      ) : es(
        e,
        t
      )) : (a && r !== null && r.memoizedState !== null && vo(t), o._visibility & 2 ? an(
        e,
        t,
        n,
        l
      ) : (o._visibility |= 2, Ta(
        e,
        t,
        n,
        l,
        (t.subtreeFlags & 10256) !== 0 || !1
      ))), i & 2048 && vd(r, t);
      break;
    case 24:
      an(
        e,
        t,
        n,
        l
      ), i & 2048 && yd(t.alternate, t);
      break;
    case 30:
      a && (i = t.alternate, i !== null && (Bn(i.child, !0), Bn(t.child, !0))), an(
        e,
        t,
        n,
        l
      );
      break;
    default:
      an(
        e,
        t,
        n,
        l
      );
  }
}
function Ta(e, t, n, l, a) {
  for (a = a && ((t.subtreeFlags & 10256) !== 0 || !1), t = t.child; t !== null; ) {
    var i = e, o = t, r = n, c = l, u = o.flags;
    switch (o.tag) {
      case 0:
      case 11:
      case 15:
        Ta(
          i,
          o,
          r,
          c,
          a
        ), Ms(8, o);
        break;
      case 23:
        break;
      case 22:
        var d = o.stateNode;
        o.memoizedState !== null ? d._visibility & 2 ? Ta(
          i,
          o,
          r,
          c,
          a
        ) : es(
          i,
          o
        ) : (d._visibility |= 2, Ta(
          i,
          o,
          r,
          c,
          a
        )), a && u & 2048 && vd(
          o.alternate,
          o
        );
        break;
      case 24:
        Ta(
          i,
          o,
          r,
          c,
          a
        ), a && u & 2048 && yd(o.alternate, o);
        break;
      default:
        Ta(
          i,
          o,
          r,
          c,
          a
        );
    }
    t = t.sibling;
  }
}
function es(e, t) {
  if (t.subtreeFlags & 10256)
    for (t = t.child; t !== null; ) {
      var n = e, l = t, a = l.flags;
      switch (l.tag) {
        case 22:
          es(n, l), a & 2048 && vd(
            l.alternate,
            l
          );
          break;
        case 24:
          es(n, l), a & 2048 && yd(l.alternate, l);
          break;
        default:
          es(n, l);
      }
      t = t.sibling;
    }
}
var Pl = 8192;
function Kl(e, t, n) {
  if (e.subtreeFlags & Pl)
    for (e = e.child; e !== null; )
      gp(
        e,
        t,
        n
      ), e = e.sibling;
}
function gp(e, t, n) {
  switch (e.tag) {
    case 26:
      Kl(
        e,
        t,
        n
      ), e.flags & Pl && (e.memoizedState !== null ? _y(
        n,
        bn,
        e.memoizedState,
        e.memoizedProps
      ) : (e = e.stateNode, (t & 335544128) === t && yh(n, e)));
      break;
    case 5:
      Kl(
        e,
        t,
        n
      ), e.flags & Pl && (e = e.stateNode, (t & 335544128) === t && yh(n, e));
      break;
    case 3:
    case 4:
      var l = bn;
      bn = xs(e.stateNode.containerInfo), Kl(
        e,
        t,
        n
      ), bn = l;
      break;
    case 22:
      e.memoizedState === null && (l = e.alternate, l !== null && l.memoizedState !== null ? (l = Pl, Pl = 16777216, Kl(
        e,
        t,
        n
      ), Pl = l) : Kl(
        e,
        t,
        n
      ));
      break;
    case 30:
      if (e.flags & Pl && (l = e.memoizedProps.name, l != null && l !== "auto")) {
        var a = e.stateNode;
        a.paired = null, Ft === null && (Ft = /* @__PURE__ */ new Map()), Ft.set(l, a);
      }
      Kl(
        e,
        t,
        n
      );
      break;
    default:
      Kl(
        e,
        t,
        n
      );
  }
}
function xp(e) {
  var t = e.alternate;
  if (t !== null && (e = t.child, e !== null)) {
    t.child = null;
    do
      t = e.sibling, e.sibling = null, e = t;
    while (e !== null);
  }
}
function Mi(e) {
  var t = e.deletions;
  if (e.flags & 16) {
    if (t !== null)
      for (var n = 0; n < t.length; n++) {
        var l = t[n];
        ut = l, yp(
          l,
          e
        );
      }
    xp(e);
  }
  if (e.subtreeFlags & 10256)
    for (e = e.child; e !== null; )
      vp(e), e = e.sibling;
}
function vp(e) {
  switch (e.tag) {
    case 0:
    case 11:
    case 15:
      Mi(e), e.flags & 2048 && Vl(9, e, e.return);
      break;
    case 3:
      Mi(e);
      break;
    case 12:
      Mi(e);
      break;
    case 22:
      var t = e.stateNode;
      e.memoizedState !== null && t._visibility & 2 && (e.return === null || e.return.tag !== 13) ? (t._visibility &= -3, yo(e)) : Mi(e);
      break;
    default:
      Mi(e);
  }
}
function yo(e) {
  var t = e.deletions;
  if (e.flags & 16) {
    if (t !== null)
      for (var n = 0; n < t.length; n++) {
        var l = t[n];
        ut = l, yp(
          l,
          e
        );
      }
    xp(e);
  }
  for (e = e.child; e !== null; ) {
    switch (t = e, t.tag) {
      case 0:
      case 11:
      case 15:
        Vl(8, t, t.return), yo(t);
        break;
      case 22:
        n = t.stateNode, n._visibility & 2 && (n._visibility &= -3, yo(t));
        break;
      default:
        yo(t);
    }
    e = e.sibling;
  }
}
function yp(e, t) {
  for (; ut !== null; ) {
    var n = ut;
    switch (n.tag) {
      case 0:
      case 11:
      case 15:
        Vl(8, n, t);
        break;
      case 23:
      case 22:
        if (n.memoizedState !== null && n.memoizedState.cachePool !== null) {
          var l = n.memoizedState.cachePool.pool;
          l != null && l.refCount++;
        }
        break;
      case 24:
        Ts(n.memoizedState.cache);
    }
    if (l = n.child, l !== null) l.return = n, ut = l;
    else
      e: for (n = e; ut !== null; ) {
        l = ut;
        var a = l.sibling, i = l.return;
        if (rp(l), l === n) {
          ut = null;
          break e;
        }
        if (a !== null) {
          a.return = i, ut = a;
          break e;
        }
        ut = i;
      }
  }
}
var yv = {
  getCacheForType: function(e) {
    var t = vt(lt), n = t.data.get(e);
    return n === void 0 && (n = e(), t.data.set(e, n)), n;
  },
  cacheSignal: function() {
    return vt(lt).controller.signal;
  }
}, bv = typeof WeakMap == "function" ? WeakMap : Map, Ce = 0, De = null, ge = null, xe = 0, Te = 0, Qt = null, Cl = !1, bi = !1, bd = !1, rl = 0, Qe = 0, Yl = 0, oa = 0, Ko = 0, Jt = 0, si = 0, ts = null, $t = null, cu = !1, br = 0, bp = 0, Fo = 1 / 0, Jo = null, $l = null, Ve = 0, wn = null, pa = null, Ln = 0, uu = 0, du = null, Sp = null, Wa = null, Pa = null, ei = null, ns = 0, bo = null;
function en() {
  return Ce & 2 && xe !== 0 ? xe & -xe : oe.T !== null ? jd() : z0();
}
function jp() {
  if (Jt === 0)
    if (!(xe & 536870912) || me) {
      var e = Hs;
      Hs <<= 1, !(Hs & 3932160) && (Hs = 262144), Jt = e;
    } else Jt = 536870912;
  return e = jt.current, e !== null && (e.flags |= 32), Jt;
}
function oi(e, t) {
  if (t != null) {
    var n = e.stateNode, l = n.ref;
    l === null && (l = n.ref = Gp(
      al(e.memoizedProps, n)
    )), Pa === null && (Pa = []), Pa.push(t.bind(null, l));
  }
}
function Ut(e, t, n) {
  (e === De && (Te === 2 || Te === 9) || e.cancelPendingCommit !== null) && (ri(e, 0), Nl(
    e,
    xe,
    Jt,
    !1
  )), Cs(e, n), (!(Ce & 2) || e !== De) && (e === De && (!(Ce & 2) && (oa |= n), Qe === 4 && Nl(
    e,
    xe,
    Jt,
    !1
  )), Vn(e));
}
function wp(e, t, n) {
  if (Ce & 6) throw Error(A(327));
  var l = !n && (t & 127) === 0 && (t & e.expiredLanes) === 0 || zs(e, t), a = l ? wv(e, t) : Wr(e, t, !0), i = l;
  do {
    if (a === 0) {
      bi && !l && Nl(e, t, 0, !1);
      break;
    } else {
      if (n = e.current.alternate, i && !Sv(n)) {
        a = Wr(e, t, !1), i = !1;
        continue;
      }
      if (a === 2) {
        if (i = t, e.errorRecoveryDisabledLanes & i)
          var o = 0;
        else
          o = e.pendingLanes & -536870913, o = o !== 0 ? o : o & 536870912 ? 536870912 : 0;
        if (o !== 0) {
          t = o;
          e: {
            var r = e;
            a = ts;
            var c = r.current.memoizedState.isDehydrated;
            if (c && (ri(r, o).flags |= 256), o = Wr(
              r,
              o,
              !1
            ), o !== 2 && o !== 6) {
              if (bd && !c) {
                r.errorRecoveryDisabledLanes |= i, oa |= i, a = 4;
                break e;
              }
              i = $t, $t = a, i !== null && ($t === null ? $t = i : $t.push.apply(
                $t,
                i
              ));
            }
            a = o;
          }
          if (i = !1, a !== 2) continue;
        }
      }
      if (a === 1) {
        ri(e, 0), Nl(e, t, 0, !0);
        break;
      }
      e: {
        switch (l = e, i = a, i) {
          case 0:
          case 1:
            throw Error(A(345));
          case 4:
            if ((t & 4194048) !== t && (t & 62914560) !== t)
              break;
          case 6:
            Nl(
              l,
              t,
              Jt,
              !Cl
            );
            break e;
          case 2:
            $t = null;
            break;
          case 3:
          case 5:
            break;
          default:
            throw Error(A(329));
        }
        if ((t & 62914560) === t && (a = br + 300 - It(), 10 < a)) {
          if (Nl(
            l,
            t,
            Jt,
            !Cl
          ), sr(l, 0, !0) !== 0) break e;
          Ln = t, l.timeoutHandle = _d(
            Jf.bind(
              null,
              l,
              n,
              $t,
              Jo,
              cu,
              t,
              Jt,
              oa,
              si,
              Cl,
              i,
              "Throttled",
              -0,
              0
            ),
            a
          );
          break e;
        }
        Jf(
          l,
          n,
          $t,
          Jo,
          cu,
          t,
          Jt,
          oa,
          si,
          Cl,
          i,
          null,
          -0,
          0
        );
      }
    }
    break;
  } while (!0);
  Vn(e);
}
function Jf(e, t, n, l, a, i, o, r, c, u, d, m, h, f) {
  e.timeoutHandle = -1;
  var g = t.subtreeFlags, S = (i & 335544064) === i;
  if (m = null, (S || g & 8192 || (g & 16785408) === 16785408) && (m = {
    stylesheets: null,
    count: 0,
    imgCount: 0,
    imgBytes: 0,
    suspenseyImages: [],
    waitingForImages: !0,
    waitingForViewTransition: !1,
    unsuspend: On
  }, Ft = null, gp(
    t,
    i,
    m
  ), S && (g = m, S = e.containerInfo, S = (S.nodeType === 9 ? S : S.ownerDocument).__reactViewTransition, S != null && (g.count++, g.waitingForViewTransition = !0, g = vs.bind(g), S.finished.then(g, g))), g = (i & 62914560) === i ? br - It() : (i & 4194048) === i ? bp - It() : 0, g = zy(
    m,
    g
  ), g !== null)) {
    Ln = i, e.cancelPendingCommit = g(
      Wf.bind(
        null,
        e,
        t,
        i,
        n,
        l,
        a,
        o,
        r,
        c,
        u,
        d,
        m,
        null,
        h,
        f
      )
    ), Nl(e, i, o, !u);
    return;
  }
  Wf(
    e,
    t,
    i,
    n,
    l,
    a,
    o,
    r,
    c,
    u,
    d,
    m
  );
}
function Sv(e) {
  for (var t = e; ; ) {
    var n = t.tag;
    if ((n === 0 || n === 11 || n === 15) && t.flags & 16384 && (n = t.updateQueue, n !== null && (n = n.stores, n !== null)))
      for (var l = 0; l < n.length; l++) {
        var a = n[l], i = a.getSnapshot;
        a = a.value;
        try {
          if (!tn(i(), a)) return !1;
        } catch {
          return !1;
        }
      }
    if (n = t.child, t.subtreeFlags & 16384 && n !== null)
      n.return = t, t = n;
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
function Nl(e, t, n, l) {
  t = b0(e, t), t &= ~Ko, t &= ~oa, e.suspendedLanes |= t, e.pingedLanes &= ~t, l && (e.warmLanes |= t), l = e.expirationTimes;
  for (var a = t; 0 < a; ) {
    var i = 31 - Pt(a), o = 1 << i;
    l[i] = -1, a &= ~o;
  }
  n !== 0 && j0(e, n, t);
}
function Sr() {
  return Ce & 6 ? !0 : (Rs(0), !1);
}
function Sd() {
  if (ge !== null) {
    if (Te === 0)
      var e = ge.return;
    else
      e = ge, Pn = ba = null, ad(e), Fa = null, ds = 0, e = ge;
    for (; e !== null; )
      Im(e.alternate, e), e = e.return;
    ge = null;
  }
}
function ri(e, t) {
  var n = e.timeoutHandle;
  return n !== -1 && (e.timeoutHandle = -1, Xv(n)), n = e.cancelPendingCommit, n !== null && (e.cancelPendingCommit = null, n()), Ln = 0, Sd(), De = e, ge = n = el(e.current, null), xe = t, Te = 0, Qt = null, Cl = !1, bi = zs(e, t), bd = !1, si = Jt = Ko = oa = Yl = Qe = 0, $t = ts = null, cu = !1, rl = b0(e, t), dr(), n;
}
function _p(e, t) {
  de = null, oe.H = Go, t === vi || t === mr ? (t = wf(), Te = 3) : t === Ju ? (t = wf(), Te = 4) : Te = t === fd ? 8 : t !== null && typeof t == "object" && typeof t.then == "function" ? 6 : 1, Qt = t, ge === null && (Qe = 1, Vo(
    e,
    dn(t, e.current)
  ));
}
function zp() {
  var e = jt.current;
  return e === null ? !0 : (xe & 4194048) === xe ? zt === null : (xe & 62914560) === xe || xe & 536870912 ? e === zt : !1;
}
function Cp() {
  var e = oe.H;
  return oe.H = Go, e === null ? Go : e;
}
function Np() {
  var e = oe.A;
  return oe.A = yv, e;
}
function Io() {
  Qe = 4, Cl || (xe & 4194048) !== xe && jt.current !== null || (bi = !0), !(Yl & 134217727) && !(oa & 134217727) || De === null || Nl(
    De,
    xe,
    Jt,
    !1
  );
}
function Wr(e, t, n) {
  var l = Ce;
  Ce |= 2;
  var a = Cp(), i = Np();
  (De !== e || xe !== t) && (Jo = null, ri(e, t)), t = !1;
  var o = Qe;
  e: do
    try {
      if (Te !== 0 && ge !== null) {
        var r = ge, c = Qt;
        switch (Te) {
          case 8:
            Sd(), o = 6;
            break e;
          case 3:
          case 2:
          case 9:
          case 6:
            jt.current === null && (t = !0);
            var u = Te;
            if (Te = 0, Qt = null, Ga(e, r, c, u), n && bi) {
              o = 0;
              break e;
            }
            break;
          default:
            u = Te, Te = 0, Qt = null, Ga(e, r, c, u);
        }
      }
      jv(), o = Qe;
      break;
    } catch (d) {
      _p(e, d);
    }
  while (!0);
  return t && e.shellSuspendCounter++, Pn = ba = null, Ce = l, oe.H = a, oe.A = i, ge === null && (De = null, xe = 0, dr()), o;
}
function jv() {
  for (; ge !== null; ) kp(ge);
}
function wv(e, t) {
  var n = Ce;
  Ce |= 2;
  var l = Cp(), a = Np();
  De !== e || xe !== t ? (Jo = null, Fo = It() + 500, ri(e, t)) : bi = zs(
    e,
    t
  );
  e: do
    try {
      if (Te !== 0 && ge !== null) {
        t = ge;
        var i = Qt;
        t: switch (Te) {
          case 1:
            Te = 0, Qt = null, Ga(e, t, i, 1);
            break;
          case 2:
          case 9:
            if (jf(i)) {
              Te = 0, Qt = null, If(t);
              break;
            }
            t = function() {
              Te !== 2 && Te !== 9 || De !== e || (Te = 7), Vn(e);
            }, i.then(t, t);
            break e;
          case 3:
            Te = 7;
            break e;
          case 4:
            Te = 5;
            break e;
          case 7:
            jf(i) ? (Te = 0, Qt = null, If(t)) : (Te = 0, Qt = null, Ga(e, t, i, 7));
            break;
          case 5:
            var o = null;
            switch (ge.tag) {
              case 26:
                o = ge.memoizedState;
              case 5:
              case 27:
                var r = ge;
                if (o ? Wp(o) : r.stateNode.complete) {
                  Te = 0, Qt = null;
                  var c = r.sibling;
                  if (c !== null) ge = c;
                  else {
                    var u = r.return;
                    u !== null ? (ge = u, jr(u)) : ge = null;
                  }
                  break t;
                }
            }
            Te = 0, Qt = null, Ga(e, t, i, 5);
            break;
          case 6:
            Te = 0, Qt = null, Ga(e, t, i, 6);
            break;
          case 8:
            Sd(), Qe = 6;
            break e;
          default:
            throw Error(A(462));
        }
      }
      _v();
      break;
    } catch (d) {
      _p(e, d);
    }
  while (!0);
  return Pn = ba = null, oe.H = l, oe.A = a, Ce = n, ge !== null ? 0 : (De = null, xe = 0, dr(), Qe);
}
function _v() {
  for (; ge !== null && !qg(); )
    kp(ge);
}
function kp(e) {
  var t = Jm(e.alternate, e, rl);
  e.memoizedProps = e.pendingProps, t === null ? jr(e) : ge = t;
}
function If(e) {
  var t = e, n = t.alternate;
  switch (t.tag) {
    case 15:
    case 0:
      t = Uf(
        n,
        t,
        t.pendingProps,
        t.type,
        void 0,
        xe
      );
      break;
    case 11:
      t = Uf(
        n,
        t,
        t.pendingProps,
        t.type.render,
        t.ref,
        xe
      );
      break;
    case 5:
      ad(t);
      var l = t;
      l === ft && (me ? (Do(l), l.tag === 5 && l.stateNode != null && (Ue = l.stateNode)) : (Do(l), me = !0));
    default:
      Im(n, t), t = ge = W0(t, rl), t = Jm(n, t, rl);
  }
  e.memoizedProps = e.pendingProps, t === null ? jr(e) : ge = t;
}
function Ga(e, t, n, l) {
  Pn = ba = null, ad(t), Fa = null, ds = 0;
  var a = t.return;
  try {
    if (dv(
      e,
      a,
      t,
      n,
      xe
    )) {
      Qe = 1, Vo(
        e,
        dn(n, e.current)
      ), ge = null;
      return;
    }
  } catch (i) {
    if (a !== null) throw ge = a, i;
    Qe = 1, Vo(
      e,
      dn(n, e.current)
    ), ge = null;
    return;
  }
  t.flags & 32768 ? (me || l === 1 ? e = !0 : bi || xe & 536870912 ? e = !1 : (Cl = e = !0, (l === 2 || l === 9 || l === 3 || l === 6) && (l = jt.current, l !== null && l.tag === 13 && (l.flags |= 16384))), Tp(t, e)) : jr(t);
}
function jr(e) {
  var t = e;
  do {
    if (t.flags & 32768) {
      Tp(
        t,
        Cl
      );
      return;
    }
    e = t.return;
    var n = pv(
      t.alternate,
      t,
      rl
    );
    if (n !== null) {
      ge = n;
      return;
    }
    if (t = t.sibling, t !== null) {
      ge = t;
      return;
    }
    ge = t = e;
  } while (t !== null);
  Qe === 0 && (Qe = 5);
}
function Tp(e, t) {
  do {
    var n = gv(e.alternate, e);
    if (n !== null) {
      n.flags &= 32767, ge = n;
      return;
    }
    if (n = e.return, n !== null && (n.flags |= 32768, n.subtreeFlags = 0, n.deletions = null), !t && (e = e.sibling, e !== null)) {
      ge = e;
      return;
    }
    ge = e = n;
  } while (e !== null);
  Qe = 6, ge = null;
}
function Wf(e, t, n, l, a, i, o, r, c, u, d, m) {
  e.cancelPendingCommit = null;
  do
    wr();
  while (Ve !== 0);
  if (Ce & 6) throw Error(A(327));
  if (t !== null) {
    if (t === e.current) throw Error(A(177));
    e === De && (ge = De = null, xe = 0), pa = t, wn = e, Ln = n, du = a, Sp = l, zv(
      e,
      t,
      n,
      o,
      r,
      c,
      m
    );
  }
}
function zv(e, t, n, l, a, i, o) {
  var r = t.lanes | t.childLanes;
  if (uu = r, r |= Yu, Ig(
    e,
    n,
    r,
    l,
    a,
    i
  ), Pa = null, (n & 335544064) === n ? (ei = Px(e), l = 10262) : (ei = null, l = 10256), t.subtreeFlags & l || t.flags & l ? (e.callbackNode = null, e.callbackPriority = 0, Mv(Eo, function() {
    return pu(), null;
  })) : (e.callbackNode = null, e.callbackPriority = 0), Qo = !1, l = (t.flags & 13878) !== 0, t.subtreeFlags & 13878 || l) {
    l = oe.T, oe.T = null, a = Ne.p, Ne.p = 2, i = Ce, Ce |= 4;
    try {
      xv(e, t, n);
    } finally {
      Ce = i, Ne.p = a, oe.T = l;
    }
  }
  Ve = 1, Qo ? Wa = Iv(
    o,
    e.containerInfo,
    ei,
    fu,
    hu,
    Nv,
    mu,
    pu,
    Cv
  ) : (fu(), hu(), mu());
}
function Cv(e) {
  if (Ve !== 0) {
    var t = wn.onRecoverableError;
    t(e, { componentStack: null });
  }
}
function Nv() {
  Ve === 3 && (Ve = 0, mp(pa, wn), Ve = 4);
}
function fu() {
  if (Ve === 1) {
    Ve = 0;
    var e = wn, t = pa, n = Ln, l = (t.flags & 13878) !== 0;
    if (t.subtreeFlags & 13878 || l) {
      l = oe.T, oe.T = null;
      var a = Ne.p;
      Ne.p = 2;
      var i = Ce;
      Ce |= 4;
      try {
        Gi = Zo = !1, fp(t, e, n), n = yu;
        var o = Y0(e.containerInfo), r = n.focusedElem, c = n.selectionRange;
        if (o !== r && r && r.ownerDocument && V0(
          r.ownerDocument.documentElement,
          r
        )) {
          if (c !== null && Vu(r)) {
            var u = c.start, d = c.end;
            if (d === void 0 && (d = u), "selectionStart" in r)
              r.selectionStart = u, r.selectionEnd = Math.min(
                d,
                r.value.length
              );
            else {
              var m = r.ownerDocument || document, h = m && m.defaultView || window;
              if (h.getSelection) {
                var f = h.getSelection(), g = r.textContent.length, S = Math.min(c.start, g), z = c.end === void 0 ? S : Math.min(c.end, g);
                !f.extend && S > z && (o = z, z = S, S = o);
                var y = mf(
                  r,
                  S
                ), p = mf(
                  r,
                  z
                );
                if (y && p && (f.rangeCount !== 1 || f.anchorNode !== y.node || f.anchorOffset !== y.offset || f.focusNode !== p.node || f.focusOffset !== p.offset)) {
                  var x = m.createRange();
                  x.setStart(y.node, y.offset), f.removeAllRanges(), S > z ? (f.addRange(x), f.extend(p.node, p.offset)) : (x.setEnd(p.node, p.offset), f.addRange(x));
                }
              }
            }
          }
          for (m = [], f = r; f = f.parentNode; )
            f.nodeType === 1 && m.push({
              element: f,
              left: f.scrollLeft,
              top: f.scrollTop
            });
          for (typeof r.focus == "function" && r.focus(), r = 0; r < m.length; r++) {
            var b = m[r];
            b.element.scrollLeft = b.left, b.element.scrollTop = b.top;
          }
        }
        hi = !!vu, yu = vu = null;
      } finally {
        Ce = i, Ne.p = a, oe.T = l;
      }
    }
    e.current = t, Ve = 2;
  }
}
function hu() {
  if (Ve === 2) {
    Ve = 0;
    var e = wn, t = pa, n = (t.flags & 8772) !== 0;
    if (t.subtreeFlags & 8772 || n) {
      n = oe.T, oe.T = null;
      var l = Ne.p;
      Ne.p = 2;
      var a = Ce;
      Ce |= 4;
      try {
        sp(e, t.alternate, t);
      } finally {
        Ce = a, Ne.p = l, oe.T = n;
      }
    }
    Ve = 3;
  }
}
function mu() {
  if (Ve === 4 || Ve === 3) {
    Ve = 0;
    var e = Wa;
    Wa = null, Gg();
    var t = wn, n = pa, l = Ln, a = Sp, i = (l & 335544064) === l ? 10262 : 10256;
    if (n.subtreeFlags & i || n.flags & i ? Ve = 5 : (Ve = 0, pa = wn = null, Ep(t, t.pendingLanes)), i = t.pendingLanes, i === 0 && ($l = null), Lu(l), n = n.stateNode, Wt && typeof Wt.onCommitFiberRoot == "function")
      try {
        Wt.onCommitFiberRoot(
          _s,
          n,
          void 0,
          (n.current.flags & 128) === 128
        );
      } catch {
      }
    if (a !== null) {
      n = oe.T, i = Ne.p, Ne.p = 2, oe.T = null;
      try {
        for (var o = t.onRecoverableError, r = 0; r < a.length; r++) {
          var c = a[r];
          o(c.value, {
            componentStack: c.stack
          });
        }
      } finally {
        oe.T = n, Ne.p = i;
      }
    }
    if (a = Pa, o = ei, ei = null, a !== null && (Pa = null, o === null && (o = []), e !== null))
      for (c = 0; c < a.length; c++)
        n = (0, a[c])(
          o
        ), n !== void 0 && e.finished.finally(n);
    Ln & 3 && wr(), Vn(t), i = t.pendingLanes, l & 261930 && i & 42 ? t === bo ? ns++ : (ns = 0, bo = t) : (ns = 0, bo = null), Rs(0);
  }
}
function Ep(e, t) {
  (e.pooledCacheLanes &= t) === 0 && (t = e.pooledCache, t != null && (e.pooledCache = null, Ts(t)));
}
function wr() {
  return Wa !== null && (Wa.skipTransition(), Wa = null), fu(), hu(), mu(), pu();
}
function pu() {
  if (Ve !== 5) return !1;
  var e = wn, t = uu;
  uu = 0;
  var n = Lu(Ln), l = oe.T, a = Ne.p;
  try {
    Ne.p = 32 > n ? 32 : n, oe.T = null, n = du, du = null;
    var i = wn, o = Ln;
    if (Ve = 0, pa = wn = null, Ln = 0, Ce & 6) throw Error(A(331));
    var r = Ce;
    if (Ce |= 4, vp(i.current), pp(
      i,
      i.current,
      o,
      n
    ), Ce = r, Rs(0, !1), Wt && typeof Wt.onPostCommitFiberRoot == "function")
      try {
        Wt.onPostCommitFiberRoot(_s, i);
      } catch {
      }
    return !0;
  } finally {
    Ne.p = a, oe.T = l, Ep(e, t);
  }
}
function Pf(e, t, n) {
  t = dn(n, t), t = Kc(e.stateNode, t, 2), e = Ol(e, t, 2), e !== null && (Cs(e, 2), Vn(e));
}
function Me(e, t, n) {
  if (e.tag === 3)
    Pf(e, e, n);
  else
    for (; t !== null; ) {
      if (t.tag === 3) {
        Pf(
          t,
          e,
          n
        );
        break;
      } else if (t.tag === 1) {
        var l = t.stateNode;
        if (typeof t.type.getDerivedStateFromError == "function" || typeof l.componentDidCatch == "function" && ($l === null || !$l.has(l))) {
          e = dn(n, e), n = Xm(2), l = Ol(t, n, 2), l !== null && (Qm(
            n,
            l,
            t,
            e
          ), Cs(l, 2), Vn(l));
          break;
        }
      }
      t = t.return;
    }
}
function Pr(e, t, n) {
  var l = e.pingCache;
  if (l === null) {
    l = e.pingCache = new bv();
    var a = /* @__PURE__ */ new Set();
    l.set(t, a);
  } else
    a = l.get(t), a === void 0 && (a = /* @__PURE__ */ new Set(), l.set(t, a));
  a.has(n) || (bd = !0, a.add(n), e = kv.bind(null, e, t, n), t.then(e, e));
}
function kv(e, t, n) {
  var l = e.pingCache;
  l !== null && l.delete(t), e.pingedLanes |= e.suspendedLanes & n, e.warmLanes &= ~n, De === e && (xe & n) === n && (Qe === 4 || Qe === 3 && (xe & 62914560) === xe && 300 > It() - br ? Ce & 2 ? Ko |= n : ri(e, 0) : Ko |= n, si === xe && (si = 0)), Vn(e);
}
function Mp(e, t) {
  t === 0 && (t = S0()), e = ya(e, t), e !== null && (Cs(e, t), Vn(e));
}
function Tv(e) {
  var t = e.memoizedState, n = 0;
  t !== null && (n = t.retryLane), Mp(e, n);
}
function Ev(e, t) {
  var n = 0;
  switch (e.tag) {
    case 31:
    case 13:
      var l = e.stateNode, a = e.memoizedState;
      a !== null && (n = a.retryLane);
      break;
    case 19:
      l = e.stateNode;
      break;
    case 22:
      l = e.stateNode._retryCache;
      break;
    default:
      throw Error(A(314));
  }
  l !== null && l.delete(t), Mp(e, n);
}
function Mv(e, t) {
  return Du(e, t);
}
var ci = null, Ea = null, gu = !1, Wo = !1, ec = !1, kl = 0;
function Vn(e) {
  e !== Ea && e.next === null && (Ea === null ? ci = Ea = e : Ea = Ea.next = e), Wo = !0, gu || (gu = !0, Ov());
}
function Rs(e, t) {
  if (!ec && Wo) {
    ec = !0;
    do
      for (var n = !1, l = ci; l !== null; ) {
        if (e !== 0) {
          var a = l.pendingLanes;
          if (a === 0) var i = 0;
          else {
            var o = l.suspendedLanes, r = l.pingedLanes;
            i = (1 << 31 - Pt(42 | e) + 1) - 1, i &= a & ~(o & ~r), i = i & 201326741 ? i & 201326741 | 1 : i ? i | 2 : 0;
          }
          i !== 0 && (n = !0, eh(l, i));
        } else
          i = xe, i = sr(
            l,
            l === De ? i : 0,
            l.cancelPendingCommit !== null || l.timeoutHandle !== -1
          ), !(i & 3) || zs(l, i) || (n = !0, eh(l, i));
        l = l.next;
      }
    while (n);
    ec = !1;
  }
}
function Rv() {
  Rp();
}
function Rp() {
  Wo = gu = !1;
  var e = 0;
  kl !== 0 && Yv() && (e = kl);
  for (var t = It(), n = null, l = ci; l !== null; ) {
    var a = l.next, i = Op(l, t);
    i === 0 ? (l.next = null, n === null ? ci = a : n.next = a, a === null && (Ea = n)) : (n = l, (e !== 0 || i & 3) && (Wo = !0)), l = a;
  }
  Ve !== 0 && Ve !== 5 || Rs(e), kl !== 0 && (kl = 0);
}
function Op(e, t) {
  for (var n = e.suspendedLanes, l = e.pingedLanes, a = e.expirationTimes, i = e.pendingLanes & -62914561; 0 < i; ) {
    var o = 31 - Pt(i), r = 1 << o, c = a[o];
    c === -1 ? (!(r & n) || r & l) && (a[o] = Jg(r, t)) : c <= t && (e.expiredLanes |= r), i &= ~r;
  }
  if (t = De, n = xe, n = sr(
    e,
    e === t ? n : 0,
    e.cancelPendingCommit !== null || e.timeoutHandle !== -1
  ), l = e.callbackNode, n === 0 || e === t && (Te === 2 || Te === 9) || e.cancelPendingCommit !== null)
    return l !== null && l !== null && Mr(l), e.callbackNode = null, e.callbackPriority = 0;
  if (!(n & 3) || zs(e, n)) {
    if (t = n & -n, t === e.callbackPriority) return t;
    switch (l !== null && Mr(l), Lu(n)) {
      case 2:
      case 8:
        n = v0;
        break;
      case 32:
        n = Eo;
        break;
      case 268435456:
        n = y0;
        break;
      default:
        n = Eo;
    }
    return l = Ap.bind(null, e), n = Du(n, l), e.callbackPriority = t, e.callbackNode = n, t;
  }
  return l !== null && l !== null && Mr(l), e.callbackPriority = 2, e.callbackNode = null, 2;
}
function Ap(e, t) {
  if (Ve !== 0 && Ve !== 5)
    return e.callbackNode = null, e.callbackPriority = 0, null;
  var n = e.callbackNode;
  if (wr() && e.callbackNode !== n)
    return null;
  var l = xe;
  return l = sr(
    e,
    e === De ? l : 0,
    e.cancelPendingCommit !== null || e.timeoutHandle !== -1
  ), l === 0 ? null : (wp(e, l, t), Op(e, It()), e.callbackNode != null && e.callbackNode === n ? Ap.bind(null, e) : null);
}
function eh(e, t) {
  if (wr()) return null;
  wp(e, t, !0);
}
function Ov() {
  Qv(function() {
    Ce & 6 ? Du(
      x0,
      Rv
    ) : Rp();
  });
}
function jd() {
  if (kl === 0) {
    var e = da;
    e === 0 && (e = Us, Us <<= 1, !(Us & 261888) && (Us = 256)), kl = e;
  }
  return kl;
}
function th(e) {
  return e == null || typeof e == "symbol" || typeof e == "boolean" ? null : typeof e == "function" ? e : oo(e);
}
function Av(e, t, n, l, a) {
  if (t === "submit" && n && n.stateNode === a) {
    var i = th(
      (a[qt] || null).action
    ), o = l.submitter;
    o && (t = (t = o[qt] || null) ? th(t.formAction) : o.getAttribute("formAction"), t !== null && (i = t, o = null));
    var r = new rr(
      "action",
      "action",
      null,
      l,
      a
    );
    e.push({
      event: r,
      listeners: [
        {
          instance: null,
          listener: function() {
            if (l.defaultPrevented) {
              if (kl !== 0) {
                var c = new FormData(a, o);
                Qc(
                  n,
                  {
                    pending: !0,
                    data: c,
                    method: a.method,
                    action: i
                  },
                  null,
                  c
                );
              }
            } else
              typeof i == "function" && (r.preventDefault(), c = new FormData(a, o), Qc(
                n,
                {
                  pending: !0,
                  data: c,
                  method: a.method,
                  action: i
                },
                i,
                c
              ));
          },
          currentTarget: a
        }
      ]
    });
  }
}
for (var tc = 0; tc < Dc.length; tc++) {
  var nc = Dc[tc], Dv = nc.toLowerCase(), $v = nc[0].toUpperCase() + nc.slice(1);
  _n(
    Dv,
    "on" + $v
  );
}
_n(Q0, "onAnimationEnd");
_n(Z0, "onAnimationIteration");
_n(K0, "onAnimationStart");
_n("dblclick", "onDoubleClick");
_n("focusin", "onFocus");
_n("focusout", "onBlur");
_n(Xx, "onTransitionRun");
_n(Qx, "onTransitionStart");
_n(Zx, "onTransitionCancel");
_n(F0, "onTransitionEnd");
li("onMouseEnter", ["mouseout", "mouseover"]);
li("onMouseLeave", ["mouseout", "mouseover"]);
li("onPointerEnter", ["pointerout", "pointerover"]);
li("onPointerLeave", ["pointerout", "pointerover"]);
xa(
  "onChange",
  "change click focusin focusout input keydown keyup selectionchange".split(" ")
);
xa(
  "onSelect",
  "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(
    " "
  )
);
xa("onBeforeInput", [
  "compositionend",
  "keypress",
  "textInput",
  "paste"
]);
xa(
  "onCompositionEnd",
  "compositionend focusout keydown keypress keyup mousedown".split(" ")
);
xa(
  "onCompositionStart",
  "compositionstart focusout keydown keypress keyup mousedown".split(" ")
);
xa(
  "onCompositionUpdate",
  "compositionupdate focusout keydown keypress keyup mousedown".split(" ")
);
var ms = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(
  " "
), Lv = new Set(
  "beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(ms)
);
function Dp(e, t) {
  t = (t & 4) !== 0;
  for (var n = 0; n < e.length; n++) {
    var l = e[n], a = l.event;
    l = l.listeners;
    e: {
      var i = void 0;
      if (t)
        for (var o = l.length - 1; 0 <= o; o--) {
          var r = l[o], c = r.instance, u = r.currentTarget;
          if (r = r.listener, c !== i && a.isPropagationStopped())
            break e;
          i = r, a.currentTarget = u;
          try {
            i(a);
          } catch (d) {
            Ro(d);
          }
          a.currentTarget = null, i = c;
        }
      else
        for (o = 0; o < l.length; o++) {
          if (r = l[o], c = r.instance, u = r.currentTarget, r = r.listener, c !== i && a.isPropagationStopped())
            break e;
          i = r, a.currentTarget = u;
          try {
            i(a);
          } catch (d) {
            Ro(d);
          }
          a.currentTarget = null, i = c;
        }
    }
  }
}
function pe(e, t) {
  var n = t[Fd];
  n === void 0 && (n = t[Fd] = /* @__PURE__ */ new Set());
  var l = e + "__bubble";
  n.has(l) || ($p(t, e, 2, !1), n.add(l));
}
function lc(e, t, n) {
  var l = 0;
  t && (l |= 4), $p(
    n,
    e,
    l,
    t
  );
}
var Ws = "_reactListening" + Math.random().toString(36).slice(2);
function wd(e) {
  if (!e[Ws]) {
    e[Ws] = !0, N0.forEach(function(n) {
      n !== "selectionchange" && (Lv.has(n) || lc(n, !1, e), lc(n, !0, e));
    });
    var t = e.nodeType === 9 ? e : e.ownerDocument;
    t === null || t[Ws] || (t[Ws] = !0, lc("selectionchange", !1, t));
  }
}
function $p(e, t, n, l) {
  switch (ig(t)) {
    case 2:
      var a = Ty;
      break;
    case 8:
      a = Ey;
      break;
    default:
      a = Ed;
  }
  n = a.bind(
    null,
    t,
    n,
    e
  ), a = void 0, !Mc || t !== "touchstart" && t !== "touchmove" && t !== "wheel" || (a = !0), l ? a !== void 0 ? e.addEventListener(t, n, {
    capture: !0,
    passive: a
  }) : e.addEventListener(t, n, !0) : a !== void 0 ? e.addEventListener(t, n, {
    passive: a
  }) : e.addEventListener(t, n, !1);
}
function ac(e, t, n, l, a) {
  var i = l;
  if (!(t & 1) && !(t & 2) && l !== null)
    e: for (; ; ) {
      if (l === null) return;
      var o = l.tag;
      if (o === 3 || o === 4) {
        var r = l.stateNode.containerInfo;
        if (r === a) break;
        if (o === 4)
          for (o = l.return; o !== null; ) {
            var c = o.tag;
            if ((c === 3 || c === 4) && o.stateNode.containerInfo === a)
              return;
            o = o.return;
          }
        for (; r !== null; ) {
          if (o = ta(r), o === null) return;
          if (c = o.tag, c === 5 || c === 6 || c === 26 || c === 27) {
            l = i = o;
            continue e;
          }
          r = r.parentNode;
        }
      }
      l = l.return;
    }
  D0(function() {
    var u = i, d = Uu(n), m = [];
    e: {
      var h = J0.get(e);
      if (h !== void 0) {
        var f = rr, g = e;
        switch (e) {
          case "keypress":
            if (co(n) === 0) break e;
          case "keydown":
          case "keyup":
            f = Sx;
            break;
          case "focusin":
            g = "focus", f = Lr;
            break;
          case "focusout":
            g = "blur", f = Lr;
            break;
          case "beforeblur":
          case "afterblur":
            f = Lr;
            break;
          case "click":
            if (n.button === 2) break e;
          case "auxclick":
          case "dblclick":
          case "mousedown":
          case "mousemove":
          case "mouseup":
          case "mouseout":
          case "mouseover":
          case "contextmenu":
            f = lf;
            break;
          case "drag":
          case "dragend":
          case "dragenter":
          case "dragexit":
          case "dragleave":
          case "dragover":
          case "dragstart":
          case "drop":
            f = cx;
            break;
          case "touchcancel":
          case "touchend":
          case "touchmove":
          case "touchstart":
            f = Cx;
            break;
          case Q0:
          case Z0:
          case K0:
            f = fx;
            break;
          case F0:
            f = kx;
            break;
          case "scroll":
          case "scrollend":
            f = ox;
            break;
          case "wheel":
            f = Ex;
            break;
          case "copy":
          case "cut":
          case "paste":
            f = mx;
            break;
          case "gotpointercapture":
          case "lostpointercapture":
          case "pointercancel":
          case "pointerdown":
          case "pointermove":
          case "pointerout":
          case "pointerover":
          case "pointerup":
            f = sf;
            break;
          case "submit":
            f = _x;
            break;
          case "toggle":
          case "beforetoggle":
            f = Rx;
        }
        var S = (t & 4) !== 0, z = !S && (e === "scroll" || e === "scrollend"), y = S ? h !== null ? h + "Capture" : null : h;
        S = [];
        for (var p = u, x; p !== null; ) {
          var b = p;
          if (x = b.stateNode, b = b.tag, b !== 5 && b !== 26 && b !== 27 || x === null || y === null || (b = ss(p, y), b != null && S.push(
            ps(p, b, x)
          )), z) break;
          p = p.return;
        }
        0 < S.length && (h = new f(
          h,
          g,
          null,
          n,
          d
        ), m.push({ event: h, listeners: S }));
      }
    }
    if (!(t & 7)) {
      e: {
        if (f = e === "mouseover" || e === "pointerover", h = e === "mouseout" || e === "pointerout", f && n !== Ec && (g = n.relatedTarget || n.fromElement) && (ta(g) || g[gi]))
          break e;
        (h || f) && (g = d.window === d ? d : (f = d.ownerDocument) ? f.defaultView || f.parentWindow : window, h ? (f = n.relatedTarget || n.toElement, h = u, f = f ? ta(f) : null, f !== null && (z = ws(f), S = f.tag, f !== z || S !== 5 && S !== 27 && S !== 6) && (f = null)) : (h = null, f = u), h !== f && (S = lf, b = "onMouseLeave", y = "onMouseEnter", p = "mouse", (e === "pointerout" || e === "pointerover") && (S = sf, b = "onPointerLeave", y = "onPointerEnter", p = "pointer"), z = h == null ? g : Hi(h), x = f == null ? g : Hi(f), g = new S(
          b,
          p + "leave",
          h,
          n,
          d
        ), g.target = z, g.relatedTarget = x, b = null, ta(d) === u && (S = new S(
          y,
          p + "enter",
          f,
          n,
          d
        ), S.target = x, S.relatedTarget = z, b = S), z = b, S = h && f ? vc(
          h,
          f,
          Bv
        ) : null, h !== null && nh(
          m,
          g,
          h,
          S,
          !1
        ), f !== null && z !== null && nh(
          m,
          z,
          f,
          S,
          !0
        )));
      }
      e: {
        if (h = u ? Hi(u) : window, f = h.nodeName && h.nodeName.toLowerCase(), f === "select" || f === "input" && h.type === "file")
          var w = uf;
        else if (cf(h))
          if (q0)
            w = Gx;
          else {
            w = Hx;
            var T = Ux;
          }
        else
          f = h.nodeName, !f || f.toLowerCase() !== "input" || h.type !== "checkbox" && h.type !== "radio" ? u && Bu(u.elementType) && (w = uf) : w = qx;
        if (w && (w = w(e, u))) {
          H0(
            m,
            w,
            n,
            d
          );
          break e;
        }
        T && T(e, h, u);
      }
      switch (T = u ? Hi(u) : window, e) {
        case "focusin":
          (cf(T) || T.contentEditable === "true") && ($a = T, Oc = u, Qi = null);
          break;
        case "focusout":
          Qi = Oc = $a = null;
          break;
        case "mousedown":
          Ac = !0;
          break;
        case "contextmenu":
        case "mouseup":
        case "dragend":
          Ac = !1, pf(m, n, d);
          break;
        case "selectionchange":
          if (Yx) break;
        case "keydown":
        case "keyup":
          pf(m, n, d);
      }
      var N;
      if (Gu)
        e: {
          switch (e) {
            case "compositionstart":
              var _ = "onCompositionStart";
              break e;
            case "compositionend":
              _ = "onCompositionEnd";
              break e;
            case "compositionupdate":
              _ = "onCompositionUpdate";
              break e;
          }
          _ = void 0;
        }
      else
        Da ? B0(e, n) && (_ = "onCompositionEnd") : e === "keydown" && n.keyCode === 229 && (_ = "onCompositionStart");
      _ && (L0 && n.locale !== "ko" && (Da || _ !== "onCompositionStart" ? _ === "onCompositionEnd" && Da && (N = $0()) : (_l = d, Hu = "value" in _l ? _l.value : _l.textContent, Da = !0)), T = Po(u, _), 0 < T.length && (_ = new af(
        _,
        e,
        null,
        n,
        d
      ), m.push({ event: _, listeners: T }), N ? _.data = N : (N = U0(n), N !== null && (_.data = N)))), (N = Ax ? Dx(e, n) : $x(e, n)) && (_ = Po(u, "onBeforeInput"), 0 < _.length && (T = new af(
        "onBeforeInput",
        "beforeinput",
        null,
        n,
        d
      ), m.push({
        event: T,
        listeners: _
      }), T.data = N)), Av(
        m,
        e,
        u,
        n,
        d
      );
    }
    Dp(m, t);
  });
}
function ps(e, t, n) {
  return {
    instance: e,
    listener: t,
    currentTarget: n
  };
}
function Po(e, t) {
  for (var n = t + "Capture", l = []; e !== null; ) {
    var a = e, i = a.stateNode;
    if (a = a.tag, a !== 5 && a !== 26 && a !== 27 || i === null || (a = ss(e, n), a != null && l.unshift(
      ps(e, a, i)
    ), a = ss(e, t), a != null && l.push(
      ps(e, a, i)
    )), e.tag === 3) return l;
    e = e.return;
  }
  return [];
}
function Bv(e) {
  if (e === null) return null;
  do
    e = e.return;
  while (e && e.tag !== 5 && e.tag !== 27);
  return e || null;
}
function nh(e, t, n, l, a) {
  for (var i = t._reactName, o = []; n !== null && n !== l; ) {
    var r = n, c = r.alternate, u = r.stateNode;
    if (r = r.tag, c !== null && c === l) break;
    r !== 5 && r !== 26 && r !== 27 || u === null || (c = u, a ? (u = ss(n, i), u != null && o.unshift(
      ps(n, u, c)
    )) : a || (u = ss(n, i), u != null && o.push(
      ps(n, u, c)
    ))), n = n.return;
  }
  o.length !== 0 && e.push({ event: t, listeners: o });
}
var Uv = /\r\n?/g, Hv = /\u0000|\uFFFD/g;
function lh(e) {
  return (typeof e == "string" ? e : "" + e).replace(Uv, `
`).replace(Hv, "");
}
function Lp(e, t) {
  return t = lh(t), lh(e) === t;
}
function Ee(e, t, n, l, a, i) {
  switch (n) {
    case "children":
      if (typeof l == "string")
        t === "body" || t === "textarea" && l === "" || ai(e, l);
      else if (typeof l == "number" || typeof l == "bigint")
        t !== "body" && ai(e, "" + l);
      else return;
      break;
    case "className":
      Gs(e, "class", l);
      break;
    case "tabIndex":
      Gs(e, "tabindex", l);
      break;
    case "dir":
    case "role":
    case "viewBox":
    case "width":
    case "height":
      Gs(e, n, l);
      break;
    case "style":
      A0(e, l, i);
      return;
    case "data":
      if (t !== "object") {
        Gs(e, "data", l);
        break;
      }
    case "src":
    case "href":
      if (l === "" && (t !== "a" || n !== "href")) {
        e.removeAttribute(n);
        break;
      }
      if (l == null || typeof l == "function" || typeof l == "symbol" || typeof l == "boolean") {
        e.removeAttribute(n);
        break;
      }
      l = oo(l), e.setAttribute(n, l);
      break;
    case "action":
    case "formAction":
      if (typeof l == "function") {
        e.setAttribute(
          n,
          "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')"
        );
        break;
      } else
        typeof i == "function" && (n === "formAction" ? (t !== "input" && Ee(e, t, "name", a.name, a, null), Ee(
          e,
          t,
          "formEncType",
          a.formEncType,
          a,
          null
        ), Ee(
          e,
          t,
          "formMethod",
          a.formMethod,
          a,
          null
        ), Ee(
          e,
          t,
          "formTarget",
          a.formTarget,
          a,
          null
        )) : (Ee(e, t, "encType", a.encType, a, null), Ee(e, t, "method", a.method, a, null), Ee(e, t, "target", a.target, a, null)));
      if (l == null || typeof l == "symbol" || typeof l == "boolean") {
        e.removeAttribute(n);
        break;
      }
      l = oo(l), e.setAttribute(n, l);
      break;
    case "onClick":
      l != null && (e.onclick = On);
      return;
    case "onScroll":
      l != null && pe("scroll", e);
      return;
    case "onScrollEnd":
      l != null && pe("scrollend", e);
      return;
    case "dangerouslySetInnerHTML":
      if (l != null) {
        if (typeof l != "object" || !("__html" in l))
          throw Error(A(61));
        if (n = l.__html, n != null) {
          if (a.children != null) throw Error(A(60));
          i?.__html !== n && (e.innerHTML = n);
        }
      }
      break;
    case "multiple":
      e.multiple = l && typeof l != "function" && typeof l != "symbol";
      break;
    case "muted":
      e.muted = l && typeof l != "function" && typeof l != "symbol";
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
      if (l == null || typeof l == "function" || typeof l == "boolean" || typeof l == "symbol") {
        e.removeAttribute("xlink:href");
        break;
      }
      n = oo(l), e.setAttributeNS(
        "http://www.w3.org/1999/xlink",
        "xlink:href",
        n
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
      l != null && typeof l != "function" && typeof l != "symbol" ? e.setAttribute(n, l) : e.removeAttribute(n);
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
      l && typeof l != "function" && typeof l != "symbol" ? e.setAttribute(n, "") : e.removeAttribute(n);
      break;
    case "capture":
    case "download":
      l === !0 ? e.setAttribute(n, "") : l !== !1 && l != null && typeof l != "function" && typeof l != "symbol" ? e.setAttribute(n, l) : e.removeAttribute(n);
      break;
    case "cols":
    case "rows":
    case "size":
    case "span":
      l != null && typeof l != "function" && typeof l != "symbol" && !isNaN(l) && 1 <= l ? e.setAttribute(n, l) : e.removeAttribute(n);
      break;
    case "rowSpan":
    case "start":
      l == null || typeof l == "function" || typeof l == "symbol" || isNaN(l) ? e.removeAttribute(n) : e.setAttribute(n, l);
      break;
    case "popover":
      pe("beforetoggle", e), pe("toggle", e), so(e, "popover", l);
      break;
    case "xlinkActuate":
      Kn(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:actuate",
        l
      );
      break;
    case "xlinkArcrole":
      Kn(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:arcrole",
        l
      );
      break;
    case "xlinkRole":
      Kn(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:role",
        l
      );
      break;
    case "xlinkShow":
      Kn(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:show",
        l
      );
      break;
    case "xlinkTitle":
      Kn(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:title",
        l
      );
      break;
    case "xlinkType":
      Kn(
        e,
        "http://www.w3.org/1999/xlink",
        "xlink:type",
        l
      );
      break;
    case "xmlBase":
      Kn(
        e,
        "http://www.w3.org/XML/1998/namespace",
        "xml:base",
        l
      );
      break;
    case "xmlLang":
      Kn(
        e,
        "http://www.w3.org/XML/1998/namespace",
        "xml:lang",
        l
      );
      break;
    case "xmlSpace":
      Kn(
        e,
        "http://www.w3.org/XML/1998/namespace",
        "xml:space",
        l
      );
      break;
    case "is":
      so(e, "is", l);
      break;
    case "innerText":
    case "textContent":
      return;
    default:
      if (!(2 < n.length) || n[0] !== "o" && n[0] !== "O" || n[1] !== "n" && n[1] !== "N")
        n = ix.get(n) || n, so(e, n, l);
      else return;
  }
  je = !0;
}
function xu(e, t, n, l, a, i) {
  switch (n) {
    case "style":
      A0(e, l, i);
      return;
    case "dangerouslySetInnerHTML":
      if (l != null) {
        if (typeof l != "object" || !("__html" in l))
          throw Error(A(61));
        if (n = l.__html, n != null) {
          if (a.children != null) throw Error(A(60));
          i?.__html !== n && (e.innerHTML = n);
        }
      }
      break;
    case "children":
      if (typeof l == "string") ai(e, l);
      else if (typeof l == "number" || typeof l == "bigint")
        ai(e, "" + l);
      else return;
      break;
    case "onScroll":
      l != null && pe("scroll", e);
      return;
    case "onScrollEnd":
      l != null && pe("scrollend", e);
      return;
    case "onClick":
      l != null && (e.onclick = On);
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
      if (!k0.hasOwnProperty(n))
        e: {
          if (n[0] === "o" && n[1] === "n" && (a = n.endsWith("Capture"), i = n.slice(2, a ? n.length - 7 : void 0), t = e[qt] || null, t = t != null ? t[n] : null, typeof t == "function" && e.removeEventListener(i, t, a), typeof l == "function")) {
            typeof t != "function" && t !== null && (n in e ? e[n] = null : e.hasAttribute(n) && e.removeAttribute(n)), e.addEventListener(i, l, a);
            break e;
          }
          je = !0, n in e ? e[n] = l : l === !0 ? e.setAttribute(n, "") : so(e, n, l);
        }
      return;
  }
  je = !0;
}
function St(e, t, n) {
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
      pe("error", e), pe("load", e);
      var l = !1, a = !1, i;
      for (i in n)
        if (n.hasOwnProperty(i)) {
          var o = n[i];
          if (o != null)
            switch (i) {
              case "src":
                l = !0;
                break;
              case "srcSet":
                a = !0;
                break;
              case "children":
              case "dangerouslySetInnerHTML":
                throw Error(A(137, t));
              default:
                Ee(e, t, i, o, n, null);
            }
        }
      a && Ee(e, t, "srcSet", n.srcSet, n, null), l && Ee(e, t, "src", n.src, n, null);
      return;
    case "input":
      pe("invalid", e);
      var r = i = o = a = null, c = null, u = null;
      for (l in n)
        if (n.hasOwnProperty(l)) {
          var d = n[l];
          if (d != null)
            switch (l) {
              case "name":
                a = d;
                break;
              case "type":
                o = d;
                break;
              case "checked":
                c = d;
                break;
              case "defaultChecked":
                u = d;
                break;
              case "value":
                i = d;
                break;
              case "defaultValue":
                r = d;
                break;
              case "children":
              case "dangerouslySetInnerHTML":
                if (d != null)
                  throw Error(A(137, t));
                break;
              default:
                Ee(e, t, l, d, n, null);
            }
        }
      M0(
        e,
        i,
        r,
        c,
        u,
        o,
        a,
        !1
      );
      return;
    case "select":
      pe("invalid", e), l = o = i = null;
      for (a in n)
        if (n.hasOwnProperty(a) && (r = n[a], r != null))
          switch (a) {
            case "value":
              i = r;
              break;
            case "defaultValue":
              o = r;
              break;
            case "multiple":
              l = r;
            default:
              Ee(e, t, a, r, n, null);
          }
      t = i, n = o, e.multiple = !!l, t != null ? Qa(e, !!l, t, !1) : n != null && Qa(e, !!l, n, !0);
      return;
    case "textarea":
      pe("invalid", e), i = a = l = null;
      for (o in n)
        if (n.hasOwnProperty(o) && (r = n[o], r != null))
          switch (o) {
            case "value":
              l = r;
              break;
            case "defaultValue":
              a = r;
              break;
            case "children":
              i = r;
              break;
            case "dangerouslySetInnerHTML":
              if (r != null) throw Error(A(91));
              break;
            default:
              Ee(e, t, o, r, n, null);
          }
      O0(e, l, a, i);
      return;
    case "option":
      for (c in n)
        if (n.hasOwnProperty(c) && (l = n[c], l != null))
          switch (c) {
            case "selected":
              e.selected = l && typeof l != "function" && typeof l != "symbol";
              break;
            default:
              Ee(e, t, c, l, n, null);
          }
      return;
    case "dialog":
      pe("beforetoggle", e), pe("toggle", e), pe("cancel", e), pe("close", e);
      break;
    case "iframe":
    case "object":
      pe("load", e);
      break;
    case "video":
    case "audio":
      for (l = 0; l < ms.length; l++)
        pe(ms[l], e);
      break;
    case "image":
      pe("error", e), pe("load", e);
      break;
    case "details":
      pe("toggle", e);
      break;
    case "embed":
    case "source":
    case "link":
      pe("error", e), pe("load", e);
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
      for (u in n)
        if (n.hasOwnProperty(u) && (l = n[u], l != null))
          switch (u) {
            case "children":
            case "dangerouslySetInnerHTML":
              throw Error(A(137, t));
            default:
              Ee(e, t, u, l, n, null);
          }
      return;
    default:
      if (Bu(t)) {
        for (d in n)
          n.hasOwnProperty(d) && (l = n[d], l !== void 0 && xu(
            e,
            t,
            d,
            l,
            n,
            void 0
          ));
        return;
      }
  }
  for (r in n)
    n.hasOwnProperty(r) && (l = n[r], l != null && Ee(e, t, r, l, n, null));
}
var qv = {};
function Gv(e, t, n, l) {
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
      var a = null, i = null, o = null, r = null, c = null, u = null, d = null;
      for (f in n) {
        var m = n[f];
        if (n.hasOwnProperty(f) && m != null)
          switch (f) {
            case "checked":
              break;
            case "value":
              break;
            case "defaultValue":
              c = m;
            default:
              l.hasOwnProperty(f) || Ee(e, t, f, null, l, m);
          }
      }
      for (var h in l) {
        var f = l[h];
        if (m = n[h], l.hasOwnProperty(h) && (f != null || m != null))
          switch (h) {
            case "type":
              f !== m && (je = !0), i = f;
              break;
            case "name":
              f !== m && (je = !0), a = f;
              break;
            case "checked":
              f !== m && (je = !0), u = f;
              break;
            case "defaultChecked":
              f !== m && (je = !0), d = f;
              break;
            case "value":
              f !== m && (je = !0), o = f;
              break;
            case "defaultValue":
              f !== m && (je = !0), r = f;
              break;
            case "children":
            case "dangerouslySetInnerHTML":
              if (f != null)
                throw Error(A(137, t));
              break;
            default:
              f !== m && Ee(
                e,
                t,
                h,
                f,
                l,
                m
              );
          }
      }
      Tc(
        e,
        o,
        r,
        c,
        u,
        d,
        i,
        a
      );
      return;
    case "select":
      f = o = r = h = null;
      for (i in n)
        if (c = n[i], n.hasOwnProperty(i) && c != null)
          switch (i) {
            case "value":
              break;
            case "multiple":
              f = c;
            default:
              l.hasOwnProperty(i) || Ee(
                e,
                t,
                i,
                null,
                l,
                c
              );
          }
      for (a in l)
        if (i = l[a], c = n[a], l.hasOwnProperty(a) && (i != null || c != null))
          switch (a) {
            case "value":
              i !== c && (je = !0), h = i;
              break;
            case "defaultValue":
              i !== c && (je = !0), r = i;
              break;
            case "multiple":
              i !== c && (je = !0), o = i;
            default:
              i !== c && Ee(
                e,
                t,
                a,
                i,
                l,
                c
              );
          }
      t = r, n = o, l = f, h != null ? Qa(e, !!n, h, !1) : !!l != !!n && (t != null ? Qa(e, !!n, t, !0) : Qa(e, !!n, n ? [] : "", !1));
      return;
    case "textarea":
      f = h = null;
      for (r in n)
        if (a = n[r], n.hasOwnProperty(r) && a != null && !l.hasOwnProperty(r))
          switch (r) {
            case "value":
              break;
            case "children":
              break;
            default:
              Ee(e, t, r, null, l, a);
          }
      for (o in l)
        if (a = l[o], i = n[o], l.hasOwnProperty(o) && (a != null || i != null))
          switch (o) {
            case "value":
              a !== i && (je = !0), h = a;
              break;
            case "defaultValue":
              a !== i && (je = !0), f = a;
              break;
            case "children":
              break;
            case "dangerouslySetInnerHTML":
              if (a != null) throw Error(A(91));
              break;
            default:
              a !== i && Ee(e, t, o, a, l, i);
          }
      R0(e, h, f);
      return;
    case "option":
      for (var g in n)
        if (h = n[g], n.hasOwnProperty(g) && h != null && !l.hasOwnProperty(g))
          switch (g) {
            case "selected":
              e.selected = !1;
              break;
            default:
              Ee(
                e,
                t,
                g,
                null,
                l,
                h
              );
          }
      for (c in l)
        if (h = l[c], f = n[c], l.hasOwnProperty(c) && h !== f && (h != null || f != null))
          switch (c) {
            case "selected":
              h !== f && (je = !0), e.selected = h && typeof h != "function" && typeof h != "symbol";
              break;
            default:
              Ee(
                e,
                t,
                c,
                h,
                l,
                f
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
      for (var S in n)
        h = n[S], n.hasOwnProperty(S) && h != null && !l.hasOwnProperty(S) && Ee(e, t, S, null, l, h);
      for (u in l)
        if (h = l[u], f = n[u], l.hasOwnProperty(u) && h !== f && (h != null || f != null))
          switch (u) {
            case "children":
            case "dangerouslySetInnerHTML":
              if (h != null)
                throw Error(A(137, t));
              break;
            default:
              Ee(
                e,
                t,
                u,
                h,
                l,
                f
              );
          }
      return;
    default:
      if (Bu(t)) {
        for (var z in n)
          h = n[z], n.hasOwnProperty(z) && h !== void 0 && !l.hasOwnProperty(z) && xu(
            e,
            t,
            z,
            void 0,
            l,
            h
          );
        for (d in l)
          h = l[d], f = n[d], !l.hasOwnProperty(d) || h === f || h === void 0 && f === void 0 || xu(
            e,
            t,
            d,
            h,
            l,
            f
          );
        return;
      }
  }
  for (var y in n)
    h = n[y], n.hasOwnProperty(y) && h != null && !l.hasOwnProperty(y) && Ee(e, t, y, null, l, h);
  for (m in l)
    h = l[m], f = n[m], !l.hasOwnProperty(m) || h === f || h == null && f == null || Ee(e, t, m, h, l, f);
}
function ah(e) {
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
function Vv() {
  if (typeof performance.getEntriesByType == "function") {
    for (var e = 0, t = 0, n = performance.getEntriesByType("resource"), l = 0; l < n.length; l++) {
      var a = n[l], i = a.transferSize, o = a.initiatorType, r = a.duration;
      if (i && r && ah(o)) {
        for (o = 0, r = a.responseEnd, l += 1; l < n.length; l++) {
          var c = n[l], u = c.startTime;
          if (u > r) break;
          var d = c.transferSize, m = c.initiatorType;
          d && ah(m) && (c = c.responseEnd, o += d * (c < r ? 1 : (r - u) / (c - u)));
        }
        if (--l, t += 8 * (i + o) / (a.duration / 1e3), e++, 10 < e) break;
      }
    }
    if (0 < e) return t / e / 1e6;
  }
  return navigator.connection && (e = navigator.connection.downlink, typeof e == "number") ? e : 5;
}
var vu = null, yu = null;
function gs(e) {
  return e.nodeType === 9 ? e : e.ownerDocument;
}
function ih(e) {
  switch (e) {
    case "http://www.w3.org/2000/svg":
      return 1;
    case "http://www.w3.org/1998/Math/MathML":
      return 2;
    default:
      return 0;
  }
}
function Bp(e, t) {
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
function Up(e, t, n, l) {
  return n = gs(
    n
  ).createElement(e), n[xt] = l, n[qt] = t, St(n, e, t), dt(n), n;
}
function bu(e, t) {
  return e === "textarea" || e === "noscript" || typeof t.children == "string" || typeof t.children == "number" || typeof t.children == "bigint" || typeof t.dangerouslySetInnerHTML == "object" && t.dangerouslySetInnerHTML !== null && t.dangerouslySetInnerHTML.__html != null;
}
var ic = null;
function Yv() {
  var e = window.event;
  return e && e.type === "popstate" ? e === ic ? !1 : (ic = e, !0) : (ic = null, !1);
}
var _d = typeof setTimeout == "function" ? setTimeout : void 0, Xv = typeof clearTimeout == "function" ? clearTimeout : void 0, sh = typeof Promise == "function" ? Promise : void 0, oh = typeof requestAnimationFrame == "function" ? requestAnimationFrame : _d, Qv = typeof queueMicrotask == "function" ? queueMicrotask : typeof sh < "u" ? function(e) {
  return sh.resolve(null).then(e).catch(Zv);
} : _d;
function Zv(e) {
  setTimeout(function() {
    throw e;
  });
}
function Ql(e) {
  return e === "head";
}
function rh(e, t) {
  var n = t, l = 0;
  do {
    var a = n.nextSibling;
    if (e.removeChild(n), a && a.nodeType === 8)
      if (n = a.data, n === "/$" || n === "/&") {
        if (l === 0) {
          e.removeChild(a), mi(t);
          return;
        }
        l--;
      } else if (n === "$" || n === "$?" || n === "$~" || n === "$!" || n === "&")
        l++;
      else if (n === "html")
        oc(
          e.ownerDocument.documentElement
        );
      else if (n === "head") {
        n = e.ownerDocument.head, oc(n);
        for (var i = n.firstChild; i; ) {
          var o = i.nextSibling, r = i.nodeName;
          i[Ns] || r === "SCRIPT" || r === "STYLE" || r === "LINK" && i.rel.toLowerCase() === "stylesheet" || n.removeChild(i), i = o;
        }
      } else
        n === "body" && oc(e.ownerDocument.body);
    n = a;
  } while (n);
  mi(t);
}
function ch(e, t) {
  var n = e;
  e = 0;
  do {
    var l = n.nextSibling;
    if (n.nodeType === 1 ? t ? (n._stashedDisplay = n.style.display, n.style.display = "none") : (n.style.display = n._stashedDisplay || "", n.getAttribute("style") === "" && n.removeAttribute("style")) : n.nodeType === 3 && (t ? (n._stashedText = n.nodeValue, n.nodeValue = "") : n.nodeValue = n._stashedText || ""), l && l.nodeType === 8)
      if (n = l.data, n === "/$") {
        if (e === 0) break;
        e--;
      } else
        n !== "$" && n !== "$?" && n !== "$~" && n !== "$!" || e++;
    n = l;
  } while (n);
}
function Hp(e, t, n) {
  if (t = CSS.escape(t) !== t ? "r-" + btoa(t).replace(/=/g, "") : t, e.style.viewTransitionName = t, n != null && (e.style.viewTransitionClass = n), n = getComputedStyle(e), n.display === "inline") {
    if (t = e.getClientRects(), t.length === 1) var l = 1;
    else
      for (var a = l = 0; a < t.length; a++) {
        var i = t[a];
        0 < i.width && 0 < i.height && l++;
      }
    l === 1 && (e = e.style, e.display = t.length === 1 ? "inline-block" : "block", e.marginTop = "-" + n.paddingTop, e.marginBottom = "-" + n.paddingBottom);
  }
}
function qp(e, t) {
  e = e.style, t = t.style;
  var n = t != null ? t.hasOwnProperty("viewTransitionName") ? t.viewTransitionName : t.hasOwnProperty("view-transition-name") ? t["view-transition-name"] : null : null;
  e.viewTransitionName = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), n = t != null ? t.hasOwnProperty("viewTransitionClass") ? t.viewTransitionClass : t.hasOwnProperty("view-transition-class") ? t["view-transition-class"] : null : null, e.viewTransitionClass = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), e.display === "inline-block" && (t == null ? e.display = e.margin = "" : (n = t.display, e.display = n == null || typeof n == "boolean" ? "" : n, n = t.margin, n != null ? e.margin = n : (n = t.hasOwnProperty("marginTop") ? t.marginTop : t["margin-top"], e.marginTop = n == null || typeof n == "boolean" ? "" : n, t = t.hasOwnProperty("marginBottom") ? t.marginBottom : t["margin-bottom"], e.marginBottom = t == null || typeof t == "boolean" ? "" : t)));
}
function Kv(e, t, n) {
  return n = n.ownerDocument.defaultView, {
    rect: e,
    abs: t.position === "absolute" || t.position === "fixed",
    clip: t.clipPath !== "none" || t.overflow !== "visible" || t.filter !== "none" || t.mask !== "none" || t.mask !== "none" || t.borderRadius !== "0px",
    view: 0 <= e.bottom && 0 <= e.right && e.top <= n.innerHeight && e.left <= n.innerWidth
  };
}
function Su(e) {
  var t = e.getBoundingClientRect(), n = getComputedStyle(e);
  return Kv(t, n, e);
}
function Fv(e) {
  return e.documentElement.clientHeight;
}
function Jv(e) {
  this.addEventListener("load", e), this.addEventListener("error", e);
}
function Iv(e, t, n, l, a, i, o, r, c) {
  var u = t.nodeType === 9 ? t : t.ownerDocument;
  try {
    var d = u.startViewTransition({
      update: function() {
        var h = u.defaultView, f = h.navigation && h.navigation.transition, g = u.fonts.status;
        l();
        var S = [];
        if (g === "loaded" && (Fv(u), u.fonts.status === "loading" && S.push(u.fonts.ready)), g = S.length, e !== null)
          for (var z = e.suspenseyImages, y = 0, p = 0; p < z.length; p++) {
            var x = z[p];
            if (!x.complete) {
              var b = x.getBoundingClientRect();
              if (0 < b.bottom && 0 < b.right && b.top < h.innerHeight && b.left < h.innerWidth) {
                if (y += Pp(x), y > wo) {
                  S.length = g;
                  break;
                }
                x = new Promise(
                  Jv.bind(x)
                ), S.push(x);
              }
            }
          }
        if (0 < S.length)
          return h = Promise.race([
            Promise.all(S),
            new Promise(function(w) {
              return setTimeout(w, 500);
            })
          ]).then(a, a), (f ? Promise.allSettled([f.finished, h]) : h).then(i, i);
        if (a(), f)
          return f.finished.then(
            i,
            i
          );
        i();
      },
      types: n
    });
    u.__reactViewTransition = d;
    var m = [];
    return d.ready.then(
      function() {
        for (var h = u.documentElement.getAnimations({
          subtree: !0
        }), f = 0; f < h.length; f++) {
          var g = h[f], S = g.effect, z = S.pseudoElement;
          if (z != null && z.startsWith("::view-transition")) {
            m.push(g), g = S.getKeyframes();
            for (var y = z = void 0, p = !0, x = 0; x < g.length; x++) {
              var b = g[x], w = b.width;
              if (z === void 0) z = w;
              else if (z !== w) {
                p = !1;
                break;
              }
              if (w = b.height, y === void 0) y = w;
              else if (y !== w) {
                p = !1;
                break;
              }
              delete b.width, delete b.height, b.transform === "none" && delete b.transform;
            }
            p && z !== void 0 && y !== void 0 && (S.setKeyframes(g), p = getComputedStyle(
              S.target,
              S.pseudoElement
            ), p.width !== z || p.height !== y) && (p = g[0], p.width = z, p.height = y, p = g[g.length - 1], p.width = z, p.height = y, S.setKeyframes(g));
          }
        }
        o();
      },
      function(h) {
        u.__reactViewTransition === d && (u.__reactViewTransition = null);
        try {
          if (typeof h == "object" && h !== null)
            switch (h.name) {
              case "InvalidStateError":
                (h.message === "View transition was skipped because document visibility state is hidden." || h.message === "Skipping view transition because document visibility state has become hidden." || h.message === "Skipping view transition because viewport size changed." || h.message === "Transition was aborted because of invalid state") && (h = null);
            }
          h !== null && c(h);
        } finally {
          l(), a(), o();
        }
      }
    ), d.finished.finally(function() {
      for (var h = 0; h < m.length; h++)
        m[h].cancel();
      u.__reactViewTransition === d && (u.__reactViewTransition = null), r();
    }), d;
  } catch {
    return l(), a(), o(), null;
  }
}
function na(e, t) {
  this._scope = document.documentElement, this._selector = "::view-transition-" + e + "(" + t + ")";
}
na.prototype.animate = function(e, t) {
  return t = typeof t == "number" ? { duration: t } : $e({}, t), t.pseudoElement = this._selector, this._scope.animate(e, t);
};
na.prototype.getAnimations = function() {
  for (var e = this._scope, t = this._selector, n = e.getAnimations({ subtree: !0 }), l = [], a = 0; a < n.length; a++) {
    var i = n[a].effect;
    i !== null && i.target === e && i.pseudoElement === t && l.push(n[a]);
  }
  return l;
};
na.prototype.getComputedStyle = function() {
  return getComputedStyle(this._scope, this._selector);
};
function Gp(e) {
  return {
    name: e,
    group: new na("group", e),
    imagePair: new na("image-pair", e),
    old: new na("old", e),
    new: new na("new", e)
  };
}
function nn(e) {
  this._fragmentFiber = e, this._observers = this._eventListeners = null;
}
nn.prototype.addEventListener = function(e, t, n) {
  var l = null, a = null;
  if (!(n != null && typeof n != "boolean" && (l = n.signal || null, l !== null && l.aborted))) {
    this._eventListeners === null && (this._eventListeners = []);
    var i = this._eventListeners;
    if (Vp(i, e, t, n) === -1) {
      var o = this, r = t;
      n != null && typeof n != "boolean" && n.once === !0 && (r = function(c) {
        o.removeEventListener(
          e,
          t,
          n
        ), typeof t == "function" ? t.call(this, c) : t.handleEvent(c);
      }), l !== null && (a = o.removeEventListener.bind(
        o,
        e,
        t,
        n
      ), l.addEventListener("abort", a, { once: !0 }), a = l.removeEventListener.bind(l, "abort", a)), l = ui(n), i.push({
        type: e,
        listener: t,
        optionsOrUseCapture: n,
        attachedListener: r,
        cleanup: a
      }), Ht(
        this._fragmentFiber.child,
        !1,
        Wv,
        e,
        r,
        l
      );
    }
    this._eventListeners = i;
  }
};
function Wv(e, t, n, l) {
  return ot(e).addEventListener(
    t,
    n,
    l
  ), !1;
}
nn.prototype.removeEventListener = function(e, t, n) {
  var l = this._eventListeners;
  if (l !== null && (t = Vp(
    l,
    e,
    t,
    n
  ), t !== -1)) {
    var a = l[t];
    n = a.attachedListener;
    var i = a.cleanup;
    a = ui(a.optionsOrUseCapture), Ht(
      this._fragmentFiber.child,
      !1,
      Pv,
      e,
      n,
      a
    ), l.splice(t, 1), i !== null && i();
  }
};
function Pv(e, t, n, l) {
  return ot(e).removeEventListener(
    t,
    n,
    l
  ), !1;
}
function ui(e) {
  return e != null && typeof e != "boolean" && (e.once === !0 || e.signal instanceof AbortSignal) ? { capture: e.capture, passive: e.passive } : e;
}
function uh(e) {
  return e == null ? "c=0" : typeof e == "boolean" ? "c=" + (e ? "1" : "0") : "c=" + (e.capture ? "1" : "0");
}
function Vp(e, t, n, l) {
  if (e.length === 0) return -1;
  l = uh(l);
  for (var a = 0; a < e.length; a++) {
    var i = e[a];
    if (i.type === t && i.listener === n && uh(i.optionsOrUseCapture) === l)
      return a;
  }
  return -1;
}
nn.prototype.dispatchEvent = function(e) {
  var t = ga(
    this._fragmentFiber
  );
  if (t === null) return !0;
  t = ot(t);
  var n = this._eventListeners;
  if (n !== null && 0 < n.length || !e.bubbles) {
    var l = t.nodeType === 9 ? t.createComment("") : document.createTextNode("");
    if (n)
      for (var a = 0; a < n.length; a++) {
        var i = n[a];
        l.addEventListener(
          i.type,
          i.attachedListener,
          ui(i.optionsOrUseCapture)
        );
      }
    if (t.appendChild(l), e = l.dispatchEvent(e), n)
      for (a = 0; a < n.length; a++)
        i = n[a], l.removeEventListener(
          i.type,
          i.attachedListener,
          ui(i.optionsOrUseCapture)
        );
    return t.removeChild(l), e;
  }
  return t.dispatchEvent(e);
};
nn.prototype.focus = function(e) {
  Ht(
    this._fragmentFiber.child,
    !0,
    Yp,
    e,
    void 0,
    void 0
  );
};
function Yp(e, t) {
  return e.tag === 6 ? !1 : (e = ot(e), dy(e, t));
}
nn.prototype.focusLast = function(e) {
  var t = [];
  Ht(
    this._fragmentFiber.child,
    !0,
    zd,
    t,
    void 0,
    void 0
  );
  for (var n = t.length - 1; 0 <= n && !Yp(t[n], e); n--) ;
};
function zd(e, t) {
  return t.push(e), !1;
}
nn.prototype.blur = function() {
  var e = ga(
    this._fragmentFiber
  );
  e !== null && (e = ot(e), e = gs(e).activeElement, e !== null && Ht(
    this._fragmentFiber.child,
    !1,
    ey,
    e,
    void 0,
    void 0
  ));
};
function ey(e, t) {
  return e.tag === 6 ? !1 : (e = ot(e), e === t || e.contains(t) ? (t.blur(), !0) : !1);
}
nn.prototype.observeUsing = function(e) {
  this._observers === null && (this._observers = /* @__PURE__ */ new Set()), this._observers.add(e), Ht(
    this._fragmentFiber.child,
    !1,
    ty,
    e,
    void 0,
    void 0
  );
};
function ty(e, t) {
  return e.tag === 6 || (e = ot(e), t.observe(e)), !1;
}
nn.prototype.unobserveUsing = function(e) {
  var t = this._observers;
  if (t !== null && t.has(e)) {
    t.delete(e), Ht(
      this._fragmentFiber.child,
      !1,
      ny,
      e,
      void 0,
      void 0
    );
    for (var n = t = 0; n < jn.length; n++) {
      var l = jn[n];
      l.fragmentInstance === this && l.observer === e ? e.unobserve(l.instance) : jn[t++] = l;
    }
    jn.length = t;
  }
};
function ny(e, t) {
  return e.tag === 6 || (e = ot(e), t.unobserve(e)), !1;
}
var jn = [], sc = !1;
function ly(e, t, n) {
  jn.push({
    fragmentInstance: e,
    observer: t,
    instance: n
  }), sc || (sc = !0, fy(function() {
    sc = !1;
    var l = jn;
    jn = [];
    for (var a = 0; a < l.length; a++) {
      var i = l[a];
      i.observer.unobserve(i.instance);
    }
  }));
}
nn.prototype.getClientRects = function() {
  var e = [];
  return Ht(
    this._fragmentFiber.child,
    !1,
    ay,
    e,
    void 0,
    void 0
  ), e;
};
function ay(e, t) {
  if (e.tag === 6) {
    e = e.stateNode;
    var n = e.ownerDocument.createRange();
    n.selectNodeContents(e), t.push.apply(t, n.getClientRects());
  } else
    e = ot(e), t.push.apply(t, e.getClientRects());
  return !1;
}
nn.prototype.getRootNode = function(e) {
  var t = ga(
    this._fragmentFiber
  );
  return t === null ? this : ot(t).getRootNode(e);
};
nn.prototype.compareDocumentPosition = function(e) {
  var t = ga(
    this._fragmentFiber
  );
  if (t === null) return Node.DOCUMENT_POSITION_DISCONNECTED;
  var n = [];
  Ht(
    this._fragmentFiber.child,
    !1,
    zd,
    n,
    void 0,
    void 0
  );
  var l = ot(t);
  if (n.length === 0) {
    if (n = l, Vd(this._fragmentFiber)) {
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
      t != null && (n = t);
    }
    t = this._fragmentFiber;
    var a = l = n.compareDocumentPosition(e);
    return n === e ? a = Node.DOCUMENT_POSITION_CONTAINS : l & Node.DOCUMENT_POSITION_CONTAINED_BY && (n = h0(t)[1], n === null ? a = Node.DOCUMENT_POSITION_PRECEDING : (e = ot(n).compareDocumentPosition(
      e
    ), a = e === 0 || e & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)), a |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
  }
  t = ot(n[0]), a = ot(n[n.length - 1]);
  var i = Vd(this._fragmentFiber) ? t.parentElement : l;
  if (i == null)
    return Node.DOCUMENT_POSITION_DISCONNECTED;
  l = i.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_CONTAINED_BY, i = i.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_CONTAINED_BY;
  var o = t.compareDocumentPosition(e), r = a.compareDocumentPosition(e), c = o & Node.DOCUMENT_POSITION_CONTAINED_BY || r & Node.DOCUMENT_POSITION_CONTAINED_BY;
  return r = l && i && o & Node.DOCUMENT_POSITION_FOLLOWING && r & Node.DOCUMENT_POSITION_PRECEDING, t = l && t === e || i && a === e || c || r ? Node.DOCUMENT_POSITION_CONTAINED_BY : !l && t === e || !i && a === e ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : o, t & Node.DOCUMENT_POSITION_DISCONNECTED || t & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || iy(
    t,
    this._fragmentFiber,
    n[0],
    n[n.length - 1],
    e
  ) ? t : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
};
function iy(e, t, n, l, a) {
  var i = ta(a);
  if (e & Node.DOCUMENT_POSITION_CONTAINED_BY) {
    if (n = !!i)
      e: {
        for (; i !== null; ) {
          if (i.tag === 7 && (i === t || i.alternate === t)) {
            n = !0;
            break e;
          }
          i = i.return;
        }
        n = !1;
      }
    return n;
  }
  if (e & Node.DOCUMENT_POSITION_CONTAINS) {
    if (i === null)
      return i = a.ownerDocument, a === i || a === i.documentElement || a === i.body;
    e: {
      for (i = t, t = ga(t); i !== null; ) {
        if (!(i.tag !== 5 && i.tag !== 3 && i.tag !== 27 || i !== t && i.alternate !== t)) {
          i = !0;
          break e;
        }
        i = i.return;
      }
      i = !1;
    }
    return i;
  }
  return e & Node.DOCUMENT_POSITION_PRECEDING ? ((t = !!i) && !(t = i === n) && (t = vc(
    n,
    i,
    Yd
  ), t === null ? t = !1 : (Ht(
    t,
    !0,
    Og,
    i,
    n
  ), i = Ma, Ma = null, t = i !== null)), t) : e & Node.DOCUMENT_POSITION_FOLLOWING ? ((t = !!i) && !(t = i === l) && (t = vc(
    l,
    i,
    Yd
  ), t === null ? t = !1 : (Ht(
    t,
    !0,
    Ag,
    i,
    l
  ), i = Ma, xc = Ma = null, t = i !== null)), t) : !1;
}
function dh(e, t) {
  var n = e.ownerDocument.createRange();
  n.selectNodeContents(e), e = n.getBoundingClientRect(), window.scrollTo(
    window.scrollX + e.left,
    t ? window.scrollY + e.top : window.scrollY + e.bottom - window.innerHeight
  );
}
nn.prototype.scrollIntoView = function(e) {
  if (typeof e == "object") throw Error(A(566));
  var t = [];
  Ht(
    this._fragmentFiber.child,
    !1,
    zd,
    t,
    void 0,
    void 0
  );
  var n = e !== !1;
  if (t.length === 0) {
    var l = h0(
      this._fragmentFiber
    );
    if (l = n ? l[1] || l[0] || ga(this._fragmentFiber) : l[0] || l[1], l === null) return;
    if (l.tag === 6) {
      e = ot(l), dh(e, n);
      return;
    }
    if (l = ot(l), l.nodeType !== 9) {
      if (l.nodeType === 11) {
        n = "host" in l ? l.host : null, n !== null && n.scrollIntoView(e);
        return;
      }
      l.scrollIntoView(e);
    }
  }
  for (l = n ? t.length - 1 : 0; l !== (n ? -1 : t.length); ) {
    var a = t[l];
    a.tag === 6 ? (a = ot(a), dh(a, n)) : ot(a).scrollIntoView(e), l += n ? -1 : 1;
  }
};
function sy(e, t) {
  return e = ot(e), Xp(e, t), !1;
}
function Xp(e, t) {
  e.reactFragments == null && (e.reactFragments = /* @__PURE__ */ new Set()), e.reactFragments.add(t);
}
function Qp(e, t) {
  var n = t._eventListeners;
  if (n !== null)
    for (var l = 0; l < n.length; l++) {
      var a = n[l];
      e.addEventListener(
        a.type,
        a.attachedListener,
        ui(a.optionsOrUseCapture)
      );
    }
  e.nodeType !== 3 && (n = t._observers, n !== null && n.forEach(function(i) {
    for (var o = 0, r = 0; r < jn.length; r++) {
      var c = jn[r];
      (c.fragmentInstance !== t || c.observer !== i || c.instance !== e) && (jn[o++] = c);
    }
    jn.length = o, i.observe(e);
  }), Xp(e, t));
}
function oy(e, t) {
  var n = t._eventListeners;
  if (n !== null)
    for (var l = 0; l < n.length; l++) {
      var a = n[l];
      e.removeEventListener(
        a.type,
        a.attachedListener,
        ui(a.optionsOrUseCapture)
      );
    }
  e.nodeType !== 3 && (n = t._observers, n !== null && n.forEach(function(i) {
    typeof i.rootMargin == "string" ? ly(
      t,
      i,
      e
    ) : i.unobserve(e);
  }), e.reactFragments != null && e.reactFragments.delete(t));
}
function ju(e) {
  var t = e.firstChild;
  for (t && t.nodeType === 10 && (t = t.nextSibling); t; ) {
    var n = t;
    switch (t = t.nextSibling, n.nodeName) {
      case "HTML":
      case "HEAD":
      case "BODY":
        ju(n), or(n);
        continue;
      case "SCRIPT":
      case "STYLE":
        continue;
      case "LINK":
        if (n.rel.toLowerCase() === "stylesheet") continue;
    }
    e.removeChild(n);
  }
}
function ry(e, t, n, l) {
  for (; e.nodeType === 1; ) {
    var a = n;
    if (e.nodeName.toLowerCase() !== t.toLowerCase()) {
      if (!l && (e.nodeName !== "INPUT" || e.type !== "hidden"))
        break;
    } else if (l) {
      if (!e[Ns])
        switch (t) {
          case "meta":
            if (!e.hasAttribute("itemprop")) break;
            return e;
          case "link":
            if (i = e.getAttribute("rel"), i === "stylesheet" && e.hasAttribute("data-precedence"))
              break;
            if (i !== a.rel || e.getAttribute("href") !== (a.href == null || a.href === "" ? null : a.href) || e.getAttribute("crossorigin") !== (a.crossOrigin == null ? null : a.crossOrigin) || e.getAttribute("title") !== (a.title == null ? null : a.title))
              break;
            return e;
          case "style":
            if (e.hasAttribute("data-precedence")) break;
            return e;
          case "script":
            if (i = e.getAttribute("src"), (i !== (a.src == null ? null : a.src) || e.getAttribute("type") !== (a.type == null ? null : a.type) || e.getAttribute("crossorigin") !== (a.crossOrigin == null ? null : a.crossOrigin)) && i && e.hasAttribute("async") && !e.hasAttribute("itemprop"))
              break;
            return e;
          default:
            return e;
        }
    } else if (t === "input" && e.type === "hidden") {
      var i = a.name == null ? null : "" + a.name;
      if (a.type === "hidden" && e.getAttribute("name") === i)
        return e;
    } else return e;
    if (e = hn(e.nextSibling), e === null) break;
  }
  return null;
}
function cy(e, t, n) {
  if (t === "") return null;
  for (; e.nodeType !== 3; )
    if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !n || (e = hn(e.nextSibling), e === null)) return null;
  return e;
}
function Zp(e, t) {
  for (; e.nodeType !== 8; )
    if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !t || (e = hn(e.nextSibling), e === null)) return null;
  return e;
}
function wu(e) {
  return e.data === "$?" || e.data === "$~";
}
function Cd(e) {
  return e.data === "$!" || e.data === "$?" && e.ownerDocument.readyState !== "loading";
}
function uy(e, t) {
  var n = e.ownerDocument;
  if (e.data === "$~") e._reactRetry = t;
  else if (e.data !== "$?" || n.readyState !== "loading")
    t();
  else {
    var l = function() {
      t(), n.removeEventListener("DOMContentLoaded", l);
    };
    n.addEventListener("DOMContentLoaded", l), e._reactRetry = l;
  }
}
function hn(e) {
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
var _u = null;
function fh(e) {
  e = e.nextSibling;
  for (var t = 0; e; ) {
    if (e.nodeType === 8) {
      var n = e.data;
      if (n === "/$" || n === "/&") {
        if (t === 0)
          return hn(e.nextSibling);
        t--;
      } else
        n !== "$" && n !== "$!" && n !== "$?" && n !== "$~" && n !== "&" || t++;
    }
    e = e.nextSibling;
  }
  return null;
}
function hh(e) {
  e = e.previousSibling;
  for (var t = 0; e; ) {
    if (e.nodeType === 8) {
      var n = e.data;
      if (n === "$" || n === "$!" || n === "$?" || n === "$~" || n === "&") {
        if (t === 0) return e;
        t--;
      } else n !== "/$" && n !== "/&" || t++;
    }
    e = e.previousSibling;
  }
  return null;
}
function dy(e, t) {
  function n() {
    l = !0;
  }
  if (e.ownerDocument.activeElement === e) return !0;
  var l = !1;
  try {
    e.ownerDocument.addEventListener("focus", n, !0), (e.focus || HTMLElement.prototype.focus).call(e, t);
  } finally {
    e.ownerDocument.removeEventListener("focus", n, !0);
  }
  return l;
}
function fy(e) {
  oh(function() {
    oh(function(t) {
      return e(t);
    });
  });
}
function Kp(e, t, n) {
  switch (t = gs(n), e) {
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
function Fp(e, t, n) {
  for (var l in n) {
    var a = n[l];
    n.hasOwnProperty(l) && a != null && Ee(e, t, l, null, qv, a);
  }
  n.dangerouslySetInnerHTML != null && (e.textContent = ""), e.onclick === On && (e.onclick = null), or(e);
}
function oc(e) {
  for (var t = e.attributes; t.length; )
    e.removeAttributeNode(t[0]);
  or(e);
}
var mn = /* @__PURE__ */ new Map(), mh = /* @__PURE__ */ new Set();
function xs(e) {
  if (typeof e.getRootNode == "function") {
    var t = e.getRootNode();
    if (t.nodeType === 9 || t.nodeType === 11) return t;
  }
  return e.nodeType === 9 ? e : e.ownerDocument;
}
var fl = Ne.d;
Ne.d = {
  f: hy,
  r: my,
  D: py,
  C: gy,
  L: xy,
  m: vy,
  X: by,
  S: yy,
  M: Sy
};
function hy() {
  var e = fl.f(), t = Sr();
  return e || t;
}
function my(e) {
  var t = xi(e);
  t !== null && t.tag === 5 && t.type === "form" ? Am(t) : fl.r(e);
}
var Si = typeof document > "u" ? null : document;
function Jp(e, t, n) {
  var l = Si;
  if (l && typeof t == "string" && t) {
    var a = un(t);
    a = 'link[rel="' + e + '"][href="' + a + '"]', typeof n == "string" && (a += '[crossorigin="' + n + '"]'), mh.has(a) || (mh.add(a), e = { rel: e, crossOrigin: n, href: t }, l.querySelector(a) === null && (t = l.createElement("link"), St(t, "link", e), dt(t), l.head.appendChild(t)));
  }
}
function py(e) {
  fl.D(e), Jp("dns-prefetch", e, null);
}
function gy(e, t) {
  fl.C(e, t), Jp("preconnect", e, t);
}
function xy(e, t, n) {
  fl.L(e, t, n);
  var l = Si;
  if (l && e && t) {
    var a = 'link[rel="preload"][as="' + un(t) + '"]';
    t === "image" && n && n.imageSrcSet ? (a += '[imagesrcset="' + un(
      n.imageSrcSet
    ) + '"]', typeof n.imageSizes == "string" && (a += '[imagesizes="' + un(
      n.imageSizes
    ) + '"]')) : a += '[href="' + un(e) + '"]';
    var i = a;
    switch (t) {
      case "style":
        i = di(e);
        break;
      case "script":
        i = ji(e);
    }
    if (!(mn.has(i) || (e = $e(
      {
        rel: "preload",
        href: t === "image" && n && n.imageSrcSet ? void 0 : e,
        as: t
      },
      n
    ), mn.set(i, e), l.querySelector(a) !== null || t === "style" && l.querySelector(Os(i)) || t === "script" && l.querySelector(As(i))))) {
      var o = l.createElement("link");
      St(o, "link", e), t === "style" && (o[Mo] = !0, o.onload = o.onerror = function() {
        C0(o);
      }), dt(o), l.head.appendChild(o);
    }
  }
}
function vy(e, t) {
  fl.m(e, t);
  var n = Si;
  if (n && e) {
    var l = t && typeof t.as == "string" ? t.as : "script", a = 'link[rel="modulepreload"][as="' + un(l) + '"][href="' + un(e) + '"]', i = a;
    switch (l) {
      case "audioworklet":
      case "paintworklet":
      case "serviceworker":
      case "sharedworker":
      case "worker":
      case "script":
        i = ji(e);
    }
    if (!mn.has(i) && (e = $e({ rel: "modulepreload", href: e }, t), mn.set(i, e), n.querySelector(a) === null)) {
      switch (l) {
        case "audioworklet":
        case "paintworklet":
        case "serviceworker":
        case "sharedworker":
        case "worker":
        case "script":
          if (n.querySelector(As(i)))
            return;
      }
      l = n.createElement("link"), St(l, "link", e), dt(l), n.head.appendChild(l);
    }
  }
}
function yy(e, t, n) {
  fl.S(e, t, n);
  var l = Si;
  if (l && e) {
    var a = Xa(l).hoistableStyles, i = di(e);
    t = t || "default";
    var o = a.get(i);
    if (!o) {
      var r = { loading: 0, preload: null };
      if (o = l.querySelector(
        Os(i)
      ))
        r.loading = 5;
      else {
        e = $e(
          { rel: "stylesheet", href: e, "data-precedence": t },
          n
        ), (n = mn.get(i)) && Nd(e, n);
        var c = o = l.createElement("link");
        dt(c), St(c, "link", e), c._p = new Promise(function(u, d) {
          c.onload = u, c.onerror = d;
        }), c.addEventListener("load", function() {
          r.loading |= 1;
        }), c.addEventListener("error", function() {
          r.loading |= 2;
        }), r.loading |= 4, So(o, t, l);
      }
      o = {
        type: "stylesheet",
        instance: o,
        count: 1,
        state: r
      }, a.set(i, o);
    }
  }
}
function by(e, t) {
  fl.X(e, t);
  var n = Si;
  if (n && e) {
    var l = Xa(n).hoistableScripts, a = ji(e), i = l.get(a);
    i || (i = n.querySelector(As(a)), i || (e = $e({ src: e, async: !0 }, t), (t = mn.get(a)) && kd(e, t), i = n.createElement("script"), dt(i), St(i, "link", e), n.head.appendChild(i)), i = {
      type: "script",
      instance: i,
      count: 1,
      state: null
    }, l.set(a, i));
  }
}
function Sy(e, t) {
  fl.M(e, t);
  var n = Si;
  if (n && e) {
    var l = Xa(n).hoistableScripts, a = ji(e), i = l.get(a);
    i || (i = n.querySelector(As(a)), i || (e = $e({ src: e, async: !0, type: "module" }, t), (t = mn.get(a)) && kd(e, t), i = n.createElement("script"), dt(i), St(i, "link", e), n.head.appendChild(i)), i = {
      type: "script",
      instance: i,
      count: 1,
      state: null
    }, l.set(a, i));
  }
}
function ph(e, t, n, l) {
  var a = (a = El.current) ? xs(a) : null;
  if (!a) throw Error(A(446));
  switch (e) {
    case "meta":
    case "title":
      return null;
    case "style":
      return typeof n.precedence == "string" && typeof n.href == "string" ? (n = di(n.href), t = Xa(
        a
      ).hoistableStyles, l = t.get(n), l || (l = {
        type: "style",
        instance: null,
        count: 0,
        state: null
      }, t.set(n, l)), l) : { type: "void", instance: null, count: 0, state: null };
    case "link":
      if (n.rel === "stylesheet" && typeof n.href == "string" && typeof n.precedence == "string") {
        e = di(n.href);
        var i = Xa(
          a
        ).hoistableStyles, o = i.get(e);
        if (o || (a = a.ownerDocument || a, o = {
          type: "stylesheet",
          instance: null,
          count: 0,
          state: { loading: 0, preload: null }
        }, i.set(e, o), (i = a.querySelector(
          Os(e)
        )) ? i._p || (o.instance = i, o.state.loading = 5) : (i = mn.get(e), i || (i = {
          rel: "preload",
          as: "style",
          href: n.href,
          crossOrigin: n.crossOrigin,
          integrity: n.integrity,
          media: n.media,
          hrefLang: n.hrefLang,
          referrerPolicy: n.referrerPolicy
        }, mn.set(e, i)), jy(
          a,
          e,
          i,
          o.state
        ))), t && l === null)
          throw Error(A(528, ""));
        return o;
      }
      if (t && l !== null)
        throw Error(A(529, ""));
      return null;
    case "script":
      return t = n.async, n = n.src, typeof n == "string" && t && typeof t != "function" && typeof t != "symbol" ? (n = ji(n), t = Xa(
        a
      ).hoistableScripts, l = t.get(n), l || (l = {
        type: "script",
        instance: null,
        count: 0,
        state: null
      }, t.set(n, l)), l) : { type: "void", instance: null, count: 0, state: null };
    default:
      throw Error(A(444, e));
  }
}
function di(e) {
  return 'href="' + un(e) + '"';
}
function Os(e) {
  return 'link[rel="stylesheet"][' + e + "]";
}
function Ip(e) {
  return $e({}, e, {
    "data-precedence": e.precedence,
    precedence: null
  });
}
function jy(e, t, n, l) {
  if (t = e.querySelector(
    'link[rel="preload"][as="style"][' + t + "]"
  )) {
    if (t[Mo] !== !0) {
      l.loading = 1;
      return;
    }
  } else
    t = e.createElement("link"), t[Mo] = !0, t.onload = t.onerror = C0.bind(null, t), St(t, "link", n), dt(t), e.head.appendChild(t);
  l.preload = t, t.addEventListener("load", function() {
    return l.loading |= 1;
  }), t.addEventListener("error", function() {
    return l.loading |= 2;
  });
}
function ji(e) {
  return '[src="' + un(e) + '"]';
}
function As(e) {
  return "script[async]" + e;
}
function gh(e, t, n) {
  if (t.count++, t.instance === null)
    switch (t.type) {
      case "style":
        var l = e.querySelector(
          'style[data-href~="' + un(n.href) + '"]'
        );
        if (l)
          return t.instance = l, dt(l), l;
        var a = $e({}, n, {
          "data-href": n.href,
          "data-precedence": n.precedence,
          href: null,
          precedence: null
        });
        return l = (e.ownerDocument || e).createElement(
          "style"
        ), dt(l), St(l, "style", a), So(l, n.precedence, e), t.instance = l;
      case "stylesheet":
        a = di(n.href);
        var i = e.querySelector(
          Os(a)
        );
        if (i)
          return t.state.loading |= 4, t.instance = i, dt(i), i;
        l = Ip(n), (a = mn.get(a)) && Nd(l, a), i = (e.ownerDocument || e).createElement("link"), dt(i);
        var o = i;
        return o._p = new Promise(function(r, c) {
          o.onload = r, o.onerror = c;
        }), St(i, "link", l), t.state.loading |= 4, So(i, n.precedence, e), t.instance = i;
      case "script":
        return i = ji(n.src), (a = e.querySelector(
          As(i)
        )) ? (t.instance = a, dt(a), a) : (l = n, (a = mn.get(i)) && (l = $e({}, n), kd(l, a)), e = e.ownerDocument || e, a = e.createElement("script"), dt(a), St(a, "link", l), e.head.appendChild(a), t.instance = a);
      case "void":
        return null;
      default:
        throw Error(A(443, t.type));
    }
  else
    t.type === "stylesheet" && !(t.state.loading & 4) && (l = t.instance, t.state.loading |= 4, So(l, n.precedence, e));
  return t.instance;
}
function So(e, t, n) {
  for (var l = n.querySelectorAll(
    'link[rel="stylesheet"][data-precedence],style[data-precedence]'
  ), a = l.length ? l[l.length - 1] : null, i = a, o = 0; o < l.length; o++) {
    var r = l[o];
    if (r.dataset.precedence === t) i = r;
    else if (i !== a) break;
  }
  i ? i.parentNode.insertBefore(e, i.nextSibling) : (t = n.nodeType === 9 ? n.head : n, t.insertBefore(e, t.firstChild));
}
function Nd(e, t) {
  e.crossOrigin == null && (e.crossOrigin = t.crossOrigin), e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy), e.title == null && (e.title = t.title);
}
function kd(e, t) {
  e.crossOrigin == null && (e.crossOrigin = t.crossOrigin), e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy), e.integrity == null && (e.integrity = t.integrity);
}
var jo = null;
function xh(e, t, n) {
  if (jo === null) {
    var l = /* @__PURE__ */ new Map(), a = jo = /* @__PURE__ */ new Map();
    a.set(n, l);
  } else
    a = jo, l = a.get(n), l || (l = /* @__PURE__ */ new Map(), a.set(n, l));
  if (l.has(e)) return l;
  for (l.set(e, null), n = n.getElementsByTagName(e), a = 0; a < n.length; a++) {
    var i = n[a];
    if (!(i[Ns] || i[xt] || e === "link" && i.getAttribute("rel") === "stylesheet") && i.namespaceURI !== "http://www.w3.org/2000/svg") {
      var o = i.getAttribute(t) || "";
      o = e + o;
      var r = l.get(o);
      r ? r.push(i) : l.set(o, [i]);
    }
  }
  return l;
}
function zu(e, t, n) {
  e = e.ownerDocument || e, e.head.insertBefore(
    n,
    t === "title" ? e.querySelector("head > title") : null
  );
}
function wy(e, t, n) {
  if (n === 1 || t.itemProp != null) return !1;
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
function vh(e, t) {
  return e === "img" && t.src != null && t.src !== "" && t.onLoad == null && t.loading !== "lazy";
}
function Wp(e) {
  return !(e.type === "stylesheet" && !(e.state.loading & 3));
}
function Pp(e) {
  return (e.width || 100) * (e.height || 100) * (typeof devicePixelRatio == "number" ? devicePixelRatio : 1) * 0.25;
}
function yh(e, t) {
  typeof t.decode == "function" && (e.imgCount++, t.complete || (e.imgBytes += Pp(t), e.suspenseyImages.push(t)), e = Cy.bind(e), t.decode().then(e, e));
}
function _y(e, t, n, l) {
  if (n.type === "stylesheet" && (typeof l.media != "string" || matchMedia(l.media).matches !== !1) && !(n.state.loading & 4)) {
    if (n.instance === null) {
      var a = di(l.href), i = t.querySelector(
        Os(a)
      );
      if (i) {
        t = i._p, t !== null && typeof t == "object" && typeof t.then == "function" && (e.count++, e = vs.bind(e), t.then(e, e)), n.state.loading |= 4, n.instance = i, dt(i);
        return;
      }
      i = t.ownerDocument || t, l = Ip(l), (a = mn.get(a)) && Nd(l, a), i = i.createElement("link"), dt(i);
      var o = i;
      o._p = new Promise(function(r, c) {
        o.onload = r, o.onerror = c;
      }), St(i, "link", l), n.instance = i;
    }
    e.stylesheets === null && (e.stylesheets = /* @__PURE__ */ new Map()), e.stylesheets.set(n, t), (t = n.state.preload) && !(n.state.loading & 3) && (e.count++, n = vs.bind(e), t.addEventListener("load", n), t.addEventListener("error", n));
  }
}
var wo = 0;
function zy(e, t) {
  return e.stylesheets && e.count === 0 && _o(e, e.stylesheets), 0 < e.count || 0 < e.imgCount ? function(n) {
    var l = setTimeout(function() {
      if (e.stylesheets && _o(e, e.stylesheets), e.unsuspend) {
        var i = e.unsuspend;
        e.unsuspend = null, i();
      }
    }, 6e4 + t);
    0 < e.imgBytes && wo === 0 && (wo = 62500 * Vv());
    var a = setTimeout(
      function() {
        if (e.waitingForImages = !1, e.count === 0 && (e.stylesheets && _o(e, e.stylesheets), e.unsuspend)) {
          var i = e.unsuspend;
          e.unsuspend = null, i();
        }
      },
      (e.imgBytes > wo ? 50 : 800) + t
    );
    return e.unsuspend = n, function() {
      e.unsuspend = null, clearTimeout(l), clearTimeout(a);
    };
  } : null;
}
function eg(e) {
  if (e.count === 0 && (e.imgCount === 0 || !e.waitingForImages)) {
    if (e.stylesheets) _o(e, e.stylesheets);
    else if (e.unsuspend) {
      var t = e.unsuspend;
      e.unsuspend = null, t();
    }
  }
}
function vs() {
  this.count--, eg(this);
}
function Cy() {
  this.imgCount--, eg(this);
}
var er = null;
function _o(e, t) {
  e.stylesheets = null, e.unsuspend !== null && (e.count++, er = /* @__PURE__ */ new Map(), t.forEach(Ny, e), er = null, vs.call(e));
}
function Ny(e, t) {
  if (!(t.state.loading & 4)) {
    var n = er.get(e);
    if (n) var l = n.get(null);
    else {
      n = /* @__PURE__ */ new Map(), er.set(e, n);
      for (var a = e.querySelectorAll(
        "link[data-precedence],style[data-precedence]"
      ), i = 0; i < a.length; i++) {
        var o = a[i];
        (o.nodeName === "LINK" || o.getAttribute("media") !== "not all") && (n.set(o.dataset.precedence, o), l = o);
      }
      l && n.set(null, l);
    }
    a = t.instance, o = a.getAttribute("data-precedence"), i = n.get(o) || l, i === l && n.set(null, a), n.set(o, a), this.count++, l = vs.bind(this), a.addEventListener("load", l), a.addEventListener("error", l), i ? i.parentNode.insertBefore(a, i.nextSibling) : (e = e.nodeType === 9 ? e.head : e, e.insertBefore(a, e.firstChild)), t.state.loading |= 4;
  }
}
var fi = {
  $$typeof: Rn,
  Provider: null,
  Consumer: null,
  _currentValue: la,
  _currentValue2: la,
  _threadCount: 0
};
function ky(e, t, n, l, a, i, o, r, c) {
  this.tag = 1, this.containerInfo = e, this.pingCache = this.current = this.pendingChildren = null, this.timeoutHandle = -1, this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null, this.callbackPriority = 0, this.expirationTimes = Rr(-1), this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0, this.entanglements = Rr(0), this.hiddenUpdates = Rr(null), this.identifierPrefix = l, this.onUncaughtError = a, this.onCaughtError = i, this.onRecoverableError = o, this.pooledCache = null, this.pooledCacheLanes = 0, this.formState = c, this.transitionTypes = null, this.incompleteTransitions = /* @__PURE__ */ new Map();
}
function tg(e, t, n, l, a, i, o, r, c, u, d, m) {
  return e = new ky(
    e,
    t,
    n,
    o,
    c,
    u,
    d,
    m,
    r
  ), t = 1, i === !0 && (t |= 24), i = Bt(3, null, null, t), e.current = i, i.stateNode = e, t = Ku(), t.refCount++, e.pooledCache = t, t.refCount++, i.memoizedState = {
    element: l,
    isDehydrated: n,
    cache: t
  }, Iu(i), e;
}
function ng(e) {
  return e ? (e = Ua, e) : Ua;
}
function lg(e, t, n, l, a, i) {
  a = ng(a), l.context === null ? l.context = a : l.pendingContext = a, l = Rl(t), l.payload = { element: n }, i = i === void 0 ? null : i, i !== null && (l.callback = i), n = Ol(e, l, t), n !== null && (Ut(n, e, t), Ki(n, e, t));
}
function bh(e, t) {
  if (e = e.memoizedState, e !== null && e.dehydrated !== null) {
    var n = e.retryLane;
    e.retryLane = n !== 0 && n < t ? n : t;
  }
}
function Td(e, t) {
  bh(e, t), (e = e.alternate) && bh(e, t);
}
function ag(e) {
  if (e.tag === 13 || e.tag === 31) {
    var t = ya(e, 67108864);
    t !== null && Ut(t, e, 67108864), Td(e, 67108864);
  }
}
function Sh(e) {
  if (e.tag === 13 || e.tag === 31) {
    var t = en();
    t = $u(t);
    var n = ya(e, t);
    n !== null && Ut(n, e, t), Td(e, t);
  }
}
var hi = !0;
function Ty(e, t, n, l) {
  var a = oe.T;
  oe.T = null;
  var i = Ne.p;
  try {
    Ne.p = 2, Ed(e, t, n, l);
  } finally {
    Ne.p = i, oe.T = a;
  }
}
function Ey(e, t, n, l) {
  var a = oe.T;
  oe.T = null;
  var i = Ne.p;
  try {
    Ne.p = 8, Ed(e, t, n, l);
  } finally {
    Ne.p = i, oe.T = a;
  }
}
function Ed(e, t, n, l) {
  if (hi) {
    var a = Cu(l);
    if (a === null)
      ac(
        e,
        t,
        l,
        tr,
        n
      ), jh(e, l);
    else if (Ry(
      a,
      e,
      t,
      n,
      l
    ))
      l.stopPropagation();
    else if (jh(e, l), t & 4 && -1 < My.indexOf(e)) {
      for (; a !== null; ) {
        var i = xi(a);
        if (i !== null)
          switch (i.tag) {
            case 3:
              if (i = i.stateNode, i.current.memoizedState.isDehydrated) {
                var o = Il(i.pendingLanes);
                if (o !== 0) {
                  var r = i;
                  for (r.pendingLanes |= 2, r.entangledLanes |= 2; o; ) {
                    var c = 1 << 31 - Pt(o);
                    r.entanglements[1] |= c, o &= ~c;
                  }
                  Vn(i), !(Ce & 6) && (Fo = It() + 500, Rs(0));
                }
              }
              break;
            case 31:
            case 13:
              r = ya(i, 2), r !== null && Ut(r, i, 2), Sr(), Td(i, 2);
          }
        if (i = Cu(l), i === null && ac(
          e,
          t,
          l,
          tr,
          n
        ), i === a) break;
        a = i;
      }
      a !== null && l.stopPropagation();
    } else
      ac(
        e,
        t,
        l,
        null,
        n
      );
  }
}
function Cu(e) {
  return e = Uu(e), Md(e);
}
var tr = null;
function Md(e) {
  if (tr = null, e = ta(e), e !== null) {
    var t = ws(e);
    if (t === null) e = null;
    else {
      var n = t.tag;
      if (n === 13) {
        if (e = u0(t), e !== null) return e;
        e = null;
      } else if (n === 31) {
        if (e = d0(t), e !== null) return e;
        e = null;
      } else if (n === 3) {
        if (t.stateNode.current.memoizedState.isDehydrated)
          return t.tag === 3 ? t.stateNode.containerInfo : null;
        e = null;
      } else t !== e && (e = null);
    }
  }
  return tr = e, null;
}
function ig(e) {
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
      switch (Vg()) {
        case x0:
          return 2;
        case v0:
          return 8;
        case Eo:
        case Yg:
          return 32;
        case y0:
          return 268435456;
        default:
          return 32;
      }
    default:
      return 32;
  }
}
var Nu = !1, Ll = null, Bl = null, Ul = null, ys = /* @__PURE__ */ new Map(), bs = /* @__PURE__ */ new Map(), jl = [], My = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(
  " "
);
function jh(e, t) {
  switch (e) {
    case "focusin":
    case "focusout":
      Ll = null;
      break;
    case "dragenter":
    case "dragleave":
      Bl = null;
      break;
    case "mouseover":
    case "mouseout":
      Ul = null;
      break;
    case "pointerover":
    case "pointerout":
      ys.delete(t.pointerId);
      break;
    case "gotpointercapture":
    case "lostpointercapture":
      bs.delete(t.pointerId);
  }
}
function Ri(e, t, n, l, a, i) {
  return e === null || e.nativeEvent !== i ? (e = {
    blockedOn: t,
    domEventName: n,
    eventSystemFlags: l,
    nativeEvent: i,
    targetContainers: [a]
  }, t !== null && (t = xi(t), t !== null && ag(t)), e) : (e.eventSystemFlags |= l, t = e.targetContainers, a !== null && t.indexOf(a) === -1 && t.push(a), e);
}
function Ry(e, t, n, l, a) {
  switch (t) {
    case "focusin":
      return Ll = Ri(
        Ll,
        e,
        t,
        n,
        l,
        a
      ), !0;
    case "dragenter":
      return Bl = Ri(
        Bl,
        e,
        t,
        n,
        l,
        a
      ), !0;
    case "mouseover":
      return Ul = Ri(
        Ul,
        e,
        t,
        n,
        l,
        a
      ), !0;
    case "pointerover":
      var i = a.pointerId;
      return ys.set(
        i,
        Ri(
          ys.get(i) || null,
          e,
          t,
          n,
          l,
          a
        )
      ), !0;
    case "gotpointercapture":
      return i = a.pointerId, bs.set(
        i,
        Ri(
          bs.get(i) || null,
          e,
          t,
          n,
          l,
          a
        )
      ), !0;
  }
  return !1;
}
function sg(e) {
  var t = ta(e.target);
  if (t !== null) {
    var n = ws(t);
    if (n !== null) {
      if (t = n.tag, t === 13) {
        if (t = u0(n), t !== null) {
          e.blockedOn = t, Kd(e.priority, function() {
            Sh(n);
          });
          return;
        }
      } else if (t === 31) {
        if (t = d0(n), t !== null) {
          e.blockedOn = t, Kd(e.priority, function() {
            Sh(n);
          });
          return;
        }
      } else if (t === 3 && n.stateNode.current.memoizedState.isDehydrated) {
        e.blockedOn = n.tag === 3 ? n.stateNode.containerInfo : null;
        return;
      }
    }
  }
  e.blockedOn = null;
}
function zo(e) {
  if (e.blockedOn !== null) return !1;
  for (var t = e.targetContainers; 0 < t.length; ) {
    var n = Cu(e.nativeEvent);
    if (n === null) {
      n = e.nativeEvent;
      var l = new n.constructor(
        n.type,
        n
      );
      Ec = l, n.target.dispatchEvent(l), Ec = null;
    } else
      return t = xi(n), t !== null && ag(t), e.blockedOn = n, !1;
    t.shift();
  }
  return !0;
}
function wh(e, t, n) {
  zo(e) && n.delete(t);
}
function Oy() {
  Nu = !1, Ll !== null && zo(Ll) && (Ll = null), Bl !== null && zo(Bl) && (Bl = null), Ul !== null && zo(Ul) && (Ul = null), ys.forEach(wh), bs.forEach(wh);
}
function Ps(e, t) {
  e.blockedOn === t && (e.blockedOn = null, Nu || (Nu = !0, rt.unstable_scheduleCallback(
    rt.unstable_NormalPriority,
    Oy
  )));
}
var eo = null;
function _h(e) {
  eo !== e && (eo = e, rt.unstable_scheduleCallback(
    rt.unstable_NormalPriority,
    function() {
      eo === e && (eo = null);
      for (var t = 0; t < e.length; t += 3) {
        var n = e[t], l = e[t + 1], a = e[t + 2];
        if (typeof l != "function") {
          if (Md(l || n) === null)
            continue;
          break;
        }
        var i = xi(n);
        i !== null && (e.splice(t, 3), t -= 3, Qc(
          i,
          {
            pending: !0,
            data: a,
            method: n.method,
            action: l
          },
          l,
          a
        ));
      }
    }
  ));
}
function mi(e) {
  function t(c) {
    return Ps(c, e);
  }
  Ll !== null && Ps(Ll, e), Bl !== null && Ps(Bl, e), Ul !== null && Ps(Ul, e), ys.forEach(t), bs.forEach(t);
  for (var n = 0; n < jl.length; n++) {
    var l = jl[n];
    l.blockedOn === e && (l.blockedOn = null);
  }
  for (; 0 < jl.length && (n = jl[0], n.blockedOn === null); )
    sg(n), n.blockedOn === null && jl.shift();
  if (n = (e.ownerDocument || e).$$reactFormReplay, n != null)
    for (l = 0; l < n.length; l += 3) {
      var a = n[l], i = n[l + 1], o = a[qt] || null;
      if (typeof i == "function")
        o || _h(n);
      else if (o) {
        var r = null;
        if (i && i.hasAttribute("formAction")) {
          if (a = i, o = i[qt] || null)
            r = o.formAction;
          else if (Md(a) !== null) continue;
        } else r = o.action;
        typeof r == "function" ? n[l + 1] = r : (n.splice(l, 3), l -= 3), _h(n);
      }
    }
}
function og() {
  function e(i) {
    i.canIntercept && i.info === "react-transition" && i.intercept({
      handler: function() {
        return new Promise(function(o) {
          return a = o;
        });
      },
      focusReset: "manual",
      scroll: "manual"
    });
  }
  function t() {
    a !== null && (a(), a = null), l || setTimeout(n, 20);
  }
  function n() {
    if (!l && !navigation.transition) {
      var i = navigation.currentEntry;
      i && i.url != null && navigation.navigate(i.url, {
        state: i.getState(),
        info: "react-transition",
        history: "replace"
      });
    }
  }
  if (typeof navigation == "object") {
    var l = !1, a = null;
    return navigation.addEventListener("navigate", e), navigation.addEventListener("navigatesuccess", t), navigation.addEventListener("navigateerror", t), setTimeout(n, 100), function() {
      l = !0, navigation.removeEventListener("navigate", e), navigation.removeEventListener("navigatesuccess", t), navigation.removeEventListener("navigateerror", t), a !== null && (a(), a = null);
    };
  }
}
function Rd(e) {
  this._internalRoot = e;
}
_r.prototype.render = Rd.prototype.render = function(e) {
  var t = this._internalRoot;
  if (t === null) throw Error(A(409));
  var n = t.current, l = en();
  lg(n, l, e, t, null, null);
};
_r.prototype.unmount = Rd.prototype.unmount = function() {
  var e = this._internalRoot;
  if (e !== null) {
    this._internalRoot = null;
    var t = e.containerInfo;
    lg(e.current, 2, null, e, null, null), Sr(), t[gi] = null;
  }
};
function _r(e) {
  this._internalRoot = e;
}
_r.prototype.unstable_scheduleHydration = function(e) {
  if (e) {
    var t = z0();
    e = { blockedOn: null, target: e, priority: t };
    for (var n = 0; n < jl.length && t !== 0 && t < jl[n].priority; n++) ;
    jl.splice(n, 0, e), n === 0 && sg(e);
  }
};
var zh = r0.version;
if (zh !== "19.3.1")
  throw Error(
    A(
      527,
      zh,
      "19.3.1"
    )
  );
Ne.findDOMNode = function(e) {
  var t = e._reactInternals;
  if (t === void 0)
    throw typeof e.render == "function" ? Error(A(188)) : (e = Object.keys(e).join(","), Error(A(268, e)));
  return e = Rg(t), e = e !== null ? f0(e) : null, e = e === null ? null : e.stateNode, e;
};
var Ay = {
  bundleType: 0,
  version: "19.3.1",
  rendererPackageName: "react-dom",
  currentDispatcherRef: oe,
  reconcilerVersion: "19.3.1"
};
if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
  var to = __REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (!to.isDisabled && to.supportsFiber)
    try {
      _s = to.inject(
        Ay
      ), Wt = to;
    } catch {
    }
}
ar.createRoot = function(e, t) {
  if (!c0(e)) throw Error(A(299));
  var n = !1, l = "", a = Gm, i = Vm, o = Ym;
  return t != null && (t.unstable_strictMode === !0 && (n = !0), t.identifierPrefix !== void 0 && (l = t.identifierPrefix), t.onUncaughtError !== void 0 && (a = t.onUncaughtError), t.onCaughtError !== void 0 && (i = t.onCaughtError), t.onRecoverableError !== void 0 && (o = t.onRecoverableError)), t = tg(
    e,
    1,
    !1,
    null,
    null,
    n,
    l,
    null,
    a,
    i,
    o,
    og
  ), e[gi] = t.current, wd(e), new Rd(t);
};
ar.hydrateRoot = function(e, t, n) {
  if (!c0(e)) throw Error(A(299));
  var l = !1, a = "", i = Gm, o = Vm, r = Ym, c = null;
  return n != null && (n.unstable_strictMode === !0 && (l = !0), n.identifierPrefix !== void 0 && (a = n.identifierPrefix), n.onUncaughtError !== void 0 && (i = n.onUncaughtError), n.onCaughtError !== void 0 && (o = n.onCaughtError), n.onRecoverableError !== void 0 && (r = n.onRecoverableError), n.formState !== void 0 && (c = n.formState)), t = tg(
    e,
    1,
    !0,
    t,
    n ?? null,
    l,
    a,
    c,
    i,
    o,
    r,
    og
  ), t.context = ng(null), n = t.current, l = en(), l = $u(l), a = Rl(l), a.callback = null, Ol(n, a, l), n = l, t.current.lanes = n, Cs(t, n), Vn(t), e[gi] = t.current, wd(e), new _r(t);
};
ar.version = "19.3.1";
function rg() {
  if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
    try {
      __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(rg);
    } catch (e) {
      console.error(e);
    }
}
rg(), t0.exports = ar;
var Dy = t0.exports;
function $y(e) {
  try {
    return decodeURIComponent(e);
  } catch {
    return e;
  }
}
function Ly(e) {
  const t = /^#?L(\d+)(?:-L?(\d+))?$/i.exec(e.trim());
  if (!t)
    return {};
  const n = Number(t[1]), l = t[2] ? Number(t[2]) : n;
  return !Number.isFinite(n) || n < 1 ? {} : { lineStart: Math.min(n, l), lineEnd: Math.max(n, l) };
}
function cg(e, t) {
  const [n, l = ""] = e.split("#"), [a, i = ""] = n.split("?"), o = new URLSearchParams(i);
  let r = a || "/";
  r.startsWith("/workspace/dev/apps/depot") && (r = r.slice(25) || "/");
  const c = r.split("/").filter(Boolean).map($y);
  if (c.length === 0)
    return { kind: "repos", ws: t };
  if (c[0] !== "w" || !c[1])
    return { kind: "not-found", raw: e, ws: t };
  const u = c[1];
  if (c.length === 2 || c.length === 3 && c[2] === "repos")
    return { kind: "repos", ws: u };
  if (c[2] === "search")
    return { kind: "ws-search", ws: u, q: o.get("q") ?? "" };
  if (c[2] === "insights") {
    const f = o.get("window");
    return { kind: "ws-insights", ws: u, window: f === "7d" || f === "90d" ? f : "30d" };
  }
  if (c[2] !== "repos" || !c[3])
    return { kind: "not-found", raw: e, ws: u };
  const d = c[3], m = c.slice(4);
  if (m.length === 0)
    return { kind: "repo-home", ws: u, repoId: d };
  const h = m[0];
  if (h === "tree" && m[1])
    return { kind: "tree", ws: u, repoId: d, rev: m[1], path: m.slice(2).join("/") };
  if (h === "blob" && m[1]) {
    const { lineStart: f, lineEnd: g } = Ly(l);
    return { kind: "blob", ws: u, repoId: d, rev: m[1], path: m.slice(2).join("/"), lineStart: f, lineEnd: g };
  }
  if (h === "revs") {
    if (m.length === 1)
      return { kind: "revs", ws: u, repoId: d, branch: o.get("branch") ?? void 0 };
    if (m.length === 2)
      return { kind: "rev-detail", ws: u, repoId: d, rev: m[1] };
    if (m.length === 3 && m[2] === "checks")
      return { kind: "checks", ws: u, repoId: d, rev: m[1] };
  }
  if (h === "locks" && m.length === 1)
    return { kind: "locks", ws: u, repoId: d };
  if (h === "reviews") {
    if (m.length === 1) {
      const f = o.get("state");
      return {
        kind: "reviews",
        ws: u,
        repoId: d,
        state: f === "open" || f === "merged" || f === "closed" || f === "all" ? f : "open"
      };
    }
    if (m.length === 2) {
      const f = o.get("tab") === "files" ? "files" : "conversation";
      return { kind: "review-detail", ws: u, repoId: d, reviewId: m[1], tab: f };
    }
  }
  if (h === "compare") {
    let f = o.get("base") ?? "", g = o.get("head") ?? "";
    if (m[1] && m[1].includes("...")) {
      const [S, z] = m[1].split("...");
      f = S || f, g = z || g;
    }
    return { kind: "compare", ws: u, repoId: d, base: f, head: g };
  }
  if (h === "branches" && m.length === 1)
    return { kind: "branches", ws: u, repoId: d };
  if (h === "tags" && m.length === 1)
    return { kind: "tags", ws: u, repoId: d };
  if (h === "releases")
    return { kind: "releases", ws: u, repoId: d, releaseId: m[1] };
  if (h === "search")
    return { kind: "search", ws: u, repoId: d, q: o.get("q") ?? "" };
  if (h === "insights") {
    const f = o.get("window");
    return { kind: "insights", ws: u, repoId: d, window: f === "7d" || f === "90d" ? f : "30d" };
  }
  return h === "settings" && m[1] === "rules" ? { kind: "rulesets", ws: u, repoId: d } : { kind: "not-found", raw: e, ws: u };
}
function Ch(e) {
  return e.split("/").filter(Boolean).map((t) => encodeURIComponent(t)).join("/");
}
function ug(e, t) {
  const n = encodeURIComponent(e), l = t ? `/w/${n}/repos/${encodeURIComponent(t)}` : `/w/${n}/repos`;
  return {
    repos: () => `/w/${n}/repos`,
    wsSearch: (a = "") => `/w/${n}/search${a ? `?q=${encodeURIComponent(a)}` : ""}`,
    wsInsights: (a = "30d") => `/w/${n}/insights?window=${a}`,
    repoHome: (a = t) => `/w/${n}/repos/${encodeURIComponent(a)}`,
    tree: (a, i = "", o = t) => `/w/${n}/repos/${encodeURIComponent(o)}/tree/${encodeURIComponent(a)}${i ? `/${Ch(i)}` : ""}`,
    blob: (a, i, o, r, c = t) => {
      const u = o ? r && r !== o ? `#L${o}-L${r}` : `#L${o}` : "";
      return `/w/${n}/repos/${encodeURIComponent(c)}/blob/${encodeURIComponent(a)}/${Ch(i)}${u}`;
    },
    revs: (a, i = t) => `/w/${n}/repos/${encodeURIComponent(i)}/revs${a ? `?branch=${encodeURIComponent(a)}` : ""}`,
    revDetail: (a, i = t) => `/w/${n}/repos/${encodeURIComponent(i)}/revs/${encodeURIComponent(a)}`,
    checks: (a, i = t) => `/w/${n}/repos/${encodeURIComponent(i)}/revs/${encodeURIComponent(a)}/checks`,
    locks: (a = t) => `/w/${n}/repos/${encodeURIComponent(a)}/locks`,
    reviews: (a, i = t) => `/w/${n}/repos/${encodeURIComponent(i)}/reviews${a ? `?state=${encodeURIComponent(a)}` : ""}`,
    reviewDetail: (a, i, o = t) => `/w/${n}/repos/${encodeURIComponent(o)}/reviews/${encodeURIComponent(a)}${i === "files" ? "?tab=files" : ""}`,
    compare: (a, i, o = t) => `/w/${n}/repos/${encodeURIComponent(o)}/compare/${encodeURIComponent(a)}...${encodeURIComponent(i)}`,
    branches: (a = t) => `/w/${n}/repos/${encodeURIComponent(a)}/branches`,
    tags: (a = t) => `/w/${n}/repos/${encodeURIComponent(a)}/tags`,
    releases: (a, i = t) => `/w/${n}/repos/${encodeURIComponent(i)}/releases${a ? `/${encodeURIComponent(a)}` : ""}`,
    search: (a = "", i = t) => `/w/${n}/repos/${encodeURIComponent(i)}/search${a ? `?q=${encodeURIComponent(a)}` : ""}`,
    insights: (a = "30d", i = t) => `/w/${n}/repos/${encodeURIComponent(i)}/insights?window=${a}`,
    rulesets: (a = t) => `/w/${n}/repos/${encodeURIComponent(a)}/settings/rules`,
    base: l
  };
}
function By(e, t) {
  const n = async (i, o, r = {}) => {
    if (t)
      return t(i, o, r);
    const c = e;
    if (typeof c.rawJson == "function")
      return await c.rawJson(i, o, r);
    throw new Error(`Endpoint ${i} ${o} requires upgraded @xenosystem/depot-sdk/api`);
  }, l = e, a = (i, o, r) => typeof l[i] == "function" ? l[i](...o) : n(r.method, r.path, { repoId: r.repoId, body: r.body });
  return {
    listRepos: (i, o) => e.repoList(i, o),
    createRepo: (i, o) => e.repoCreate(i, o),
    getRepo: (i) => e.repoView(i),
    listBranches: (i) => e.branchList(i),
    createBranch: (i, o) => a("branchCreate", [i, o], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/branches`,
      repoId: i,
      body: o
    }),
    deleteBranch: (i, o) => a("branchDelete", [i, o], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(i)}/branches/${encodeURIComponent(o)}`,
      repoId: i
    }),
    listTree: (i, o, r) => e.treeList(i, o, { path: r }),
    listPaths: (i, o, r, c) => {
      const u = new URLSearchParams();
      r && u.set("q", r), c && u.set("limit", String(c));
      const d = u.toString() ? `?${u.toString()}` : "";
      return a("revPaths", [i, o, { q: r, limit: c }], {
        method: "GET",
        path: `/repos/${encodeURIComponent(i)}/revs/${encodeURIComponent(o)}/paths${d}`,
        repoId: i
      });
    },
    getBlobBytes: async (i, o, r, c) => (await e.blobGet(i, o, r, {
      range: c ? `bytes=${c.start}-${c.end}` : void 0
    })).bytes,
    getAssetMeta: (i, o, r) => a("assetMeta", [i, o, r], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/revs/${encodeURIComponent(o)}/asset-meta?path=${encodeURIComponent(r)}`,
      repoId: i
    }),
    getBlame: (i, o, r) => a("revBlame", [i, o, r], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/revs/${encodeURIComponent(o)}/blame?path=${encodeURIComponent(r)}`,
      repoId: i
    }),
    listRevs: (i, o) => e.revList(i, o),
    getRev: (i, o) => e.revView(i, o),
    getDiff: (i, o) => e.diffRevs(i, o),
    compare: (i, o, r, c = "patch") => a("compareRevs", [i, { base: o, head: r, format: c }], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/compare?base=${encodeURIComponent(o)}&head=${encodeURIComponent(r)}&format=${encodeURIComponent(c)}`,
      repoId: i
    }),
    listLocks: (i) => e.lockList(i),
    acquireLocks: (i, o, r) => e.lockAcquire(i, { paths: o, branch: r }),
    releaseLocks: (i, o, r) => e.lockRelease(i, { paths: o, branch: r?.branch, force: r?.force }),
    listReviews: (i, o) => e.reviewList(i, { state: o }),
    createReview: (i, o) => e.reviewCreate(i, o),
    getReview: (i, o) => e.reviewView(i, o),
    getReviewDiff: async (i, o, r) => {
      if (r?.from_rev || r?.to_rev) {
        const u = new URLSearchParams();
        return r.from_rev && u.set("from_rev", r.from_rev), r.to_rev && u.set("to_rev", r.to_rev), r.format && u.set("format", r.format), a("reviewDiff", [i, o, r], {
          method: "GET",
          path: `/repos/${encodeURIComponent(i)}/reviews/${encodeURIComponent(o)}/diff?${u.toString()}`,
          repoId: i
        });
      }
      const c = await e.reviewDiff(i, o, { format: r?.format ?? "patch" });
      return { repo_id: i, to: o, changes: c.changes };
    },
    listReviewSnapshots: (i, o) => a("reviewSnapshots", [i, o], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/reviews/${encodeURIComponent(o)}/snapshots`,
      repoId: i
    }),
    listReviewComments: (i, o) => e.reviewComments(i, o),
    addReviewComment: (i, o, r) => e.reviewComment(i, o, r),
    resolveReviewComment: (i, o, r, c) => a("reviewResolveComment", [i, o, r, c], {
      method: "PATCH",
      path: `/repos/${encodeURIComponent(i)}/reviews/${encodeURIComponent(o)}/comments/${encodeURIComponent(r)}/resolve`,
      repoId: i,
      body: { resolved: c }
    }),
    applySuggestion: (i, o, r) => a("reviewApplySuggestion", [i, o, r], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/reviews/${encodeURIComponent(o)}/apply-suggestion`,
      repoId: i,
      body: r
    }),
    approveReview: (i, o) => e.reviewApprove(i, o),
    requestChangesReview: (i, o, r) => a("reviewRequestChanges", [i, o, r], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/reviews/${encodeURIComponent(o)}/request-changes`,
      repoId: i,
      body: r ? { body: r } : {}
    }),
    requestReviewers: (i, o, r) => a("reviewRequestReviewers", [i, o, r], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/reviews/${encodeURIComponent(o)}/request-reviewers`,
      repoId: i,
      body: { actor_ids: r }
    }),
    mergeReview: (i, o) => e.reviewMerge(i, o),
    closeReview: (i, o) => e.reviewClose(i, o),
    listChecks: (i, o) => e.revChecks(i, o),
    streamRunEvents: async (i, o, r) => {
      for await (const c of e.runEvents(i, o, { lastEventId: r.lastEventId, signal: r.signal }))
        r.onEvent(c);
    },
    submitAnnotationFeedback: (i, o, r) => a("annotationFeedback", [i, o, r], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/runs/${encodeURIComponent(o)}/annotations/feedback`,
      repoId: i,
      body: r
    }),
    listTags: (i) => a("tagList", [i], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/tags`,
      repoId: i
    }),
    createTag: (i, o) => a("tagCreate", [i, o], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/tags`,
      repoId: i,
      body: o
    }),
    deleteTag: (i, o) => a("tagDelete", [i, o], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(i)}/tags/${encodeURIComponent(o)}`,
      repoId: i
    }),
    listReleases: (i) => a("releaseList", [i], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/releases`,
      repoId: i
    }),
    createRelease: (i, o) => a("releaseCreate", [i, o], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/releases`,
      repoId: i,
      body: o
    }),
    updateRelease: (i, o, r) => a("releaseUpdate", [i, o, r], {
      method: "PATCH",
      path: `/repos/${encodeURIComponent(i)}/releases/${encodeURIComponent(o)}`,
      repoId: i,
      body: r
    }),
    deleteRelease: (i, o) => a("releaseDelete", [i, o], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(i)}/releases/${encodeURIComponent(o)}`,
      repoId: i
    }),
    listRulesets: (i) => a("rulesetList", [i], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/rulesets`,
      repoId: i
    }),
    createRuleset: (i, o) => a("rulesetCreate", [i, o], {
      method: "POST",
      path: `/repos/${encodeURIComponent(i)}/rulesets`,
      repoId: i,
      body: o
    }),
    updateRuleset: (i, o, r) => a("rulesetUpdate", [i, o, r], {
      method: "PATCH",
      path: `/repos/${encodeURIComponent(i)}/rulesets/${encodeURIComponent(o)}`,
      repoId: i,
      body: r
    }),
    deleteRuleset: (i, o) => a("rulesetDelete", [i, o], {
      method: "DELETE",
      path: `/repos/${encodeURIComponent(i)}/rulesets/${encodeURIComponent(o)}`,
      repoId: i
    }),
    searchRepo: (i, o) => {
      const r = new URLSearchParams({ q: o.q });
      return o.rev && r.set("rev", o.rev), o.path && r.set("path", o.path), o.ext && r.set("ext", o.ext), o.limit && r.set("limit", String(o.limit)), o.cursor && r.set("cursor", o.cursor), a("searchRepo", [i, o], {
        method: "GET",
        path: `/repos/${encodeURIComponent(i)}/search?${r.toString()}`,
        repoId: i
      });
    },
    searchWorkspace: (i, o) => {
      const r = new URLSearchParams({ q: o.q });
      return o.limit && r.set("limit", String(o.limit)), o.cursor && r.set("cursor", o.cursor), a("searchWorkspace", [i, o], {
        method: "GET",
        path: `/w/${encodeURIComponent(i)}/search?${r.toString()}`
      });
    },
    getRepoInsights: (i, o) => a("repoInsights", [i, o], {
      method: "GET",
      path: `/repos/${encodeURIComponent(i)}/insights?window=${encodeURIComponent(o)}`,
      repoId: i
    }),
    getWorkspaceInsights: (i, o) => a("workspaceInsights", [i, o], {
      method: "GET",
      path: `/w/${encodeURIComponent(i)}/insights?window=${encodeURIComponent(o)}`
    })
  };
}
function Uy(e, t) {
  const n = (o) => typeof o == "string" ? [{ kind: "path", d: o }] : o, l = (o) => (o.match(/[MmLlHhVvCcSsQqTtAaZz]/g) ?? []).join(""), a = n(e), i = n(t);
  if (a.length !== i.length)
    return !1;
  for (let o = 0; o < a.length; o++) {
    const r = a[o], c = i[o];
    if (r.kind !== c.kind || r.kind === "path" && c.kind === "path" && l(r.d) !== l(c.d))
      return !1;
  }
  return !0;
}
const Hy = {
  availability: "enabled",
  selection: "off",
  interaction: "idle"
}, qy = { light: 1.25, regular: 1.75, bold: 2.25 }, Gy = { foreground: "currentColor" }, Vy = ["availability", "selection", "interaction"], Oi = (e) => {
  if (!Number.isFinite(e))
    throw new Error(`interpret: non-finite coordinate ${String(e)}`);
  return e;
}, Nh = (e) => {
  if (e === "none")
    return "none";
  const t = Gy[e];
  if (t === void 0)
    throw new Error(`interpret: unknown fill token '${e}'. A fill must reference a design-system token, never a literal colour (SPEC §14.2 — the guard fails closed).`);
  return t;
}, Yy = (e) => typeof e == "string" ? [{ kind: "path", d: e }] : e, Xy = (e, t) => {
  let n = e.geometry.base;
  for (const l of Vy) {
    const a = e.geometry[`${l}:${t[l]}`];
    a !== void 0 && (n = a);
  }
  return n;
}, Qy = (e) => e.kind === "rect" ? {
  ...{
    kind: "rect",
    x: Oi(e.x),
    y: Oi(e.y),
    w: Oi(e.w),
    h: Oi(e.h)
  },
  ...e.rx !== void 0 ? { rx: Oi(e.rx) } : {},
  ...e.fill !== void 0 ? { fill: Nh(e.fill) } : {}
} : {
  kind: "path",
  d: e.d,
  ...e.fill !== void 0 ? { fill: Nh(e.fill) } : {},
  ...e.fillRule ? { fillRule: e.fillRule } : {}
}, Zy = (e, t = {}) => {
  const n = { ...Hy, ...t.state }, l = {};
  for (const i of e.contract.axes)
    l[`data-${i}`] = n[i];
  const a = Xy(e, n);
  return {
    viewBox: e.contract.viewBox,
    size: t.size ?? 24,
    strokeWidth: t.strokeWidth ?? qy[e.contract.weight],
    role: e.a11y.role,
    label: e.a11y.label,
    glyph: e.id.replace(/^xeno\./, ""),
    data: l,
    className: t.className,
    // A declaration with only `base` has nowhere to morph TO. It would trivially pass the check, and
    // marking it would put a `d` transition on every path of every icon in the set to animate nothing.
    morph: Object.keys(e.geometry).length > 1 && Uy(e.geometry.base, a),
    shapes: Yy(a).map(Qy)
  };
}, Ky = (e, t, n) => {
  const l = e.fill !== void 0 ? { fill: e.fill, stroke: "none" } : {};
  if (e.kind === "rect")
    return s.jsx("rect", { className: "xeno-part", "data-part": t, x: e.x, y: e.y, width: e.w, height: e.h, rx: e.rx, ...l }, t);
  const a = n ? { "--part-d": `path('${e.d}')` } : void 0;
  return s.jsx("path", { className: "xeno-part", "data-part": t, d: e.d, fillRule: e.fillRule, style: a, ...l }, t);
};
function pn({ decl: e, state: t, size: n, strokeWidth: l, className: a, ...i }) {
  const o = Zy(e, {
    ...t !== void 0 ? { state: t } : {},
    ...n !== void 0 ? { size: n } : {},
    ...l !== void 0 ? { strokeWidth: l } : {},
    ...a !== void 0 ? { className: a } : {}
  });
  return s.jsx("svg", { xmlns: "http://www.w3.org/2000/svg", width: o.size, height: o.size, viewBox: o.viewBox, fill: "none", stroke: "currentColor", strokeWidth: o.strokeWidth, strokeLinecap: "butt", strokeLinejoin: "round", role: o.role, "aria-label": o.label, "data-glyph": o.glyph, ...o.morph ? { "data-morph": "on" } : {}, "data-xeno-element": "", className: o.className ? `xeno-element ${o.className}` : "xeno-element", ...o.data, ...i, children: o.shapes.map((r, c) => Ky(r, c, o.morph)) });
}
const Fy = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';
let ls = 0, dg = "";
const Jy = () => {
  ls === 0 && (dg = document.body.style.overflow, document.body.style.overflow = "hidden"), ls += 1;
}, Iy = () => {
  ls = Math.max(0, ls - 1), ls === 0 && (document.body.style.overflow = dg);
};
function Wy({ open: e, onClose: t, panelRef: n, lockScroll: l = !0 }) {
  const a = v.useRef(null), i = n ?? a, o = v.useRef(null);
  v.useEffect(() => {
    if (!e || !t)
      return;
    const m = (h) => {
      h.key === "Escape" && (h.stopImmediatePropagation(), t());
    };
    return document.addEventListener("keydown", m), () => document.removeEventListener("keydown", m);
  }, [e, t]), v.useEffect(() => {
    if (!(!e || !l))
      return Jy(), Iy;
  }, [e, l]);
  const r = v.useRef(!1), c = v.useRef(e);
  c.current = e;
  const u = v.useCallback((m) => {
    i.current = m, !(!m || !c.current || r.current) && (o.current = document.activeElement, r.current = !0, m.focus());
  }, [i]);
  v.useEffect(() => {
    if (e)
      return () => {
        r.current = !1, o.current?.focus?.();
      };
  }, [e]);
  const d = v.useCallback((m) => {
    if (m.key !== "Tab")
      return;
    const h = i.current;
    if (!h)
      return;
    const f = Array.from(h.querySelectorAll(Fy)).filter((y) => y.offsetParent !== null), g = f[0], S = f[f.length - 1];
    if (!g || !S) {
      m.preventDefault(), h.focus();
      return;
    }
    const z = document.activeElement;
    m.shiftKey && z === g ? (m.preventDefault(), S.focus()) : !m.shiftKey && z === S && (m.preventDefault(), g.focus());
  }, [i]);
  return {
    panelRef: i,
    panelProps: { ref: u, tabIndex: -1, onKeyDown: d }
  };
}
const Py = {
  xs: { height: 24, padX: 8, gap: 5, icon: 15, font: 12 },
  sm: { height: 28, padX: 10, gap: 6, icon: 16, font: 13 },
  md: { height: 32, padX: 12, gap: 6, icon: 16, font: 14 },
  lg: { height: 36, padX: 14, gap: 7, icon: 18, font: 14 }
}, zr = (e) => ({
  "data-xeno-size": e
}), Od = (e) => Py[e].icon, Vt = (...e) => e.filter(Boolean).join(" "), Z = v.forwardRef(function({ variant: t = "secondary", size: n = "md", leadingIcon: l, trailingIcon: a, busy: i = !1, enter: o = !1, disabled: r = !1, className: c, children: u, type: d = "button", ...m }, h) {
  const f = r ? "disabled" : i ? "busy" : "enabled", g = Od(n);
  return s.jsxs("button", { ref: h, type: d, className: Vt("xeno-btn", c), "data-variant": t, "data-availability": f, "data-enter": o ? "" : void 0, disabled: r, "aria-busy": i || void 0, ...zr(n), ...m, children: [l && s.jsx(pn, { decl: l, size: g }), u, a && s.jsx(pn, { decl: a, size: g })] });
}), Va = v.forwardRef(function({ icon: t, variant: n = "ghost", size: l = "md", busy: a = !1, enter: i = !1, iconSize: o, disabled: r = !1, className: c, type: u = "button", ...d }, m) {
  const h = r ? "disabled" : a ? "busy" : "enabled";
  return s.jsx("button", { ref: m, type: u, className: Vt("xeno-btn", "xeno-icon-btn", c), "data-variant": n, "data-availability": h, "data-enter": i ? "" : void 0, disabled: r, "aria-busy": a || void 0, ...zr(l), ...d, children: s.jsx(pn, { decl: t, size: o ?? Od(l) }) });
}), fg = {
  id: "xeno.check",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M4 12.5l5 5L20 6.5" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Check" },
  meta: { tags: ["done", "confirm", "tick"], since: "0.1.0" }
};
function ht({ size: e = "md", leadingIcon: t, disabled: n = !1, className: l, ...a }) {
  return s.jsxs("div", { className: Vt("xeno-input", l), "data-availability": n ? "disabled" : "enabled", ...zr(e), children: [t && s.jsx("span", { className: "xeno-input-icon", "aria-hidden": "true", children: s.jsx(pn, { decl: t, size: Od(e) }) }), s.jsx("input", { className: "xeno-input-field", disabled: n, ...a })] });
}
function Ss({ disabled: e = !1, className: t, ...n }) {
  return s.jsx("textarea", { className: Vt("xeno-textarea", t), "data-availability": e ? "disabled" : "enabled", disabled: e, ...n });
}
const Ad = {
  id: "xeno.x",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6.5 6.5l11 11M17.5 6.5l-11 11" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Close" },
  meta: { tags: ["cancel", "dismiss", "cross"], since: "0.1.0" }
};
function Un({ className: e, children: t, ...n }) {
  return s.jsx("table", { className: Vt("xeno-table", e), ...n, children: t });
}
function cl({ className: e, children: t, ...n }) {
  return s.jsx("thead", { className: Vt("xeno-thead", e), ...n, children: t });
}
function Hn({ className: e, children: t, ...n }) {
  return s.jsx("tbody", { className: Vt("xeno-tbody", e), ...n, children: t });
}
function ze({ selected: e, className: t, children: n, ...l }) {
  return s.jsx("tr", { className: Vt("xeno-tr", t), "data-selection": e === void 0 ? void 0 : e ? "on" : "off", "aria-selected": e, ...l, children: n });
}
function ue({ align: e, scope: t = "col", className: n, children: l, ...a }) {
  return s.jsx("th", { className: Vt("xeno-th", n), scope: t, "data-align": e, ...a, children: l });
}
function P({ align: e, className: t, children: n, ...l }) {
  return s.jsx("td", { className: Vt("xeno-td", t), "data-align": e, ...l, children: n });
}
const hg = {
  id: "xeno.chevron-right",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M9 6l6 6-6 6" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Chevron right" },
  meta: { tags: ["next", "expand"], since: "0.1.0" }
};
function Dd({ open: e, onClose: t, title: n, children: l, footer: a, variant: i = "center", closeLabel: o = "Close", className: r, ...c }) {
  const u = v.useId(), d = v.useRef(!1), { panelProps: m } = Wy({ open: e, onClose: t });
  if (!e)
    return null;
  const h = (g) => {
    d.current = g.target === g.currentTarget;
  }, f = (g) => {
    g.target === g.currentTarget && d.current && t(), d.current = !1;
  };
  return s.jsx("div", { className: "xeno-modal-overlay", "data-variant": i, onMouseDown: h, onClick: f, children: s.jsxs("div", { ...c, ...m, role: "dialog", "aria-modal": "true", ...n !== void 0 ? { "aria-labelledby": u } : {}, className: Vt("xeno-modal", r), "data-variant": i, children: [s.jsxs("div", { className: "xeno-modal-header", children: [n !== void 0 ? s.jsx("h2", { id: u, className: "xeno-modal-title", children: n }) : null, s.jsx(Va, { icon: Ad, "aria-label": o, className: "xeno-modal-close", onClick: t })] }), s.jsx("div", { className: "xeno-modal-body", children: l }), a !== void 0 ? s.jsx("div", { className: "xeno-modal-footer", children: a }) : null] }) });
}
function mg({ value: e, onValueChange: t, options: n, size: l = "md", className: a, ...i }) {
  const o = n.findIndex((g) => g.value === e), [r, c] = v.useState(!1), [u, d] = v.useState(e), [m, h] = v.useState(1);
  if (u !== e) {
    const g = n.findIndex((S) => S.value === u);
    g >= 0 && o >= 0 && h(Math.min(2, Math.abs(o - g))), d(e), r || c(!0);
  }
  const f = {
    "--xeno-seg-count": n.length,
    "--xeno-seg-index": Math.max(0, o),
    "--xeno-seg-dist": m
  };
  return s.jsxs("div", { role: "group", className: Vt("xeno-segmented", a), "data-selection": o >= 0 ? "on" : "off", "data-index": o >= 0 ? o : void 0, ...r ? { "data-motion": "ready" } : {}, ...zr(l), style: f, ...i, children: [s.jsx("span", { className: "xeno-segmented-thumb", "aria-hidden": "true" }), n.map((g) => {
    const S = g.value === e, z = g.disabled ?? !1;
    return s.jsx("button", { type: "button", className: "xeno-segmented-option", "data-selection": S ? "on" : "off", "data-availability": z ? "disabled" : "enabled", "aria-pressed": S, disabled: z, onClick: () => {
      S || t?.(g.value);
    }, children: g.label }, g.value);
  })] });
}
const e1 = {
  id: "xeno.minus",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 5, y: 11.1, w: 14, h: 1.8, rx: 0.4, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Minus" },
  meta: { tags: ["remove", "subtract"], since: "0.1.0" }
}, kh = 13;
function Ya({ checked: e, onCheckedChange: t, label: n, disabled: l = !1, className: a, onClick: i, ...o }) {
  const r = e === "mixed" ? "mixed" : e ? "on" : "off", [c, u] = v.useState(!1), [d, m] = v.useState(e);
  return d !== e && (m(e), c || u(!0)), s.jsxs("button", { type: "button", role: "checkbox", "aria-checked": e === "mixed" ? "mixed" : e, className: Vt("xeno-checkbox", a), "data-selection": r, "data-availability": l ? "disabled" : "enabled", ...c ? { "data-motion": "ready" } : {}, disabled: l, onClick: (h) => {
    i?.(h), h.defaultPrevented || t?.(e !== !0);
  }, ...o, children: [s.jsx("span", { className: "xeno-checkbox-box", "aria-hidden": "true", children: e === "mixed" ? s.jsx(pn, { decl: e1, size: kh }) : e ? s.jsx(pn, { decl: fg, size: kh }) : null }), n !== void 0 && s.jsx("span", { className: "xeno-checkbox-label", children: n })] });
}
const t1 = {
  id: "xeno.copy",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 9, y: 9, w: 11, h: 11, rx: 1.5 },
      { kind: "path", d: "M5 15V5a1.4 1.4 0 0 1 1.4-1.4H16" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Copy" },
  meta: { tags: ["duplicate", "clone"], since: "0.1.0" }
}, n1 = {
  id: "xeno.chevron-down",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6 9l6 6 6-6" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Chevron down" },
  meta: { tags: ["expand", "open"], since: "0.1.0" }
}, l1 = {
  id: "xeno.gear",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 5, y: 5, w: 14, h: 14, rx: 2 },
      { kind: "rect", x: 9.3, y: 9.3, w: 5.4, h: 5.4, rx: 1 },
      { kind: "path", d: "M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l1.9 1.9M17.1 17.1L19 19M19 5l-1.9 1.9M6.9 17.1L5 19" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Gear" },
  meta: { tags: ["settings", "cog", "preferences"], since: "0.1.0" }
}, pg = {
  id: "xeno.alert",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3.5, y: 3.5, w: 17, h: 17, rx: 2 },
      { kind: "rect", x: 11.1, y: 7, w: 1.8, h: 6, rx: 0.4, fill: "foreground" },
      { kind: "rect", x: 11.2, y: 15.3, w: 1.6, h: 1.6, rx: 0.3, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Alert" },
  meta: { tags: ["warning", "caution", "exclamation"], since: "0.1.0" }
}, a1 = 15;
function Gt({ children: e, tone: t = "default", icon: n, enter: l = !1, className: a, ...i }) {
  const o = n === !1 ? void 0 : n ?? (t === "danger" ? pg : void 0);
  return s.jsxs("blockquote", { className: Vt("xeno-callout", a), "data-tone": t, "data-icon": o !== void 0 ? "" : void 0, "data-enter": l ? "" : void 0, ...i, children: [o !== void 0 && s.jsx("span", { className: "xeno-callout-icon", "aria-hidden": "true", children: s.jsx(pn, { decl: o, size: a1 }) }), o !== void 0 ? s.jsx("div", { className: "xeno-callout-body", children: e }) : e] });
}
const i1 = {
  id: "xeno.sun",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 8, y: 8, w: 8, h: 8, rx: 1.5 },
      { kind: "path", d: "M12 2v2.6M12 19.4V22M4.4 4.4l1.9 1.9M17.7 17.7l1.9 1.9M2 12h2.6M19.4 12H22M4.4 19.6l1.9-1.9M17.7 6.3l1.9-1.9" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Sun" },
  meta: { tags: ["light", "brightness", "day"], since: "0.1.0" }
}, gg = {
  id: "xeno.search",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6.123 2.001H12.306C13.399 2.001 14.448 2.435 15.221 3.208 15.994 3.982 16.428 5.03 16.428 6.123V12.306C16.429 12.618 16.395 12.93 16.325 13.234 16.147 13.756 16.202 14.161 16.49 14.45L21.571 19.53C21.841 19.801 21.993 20.168 21.993 20.551 21.993 20.933 21.841 21.3 21.571 21.571 21.3 21.841 20.933 21.993 20.55 21.993 20.168 21.993 19.801 21.841 19.53 21.571L14.45 16.49C14.161 16.202 13.756 16.147 13.234 16.325 12.929 16.395 12.618 16.429 12.306 16.429H6.123C5.03 16.429 3.981 15.994 3.208 15.221 2.435 14.448 2.001 13.4 2.001 12.306V6.123C2.001 5.03 2.435 3.982 3.208 3.208 3.981 2.435 5.03 2.001 6.123 2.001ZM6.123 4.887H12.306C12.634 4.887 12.949 5.017 13.181 5.249 13.413 5.481 13.543 5.795 13.543 6.123V12.306C13.543 12.634 13.413 12.949 13.181 13.181 12.949 13.413 12.634 13.543 12.306 13.543H6.123C5.795 13.543 5.48 13.413 5.249 13.181 5.017 12.949 4.886 12.634 4.886 12.306V6.123C4.886 5.795 5.017 5.481 5.249 5.249 5.48 5.017 5.795 4.887 6.123 4.887Z", fill: "foreground", fillRule: "evenodd" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Search" },
  meta: { tags: ["find", "magnifier", "lens"], since: "0.1.0" }
};
var s1 = "xeno-panel", o1 = "xeno-panel-header", r1 = "xeno-panel-title", c1 = "xeno-panel-content", u1 = "xeno-panel-content--no-header", Th = "xc-toolbar", Co = "xc-toolbar-group", Eh = "xc-section", d1 = "xc-section-header", Mh = "xc-section-trigger", f1 = "xc-section-chevron", Rh = "xc-section-title", h1 = "xc-section-actions", rc = "xc-section-body", Oh = "xc-rowlist", Xt = "xc-row", m1 = "xc-row-icon", p1 = "xc-row-label", g1 = "xc-row-meta", x1 = "xc-row-trailing", Ah = "xc-textbtn", no = "xc-search", v1 = "xc-search-input", cc = "xc-segmented", Dh = "xc-segment", Ai = "xc-toggle", y1 = "xc-toggle-knob", b1 = "xc-empty", S1 = "xc-loading", j1 = "xc-error", $d = "xc-state", w1 = "xc-state-icon", Ld = "xc-state-title", xg = "xc-state-hint", _1 = "xc-state-progress", $h = "xc-badge", uc = "xc-stat", z1 = "xc-stat-label", C1 = "xc-stat-value", N1 = "xc-stat-sub", Lh = "xc-bar", k1 = "xc-bar-segment", T1 = "xc-scroll", Bh = "xc-text", lo = "xc-input";
function be(...e) {
  let t = "";
  for (const n of e)
    n && (t = t === "" ? n : `${t} ${n}`);
  return t;
}
function E1(e = {}, t) {
  return be(
    Xt,
    e.interactive !== !1 && `${Xt}--interactive`,
    e.selected && `${Xt}--selected`,
    e.active && `${Xt}--active`,
    e.disabled && `${Xt}--disabled`,
    e.focused && `${Xt}--focused`,
    e.struck && `${Xt}--struck`,
    e.dimmed && `${Xt}--dimmed`,
    e.dropHint && `${Xt}--drop-${e.dropHint}`,
    t
  );
}
function M1(e = "neutral", t) {
  return be($h, e !== "neutral" && `${$h}--${e}`, t);
}
function R1(e = !1, t) {
  return be(Eh, e && `${Eh}--collapsed`, t);
}
var E = Object.freeze({
  /**
   * Dense list row height.
   *
   * Census: history 22, layers 24, inspector 20 (as `min-height`). 22 is the median and the value
   * of the densest *scrolling* list. Override per-list with `--xeno-row-h` — layers can keep 24
   * without forking the primitive.
   */
  rowHeight: 22,
  /** Indent per tree depth level. Census: layers 10 (the only implementation). */
  rowIndent: 10,
  /** Gap between a row's slots. Census: layers 4, inspector 4, history 5. */
  rowGap: 4,
  /** Fixed width of a row's leading icon slot — this is what keeps labels in ONE column. */
  rowIconSlot: 14,
  /** Horizontal padding inside panel chrome. Census: `0 6px` / `4px 6px`, 6px in 5/5 packages. */
  gutter: 6,
  /** Vertical padding of a header/toolbar strip. Census: `4px 6px` in 4/5 packages. */
  stripPadY: 4,
  /**
   * Minimum height of a toolbar strip. Not set by any panel today (all are content-sized); 26 is
   * what `4 + 18 + 4` already produces, pinned so toolbars align across panels.
   */
  toolbarMinHeight: 26,
  /** Footer / status strip padding-y. Census: `2px 6px`, identical in layers + history. */
  footerPadY: 2,
  /** Section header height. Census: inspector 20 (the only real section header in the catalog). */
  sectionHeaderHeight: 20,
  /**
   * Dense control height (inputs, segmented control, toolbar buttons).
   *
   * Census: inspector 18, history 18, transport 18, layers 20. **This is BELOW `DESIGN_SYSTEM.md`
   * §3.1's 24px "compact" floor** — see {@link PANEL_METRICS.controlHeight}. 20 is the largest value
   * any shipped panel uses, so adopting the primitives never makes a panel denser than it is today.
   */
  controlHeightSm: 20,
  /** Standard control height — the DESIGN_SYSTEM §3.1 "compact controls" value. Use in panel bodies. */
  controlHeight: 24,
  /** In-row icon button. Census: inspector 14, layers 14, history 16. 14 is below a usable hit target. */
  iconButtonSm: 16,
  /** Toolbar icon button. Census: transport 20×18, color 22. */
  iconButton: 20,
  /** Icon glyph inside a `sm` button. Census: 11 is the most common glyph size across four packages. */
  iconGlyphSm: 11,
  /** Icon glyph inside an `md` button. Census: layers + transport primary use 12. */
  iconGlyph: 12,
  /** Badge height. Census: inspector + history byte-identical at 12. */
  badgeHeight: 12,
  /** Standard badge height — the `DESIGN_SYSTEM.md` §7 "Status Badges / Pills" value. */
  badgeHeightMd: 18,
  /** Square status dot edge. Never a circle (DESIGN_SYSTEM §3). */
  dotSize: 6,
  /** Shared label-column width in a `FieldGroup`. Census: inspector's configurable default is 56. */
  fieldLabelWidth: 56,
  /** Base corner radius. Census: `border-radius: 2` appears 38 times across 5/5 packages. */
  radius: 2,
  /** Outer-container radius (frames, cards). DESIGN_SYSTEM §7 "small radius". */
  radiusMd: 6,
  /** Micro text — badges, units. */
  fontMicro: 8,
  /** Label text — uppercase section/panel labels, footers. */
  fontLabel: 9,
  /** Secondary text — metadata, empty-state titles. */
  fontMeta: 10,
  /** Body text — the default panel size. */
  fontBody: 11
}), Mt = 0.35, ve = "var(--xeno-text)", F = "var(--xeno-muted-text)", dc = "var(--xeno-surface)", Fl = "var(--xeno-panel-header)", Be = "var(--xeno-border)", O1 = "var(--xeno-canvas)", Wn = (e) => `color-mix(in srgb, var(--xeno-text) ${e}%, transparent)`, _a = "var(--xeno-border-subtle)", za = "var(--xeno-hover)", sn = Wn(10), it = Wn(15), Je = Wn(25), Jl = Wn(6), gl = "var(--xeno-control)", Di = "var(--xeno-panel-gap, 3px)", xl = `var(--xeno-panel-radius, ${E.radiusMd}px)`, A1 = `var(--xeno-row-h, ${E.rowHeight}px)`, fc = `var(--xeno-control-h, ${E.controlHeightSm}px)`, Uh = `var(--xeno-field-label-w, ${E.fieldLabelWidth}px)`, D1 = `
/* ================================================================== */
/*  @xenosystem/workbench/primitives — canonical panel chrome                */
/*  Lifted from xeno-workflow (frame contract) + xeno-post (kit).      */
/*  Aligned to DESIGN_SYSTEM.md. Generated from PANEL_METRICS.         */
/* ================================================================== */

/* ─── 1. Frame — xeno-workflow's contract, class names verbatim ─── */

/* The element's face on EVERY chrome unit, at zero specificity so a unit's own rule (mono for code, readouts,
   terminals) still wins. A declaration's root is a fragment, so there is no one frame to set it on — and a block
   left to inherit whatever its host's body declares is a different block in every product: xeno-apps
   photographed all 25 blocks in Segoe UI until 2026-09-18 because its shell said so. */
:where([class*="xc-"], .xeno-panel) {
  font-family: var(--xeno-font-sans);
}

.xeno-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-radius: ${xl};
  overflow: hidden;
  background: transparent;
  isolation: isolate;
  color: ${ve};
  font-size: ${E.fontBody}px;
}
.xeno-panel::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: ${O1};
  z-index: 0;
  border-radius: ${xl};
}
.xeno-panel-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: ${E.gutter}px;
  height: ${E.toolbarMinHeight - 2}px;
  flex-shrink: 0;
  padding: 0 ${E.gutter}px;
  background: var(--xeno-control);
  border-radius: calc(${xl} - 2px) calc(${xl} - 2px) 0 0;
  margin: ${Di} ${Di} 0;
  overflow: hidden;
}
.xeno-panel-title {
  font-size: ${E.fontLabel}px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: ${ve};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1 1 auto;
  min-width: 0;
}
.xeno-panel-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  background: ${dc};
  margin: 2px ${Di} ${Di};
  border-radius: 0 0 calc(${xl} - 2px) calc(${xl} - 2px);
  overflow: hidden;
}
.xeno-panel-content--no-header {
  margin-top: ${Di};
  border-radius: calc(${xl} - 2px);
}

/* ─── 2. Strips: toolbar, status bar, divider, scroll ─── */

.xc-toolbar {
  display: flex;
  align-items: center;
  gap: ${E.gutter}px;
  flex: 0 0 auto;
  min-height: ${E.toolbarMinHeight}px;
  padding: ${E.stripPadY}px ${E.gutter}px;
  box-sizing: border-box;
  background: ${Fl};
  border-bottom: 1px solid ${Be};
  color: ${ve};
  font-size: ${E.fontBody}px;
  user-select: none;
}
.xc-toolbar--flush {
  border-bottom: none;
}
.xc-toolbar-group {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  min-width: 0;
}
.xc-toolbar-group--end {
  margin-left: auto;
  flex: 0 0 auto;
}

.xc-statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 0 0 auto;
  padding: ${E.footerPadY}px ${E.gutter}px;
  background: ${Fl};
  color: ${F};
  font-size: ${E.fontLabel}px;
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.xc-divider {
  flex: 0 0 auto;
  background: ${Be};
  height: 1px;
  width: 100%;
}
.xc-divider--vertical {
  width: 1px;
  height: 12px;
  align-self: center;
}

.xc-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  outline: none;
}
/* The scrollbar is the ELEMENT's (elements-react scrollbar.css): a rail and a thumb, hidden until the
   pointer is in the region, drawn for .xeno descendants and for .xeno-scroll — ScrollArea carries the second
   class so it is the XENO scrollbar in a host that has not put .xeno on the html element. Until 2026-09-18
   this block re-drew a 10 px thumb in two hex literals over it; a rung-2 unit does not draw a rung-1 one. */

/* ─── 3. Section ─── */

.xc-section {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  min-width: 0;
}
.xc-section-header {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  height: ${E.sectionHeaderHeight}px;
  flex: 0 0 auto;
  padding: 0 ${E.gutter}px;
  background: ${_a};
  user-select: none;
}
.xc-section-trigger {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
/* A non-collapsible header renders a <div> with this class, not a disabled button. */
div.xc-section-trigger {
  cursor: default;
}
.xc-section-chevron {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 10px;
  height: 10px;
  flex: 0 0 auto;
  color: ${F};
  transform: rotate(90deg);
  transition: transform 80ms ease;
}
.xc-section--collapsed .xc-section-chevron {
  transform: rotate(0deg);
}
.xc-section-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: ${E.fontLabel}px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${F};
}
/* A title that is a NAME — a file path, an identifier — keeps its case: pass it as a Text/Code unit. */
.xc-section-title .xc-text,
.xc-section-title .xc-code {
  text-transform: none;
  letter-spacing: normal;
  font-weight: 500;
}
.xc-section-actions {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  flex: 0 0 auto;
}
.xc-section-body {
  padding: 3px 0;
  min-width: 0;
}
.xc-section-body--off {
  opacity: ${Mt};
  pointer-events: none;
}
.xc-note {
  padding: 4px 8px;
  font-size: ${E.fontMeta}px;
  color: ${F};
}
.xc-section-body--flush {
  padding: 0;
}
.xc-section--collapsed .xc-section-body {
  display: none;
}

/* ─── 4. Rows ─── */

.xc-rowlist {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.xc-rowlist--divided .xc-row {
  border-bottom: 1px solid ${Be};
}

.xc-row {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  height: ${A1};
  flex: 0 0 auto;
  padding: 0 ${E.gutter}px;
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
  color: ${ve};
  font-size: ${E.fontBody}px;
  background: transparent;
  user-select: none;
  transition: background-color 80ms ease;
}
.xc-row--interactive {
  cursor: pointer;
}
.xc-row--interactive:hover {
  background: ${za};
}
.xc-row--selected {
  background: ${sn};
}
.xc-row--selected:hover {
  background: ${sn};
}
.xc-row--active {
  box-shadow: inset 0 0 0 1px ${it};
}
.xc-row--disabled {
  opacity: ${Mt};
  cursor: not-allowed;
}
.xc-row--disabled:hover {
  background: transparent;
}
.xc-row--focused {
  box-shadow: inset 0 0 0 1px ${it};
}
.xc-row--dimmed .xc-row-label,
.xc-row--dimmed .xc-row-meta {
  color: ${F};
}
.xc-calgrid {
  display: grid;
  gap: 1px;
}
.xc-calgrid-head,
.xc-calgrid-row {
  display: contents;
}
.xc-calgrid-weekday {
  padding: 2px 4px;
  font-size: ${E.fontLabel}px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: ${F};
}
.xc-daycell {
  min-height: 56px;
  padding: 3px;
  background: ${Be};
  cursor: pointer;
}
.xc-daycell:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 1px ${Je};
}
.xc-daycell--today {
  box-shadow: inset 0 0 0 1px ${it};
}
.xc-daycell--outside .xc-daycell-day,
.xc-daycell--outside .xc-eventchip {
  color: ${F};
}
.xc-daycell-day {
  font-size: ${E.fontLabel}px;
  font-variant-numeric: tabular-nums;
  color: ${F};
}
.xc-daycell-more {
  font-size: ${E.fontLabel}px;
  color: ${F};
}
.xc-eventchip {
  margin-top: 1px;
  padding: 1px 3px;
  border-radius: ${xl};
  /* an OPAQUE chip, not an alpha over the day cell — the muted time must stay AA on it */
  background: ${gl};
  font-size: ${E.fontLabel}px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.xc-eventchip--selected {
  background: ${sn};
}
.xc-eventchip-time {
  margin-right: 3px;
  font-variant-numeric: tabular-nums;
  color: ${F};
}
.xc-row--drop-before {
  box-shadow: inset 0 1px 0 ${F};
}
.xc-row--drop-after {
  box-shadow: inset 0 -1px 0 ${F};
}
.xc-row--drop-into {
  box-shadow: inset 0 0 0 1px ${it};
}
.xc-row-twisty {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  flex: 0 0 auto;
}
.xc-row-twisty-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  padding: 0;
  border: none;
  border-radius: ${E.radius}px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: transform 120ms ease;
}
.xc-row-twisty-btn--open {
  transform: rotate(90deg);
}
.xc-row-leading {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  flex: 0 0 auto;
}
.xc-chiptoggle {
  width: 14px;
  height: 14px;
  padding: 0;
  border: none;
  border-radius: ${E.radius}px;
  background: transparent;
  color: ${F};
  font: inherit;
  font-size: 9px;
  line-height: 14px;
  cursor: pointer;
  flex: 0 0 auto;
}
.xc-chiptoggle--on {
  background: ${Je};
  color: ${ve};
}
.xc-chiptoggle:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-colorchip {
  padding: 0;
  border: none;
  border-radius: ${E.radius}px;
  box-shadow: inset 0 0 0 1px ${it};
  background: transparent;
  cursor: pointer;
  flex: 0 0 auto;
}
.xc-colorchip--md {
  width: 28px;
  height: 20px;
}
.xc-colorchip--grid {
  width: 100%;
  aspect-ratio: 1 / 1;
}
.xc-colorchip--pressed {
  box-shadow: inset 0 0 0 1px ${it}, 0 0 0 1px ${ve};
}
.xc-colorchip:disabled {
  opacity: ${Mt};
  cursor: not-allowed;
}
.xc-colorchip:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: 1px;
}
.xc-swatchgrid {
  display: grid;
  gap: 3px;
}
.xc-canvas {
  display: block;
  border-radius: ${E.radius}px;
  touch-action: none;
}
.xc-link {
  color: ${F};
  font-size: ${E.fontMeta}px;
  text-decoration: none;
}
.xc-link:hover { color: ${ve}; text-decoration: underline; }
.xc-link:focus-visible { outline: 1px solid ${Je}; outline-offset: 1px; }
.xc-filterchip {
  display: inline-flex;
  align-items: center;
  height: ${E.badgeHeight}px;
  padding: 0 5px;
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  background: transparent;
  color: ${F};
  font: inherit;
  font-size: ${E.fontLabel}px;
  cursor: pointer;
}
.xc-filterchip--on {
  background: ${Be};
  color: ${ve};
}
.xc-filterchip:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-filterchip:disabled {
  cursor: not-allowed;
}
/* ── tabs: TabStrip / Tab ── */
.xc-tabstrip {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  overflow-x: auto;
}
.xc-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  height: ${fc};
  padding: 0 4px 0 6px;
  border: none;
  border-radius: ${E.radius}px;
  background: none;
  color: ${F};
  font: inherit;
  font-size: ${E.fontBody}px;
  cursor: pointer;
  white-space: nowrap;
}
.xc-tab--selected {
  background: ${sn};
  color: ${ve};
}
.xc-tab:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-tab-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: ${E.radius}px;
  color: ${F};
}
.xc-tab-close:hover {
  background: ${za};
  color: ${ve};
}
/* ── timeline: Ruler / Tick / Lane / Clip / Playhead / Marquee ── */
.xc-ruler {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  border-bottom: 1px solid ${Be};
}
.xc-tick {
  position: absolute;
  bottom: 0;
  width: 1px;
  background: ${it};
}
.xc-tick--major { height: 8px; }
.xc-tick--medium { height: 5px; }
.xc-tick--minor { height: 3px; }
.xc-tick-label {
  position: absolute;
  left: 3px;
  top: -12px;
  font-size: ${E.fontLabel}px;
  font-variant-numeric: tabular-nums;
  color: ${F};
  white-space: nowrap;
}
.xc-lane {
  position: absolute;
  left: 0;
  right: 0;
}
.xc-lane-gutter {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  padding: 0 6px;
  box-sizing: border-box;
  border-right: 1px solid ${Be};
  border-bottom: 1px solid ${_a};
}
.xc-lane-name {
  font-size: ${E.fontMeta}px;
  color: ${ve};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.xc-lane-body {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  border-bottom: 1px solid ${_a};
}
.xc-clip {
  position: absolute;
  top: 2px;
  bottom: 2px;
  box-sizing: border-box;
  border-radius: ${E.radius}px;
  background: ${Jl};
  border: 1px solid ${Be};
  overflow: hidden;
  font-size: ${E.fontMeta}px;
  line-height: 14px;
  white-space: nowrap;
  color: ${ve};
}
.xc-clip--labelled {
  padding: 0 4px;
}
.xc-clip--selected {
  background: ${sn};
  border-color: ${it};
}
.xc-clip--disabled {
  /* disabled by tone, never by opacity — the clip's name stays readable */
  color: ${F};
  border-style: dashed;
}
.xc-playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: ${ve};
  pointer-events: none;
}
.xc-marquee {
  position: absolute;
  border: 1px solid ${it};
  background: ${_a};
  pointer-events: none;
}
/* ── DrawnSurface: the host of a drawn surface ── */
.xc-drawn {
  position: relative;
  min-height: 0;
  overflow: hidden;
  outline: none;
  user-select: none;
  touch-action: none;
}
.xc-drawn--grow {
  flex: 1 1 auto;
}
.xc-drawn--focused {
  box-shadow: inset 0 0 0 1px ${it};
}
.xc-drawn:focus-visible {
  box-shadow: inset 0 0 0 1px ${Je};
}
/* ── Overlay: a layer over a drawn surface ── */
.xc-overlay {
  position: absolute;
  z-index: 10;
  pointer-events: none;
}
.xc-overlay--solid {
  pointer-events: auto;
}
.xc-overlay--fill {
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.xc-overlay--scrim {
  background: ${Fl};
  z-index: 20;
}
.xc-overlay--top { top: 0; left: 0; right: 0; }
.xc-overlay--bottom { bottom: 0; left: 0; right: 0; }
.xc-overlay--top-left { top: 8px; left: 8px; }
.xc-overlay--top-right { top: 8px; right: 8px; }
.xc-overlay--bottom-left { bottom: 8px; left: 8px; }
.xc-overlay--bottom-right { bottom: 8px; right: 8px; }
/* ── grid: GridHeader / GridHeaderCell / GridRow / GridCell / GridSpacer / Pivot* ── */
.xc-grid {
  position: relative;
  min-width: 100%;
}
.xc-gridhead {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  background: ${Fl};
}
.xc-gridhcell {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  box-sizing: border-box;
  font-size: ${E.fontLabel}px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${F};
  cursor: pointer;
  border-right: 1px solid ${Be};
  user-select: none;
}
.xc-gridhcell--inert {
  cursor: default;
}
.xc-gridhcell--frozen {
  position: sticky;
  z-index: 1;
  background: ${Fl};
}
.xc-gridhcell-name {
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.xc-gridrow {
  display: flex;
}
.xc-gridrow--zebra {
  background: ${_a};
}
.xc-gridrow--selected {
  background: ${sn};
}
.xc-gridcell {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  padding: 0 6px;
  box-sizing: border-box;
  font-size: ${E.fontBody}px;
  color: ${ve};
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  border-right: 1px solid ${Be};
}
.xc-gridcell--right {
  justify-content: flex-end;
  font-variant-numeric: tabular-nums;
}
.xc-gridcell--center {
  justify-content: center;
}
.xc-gridcell--frozen {
  position: sticky;
  z-index: 1;
  background: ${dc};
}
.xc-gridcell--gutter {
  justify-content: flex-end;
  color: ${F};
  font-variant-numeric: tabular-nums;
  user-select: none;
}
.xc-gridcell--editing {
  padding: 0;
}
.xc-gridcell--editing .xc-input {
  height: 100%;
  border: none;
  border-radius: 0;
  background: ${dc};
}
.xc-gridcell--right.xc-gridcell--editing .xc-input {
  text-align: right;
}
.xc-gridspacer {
  flex: 0 0 auto;
}
.xc-pivot {
  display: table;
  width: 100%;
  font-size: ${E.fontBody}px;
}
.xc-pivotrow {
  display: table-row;
}
.xc-pivotrow--head {
  position: sticky;
  top: 0;
}
.xc-pivotrow--total {
  font-weight: 600;
}
.xc-pivotcell {
  display: table-cell;
  padding: 2px 6px;
  color: ${ve};
  border-top: 1px solid ${Be};
}
.xc-pivotrow--head .xc-pivotcell {
  font-size: ${E.fontLabel}px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${F};
  background: ${Fl};
  text-align: right;
  border-top: none;
}
.xc-pivotcell--numeric {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
/* ── diff: Hunk / DiffLine / DiffSplitRow ── */
.xc-hunk {
  border-left: 2px solid transparent;
}
.xc-hunk--focused {
  border-left-color: ${Je};
}
.xc-hunk--settled .xc-diffline,
.xc-hunk--settled .xc-hunk-head {
  color: ${F};
}
.xc-hunk-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 1px ${E.gutter}px;
  font-family: var(--xeno-font-mono);
  font-size: ${E.fontLabel}px;
  color: ${F};
}
.xc-hunk-actions {
  margin-left: auto;
  display: flex;
  gap: 4px;
}
.xc-diffline {
  font-family: var(--xeno-font-mono);
  font-size: ${E.fontMeta}px;
  line-height: 16px;
  white-space: pre;
  overflow: hidden;
  min-width: 0;
}
.xc-diffline--wrap {
  white-space: pre-wrap;
}
.xc-diffline--added {
  background: ${za};
}
.xc-diffline--removed {
  background: ${_a};
}
.xc-diffline--blank {
  background: ${gl};
}
.xc-diffline-gutter {
  display: inline-block;
  width: 40px;
  text-align: right;
  padding-right: 6px;
  color: ${F};
  font-variant-numeric: tabular-nums;
  user-select: none;
}
.xc-diffline-sigil {
  color: ${F};
  user-select: none;
}
.xc-diffline-run--insert {
  background: ${it};
  border-radius: 2px;
}
.xc-diffline-run--delete {
  background: ${it};
  border-radius: 2px;
  text-decoration: line-through;
}
.xc-diffsplit {
  display: flex;
  gap: 1px;
}
.xc-diffsplit > .xc-diffline {
  flex: 1;
}
.xc-thread {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px ${E.gutter}px;
  border-bottom: 1px solid ${Be};
}
.xc-thread--active {
  background: ${za};
}
.xc-thread--resolved .xc-message-body,
.xc-thread--resolved .xc-message-author,
.xc-thread--resolved .xc-quote {
  color: ${F};
}
.xc-thread-head {
  display: flex;
  align-items: center;
  gap: 4px;
}
.xc-quote {
  text-align: left;
  font: inherit;
  font-size: ${E.fontMeta}px;
  color: ${F};
  background: none;
  border: none;
  border-left: 2px solid ${it};
  padding: 0 0 0 6px;
  cursor: pointer;
}
.xc-quote:hover { color: ${ve}; }
.xc-quote:focus-visible { outline: 1px solid ${Je}; outline-offset: 1px; }
.xc-quote--orphaned { text-decoration: line-through; }
.xc-message {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.xc-message-head {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: ${E.fontMeta}px;
}
.xc-message-author { font-weight: 600; }
.xc-message-age, .xc-message-edited { font-size: ${E.fontLabel}px; color: ${F}; }
.xc-message-body {
  margin: 0;
  font-size: ${E.fontBody}px;
  white-space: pre-wrap;
}
.xc-kv {
  display: flex;
  gap: 6px;
  font-size: ${E.fontMeta}px;
  min-width: 0;
}
.xc-kv-name {
  flex: 0 0 72px;
  color: ${F};
}
.xc-kv-value {
  font-family: var(--xeno-font-mono);
  user-select: all;
  word-break: break-all;
}
.xc-code {
  margin: 0;
  font-family: var(--xeno-font-mono);
  font-size: ${E.fontMeta}px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-all;
  color: ${F};
}
.xc-code--inset { padding: 2px ${E.gutter + 2}px 6px ${E.gutter * 3}px; }
.xc-code--flush { padding: 4px ${E.gutter}px; }
.xc-plot {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
}
.xc-canvas--grow {
  flex: 1 1 auto;
  min-width: 0;
}
.xc-canvas--crosshair { cursor: crosshair; }
.xc-canvas--ns-resize { cursor: ns-resize; }
.xc-canvas--ew-resize { cursor: ew-resize; }
.xc-canvas--grab { cursor: grab; }
.xc-canvas--disabled {
  opacity: ${Mt};
  cursor: not-allowed;
}
.xc-colortag {
  display: inline-block;
  width: 4px;
  height: 14px;
  border-radius: ${E.radius}px;
  flex: 0 0 auto;
  box-shadow: inset 0 0 0 1px ${it};
}
.xc-row--struck {
  /* struck by TONE, never by opacity: reading text at 35% is 2.6:1 on the panel surface (measured 2026-09-18) */
  color: ${F};
  text-decoration: line-through;
}
.xc-row--struck .xc-row-label {
  color: ${F};
}
.xc-rowlist-track {
  position: relative;
}
.xc-rowlist-window {
  will-change: transform;
}
.xc-confirm {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 3px ${E.gutter}px;
  font-size: ${E.fontMeta}px;
  background: ${sn};
  flex: 0 0 auto;
}
.xc-confirm-actions {
  display: inline-flex;
  gap: 8px;
}
.xc-row:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-row-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${E.rowIconSlot}px;
  height: ${E.rowIconSlot}px;
  flex: 0 0 auto;
  opacity: 0.8;
}
.xc-row-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.xc-row-meta {
  flex: 0 0 auto;
  font-size: ${E.fontLabel}px;
  color: ${F};
  font-variant-numeric: tabular-nums;
}
.xc-row-trailing {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  flex: 0 0 auto;
  margin-left: auto;
}

/* ─── 5. Controls ─── */

.xc-iconbtn {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  padding: 0;
  border: none;
  border-radius: ${E.radius}px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  opacity: 0.8;
  transition: background-color 80ms ease, opacity 80ms ease;
}
.xc-iconbtn--sm {
  width: ${E.iconButtonSm}px;
  height: ${E.iconButtonSm}px;
}
.xc-iconbtn--md {
  width: ${E.iconButton}px;
  height: ${E.iconButton}px;
}
.xc-iconbtn--sm svg {
  width: ${E.iconGlyphSm}px;
  height: ${E.iconGlyphSm}px;
}
.xc-iconbtn--md svg {
  width: ${E.iconGlyph}px;
  height: ${E.iconGlyph}px;
}
.xc-iconbtn:hover {
  background: ${Jl};
  opacity: 1;
}
.xc-iconbtn--active {
  background: ${sn};
  opacity: 1;
}
.xc-iconbtn:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: 1px;
}
.xc-iconbtn[disabled] {
  opacity: ${Mt};
  cursor: not-allowed;
  background: transparent;
}

.xc-textbtn {
  flex: 0 0 auto;
  padding: 0;
  border: none;
  background: transparent;
  color: ${F};
  font: inherit;
  font-size: ${E.fontMeta}px;
  text-align: left;
  cursor: pointer;
  transition: color 80ms ease;
}
.xc-textbtn:hover {
  color: ${ve};
}
.xc-textbtn--strong {
  color: ${ve};
}
.xc-textbtn:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: 1px;
}
.xc-textbtn[disabled] {
  opacity: ${Mt};
  cursor: not-allowed;
  color: ${F};
}

.xc-search {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  flex: 1 1 auto;
  min-width: 0;
  height: ${fc};
  box-sizing: border-box;
  padding: 0 ${E.gutter}px;
  background: ${gl};
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  color: ${ve};
  transition: border-color 80ms ease;
}
.xc-search:focus-within {
  border-color: ${it};
}
.xc-search--disabled {
  opacity: ${Mt};
}
.xc-search-glyph {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  color: ${F};
}
.xc-search-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: ${E.fontBody}px;
  outline: none;
  cursor: text;
}
.xc-search-input::placeholder {
  color: ${F};
}

/* ── Column ─────────────────────────────────────────────────────────────── */
.xc-column {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

/* ── Stack ──────────────────────────────────────────────────────────────── */
.xc-stack {
  display: flex;
  min-width: 0;
}
.xc-stack--column { flex-direction: column; }
.xc-stack--row { flex-direction: row; align-items: center; flex-wrap: wrap; }
.xc-stack--pad-gutter { padding: ${E.gutter}px; }
.xc-stack--pad-inset { padding: 0 ${E.gutter}px ${E.gutter}px; }
.xc-stack--pad-none { padding: 0; }
/* inside a row, a field shares the line instead of claiming it — the inspector's X / Y cells */
.xc-stack--row > .xc-input,
.xc-stack--row > .xc-number,
.xc-stack--row > .xc-swatch { flex: 1 1 0; width: auto; min-width: 0; }

/* ── Text ───────────────────────────────────────────────────────────────── */
.xc-text {
  display: block;
  min-width: 0;
  color: ${ve};
  font-size: ${E.fontBody}px;
  line-height: 1.4;
}
.xc-text--title {
  font-size: ${E.fontBody}px;
  font-weight: 600;
}
.xc-text--meta {
  font-size: ${E.fontMeta}px;
  color: ${F};
}
.xc-text--caption {
  font-size: ${E.fontMeta}px;
  color: ${F};
}
.xc-text--number {
  font-size: ${E.fontMeta}px;
  font-variant-numeric: tabular-nums;
}
.xc-text-mark {
  background: ${sn};
  color: inherit;
  border-radius: 2px;
}

/* ── IconButton variants ────────────────────────────────────────────────── */
.xc-iconbtn--primary {
  background: ${gl};
  width: ${E.iconButton + 6}px;
}
.xc-iconbtn--danger {
  color: var(--xeno-danger-text);
}
.xc-iconbtn--danger.xc-iconbtn--active {
  background: color-mix(in srgb, var(--xeno-danger-text) 18%, transparent);
}

/* ── Readout ────────────────────────────────────────────────────────────── */
.xc-readout {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
  color: ${ve};
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.xc-readout--md .xc-readout-value { font-size: ${E.fontBody + 1}px; }
.xc-readout--sm .xc-readout-value { font-size: ${E.fontMeta}px; color: ${F}; }
.xc-readout--button {
  appearance: none;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: ${E.radius}px;
  background: transparent;
  font: inherit;
  cursor: pointer;
}
.xc-readout--button:hover {
  border-color: ${Be};
}
.xc-readout--button:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-readout-unit {
  font-size: ${E.fontMeta - 2}px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${F};
}

/* ── NumberInput ────────────────────────────────────────────────────────── */
.xc-number {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
}
.xc-number-caption {
  font-size: ${E.fontMeta - 2}px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${F};
}
.xc-number-input {
  width: 44px;
  height: ${E.controlHeightSm}px;
  padding: 0 4px;
  box-sizing: border-box;
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  background: ${gl};
  color: ${ve};
  font: inherit;
  font-size: ${E.fontMeta}px;
  font-variant-numeric: tabular-nums;
  outline: none;
}
.xc-number-input:focus-visible {
  border-color: ${it};
}
.xc-number--disabled {
  opacity: ${Mt};
}

/* ── Slider ─────────────────────────────────────────────────────────────── */
.xc-slider {
  position: relative;
  height: 10px;
  box-sizing: border-box;
  border-radius: ${E.radius}px;
  background: ${gl};
  cursor: pointer;
  outline: none;
  touch-action: none;
}
.xc-slider:focus-visible {
  box-shadow: inset 0 0 0 1px ${Je};
}
.xc-slider-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: ${E.radius}px;
  background: ${sn};
  pointer-events: none;
}
.xc-slider-knob {
  position: absolute;
  top: 1px;
  bottom: 1px;
  width: 4px;
  margin-left: -2px;
  border-radius: 1px;
  background: ${ve};
  pointer-events: none;
}
.xc-slider--disabled {
  opacity: ${Mt};
  cursor: default;
}


/* ── Input / TextArea / Select ──────────────────────────────────────────── */
.xc-input {
  display: block;
  width: 100%;
  min-width: 0;
  height: ${E.controlHeightSm}px;
  box-sizing: border-box;
  padding: 0 4px;
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  background: ${gl};
  color: ${ve};
  font: inherit;
  font-size: ${E.fontBody}px;
  outline: none;
}
.xc-input::placeholder {
  color: ${F};
}
.xc-input:focus-visible {
  border-color: ${it};
}
.xc-input:disabled {
  opacity: ${Mt};
  cursor: not-allowed;
}
/* a value that differs across the selection: the quiet italic form, never a colour of its own */
.xc-input--mixed,
.xc-input--mixed::placeholder {
  font-style: italic;
  color: ${F};
}
/* shown, not offered */
.xc-input--readonly {
  background: transparent;
  border-color: transparent;
  cursor: default;
}
.xc-input--mono {
  font-family: var(--xeno-font-mono);
  font-size: ${E.fontMeta}px;
}
.xc-input--area {
  height: auto;
  min-height: 34px;
  padding: 3px 4px;
  resize: vertical;
  line-height: 1.4;
}
.xc-input--select {
  appearance: none;
  padding-right: 14px;
  cursor: pointer;
}

/* ── Swatch ─────────────────────────────────────────────────────────────── */
.xc-swatch {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  height: ${E.controlHeightSm}px;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: ${E.radius}px;
  background: transparent;
  color: ${ve};
  font: inherit;
  cursor: pointer;
}
.xc-swatch:hover {
  border-color: ${Be};
}
.xc-swatch:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-swatch:disabled {
  opacity: ${Mt};
  cursor: default;
}
.xc-swatch-chip {
  width: 10px;
  height: 10px;
  flex: 0 0 auto;
  border-radius: ${E.radius}px;
  border: 1px solid ${Be};
}
.xc-swatch-chip--empty {
  background: transparent;
}
.xc-swatch-text {
  font-size: ${E.fontMeta}px;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── AxisLabel ──────────────────────────────────────────────────────────── */
.xc-axis {
  flex: 0 0 auto;
  width: 9px;
  text-align: center;
  font-size: ${E.fontMeta - 1}px;
  color: ${F};
  user-select: none;
}
.xc-axis--scrub {
  cursor: ew-resize;
}

/* ── Composer ──────────────────────────────────────────────────────────── */
.xc-composer {
  display: block;
  width: 100%;
  min-height: 64px;
  box-sizing: border-box;
  padding: 8px 10px;
  resize: vertical;
  border: none;
  border-top: 1px solid ${Be};
  background: transparent;
  color: ${ve};
  font: inherit;
  font-size: ${E.fontBody}px;
  line-height: 1.45;
  outline: none;
}
.xc-composer::placeholder {
  color: ${F};
}
.xc-composer:focus-visible {
  box-shadow: inset 0 0 0 1px ${Je};
}
.xc-composer:disabled {
  opacity: ${Mt};
  cursor: not-allowed;
}
.xc-search-clear {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  padding: 0;
  border: none;
  border-radius: ${E.radius}px;
  background: transparent;
  color: ${F};
  cursor: pointer;
}
.xc-search-clear:hover {
  color: ${ve};
  background: ${Jl};
}

.xc-segmented {
  display: inline-flex;
  align-items: stretch;
  flex: 0 0 auto;
  gap: 1px;
  padding: 1px;
  background: ${Jl};
  border-radius: ${E.radius}px;
  box-sizing: border-box;
}
.xc-segmented--sm {
  height: ${E.iconButtonSm + 2}px;
}
.xc-segmented--md {
  height: ${fc};
}
.xc-segmented--stretch {
  display: flex;
  width: 100%;
}
.xc-segmented--stretch .xc-segment {
  flex: 1 1 0;
}
.xc-segment {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 6px;
  border: none;
  border-radius: 1px;
  background: transparent;
  color: ${F};
  font: inherit;
  font-size: ${E.fontLabel}px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 80ms ease, color 80ms ease;
  white-space: nowrap;
}
.xc-segment:hover {
  color: ${ve};
}
.xc-segment--checked {
  background: ${sn};
  color: ${ve};
}
.xc-segment:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-segment[disabled] {
  opacity: ${Mt};
  cursor: not-allowed;
}

.xc-toggle {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  padding: 0;
  border: none;
  border-radius: ${E.radius}px;
  background: ${Jl};
  cursor: pointer;
  transition: background-color 80ms ease;
}
.xc-toggle--sm {
  width: 16px;
  height: 10px;
}
.xc-toggle--md {
  width: 22px;
  height: 12px;
}
.xc-toggle--on {
  background: ${Wn(25)};
}
.xc-toggle-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  background: ${F};
  border-radius: 1px;
  transition: transform 80ms ease, border-radius 80ms ease, background-color 80ms ease;
}
.xc-toggle--sm .xc-toggle-knob {
  width: 6px;
  height: 6px;
}
.xc-toggle--md .xc-toggle-knob {
  width: 8px;
  height: 8px;
}
.xc-toggle--on .xc-toggle-knob {
  background: ${ve};
  border-radius: ${E.radius}px;
}
.xc-toggle--sm.xc-toggle--on .xc-toggle-knob {
  transform: translateX(6px);
}
.xc-toggle--md.xc-toggle--on .xc-toggle-knob {
  transform: translateX(10px);
}
.xc-toggle:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: 1px;
}
/* Both layers, per DESIGN_SYSTEM §3.1 "Cursors — two layers, both required": the modifier class
   for callers that style a wrapper, and the attribute selector for the real disabled control. */
.xc-toggle--mixed .xc-toggle-knob {
  opacity: 0.4;
}
.xc-toggle--disabled,
.xc-toggle[disabled] {
  opacity: ${Mt};
  cursor: not-allowed;
}

/* ─── 6. Fields ─── */

.xc-fieldgroup {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.xc-field {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  flex-wrap: wrap;
  min-height: ${E.sectionHeaderHeight}px;
  padding: 1px ${E.gutter}px;
  box-sizing: border-box;
  min-width: 0;
}
.xc-field-label {
  flex: 0 0 auto;
  width: ${Uh};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: ${E.fontMeta}px;
  color: ${F};
  user-select: none;
  cursor: default;
}
.xc-field-control {
  display: flex;
  align-items: center;
  gap: ${E.rowGap}px;
  flex: 1 1 auto;
  min-width: 0;
  justify-content: flex-end;
}
.xc-field-hint {
  flex: 1 1 100%;
  padding-left: ${Uh};
  font-size: ${E.fontLabel}px;
  color: ${F};
}
.xc-field--focused {
  box-shadow: inset 0 0 0 1px ${it};
}
.xc-field-leading,
.xc-field-trailing {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  flex: 0 0 auto;
}
.xc-input--select-sm {
  width: auto;
  height: ${E.iconButtonSm}px;
  padding: 0 2px;
  font-size: ${E.fontMeta}px;
}
/* ── Menu ───────────────────────────────────────────────────────────────── */
.xc-menu {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
}
.xc-menu-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 0 4px;
  border: none;
  border-radius: ${E.radius}px;
  background: transparent;
  color: ${F};
  font: inherit;
  cursor: pointer;
  transition: color 80ms ease, background 80ms ease;
}
.xc-menu-trigger--sm {
  height: ${E.iconButtonSm}px;
  min-width: ${E.iconButtonSm}px;
  font-size: ${E.fontMeta}px;
}
.xc-menu-trigger--md {
  height: ${E.iconButton}px;
  min-width: ${E.iconButton}px;
}
.xc-menu-trigger:hover,
.xc-menu--open > .xc-menu-trigger {
  color: ${ve};
  background: ${Jl};
}
.xc-menu-trigger:disabled {
  opacity: ${Mt};
  cursor: not-allowed;
}
.xc-menu-trigger:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-menu-list {
  position: absolute;
  top: 100%;
  margin-top: 2px;
  min-width: 120px;
  max-height: 240px;
  overflow-y: auto;
  padding: 2px;
  border-radius: ${E.radiusMd}px;
  background: ${Fl};
  box-shadow: inset 0 0 0 1px ${Be};
  z-index: 10;
}
.xc-menu-list--start { left: 0; }
.xc-menu-list--end { right: 0; }
.xc-menu-group + .xc-menu-group {
  margin-top: 2px;
  padding-top: 2px;
  box-shadow: inset 0 1px 0 ${Be};
}
.xc-menu-group-label {
  padding: 2px 6px 1px;
  font-size: ${E.fontMeta}px;
  color: ${F};
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.xc-menu-item {
  display: block;
  width: 100%;
  padding: 3px 6px;
  border: none;
  border-radius: ${E.radius}px;
  background: transparent;
  color: ${ve};
  font: inherit;
  font-size: ${E.fontBody}px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.xc-menu-item--active {
  background: ${sn};
}
.xc-menu-item--disabled {
  color: ${F};
  cursor: not-allowed;
}
/* ── Spinner ────────────────────────────────────────────────────────────── */
.xc-spinner {
  display: inline-block;
  flex: 0 0 auto;
  border-radius: ${E.radius}px;
  border: 1px solid currentColor;
  border-right-color: transparent;
  opacity: 0.8;
}
.xc-field--stacked {
  flex-direction: column;
  align-items: stretch;
}
.xc-field--stacked .xc-field-label {
  width: auto;
}
.xc-field--stacked .xc-field-control {
  justify-content: flex-start;
}
.xc-field--stacked .xc-field-hint {
  padding-left: 0;
}

/* ─── 7. States ─── */

.xc-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px;
  text-align: center;
  min-width: 0;
}
.xc-state-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  color: ${F};
}
.xc-empty,
.xc-loading {
  user-select: none;
}
.xc-state-title {
  font-size: ${E.fontMeta}px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  /* not \`opacity: .4\` on body text — that made the title 3.06:1; the muted-text tone IS the quiet form */
  color: ${F};
}
.xc-state-hint {
  max-width: 28ch;
  font-size: ${E.fontMeta}px;
  line-height: 1.45;
  color: ${F};
}
.xc-error .xc-state-title {
  color: var(--xeno-danger-text);
}
.xc-state-progress {
  position: relative;
  width: 64px;
  height: 2px;
  border-radius: 1px;
  background: ${Jl};
  overflow: hidden;
}
.xc-state-progress::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 40%;
  height: 100%;
  background: ${Wn(35)};
  border-radius: 1px;
  animation: xeno-indeterminate 1100ms ease-in-out infinite;
}
@keyframes xeno-indeterminate {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(250%); }
}
@keyframes xeno-spin {
  to { transform: rotate(360deg); }
}
.xeno-spin {
  animation: xeno-spin 900ms linear infinite;
}

/* ─── 8. Indicators ─── */

.xc-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
  height: ${E.badgeHeight}px;
  line-height: ${E.badgeHeight}px;
  padding: 0 3px;
  border-radius: ${E.radius}px;
  /* an OPAQUE chip: an alpha over a hover/selected row stacks to a surface the text tones were never tuned for (4.1:1 measured) */
  background: ${gl};
  color: ${F};
  font-size: ${E.fontMicro}px;
  letter-spacing: 0.03em;
  white-space: nowrap;
  user-select: none;
}
.xc-badge--md {
  height: ${E.badgeHeightMd}px;
  line-height: ${E.badgeHeightMd}px;
  padding: 0 5px;
  font-size: ${E.fontMeta}px;
}
.xc-badge--info { color: var(--xeno-info-text); }
.xc-badge--success { color: var(--xeno-success-text); }
.xc-badge--warning { color: var(--xeno-warning-text); }
.xc-badge--error { color: var(--xeno-danger-text); }

.xc-dot {
  display: inline-block;
  flex: 0 0 auto;
  width: ${E.dotSize}px;
  height: ${E.dotSize}px;
  border-radius: 1px;
  background: ${F};
}
.xc-dot--info { background: var(--xeno-info-text); }
.xc-dot--success { background: var(--xeno-success-text); }
.xc-dot--warning { background: var(--xeno-warning-text); }
.xc-dot--error { background: var(--xeno-danger); }

.xc-iconframe {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  background: ${Wn(2)};
  color: ${ve};
}

.xc-thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  overflow: hidden;
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  background: ${Wn(2)};
}
.xc-thumb__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain; /* fills the frame at the image's own ratio — a 2×2 source scales up, a wide one letterboxes */
  pointer-events: none;
}

/* ─── 9. Data tiles ─── */

.xc-stat--interactive {
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.xc-stat--interactive:hover {
  background: ${za};
}
.xc-stat--interactive:focus-visible {
  outline: 1px solid ${Je};
  outline-offset: -1px;
}
.xc-progress {
  display: inline-flex;
  height: 4px;
  border-radius: 2px;
  background: ${za};
  overflow: hidden;
  vertical-align: middle;
}
.xc-progress-fill {
  display: block;
  height: 100%;
  background: ${it};
}
.xc-note--inset {
  padding: 0 ${E.gutter + 2}px 3px ${E.gutter * 3}px;
}
.xc-delta {
  font-variant-numeric: tabular-nums;
}
.xc-delta--good { color: var(--xeno-success-text); }
.xc-delta--bad { color: var(--xeno-danger-text); }
.xc-tilegrid {
  padding: ${E.gutter}px;
  gap: 6px;
}
.xc-tilegrid--grid { display: grid; }
.xc-tilegrid--row { display: flex; overflow-x: auto; }
.xc-tilegrid--list { display: flex; flex-direction: column; }
.xc-stat {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: ${E.gutter}px;
  border: 1px solid ${Be};
  border-radius: ${E.radius}px;
  background: color-mix(in srgb, var(--xeno-canvas) 20%, transparent);
}
.xc-stat-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${E.rowGap}px;
  font-size: ${E.fontLabel}px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: ${F};
}
.xc-stat-value {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.1;
  color: ${ve};
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.xc-stat-sub {
  font-size: ${E.fontLabel}px;
  color: ${F};
  font-variant-numeric: tabular-nums;
}

.xc-bar {
  display: flex;
  width: 100%;
  height: 6px;
  border-radius: 1px;
  background: ${Wn(4)};
  overflow: hidden;
}
.xc-bar-segment {
  height: 100%;
  min-width: 0;
}

/* ─── 10. Reduced motion (DESIGN_SYSTEM §11) ─── */

@media (prefers-reduced-motion: reduce) {
  .xc-row,
  .xc-iconbtn,
  .xc-segment,
  .xc-toggle,
  .xc-toggle-knob,
  .xc-search,
  .xc-section-chevron,
  .xc-textbtn,
  .xc-row-twisty-btn,
  .xc-menu-trigger {
    transition: none;
  }
  .xc-state-progress::after,
  .xeno-spin {
    animation: none;
  }
}
`, Hh = "xeno-panel-primitives";
function $1(e) {
  const t = globalThis.document ?? void 0;
  if (!t || !t.head || t.getElementById(Hh)) return !1;
  const n = t.createElement("style");
  return n.id = Hh, n.textContent = D1, t.head.appendChild(n), !0;
}
function qe() {
  v.useState(() => ($1(), null));
}
function ne({
  title: e,
  actions: t,
  showHeader: n,
  children: l,
  className: a,
  contentClassName: i
}) {
  qe();
  const o = n ?? (e != null || t != null);
  return /* @__PURE__ */ s.jsxs("div", { className: be(s1, a), children: [
    o ? /* @__PURE__ */ s.jsxs("div", { className: o1, children: [
      e != null ? /* @__PURE__ */ s.jsx("span", { className: r1, children: e }) : null,
      t != null ? /* @__PURE__ */ s.jsx("div", { className: Co, children: t }) : null
    ] }) : null,
    /* @__PURE__ */ s.jsx(
      "div",
      {
        className: be(c1, !o && u1, i),
        children: l
      }
    )
  ] });
}
function L1({
  left: e,
  right: t,
  children: n,
  divided: l = !0,
  className: a
}) {
  return qe(), /* @__PURE__ */ s.jsxs("div", { className: be(Th, !l && `${Th}--flush`, a), children: [
    e != null ? /* @__PURE__ */ s.jsx("div", { className: Co, children: e }) : null,
    n,
    t != null ? /* @__PURE__ */ s.jsx("div", { className: be(Co, `${Co}--end`), children: t }) : null
  ] });
}
v.forwardRef(function({ children: t, className: n, ...l }, a) {
  return qe(), /* @__PURE__ */ s.jsx("div", { ref: a, className: be(T1, "xeno-scroll", n), ...l, children: t });
});
v.forwardRef(function({ cursor: t = "default", disabled: n, grow: l, className: a, ...i }, o) {
  return qe(), /* @__PURE__ */ s.jsx("canvas", { ref: o, "aria-disabled": n || void 0, className: be("xc-canvas", `xc-canvas--${t}`, n && "xc-canvas--disabled", l && "xc-canvas--grow", a), ...i });
});
function as({ name: e, value: t, className: n }) {
  return qe(), /* @__PURE__ */ s.jsxs("div", { className: be("xc-kv", n), children: [
    /* @__PURE__ */ s.jsx("span", { className: "xc-kv-name", children: e }),
    /* @__PURE__ */ s.jsx("code", { className: "xc-kv-value", children: t })
  ] });
}
v.forwardRef(function({ label: t, className: n, ...l }, a) {
  return qe(), /* @__PURE__ */ s.jsx("div", { ref: a, role: t ? "img" : void 0, "aria-label": t, className: be("xc-plot", n), ...l });
});
function Y({ children: e, role: t = "body", title: n, className: l }) {
  return qe(), /* @__PURE__ */ s.jsx("span", { className: be(Bh, `${Bh}--${t}`, l), title: n, children: e });
}
v.forwardRef(function({ label: t, focused: n, grow: l = !0, className: a, children: i, tabIndex: o = 0, ...r }, c) {
  return qe(), /* @__PURE__ */ s.jsx("div", { ref: c, role: "application", "aria-label": t, tabIndex: o, className: be("xc-drawn", l && "xc-drawn--grow", n && "xc-drawn--focused", a), ...r, children: i });
});
function B1() {
  return /* @__PURE__ */ s.jsx(pn, { decl: gg, size: 12, "aria-hidden": "true" });
}
function U1() {
  return /* @__PURE__ */ s.jsx(pn, { decl: Ad, size: 12, "aria-hidden": "true" });
}
function H1() {
  return /* @__PURE__ */ s.jsx(pn, { decl: hg, size: 10, "aria-hidden": "true" });
}
function q1({
  children: e,
  onClick: t,
  disabled: n,
  strong: l,
  className: a
}) {
  return qe(), /* @__PURE__ */ s.jsx(
    "button",
    {
      type: "button",
      disabled: n,
      onClick: t,
      className: be(Ah, l && `${Ah}--strong`, a),
      children: e
    }
  );
}
function G1({
  value: e,
  onChange: t,
  placeholder: n = "Search…",
  label: l,
  onClear: a,
  disabled: i,
  autoFocus: o,
  className: r
}) {
  qe();
  const c = () => a ? a() : t(""), u = (d) => {
    d.key === "Escape" && e !== "" && (d.preventDefault(), d.stopPropagation(), c());
  };
  return /* @__PURE__ */ s.jsxs("div", { className: be(no, i && `${no}--disabled`, r), children: [
    /* @__PURE__ */ s.jsx("span", { className: `${no}-glyph`, children: /* @__PURE__ */ s.jsx(B1, {}) }),
    /* @__PURE__ */ s.jsx(
      "input",
      {
        type: "text",
        className: v1,
        value: e,
        placeholder: n,
        "aria-label": l ?? n,
        disabled: i,
        autoFocus: o,
        spellCheck: !1,
        autoComplete: "off",
        onChange: (d) => t(d.target.value),
        onKeyDown: u
      }
    ),
    e !== "" && !i ? /* @__PURE__ */ s.jsx("button", { type: "button", className: `${no}-clear`, "aria-label": "Clear", onClick: c, children: /* @__PURE__ */ s.jsx(U1, {}) }) : null
  ] });
}
function V1(e, t, n) {
  const l = e.filter((r) => !r.disabled);
  if (l.length === 0) return t;
  const a = l.findIndex((r) => r.value === t), o = (((a < 0 ? 0 : a) + n) % l.length + l.length) % l.length;
  return l[o]?.value ?? t;
}
function Y1({
  options: e,
  value: t,
  onChange: n,
  label: l,
  size: a = "md",
  stretch: i,
  className: o,
  disabled: r
}) {
  qe();
  const c = (u) => {
    const d = V1(e, t, u);
    d !== t && n(d);
  };
  return /* @__PURE__ */ s.jsx(
    "div",
    {
      role: "radiogroup",
      "aria-label": l,
      className: be(
        cc,
        `${cc}--${a}`,
        i && `${cc}--stretch`,
        o
      ),
      onKeyDown: (u) => {
        u.key === "ArrowRight" || u.key === "ArrowDown" ? (u.preventDefault(), c(1)) : (u.key === "ArrowLeft" || u.key === "ArrowUp") && (u.preventDefault(), c(-1));
      },
      children: e.map((u) => {
        const d = u.value === t;
        return /* @__PURE__ */ s.jsx(
          "button",
          {
            type: "button",
            role: "radio",
            "aria-checked": d,
            title: u.title,
            "aria-label": u.title,
            disabled: r || u.disabled,
            tabIndex: d ? 0 : -1,
            className: be(Dh, d && `${Dh}--checked`),
            onClick: () => {
              d || n(u.value);
            },
            children: u.label
          },
          u.value
        );
      })
    }
  );
}
function X1({
  checked: e,
  onChange: t,
  label: n,
  disabled: l,
  mixed: a,
  size: i = "md",
  className: o
}) {
  return qe(), /* @__PURE__ */ s.jsx(
    "button",
    {
      type: "button",
      role: "switch",
      "aria-checked": a ? "mixed" : e,
      "aria-label": n,
      title: n,
      disabled: l,
      onClick: () => t(!e),
      className: be(
        Ai,
        `${Ai}--${i}`,
        e && `${Ai}--on`,
        l && `${Ai}--disabled`,
        a && `${Ai}--mixed`,
        o
      ),
      children: /* @__PURE__ */ s.jsx("span", { className: y1 })
    }
  );
}
function qn({ options: e, value: t, onChange: n, mixed: l, disabled: a, label: i, placeholder: o, size: r = "md", className: c }) {
  return qe(), /* @__PURE__ */ s.jsxs(
    "select",
    {
      className: be(lo, `${lo}--select`, r === "sm" && `${lo}--select-sm`, l && `${lo}--mixed`, c),
      value: t,
      disabled: a,
      "aria-label": i,
      onChange: (u) => n(u.target.value),
      children: [
        l || t === "" ? /* @__PURE__ */ s.jsx("option", { value: "", children: l ? "—" : o ?? "" }) : null,
        e.filter((u) => !u.group).map((u) => /* @__PURE__ */ s.jsx("option", { value: u.value, disabled: u.disabled, children: u.label }, u.value)),
        [...new Set(e.map((u) => u.group).filter((u) => !!u))].map((u) => /* @__PURE__ */ s.jsx("optgroup", { label: u, children: e.filter((d) => d.group === u).map((d) => /* @__PURE__ */ s.jsx("option", { value: d.value, disabled: d.disabled, children: d.label }, d.value)) }, u))
      ]
    }
  );
}
function ti({
  title: e,
  children: t,
  badge: n,
  actions: l,
  collapsible: a = !0,
  collapsed: i,
  defaultCollapsed: o = !1,
  onCollapsedChange: r,
  enabled: c,
  onEnabledChange: u,
  flush: d,
  className: m,
  bodyClassName: h
}) {
  qe();
  const [f, g] = v.useState(o), S = a ? i ?? f : !1, z = () => {
    if (!a) return;
    const p = !S;
    i === void 0 && g(p), r?.(p);
  }, y = c === !1;
  return /* @__PURE__ */ s.jsxs("div", { className: R1(S, m), children: [
    /* @__PURE__ */ s.jsxs("div", { className: d1, children: [
      a ? /* @__PURE__ */ s.jsxs(
        "button",
        {
          type: "button",
          className: Mh,
          "aria-expanded": !S,
          onClick: z,
          children: [
            /* @__PURE__ */ s.jsx("span", { className: f1, children: /* @__PURE__ */ s.jsx(H1, {}) }),
            /* @__PURE__ */ s.jsx("span", { className: Rh, children: e })
          ]
        }
      ) : (
        // A non-collapsible header is not a DISABLED button — it is not a button at all. A
        // disabled control in the header would advertise an affordance that does not exist.
        /* @__PURE__ */ s.jsx("div", { className: Mh, children: /* @__PURE__ */ s.jsx("span", { className: Rh, children: e }) })
      ),
      n != null || l != null || c !== void 0 ? /* @__PURE__ */ s.jsxs("div", { className: h1, children: [
        n,
        l,
        c !== void 0 ? /* @__PURE__ */ s.jsx(
          X1,
          {
            size: "sm",
            checked: c,
            onChange: (p) => u?.(p),
            label: typeof e == "string" ? `Enable ${e}` : "Enable section"
          }
        ) : null
      ] }) : null
    ] }),
    /* @__PURE__ */ s.jsx(
      "div",
      {
        className: be(
          rc,
          y && `${rc}--off`,
          d && `${rc}--flush`,
          h
        ),
        "aria-hidden": S || void 0,
        children: t
      }
    )
  ] });
}
var vg = v.createContext(null);
function Q1({
  children: e,
  divided: t = !1,
  role: n = "list",
  className: l,
  ...a
}) {
  return qe(), /* @__PURE__ */ s.jsx(vg.Provider, { value: n, children: /* @__PURE__ */ s.jsx(
    "div",
    {
      role: n,
      className: be(Oh, t && `${Oh}--divided`, l),
      ...a,
      children: e
    }
  ) });
}
function Z1({
  icon: e,
  label: t,
  meta: n,
  trailing: l,
  children: a,
  depth: i = 0,
  selected: o,
  active: r,
  disabled: c,
  noIcon: u,
  focused: d,
  struck: m,
  height: h,
  dimmed: f,
  dropHint: g,
  expanded: S,
  onExpandedChange: z,
  leading: y,
  interactive: p,
  onContextMenuAt: x,
  role: b,
  className: w,
  style: T,
  onClick: N,
  onKeyDown: _,
  onContextMenu: R,
  ...H
}) {
  qe();
  const D = (p ?? N != null) && !c, ee = v.useContext(vg), X = b ?? (ee === "listbox" ? "option" : ee === "tree" ? "treeitem" : ee === "list" ? "listitem" : void 0), re = X === "option" || X === "treeitem", M = (C) => {
    _?.(C), !(!D || C.defaultPrevented) && C.target === C.currentTarget && (C.key === "Enter" || C.key === " ") && (C.preventDefault(), N?.(C));
  };
  return /* @__PURE__ */ s.jsxs(
    "div",
    {
      role: X,
      "aria-selected": re ? o : void 0,
      "aria-current": !re && o ? !0 : void 0,
      "aria-disabled": c || void 0,
      tabIndex: D ? 0 : void 0,
      "aria-expanded": S,
      className: E1({ selected: o, active: r, disabled: c, interactive: D, focused: d, struck: m, dimmed: f, dropHint: g }, w),
      style: i > 0 || h !== void 0 ? { ...i > 0 ? { paddingLeft: i * E.rowIndent } : null, ...h !== void 0 ? { height: h } : null, ...T } : T,
      onClick: D ? N : void 0,
      onKeyDown: M,
      onContextMenu: x ? (C) => {
        C.preventDefault(), R?.(C), x(C.clientX, C.clientY);
      } : R,
      ...H,
      children: [
        ee === "tree" || S !== void 0 || z ? /* @__PURE__ */ s.jsx("span", { className: `${Xt}-twisty`, children: S !== void 0 ? /* @__PURE__ */ s.jsx(
          "button",
          {
            type: "button",
            className: be(`${Xt}-twisty-btn`, S && `${Xt}-twisty-btn--open`),
            "aria-label": S ? "Collapse" : "Expand",
            onPointerDown: (C) => C.stopPropagation(),
            onClick: (C) => {
              C.stopPropagation(), z?.(!S);
            },
            children: /* @__PURE__ */ s.jsx("svg", { width: "10", height: "10", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ s.jsx("path", { d: "m9 18 6-6-6-6" }) })
          }
        ) : null }) : null,
        u ? null : /* @__PURE__ */ s.jsx("span", { className: m1, children: e }),
        y != null ? /* @__PURE__ */ s.jsx("span", { className: `${Xt}-leading`, children: y }) : null,
        a ?? /* @__PURE__ */ s.jsxs(s.Fragment, { children: [
          /* @__PURE__ */ s.jsx("span", { className: p1, children: t }),
          n != null ? /* @__PURE__ */ s.jsx("span", { className: g1, children: n }) : null
        ] }),
        l != null ? /* @__PURE__ */ s.jsx("span", { className: x1, children: l }) : null
      ]
    }
  );
}
function mt({ title: e, hint: t, icon: n, action: l, className: a }) {
  return qe(), /* @__PURE__ */ s.jsxs("div", { className: be($d, b1, a), children: [
    n != null ? /* @__PURE__ */ s.jsx("span", { className: w1, children: n }) : null,
    /* @__PURE__ */ s.jsx("div", { className: Ld, children: e }),
    t != null ? /* @__PURE__ */ s.jsx("div", { className: xg, children: t }) : null,
    l
  ] });
}
function qh({ children: e, variant: t = "body", className: n }) {
  return qe(), /* @__PURE__ */ s.jsx("div", { className: be("xc-note", t === "inset" && "xc-note--inset", n), children: e });
}
function wt({ label: e = "Loading…", className: t }) {
  return qe(), /* @__PURE__ */ s.jsxs("div", { className: be($d, S1, t), role: "status", "aria-busy": "true", children: [
    /* @__PURE__ */ s.jsx("div", { className: _1 }),
    /* @__PURE__ */ s.jsx("div", { className: Ld, children: e })
  ] });
}
function Yn({
  title: e = "Something went wrong",
  message: t,
  onRetry: n,
  retryLabel: l = "Retry",
  className: a
}) {
  return qe(), /* @__PURE__ */ s.jsxs("div", { className: be($d, j1, a), role: "alert", children: [
    /* @__PURE__ */ s.jsx("div", { className: Ld, children: e }),
    t != null ? /* @__PURE__ */ s.jsx("div", { className: xg, children: t }) : null,
    n ? /* @__PURE__ */ s.jsx(q1, { onClick: n, children: l }) : null
  ] });
}
function yg({ label: e, value: t, ids: n, onChange: l, onClose: a, children: i, className: o }) {
  qe();
  const r = (u) => {
    if (n.length === 0) return;
    const d = n.indexOf(t), m = n[(d < 0 ? 0 : d + u + n.length) % n.length];
    m !== void 0 && m !== t && l?.(m);
  }, c = (u) => {
    if (u.key === "ArrowRight" || u.key === "ArrowDown")
      u.preventDefault(), r(1);
    else if (u.key === "ArrowLeft" || u.key === "ArrowUp")
      u.preventDefault(), r(-1);
    else if (u.key === "Home")
      u.preventDefault(), n[0] !== void 0 && n[0] !== t && l?.(n[0]);
    else if (u.key === "End") {
      u.preventDefault();
      const d = n[n.length - 1];
      d !== void 0 && d !== t && l?.(d);
    } else (u.key === "Delete" || u.key === "Backspace") && a && t && (u.preventDefault(), a(t));
  };
  return /* @__PURE__ */ s.jsx("div", { role: "tablist", "aria-label": e, className: be("xc-tabstrip", o), onKeyDown: c, children: i });
}
function ku({ children: e, selected: t, chip: n, onSelect: l, onClose: a, closeLabel: i = "Close", closeIcon: o, title: r, className: c }) {
  return qe(), /* @__PURE__ */ s.jsxs("button", { type: "button", role: "tab", "aria-selected": !!t, tabIndex: t ? 0 : -1, title: r, className: be("xc-tab", t && "xc-tab--selected", c), onClick: l, children: [
    /* @__PURE__ */ s.jsx("span", { className: "xc-tab-label", children: e }),
    n != null ? /* @__PURE__ */ s.jsx("span", { className: "xc-tab-chip", children: n }) : null,
    a ? (
      // pointer-only: hidden from assistive tech, which closes with Delete on the strip
      /* @__PURE__ */ s.jsx("span", { "aria-hidden": !0, title: i, className: "xc-tab-close", onClick: (u) => {
        u.stopPropagation(), a();
      }, children: o ?? "×" })
    ) : null
  ] });
}
function q({
  children: e,
  tone: t = "neutral",
  size: n = "sm",
  title: l,
  className: a
}) {
  return qe(), /* @__PURE__ */ s.jsx("span", { title: l, className: M1(t, be(n === "md" && "xc-badge--md", a)), children: e });
}
function Sn({ label: e, value: t, sub: n, icon: l, title: a, onActivate: i, className: o }) {
  qe();
  const r = /* @__PURE__ */ s.jsxs(s.Fragment, { children: [
    /* @__PURE__ */ s.jsxs("div", { className: z1, children: [
      /* @__PURE__ */ s.jsx("span", { children: e }),
      l
    ] }),
    /* @__PURE__ */ s.jsx("div", { className: C1, children: t }),
    n != null ? /* @__PURE__ */ s.jsx("div", { className: N1, children: n }) : null
  ] });
  return i ? /* @__PURE__ */ s.jsx("button", { type: "button", className: be(uc, `${uc}--interactive`, o), title: a, onClick: i, children: r }) : /* @__PURE__ */ s.jsx("div", { className: be(uc, o), title: a, children: r });
}
function K1({ segments: e, label: t, className: n }) {
  qe();
  const l = e.filter((o) => o.value > 0), a = l.reduce((o, r) => o + r.value, 0);
  if (a <= 0) return /* @__PURE__ */ s.jsx("div", { className: be(Lh, n), role: "img", "aria-label": t });
  const i = Math.max(1, l.length - 1);
  return /* @__PURE__ */ s.jsx("div", { className: be(Lh, n), role: "img", "aria-label": t, children: l.map((o, r) => /* @__PURE__ */ s.jsx(
    "span",
    {
      className: k1,
      title: o.label,
      style: {
        width: `${o.value / a * 100}%`,
        background: `color-mix(in srgb, var(--xeno-text) ${Math.round(100 * (o.opacity ?? 0.45 - r / i * 0.33))}%, transparent)`
      }
    },
    o.key ?? r
  )) });
}
const F1 = {
  id: "xeno.arrow-up",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M12 20V5M6 11l6-6 6 6" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Arrow up" },
  meta: { tags: ["top", "north"], since: "0.1.0" }
}, J1 = {
  id: "xeno.bookmark",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: ["selection"], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6 4h12v17l-6-4-6 4z" }
    ],
    "selection:on": [
      { kind: "path", d: "M6 4h12v17l-6-4-6 4z", fill: "foreground" }
    ],
    // MIXED — some of a set are saved. The outline stays (not every item is on) and carries the
    // system's one indeterminate mark, the bar `Checkbox` stamps for `mixed`: tri-state reads the
    // same everywhere instead of each glyph inventing its own half-state.
    "selection:mixed": [
      { kind: "path", d: "M6 4h12v17l-6-4-6 4z" },
      { kind: "rect", x: 9, y: 9.1, w: 6, h: 1.8, rx: 0.4, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Bookmark" },
  meta: { tags: ["save", "flag", "ribbon"], since: "0.1.0" }
}, I1 = {
  id: "xeno.box",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M4 7.2l8-4 8 4v9.6l-8 4-8-4z" },
      { kind: "path", d: "M4 7.2l8 4 8-4" },
      { kind: "path", d: "M12 11.2v9.6" }
    ]
  },
  bindings: [],
  // The label stays the NEUTRAL 'Box' shipped since 0.1.0: consumers mean different containers by it
  // (the agent's sandbox, Canvas's "Insert component"), and each names its own button. PR #14 proposed
  // 'Sandbox', which would announce the wrong thing on every non-sandbox button.
  a11y: { role: "img", label: "Box" },
  meta: { tags: ["box", "sandbox", "container", "cube", "isolated", "package", "component"], since: "0.1.0" }
}, W1 = {
  id: "xeno.broadcast",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 10, y: 10, w: 4, h: 4, rx: 0.8, fill: "foreground" },
      { kind: "path", d: "M7.6 8.4 6.6 9.4Q6 10 6 10.8V13.2Q6 14 6.6 14.6L7.6 15.6" },
      { kind: "path", d: "M16.4 8.4 17.4 9.4Q18 10 18 10.8V13.2Q18 14 17.4 14.6L16.4 15.6" },
      { kind: "path", d: "M5 5.8 3.2 7.6Q2.5 8.3 2.5 9.3V14.7Q2.5 15.7 3.2 16.4L5 18.2" },
      { kind: "path", d: "M19 5.8 20.8 7.6Q21.5 8.3 21.5 9.3V14.7Q21.5 15.7 20.8 16.4L19 18.2" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Live session" },
  meta: { tags: ["broadcast", "radio", "live", "share", "multiplayer", "session"], since: "0.0.7" }
}, P1 = {
  id: "xeno.chart-column",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M3 20h18" },
      { kind: "rect", x: 6, y: 10, w: 3, h: 7, rx: 1 },
      { kind: "rect", x: 11, y: 5, w: 3, h: 12, rx: 1 },
      { kind: "rect", x: 16, y: 13, w: 3, h: 4, rx: 1 }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Chart" },
  meta: { tags: ["bar", "graph", "data", "metrics"], since: "0.1.0" }
}, eb = {
  id: "xeno.clock",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3.5, y: 3.5, w: 17, h: 17, rx: 2 },
      { kind: "path", d: "M12 7.5V12l3.2 2" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Clock" },
  meta: { tags: ["time", "schedule"], since: "0.1.0" }
}, tb = {
  id: "xeno.code",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    // Split the two brackets so they can flex apart independently — part[0] = left "<", part[1] = right ">".
    base: [
      { kind: "path", d: "M9 8l-4 4 4 4" },
      { kind: "path", d: "M15 8l4 4-4 4" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Code" },
  meta: { tags: ["brackets", "dev"], since: "0.1.0" }
}, nb = {
  id: "xeno.contrast",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3, y: 3, w: 18, h: 18, rx: 5 },
      {
        // The left half of the same rounded square: down the centre line, round the two left corners,
        // back up. Same 5px radius as the frame, so the silhouettes coincide exactly.
        d: "M12 3H8A5 5 0 0 0 3 8V16A5 5 0 0 0 8 21H12Z",
        kind: "path",
        fill: "foreground"
      },
      { kind: "rect", x: 3, y: 3, w: 18, h: 18, rx: 5 }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Theme" },
  meta: { tags: ["theme", "dark", "light", "appearance"], since: "0.2.0" }
}, lb = {
  id: "xeno.dot-square",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 4, y: 4, w: 16, h: 16, rx: 2 },
      { kind: "rect", x: 10, y: 10, w: 4, h: 4, rx: 1 }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Marker" },
  meta: { tags: ["dot", "point", "marker", "active", "record"], since: "0.1.0" }
}, ab = {
  id: "xeno.download",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    // Split the arrow (shaft + head) from the tray so the arrow can plunge INTO a still tray —
    // part[0] = arrow, part[1] = tray/landing line.
    base: [
      { kind: "path", d: "M12 4v11M8 11l4 4 4-4" },
      { kind: "path", d: "M5 20h14" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Download" },
  meta: { tags: ["save", "import"], since: "0.1.0" }
}, ib = {
  id: "xeno.external-link",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M11 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19h11a1.5 1.5 0 0 0 1.5-1.5V13" },
      { kind: "path", d: "M14 4h6v6" },
      { kind: "path", d: "M20 4l-9 9" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Open externally" },
  meta: { tags: ["external", "open", "new-window", "link-out"], since: "0.0.10" }
}, sb = {
  id: "xeno.eye",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M2.5 12 6 8.5H18L21.5 12 18 15.5H6Z" },
      { kind: "rect", x: 9.6, y: 9.6, w: 4.8, h: 4.8, rx: 1, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Eye" },
  meta: { tags: ["view", "visible", "show"], since: "0.1.0" }
}, ob = {
  id: "xeno.file",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M13 3H7a1.4 1.4 0 0 0-1.4 1.4v15.2A1.4 1.4 0 0 0 7 21h10a1.4 1.4 0 0 0 1.4-1.4V9z" },
      { kind: "path", d: "M13 3v6h6" },
      // parts[2..4] = lines of text; they write themselves in on hover (a document being filled).
      { kind: "path", d: "M8 12h8" },
      { kind: "path", d: "M8 14.6h8" },
      { kind: "path", d: "M8 17.2h5" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "File" },
  meta: { tags: ["document", "page"], since: "0.1.0" }
}, rb = {
  id: "xeno.file-clock",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M13 3H7a1.4 1.4 0 0 0-1.4 1.4v15.2A1.4 1.4 0 0 0 7 21h10a1.4 1.4 0 0 0 1.4-1.4V9z" },
      { kind: "path", d: "M13 3v6h6" },
      { kind: "rect", x: 7.2, y: 10.8, w: 9, h: 9, rx: 1.8 },
      { kind: "path", d: "M11.7 12.9v2.4l1.8 1.1" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "File history" },
  meta: { tags: ["file", "history", "version", "recent"], since: "0.2.0" }
}, cb = {
  id: "xeno.file-code",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6 3h8l4 4v14H6z" },
      { kind: "path", d: "M14 3v4h4" },
      { kind: "path", d: "M10.5 11.5 8.5 14l2 2.5" },
      { kind: "path", d: "M13.5 11.5l2 2.5-2 2.5" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Source file" },
  meta: { tags: ["file", "code", "source", "script", "editor"], since: "0.0.10" }
}, ub = {
  id: "xeno.file-diff",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6 3h8l4 4v14H6z" },
      { kind: "path", d: "M14 3v4h4" },
      { kind: "path", d: "M12 10v6M9 13h6" },
      { kind: "path", d: "M9 18h6" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "File diff" },
  meta: { tags: ["diff", "changes", "compare", "patch"], since: "0.1.0" }
}, db = {
  id: "xeno.file-text",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6 3h8l4 4v14H6z" },
      { kind: "path", d: "M14 3v4h4" },
      { kind: "path", d: "M9 12h6M9 15h6M9 18h4" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Document" },
  meta: { tags: ["text", "document", "notes", "lines"], since: "0.1.0" }
}, fb = {
  id: "xeno.folder",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      // parts[0..2] = a document (sheet + two lines of text). Declared FIRST so the folder body is
      // painted over it, and hidden at rest — on hover it rises up out of the folder's mouth.
      // Its bottom edge sits EXACTLY on the folder's top edge (y 7.4, over the flat run x 10.4→16.4), so the
      // sheet's own edge and the folder's coincide — nothing is ever drawn below the line, inside the folder.
      { kind: "rect", x: 10.4, y: 1.6, w: 6, h: 5.8, rx: 0.6 },
      { kind: "path", d: "M11.8 3.6h3.2" },
      { kind: "path", d: "M11.8 5.4h3.2" },
      // part[3] = the folder body.
      { kind: "path", d: "M3 6.4A1.4 1.4 0 0 1 4.4 5h4l2 2.4h6A1.4 1.4 0 0 1 17.8 8.8V17a1.4 1.4 0 0 1-1.4 1.4H4.4A1.4 1.4 0 0 1 3 17z" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Folder" },
  meta: { tags: ["directory"], since: "0.1.0" }
}, hb = {
  id: "xeno.folder-tree",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M4 3v15h4" },
      { kind: "path", d: "M4 10h4" },
      { kind: "rect", x: 9, y: 4, w: 11, h: 5, rx: 1 },
      { kind: "rect", x: 9, y: 13, w: 11, h: 5, rx: 1 }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Folder tree" },
  meta: { tags: ["tree", "folders", "hierarchy", "explorer"], since: "0.1.0" }
}, mb = {
  id: "xeno.git-branch",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6 8v9" },
      { kind: "path", d: "M18 8v2.6a3.4 3.4 0 0 1-3.4 3.4H6" },
      { kind: "rect", x: 4, y: 17, w: 4, h: 4, rx: 0.8 },
      { kind: "rect", x: 16, y: 3, w: 4, h: 4, rx: 0.8 }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Branch" },
  meta: { tags: ["git", "branch", "version", "ref", "checkout"], since: "0.0.9" }
}, Gh = {
  id: "xeno.git-compare",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 4, y: 4, w: 4, h: 4, rx: 0.8 },
      { kind: "rect", x: 16, y: 16, w: 4, h: 4, rx: 0.8 },
      { kind: "path", d: "M6 8v7.6A1.4 1.4 0 0 0 7.4 17H12M10 15l2 2-2 2" },
      { kind: "path", d: "M18 16V8.4A1.4 1.4 0 0 0 16.6 7H12M14 9l-2-2 2-2" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Compare changes" },
  meta: { tags: ["git", "compare", "diff", "changes", "review"], since: "0.0.10" }
}, pb = {
  id: "xeno.git-merge",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M6 7v14" },
      { kind: "path", d: "M6 7.5v1.1A3.4 3.4 0 0 0 9.4 12H16" },
      { kind: "rect", x: 4, y: 3, w: 4, h: 4, rx: 0.8 },
      { kind: "rect", x: 16, y: 10, w: 4, h: 4, rx: 0.8 }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Merge" },
  meta: { tags: ["git", "merge", "land", "integrate", "join"], since: "0.0.10" }
}, gb = {
  id: "xeno.hard-drive",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3, y: 5, w: 18, h: 14, rx: 2 },
      { kind: "path", d: "M3 13h18" },
      { kind: "rect", x: 6.2, y: 15.2, w: 1.6, h: 1.6, rx: 0.3, fill: "foreground" },
      { kind: "rect", x: 9.2, y: 15.2, w: 1.6, h: 1.6, rx: 0.3, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Local storage" },
  meta: { tags: ["drive", "disk", "storage", "backup", "local"], since: "0.0.10" }
}, xb = {
  id: "xeno.keyboard",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 2.6, y: 5.8, w: 18.8, h: 12.4, rx: 2 },
      { kind: "path", d: "M6.4 10h2.4" },
      { kind: "path", d: "M10.8 10h2.4" },
      { kind: "path", d: "M15.2 10h2.4" },
      { kind: "path", d: "M7.6 14.2h8.8" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Keyboard" },
  meta: { tags: ["keyboard", "type", "keys", "input", "press"], since: "0.0.9" }
}, vb = {
  id: "xeno.link",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M9.5 8H7A2.5 2.5 0 0 0 4.5 10.5V13.5A2.5 2.5 0 0 0 7 16H9.5" },
      { kind: "path", d: "M14.5 8H17A2.5 2.5 0 0 1 19.5 10.5V13.5A2.5 2.5 0 0 1 17 16H14.5" },
      { kind: "path", d: "M8.5 12H15.5" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Link" },
  meta: { tags: ["chain", "url", "hyperlink"], since: "0.1.0" }
}, yb = {
  id: "xeno.lock",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3.5, y: 10.5, w: 17, h: 9.5, rx: 1 },
      { kind: "path", d: "M8 10.5V6H16V10.5" },
      { kind: "rect", x: 10.9, y: 13, w: 2.2, h: 2.2, rx: 0.3, fill: "foreground" },
      { kind: "rect", x: 11.4, y: 14.7, w: 1.2, h: 2.3, rx: 0.2, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Lock" },
  meta: { tags: ["secure", "padlock", "private"], since: "0.1.0" }
}, bb = {
  id: "xeno.message",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9.5L5 20V6a1 1 0 0 1 1-1z" },
      { kind: "path", d: "M8.5 10h7M8.5 13h4" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Message" },
  meta: { tags: ["chat", "bubble", "comment"], since: "0.1.0" }
}, Sb = {
  id: "xeno.panel-left",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3, y: 4, w: 18, h: 16, rx: 2.4 },
      { kind: "path", d: "M9 4v16" },
      // Pointing INTO the open area: this is the one that opens the panel.
      { kind: "path", d: "M13.4 9.6 15.8 12l-2.4 2.4" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Open left panel" },
  meta: { tags: ["panel", "sidebar", "layout", "open"], since: "0.2.0" }
}, jb = {
  id: "xeno.panel-right",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3, y: 4, w: 18, h: 16, rx: 2.4 },
      { kind: "path", d: "M15 4v16" },
      { kind: "path", d: "M10.6 9.6 8.2 12l2.4 2.4" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Open right panel" },
  meta: { tags: ["panel", "sidebar", "layout", "open"], since: "0.2.0" }
}, wb = {
  id: "xeno.plus",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 11.1, y: 5, w: 1.8, h: 14, rx: 0.4, fill: "foreground" },
      { kind: "rect", x: 5, y: 11.1, w: 14, h: 1.8, rx: 0.4, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Plus" },
  meta: { tags: ["add", "new", "create"], since: "0.1.0" }
}, _b = {
  id: "xeno.server",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3, y: 3.5, w: 18, h: 7, rx: 1.6 },
      { kind: "rect", x: 3, y: 13.5, w: 18, h: 7, rx: 1.6 },
      { kind: "rect", x: 6, y: 6.2, w: 1.6, h: 1.6, rx: 0.3, fill: "foreground" },
      { kind: "rect", x: 6, y: 16.2, w: 1.6, h: 1.6, rx: 0.3, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Server" },
  meta: { tags: ["server", "mcp", "host", "service", "backend"], since: "0.0.10" }
}, zb = {
  id: "xeno.shield",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Security" },
  meta: { tags: ["security", "shield", "protection", "compliance", "trust"], since: "0.0.10" }
}, Cb = {
  id: "xeno.shield-alert",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z" },
      { kind: "path", d: "M12 8v5" },
      { kind: "rect", x: 11, y: 15, w: 2, h: 2, rx: 0.5 }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Security warning" },
  meta: { tags: ["security", "warning", "risk", "trust"], since: "0.1.0" }
}, Nb = {
  id: "xeno.shield-check",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "path", d: "M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z" },
      { kind: "path", d: "M8.5 12l2.5 2.5 4.5-5" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Verified" },
  meta: { tags: ["security", "verified", "signed", "trust", "ok"], since: "0.1.0" }
}, kb = {
  id: "xeno.trash",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    // Split into lid (rim + handle) and bin so the lid can open independently — part[0] = lid, part[1] = bin.
    base: [
      { kind: "path", d: "M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" },
      { kind: "path", d: "M6.5 7l.9 12a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9l.9-12" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Trash" },
  meta: { tags: ["delete", "bin", "remove"], since: "0.1.0" }
}, Tb = {
  id: "xeno.unlock",
  kind: "icon",
  contract: { viewBox: "0 0 24 24", weight: "regular", strokeFamily: "xeno-regular", axes: [], signals: [] },
  geometry: {
    base: [
      { kind: "rect", x: 3.5, y: 10.5, w: 17, h: 9.5, rx: 1 },
      { kind: "path", d: "M8 10.5V6H16V8" },
      { kind: "rect", x: 10.9, y: 13, w: 2.2, h: 2.2, rx: 0.3, fill: "foreground" },
      { kind: "rect", x: 11.4, y: 14.7, w: 1.2, h: 2.3, rx: 0.2, fill: "foreground" }
    ]
  },
  bindings: [],
  a11y: { role: "img", label: "Unlock" },
  meta: { tags: ["open", "padlock", "public"], since: "0.2.0" }
}, Tu = {
  alert: pg,
  "arrow-up": F1,
  tag: J1,
  package: I1,
  live: W1,
  insights: P1,
  check: fg,
  "chevron-down": n1,
  "chevron-right": hg,
  clock: eb,
  code: tb,
  contrast: nb,
  copy: t1,
  commit: lb,
  download: ab,
  external: ib,
  eye: sb,
  file: ob,
  history: rb,
  "file-code": cb,
  "file-diff": ub,
  "file-text": db,
  folder: fb,
  repo: hb,
  settings: l1,
  branch: mb,
  compare: Gh,
  review: Gh,
  merge: pb,
  storage: gb,
  keyboard: xb,
  link: vb,
  lock: yb,
  comment: bb,
  "panel-left": Sb,
  "panel-right": jb,
  plus: wb,
  search: gg,
  database: _b,
  shield: zb,
  "shield-alert": Cb,
  "shield-check": Nb,
  sun: i1,
  trash: kb,
  unlock: Tb,
  x: Ad
};
function le({ name: e, size: t = 14, className: n, label: l }) {
  return l ? s.jsx(pn, { decl: Tu[e], size: t, className: n, role: "img", "aria-label": l }) : s.jsx(pn, { decl: Tu[e], size: t, className: n, "aria-hidden": "true" });
}
function I(e) {
  return Tu[e];
}
function We(e) {
  if (e == null || !Number.isFinite(e))
    return "—";
  const t = e < 0 ? "-" : "", n = Math.abs(e);
  return n < 1024 ? `${t}${n} B` : n < 1024 * 1024 ? `${t}${(n / 1024).toFixed(1)} KiB` : n < 1024 * 1024 * 1024 ? `${t}${(n / (1024 * 1024)).toFixed(2)} MiB` : `${t}${(n / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
}
function Cr(e, t) {
  const a = (t ?? 0) - (e ?? 0), i = a > 0 ? "+" : "", o = a >= 25 * 1024 * 1024;
  return { text: `${i}${We(a)}`, delta: a, warn: o };
}
function Eu(e) {
  if (e == null || !Number.isFinite(e))
    return "—";
  if (e < 1e3)
    return `${Math.round(e)} ms`;
  const t = e / 1e3;
  if (t < 60)
    return `${t.toFixed(1)} s`;
  const n = t / 60;
  return n < 60 ? `${n.toFixed(1)} m` : `${(n / 60).toFixed(1)} h`;
}
function Ct(e) {
  if (e == null || e === "")
    return "—";
  let t;
  if (typeof e == "number" ? t = e > 1e12 ? e : e * 1e3 : t = Date.parse(e), !Number.isFinite(t))
    return String(e);
  const n = Date.now() - t, l = Math.abs(n), a = n >= 0 ? "ago" : "from now";
  return l < 6e4 ? "just now" : l < 36e5 ? `${Math.floor(l / 6e4)}m ${a}` : l < 864e5 ? `${Math.floor(l / 36e5)}h ${a}` : l < 30 * 864e5 ? `${Math.floor(l / 864e5)}d ${a}` : new Date(t).toISOString().slice(0, 10);
}
function hc(e, t = 24) {
  const n = e.locked_at, l = typeof n == "number" ? n > 1e12 ? n : n * 1e3 : Date.parse(n);
  return Number.isFinite(l) ? Date.now() - l > t * 36e5 : !1;
}
function gn(e) {
  return e ? typeof e == "string" ? e : e.id ? `${e.kind}:${e.id}` : e.kind : "unknown";
}
function Ze(e) {
  return e ? e.slice(0, 10) : "—";
}
function wi(e) {
  const t = e.split("/").pop() ?? e, n = t.lastIndexOf(".");
  return n >= 0 ? t.slice(n + 1).toLowerCase() : "";
}
const Eb = /* @__PURE__ */ new Set(["png", "webp", "jpg", "jpeg", "gif", "svg", "bmp", "avif"]), Mb = /* @__PURE__ */ new Set(["glb", "gltf", "obj"]), Rb = /* @__PURE__ */ new Set(["wav", "ogg", "mp3", "flac", "m4a"]), Ob = /* @__PURE__ */ new Set(["mp4", "webm", "mov"]), Ab = /* @__PURE__ */ new Set(["uasset", "umap", "ubulk", "uptnl"]), bg = /* @__PURE__ */ new Set(["md", "markdown", "mdx"]), Db = /* @__PURE__ */ new Set([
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
function js(e, t) {
  const n = wi(e);
  return Eb.has(n) ? "image" : Mb.has(n) ? "model" : Rb.has(n) ? "audio" : Ob.has(n) ? "video" : Ab.has(n) ? "uasset" : bg.has(n) ? "markdown" : t || Db.has(n) ? "binary" : "code";
}
function $b(e) {
  const t = (e.split("/").pop() ?? "").toLowerCase();
  if (t === "dockerfile")
    return "bash";
  if (t === "codeowners" || t === ".gitignore")
    return "ini";
  const n = wi(e);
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
  }[n] ?? "text";
}
function Sg(e, t, n = 50) {
  const l = t.trim().toLowerCase();
  if (!l)
    return e.slice(0, n);
  const a = [], i = l.length;
  for (let o = 0; o < e.length; o++) {
    const r = e[o], c = r.toLowerCase();
    let u = 0, d = 0, m = -2;
    const h = c.lastIndexOf("/") + 1;
    for (let f = 0; f < c.length && u < i; f++)
      if (c.charCodeAt(f) === l.charCodeAt(u)) {
        let g = 1;
        f === m + 1 && (g += 6), (f === 0 || c.charCodeAt(f - 1) === 47 || c.charCodeAt(f - 1) === 95 || c.charCodeAt(f - 1) === 45 || c.charCodeAt(f - 1) === 46) && (g += 5), f >= h && (g += 4), d += g, m = f, u++;
      }
    u === i && a.push({ path: r, score: d * 1e3 - r.length });
  }
  return a.sort((o, r) => r.score - o.score), a.slice(0, n).map((o) => o.path);
}
function Lb(e) {
  if (!e)
    return [];
  const t = /* @__PURE__ */ new Set(), n = /\bT-(\d{1,7})\b/g;
  let l;
  for (; (l = n.exec(e)) !== null; )
    t.add(`T-${l[1]}`);
  return [...t];
}
function Bb(e) {
  const t = e.checks;
  if (!t || typeof t != "object")
    return [];
  const n = [];
  for (const [l, a] of Object.entries(t))
    if (l !== "annotations") {
      if (a && typeof a == "object" && !Array.isArray(a)) {
        const i = a, o = String(i.status ?? i.outcome ?? i.result ?? (i.ok === !0 ? "passed" : i.ok === !1 ? "failed" : e.status)).toLowerCase(), r = o.includes("pass") || o === "ok" || o === "clean" ? "passed" : o.includes("fail") || o === "error" || o === "blocked" ? "failed" : o.includes("warn") ? "warning" : o.includes("run") ? "running" : o.includes("skip") ? "skipped" : "queued", c = typeof i.duration_ms == "number" ? i.duration_ms : typeof i.elapsed_ms == "number" ? i.elapsed_ms : void 0, u = typeof i.exit_code == "number" ? i.exit_code : void 0, d = typeof i.summary == "string" ? i.summary : typeof i.message == "string" ? i.message : typeof i.command == "string" ? i.command : void 0, m = [];
        for (const [f, g] of Object.entries(i))
          ["status", "outcome", "result", "duration_ms", "elapsed_ms", "exit_code", "summary", "message", "output", "stdout", "stderr", "logs"].includes(f) || g != null && (typeof g == "string" || typeof g == "number" || typeof g == "boolean" ? m.push({ label: f, value: String(g) }) : Array.isArray(g) && m.push({ label: f, value: `${g.length} item${g.length === 1 ? "" : "s"}` }));
        const h = typeof i.stderr == "string" && i.stderr.trim() ? i.stderr : typeof i.stdout == "string" && i.stdout.trim() ? i.stdout : typeof i.output == "string" && i.output.trim() ? i.output : typeof i.logs == "string" && i.logs.trim() ? i.logs : void 0;
        n.push({ name: l, status: r, durationMs: c, exitCode: u, summary: d, details: m, rawSnippet: h });
      } else if (typeof a == "string" || typeof a == "boolean" || typeof a == "number") {
        const i = String(a).toLowerCase();
        n.push({
          name: l,
          status: i === "true" || i === "passed" || i === "ok" ? "passed" : i === "false" || i === "failed" ? "failed" : "queued",
          summary: String(a),
          details: []
        });
      }
    }
  return n;
}
function Ub(e, t) {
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
  const n = new TextDecoder("utf-8", { fatal: !1 }).decode(e.subarray(0, Math.min(e.length, 512))).trimStart();
  return n.startsWith("<svg") || n.startsWith("<?xml") && n.includes("<svg") || t && wi(t) === "svg" && n.includes("<svg") ? "image/svg+xml" : null;
}
function Hb(e) {
  const n = new TextDecoder("utf-8", { fatal: !1 }).decode(e).replace(/<!DOCTYPE[\s\S]*?>/gi, "").replace(/<!ENTITY[\s\S]*?>/gi, "").replace(/<(script|foreignObject|iframe|object|embed|audio|video|link|meta)\b[\s\S]*?<\/\1>/gi, "").replace(/<(script|foreignObject|iframe|object|embed|audio|video|link|meta)\b[^>]*\/?>/gi, "").replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/\s(xlink:)?href\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*')/gi, "").replace(/javascript\s*:/gi, "blocked:").replace(/data\s*:\s*text\/html/gi, "blocked:");
  return new TextEncoder().encode(n);
}
function qb(e, t) {
  const n = Ub(e, t);
  if (!n)
    return null;
  const l = n === "image/svg+xml" ? Hb(e) : e, a = new Uint8Array(l.byteLength);
  a.set(l);
  const i = new Blob([a.buffer], { type: n });
  return { url: URL.createObjectURL(i), mime: n };
}
function Gb(e, t) {
  const n = e.split(/\r?\n/), l = [], a = wi(t), i = bg.has(a), o = Math.min(n.length, 25e3);
  for (let r = 0; r < o && l.length < 300; r++) {
    const c = n[r];
    if (i) {
      const d = /^(#{1,4})\s+(.+)$/.exec(c);
      d && l.push({ name: d[2].trim(), kind: "heading", line: r + 1 });
      continue;
    }
    let u;
    if (u = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(c))
      l.push({ name: u[1], kind: "fn", line: r + 1 });
    else if (u = /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_][\w]*)/.exec(c))
      l.push({ name: u[1], kind: "fn", line: r + 1 });
    else if (u = /^\s*(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/.exec(c))
      l.push({ name: u[1], kind: "class", line: r + 1 });
    else if (u = /^\s*(?:pub(?:\([^)]*\))?\s+)?struct\s+([A-Za-z_][\w]*)/.exec(c))
      l.push({ name: u[1], kind: "struct", line: r + 1 });
    else if (u = /^\s*(?:export\s+)?interface\s+([A-Za-z_$][\w$]*)/.exec(c))
      l.push({ name: u[1], kind: "interface", line: r + 1 });
    else if (u = /^\s*(?:pub(?:\([^)]*\))?\s+|export\s+)?enum\s+([A-Za-z_][\w]*)/.exec(c))
      l.push({ name: u[1], kind: "enum", line: r + 1 });
    else if (u = /^\s*(?:async\s+)?def\s+([A-Za-z_][\w]*)/.exec(c))
      l.push({ name: u[1], kind: "fn", line: r + 1 });
    else if ((u = /^\s*(?:UCLASS|USTRUCT|UENUM)\b/.exec(c)) && r + 1 < o) {
      const d = /(?:class|struct|enum)\s+(?:[A-Z0-9_]+_API\s+)?([A-Za-z_][\w]*)/.exec(n[r + 1]);
      d && l.push({ name: d[1], kind: "class", line: r + 2 });
    }
  }
  return l;
}
let yn = null, Vb = 1;
const Tl = /* @__PURE__ */ new Map();
function Yb() {
  if (typeof Worker > "u")
    return null;
  if (!yn)
    try {
      yn = new Worker(new URL(
        /* @vite-ignore */
        "/assets/highlight.worker-Ju56g3NR.js",
        import.meta.url
      ), { type: "module" }), yn.onmessage = (e) => {
        const t = Tl.get(e.data.id);
        t && (Tl.delete(e.data.id), t.resolve(e.data.tokens));
      }, yn.onerror = () => {
        for (const [, e] of Tl)
          e.resolve([]);
        Tl.clear(), yn?.terminate(), yn = null;
      };
    } catch {
      yn = null;
    }
  return yn;
}
const Vh = /\b(async|await|break|case|class|const|continue|def|default|elif|else|enum|export|extern|false|fn|for|from|function|if|impl|import|in|interface|let|match|mod|mut|new|null|pub|return|self|static|struct|switch|trait|true|try|type|typedef|uint32_t|int32_t|unsigned|use|var|virtual|void|while|yield)\b/g;
function mc(e) {
  return e.map((t) => {
    if (!t)
      return [];
    if (t.length > 4e3)
      return [[0, t.length, 0]];
    const n = t.trimStart();
    if (n.startsWith("//") || n.startsWith("#") || n.startsWith("/*") || n.startsWith("*"))
      return [[0, t.length, 1]];
    const l = [];
    let a = 0;
    Vh.lastIndex = 0;
    let i;
    for (; (i = Vh.exec(t)) !== null; )
      i.index > a && l.push([a, i.index, 0]), l.push([i.index, i.index + i[0].length, 2]), a = i.index + i[0].length;
    return a < t.length && l.push([a, t.length, 0]), l;
  });
}
async function Xb(e, t) {
  if (t.length === 0)
    return [];
  if (e === "text")
    return t.map((l) => l.length > 0 ? [[0, l.length, 0]] : []);
  const n = Yb();
  return n ? new Promise((l) => {
    const a = Vb++, i = setTimeout(() => {
      Tl.delete(a) && l(mc(t));
    }, 6e3);
    Tl.set(a, {
      resolve: (o) => {
        clearTimeout(i), l(o.length === t.length ? o : mc(t));
      }
    }), n.postMessage({ id: a, lang: e, lines: t });
  }) : mc(t);
}
function jg() {
  yn && (yn.terminate(), yn = null);
  for (const [, e] of Tl)
    e.resolve([]);
  Tl.clear();
}
function Qb(e) {
  return typeof e == "object" ? e.key : e;
}
function Zb(e, t) {
  const n = e.length;
  return new Proxy(e, {
    get(l, a, i) {
      if (typeof a == "string") {
        const o = a.charCodeAt(0);
        if (o >= 48 && o <= 57) {
          const r = +a;
          if (Number.isInteger(r) && r >= 0 && r < n) {
            let c = l[r];
            if (typeof c != "object") {
              const u = t[r * 2];
              c = l[r] = {
                index: r,
                key: c,
                start: u,
                size: t[r * 2 + 1],
                end: u + t[r * 2 + 1],
                lane: 0
              };
            }
            return c;
          }
        }
        if (a === "length") return n;
      }
      return Reflect.get(l, a, i);
    }
  });
}
function Ca(e, t, n) {
  let l = n.initialDeps ?? [], a, i = !0;
  function o() {
    const r = e();
    return (r.length !== l.length || r.some((u, d) => l[d] !== u)) && (l = r, a = t(...r), n?.onChange && !(i && n.skipInitialOnChange) && n.onChange(a), i = !1), a;
  }
  return o.updateDeps = (r) => {
    l = r;
  }, o;
}
function Yh(e, t) {
  if (e === void 0)
    throw new Error("Unexpected undefined");
  return e;
}
const ea = (e, t) => Math.abs(e - t) < 1.01, Kb = (e, t, n) => {
  let l;
  return Object.assign(
    function(...a) {
      e.clearTimeout(l), l = e.setTimeout(() => t.apply(this, a), n);
    },
    {
      // The handle is closure-local, so a caller that has already
      // unsubscribed has no way to stop a queued call. Teardown paths use
      // this to drop the pending invocation instead of letting it land.
      cancel: () => {
        e.clearTimeout(l);
      }
    }
  );
};
function Fb({
  offset: e,
  isScrolling: t,
  elementMax: n,
  holdOffset: l,
  scrollOffset: a,
  pendingWrite: i,
  clampedMaxAtWrite: o,
  ownWriteAt: r
}) {
  var c;
  return t && i === null && e === a ? "spurious" : i !== null && Math.abs(e - i.target) < 1.5 ? "readBack" : i !== null && !i.smooth && n !== null && i.target > n + l + 0.5 && Math.abs(e - (n + l)) < 1.5 || i !== null && !i.smooth && ((c = i.lowMaxes) != null && c.some((u) => Math.abs(e - u) < 1.5)) ? "clampedReadBack" : o !== null && Math.abs(e - o) < 1.5 ? "clampedEcho" : !t && r !== null && Math.abs(e - r) < 1.5 ? "restEcho" : "external";
}
const Jb = (e) => e === "smooth" || e === "smoothFinishing";
function Ib({
  kind: e,
  offset: t,
  command: n,
  target: l
}) {
  let a;
  const i = () => a ?? (a = l());
  return e !== "spurious" && e !== "readBack" && // Our own write, clamped (`clampedReadBack`, #1310): the command is not
  // retired by it, and reconcile retargets below the new max.
  e !== "clampedReadBack" && n?.index != null && // Nothing has been written for a command waiting for the tail; these
  // are the fling's events.
  n.phase !== "queued" && // A non-smooth write lands at once, so any other scroll event is the
  // user's, even before reconcile saw the target reached (the target may
  // keep moving, or iOS ignored the write under a finger). A write the
  // browser clamped because the sizer hasn't grown yet reads back at the
  // max, which is also where the fresh target clamps, so the check below
  // keeps it reconciling (#1294). While a smooth scroll's animation may
  // still report, its events look like a user's, so it yields only once it
  // has landed.
  !Jb(n.phase) && !ea(t, n.lastTargetOffset) && !ea(t, i()) && // Our own write reported again at rest (`restEcho`): nothing else has
  // moved the element, but reconcile writes only a target that moved. Once
  // the target has moved since the command wrote it, reconcile lands the
  // command there (with `scrollend`, a correction's echo arrives before
  // reconcile has run on the measurements behind it); while it has not,
  // nothing will bring the element back, and the command ends here.
  (e !== "restEcho" || i() === n.lastTargetOffset) && // A compensation write's clamped echo (#1258) keeps the command. The
  // order is deliberate, not tidiness: this clause stays after `target()`
  // (and `clampedReadBack` before it) because `target()` can rebuild the
  // measurements, so it must run for exactly the events it always did.
  e !== "clampedEcho";
}
const Mu = 40;
function Wb(e) {
  const t = e[e.length - 1];
  if (t === void 0) return !1;
  let n = e.length - 2;
  for (; n >= 0 && t.t - e[n].t < Mu; ) n--;
  if (n < 0) return !1;
  const l = e[n];
  let a = n - 1;
  for (; a >= 0 && l.t - e[a].t < Mu; ) a--;
  if (a < 0) return !1;
  const i = e[a], o = (t.offset - l.offset) / (t.t - l.t), r = (l.offset - i.offset) / (l.t - i.t);
  return o * r >= 0 && Math.abs(o) >= 2 * Math.abs(r) && Math.abs(o) - Math.abs(r) >= 0.8;
}
function Pb(e) {
  const t = e[e.length - 1];
  if (t === void 0) return !1;
  let n = e.length - 2;
  for (; n >= 0 && t.t - e[n].t < Mu; ) n--;
  if (n < 0) return !1;
  const l = e[n];
  return Math.abs(t.offset - l.offset) / (t.t - l.t) >= 0.05;
}
let $i;
const nr = () => {
  if ($i !== void 0) return $i;
  if (typeof navigator > "u") return $i = !1;
  if (/iP(hone|od|ad)/.test(navigator.userAgent)) return $i = !0;
  const e = navigator.maxTouchPoints;
  return $i = navigator.platform === "MacIntel" && e !== void 0 && e > 0;
};
let pc;
const e2 = () => pc !== void 0 ? pc : pc = nr() && typeof CSS < "u" && typeof CSS.supports == "function" && CSS.supports("overflow-anchor: auto"), t2 = () => !nr() || e2();
let ao;
const n2 = () => {
  if (ao !== void 0) return ao;
  if (typeof navigator > "u") return ao = !1;
  const e = navigator.userAgent;
  return ao = /AppleWebKit/.test(e) && !/Chrome|Chromium|Android|jsdom|HappyDOM/.test(e);
}, Na = {
  capture: !0,
  passive: !0
};
class l2 {
  constructor(t) {
    this.host = t, this._touch = null, this.inMotion = () => this._touch !== null && this._touch.phase !== "lateFling", this.dragging = () => {
      var n;
      return ((n = this._touch) == null ? void 0 : n.phase) === "down" && this._touch.moved;
    }, this.tail = () => {
      var n;
      return ((n = this._touch) == null ? void 0 : n.phase) === "tail" ? this._touch.moved ? "fling" : "tap" : null;
    }, this.onScroll = ({
      isScrolling: n,
      ownReadBack: l,
      moved: a,
      external: i
    }) => {
      var o, r, c;
      return n && ((o = this._touch) == null ? void 0 : o.phase) === "tail" ? this._openTail(this._touch.moved || !l, !1) : ((r = this._touch) == null ? void 0 : r.phase) === "lateFling" && (this.host.now() > this._touch.until ? this._touch = null : i && n && a && this._openTail(!0, !1)), !l && n && a && ((c = this._touch) == null ? void 0 : c.phase) === "down" ? (this._touch.moved = !0, !0) : !1;
    }, this.touchStart = () => {
      this.end(), this._touch = { phase: "down", moved: !1 };
    }, this.touchEnd = () => {
      var n;
      const l = ((n = this._touch) == null ? void 0 : n.phase) === "down" && this._touch.moved;
      this.end(), this._openTail(l, l);
    }, this.end = () => {
      var n;
      const l = this.host.getWindow();
      ((n = this._touch) == null ? void 0 : n.phase) === "tail" && l != null && l.clearTimeout(this._touch.timerId), this._touch = null;
    }, this.listen = (n) => {
      const l = () => this.touchStart(), a = () => this.touchEnd();
      return n.addEventListener("touchstart", l, Na), n.addEventListener("touchend", a, Na), n.addEventListener("touchcancel", a, Na), () => {
        n.removeEventListener(
          "touchstart",
          l,
          Na
        ), n.removeEventListener("touchend", a, Na), n.removeEventListener(
          "touchcancel",
          a,
          Na
        ), this.end();
      };
    }, this._openTail = (n, l) => {
      const a = this.host.getWindow();
      if (a == null) return;
      this.end();
      const i = {
        phase: "tail",
        moved: n,
        awaitingFling: l,
        // Only fires while this tail is current: `end` clears it otherwise.
        timerId: a.setTimeout(() => {
          if (this.host.tailStillMoving()) {
            this._openTail(i.moved, i.awaitingFling);
            return;
          }
          this._touch = i.awaitingFling ? { phase: "lateFling", until: this.host.now() + 1e3 } : null, this.host.onTailClosed();
        }, 150)
      };
      this._touch = i;
    };
  }
  get touch() {
    return this._touch;
  }
}
const Xh = (e) => {
  const { clientWidth: t, clientHeight: n } = e;
  return { width: t, height: n };
}, wg = (e) => {
  const t = /* @__PURE__ */ new Set();
  return {
    schedule: (n) => {
      const l = e.requestAnimationFrame(() => {
        t.delete(l), n();
      });
      t.add(l);
    },
    cancel: () => {
      t.forEach((n) => e.cancelAnimationFrame(n)), t.clear();
    }
  };
}, a2 = (e) => e, i2 = (e) => {
  const t = e.overscan * Math.max(e.lanes ?? 1, 1), n = Math.max(e.startIndex - t, 0), a = Math.min(e.endIndex + t, e.count - 1) - n + 1, i = new Array(a);
  for (let o = 0; o < a; o++)
    i[o] = n + o;
  return i;
}, s2 = (e, t) => {
  const n = e.scrollElement;
  if (!n)
    return;
  const l = e.targetWindow;
  if (!l)
    return;
  const a = (r) => {
    const { width: c, height: u } = r;
    t({ width: Math.round(c), height: Math.round(u) });
  };
  if (a(Xh(n)), !l.ResizeObserver)
    return () => {
    };
  const i = wg(l), o = new l.ResizeObserver(() => {
    const r = () => {
      a(Xh(n));
    };
    e.options.useAnimationFrameWithResizeObserver ? i.schedule(r) : r();
  });
  return o.observe(n, { box: "content-box" }), () => {
    o.unobserve(n), i.cancel();
  };
}, Ru = {
  passive: !0
}, o2 = typeof window > "u" ? !0 : "onscrollend" in window, r2 = (e, t, n) => {
  const l = e.scrollElement;
  if (!l)
    return;
  const a = e.targetWindow;
  if (!a)
    return;
  const i = e.options.useScrollendEvent && o2;
  let o = 0;
  const r = i ? null : Kb(
    a,
    () => t(n(l), !1),
    e.options.isScrollingResetDelay
  ), c = (m) => () => {
    o = n(l), r?.(), t(o, m);
  }, u = c(!0), d = c(!1);
  return l.addEventListener("scroll", u, Ru), i && l.addEventListener("scrollend", d, Ru), () => {
    l.removeEventListener("scroll", u), i && l.removeEventListener("scrollend", d), r?.cancel();
  };
}, c2 = (e, t) => r2(e, t, (n) => {
  const { horizontal: l, isRtl: a } = e.options;
  return l ? n.scrollLeft * (a && -1 || 1) : n.scrollTop;
}), u2 = (e, t, n) => {
  if (n.options.useCachedMeasurements) {
    const l = n.indexFromElement(e), a = n.options.getItemKey(l);
    return n.itemSizeCache.get(a) ?? n.options.estimateSize(l);
  }
  if (t?.borderBoxSize) {
    const l = t.borderBoxSize[0];
    if (l)
      return Math.round(
        l[n.options.horizontal ? "inlineSize" : "blockSize"]
      );
  }
  if (!t) {
    const l = n.indexFromElement(e), a = n.options.getItemKey(l), i = n.itemSizeCache.get(a);
    if (i !== void 0)
      return i;
  }
  return e[n.options.horizontal ? "offsetWidth" : "offsetHeight"];
}, d2 = (e, {
  adjustments: t = 0,
  behavior: n
}, l) => {
  var a;
  const { scrollElement: i, options: o } = l, r = e + t, c = o.horizontal && o.isRtl && i !== null && "ownerDocument" in i;
  (a = i?.scrollTo) == null || a.call(i, {
    [o.horizontal ? "left" : "top"]: c ? -r : r,
    behavior: n
  });
}, f2 = d2, Qh = (e, t) => e === "smooth" ? t ? "smoothLanded" : "smooth" : "instant", Li = (e) => e?.phase === "smooth" || e?.phase === "smoothLanded";
function h2(e, t, n, l) {
  if (t === 0) return !1;
  const a = l(0), i = /* @__PURE__ */ new Set();
  let o = 0;
  for (; o < e; ) {
    const c = n(o);
    if (c === a) break;
    i.add(c), o++;
  }
  const r = e - o;
  if (r === 0 || r >= t) return !1;
  for (let c = 0; c < r; c++)
    if (l(c) !== n(o + c)) return !1;
  for (let c = r; c < t; c++)
    if (i.has(l(c))) return !1;
  return !0;
}
class m2 {
  constructor(t) {
    this.unsubs = [], this.scrollElement = null, this.targetWindow = null, this.isScrolling = !1, this.scrollState = null, this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache = /* @__PURE__ */ new Map(), this.elementKeys = /* @__PURE__ */ new WeakMap(), this.itemSizeCacheVersion = 0, this.builtMeasurementOptions = null, this.builtItemSizeCacheVersion = -1, this.pendingResizes = [], this.laneAssignments = /* @__PURE__ */ new Map(), this.pendingMin = null, this.prevLanes = void 0, this.lanesChangedFlag = !1, this.lanesSettling = !1, this.initialMeasurementsCacheApplied = !1, this.pendingScrollAnchor = null, this.scrollRect = null, this.scrollOffset = null, this.scrollDirection = null, this._holdOffset = 0, this._wheelTimer = null, this._edgeFlushFrame = null, this._reportedOverscroll = !1, this._trailing = 0, this._drawnListEnd = 1 / 0, this._iosGesture = new l2({
      getWindow: () => this.targetWindow,
      now: () => this.now(),
      // The end of a fling can move less than a pixel per scroll event, so
      // events can stop for 150ms while the fling is still running (seen on
      // an iPhone, 27.0.1). A command waiting for it would then be written
      // into the fling and overridden. The element having moved since the
      // last event means it has not ended: wait again. Not while our own
      // write has yet to report: that moved it.
      tailStillMoving: () => {
        const n = this.scrollState;
        if (n?.phase !== "queued" || this.pendingWrite !== null)
          return !1;
        const l = this._readElementOffset();
        return l === null || this._lastElementOffset === null || Math.abs(l - this._lastElementOffset) < 1 ? !1 : (this._lastElementOffset = l, n.samples = [...n.samples ?? [], { t: this.now(), offset: l }], !0);
      },
      onTailClosed: () => {
        const n = this.scrollState;
        n?.phase === "queued" && Pb(n.samples ?? []) && (this.scrollState = null), this._flushHoldIfReady(!0), this._writeAwaitingCommand(), this._retryClampedAdjustment();
      }
    }), this._lastElementOffset = null, this.pendingWrite = null, this._ownWriteAt = null, this._clampedAdjustment = null, this.elementsCache = /* @__PURE__ */ new Map(), this._resizeBatch = null, this._dropQueued = !1, this.now = () => {
      var n, l, a;
      return ((a = (l = (n = this.targetWindow) == null ? void 0 : n.performance) == null ? void 0 : l.now) == null ? void 0 : a.call(l)) ?? Date.now();
    }, this.observer = /* @__PURE__ */ (() => {
      let n = null, l = null, a = !1, i = !1;
      const o = /* @__PURE__ */ new Set(), r = () => {
        if (n)
          return n;
        const u = this.targetWindow;
        if (!u || !u.ResizeObserver)
          return null;
        const d = l = wg(u);
        return n = new u.ResizeObserver((m) => {
          const h = () => {
            const f = { sync: !1 };
            this._resizeBatch = f;
            try {
              m.forEach(c);
            } finally {
              this._resizeBatch = null, f.notify && (this.notify(f.sync), this._noteClampMax(), this._flushHoldIfReady(!0), this._retryClampedAdjustment(), this.measureElement(null));
            }
          };
          if (this.options.useAnimationFrameWithResizeObserver)
            d.schedule(h);
          else {
            a = !0;
            try {
              h();
            } finally {
              a = !1;
            }
          }
        });
      }, c = (u) => {
        const d = u.target, m = this.indexFromElement(d);
        if (!d.isConnected) {
          this.observer.unobserve(d);
          for (const [h, f] of this.elementsCache)
            if (f === d) {
              this.elementsCache.delete(h);
              break;
            }
          return;
        }
        this.isIndexInRange(m) && this.shouldMeasureDuringScroll(m) && this.resizeItem(m, this.options.measureElement(d, u, this));
      };
      return {
        disconnect: () => {
          var u;
          (u = r()) == null || u.disconnect(), l?.cancel(), o.clear(), i = !1, n = null, l = null;
        },
        observe: (u) => {
          const d = r();
          if (d) {
            if (!a) {
              d.observe(u, { box: "border-box" });
              return;
            }
            o.add(u), i || (i = !0, l?.schedule(() => {
              i = !1, o.forEach((m) => {
                m.isConnected && n?.observe(m, { box: "border-box" });
              }), o.clear();
            }));
          }
        },
        unobserve: (u) => {
          var d;
          o.delete(u), (d = r()) == null || d.unobserve(u);
        },
        isDelivering: () => a,
        asDelivery: (u) => {
          const d = a;
          a = !0;
          try {
            u();
          } finally {
            a = d;
          }
        }
      };
    })(), this.range = null, this.setOptions = (n) => {
      var l;
      const a = {
        debug: !1,
        initialOffset: 0,
        overscan: 1,
        paddingStart: 0,
        paddingEnd: 0,
        scrollPaddingStart: 0,
        scrollPaddingEnd: 0,
        horizontal: !1,
        getItemKey: a2,
        rangeExtractor: i2,
        onChange: () => {
        },
        measureElement: u2,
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
      for (const d in n) {
        const m = n[d];
        m !== void 0 && (a[d] = m);
      }
      const i = this.options;
      let o = null, r = null, c = !1;
      if (i !== void 0 && i.enabled && a.enabled && a.anchorTo === "end" && this.scrollElement !== null) {
        const d = i.count, m = a.count, h = this.getMeasurements(), f = ((l = this._singleLaneMeasurements) == null ? void 0 : l.items) ?? h, g = (x) => Qb(f[x]), S = d > 0 ? g(0) : null, z = d > 0 ? g(d - 1) : null;
        if (m !== d || d > 0 && m > 0 && (a.getItemKey(0) !== S || a.getItemKey(m - 1) !== z)) {
          c = !0;
          const x = d > 0 ? this.getVirtualItemForOffset(this.getScrollOffset()) ?? h[0] : null;
          x && (o = [x.key, this.getScrollOffset() - x.start]);
          const b = a.followOnAppend === !0 ? "auto" : a.followOnAppend || null;
          b && m > 0 && this.isAtEnd(i.scrollEndThreshold) && (d === 0 || a.getItemKey(m - 1) !== z) && (m > d || h2(
            d,
            m,
            g,
            a.getItemKey
          )) && (r = b);
        }
      }
      this.options = a, c && (this.pendingMin = 0, this.itemSizeCacheVersion++);
      let u = null;
      if (o && this.scrollOffset !== null && !this._awaitingCommandReadBack()) {
        const [d, m] = o, h = this.getMeasurements(), { count: f, getItemKey: g } = this.options;
        let S = 0;
        for (; S < f && g(S) !== d; )
          S++;
        if (S < f) {
          const z = h[S];
          if (z) {
            const y = Math.max(0, z.start + m);
            !r && y !== this.scrollOffset && (u = y - this.scrollOffset, this.scrollOffset = y);
          }
        }
      }
      r ? this.pendingScrollAnchor = { kind: "follow", behavior: r } : u !== null && (this._canWriteScroll() ? this.pendingScrollAnchor = { kind: "anchor", delta: u } : (this._holdOffset += u, this._followAnchor(u)));
    }, this.notify = (n) => {
      var l, a;
      (a = (l = this.options).onChange) == null || a.call(l, this, n);
    }, this.maybeNotify = Ca(
      () => (this.calculateRange(), [
        this.isScrolling,
        this.range ? this.range.startIndex : null,
        this.range ? this.range.endIndex : null
      ]),
      (n) => {
        this.notify(n);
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
      var n;
      this.unsubs.filter(Boolean).forEach((l) => l()), this.unsubs = [], this.observer.disconnect(), this.rafId != null && this.targetWindow && (this.targetWindow.cancelAnimationFrame(this.rafId), this.rafId = null), this.scrollState = null, (n = this._momentumStop) == null || n.restore(), this._momentumStop = null, this.isScrolling = !1, this.scrollDirection = null, this._holdOffset = 0, this.targetWindow && (this._wheelTimer !== null && this.targetWindow.clearTimeout(this._wheelTimer), this._edgeFlushFrame !== null && this.targetWindow.cancelAnimationFrame(this._edgeFlushFrame)), this._wheelTimer = null, this._edgeFlushFrame = null, this._reportedOverscroll = !1, this._trailing = 0, this._clampedAdjustment = null, this.pendingWrite = null, this._ownWriteAt = null, this.scrollElement = null, this.targetWindow = null;
    }, this._didMount = () => () => {
      this.cleanup();
    }, this._willUpdate = () => {
      var n;
      const l = this.options.enabled ? this.options.getScrollElement() : null;
      if (this.scrollElement !== l) {
        if (this.cleanup(), !l) {
          this.maybeNotify();
          return;
        }
        this.scrollElement = l, this.scrollElement && "ownerDocument" in this.scrollElement ? this.targetWindow = this.scrollElement.ownerDocument.defaultView : this.targetWindow = ((n = this.scrollElement) == null ? void 0 : n.window) ?? null, this.elementsCache.forEach((o) => {
          this.observer.observe(o);
        });
        let i = !1;
        if (this.unsubs.push(
          this.options.observeElementRect(this, (o) => {
            this.scrollRect = o, this.maybeNotify(), i && this.measureElement(null);
          })
        ), i = !0, this.unsubs.push(
          this.options.observeElementOffset(this, (o, r) => {
            var c, u, d, m;
            const h = r ? this._elementMaxScrollOffset() : null;
            this._readTrailing(h);
            const f = this._reportedOverscroll;
            this._reportedOverscroll = o < 0 || h !== null && o > h + 1;
            const g = o;
            this._lastElementOffset = g, o = this._toLayoutOffset(o);
            const S = this._classifyScrollEvent(
              o,
              r,
              h
            );
            if (S === "spurious") return;
            S === "readBack" ? o = this.pendingWrite.target : S === "clampedReadBack" && ((c = this.scrollState) == null ? void 0 : c.index) != null && // Not `elementMax`: an adapter can report the read-back at rest.
            o < this.getMaxScrollOffset() - 1.5 ? this.scrollState.lastTargetOffset = o : Ib({
              kind: S,
              offset: o,
              command: this.scrollState,
              target: () => this.getScrollStateTarget(this.scrollState)
            }) && (this.scrollState = null), this.pendingWrite = null, S === "readBack" || S === "clampedReadBack" || S === "clampedEcho" ? this._ownWriteAt = o : S !== "restEcho" && (this._ownWriteAt = null), this._clampedAdjustment !== null && Math.abs(o - this._clampedAdjustment.maxAtWrite) >= 1.5 && (this._clampedAdjustment = null);
            const z = this.getScrollOffset(), y = this.scrollDirection;
            this.scrollDirection = r ? z === o ? this.scrollDirection : z < o ? "forward" : "backward" : null, this.scrollOffset = o, this.isScrolling = r;
            const p = this.scrollState;
            if (p?.phase === "queued" && S === "external" && r)
              if (f || this._reportedOverscroll)
                p.samples = [];
              else {
                const x = this.now();
                p.samples = [
                  ...(p.samples ?? []).filter(
                    (b) => x - b.t <= 200
                  ),
                  { t: x, offset: g }
                ], (y !== null && this.scrollDirection !== y || Wb(p.samples)) && (this.scrollState = null);
              }
            this._iosGesture.onScroll({
              isScrolling: r,
              ownReadBack: S === "readBack",
              moved: o !== z,
              // Neither our write's read-back nor a frame of our smooth
              // animation: the user or a fling moved it.
              external: S === "external" && ((u = this.scrollState) == null ? void 0 : u.phase) !== "smooth" && ((d = this.scrollState) == null ? void 0 : d.phase) !== "smoothFinishing"
            }) && // The user scrolls: a command still waiting for the tail is
            // theirs to override, like a written one would be.
            ((m = this.scrollState) == null ? void 0 : m.phase) === "queued" && (this.scrollState = null), this._flushHoldIfReady(!0), this._flushHoldAtTop(), this.scrollState && this.scheduleScrollReconcile(), this.maybeNotify();
          })
        ), "addEventListener" in this.scrollElement) {
          const o = this.scrollElement;
          if (this.unsubs.push(this._iosGesture.listen(o)), n2()) {
            const r = () => {
              const c = this.targetWindow;
              c !== null && (this._wheelTimer !== null && c.clearTimeout(this._wheelTimer), this._wheelTimer = c.setTimeout(() => {
                this._wheelTimer = null, this._flushHoldIfReady(!0), this._retryClampedAdjustment();
              }, 150), this._flushHoldAtTop());
            };
            o.addEventListener("wheel", r, Ru), this.unsubs.push(() => o.removeEventListener("wheel", r));
          }
        }
        this._scrollToOffset(this.getScrollOffset()), this._readTrailing(this._elementMaxScrollOffset()), this.maybeNotify();
      }
      this._noteClampMax();
      const a = this.pendingScrollAnchor;
      this.pendingScrollAnchor = null, a && this.scrollElement && this.options.enabled && (a.kind === "anchor" ? this._canWriteScroll() ? Li(this.scrollState) && !this._landedBeforeAnchor(this.scrollState, a.delta) || (this._followAnchor(a.delta), this._scrollToOffset(this.getScrollOffset())) : (this._holdOffset += a.delta, this._followAnchor(a.delta), this.notify(!1)) : this.scrollToEnd({ behavior: a.behavior })), this._flushHoldIfReady(!1), this._retryClampedAdjustment();
    }, this._classifyScrollEvent = (n, l, a) => {
      var i;
      return Fb({
        offset: n,
        isScrolling: l,
        elementMax: a,
        holdOffset: this._holdOffset,
        scrollOffset: this.scrollOffset,
        pendingWrite: this.pendingWrite,
        clampedMaxAtWrite: ((i = this._clampedAdjustment) == null ? void 0 : i.maxAtWrite) ?? null,
        ownWriteAt: this._ownWriteAt
      });
    }, this._retryClampedAdjustment = () => {
      if (this._clampedAdjustment === null || !this.scrollElement || !this.options.enabled || !this._canWriteScroll())
        return;
      const { target: n, maxAtWrite: l } = this._clampedAdjustment, a = this.getMaxScrollOffset();
      a > l + 0.5 && (this._clampedAdjustment = n > a + 0.5 ? { target: n, maxAtWrite: a } : null, this._scrollToOffset(n));
    }, this._writeAwaitingCommand = () => {
      const n = this.scrollState;
      if (n === null || n.phase !== "queued") return;
      const { behavior: l } = n;
      this.getMeasurements();
      const a = this.getScrollStateTarget(n);
      n.lastTargetOffset = a, this._clampedAdjustment = null, n.phase = Qh(
        l,
        n.index != null && ea(a, this.getScrollOffset())
      ), this._scrollToOffset(a, { behavior: l }), this.scheduleScrollReconcile();
    }, this._readElementOffset = () => {
      const n = this.scrollElement;
      if (n == null) return null;
      const { horizontal: l, isRtl: a } = this.options;
      return typeof n.scrollTop == "number" ? l ? n.scrollLeft * (a && -1 || 1) : n.scrollTop : typeof n.scrollY == "number" ? l ? n.scrollX : n.scrollY : null;
    }, this._canWriteScroll = () => !(nr() && this._iosGesture.inMotion()) && !this._reportedOverscroll && this._wheelTimer === null, this._holdAtTop = () => {
      if (this._holdOffset === 0) return !1;
      const n = this._readElementOffset();
      return n !== null && Math.min(n, n + this._holdOffset) < this.options.scrollMargin + 1;
    }, this._flushHoldAtTop = () => {
      const n = this.targetWindow;
      n === null || this._wheelTimer === null || this._edgeFlushFrame !== null || !this._holdAtTop() || (this._edgeFlushFrame = n.requestAnimationFrame(() => {
        this._edgeFlushFrame = n.requestAnimationFrame(() => {
          this._edgeFlushFrame = null, !(this._wheelTimer === null || !this._holdAtTop()) && (n.clearTimeout(this._wheelTimer), this._wheelTimer = null, this._flushHoldIfReady(!0), this._retryClampedAdjustment());
        });
      }));
    }, this._flushHoldIfReady = (n) => {
      var l;
      if (this._holdOffset === 0 || !this.scrollElement || !this.options.enabled || !this._canWriteScroll() || ((l = this.scrollState) == null ? void 0 : l.phase) === "smooth") return;
      this._holdOffset = 0, this.scrollOffset !== null && this.scrollOffset < 0 && (this.scrollOffset = 0), this.notify(n);
      const a = this.getCommandWrittenOffset() ?? this.getScrollOffset();
      this._clampedAdjustment = this._clampedBy(a), this._scrollToOffset(a);
    }, this.rafId = null, this.getSize = () => this.options.enabled ? (this.scrollRect = this.scrollRect ?? this.options.initialRect, this.scrollRect[this.options.horizontal ? "width" : "height"]) : (this.scrollRect = null, 0), this.getScrollOffset = () => this.options.enabled ? (this.scrollOffset = this.scrollOffset ?? (typeof this.options.initialOffset == "function" ? this.options.initialOffset(this) : this.options.initialOffset), this.scrollOffset) : (this.scrollOffset = null, 0), this.getMeasurementOptions = Ca(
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
      (n, l, a, i, o, r, c, u) => (this.prevLanes !== void 0 && this.prevLanes !== r && (this.lanesChangedFlag = !0), this.prevLanes = r, this.pendingMin = null, {
        count: n,
        paddingStart: l,
        scrollMargin: a,
        getItemKey: i,
        enabled: o,
        lanes: r,
        laneAssignmentMode: c,
        gap: u
      }),
      {
        key: !1
      }
    ), this.isIndexInRange = (n) => n >= 0 && n < this.options.count, this.getMeasurements = Ca(
      () => [this.getMeasurementOptions(), this.itemSizeCacheVersion],
      (n, l) => {
        var a;
        const {
          count: i,
          paddingStart: o,
          scrollMargin: r,
          getItemKey: c,
          enabled: u,
          lanes: d,
          laneAssignmentMode: m,
          gap: h
        } = n;
        this.builtMeasurementOptions = n, this.builtItemSizeCacheVersion = l, this.pendingResizes = [];
        const f = this.itemSizeCache;
        if (!u)
          return this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.initialMeasurementsCacheApplied = !1, [];
        if (this.laneAssignments.size > i)
          for (const x of this.laneAssignments.keys())
            x >= i && this.laneAssignments.delete(x);
        this.lanesChangedFlag && (this.lanesChangedFlag = !1, this.lanesSettling = !0, this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.pendingMin = null), !this.initialMeasurementsCacheApplied && this.measurementsCache.length === 0 && !this.lanesSettling && (this.initialMeasurementsCacheApplied = !0, this.measurementsCache = this.options.initialMeasurementsCache, this.measurementsCache.forEach((x) => {
          this.itemSizeCache.set(x.key, x.size);
        }));
        const g = this.lanesSettling ? 0 : this.pendingMin ?? 0;
        if (this.pendingMin = null, this.lanesSettling && this.measurementsCache.length === i && (this.lanesSettling = !1), d === 1) {
          const x = i * 2;
          let b = (a = this._singleLaneMeasurements) == null ? void 0 : a.flat;
          if (!b || b.length < x) {
            const _ = new Float64Array(x);
            b && g > 0 && _.set(b.subarray(0, g * 2)), b = _;
          }
          const w = g === 0 ? new Array(i) : this._singleLaneMeasurements.items.slice();
          let T;
          if (g === 0)
            T = o + r;
          else {
            const _ = g - 1;
            T = b[_ * 2] + b[_ * 2 + 1] + h;
          }
          for (let _ = g; _ < i; _++) {
            const R = c(_);
            w[_] = R;
            const H = f.get(R), D = typeof H == "number" ? H : this.options.estimateSize(_);
            b[_ * 2] = T, b[_ * 2 + 1] = D, T += D + h;
          }
          this._singleLaneMeasurements = { flat: b, items: w };
          const N = Zb(w, b);
          return this.measurementsCache = N, N;
        }
        const S = this.measurementsCache.slice(0, g), z = new Array(d).fill(
          void 0
        ), y = new Float64Array(d);
        let p = 0;
        for (let x = 0; x < g; x++) {
          const b = S[x];
          b && (z[b.lane] === void 0 && p++, z[b.lane] = x, y[b.lane] = b.end);
        }
        for (let x = g; x < i; x++) {
          const b = c(x), w = this.laneAssignments.get(x);
          let T, N;
          const _ = m === "estimate" || f.has(b);
          if (w !== void 0 && this.options.lanes > 1) {
            T = w;
            const ee = z[T], X = ee !== void 0 ? S[ee] : void 0;
            N = X ? X.end + h : o + r;
          } else if (p === d) {
            let ee = 0, X = y[0], re = z[0];
            for (let M = 1; M < d; M++) {
              const C = y[M];
              (C < X || C === X && z[M] < re) && (ee = M, X = C, re = z[M]);
            }
            T = ee, N = X + h, _ && this.laneAssignments.set(x, T);
          } else
            T = x % this.options.lanes, N = o + r, _ && this.laneAssignments.set(x, T);
          const R = f.get(b), H = typeof R == "number" ? R : this.options.estimateSize(x), D = N + H;
          S[x] = {
            index: x,
            start: N,
            size: H,
            end: D,
            key: b,
            lane: T
          }, z[T] === void 0 && p++, z[T] = x, y[T] = D;
        }
        return this.measurementsCache = S, S;
      },
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.calculateRange = Ca(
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
      (n, l, a, i, o, r) => {
        if (n.length === 0 || l === 0)
          return this.range = null, null;
        const c = Math.max(o + r - l, 0);
        return this.range = g2(
          n,
          l,
          Math.min(a, c),
          i,
          // Pass the typed array so binary search + forward-walk can read
          // start/end directly from Float64Array, skipping the Proxy traps.
          i === 1 && this._singleLaneMeasurements !== null ? this._singleLaneMeasurements.flat : null
        ), this.range;
      },
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.getVirtualIndexes = Ca(
      () => {
        let n = null, l = null;
        const a = this.calculateRange();
        return a && (n = a.startIndex, l = a.endIndex), this.maybeNotify.updateDeps([this.isScrolling, n, l]), [
          this.options.rangeExtractor,
          this.options.overscan,
          this.options.count,
          n,
          l,
          this.options.lanes
        ];
      },
      (n, l, a, i, o, r) => i === null || o === null ? [] : n({
        startIndex: i,
        endIndex: o,
        overscan: l,
        count: a,
        lanes: r
      }),
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.indexFromElement = (n) => {
      const l = this.options.indexAttribute, a = n.getAttribute(l);
      return a ? parseInt(a, 10) : (console.warn(
        `Missing attribute name '${l}={index}' on measured element.`
      ), -1);
    }, this.shouldMeasureDuringScroll = (n) => {
      var l;
      if (!Li(this.scrollState))
        return !0;
      const a = this.scrollState.index ?? ((l = this.getVirtualItemForOffset(this.scrollState.lastTargetOffset)) == null ? void 0 : l.index);
      if (a !== void 0 && this.range) {
        const i = Math.max(
          this.options.overscan,
          Math.ceil((this.range.endIndex - this.range.startIndex) / 2)
        ), o = Math.max(0, a - i), r = Math.min(
          this.options.count - 1,
          a + i
        );
        return n >= o && n <= r;
      }
      return !0;
    }, this.dropDisconnected = () => {
      this.elementsCache.forEach((n, l) => {
        n.isConnected || (this.observer.unobserve(n), this.elementsCache.delete(l));
      });
    }, this.measureElement = (n) => {
      if (!n) {
        this.dropDisconnected(), this._dropQueued || (this._dropQueued = !0, queueMicrotask(() => {
          this._dropQueued = !1, this.dropDisconnected();
        }));
        return;
      }
      if (!n.isConnected && !n.getAttribute(this.options.indexAttribute)) {
        const o = this.observer.isDelivering();
        queueMicrotask(() => {
          n.getAttribute(this.options.indexAttribute) ? o ? this.observer.asDelivery(() => this.measureElement(n)) : this.measureElement(n) : this.indexFromElement(n);
        });
        return;
      }
      const l = this.indexFromElement(n);
      if (!this.isIndexInRange(l)) return;
      const a = this.options.getItemKey(l), i = this.elementsCache.get(a);
      if (i !== n) {
        i && this.observer.unobserve(i);
        const o = this.elementKeys.get(n);
        o !== void 0 && this.elementsCache.get(o) === n && (this.elementsCache.delete(o), this.observer.unobserve(n)), this.observer.observe(n), this.elementsCache.set(a, n), this.elementKeys.set(n, a);
      }
      n.isConnected && (!this.isScrolling || this.scrollState) && this.shouldMeasureDuringScroll(l) && this.resizeItem(l, this.options.measureElement(n, void 0, this));
    }, this.onlyPendingResizesSinceBuild = () => this.itemSizeCacheVersion === this.builtItemSizeCacheVersion + this.pendingResizes.length, this.canShiftFromPendingResizes = () => this.options.lanes === 1 && this._singleLaneMeasurements !== null && this.shouldAdjustScrollPositionOnItemSizeChange === void 0 && !this.lanesChangedFlag && !this.lanesSettling && this.getMeasurementOptions() === this.builtMeasurementOptions && this.onlyPendingResizesSinceBuild(), this.resizeItem = (n, l) => {
      var a, i, o;
      if (!this.isIndexInRange(n)) return;
      (this.getMeasurementOptions() !== this.builtMeasurementOptions || !this.onlyPendingResizesSinceBuild()) && this.getMeasurements();
      let r = 0;
      if ((a = this._resizeBatch) != null && a.sync)
        if (this.canShiftFromPendingResizes())
          for (const g of this.pendingResizes)
            g.index < n && (r += g.delta);
        else
          this.getMeasurements();
      let c, u, d;
      const m = (i = this._singleLaneMeasurements) == null ? void 0 : i.flat;
      if (this.options.lanes === 1 && m != null)
        d = this.options.getItemKey(n), u = m[n * 2] + r, c = m[n * 2 + 1];
      else {
        const g = this.measurementsCache[n];
        if (!g) return;
        d = g.key, u = g.start, c = g.size;
      }
      const h = this.itemSizeCache.get(d) ?? c, f = l - h;
      if (f !== 0) {
        const g = this.options.anchorTo === "end" && !Li(this.scrollState) && this.getVirtualDistanceFromEnd() <= this.options.scrollEndThreshold, S = g ? this._getLayoutTotalSize() : 0, z = this.getScrollOffset(), p = !this.itemSizeCache.has(d) ? (
          // First measurement: compensate any item whose top sits above the
          // fold — the estimate→actual delta must be corrected regardless of
          // scroll direction, since the whole estimated block was above it.
          u < z
        ) : (
          // Re-measurement: only compensate an item that is ENTIRELY above the
          // fold. An item that merely *spans* the fold (top above, bottom
          // below — e.g. a streaming chat message growing at its bottom)
          // changes size *below* the anchor point, so shifting scrollTop by the
          // delta would drag the viewport downward on every growth (#1218).
          // Also skip during backward scroll to avoid the "items jump while
          // scrolling up" cascade.
          u + h <= z && this.scrollDirection !== "backward"
        ), x = !Li(this.scrollState) && (this.shouldAdjustScrollPositionOnItemSizeChange !== void 0 ? this.shouldAdjustScrollPositionOnItemSizeChange(
          // The callback expects a VirtualItem; build one lazily only
          // when the consumer actually supplied a custom predicate.
          this.measurementsCache[n] ?? {
            index: n,
            key: d,
            start: u,
            size: c,
            end: u + c,
            lane: 0
          },
          f,
          this
        ) : p);
        (this.pendingMin === null || n < this.pendingMin) && (this.pendingMin = n), this.itemSizeCache.set(d, l), this.itemSizeCacheVersion++, this.pendingResizes.push({ index: n, delta: f });
        let b = !1;
        if (this._awaitingCommandReadBack() || (g ? b = this.applyScrollAdjustment(
          this._getLayoutTotalSize() - S
        ) : x && (b = this.applyScrollAdjustment(f))), this._resizeBatch) {
          this._resizeBatch.notify = !0, (o = this._resizeBatch).sync || (o.sync = b);
          return;
        }
        this.notify(b), this._noteClampMax(), this._flushHoldIfReady(!0), this._retryClampedAdjustment();
      } else if (this.options.lanes > 1 && !this.options.useCachedMeasurements && !this.laneAssignments.has(n)) {
        const g = this.getMeasurements()[n];
        g && this.laneAssignments.set(n, g.lane);
      }
    }, this.getVirtualItems = Ca(
      () => [this.getVirtualIndexes(), this.getMeasurements(), this._holdOffset],
      (n, l, a) => {
        const i = [];
        for (let o = 0, r = n.length; o < r; o++) {
          const c = n[o], u = l[c];
          i.push(
            a === 0 ? u : {
              ...u,
              start: u.start - a,
              end: u.end - a
            }
          );
        }
        return i;
      },
      {
        key: !1,
        debug: () => this.options.debug
      }
    ), this.getVirtualItemForOffset = (n) => {
      var l;
      const a = this.getMeasurements();
      if (a.length === 0)
        return;
      const i = (l = this._singleLaneMeasurements) == null ? void 0 : l.flat, o = this.options.lanes === 1 && i != null, r = _g(
        0,
        a.length - 1,
        o ? (c) => i[c * 2] : (c) => Yh(a[c]).start,
        n
      );
      return Yh(a[r]);
    }, this._noteClampMax = () => {
      if (!this._awaitingCommandReadBack()) return;
      const n = this._elementMaxScrollOffset();
      if (n === null) return;
      const l = this.pendingWrite, a = Math.max(n, 0) + this._holdOffset;
      if (a >= l.target) return;
      const i = l.lowMaxes ?? (l.lowMaxes = []);
      i[i.length - 1] !== a && i.push(a);
    }, this.getMaxScrollOffset = () => (this._elementMaxScrollOffset() ?? 0) + this._holdOffset, this._toLayoutOffset = (n) => {
      var l;
      let a = n + this._holdOffset;
      return ((l = this.pendingScrollAnchor) == null ? void 0 : l.kind) === "anchor" && (a += this.pendingScrollAnchor.delta), a;
    }, this._readTrailing = (n) => {
      if (n === null) return;
      const l = n + this.getSize() - this._drawnListEnd;
      this._trailing = l > 0 ? l : 0;
    }, this._elementMaxScrollOffset = () => {
      const n = this.scrollElement;
      if (n === null) return null;
      if ("scrollHeight" in n)
        return this.options.horizontal ? n.scrollWidth - n.clientWidth : n.scrollHeight - n.clientHeight;
      if ("document" in n) {
        const l = n.document.documentElement;
        return this.options.horizontal ? l.scrollWidth - n.innerWidth : l.scrollHeight - n.innerHeight;
      }
      return null;
    }, this._momentumStop = null, this._stopMomentum = (n) => {
      const l = this.scrollElement, a = this.targetWindow;
      if (l === null || a === null) return;
      const i = "document" in l ? l.document.scrollingElement : l;
      if (!i?.style) return;
      if (this._momentumStop) {
        this._momentumStop.done = n;
        return;
      }
      const { style: o } = i, r = this.options.horizontal ? "overflow-x" : "overflow-y", c = o.getPropertyValue(r), u = o.getPropertyPriority(r), d = () => this.options.horizontal ? i.clientHeight : i.clientWidth, m = d();
      if (o.setProperty(r, "hidden", "important"), d() !== m) {
        o.setProperty(r, c, u);
        return;
      }
      const h = {
        // False when the app replaced the hidden value: the fling may not
        // have stopped.
        restore: () => o.getPropertyValue(r) !== "hidden" || o.getPropertyPriority(r) !== "important" ? !1 : (o.setProperty(r, c, u), !0),
        done: n
      };
      this._momentumStop = h, a.requestAnimationFrame(
        () => a.requestAnimationFrame(() => {
          this._momentumStop === h && (this._momentumStop = null, h.restore() && h.done());
        })
      );
    }, this._clampedBy = (n) => {
      const l = this._elementMaxScrollOffset();
      if (l === null) return null;
      const a = l + this._holdOffset;
      return n > a + 0.5 ? { target: n, maxAtWrite: a } : null;
    }, this.getVirtualDistanceFromEnd = () => Math.max(
      this._getLayoutTotalSize() + this.options.scrollMargin - this.getSize() - this.getScrollOffset(),
      0
    ), this.getDistanceFromEnd = () => Math.max(this.getMaxScrollOffset() - this.getScrollOffset(), 0), this.isAtEnd = (n = this.options.scrollEndThreshold) => this.getDistanceFromEnd() <= n, this.getOffsetForAlignment = (n, l, a = 0) => {
      if (!this.scrollElement) return 0;
      const i = this.getSize(), o = this.getScrollOffset();
      l === "auto" && (l = n >= o + i ? "end" : "start"), l === "center" ? n += (a - i) / 2 : l === "end" && (n -= i);
      const r = this.getMaxScrollOffset();
      return Math.max(Math.min(r, n), 0);
    }, this.getOffsetForIndex = (n, l = "auto") => {
      n = Math.max(0, Math.min(n, this.options.count - 1));
      const a = this.getSize(), i = this.getScrollOffset(), o = this.getMeasurements()[n];
      if (!o) return;
      if (l === "auto")
        if (o.end >= i + a - this.options.scrollPaddingEnd)
          l = "end";
        else if (o.start <= i + this.options.scrollPaddingStart)
          l = "start";
        else
          return [i, l];
      if (l === "end" && n === this.options.count - 1) {
        const c = this.getMaxScrollOffset(), u = c - this.options.paddingEnd + this.options.scrollPaddingEnd;
        return [Math.max(Math.min(u, c), 0), l];
      }
      const r = l === "end" ? o.end + this.options.scrollPaddingEnd : o.start - this.options.scrollPaddingStart;
      return [
        this.getOffsetForAlignment(r, l, o.size),
        l
      ];
    }, this.scrollToOffset = (n, { align: l = "start", behavior: a = "auto" } = {}) => {
      this._startScroll(
        { index: null, align: l },
        this.getOffsetForAlignment(n, l),
        a,
        "absolute"
      );
    }, this.scrollToIndex = (n, {
      align: l = "auto",
      behavior: a = "auto"
    } = {}) => {
      n = Math.max(0, Math.min(n, this.options.count - 1));
      const i = this.getOffsetForIndex(n, l);
      if (!i) return;
      const [o, r] = i;
      this._startScroll({ index: n, align: r }, o, a, "absolute");
    }, this.scrollBy = (n, { behavior: l = "auto" } = {}) => {
      const a = this.getOffsetForAlignment(
        (this.getCommandWrittenOffset() ?? this.getScrollOffset()) + n,
        "start"
      );
      this._startScroll(
        { index: null, align: "start" },
        a,
        l,
        "relative"
      );
    }, this.scrollToEnd = ({ behavior: n = "auto" } = {}) => {
      if (this.options.count > 0) {
        this._startScroll(
          { index: this.options.count - 1, align: "end", toEnd: !0 },
          Math.max(this.getMaxScrollOffset(), 0),
          n,
          "absolute"
        );
        return;
      }
      this.scrollToOffset(Math.max(this.getTotalSize() - this.getSize(), 0), {
        behavior: n
      });
    }, this.cancelScroll = () => {
      this.rafId != null && this.targetWindow && (this.targetWindow.cancelAnimationFrame(this.rafId), this.rafId = null), this.scrollState = null;
    }, this.getTotalSize = () => {
      const n = Math.max(this._getLayoutTotalSize() - this._holdOffset, 0);
      return this._drawnListEnd = n + this.options.scrollMargin, n;
    }, this._getLayoutTotalSize = () => {
      var n, l;
      const a = this.getMeasurements();
      let i;
      if (a.length === 0)
        i = this.options.scrollMargin + this.options.paddingStart;
      else if (this.options.lanes === 1) {
        const o = a.length - 1, r = (n = this._singleLaneMeasurements) == null ? void 0 : n.flat;
        r != null ? i = r[o * 2] + r[o * 2 + 1] : i = ((l = a[o]) == null ? void 0 : l.end) ?? 0;
      } else {
        const o = Array(this.options.lanes).fill(null);
        let r = a.length - 1;
        for (; r >= 0 && o.some((c) => c === null); ) {
          const c = a[r];
          o[c.lane] === null && (o[c.lane] = c.end), r--;
        }
        i = Math.max(...o.filter((c) => c !== null));
      }
      return Math.max(
        i - this.options.scrollMargin + this.options.paddingEnd,
        0
      );
    }, this.takeSnapshot = () => {
      const n = [];
      if (this.itemSizeCache.size === 0) return n;
      const l = this.getMeasurements();
      for (const a of l)
        a && this.itemSizeCache.has(a.key) && n.push({
          index: a.index,
          key: a.key,
          start: a.start,
          size: a.size,
          end: a.end,
          lane: a.lane
        });
      return n;
    }, this._scrollToOffset = (n, {
      adjustments: l,
      behavior: a
    } = {}) => {
      const i = {
        target: n + (l ?? 0),
        smooth: a === "smooth"
      };
      return this.pendingWrite = i, this.options.scrollToFn(
        n - this._holdOffset,
        { behavior: a, adjustments: l },
        this
      ), i;
    }, this.getCommandWrittenOffset = () => this.scrollState !== null && this.pendingWrite !== null && !this.pendingWrite.smooth ? this.pendingWrite.target : null, this._awaitingCommandReadBack = () => {
      const n = this.getCommandWrittenOffset();
      return !(nr() && this._iosGesture.dragging()) && n !== null && !ea(n, this.getScrollOffset());
    }, this._followOffsetTarget = (n) => {
      this.scrollState !== null && this.scrollState.index == null && (this.scrollState.lastTargetOffset += n);
    }, this._landedBeforeAnchor = (n, l) => n.phase !== "queued" && (n.stableFrames > 0 || ea(this.getScrollOffset() - l, n.lastTargetOffset)), this._followAnchor = (n) => {
      this._followOffsetTarget(n);
      const l = this.scrollState;
      l?.index != null && !l.toEnd && this._landedBeforeAnchor(l, n) && (this.scrollState = null);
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
  applyScrollAdjustment(t, n) {
    if (t === 0) return !1;
    if (this._followOffsetTarget(t), this._canWriteScroll()) {
      const l = this.getScrollOffset();
      this._clampedAdjustment = this._clampedBy(l + t);
      const a = this._scrollToOffset(l, {
        adjustments: t,
        behavior: n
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
    const n = t.toEnd ? [Math.max(this.getMaxScrollOffset(), 0)] : t.index != null ? this.getOffsetForIndex(t.index, t.align) : void 0;
    return n ? n[0] : t.lastTargetOffset;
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
    const l = this.getScrollStateTarget(this.scrollState), a = this.scrollState.index == null ? 1 : this.options.useAnimationFrameWithResizeObserver ? 3 : 2, i = l !== this.scrollState.lastTargetOffset;
    if (!i && ea(l, this.getScrollOffset())) {
      if (this.scrollState.phase === "smooth" ? this.scrollState.phase = "smoothLanded" : this.scrollState.phase === "smoothFinishing" && (this.scrollState.phase = "instant"), this.scrollState.stableFrames++, this.scrollState.stableFrames >= a) {
        this.getScrollOffset() !== l && this._scrollToOffset(l, { behavior: "auto" }), this.scrollState = null;
        return;
      }
    } else if (this.scrollState.stableFrames = 0, i) {
      const o = this.getSize() || 600, r = Math.abs(l - this.getScrollOffset()), c = Li(this.scrollState) && r > o;
      this.scrollState.lastTargetOffset = l, c ? this.scrollState.phase = "smooth" : this.scrollState.phase === "smooth" ? this.scrollState.phase = "smoothFinishing" : this.scrollState.phase === "smoothLanded" && (this.scrollState.phase = "instant"), this._scrollToOffset(l, {
        behavior: c ? "smooth" : "auto"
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
  _startScroll(t, n, l, a) {
    this._wheelTimer !== null && this.targetWindow && (this.targetWindow.clearTimeout(this._wheelTimer), this._wheelTimer = null, this.scrollState = null, this._flushHoldIfReady(!0)), this.pendingScrollAnchor = null, this._clampedAdjustment = null;
    const i = this._iosGesture.tail();
    if (a === "absolute" && i !== null) {
      if (i === "fling" && t2()) {
        this._stopMomentum(() => {
          const o = this.scrollState;
          o?.phase !== "queued" || // A finger came down: it owns the scroll until it lifts.
          this._iosGesture.tail() !== "fling" || // In a bounce WebKit can drop the write (#1287): the tail
          // decides, as without the stop. (Not `flingCaught`: our stop
          // also ends the fling at speed, so a slow frame would read as
          // a catch and the tail would drop the command.)
          this._reportedOverscroll || (this._iosGesture.end(), this._flushHoldIfReady(!0), this._writeAwaitingCommand());
        }), this.scrollState = {
          ...t,
          startedAt: this.now(),
          lastTargetOffset: n,
          stableFrames: 0,
          phase: "queued",
          behavior: l,
          samples: []
        }, this.scheduleScrollReconcile();
        return;
      }
      this._iosGesture.end();
    }
    n < this._holdOffset && this._canWriteScroll() && (this.scrollState = null, this._flushHoldIfReady(!0), this._clampedAdjustment = null, n = Math.min(n, Math.max(this.getMaxScrollOffset(), 0))), this.scrollState = {
      ...t,
      startedAt: this.now(),
      lastTargetOffset: n,
      stableFrames: 0,
      behavior: l,
      phase: Qh(
        l,
        t.index != null && ea(n, this.getScrollOffset())
      )
    }, this._scrollToOffset(n, { behavior: l }), this.scheduleScrollReconcile();
  }
}
const _g = (e, t, n, l) => {
  for (; e <= t; ) {
    const a = (e + t) / 2 | 0, i = n(a);
    if (i < l)
      e = a + 1;
    else if (i > l)
      t = a - 1;
    else
      return a;
  }
  return e > 0 ? e - 1 : 0;
};
function p2(e, t, n) {
  let l = 0;
  for (; l <= t; ) {
    const a = (l + t) / 2 | 0, i = e[a * 2];
    if (i < n)
      l = a + 1;
    else if (i > n)
      t = a - 1;
    else
      return a;
  }
  return l > 0 ? l - 1 : 0;
}
function g2(e, t, n, l, a) {
  const i = e.length - 1;
  if (e.length <= l)
    return { startIndex: 0, endIndex: i };
  if (l === 1 && a !== null) {
    const u = p2(
      a,
      i,
      n
    );
    let d = u;
    const m = n + t;
    for (; d < i && a[d * 2] + a[d * 2 + 1] < m; )
      d++;
    return { startIndex: u, endIndex: d };
  }
  let r = _g(0, i, (u) => e[u].start, n), c = r;
  if (l === 1)
    for (; c < i && e[c].end < n + t; )
      c++;
  else if (l > 1) {
    const u = Array(l).fill(0);
    for (; c < i && u.some((m) => m < n + t); ) {
      const m = e[c];
      u[m.lane] = m.end, c++;
    }
    const d = Array(l).fill(n + t);
    for (; r >= 0 && d.some((m) => m >= n); ) {
      const m = e[r];
      d[m.lane] = m.start, r--;
    }
    r = Math.max(0, r - r % l), c = Math.min(i, c + (l - 1 - c % l));
  }
  return { startIndex: r, endIndex: c };
}
const gc = typeof document < "u" ? v.useLayoutEffect : v.useEffect;
function x2({
  useFlushSync: e = !0,
  directDomUpdates: t = !1,
  directDomUpdatesMode: n = "transform",
  ...l
}) {
  const [, a] = v.useReducer((f) => f + 1, 0), i = v.useRef(a).current, o = v.useRef({
    enabled: t,
    mode: n,
    container: null,
    lastSize: null,
    // Keyed by the element itself so a remounted node (same key, new DOM
    // node — e.g. when `enabled` is toggled off then on) is treated as fresh
    // and gets its style written.
    lastPositions: /* @__PURE__ */ new WeakMap(),
    prevRange: null
  });
  o.current.enabled = t, o.current.mode = n;
  const r = v.useRef(!1), c = (f) => {
    const g = o.current;
    if (!g.enabled || !g.container) return;
    const S = f.getTotalSize();
    if (S !== g.lastSize) {
      g.lastSize = S;
      const z = f.options.horizontal ? "width" : "height";
      g.container.style[z] = `${S}px`;
    }
  }, u = (f, g, S) => {
    const z = o.current, y = !!f.options.horizontal, p = g.start - f.options.scrollMargin;
    z.lastPositions.get(S) !== p && (z.lastPositions.set(S, p), z.mode === "transform" ? S.style.transform = y ? `translate3d(${p}px, 0, 0)` : `translate3d(0, ${p}px, 0)` : S.style[y ? "left" : "top"] = `${p}px`);
  }, d = (f) => {
    const g = o.current;
    if (!(!g.enabled || !g.container)) {
      c(f);
      for (const S of f.getVirtualItems()) {
        const z = f.elementsCache.get(S.key);
        z && u(f, S, z);
      }
    }
  }, m = {
    ...l,
    onChange: (f, g) => {
      var S;
      const z = o.current;
      let y = !0;
      if (z.enabled) {
        d(f);
        const p = f.range, x = z.prevRange;
        y = !x || x.isScrolling !== f.isScrolling || x.startIndex !== p?.startIndex || x.endIndex !== p?.endIndex, y && (z.prevRange = p ? {
          startIndex: p.startIndex,
          endIndex: p.endIndex,
          isScrolling: f.isScrolling
        } : null);
      }
      y && (e && g && !r.current ? o0.flushSync(i) : i()), (S = l.onChange) == null || S.call(l, f, g);
    }
  }, [h] = v.useState(() => {
    const f = new m2(m), g = f.measureElement;
    return f.measureElement = (S) => {
      r.current = !0;
      try {
        g(S);
      } finally {
        r.current = !1;
      }
      const z = o.current;
      if (S !== null && z.enabled && z.container) {
        const y = f.measurementsCache[f.indexFromElement(S)];
        y && u(f, y, S);
      }
    }, Object.assign(f, {
      containerRef: (S) => {
        const z = o.current;
        z.container = S, z.lastSize = null, S !== null && d(f);
      }
    });
  });
  return h.setOptions(m), gc(() => h._didMount(), []), gc(() => (c(h), h._willUpdate())), gc(() => {
    d(h);
  }), h;
}
function Bd(e) {
  return x2({
    observeElementRect: s2,
    observeElementOffset: c2,
    scrollToFn: f2,
    ...e
  });
}
const v2 = 200;
function y2({ client: e, repoId: t, rev: n, activePath: l, locks: a, modifiedPaths: i, onOpenDir: o, onOpenFile: r, onOpenQuickFinder: c }) {
  const [u, d] = v.useState({}), [m, h] = v.useState(() => /* @__PURE__ */ new Set()), [f, g] = v.useState(() => /* @__PURE__ */ new Set()), [S, z] = v.useState(""), [y, p] = v.useState(0), [x, b] = v.useState(null), w = v.useRef(null), T = v.useMemo(() => new Set(a.map((M) => M.path)), [a]), N = v.useCallback(async (M) => {
    g((C) => new Set(C).add(M));
    try {
      const L = [...(await e.listTree(t, n, M)).entries].sort((B, K) => B.kind !== K.kind ? B.kind === "directory" ? -1 : 1 : B.name.localeCompare(K.name));
      d((B) => ({ ...B, [M]: L })), M === "" && b(null);
    } catch (C) {
      M === "" && b(String(C));
    } finally {
      g((C) => {
        const L = new Set(C);
        return L.delete(M), L;
      });
    }
  }, [e, t, n]);
  v.useEffect(() => {
    d({}), h(/* @__PURE__ */ new Set()), t && n && N("");
  }, [t, n, N]), v.useEffect(() => {
    if (!l || !t || !n)
      return;
    const M = l.split("/").filter(Boolean);
    if (M.length <= 1)
      return;
    const C = [];
    for (let L = 0; L < M.length - 1; L++)
      C.push(M.slice(0, L + 1).join("/"));
    h((L) => {
      const B = new Set(L);
      for (const K of C)
        B.add(K);
      return B;
    });
    for (const L of C)
      !u[L] && !f.has(L) && N(L);
  }, [l, t, n, u, f, N]);
  const _ = v.useMemo(() => {
    const M = [], C = (L, B) => {
      const K = u[L];
      if (K)
        for (const J of K) {
          const se = J.kind === "directory" && m.has(J.path);
          M.push({ entry: J, depth: B, expanded: se, loading: f.has(J.path) }), se && C(J.path, B + 1);
        }
    };
    return C("", 0), M;
  }, [u, m, f]), R = v.useMemo(() => {
    const M = S.trim();
    if (!M)
      return _;
    const C = _.map((B) => B.entry.path), L = new Set(Sg(C, M, 300));
    return _.filter((B) => L.has(B.entry.path));
  }, [_, S]), H = R.length >= v2, D = Bd({
    count: H ? R.length : 0,
    getScrollElement: () => w.current,
    estimateSize: () => 26,
    overscan: 16
  }), ee = v.useCallback((M) => {
    if (M.entry.kind === "directory") {
      const C = !m.has(M.entry.path);
      h((L) => {
        const B = new Set(L);
        return C ? B.add(M.entry.path) : B.delete(M.entry.path), B;
      }), C && !u[M.entry.path] && N(M.entry.path), o(M.entry.path);
    } else
      r(M.entry.path);
  }, [m, u, N, o, r]), X = (M) => {
    if (R.length !== 0) {
      if (M.key === "ArrowDown")
        M.preventDefault(), p((C) => Math.min(R.length - 1, C + 1));
      else if (M.key === "ArrowUp")
        M.preventDefault(), p((C) => Math.max(0, C - 1));
      else if (M.key === "Enter" || M.key === " ") {
        M.preventDefault();
        const C = R[y];
        C && ee(C);
      } else if (M.key === "ArrowRight") {
        const C = R[y];
        C && C.entry.kind === "directory" && !C.expanded && (M.preventDefault(), ee(C));
      } else if (M.key === "ArrowLeft") {
        const C = R[y];
        C && C.entry.kind === "directory" && C.expanded && (M.preventDefault(), ee(C));
      }
    }
  }, re = (M, C, L) => {
    const B = M.entry.kind === "directory", K = M.entry.path === l, J = T.has(M.entry.path) || !!M.entry.locked_by, he = i?.has(M.entry.path);
    return s.jsxs("button", { type: "button", role: "treeitem", "aria-level": M.depth + 1, "aria-expanded": B ? M.expanded : void 0, "aria-selected": K, tabIndex: C === y ? 0 : -1, "data-testid": `tree-entry-${M.entry.name}`, className: "dp-tree-row", style: { ...L, paddingLeft: `${8 + M.depth * 14}px` }, onClick: () => {
      p(C), ee(M);
    }, title: M.entry.path, children: [B ? s.jsx(le, { name: M.expanded ? "chevron-down" : "chevron-right", size: 13, className: "dp-muted" }) : s.jsx("span", { style: { width: 13, display: "inline-block" } }), B ? s.jsx("span", { style: { display: "inline-flex", color: "var(--dp-accent)", flexShrink: 0 }, children: s.jsx(le, { name: "folder", size: 14 }) }) : s.jsx("span", { className: "dp-muted", style: { display: "inline-flex", flexShrink: 0 }, children: s.jsx(le, { name: "file-code", size: 14 }) }), s.jsx("span", { style: { overflow: "hidden", textOverflow: "ellipsis", flex: "1 1 auto" }, children: M.entry.name }), J && s.jsx("span", { style: { display: "inline-flex", color: "var(--dp-warn)", flexShrink: 0 }, children: s.jsx(le, { name: "lock", size: 11, label: "Locked" }) }), he && s.jsx("span", { style: {
      width: 6,
      height: 6,
      borderRadius: "1px",
      background: "var(--dp-accent)",
      flexShrink: 0
    }, "aria-label": "Modified" })] }, M.entry.path);
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }, children: [s.jsx("div", { className: "dp-tree-toolbar", children: s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [s.jsx("div", { style: { flex: "1 1 auto", minWidth: 0 }, children: s.jsx(G1, { value: S, onChange: z, placeholder: "Filter tree...", label: "Filter loaded file tree" }) }), c && s.jsx(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("search"), title: "Fuzzy jump to any file (t)", onClick: c, "data-testid": "quick-file-finder-btn", children: s.jsx("span", { className: "dp-kbd", children: "t" }) })] }) }), x ? s.jsx(Yn, { title: "Could not load file tree", message: x }) : s.jsxs(s.Fragment, { children: [R.length === 0 && (f.has("") ? s.jsx(wt, { label: "Loading tree..." }) : s.jsx(mt, { title: "Empty directory" })), s.jsx("div", { ref: w, className: "dp-tree-scroll", role: "tree", "aria-label": "Repository file tree", onKeyDown: X, children: R.length === 0 ? null : H ? s.jsx("div", { style: { height: D.getTotalSize(), position: "relative", width: "100%" }, children: D.getVirtualItems().map((M) => re(R[M.index], M.index, {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    transform: `translateY(${M.start}px)`
  })) }) : R.map((M, C) => re(M, C)) })] })] });
}
function b2({ open: e, commands: t, onClose: n }) {
  const [l, a] = v.useState(""), [i, o] = v.useState(0), r = v.useRef(null);
  v.useEffect(() => {
    e && (a(""), o(0), requestAnimationFrame(() => r.current?.querySelector("input")?.focus()));
  }, [e]);
  const c = v.useMemo(() => {
    const d = l.trim().toLowerCase();
    return d ? t.filter((m) => `${m.section} ${m.label} ${m.detail ?? ""}`.toLowerCase().includes(d)).slice(0, 40) : t.slice(0, 40);
  }, [t, l]);
  if (v.useEffect(() => {
    i >= c.length && o(0);
  }, [c.length, i]), !e)
    return null;
  const u = (d) => {
    if (d.key === "Escape")
      d.preventDefault(), n();
    else if (d.key === "ArrowDown")
      d.preventDefault(), o((m) => c.length ? (m + 1) % c.length : 0);
    else if (d.key === "ArrowUp")
      d.preventDefault(), o((m) => c.length ? (m - 1 + c.length) % c.length : 0);
    else if (d.key === "Enter") {
      d.preventDefault();
      const m = c[i];
      m && (n(), m.run());
    }
  };
  return s.jsx(Dd, { open: !0, onClose: n, className: "dp-modal", "aria-label": "XENO Depot Command Palette", "data-testid": "depot-command-palette", children: s.jsxs("div", { onKeyDown: u, children: [s.jsxs("div", { ref: r, className: "dp-row", style: { padding: "8px 12px", borderBottom: "1px solid var(--dp-border)" }, children: [s.jsx("div", { style: { flex: 1, minWidth: 0 }, children: s.jsx(ht, { size: "sm", leadingIcon: I("search"), type: "text", placeholder: "Jump to repository, branch, view, or command...", "aria-label": "Command palette search", value: l, onChange: (d) => a(d.target.value), "data-testid": "command-palette-input" }) }), s.jsx("span", { className: "dp-kbd", children: "ESC" })] }), c.length === 0 ? s.jsx(mt, { title: "No matching commands." }) : null, s.jsx("div", { className: "dp-modal-list", role: "listbox", "aria-label": "Commands", children: c.map((d, m) => s.jsxs("button", { type: "button", role: "option", "aria-selected": m === i, className: "dp-modal-item", onClick: () => {
    n(), d.run();
  }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8, minWidth: 0 }, children: [s.jsx(q, { tone: "neutral", children: d.section }), s.jsx("span", { children: d.label }), d.detail && s.jsx(Y, { role: "meta", className: "dp-mono", children: d.detail })] }), d.shortcut && s.jsx("span", { className: "dp-kbd", children: d.shortcut })] }, d.id)) })] }) });
}
function S2({ open: e, onClose: t }) {
  if (!e)
    return null;
  const n = [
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
  return s.jsx(Dd, { open: !0, onClose: t, title: "Keyboard Shortcuts", "aria-label": "Keyboard Shortcuts", "data-testid": "depot-shortcuts-modal", children: s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: n.map(([l, a]) => s.jsx("div", { style: { padding: "4px 0", borderBottom: "1px solid var(--dp-border)" }, children: s.jsx(as, { name: a, value: s.jsx("span", { className: "dp-kbd", children: l }) }) }, l)) }) });
}
function j2({ open: e, client: t, repoId: n, rev: l, onSelectPath: a, onClose: i }) {
  const [o, r] = v.useState(""), [c, u] = v.useState([]), [d, m] = v.useState(0), [h, f] = v.useState(null), [g, S] = v.useState(!1), [z, y] = v.useState(0), p = v.useRef(null);
  v.useEffect(() => {
    if (!e)
      return;
    r(""), y(0), f(null), requestAnimationFrame(() => p.current?.querySelector("input")?.focus());
    let w = !1;
    return S(!0), t.listPaths(n, l, "", 500).then((T) => {
      w || (u(T.paths), m(T.total));
    }).catch(async () => {
      try {
        const T = await t.listTree(n, l, "");
        if (!w) {
          const N = T.entries.filter((_) => _.kind === "file").map((_) => _.path);
          u(N), m(N.length);
        }
      } catch {
      }
    }).finally(() => {
      w || S(!1);
    }), () => {
      w = !0;
    };
  }, [e, t, n, l]), v.useEffect(() => {
    if (!e || !o.trim() || d <= c.length) {
      f(null);
      return;
    }
    let w = !1;
    const T = setTimeout(() => {
      t.listPaths(n, l, o.trim(), 50).then((N) => {
        w || f(N.paths);
      }).catch(() => {
      });
    }, 60);
    return () => {
      w = !0, clearTimeout(T);
    };
  }, [e, o, d, c.length, t, n, l]);
  const x = v.useMemo(() => h || Sg(c, o, 50), [h, c, o]);
  if (v.useEffect(() => {
    z >= x.length && y(0);
  }, [x.length, z]), !e)
    return null;
  const b = (w) => {
    if (w.key === "Escape")
      w.preventDefault(), i();
    else if (w.key === "ArrowDown")
      w.preventDefault(), y((T) => x.length ? (T + 1) % x.length : 0);
    else if (w.key === "ArrowUp")
      w.preventDefault(), y((T) => x.length ? (T - 1 + x.length) % x.length : 0);
    else if (w.key === "Enter") {
      w.preventDefault();
      const T = x[z];
      T && (i(), a(T));
    }
  };
  return s.jsx(Dd, { open: !0, onClose: i, className: "dp-modal", "aria-label": "Fuzzy File Finder", "data-testid": "quick-file-finder", children: s.jsxs("div", { onKeyDown: b, children: [s.jsxs("div", { ref: p, className: "dp-row", style: { padding: "8px 12px", borderBottom: "1px solid var(--dp-border)" }, children: [s.jsx("div", { style: { flex: 1, minWidth: 0 }, children: s.jsx(ht, { size: "sm", leadingIcon: I("search"), type: "text", placeholder: `Find file in repository (${d.toLocaleString()} indexed)...`, "aria-label": "Fuzzy find file path", value: o, onChange: (w) => r(w.target.value), "data-testid": "quick-file-finder-input" }) }), s.jsx("span", { className: "dp-kbd", children: "ESC" })] }), g && x.length === 0 ? s.jsx(wt, { label: "Loading repository paths..." }) : x.length === 0 ? s.jsx(mt, { title: `No files match "${o}".` }) : null, s.jsx("div", { className: "dp-modal-list", role: "listbox", "aria-label": "Matching files", children: x.map((w, T) => s.jsx("button", { type: "button", role: "option", "aria-selected": T === z, className: "dp-modal-item", onClick: () => {
    i(), a(w);
  }, children: s.jsxs("span", { className: "dp-row", style: { gap: 6, minWidth: 0 }, children: [s.jsx(le, { name: "file-code", size: 13, className: "dp-muted" }), s.jsx("span", { className: "dp-mono", style: { fontSize: 12, overflow: "hidden", textOverflow: "ellipsis" }, children: w })] }) }, w)) })] }) });
}
const w2 = [
  { value: "all", label: "All" },
  { value: "code", label: "Code" },
  { value: "volumes", label: "Volumes / Large" }
];
function _2({ repos: e, loading: t, error: n, filter: l, onFilterChange: a, onOpenRepo: i, onCreateRepo: o, onOpenWorkspaceSearch: r, onOpenWorkspaceInsights: c }) {
  const [u, d] = v.useState(""), [m, h] = v.useState(!1), [f, g] = v.useState(""), [S, z] = v.useState(""), [y, p] = v.useState(!1), [x, b] = v.useState(null), w = v.useMemo(() => {
    const N = u.trim().toLowerCase();
    return e.filter((_) => l === "volumes" && (_.size_bytes ?? 0) < 50 * 1024 * 1024 && !/citadel|island|dominion|realm|foundry|volume/i.test(_.name) || l === "code" && (_.size_bytes ?? 0) >= 500 * 1024 * 1024 ? !1 : N ? _.name.toLowerCase().includes(N) || (_.description ?? "").toLowerCase().includes(N) || _.repo_id.toLowerCase().includes(N) : !0);
  }, [e, l, u]), T = async (N) => {
    if (N.preventDefault(), !!f.trim()) {
      p(!0), b(null);
      try {
        await o({ name: f.trim(), description: S.trim() || void 0 }), g(""), z(""), h(!1);
      } catch (_) {
        b(String(_));
      } finally {
        p(!1);
      }
    }
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx("h1", { style: { margin: 0, fontSize: 16, fontWeight: 700 }, children: "Repositories" }), s.jsx(q, { className: "dp-mono", children: e.length })] }), s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(Z, { type: "button", variant: "secondary", size: "sm", leadingIcon: I("insights"), onClick: c, "data-testid": "ws-insights-btn", children: "Workspace Insights" }), s.jsx(Z, { type: "button", variant: "primary", size: "sm", leadingIcon: I("plus"), onClick: () => h((N) => !N), "data-testid": "create-repo-toggle", children: "New repository" })] })] }), m && s.jsx(ne, { title: "Create repository", children: s.jsxs("form", { onSubmit: (N) => void T(N), style: { padding: 12, display: "flex", flexDirection: "column", gap: 8 }, children: [x && s.jsx(Gt, { tone: "danger", children: x }), s.jsxs("div", { className: "dp-row", children: [s.jsx("div", { style: { flex: "1 1 220px" }, children: s.jsx(ht, { type: "text", size: "sm", placeholder: "Repository name (e.g. command-citadel)", "aria-label": "Repository name", value: f, onChange: (N) => g(N.target.value), required: !0, "data-testid": "create-repo-name" }) }), s.jsx("div", { style: { flex: "2 1 320px" }, children: s.jsx(ht, { type: "text", size: "sm", placeholder: "Description (optional)", "aria-label": "Description", value: S, onChange: (N) => z(N.target.value) }) }), s.jsx(Z, { type: "submit", variant: "primary", size: "sm", disabled: y, "data-testid": "create-repo-submit", children: y ? "Creating..." : "Create" }), s.jsx(Z, { type: "button", variant: "quiet", size: "sm", onClick: () => h(!1), children: "Cancel" })] })] }) }), s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 6, flex: "1 1 260px" }, children: [s.jsx("div", { style: { flex: "1 1 240px", maxWidth: 420 }, children: s.jsx(ht, { type: "search", size: "sm", leadingIcon: I("search"), placeholder: "Filter repositories by name or ID...", "aria-label": "Filter repositories", value: u, onChange: (N) => d(N.target.value), onKeyDown: (N) => {
    N.key === "Enter" && u.trim() && w.length === 0 && r(u.trim());
  } }) }), u.trim() && s.jsxs(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("search"), onClick: () => r(u.trim()), children: ['Search code for "', u.trim(), '"'] })] }), s.jsx(mg, { size: "xs", "aria-label": "Repository filter", value: l, options: w2, onValueChange: (N) => a(N) })] }), n && s.jsx(Yn, { message: n }), s.jsx(ne, { showHeader: !1, children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Repository" }), s.jsx(ue, { children: "Default Branch" }), s.jsx(ue, { children: "Size" }), s.jsx(ue, { children: "Created" }), s.jsx(ue, { children: "ID" })] }) }), s.jsx(Hn, { children: t && e.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(wt, { label: "Loading workspace repositories..." }) }) }) : w.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(mt, { title: "No repositories match this filter.", icon: s.jsx(le, { name: "repo", size: 14 }) }) }) }) : w.map((N) => s.jsxs(ze, { style: { cursor: "pointer" }, onClick: () => i(N), children: [s.jsx(P, { children: s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(le, { name: "repo", size: 14 }), s.jsxs("div", { style: { display: "flex", flexDirection: "column" }, children: [s.jsx("button", { type: "button", className: "dp-crumb-btn", style: { padding: 0, textAlign: "left", color: "var(--dp-ink)" }, "data-testid": `repo-item-${N.name}`, onClick: (_) => {
    _.stopPropagation(), i(N);
  }, children: N.name }), N.description && s.jsx(Y, { role: "meta", children: N.description })] })] }) }), s.jsx(P, { children: s.jsx(q, { className: "dp-mono", children: N.default_branch || "main" }) }), s.jsx(P, { className: "dp-mono", children: We(N.size_bytes) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: Ct(N.created_at) }) }), s.jsx(P, { children: s.jsxs(Y, { role: "meta", className: "dp-mono", children: [N.repo_id.slice(0, 12), "…"] }) })] }, N.repo_id)) })] }) }) })] });
}
const z2 = nl.lazy(() => import("./GfmMarkdownInner-DKsZCbpo.js"));
function pi(e) {
  return s.jsx(v.Suspense, { fallback: s.jsx("div", { className: "dp-muted", style: { fontSize: 12 }, children: "Rendering Markdown..." }), children: s.jsx(z2, { ...e }) });
}
const Zh = [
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
], Kh = 24;
function C2({ path: e, rev: t, text: n, lineStart: l, lineEnd: a, showBlame: i = !1, blameLines: o = null, blameLoading: r = !1, onToggleBlame: c, onSelectLines: u, onCopyPermalink: d, onNavigateRev: m }) {
  const h = v.useMemo(() => n.split(/\r?\n/), [n]), f = v.useMemo(() => $b(e), [e]), [g, S] = v.useState(null), [z, y] = v.useState(!1), [p, x] = v.useState(l ?? null), b = v.useRef(null);
  v.useEffect(() => {
    let M = !1;
    return S(null), Xb(f, h).then((C) => {
      M || S(C);
    }), () => {
      M = !0;
    };
  }, [f, h]);
  const w = v.useMemo(() => {
    const M = /* @__PURE__ */ new Map();
    if (o)
      for (const C of o)
        M.set(C.line, C);
    return M;
  }, [o]), T = Bd({
    count: h.length,
    getScrollElement: () => b.current,
    estimateSize: () => Kh,
    overscan: 20
  });
  v.useEffect(() => {
    l && l >= 1 && l <= h.length && T.scrollToIndex(l - 1, { align: "center" });
  }, [l, h.length, T]);
  const N = h.length * Kh, _ = v.useMemo(() => {
    let M = 80;
    for (let C = 0; C < h.length; C++)
      h[C].length > M && (M = h[C].length);
    return Math.min(M, 400);
  }, [h]), R = T.getVirtualItems(), H = R.length > 0 ? R[0].index : 0, D = v.useMemo(() => {
    for (let M = H; M >= Math.max(0, H - 120); M--) {
      const C = h[M];
      if (/^(?:export\s+|pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:function|fn|class|struct|interface|enum|def|impl)\s+\S+/.test(C))
        return { line: M + 1, text: C.trim().slice(0, 120) };
    }
    return null;
  }, [h, H]), ee = (M, C) => {
    if (C && p !== null) {
      const L = Math.min(p, M), B = Math.max(p, M);
      u?.(L, B);
    } else
      x(M), u?.(M, M);
  }, X = async () => {
    try {
      await navigator.clipboard.writeText(n), y(!0), setTimeout(() => y(!1), 1600);
    } catch {
    }
  }, re = i ? 260 : 58;
  return s.jsxs("div", { className: "dp-code-shell", children: [s.jsx(L1, { left: s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx("span", { className: "dp-mono", style: { fontSize: 12 }, children: e }), s.jsxs(q, { className: "dp-mono", children: [h.length.toLocaleString(), " lines"] }), s.jsx(q, { className: "dp-mono", children: f }), g === null && f !== "text" && s.jsx(Y, { role: "meta", children: "highlighting..." })] }), right: s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [c && s.jsxs(Z, { type: "button", variant: i ? "primary" : "secondary", size: "xs", leadingIcon: I("commit"), onClick: c, "data-testid": "toggle-blame-btn", title: "Toggle line blame (b)", children: ["Blame ", r ? "..." : ""] }), d && s.jsxs(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("link"), onClick: d, title: "Copy canonical revision permalink (y)", "data-testid": "copy-permalink-btn", children: ["Permalink ", s.jsx("span", { className: "dp-kbd", children: "y" })] }), s.jsx(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("copy"), onClick: () => void X(), "data-testid": "copy-raw-btn", children: z ? "Copied" : "Copy" })] }) }), D && s.jsxs("div", { style: {
    padding: "3px 12px",
    background: "var(--dp-surface)",
    borderBottom: "1px solid var(--dp-border)",
    fontSize: 11.5,
    display: "flex",
    alignItems: "center",
    gap: 8
  }, children: [s.jsx("span", { className: "dp-mono", children: s.jsxs(Y, { role: "meta", children: ["L", D.line] }) }), s.jsx("span", { className: "dp-mono", style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: D.text })] }), s.jsx("div", { ref: b, className: "dp-code-scroll", "data-testid": "code-scroll-container", children: s.jsxs("div", { className: "dp-code-stage", style: { height: N }, children: [s.jsx("div", { className: "dp-code-gutter", style: { width: re, height: N }, children: R.map((M) => {
    const C = M.index + 1, L = !!(l && a && C >= l && C <= a), B = i ? w.get(C) : void 0;
    return s.jsxs("button", { type: "button", className: `dp-code-ln ${L ? "active" : ""}`, style: { top: M.start }, onClick: (K) => ee(C, K.shiftKey), children: [i && s.jsx("span", { style: {
      flex: "1 1 auto",
      textAlign: "left",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      fontSize: 11
    }, title: B ? `${B.rev} · ${B.author} · ${B.summary ?? ""}` : "", onClick: (K) => {
      B?.rev && m && (K.stopPropagation(), m(B.rev));
    }, children: B ? `${Ze(B.rev)} ${B.author.slice(0, 10)} · ${Ct(B.committed_at)}` : "—" }), s.jsx("span", { children: C })] }, M.key);
  }) }), s.jsxs("div", { className: "dp-code-body-wrap", style: { minWidth: `${_ + 6}ch`, height: N }, children: [s.jsx("textarea", { readOnly: !0, spellCheck: !1, "aria-label": `File contents of ${e} at ${Ze(t)}`, "data-testid": "blob-content", className: "dp-code-textarea", value: n, style: { height: N, minWidth: `${_ + 6}ch` } }), s.jsx("div", { className: "dp-code-overlay", "aria-hidden": "true", children: R.map((M) => {
    const C = h[M.index] ?? "", L = M.index + 1, B = !!(l && a && L >= l && L <= a), K = g?.[M.index];
    return s.jsx("div", { className: `dp-code-vline ${B ? "selected" : ""}`, style: { top: M.start }, children: K && K.length > 0 ? K.map((J, he) => {
      const se = Zh[J[2]] ?? Zh[0];
      return s.jsx("span", { className: se, "data-code-text": C.slice(J[0], J[1]) }, he);
    }) : s.jsx("span", { className: "dp-tok-plain", "data-code-text": C }) }, M.key);
  }) })] })] }) })] });
}
const N2 = 25 * 1024 * 1024;
function k2(e) {
  return new Promise((t, n) => {
    const l = new Image();
    l.decoding = "async", l.onload = () => t({ width: l.naturalWidth, height: l.naturalHeight, img: l }), l.onerror = () => n(new Error("Failed to decode image")), l.src = e;
  });
}
function T2({ client: e, repoId: t, path: n, baseRev: l, headRev: a, action: i, sizeBefore: o, sizeAfter: r }) {
  const [c, u] = v.useState("2up"), [d, m] = v.useState(50), [h, f] = v.useState(50), [g, S] = v.useState(null), [z, y] = v.useState(null), [p, x] = v.useState(null), [b, w] = v.useState(!0), [T, N] = v.useState(null), _ = v.useRef([]), R = v.useRef({ oldImg: null, newImg: null }), H = v.useRef(null);
  v.useEffect(() => {
    let X = !1;
    for (const re of _.current)
      URL.revokeObjectURL(re);
    return _.current = [], R.current = { oldImg: null, newImg: null }, S(null), y(null), x(null), N(null), w(!0), (async () => {
      try {
        const re = async (K) => {
          const J = await e.getBlobBytes(t, K, n);
          if (J.byteLength > N2)
            throw new Error(`Image exceeds 25 MiB preview cap (${We(J.byteLength)})`);
          const he = qb(J, n);
          if (!he)
            throw new Error("Invalid or unsupported image magic bytes");
          _.current.push(he.url);
          const { width: se, height: G, img: ce } = await k2(he.url);
          return { meta: { url: he.url, mime: he.mime, bytes: J.byteLength, width: se, height: G }, img: ce };
        }, M = !!l && i !== "added", C = i !== "deleted", [L, B] = await Promise.all([
          M && l ? re(l).catch(() => null) : Promise.resolve(null),
          C ? re(a).catch(() => null) : Promise.resolve(null)
        ]);
        if (X)
          return;
        L && (R.current.oldImg = L.img, S(L.meta)), B && (R.current.newImg = B.img, y(B.meta)), !L && !B && N("Image could not be loaded from either revision.");
      } catch (re) {
        X || N(String(re));
      } finally {
        X || w(!1);
      }
    })(), () => {
      X = !0;
      for (const re of _.current)
        URL.revokeObjectURL(re);
      _.current = [], R.current = { oldImg: null, newImg: null };
    };
  }, [e, t, n, l, a, i]), v.useEffect(() => {
    if (c !== "diff")
      return;
    const { oldImg: X, newImg: re } = R.current, M = H.current;
    if (!X || !re || !M)
      return;
    const C = Math.min(1024, Math.max(X.naturalWidth, re.naturalWidth, 1)), L = Math.min(1024, Math.max(X.naturalHeight, re.naturalHeight, 1));
    M.width = C, M.height = L;
    const B = M.getContext("2d");
    if (!B)
      return;
    const K = document.createElement("canvas");
    K.width = C, K.height = L;
    const J = K.getContext("2d"), he = document.createElement("canvas");
    he.width = C, he.height = L;
    const se = he.getContext("2d");
    if (!J || !se)
      return;
    J.drawImage(X, 0, 0, C, L), se.drawImage(re, 0, 0, C, L);
    const G = J.getImageData(0, 0, C, L).data, ce = se.getImageData(0, 0, C, L).data, we = B.createImageData(C, L), Ke = we.data;
    let Q = 0;
    const Re = C * L;
    for (let ie = 0; ie < G.length; ie += 4) {
      const Pe = Math.abs(G[ie] - ce[ie]), O = Math.abs(G[ie + 1] - ce[ie + 1]), Fe = Math.abs(G[ie + 2] - ce[ie + 2]), W = Math.abs(G[ie + 3] - ce[ie + 3]), V = Math.max(Pe, O, Fe, W);
      V > 4 ? (Q++, Ke[ie] = 255, Ke[ie + 1] = Math.max(40, 220 - V), Ke[ie + 2] = 72, Ke[ie + 3] = 255) : (Ke[ie] = Math.round(ce[ie] * 0.25), Ke[ie + 1] = Math.round(ce[ie + 1] * 0.25), Ke[ie + 2] = Math.round(ce[ie + 2] * 0.25), Ke[ie + 3] = 255);
    }
    B.putImageData(we, 0, 0), x({
      changedPct: Math.round(Q / Math.max(Re, 1) * 1e4) / 100,
      changedPixels: Q,
      totalPixels: Re
    });
  }, [c, g, z]);
  const D = Cr(o ?? g?.bytes, r ?? z?.bytes), ee = !!(g && z);
  return s.jsx("div", { "data-testid": `image-diff-${n}`, children: s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(q, { tone: "info", children: "IMAGE" }), g && s.jsx("span", { className: "dp-mono", children: s.jsxs(Y, { role: "meta", children: ["Old: ", g.width, "×", g.height, " (", We(g.bytes), ")"] }) }), z && s.jsxs("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: ["New: ", z.width, "×", z.height, " (", We(z.bytes), ")"] }), ee && s.jsx(q, { tone: D.warn ? "warning" : "neutral", children: D.text })] }), actions: ee ? s.jsx("div", { className: "dp-row", style: { gap: 4 }, children: ["2up", "swipe", "onion", "diff"].map((X) => s.jsx(Z, { type: "button", variant: c === X ? "primary" : "secondary", size: "xs", "aria-pressed": c === X, onClick: () => u(X), "data-testid": `image-mode-${X}`, children: X === "2up" ? "2-Up" : X === "swipe" ? "Swipe" : X === "onion" ? "Onion Skin" : "Pixel Diff" }, X)) }) : void 0, children: s.jsx("div", { style: { padding: 12, background: "var(--dp-well)" }, children: b ? s.jsx(wt, { label: "Loading image asset..." }) : T ? s.jsx(Yn, { title: T }) : ee ? c === "2up" ? s.jsxs("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }, children: [s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsx(q, { tone: "error", children: "Before" }), s.jsx("img", { src: g.url, alt: `${n} before`, style: { width: "100%", maxHeight: 380, objectFit: "contain", border: "1px solid var(--dp-border)" } })] }), s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsx(q, { tone: "success", children: "After" }), s.jsx("img", { src: z.url, alt: `${n} after`, style: { width: "100%", maxHeight: 380, objectFit: "contain", border: "1px solid var(--dp-border)" } })] })] }) : c === "swipe" ? s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }, children: [s.jsxs("div", { style: { position: "relative", display: "inline-block", maxWidth: "100%", border: "1px solid var(--dp-border)" }, children: [s.jsx("img", { src: g.url, alt: `${n} before`, style: { display: "block", maxWidth: "100%", maxHeight: 420 } }), s.jsx("div", { style: {
    position: "absolute",
    inset: 0,
    clipPath: `inset(0 0 0 ${d}%)`,
    pointerEvents: "none"
  }, children: s.jsx("img", { src: z.url, alt: `${n} after`, style: { display: "block", width: "100%", height: "100%", objectFit: "contain" } }) }), s.jsx("div", { style: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: `${d}%`,
    width: 2,
    background: "var(--dp-accent)",
    pointerEvents: "none"
  } })] }), s.jsxs("label", { className: "dp-row", style: { gap: 8, width: "min(420px, 100%)" }, children: [s.jsx(Y, { role: "meta", children: "Before" }), s.jsx("input", { type: "range", min: 0, max: 100, value: d, onChange: (X) => m(Number(X.target.value)), style: { flex: 1 }, "aria-label": "Swipe split position" }), s.jsxs(Y, { role: "meta", children: ["After (", d, "%)"] })] })] }) : c === "onion" ? s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }, children: [s.jsxs("div", { style: { position: "relative", display: "inline-block", maxWidth: "100%", border: "1px solid var(--dp-border)" }, children: [s.jsx("img", { src: g.url, alt: `${n} before`, style: { display: "block", maxWidth: "100%", maxHeight: 420 } }), s.jsx("img", { src: z.url, alt: `${n} after overlay`, style: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "contain",
    opacity: h / 100
  } })] }), s.jsxs("label", { className: "dp-row", style: { gap: 8, width: "min(420px, 100%)" }, children: [s.jsx(Y, { role: "meta", children: "Opacity" }), s.jsx("input", { type: "range", min: 0, max: 100, value: h, onChange: (X) => f(Number(X.target.value)), style: { flex: 1 }, "aria-label": "Onion skin opacity" }), s.jsxs("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: [h, "%"] })] })] }) : s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }, children: [p && s.jsx("div", { className: "dp-row", children: s.jsx("span", { "data-testid": "image-pixel-diff-pct", children: s.jsxs(q, { tone: "warning", children: [p.changedPct, "% pixels changed (", p.changedPixels.toLocaleString(), " / ", p.totalPixels.toLocaleString(), ")"] }) }) }), s.jsx("canvas", { ref: H, style: { maxWidth: "100%", maxHeight: 420, border: "1px solid var(--dp-border)" }, "data-testid": "image-pixel-diff-canvas" })] }) : s.jsx("div", { style: { display: "flex", justifyContent: "center", padding: 8 }, children: s.jsx("img", { src: (z ?? g).url, alt: n, style: { maxWidth: "100%", maxHeight: 420, objectFit: "contain", border: "1px solid var(--dp-border)" } }) }) }) }) });
}
function E2({ client: e, repoId: t, path: n, rev: l, baseRev: a }) {
  const i = v.useRef(null), [o, r] = v.useState(!1), [c, u] = v.useState(!1), [d, m] = v.useState("new"), [h, f] = v.useState(null), [g, S] = v.useState(!0), [z, y] = v.useState(null), p = v.useRef(!1), x = v.useRef(null), b = v.useRef(null);
  return v.useEffect(() => {
    p.current = o, b.current?.();
  }, [o]), v.useEffect(() => {
    const w = x.current;
    w && (w.visible = c), b.current?.();
  }, [c]), v.useEffect(() => {
    let w = !1, T = 0, N = null;
    S(!0), y(null), f(null);
    const _ = d === "old" && a ? a : l;
    return (async () => {
      try {
        const R = await e.getBlobBytes(t, _, n);
        if (w)
          return;
        const H = i.current;
        if (!H)
          return;
        const D = await import("./three-viewer-C6ib5jIl.js").then((Oe) => Oe.t), { OrbitControls: ee } = await import("./three-viewer-C6ib5jIl.js").then((Oe) => Oe.O), { GLTFLoader: X } = await import("./three-viewer-C6ib5jIl.js").then((Oe) => Oe.G), { OBJLoader: re } = await import("./three-viewer-C6ib5jIl.js").then((Oe) => Oe.a);
        if (w)
          return;
        const M = Math.max(320, H.clientWidth || 640), C = 340, L = getComputedStyle(H), B = L.getPropertyValue("--dp-well").trim() || L.getPropertyValue("--xeno-viewport").trim() || "rgb(17, 17, 17)", K = L.getPropertyValue("--dp-ink").trim() || L.getPropertyValue("--xeno-text").trim() || "rgb(228, 228, 231)", J = new D.Scene();
        J.background = new D.Color(B);
        const he = new D.PerspectiveCamera(45, M / C, 0.01, 2e3), se = new D.WebGLRenderer({ antialias: !0, preserveDrawingBuffer: !0 });
        se.setSize(M, C), se.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)), H.innerHTML = "", H.appendChild(se.domElement);
        const G = new ee(he, se.domElement);
        G.enableDamping = !0, J.add(new D.HemisphereLight(15000807, 2565930, 1.4));
        const ce = new D.DirectionalLight(16777215, 1.8);
        ce.position.set(5, 8, 6), J.add(ce);
        const we = new D.DirectionalLight(new D.Color(K), 0.8);
        we.position.set(-6, 4, -5), J.add(we);
        const Ke = new D.GridHelper(10, 20, 4144966, 2565930);
        J.add(Ke);
        let Q;
        if (wi(n) === "obj") {
          const Oe = new TextDecoder("utf-8", { fatal: !1 }).decode(R);
          Q = new re().parse(Oe);
        } else {
          const Oe = new Uint8Array(R.byteLength);
          Oe.set(R), Q = (await new Promise((pt, ln) => {
            new X().parse(Oe.buffer, "", pt, ln);
          })).scene;
        }
        if (w) {
          se.dispose();
          return;
        }
        let ie = 0, Pe = 0;
        const O = /* @__PURE__ */ new Set(), Fe = [];
        Q.traverse((Oe) => {
          const _e = Oe;
          if (_e.isMesh && _e.geometry) {
            Fe.push(_e);
            const pt = _e.geometry.getAttribute("position");
            pt && (ie += pt.count);
            const ln = _e.geometry.getIndex();
            if (Pe += ln ? Math.floor(ln.count / 3) : pt ? Math.floor(pt.count / 3) : 0, Array.isArray(_e.material))
              for (const zn of _e.material)
                O.add(zn);
            else _e.material && O.add(_e.material);
          }
        }), J.add(Q);
        const W = new D.Box3().setFromObject(Q), V = W.getCenter(new D.Vector3()), Yt = W.getSize(new D.Vector3()), Ye = Math.max(Yt.x, Yt.y, Yt.z, 0.5);
        he.position.set(V.x + Ye * 1.4, V.y + Ye * 0.9, V.z + Ye * 1.6), G.target.copy(V), G.update();
        const Xn = new D.BoxHelper(Q, new D.Color(K));
        Xn.visible = c, J.add(Xn), x.current = Xn, f({ vertices: ie, triangles: Pe, materials: O.size, bytes: R.byteLength }), S(!1);
        const et = () => {
          if (!w) {
            for (const Oe of Fe) {
              const _e = Array.isArray(Oe.material) ? Oe.material : [Oe.material];
              for (const pt of _e)
                pt && "wireframe" in pt && (pt.wireframe = p.current);
            }
            se.render(J, he);
          }
        }, ye = () => {
          w || T || (T = requestAnimationFrame(() => {
            T = 0, et();
          }));
        };
        G.enableDamping = !1, G.addEventListener("change", ye), b.current = ye, et(), N = () => {
          b.current = null, cancelAnimationFrame(T), G.removeEventListener("change", ye), G.dispose(), J.traverse((Oe) => {
            const _e = Oe;
            _e.geometry && _e.geometry.dispose();
            const pt = Array.isArray(_e.material) ? _e.material : _e.material ? [_e.material] : [];
            for (const ln of pt) {
              for (const zn of Object.values(ln))
                zn && typeof zn.dispose == "function" && zn.dispose();
              ln.dispose();
            }
          }), se.dispose(), se.domElement.parentNode === H && H.removeChild(se.domElement), x.current = null;
        };
      } catch (R) {
        w || (y(`3D preview unavailable: ${String(R)}`), S(!1));
      }
    })(), () => {
      w = !0, N?.();
    };
  }, [e, t, n, l, a, d, c]), s.jsx("div", { "data-testid": `model3d-viewer-${n}`, children: s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(q, { tone: "info", children: "3D TURNTABLE" }), h && s.jsxs(s.Fragment, { children: [s.jsxs(q, { className: "dp-mono", children: [h.triangles.toLocaleString(), " tris"] }), s.jsxs(q, { className: "dp-mono", children: [h.vertices.toLocaleString(), " verts"] }), s.jsxs(q, { className: "dp-mono", children: [h.materials, " mat"] }), s.jsx(Y, { role: "meta", className: "dp-mono", children: We(h.bytes) })] })] }), actions: s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [a && s.jsxs(s.Fragment, { children: [s.jsx(Z, { type: "button", size: "sm", variant: d === "old" ? "primary" : "quiet", onClick: () => m("old"), children: "Before" }), s.jsx(Z, { type: "button", size: "sm", variant: d === "new" ? "primary" : "quiet", onClick: () => m("new"), children: "After" })] }), s.jsx(Z, { type: "button", size: "sm", variant: o ? "primary" : "quiet", onClick: () => r((w) => !w), "data-testid": "model3d-wireframe-btn", children: "Wireframe" }), s.jsx(Z, { type: "button", size: "sm", variant: c ? "primary" : "quiet", onClick: () => u((w) => !w), children: "Bounds" })] }), children: s.jsxs("div", { style: { position: "relative", minHeight: 340, background: "var(--dp-well)" }, children: [g && s.jsx("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }, children: s.jsx(wt, { label: "Loading Three.js 3D turntable..." }) }), z && s.jsx("div", { style: { padding: 10 }, children: s.jsx(Gt, { tone: "danger", children: z }) }), s.jsx("div", { ref: i, style: { width: "100%", height: 340 } })] }) }) });
}
function M2(e, t) {
  const n = wi(e);
  return t === "video" ? n === "webm" ? "video/webm" : "video/mp4" : n === "wav" ? "audio/wav" : n === "ogg" ? "audio/ogg" : n === "flac" ? "audio/flac" : "audio/mpeg";
}
function R2({ client: e, repoId: t, path: n, kind: l, baseRev: a, headRev: i, sizeBefore: o, sizeAfter: r }) {
  const [c, u] = v.useState(null), [d, m] = v.useState(null), [h, f] = v.useState(null), g = v.useRef([]), S = v.useRef(null);
  v.useEffect(() => {
    let y = !1;
    for (const x of g.current)
      URL.revokeObjectURL(x);
    g.current = [], u(null), m(null), f(null);
    const p = M2(n, l);
    return (async () => {
      try {
        const x = async (T) => {
          const N = await e.getBlobBytes(t, T, n), _ = new Uint8Array(N.byteLength);
          _.set(N);
          const R = URL.createObjectURL(new Blob([_.buffer], { type: p }));
          return g.current.push(R), { url: R, bytes: _ };
        }, [b, w] = await Promise.all([
          a ? x(a).catch(() => null) : Promise.resolve(null),
          x(i).catch(() => null)
        ]);
        if (y)
          return;
        if (b && u(b.url), w && (m(w.url), l === "audio" && S.current)) {
          const T = S.current, N = T.getContext("2d");
          if (N) {
            const _ = T.width, R = T.height, H = getComputedStyle(T), D = H.getPropertyValue("--dp-well").trim() || H.getPropertyValue("--xeno-viewport").trim() || "Canvas", ee = H.getPropertyValue("--dp-ink").trim() || H.getPropertyValue("--xeno-text").trim() || "CanvasText";
            N.fillStyle = D, N.fillRect(0, 0, _, R), N.fillStyle = ee;
            const X = Math.max(1, Math.floor(w.bytes.length / _));
            for (let re = 0; re < _; re++) {
              let M = 0;
              const C = re * X;
              for (let B = 0; B < X && C + B < w.bytes.length; B += 4) {
                const K = Math.abs(w.bytes[C + B] - 128) / 128;
                K > M && (M = K);
              }
              const L = Math.max(2, M * (R - 8));
              N.fillRect(re, (R - L) / 2, 1, L);
            }
          }
        }
      } catch (x) {
        y || f(String(x));
      }
    })(), () => {
      y = !0;
      for (const x of g.current)
        URL.revokeObjectURL(x);
      g.current = [];
    };
  }, [e, t, n, l, a, i]);
  const z = Cr(o, r);
  return s.jsx("div", { "data-testid": `media-diff-${n}`, children: s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(q, { tone: "info", children: l.toUpperCase() }), s.jsx("span", { className: "dp-mono", style: { fontSize: 12, textTransform: "none" }, children: n }), r !== void 0 && s.jsx(Y, { role: "meta", className: "dp-mono", children: We(r) }), a && s.jsx(q, { children: z.text })] }), children: s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10, padding: 10 }, children: [h && s.jsx(Gt, { tone: "danger", children: h }), l === "audio" && s.jsx("canvas", { ref: S, width: 560, height: 64, style: { width: "100%", height: 64, border: "1px solid var(--dp-border)" } }), s.jsxs("div", { style: { display: "grid", gridTemplateColumns: c && d ? "1fr 1fr" : "1fr", gap: 10 }, children: [c && s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsx(q, { tone: "error", children: "Before" }), l === "video" ? s.jsx("video", { src: c, controls: !0, style: { width: "100%", maxHeight: 320, background: "var(--dp-well)" } }) : s.jsx("audio", { src: c, controls: !0, style: { width: "100%" } })] }), d && s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsx(q, { tone: "success", children: "After" }), l === "video" ? s.jsx("video", { src: d, controls: !0, style: { width: "100%", maxHeight: 320, background: "var(--dp-well)" } }) : s.jsx("audio", { src: d, controls: !0, style: { width: "100%" } })] })] })] }) }) });
}
function O2({ client: e, repoId: t, path: n, baseRev: l, headRev: a, sizeBefore: i, sizeAfter: o, lock: r, onOpenInUnrealDiff: c }) {
  const [u, d] = v.useState(null), [m, h] = v.useState(null), [f, g] = v.useState(!0), [S, z] = v.useState(null);
  v.useEffect(() => {
    let T = !1;
    return g(!0), Promise.all([
      l ? e.getAssetMeta(t, l, n).catch(() => null) : Promise.resolve(null),
      e.getAssetMeta(t, a, n).catch(() => null)
    ]).then(([N, _]) => {
      T || (d(N), h(_), g(!1));
    }), () => {
      T = !0;
    };
  }, [e, t, n, l, a]);
  const { addedImports: y, removedImports: p } = v.useMemo(() => {
    const T = new Set(u?.ue?.imports ?? []), N = new Set(m?.ue?.imports ?? []);
    return {
      addedImports: [...N].filter((_) => !T.has(_)),
      removedImports: [...T].filter((_) => !N.has(_))
    };
  }, [u, m]), x = Cr(i ?? u?.size_bytes, o ?? m?.size_bytes), b = m?.ue ?? u?.ue, w = async () => {
    if (c) {
      const T = await c({ repoId: t, path: n, fromRev: l, toRev: a });
      z(T.launched ? "Launched Unreal Engine Asset Diff." : T.reason ?? "No local Unreal clone matched.");
    } else
      z(`Run locally: xeno-depot diff ${t} --path "${n}" --to ${Ze(a)}`);
  };
  return s.jsx("div", { "data-testid": `uasset-diff-${n}`, children: s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6, flexWrap: "wrap" }, children: [s.jsx(q, { tone: "info", children: "UNREAL ASSET" }), s.jsx("span", { className: "dp-mono", style: { fontSize: 12, textTransform: "none" }, children: n }), b?.version_label && s.jsx(q, { className: "dp-mono", children: b.version_label }), b?.asset_class && s.jsx(q, { children: b.asset_class }), s.jsx("span", { "data-testid": "uasset-delta-badge", children: s.jsxs(q, { tone: x.warn ? "warning" : "neutral", children: [x.warn && s.jsx(le, { name: "alert", size: 11 }), " ", x.text] }) }), r && s.jsxs(q, { tone: "warning", children: [s.jsx(le, { name: "lock", size: 11 }), " Locked by ", gn(r.owner)] })] }), actions: s.jsx(Z, { type: "button", size: "sm", variant: "primary", leadingIcon: I("external"), onClick: () => void w(), "data-testid": "open-unreal-diff-btn", children: "Open in Unreal Diff" }), children: s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10, padding: 10 }, children: [S && s.jsx(Gt, { className: "dp-mono", icon: I("check"), children: S }), f ? s.jsx(wt, { label: "Inspecting `.uasset` header (bounded ≤ 192 KiB Range read)..." }) : s.jsxs(s.Fragment, { children: [s.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }, children: [s.jsx(Sn, { label: "Size", value: s.jsxs("span", { className: "dp-mono", children: [u ? `${We(u.size_bytes)} → ` : "", We(m?.size_bytes ?? o)] }) }), s.jsx(Sn, { label: "UE Header", value: s.jsx("span", { className: "dp-mono", children: b ? b.magic_valid ? b.version_label : "Non-standard magic" : "Metadata pending" }) }), s.jsx(Sn, { label: "Names / Exports / Imports", value: s.jsx("span", { className: "dp-mono", children: b ? `${b.name_count ?? "—"} / ${b.export_count ?? "—"} / ${b.import_count ?? "—"}` : "—" }) }), s.jsx(Sn, { label: "Range Budget", value: s.jsxs("span", { className: "dp-mono", children: [m?.bytes_read !== void 0 ? `${We(m.bytes_read)} (${m.range_reads ?? 1} reads)` : "—", m?.partial_header ? " · partial" : ""] }) })] }), x.warn && s.jsxs(Gt, { tone: "danger", icon: I("alert"), children: ["Size regression alert: asset grew by ", x.text, " (≥ 25 MiB threshold). Verify texture compression / mipmaps before merge."] }), (y.length > 0 || p.length > 0) && s.jsxs("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }, children: [s.jsx(ti, { title: s.jsx("span", { style: { color: "var(--dp-ok)" }, children: "Added Dependencies" }), badge: s.jsx(q, { tone: "success", children: y.length }), collapsible: !1, children: s.jsx("div", { className: "dp-mono", style: { fontSize: 11.5, maxHeight: 120, overflowY: "auto" }, children: y.length === 0 ? s.jsx(qh, { children: "None" }) : y.map((T) => s.jsxs("div", { children: ["+ ", T] }, T)) }) }), s.jsx(ti, { title: s.jsx("span", { style: { color: "var(--dp-err)" }, children: "Removed Dependencies" }), badge: s.jsx(q, { tone: "error", children: p.length }), collapsible: !1, children: s.jsx("div", { className: "dp-mono", style: { fontSize: 11.5, maxHeight: 120, overflowY: "auto" }, children: p.length === 0 ? s.jsx(qh, { children: "None" }) : p.map((T) => s.jsxs("div", { children: ["- ", T] }, T)) }) })] }), !l && (m?.ue?.imports?.length ?? 0) > 0 && s.jsx(ti, { title: "Package Dependencies", badge: s.jsx(q, { children: m.ue.imports.length }), collapsible: !1, children: s.jsx("div", { className: "dp-mono", style: { fontSize: 11.5, maxHeight: 140, overflowY: "auto" }, children: m.ue.imports.map((T) => s.jsx("div", { children: T }, T)) }) })] })] }) }) });
}
function zg({ client: e, repoId: t, baseRev: n, headRev: l, change: a, lock: i, onOpenInUnrealDiff: o }) {
  const r = js(a.path, a.binary);
  if (r === "image")
    return s.jsx(T2, { client: e, repoId: t, path: a.path, baseRev: n, headRev: l, action: a.action, sizeBefore: a.size_before ?? a.from_size, sizeAfter: a.size_after ?? a.size });
  if (r === "model")
    return s.jsx(E2, { client: e, repoId: t, path: a.path, rev: l, baseRev: a.action === "added" ? void 0 : n });
  if (r === "audio" || r === "video")
    return s.jsx(R2, { client: e, repoId: t, path: a.path, kind: r, baseRev: a.action === "added" ? void 0 : n, headRev: l, sizeBefore: a.size_before ?? a.from_size, sizeAfter: a.size_after ?? a.size });
  if (r === "uasset")
    return s.jsx(O2, { client: e, repoId: t, path: a.path, baseRev: a.action === "added" ? void 0 : n, headRev: l, sizeBefore: a.size_before ?? a.from_size, sizeAfter: a.size_after ?? a.size, lock: i, onOpenInUnrealDiff: o });
  const c = Cr(a.size_before ?? a.from_size, a.size_after ?? a.size);
  return s.jsx(ne, { showHeader: !1, children: s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", padding: 10 }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(q, { children: "BINARY FILE" }), s.jsx("span", { className: "dp-mono", children: a.path }), s.jsx("span", { className: "dp-mono", children: s.jsxs(Y, { role: "meta", children: [We(a.size_before ?? a.from_size), " → ", We(a.size_after ?? a.size)] }) }), s.jsx(q, { tone: c.warn ? "warning" : "neutral", children: c.text }), i && s.jsxs(q, { tone: "warning", children: [s.jsx(le, { name: "lock", size: 11 }), " Locked by ", gn(i.owner)] })] }), a.sha256_after && s.jsx("span", { className: "dp-mono", children: s.jsxs(Y, { role: "meta", children: ["sha256:", a.sha256_after.slice(0, 14), "…"] }) })] }) });
}
const A2 = 4 * 1024 * 1024;
function D2({ client: e, repoId: t, rev: n, mode: l, currentPath: a, lineStart: i, lineEnd: o, locks: r, showBlame: c, onToggleBlame: u, onOpenDir: d, onOpenFile: m, onSelectLines: h, onCopyPermalink: f, onNavigateRev: g, onSymbolsChange: S, onOpenInUnrealDiff: z }) {
  const [y, p] = v.useState([]), [x, b] = v.useState(null), [w, T] = v.useState(void 0), [N, _] = v.useState(null), [R, H] = v.useState(!1), [D, ee] = v.useState(0), [X, re] = v.useState(!1), [M, C] = v.useState(null), [L, B] = v.useState(!1), [K, J] = v.useState(!1), [he, se] = v.useState(null), G = v.useMemo(() => {
    const Q = /* @__PURE__ */ new Map();
    for (const Re of r)
      Q.set(Re.path, Re);
    return Q;
  }, [r]);
  v.useEffect(() => {
    if (l !== "tree" || !t || !n)
      return;
    let Q = !1;
    return J(!0), se(null), b(null), T(void 0), S?.([]), e.listTree(t, n, a).then(async (Re) => {
      if (Q)
        return;
      const ie = [...Re.entries].sort((O, Fe) => O.kind !== Fe.kind ? O.kind === "directory" ? -1 : 1 : O.name.localeCompare(Fe.name));
      p(ie);
      const Pe = ie.find((O) => O.kind === "file" && /^readme(?:\.md|\.markdown)?$/i.test(O.name));
      if (Pe && (Pe.size ?? 0) <= 512 * 1024)
        try {
          const O = await e.getBlobBytes(t, n, Pe.path);
          !Q && !O.includes(0) && (T(Pe.path), b(new TextDecoder("utf-8", { fatal: !1 }).decode(O)));
        } catch {
        }
    }).catch((Re) => {
      Q || se(String(Re));
    }).finally(() => {
      Q || J(!1);
    }), () => {
      Q = !0;
    };
  }, [l, e, t, n, a, S]);
  const ce = v.useMemo(() => js(a, R), [a, R]);
  v.useEffect(() => {
    if (l !== "blob" || !t || !n || !a)
      return;
    const Q = js(a);
    if (Q === "image" || Q === "model" || Q === "audio" || Q === "video" || Q === "uasset") {
      _(null), H(!0), S?.([]);
      return;
    }
    let Re = !1;
    return J(!0), se(null), _(null), H(!1), C(null), e.getBlobBytes(t, n, a).then((ie) => {
      if (Re)
        return;
      if (ee(ie.byteLength), ie.byteLength > A2 || ie.subarray(0, 8192).includes(0)) {
        H(!0), S?.([]);
        return;
      }
      const O = new TextDecoder("utf-8", { fatal: !1 }).decode(ie);
      _(O), S?.(Gb(O, a));
    }).catch((ie) => {
      Re || se(String(ie));
    }).finally(() => {
      Re || J(!1);
    }), () => {
      Re = !0;
    };
  }, [l, e, t, n, a, S]), v.useEffect(() => {
    if (l !== "blob" || !c || !t || !n || !a || R)
      return;
    let Q = !1;
    return B(!0), e.getBlame(t, n, a).then((Re) => {
      Q || C(Re.lines);
    }).catch(() => {
      Q || C([]);
    }).finally(() => {
      Q || B(!1);
    }), () => {
      Q = !0;
    };
  }, [l, c, e, t, n, a, R]);
  const we = v.useMemo(() => {
    const Q = a.split("/").filter(Boolean);
    return Q.map((Re, ie) => ({
      name: Re,
      path: Q.slice(0, ie + 1).join("/"),
      isLast: ie === Q.length - 1
    }));
  }, [a]), Ke = v.useMemo(() => {
    const Q = a.split("/").filter(Boolean);
    return Q.pop(), Q.join("/");
  }, [a]);
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [s.jsx(Z, { type: "button", variant: "quiet", size: "xs", onClick: () => d(""), children: "root" }), we.map((Q) => s.jsxs(nl.Fragment, { children: [s.jsx("span", { className: "dp-crumb-sep", children: "/" }), s.jsx(Z, { type: "button", variant: "quiet", size: "xs", className: "dp-mono", disabled: Q.isLast && l === "blob", onClick: () => Q.isLast && l === "blob" ? void 0 : d(Q.path), children: Q.name })] }, Q.path)), a && s.jsx(Z, { type: "button", variant: "ghost", size: "xs", leadingIcon: I("arrow-up"), onClick: () => d(Ke), "data-testid": "tree-up-btn", children: "Up" })] }), he && s.jsx(Yn, { message: he }), l === "tree" ? s.jsxs(s.Fragment, { children: [s.jsx(ne, { showHeader: !1, children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Name" }), s.jsx(ue, { children: "Kind" }), s.jsx(ue, { children: "Size" }), s.jsx(ue, { children: "Lock" })] }) }), s.jsx(Hn, { children: K && y.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 4, children: s.jsx(wt, { label: "Loading directory..." }) }) }) : y.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 4, children: s.jsx(mt, { title: "This directory is empty.", icon: s.jsx(le, { name: "folder", size: 14 }) }) }) }) : y.map((Q) => {
    const Re = G.get(Q.path);
    return s.jsxs(ze, { style: { cursor: "pointer" }, onClick: () => Q.kind === "directory" ? d(Q.path) : m(Q.path), children: [s.jsx(P, { children: s.jsxs("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { display: "inline-flex", alignItems: "center", gap: 6, padding: 0, maxWidth: "none" }, "data-testid": `tree-entry-${Q.name}`, onClick: (ie) => {
      ie.stopPropagation(), Q.kind === "directory" ? d(Q.path) : m(Q.path);
    }, children: [Q.kind === "directory" ? s.jsx(le, { name: "folder", size: 14 }) : s.jsx("span", { style: { color: "var(--dp-ink-muted)", display: "inline-flex" }, children: s.jsx(le, { name: "file-code", size: 14 }) }), s.jsx("span", { children: Q.name })] }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: Q.kind }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", className: "dp-mono", children: Q.kind === "directory" ? "—" : We(Q.size) }) }), s.jsx(P, { children: Re || Q.locked_by ? s.jsx(q, { tone: "warning", children: s.jsxs("span", { className: "dp-row", style: { gap: 4 }, children: [s.jsx(le, { name: "lock", size: 11 }), " Locked"] }) }) : s.jsx(Y, { role: "meta", children: "—" }) })] }, Q.path);
  }) })] }) }) }), x !== null && s.jsx("div", { "data-testid": "readme-card", children: s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(le, { name: "file-text", size: 13 }), " ", w ?? "README.md"] }), children: s.jsx("div", { style: { padding: 12 }, children: s.jsx(pi, { markdown: x, client: e, repoId: t, rev: n, basePath: w, onNavigateRelative: (Q) => m(Q) }) }) }) })] }) : K ? s.jsx(wt, { label: `Loading file ${a}...` }) : R || ce === "image" || ce === "model" || ce === "audio" || ce === "video" || ce === "uasset" ? s.jsx(zg, { client: e, repoId: t, headRev: n, change: {
    path: a,
    action: "modified",
    binary: !0,
    size_after: D || void 0
  }, lock: G.get(a), onOpenInUnrealDiff: z }) : ce === "markdown" && !X && N !== null ? s.jsx(ne, { title: s.jsx("span", { className: "dp-mono", children: a }), actions: s.jsx(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("code"), onClick: () => re(!0), children: "Raw source" }), children: s.jsx("div", { style: { padding: 12 }, children: s.jsx(pi, { markdown: N, client: e, repoId: t, rev: n, basePath: a, onNavigateRelative: (Q) => m(Q) }) }) }) : N !== null ? s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [ce === "markdown" && s.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: s.jsx(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("file-text"), onClick: () => re(!1), children: "Rendered Markdown" }) }), s.jsx(C2, { path: a, rev: n, text: N, lineStart: i, lineEnd: o, showBlame: c, blameLines: M, blameLoading: L, onToggleBlame: u, onSelectLines: h, onCopyPermalink: f, onNavigateRev: g })] }) : null] });
}
function $2(e, t) {
  if (e.length > 2e3 || t.length > 2e3)
    return {
      oldWords: [{ text: e, changed: !1 }],
      newWords: [{ text: t, changed: !1 }]
    };
  let n = 0;
  const l = Math.min(e.length, t.length);
  for (; n < l && e.charCodeAt(n) === t.charCodeAt(n); )
    n++;
  let a = 0;
  for (; a < l - n && e.charCodeAt(e.length - 1 - a) === t.charCodeAt(t.length - 1 - a); )
    a++;
  const i = e.length - a, o = t.length - a, r = [];
  n > 0 && r.push({ text: e.slice(0, n), changed: !1 }), i > n && r.push({ text: e.slice(n, i), changed: !0 }), a > 0 && r.push({ text: e.slice(i), changed: !1 });
  const c = [];
  return n > 0 && c.push({ text: t.slice(0, n), changed: !1 }), o > n && c.push({ text: t.slice(n, o), changed: !0 }), a > 0 && c.push({ text: t.slice(o), changed: !1 }), { oldWords: r, newWords: c };
}
const L2 = /^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/;
function B2(e) {
  const t = [], n = [], l = [], a = [];
  let i = 0, o = 0;
  if (!e.patch)
    return { change: e, unified: t, split: n, additions: i, deletions: o, hunkIndicesUnified: l, hunkIndicesSplit: a };
  const r = e.patch.split(/\r?\n/);
  let c = 0, u = 0;
  const d = [], m = [], h = () => {
    if (d.length === 0 && m.length === 0)
      return;
    const f = Math.max(d.length, m.length);
    for (let g = 0; g < f; g++) {
      const S = d[g], z = m[g];
      if (S && z) {
        const { oldWords: y, newWords: p } = $2(S.text, z.text);
        t[S.uIdx].words = y, t[z.uIdx].words = p, n.push({
          kind: "pair",
          left: { kind: "del", line: S.line, text: S.text, words: y },
          right: { kind: "add", line: z.line, text: z.text, words: p }
        });
      } else S ? n.push({ kind: "pair", left: { kind: "del", line: S.line, text: S.text } }) : z && n.push({ kind: "pair", right: { kind: "add", line: z.line, text: z.text } });
    }
    d.length = 0, m.length = 0;
  };
  for (let f = 0; f < r.length; f++) {
    const g = r[f];
    if (g.startsWith("diff --git") || g.startsWith("--- ") || g.startsWith("+++ ") || g.startsWith("index "))
      continue;
    const S = L2.exec(g);
    if (S) {
      h(), c = Number(S[1]), u = Number(S[2]), l.push(t.length), t.push({ kind: "hunk", oldLine: null, newLine: null, text: g }), a.push(n.length), n.push({ kind: "hunk", hunkText: g });
      continue;
    }
    if (g.startsWith("-")) {
      const z = g.slice(1), y = t.length;
      t.push({ kind: "del", oldLine: c, newLine: null, text: z }), d.push({ line: c, text: z, uIdx: y }), c++, o++;
    } else if (g.startsWith("+")) {
      const z = g.slice(1), y = t.length;
      t.push({ kind: "add", oldLine: null, newLine: u, text: z }), m.push({ line: u, text: z, uIdx: y }), u++, i++;
    } else if (g.startsWith(" ")) {
      h();
      const z = g.slice(1);
      t.push({ kind: "ctx", oldLine: c, newLine: u, text: z }), n.push({
        kind: "pair",
        left: { kind: "ctx", line: c, text: z },
        right: { kind: "ctx", line: u, text: z }
      }), c++, u++;
    } else g.startsWith("\\ No newline");
  }
  return h(), { change: e, unified: t, split: n, additions: i, deletions: o, hunkIndicesUnified: l, hunkIndicesSplit: a };
}
function U2(e, t, n) {
  return !t || t.length === 0 ? e : t.map((l, a) => l.changed ? s.jsx("span", { className: n, children: l.text }, a) : s.jsx(nl.Fragment, { children: l.text }, a));
}
const H2 = nl.memo(function({ filePath: t, row: n, canComment: l, hasThread: a, annotationCount: i }) {
  if (n.kind === "hunk")
    return s.jsxs("div", { className: "dp-diff-line dp-diff-hunk", "data-dp-hunk": "1", "data-dp-file": t, children: [s.jsx("span", { className: "dp-diff-num", children: "…" }), s.jsx("span", { className: "dp-diff-num", children: "…" }), s.jsx("span", { className: "dp-diff-sign", children: "@@" }), s.jsx("span", { className: "dp-diff-code", children: n.text })] });
  const o = n.kind === "add" ? "dp-diff-line dp-diff-add" : n.kind === "del" ? "dp-diff-line dp-diff-del" : "dp-diff-line", r = n.kind === "add" ? "+" : n.kind === "del" ? "-" : " ", c = n.kind === "del" ? "old" : "new", u = n.kind === "del" ? n.oldLine : n.newLine, d = n.kind === "add" ? "dp-diff-wadd" : "dp-diff-wdel";
  return s.jsxs("div", { className: o, "data-dp-file": t, "data-dp-side": c, "data-dp-line": u ?? "", children: [s.jsx("span", { className: "dp-diff-num", children: n.oldLine ?? "" }), s.jsx("span", { className: "dp-diff-num", children: n.newLine ?? "" }), s.jsx("span", { className: "dp-diff-sign", children: l && u !== null ? s.jsx("button", { type: "button", className: "dp-diff-add-comment-btn", "aria-label": `Comment on ${t} line ${u}`, "data-dp-action": "comment", "data-dp-file": t, "data-dp-side": c, "data-dp-line": u, style: a || i > 0 ? { opacity: 1 } : void 0, children: i > 0 ? "!" : "+" }) : r }), s.jsx("span", { className: "dp-diff-code", children: n.kind === "ctx" ? n.text : U2(n.text, n.words, d) })] });
});
function Fh(e, t, n) {
  return !t || t.length === 0 ? e : t.map((l, a) => l.changed ? s.jsx("span", { className: n, children: l.text }, a) : s.jsx(nl.Fragment, { children: l.text }, a));
}
const q2 = nl.memo(function({ filePath: t, row: n, canComment: l, hasLeftThread: a, hasRightThread: i, rightAnnotationCount: o }) {
  if (n.kind === "hunk")
    return s.jsxs("div", { className: "dp-diff-line dp-diff-hunk", "data-dp-hunk": "1", "data-dp-file": t, children: [s.jsx("span", { className: "dp-diff-num", children: "…" }), s.jsx("span", { className: "dp-diff-num", children: "…" }), s.jsx("span", { className: "dp-diff-sign", children: "@@" }), s.jsx("span", { className: "dp-diff-code", children: n.hunkText ?? "" })] });
  const r = n.left, c = n.right, u = r?.kind === "del" ? "dp-diff-del" : "", d = c?.kind === "add" ? "dp-diff-add" : "";
  return s.jsxs("div", { className: "dp-diff-split", "data-dp-file": t, "data-dp-line": c?.line ?? r?.line ?? "", children: [s.jsx("span", { className: `dp-diff-num ${u}`, children: r?.line ?? "" }), s.jsx("span", { className: `dp-diff-sign ${u}`, children: l && r ? s.jsx("button", { type: "button", className: "dp-diff-add-comment-btn", "aria-label": `Comment on old ${t} line ${r.line}`, "data-dp-action": "comment", "data-dp-file": t, "data-dp-side": "old", "data-dp-line": r.line, style: a ? { opacity: 1 } : void 0, children: "+" }) : r?.kind === "del" ? "-" : "" }), s.jsx("span", { className: `dp-diff-code ${u}`, style: { borderRight: "1px solid var(--dp-border)" }, children: r ? r.kind === "del" ? Fh(r.text, r.words, "dp-diff-wdel") : r.text : "" }), s.jsx("span", { className: `dp-diff-num ${d}`, children: c?.line ?? "" }), s.jsx("span", { className: `dp-diff-sign ${d}`, children: l && c ? s.jsx("button", { type: "button", className: "dp-diff-add-comment-btn", "aria-label": `Comment on new ${t} line ${c.line}`, "data-dp-action": "comment", "data-dp-file": t, "data-dp-side": "new", "data-dp-line": c.line, style: i || o > 0 ? { opacity: 1 } : void 0, children: o > 0 ? "!" : "+" }) : c?.kind === "add" ? "+" : "" }), s.jsx("span", { className: `dp-diff-code ${d}`, children: c ? c.kind === "add" ? Fh(c.text, c.words, "dp-diff-wadd") : c.text : "" })] });
}), G2 = 2500, V2 = 50, Y2 = 10;
function Jh(e) {
  if (!e || typeof window > "u")
    return {};
  try {
    const t = window.localStorage.getItem(`depot:viewed:${e}`);
    return t ? JSON.parse(t) : {};
  } catch {
    return {};
  }
}
function X2(e, t) {
  if (!(!e || typeof window > "u"))
    try {
      window.localStorage.setItem(`depot:viewed:${e}`, JSON.stringify(t));
    } catch {
    }
}
function Ud({ client: e, repoId: t, baseRev: n, headRev: l, changes: a, locks: i = [], viewedScopeKey: o, comments: r = [], annotations: c = [], hunkJumpSignal: u, canComment: d = !1, canApplySuggestion: m = !1, onAddComment: h, onResolveThread: f, onApplySuggestion: g, onAnnotationFeedback: S, onOpenInUnrealDiff: z, onOpenFile: y }) {
  const [p, x] = v.useState("split"), [b, w] = v.useState(() => /* @__PURE__ */ new Set()), [T, N] = v.useState(() => Jh(o)), [_, R] = v.useState(null), [H, D] = v.useState(""), [ee, X] = v.useState(""), [re, M] = v.useState(!1), [C, L] = v.useState(!1), [B, K] = v.useState(null), [J, he] = v.useState(null), se = v.useRef(null), G = v.useRef(-1), ce = v.useRef(null);
  v.useEffect(() => {
    N(Jh(o));
  }, [o]);
  const we = v.useMemo(() => a.map(B2), [a]), Ke = v.useMemo(() => {
    const $ = /* @__PURE__ */ new Map(), j = /* @__PURE__ */ new Map(), k = [];
    for (const U of r) {
      if (!U.path || !U.line_start)
        continue;
      const te = U.thread_id || U.in_reply_to || U.comment_id, ae = j.get(te);
      ae ? ae.push(U) : (j.set(te, [U]), k.push(U));
    }
    for (const U of k) {
      const te = U.path, Se = `${U.side === "old" ? "old" : "new"}:${U.line_start}`;
      let fe = $.get(te);
      fe || (fe = /* @__PURE__ */ new Map(), $.set(te, fe));
      const tt = fe.get(Se) ?? [];
      tt.push(j.get(U.thread_id || U.comment_id) ?? [U]), fe.set(Se, tt);
    }
    return $;
  }, [r]), Q = v.useMemo(() => {
    const $ = /* @__PURE__ */ new Map();
    for (const j of c) {
      let k = $.get(j.path);
      k || (k = /* @__PURE__ */ new Map(), $.set(j.path, k));
      const U = k.get(j.start_line) ?? [];
      U.push(j), k.set(j.start_line, U);
    }
    return $;
  }, [c]), Re = v.useMemo(() => {
    const $ = /* @__PURE__ */ new Map();
    for (const j of i)
      $.set(j.path, j);
    return $;
  }, [i]), ie = v.useCallback(($) => {
    const j = $.sha256_after || `${$.action}:${$.size_after ?? 0}`;
    return T[$.path] === j;
  }, [T]), { unifiedItems: Pe, splitItems: O, totalUnifiedLines: Fe, totalSplitLines: W, totalAdditions: V, totalDeletions: Yt } = v.useMemo(() => {
    const $ = [], j = [];
    let k = 0, U = 0, te = 0, ae = 0;
    for (let Se = 0; Se < we.length; Se++) {
      const fe = we[Se];
      te += fe.additions, ae += fe.deletions;
      const tt = fe.change.path, Qn = b.has(tt) || ie(fe.change), hl = { kind: "file-header", fileIdx: Se, parsed: fe };
      if ($.push(hl), j.push(hl), Qn)
        continue;
      const Ci = js(tt, fe.change.binary);
      if (fe.change.binary || Ci === "image" || Ci === "model" || Ci === "audio" || Ci === "video" || Ci === "uasset" || !fe.change.patch) {
        const Cn = { kind: "binary-card", fileIdx: Se, parsed: fe };
        $.push(Cn), j.push(Cn);
        continue;
      }
      const Sa = Ke.get(tt), Ls = Q.get(tt);
      k += fe.unified.length;
      for (let Cn = 0; Cn < fe.unified.length; Cn++) {
        const Zn = fe.unified[Cn];
        $.push({ kind: "u-line", fileIdx: Se, filePath: tt, row: Zn });
        const _t = Zn.kind === "del" ? "old" : "new", kt = Zn.kind === "del" ? Zn.oldLine : Zn.newLine;
        if (kt !== null) {
          _t === "new" && Ls?.has(kt) && $.push({ kind: "inline-annotations", filePath: tt, line: kt, annotations: Ls.get(kt) });
          const Hd = `${_t}:${kt}`;
          Sa?.has(Hd) && $.push({ kind: "inline-threads", filePath: tt, side: _t, line: kt, threads: Sa.get(Hd) }), _ && _.filePath === tt && _.side === _t && _.line === kt && $.push({ kind: "inline-composer", filePath: tt, side: _t, line: kt });
        }
      }
      U += fe.split.length;
      for (let Cn = 0; Cn < fe.split.length; Cn++) {
        const Zn = fe.split[Cn];
        j.push({ kind: "s-line", fileIdx: Se, filePath: tt, row: Zn });
        const _t = Zn.right?.line, kt = Zn.left?.line;
        _t !== void 0 && Ls?.has(_t) && j.push({ kind: "inline-annotations", filePath: tt, line: _t, annotations: Ls.get(_t) }), kt !== void 0 && Sa?.has(`old:${kt}`) && j.push({ kind: "inline-threads", filePath: tt, side: "old", line: kt, threads: Sa.get(`old:${kt}`) }), _t !== void 0 && Sa?.has(`new:${_t}`) && j.push({ kind: "inline-threads", filePath: tt, side: "new", line: _t, threads: Sa.get(`new:${_t}`) }), _ && _.filePath === tt && (_.side === "old" && kt === _.line ? j.push({ kind: "inline-composer", filePath: tt, side: "old", line: kt }) : _.side === "new" && _t === _.line && j.push({ kind: "inline-composer", filePath: tt, side: "new", line: _t }));
      }
    }
    return {
      unifiedItems: $,
      splitItems: j,
      totalUnifiedLines: k,
      totalSplitLines: U,
      totalAdditions: te,
      totalDeletions: ae
    };
  }, [we, b, ie, Ke, Q, _]), Ye = p === "unified" ? Pe : O, Xn = p === "unified" ? Fe : W, et = Xn >= G2 || we.length >= V2, ye = v.useRef(Ye);
  ye.current = Ye;
  const Oe = v.useCallback(($) => {
    const j = ye.current[$];
    return !j || j.kind === "u-line" || j.kind === "s-line" ? 20 : j.kind === "file-header" ? 36 : j.kind === "binary-card" ? 340 : j.kind === "inline-annotations" ? 92 : j.kind === "inline-threads" ? 148 : 190;
  }, []), _e = Bd({
    count: et ? Ye.length : 0,
    getScrollElement: () => se.current,
    estimateSize: Oe,
    overscan: 8
  }), pt = v.useCallback(($, j, k) => {
    let U = 0;
    for (let te = 0; te < we.length; te++) {
      const ae = we[te], Se = ae.change.path;
      if (U += 36, b.has(Se) || ie(ae.change))
        continue;
      const fe = js(Se, ae.change.binary);
      if (ae.change.binary || fe === "image" || fe === "model" || fe === "audio" || fe === "video" || fe === "uasset" || !ae.change.patch) {
        U += 340;
        continue;
      }
      if (Se === j) {
        if ($ === "unified")
          for (let Qn = 0; Qn < ae.unified.length; Qn++) {
            const hl = ae.unified[Qn];
            if (hl.newLine === k || hl.oldLine === k)
              return U;
            U += 20;
          }
        else
          for (let Qn = 0; Qn < ae.split.length; Qn++) {
            const hl = ae.split[Qn];
            if (hl.right?.line === k || hl.left?.line === k)
              return U;
            U += 20;
          }
        return U;
      }
      U += ($ === "unified" ? ae.unified.length : ae.split.length) * 20;
    }
    return null;
  }, [we, b, ie]), ln = v.useCallback(($) => {
    if ($ === p)
      return;
    let j = null, k = null;
    if (et) {
      const U = se.current?.scrollTop ?? 0, te = _e.getVirtualItems();
      for (const ae of te) {
        if (ae.end <= U)
          continue;
        const Se = Ye[ae.index];
        if (Se?.kind === "u-line") {
          const fe = Se.row.newLine ?? Se.row.oldLine;
          if (fe !== null) {
            j = Se.filePath, k = fe;
            break;
          }
        }
        if (Se?.kind === "s-line") {
          const fe = Se.row.right?.line ?? Se.row.left?.line ?? null;
          if (fe !== null) {
            j = Se.filePath, k = fe;
            break;
          }
        }
      }
    } else if (se.current) {
      const U = se.current.getBoundingClientRect().top, te = se.current.querySelectorAll("[data-dp-file][data-dp-line]");
      for (const ae of te)
        if (ae.getBoundingClientRect().top >= U - 4) {
          j = ae.getAttribute("data-dp-file");
          const Se = Number(ae.getAttribute("data-dp-line"));
          k = Number.isFinite(Se) && Se > 0 ? Se : null;
          break;
        }
    }
    if (j && k !== null) {
      const U = et ? pt($, j, k) : null;
      et && U !== null && se.current && (se.current.scrollTop = U), ce.current = { file: j, line: k, offsetPx: U };
    }
    x($);
  }, [p, et, _e, Ye, pt]);
  v.useLayoutEffect(() => {
    const $ = ce.current;
    if (!$)
      return;
    ce.current = null;
    const j = se.current;
    if (j)
      if (et) {
        if ($.offsetPx !== null) {
          Math.abs(j.scrollTop - $.offsetPx) > 2 && (j.scrollTop = $.offsetPx);
          return;
        }
        let k = -1;
        for (let U = 0; U < Ye.length; U++) {
          const te = Ye[U];
          if (te.kind === "u-line" && te.filePath === $.file && (te.row.newLine === $.line || te.row.oldLine === $.line) || te.kind === "s-line" && te.filePath === $.file && (te.row.right?.line === $.line || te.row.left?.line === $.line)) {
            k = U;
            break;
          }
        }
        if (k >= 0) {
          let U = 0;
          for (let te = 0; te < k; te++)
            U += Oe(te);
          Math.abs(j.scrollTop - U) > 2 && (j.scrollTop = U);
        }
      } else
        j.querySelector(`[data-dp-file="${CSS.escape($.file)}"][data-dp-line="${$.line}"]`)?.scrollIntoView({ block: "start" });
  }, [p, Ye, et, Oe]), v.useEffect(() => {
    if (!u)
      return;
    const $ = [];
    for (let te = 0; te < Ye.length; te++) {
      const ae = Ye[te];
      (ae.kind === "u-line" && ae.row.kind === "hunk" || ae.kind === "s-line" && ae.row.kind === "hunk") && $.push(te);
    }
    if ($.length === 0)
      return;
    const j = G.current, k = u.dir === "next" ? (j + 1) % $.length : (j - 1 + $.length) % $.length;
    G.current = k;
    const U = $[k];
    et ? _e.scrollToIndex(U, { align: "start" }) : se.current && se.current.querySelectorAll('[data-dp-hunk="1"]')[k]?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [u, Ye, et, _e]);
  const zn = v.useCallback(($) => {
    const j = $.target?.closest("[data-dp-action]");
    if (!j)
      return;
    if (j.getAttribute("data-dp-action") === "comment") {
      const U = j.getAttribute("data-dp-file") ?? "", te = j.getAttribute("data-dp-side") === "old" ? "old" : "new", ae = Number(j.getAttribute("data-dp-line") ?? "0");
      U && ae > 0 && (R({ filePath: U, side: te, line: ae }), D(""), X(""));
    }
  }, []), Ds = ($) => {
    w((j) => {
      const k = new Set(j);
      return k.has($) ? k.delete($) : k.add($), k;
    });
  }, Nr = ($) => {
    const j = $.sha256_after || `${$.action}:${$.size_after ?? 0}`;
    N((k) => {
      const U = { ...k };
      return U[$.path] === j ? delete U[$.path] : U[$.path] = j, X2(o, U), U;
    });
  }, _i = () => {
    if (we.length > Y2 && !C) {
      L(!0);
      return;
    }
    L(!1), w(/* @__PURE__ */ new Set());
  }, $s = async ($) => {
    if ($.preventDefault(), !(!_ || !h || !H.trim())) {
      M(!0);
      try {
        await h({
          path: _.filePath,
          side: _.side,
          line_start: _.line,
          line_end: _.line,
          body: H.trim(),
          suggested_patch: ee.trim() ? ee : void 0
        }), R(null), D(""), X("");
      } finally {
        M(!1);
      }
    }
  }, zi = ($, j) => {
    if ($.kind === "file-header") {
      const k = $.parsed, U = k.change.path, te = ie(k.change), ae = b.has(U) || te;
      return s.jsxs("div", { className: "dp-diff-file-hdr", "data-testid": `diff-file-${U}`, children: [s.jsxs("div", { className: "dp-row", style: { gap: 6, minWidth: 0 }, children: [s.jsx(Va, { type: "button", variant: "ghost", size: "xs", icon: I(ae ? "chevron-right" : "chevron-down"), iconSize: 13, "aria-expanded": !ae, "aria-label": `Toggle ${U}`, onClick: () => Ds(U) }), s.jsx(q, { children: k.change.action }), s.jsx("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { maxWidth: "none", fontSize: 12 }, onClick: () => y?.(U), title: U, children: U }), k.additions > 0 && s.jsxs(q, { tone: "success", className: "dp-mono", children: ["+", k.additions] }), k.deletions > 0 && s.jsxs(q, { tone: "error", className: "dp-mono", children: ["-", k.deletions] }), k.change.binary && s.jsx(q, { tone: "info", children: "BINARY" }), k.change.size_after !== void 0 && s.jsx("span", { className: "dp-mono", children: s.jsx(Y, { role: "meta", children: We(k.change.size_after) }) })] }), s.jsxs("label", { className: "dp-row", style: { gap: 5, fontSize: 11.5, cursor: "pointer" }, children: [s.jsx("input", { type: "checkbox", checked: te, onChange: () => Nr(k.change), "data-testid": `diff-viewed-${U}` }), s.jsx("span", { children: "Viewed" })] })] }, j);
    }
    if ($.kind === "binary-card")
      return s.jsx("div", { style: { padding: 10, background: "var(--dp-ground)", borderBottom: "1px solid var(--dp-border)" }, children: s.jsx(zg, { client: e, repoId: t, baseRev: n, headRev: l, change: $.parsed.change, lock: Re.get($.parsed.change.path), onOpenInUnrealDiff: z }) }, j);
    if ($.kind === "u-line") {
      const k = $.row.kind === "del" ? "old" : "new", U = $.row.kind === "del" ? $.row.oldLine : $.row.newLine, te = U !== null && !!Ke.get($.filePath)?.has(`${k}:${U}`), ae = k === "new" && U !== null ? Q.get($.filePath)?.get(U)?.length ?? 0 : 0;
      return s.jsx(H2, { filePath: $.filePath, row: $.row, canComment: d, hasThread: te, annotationCount: ae }, j);
    }
    if ($.kind === "s-line") {
      const k = $.row.left?.line, U = $.row.right?.line, te = Ke.get($.filePath), ae = k !== void 0 && !!te?.has(`old:${k}`), Se = U !== void 0 && !!te?.has(`new:${U}`), fe = U !== void 0 ? Q.get($.filePath)?.get(U)?.length ?? 0 : 0;
      return s.jsx(q2, { filePath: $.filePath, row: $.row, canComment: d, hasLeftThread: ae, hasRightThread: Se, rightAnnotationCount: fe }, j);
    }
    return $.kind === "inline-annotations" ? s.jsx("div", { style: {
      padding: "8px 14px",
      background: "var(--dp-surface)",
      borderTop: "1px solid var(--dp-border)",
      borderBottom: "1px solid var(--dp-border)",
      display: "flex",
      flexDirection: "column",
      gap: 6
    }, "data-testid": `inline-annotations-${$.filePath}-${$.line}`, children: $.annotations.map((k, U) => s.jsx(ne, { showHeader: !1, children: s.jsxs("div", { style: { padding: 8 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx("span", { style: { display: "inline-flex", color: k.severity === "error" ? "var(--dp-err)" : "var(--dp-warn)" }, children: s.jsx(le, { name: "alert", size: 13 }) }), s.jsx(q, { tone: k.severity === "error" ? "error" : "warning", children: k.severity.toUpperCase() }), s.jsx("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: k.rule_id }), s.jsxs(Y, { role: "meta", children: ["L", k.start_line] })] }), S && s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [s.jsxs(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("alert"), "data-testid": `ann-please-fix-${k.rule_id}-${k.start_line}`, onClick: () => {
      S(k, "please_fix").then(() => he(`Marked ${k.rule_id} at L${k.start_line} as "Please fix"`));
    }, children: ["Please fix ", k.please_fix_count ? `(${k.please_fix_count})` : ""] }), s.jsxs(Z, { type: "button", variant: "ghost", size: "xs", leadingIcon: I("x"), "data-testid": `ann-not-useful-${k.rule_id}-${k.start_line}`, onClick: () => {
      S(k, "not_useful").then(() => he(`Recorded "Not useful" telemetry for ${k.rule_id}`));
    }, children: ["Not useful ", k.not_useful_count ? `(${k.not_useful_count})` : ""] })] })] }), s.jsx("div", { style: { marginTop: 4, fontSize: 12.5 }, children: k.message })] }) }, `${k.rule_id}-${U}`)) }, j) : $.kind === "inline-threads" ? s.jsx("div", { style: {
      padding: "8px 16px",
      background: "var(--dp-surface)",
      borderTop: "1px solid var(--dp-border)",
      borderBottom: "1px solid var(--dp-border)",
      display: "flex",
      flexDirection: "column",
      gap: 8
    }, children: $.threads.map((k) => {
      const U = k[0], te = !!U.resolved_by;
      return s.jsx(ne, { showHeader: !1, children: s.jsxs("div", { style: { padding: 10 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", marginBottom: 6 }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx("span", { style: { display: "inline-flex", color: "var(--dp-accent)" }, children: s.jsx(le, { name: "comment", size: 12 }) }), s.jsxs("span", { className: "dp-mono", style: { fontSize: 11.5 }, children: [$.filePath, ":", $.line, " (", $.side, ")"] }), te && s.jsx(q, { tone: "success", children: "Resolved" })] }), f && s.jsx(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("check"), disabled: B === U.comment_id, onClick: () => {
        K(U.comment_id), f(U.comment_id, !te).finally(() => K(null));
      }, children: te ? "Reopen" : "Resolve thread" })] }), k.map((ae) => s.jsxs("div", { style: { padding: "6px 0", borderTop: "1px solid var(--dp-border)" }, children: [s.jsxs("div", { className: "dp-row", style: { fontSize: 11.5, marginBottom: 4 }, children: [s.jsx("strong", { children: gn(ae.author) }), s.jsx(Y, { role: "meta", children: Ct(ae.created_at) })] }), s.jsx(pi, { markdown: ae.body, client: e, repoId: t, rev: l }), ae.suggested_patch && s.jsx("div", { style: { marginTop: 6 }, children: s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 4 }, children: [s.jsx(le, { name: "file-diff", size: 12 }), " Suggested edit"] }), actions: m && g ? s.jsx(Z, { type: "button", variant: "primary", size: "xs", disabled: B === ae.comment_id, "data-testid": `apply-suggestion-${ae.comment_id}`, onClick: () => {
        K(ae.comment_id), g(ae.comment_id).finally(() => K(null));
      }, children: "Apply Suggestion" }) : void 0, children: s.jsx("pre", { className: "dp-mono", style: { margin: 0, padding: 8, background: "var(--dp-well)", overflowX: "auto", fontSize: 12 }, children: ae.suggested_patch }) }) })] }, ae.comment_id))] }) }, U.comment_id);
    }) }, j) : s.jsxs("form", { onSubmit: (k) => void $s(k), style: {
      padding: "10px 16px",
      background: "var(--dp-surface-elev)",
      borderTop: "1px solid var(--dp-accent)",
      borderBottom: "1px solid var(--dp-border)",
      display: "flex",
      flexDirection: "column",
      gap: 8
    }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("strong", { style: { fontSize: 12 }, children: ["Comment on ", s.jsxs("span", { className: "dp-mono", children: [$.filePath, ":", $.line] }), " (", $.side, ")"] }), s.jsx(Z, { type: "button", variant: "ghost", size: "xs", onClick: () => R(null), children: "Cancel" })] }), s.jsx(Ss, { placeholder: "Write review comment (GFM Markdown supported)...", value: H, onChange: (k) => D(k.target.value), "data-testid": "inline-comment-body", required: !0 }), s.jsx(Ss, { rows: 2, placeholder: "Optional replacement line(s) for 1-click Apply Suggestion...", value: ee, onChange: (k) => X(k.target.value), "data-testid": "inline-comment-suggestion" }), s.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: s.jsx(Z, { type: "submit", variant: "primary", size: "sm", disabled: re, "data-testid": "inline-comment-submit", children: re ? "Posting..." : "Post line comment" }) })] }, j);
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [s.jsxs("div", { className: "dp-diff-toolbar", children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsxs("strong", { children: [we.length, " changed file", we.length === 1 ? "" : "s"] }), s.jsxs(q, { tone: "success", className: "dp-mono", children: ["+", V] }), s.jsxs(q, { tone: "error", className: "dp-mono", children: ["-", Yt] }), et && s.jsx("span", { "data-testid": "diff-virtualized-badge", children: s.jsxs(q, { tone: "info", children: ["Virtualized (", Xn.toLocaleString(), " lines)"] }) })] }), s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(Z, { type: "button", variant: p === "split" ? "primary" : "secondary", size: "xs", leadingIcon: I("compare"), "aria-pressed": p === "split", onClick: () => ln("split"), "data-testid": "diff-mode-split", children: "Split" }), s.jsx(Z, { type: "button", variant: p === "unified" ? "primary" : "secondary", size: "xs", leadingIcon: I("file-diff"), "aria-pressed": p === "unified", onClick: () => ln("unified"), "data-testid": "diff-mode-unified", children: "Unified" }), s.jsx(Z, { type: "button", variant: "secondary", size: "xs", onClick: () => w(new Set(we.map(($) => $.change.path))), children: "Collapse all" }), s.jsx(Z, { type: "button", variant: "secondary", size: "xs", onClick: _i, children: C ? `Confirm expand ${we.length} files` : "Expand all" })] })] }), J && s.jsx(Gt, { icon: I("check"), role: "status", children: s.jsxs("span", { className: "dp-row", style: { justifyContent: "space-between", gap: 8 }, children: [s.jsx("span", { children: J }), s.jsx(Z, { type: "button", variant: "ghost", size: "xs", onClick: () => he(null), children: "Dismiss" })] }) }), s.jsx(ne, { showHeader: !1, children: s.jsx("div", { ref: se, style: { maxHeight: et ? "72vh" : void 0, overflowY: et ? "auto" : "visible" }, onClick: zn, "data-testid": "diff-scroll-container", children: Ye.length === 0 ? s.jsx(mt, { title: "No file changes in this diff.", icon: s.jsx(le, { name: "file-diff" }) }) : et ? s.jsx("div", { style: { height: _e.getTotalSize(), position: "relative", width: "100%" }, children: _e.getVirtualItems().map(($) => {
    const j = Ye[$.index], k = j?.kind === "u-line" || j?.kind === "s-line" || j?.kind === "file-header";
    return s.jsx("div", { "data-index": $.index, ref: k ? void 0 : _e.measureElement, style: {
      position: "absolute",
      top: 0,
      left: 0,
      width: "100%",
      height: j?.kind === "file-header" ? 36 : j?.kind === "u-line" || j?.kind === "s-line" ? 20 : void 0,
      transform: `translateY(${$.start}px)`
    }, children: zi(j, $.key) }, $.key);
  }) }) : Ye.map(($, j) => zi($, j)) }) })] });
}
function Q2({ client: e, repoId: t, branch: n, onOpenRev: l, onOpenChecks: a }) {
  const [i, o] = v.useState([]), [r, c] = v.useState(!0), [u, d] = v.useState(null);
  return v.useEffect(() => {
    let m = !1;
    return c(!0), d(null), e.listRevs(t, { branch: n, limit: 50 }).then((h) => {
      m || o(h.revs);
    }).catch((h) => {
      m || d(String(h));
    }).finally(() => {
      m || c(!1);
    }), () => {
      m = !0;
    };
  }, [e, t, n]), s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("h2", { style: { margin: 0, fontSize: 15 }, children: ["Revisions ", n ? `(${n})` : ""] }), s.jsxs(q, { className: "dp-mono", children: [i.length, " shown"] })] }), u && s.jsx(Yn, { message: u }), s.jsx(ne, { showHeader: !1, children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Revision" }), s.jsx(ue, { children: "Message" }), s.jsx(ue, { children: "Author" }), s.jsx(ue, { children: "Committed" }), s.jsx(ue, { children: "Actions" })] }) }), s.jsx(Hn, { children: r && i.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(wt, { label: "Loading revisions..." }) }) }) : i.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(mt, { title: "No revisions found.", icon: s.jsx(le, { name: "commit", size: 14 }) }) }) }) : i.map((m) => s.jsxs(ze, { "data-testid": `rev-row-${m.rev.slice(0, 8)}`, children: [s.jsx(P, { children: s.jsx(Z, { type: "button", variant: "quiet", size: "xs", className: "dp-mono", leadingIcon: I("commit"), onClick: () => l(m.rev), children: Ze(m.rev) }) }), s.jsx(P, { children: m.message || s.jsx(Y, { role: "meta", children: "(no message)" }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: gn(m.author) }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: Ct(m.committed_at) }) }), s.jsx(P, { children: s.jsx(Z, { type: "button", variant: "quiet", size: "xs", leadingIcon: I("shield-check"), onClick: () => a(m.rev), children: "Checks" }) })] }, m.rev)) })] }) }) })] });
}
function Z2({ client: e, repoId: t, rev: n, locks: l, hunkJumpSignal: a, onOpenChecks: i, onOpenFile: o, onOpenInUnrealDiff: r }) {
  const [c, u] = v.useState(null), [d, m] = v.useState([]), [h, f] = v.useState(!0), [g, S] = v.useState(null);
  v.useEffect(() => {
    let y = !1;
    return f(!0), S(null), Promise.all([
      e.getRev(t, n),
      e.getDiff(t, { to: n, format: "patch" }).catch(() => ({ repo_id: t, to: n, changes: [] }))
    ]).then(([p, x]) => {
      y || (u(p), m(x.changes));
    }).catch((p) => {
      y || S(String(p));
    }).finally(() => {
      y || f(!1);
    }), () => {
      y = !0;
    };
  }, [e, t, n]);
  const z = c?.parents?.[0];
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsx(ne, { showHeader: !1, children: s.jsx("div", { style: { padding: 12 }, children: s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(q, { tone: "info", className: "dp-mono", children: Ze(n) }), s.jsx("strong", { children: c?.message || "Revision" })] }), s.jsxs("div", { className: "dp-row", style: { fontSize: 12 }, children: [s.jsxs(Y, { role: "meta", children: ["Author: ", gn(c?.author)] }), s.jsxs(Y, { role: "meta", children: ["Committed: ", Ct(c?.committed_at)] }), z && s.jsxs(Y, { role: "meta", className: "dp-mono", children: ["Parent: ", Ze(z)] })] })] }), s.jsx(Z, { type: "button", variant: "secondary", size: "sm", leadingIcon: I("shield-check"), onClick: () => i(n), children: "Gate CI Checks" })] }) }) }), g && s.jsx(Yn, { message: g }), h ? s.jsx(wt, { label: "Loading Merkle diff..." }) : s.jsx(Ud, { client: e, repoId: t, baseRev: z, headRev: n, changes: d, locks: l, viewedScopeKey: `rev:${t}:${n}`, hunkJumpSignal: a, onOpenFile: o, onOpenInUnrealDiff: r })] });
}
function io(e) {
  return e === "passed" ? "success" : e === "failed" || e === "error" || e === "timed_out" ? "error" : e === "warning" || e === "running" || e === "queued" ? "warning" : "neutral";
}
function K2({ client: e, repoId: t, rev: n, onAnnotationFeedback: l }) {
  const [a, i] = v.useState([]), [o, r] = v.useState(null), [c, u] = v.useState(() => /* @__PURE__ */ new Set()), [d, m] = v.useState([]), [h, f] = v.useState(!1), [g, S] = v.useState(!0), [z, y] = v.useState(null);
  v.useEffect(() => {
    let b = !1;
    return S(!0), y(null), e.listChecks(t, n).then((w) => {
      b || (i(w.runs), r(w.runs[0]?.run_id ?? null));
    }).catch((w) => {
      b || y(String(w));
    }).finally(() => {
      b || S(!1);
    }), () => {
      b = !0;
    };
  }, [e, t, n]);
  const p = a.find((b) => b.run_id === o) ?? a[0] ?? null;
  v.useEffect(() => {
    if (!p || p.status !== "running" && p.status !== "queued") {
      f(!1);
      return;
    }
    const b = new AbortController();
    return f(!0), m([]), e.streamRunEvents(t, p.run_id, {
      signal: b.signal,
      onEvent: (w) => {
        m((T) => [...T.slice(-199), w]);
      }
    }).catch(() => {
    }).finally(() => {
      b.signal.aborted || f(!1);
    }), () => {
      b.abort();
    };
  }, [e, t, p?.run_id, p?.status]);
  const x = (b) => {
    u((w) => {
      const T = new Set(w);
      return T.has(b) ? T.delete(b) : T.add(b), T;
    });
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "checks-view", children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Gate CI Checks" }), s.jsx(q, { className: "dp-mono", children: Ze(n) }), h && s.jsxs(q, { tone: "info", children: [s.jsx(le, { name: "live", size: 11 }), " Live SSE"] })] }), s.jsxs(Y, { role: "meta", children: [a.length, " run", a.length === 1 ? "" : "s"] })] }), z && s.jsx(Gt, { tone: "danger", children: z }), g ? s.jsx(ne, { children: s.jsx(wt, { label: "Loading Gate CI check runs..." }) }) : a.length === 0 ? s.jsx(ne, { children: s.jsx(mt, { icon: s.jsx(le, { name: "check", size: 14 }), title: `No Gate CI runs recorded for revision ${Ze(n)}.` }) }) : s.jsxs("div", { style: { display: "grid", gridTemplateColumns: a.length > 1 ? "240px minmax(0, 1fr)" : "1fr", gap: 12 }, children: [a.length > 1 && s.jsx(ne, { title: "Runs", children: s.jsx(Q1, { role: "listbox", "aria-label": "Gate CI check runs", children: a.map((b) => s.jsx(Z1, { noIcon: !0, selected: b.run_id === p?.run_id, label: s.jsx("span", { className: "dp-mono", children: b.run_id.slice(0, 12) }), trailing: s.jsx(q, { tone: io(b.status), children: b.status }), onClick: () => r(b.run_id) }, b.run_id)) }) }), p && s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [s.jsx(ne, { children: s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [p.status === "passed" ? s.jsx("span", { style: { color: "var(--dp-ok)", display: "inline-flex" }, children: s.jsx(le, { name: "check", size: 16 }) }) : p.status === "failed" || p.status === "error" ? s.jsx("span", { style: { color: "var(--dp-err)", display: "inline-flex" }, children: s.jsx(le, { name: "x", size: 16 }) }) : s.jsx("span", { style: { color: "var(--dp-warn)", display: "inline-flex" }, children: s.jsx(le, { name: "clock", size: 16 }) }), s.jsx("strong", { className: "dp-mono", children: p.run_id }), s.jsx(q, { tone: io(p.status), children: p.status })] }), s.jsxs(Y, { role: "meta", children: ["Started ", Ct(p.created_at), p.finished_at ? ` · Finished ${Ct(p.finished_at)}` : ""] })] }) }), s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, "data-testid": "gate-stage-cards", children: Bb(p).map((b) => {
    const w = `${p.run_id}:${b.name}`, T = c.has(w) || b.status === "failed";
    return s.jsx("div", { "data-testid": `gate-stage-${b.name}`, children: s.jsx(ne, { children: s.jsx(ti, { title: s.jsx("span", { style: { textTransform: "capitalize" }, children: b.name }), badge: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(q, { tone: io(b.status), children: b.status }), b.exitCode !== void 0 && s.jsxs(Y, { role: "meta", className: "dp-mono", children: ["exit ", b.exitCode] })] }), actions: s.jsx(Y, { role: "meta", className: "dp-mono", children: Eu(b.durationMs) }), collapsible: !0, collapsed: !T, onCollapsedChange: () => x(w), children: s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [b.summary && s.jsx("div", { style: { fontSize: 12.5 }, children: b.summary }), b.details.length > 0 && s.jsx("div", { className: "dp-row", style: { gap: 8 }, children: b.details.map((N) => s.jsxs(q, { className: "dp-mono", children: [N.label, ": ", N.value] }, N.label)) }), b.rawSnippet && s.jsx("pre", { className: "dp-mono", style: {
      margin: 0,
      padding: 10,
      background: "var(--dp-well)",
      border: "1px solid var(--dp-border)",
      overflowX: "auto",
      fontSize: 11.5,
      maxHeight: 260
    }, children: b.rawSnippet })] }) }) }) }, w);
  }) }), p.annotations && p.annotations.length > 0 && s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx("span", { style: { color: "var(--dp-warn)", display: "inline-flex" }, children: s.jsx(le, { name: "alert", size: 13 }) }), "Structured Annotations (", p.annotations.length, ")"] }), children: s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: p.annotations.map((b, w) => s.jsxs("div", { style: {
    padding: 8,
    border: "1px solid var(--dp-border)",
    borderRadius: "var(--dp-r-panel)"
  }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(q, { tone: io(b.severity === "error" ? "failed" : "warning"), children: b.severity }), s.jsxs("span", { className: "dp-mono", children: [b.path, ":", b.start_line] }), s.jsx(q, { className: "dp-mono", children: b.rule_id })] }), l && s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [s.jsx(Z, { type: "button", variant: "outline", size: "xs", onClick: () => void l(p.run_id, b, "please_fix"), children: "Please fix" }), s.jsx(Z, { type: "button", variant: "ghost", size: "xs", onClick: () => void l(p.run_id, b, "not_useful"), children: "Not useful" })] })] }), s.jsx("div", { style: { marginTop: 4 }, children: b.message })] }, `${b.rule_id}-${w}`)) }) }), d.length > 0 && s.jsx("div", { "aria-live": "polite", children: s.jsx(ne, { title: `Live Gate Stream (${d.length} events)`, children: s.jsx("pre", { className: "dp-mono", style: {
    margin: 0,
    padding: 10,
    background: "var(--dp-well)",
    maxHeight: 200,
    overflowY: "auto",
    fontSize: 11.5
  }, children: d.map((b) => `${b.event ?? "message"}: ${b.data}`).join(`
`) }) }) })] })] })] });
}
function F2({ locks: e, loading: t, onAcquire: n, onRelease: l }) {
  const [a, i] = v.useState("src/index.js"), [o, r] = v.useState(!1), [c, u] = v.useState(!1), d = v.useMemo(() => e.filter((f) => hc(f)).length, [e]), m = v.useMemo(() => o ? e.filter((f) => hc(f)) : e, [e, o]), h = async (f) => {
    if (f.preventDefault(), !!a.trim()) {
      u(!0);
      try {
        await n(a.trim());
      } finally {
        u(!1);
      }
    }
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Exclusive Locks" }), s.jsxs(q, { className: "dp-mono", children: [e.length, " active"] }), d > 0 && s.jsxs(q, { tone: "warning", children: [s.jsx(le, { name: "alert", size: 11 }), " ", d, " stale (> 24h)"] })] }), s.jsx(Ya, { checked: o, onCheckedChange: r, label: "Stale (> 24h) only" })] }), s.jsx(ne, { children: s.jsx("form", { onSubmit: (f) => void h(f), children: s.jsxs("div", { className: "dp-row", children: [s.jsx("div", { style: { display: "grid", flex: "1 1 280px", minWidth: 0 }, children: s.jsx(ht, { type: "text", size: "sm", className: "dp-mono", placeholder: "Path to lock (e.g. Content/Maps/Main.umap or src/index.js)", "aria-label": "Path to lock", value: a, onChange: (f) => i(f.target.value), "data-testid": "lock-path-input" }) }), s.jsx(Z, { type: "submit", variant: "primary", size: "sm", leadingIcon: I("lock"), disabled: c, "data-testid": "acquire-lock-btn", children: "Acquire lock" })] }) }) }), s.jsx(ne, { children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Path" }), s.jsx(ue, { children: "Branch" }), s.jsx(ue, { children: "Holder" }), s.jsx(ue, { children: "Age" }), s.jsx(ue, { children: "Action" })] }) }), s.jsx(Hn, { children: t && e.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(wt, { label: "Loading locks..." }) }) }) : m.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(mt, { icon: s.jsx(le, { name: "unlock", size: 14 }), title: `No active locks${o ? " older than 24h" : ""}.` }) }) }) : m.map((f) => {
    const g = hc(f);
    return s.jsxs(ze, { children: [s.jsx(P, { className: "dp-mono", children: s.jsx("span", { "data-testid": `lock-badge-${f.path}`, children: s.jsxs(q, { tone: "warning", children: [s.jsx(le, { name: "lock", size: 11 }), " ", f.path] }) }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", className: "dp-mono", children: f.branch }) }), s.jsx(P, { className: "dp-mono", children: gn(f.owner) }), s.jsx(P, { children: g ? s.jsxs(q, { tone: "error", children: [Ct(f.locked_at), " (stale)"] }) : s.jsx(Y, { role: "meta", children: Ct(f.locked_at) }) }), s.jsx(P, { children: s.jsx(Z, { type: "button", variant: "outline", size: "xs", leadingIcon: I("unlock"), "data-testid": `release-lock-${f.path}`, onClick: () => void l(f.path), children: "Release" }) })] }, `${f.branch}:${f.path}`);
  }) })] }) }) })] });
}
function J2({ client: e, repoId: t, branches: n, initialState: l = "open", onOpenReview: a }) {
  const [i, o] = v.useState(l), [r, c] = v.useState([]), [u, d] = v.useState(!0), [m, h] = v.useState(!1), [f, g] = v.useState(""), [S, z] = v.useState(""), [y, p] = v.useState(""), [x, b] = v.useState("main"), [w, T] = v.useState(null), N = v.useCallback(async () => {
    d(!0), T(null);
    try {
      const R = await e.listReviews(t, i);
      c(R.reviews);
    } catch (R) {
      T(String(R));
    } finally {
      d(!1);
    }
  }, [e, t, i]);
  v.useEffect(() => {
    N();
  }, [N]), v.useEffect(() => {
    if (!y && n.length > 0) {
      const R = n.find((H) => H.name !== "main") ?? n[0];
      p(R.name);
    }
  }, [n, y]);
  const _ = async (R) => {
    if (R.preventDefault(), !(!f.trim() || !y)) {
      T(null);
      try {
        const H = await e.createReview(t, {
          title: f.trim(),
          body: S.trim() || void 0,
          source_branch: y,
          target_branch: x || "main"
        });
        h(!1), g(""), z(""), a(H.review_id);
      } catch (H) {
        T(String(H));
      }
    }
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Reviews" }), s.jsx(Y1, { size: "sm", label: "Review state filter", value: i, onChange: o, options: ["open", "merged", "closed", "all"].map((R) => ({
    value: R,
    label: R
  })) })] }), s.jsx(Z, { type: "button", variant: "primary", size: "sm", leadingIcon: I("plus"), onClick: () => h((R) => !R), "data-testid": "new-review-btn", children: "New review" })] }), m && s.jsx(ne, { title: "Open Review", children: s.jsxs("form", { onSubmit: (R) => void _(R), style: { display: "flex", flexDirection: "column", gap: 8 }, children: [s.jsxs("div", { className: "dp-row", children: [s.jsx(qn, { size: "sm", label: "Source branch", value: y, onChange: p, options: n.map((R) => ({ value: R.name, label: R.name })) }), s.jsx(Y, { role: "meta", children: "→" }), s.jsx(qn, { size: "sm", label: "Target branch", value: x, onChange: b, options: n.map((R) => ({ value: R.name, label: R.name })) }), s.jsx("div", { style: { display: "grid", flex: "1 1 280px", minWidth: 0 }, children: s.jsx(ht, { type: "text", size: "sm", placeholder: "Review title (mention T-123 to link XENO Tasks)", value: f, onChange: (R) => g(R.target.value), required: !0, "data-testid": "review-title-input" }) })] }), s.jsx(Ss, { placeholder: "Description (GFM Markdown supported, multi-line)...", value: S, onChange: (R) => z(R.target.value), rows: 4 }), s.jsxs("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: [s.jsx(Z, { type: "button", variant: "outline", size: "sm", onClick: () => h(!1), children: "Cancel" }), s.jsx(Z, { type: "submit", variant: "primary", size: "sm", children: "Create review" })] })] }) }), w && s.jsx(Gt, { tone: "danger", children: w }), s.jsx(ne, { children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "#" }), s.jsx(ue, { children: "Review" }), s.jsx(ue, { children: "Branches" }), s.jsx(ue, { children: "State" }), s.jsx(ue, { children: "Checks" }), s.jsx(ue, { children: "Updated" })] }) }), s.jsx(Hn, { children: u && r.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 6, children: s.jsx(wt, { label: "Loading reviews..." }) }) }) : r.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 6, children: s.jsx(mt, { icon: s.jsx(le, { name: "review", size: 14 }), title: `No ${i === "all" ? "" : `${i} `}reviews.` }) }) }) : r.map((R) => s.jsxs(ze, { style: { cursor: "pointer" }, onClick: () => a(R.review_id), children: [s.jsx(P, { children: s.jsxs(Y, { role: "meta", className: "dp-mono", children: ["#", R.number] }) }), s.jsx(P, { children: s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx("span", { style: {
    color: R.state === "merged" ? "var(--dp-accent)" : R.state === "open" ? "var(--dp-ok)" : "var(--dp-ink-muted)",
    display: "inline-flex"
  }, children: s.jsx(le, { name: "review", size: 13 }) }), s.jsx("strong", { children: R.title || `Review #${R.number}` })] }) }), s.jsxs(P, { className: "dp-mono", style: { fontSize: 11.5 }, children: [R.source_branch, " → ", R.target_branch] }), s.jsx(P, { children: s.jsx(q, { tone: R.state === "open" ? "success" : R.state === "merged" ? "info" : "neutral", children: R.state }) }), s.jsx(P, { children: s.jsx(q, { tone: R.checks === "passed" ? "success" : R.checks === "failed" ? "error" : "neutral", children: R.checks ?? "none" }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: Ct(R.updated_at ?? R.created_at) }) })] }, R.review_id)) })] }) }) })] });
}
function I2({ client: e, workspaceId: t, repoId: n, reviewId: l, initialTab: a = "conversation", locks: i, hunkJumpSignal: o, resolveTaskSummaries: r, onOpenFile: c, onOpenInUnrealDiff: u, onReviewLoaded: d }) {
  const [m, h] = v.useState(a), [f, g] = v.useState(null), [S, z] = v.useState([]), [y, p] = v.useState([]), [x, b] = v.useState([]), [w, T] = v.useState([]), [N, _] = v.useState(""), [R, H] = v.useState(""), [D, ee] = v.useState(""), [X, re] = v.useState(null), [M, C] = v.useState(null), L = nl.useRef(d);
  L.current = d;
  const B = nl.useRef(r);
  B.current = r;
  const K = v.useCallback(async () => {
    re("Loading review...");
    try {
      const [G, ce, we] = await Promise.all([
        e.getReview(n, l),
        e.listReviewComments(n, l).catch(() => ({ comments: [] })),
        e.listReviewSnapshots(n, l).catch(() => ({ review_id: l, snapshots: [] }))
      ]);
      g(G), z(ce.comments), b(we.snapshots);
      const [Ke, Q] = await Promise.all([
        e.getReviewDiff(n, l, {
          from_rev: N || void 0,
          to_rev: R || void 0,
          format: "patch"
        }).catch(() => ({ repo_id: n, to: G.head_rev, changes: [] })),
        G.head_rev ? e.listChecks(n, G.head_rev).catch(() => ({ repo_id: n, rev: G.head_rev, runs: [] })) : Promise.resolve({ repo_id: n, rev: "", runs: [] })
      ]);
      p(Ke.changes);
      const Re = [];
      for (const Pe of Q.runs)
        if (Pe.annotations)
          for (const O of Pe.annotations)
            Re.push({ ...O, run_id: O.run_id ?? Pe.run_id });
      T(Re);
      const ie = Lb(`${G.title ?? ""}
${G.body ?? ""}`);
      if (ie.length > 0 && B.current)
        try {
          const Pe = await B.current(t, ie);
          L.current?.(G, ie.map((O) => Pe[O]).filter((O) => !!O));
        } catch {
          L.current?.(G, []);
        }
      else
        L.current?.(G, []);
    } catch (G) {
      C({ kind: "err", text: String(G) });
    } finally {
      re(null);
    }
  }, [e, t, n, l, N, R]);
  v.useEffect(() => {
    K();
  }, [K]);
  const J = v.useMemo(() => S.filter((G) => !G.line_start), [S]), he = async (G, ce) => {
    re(G), C(null);
    try {
      await ce(), C({ kind: "ok", text: `${G} succeeded.` }), await K();
    } catch (we) {
      C({ kind: "err", text: String(we) });
    } finally {
      re(null);
    }
  }, se = async (G) => {
    G.preventDefault(), D.trim() && await he("Post comment", async () => {
      await e.addReviewComment(n, l, { body: D.trim() }), ee("");
    });
  };
  return !f && X ? s.jsx(ne, { children: s.jsx(wt, { label: `Loading review ${l}...` }) }) : f ? s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsx(ne, { children: s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(q, { tone: f.state === "open" ? "success" : f.state === "merged" ? "info" : "neutral", children: f.state.toUpperCase() }), s.jsxs("strong", { style: { fontSize: 15 }, children: ["#", f.number, " ", f.title] })] }), s.jsxs("div", { className: "dp-row", style: { fontSize: 12 }, children: [s.jsxs(Y, { role: "meta", className: "dp-mono", children: [f.source_branch, " → ", f.target_branch] }), s.jsxs(Y, { role: "meta", children: ["Head ", s.jsx("span", { className: "dp-mono", children: Ze(f.head_rev) })] }), s.jsxs(Y, { role: "meta", children: ["Author: ", gn(f.author)] }), s.jsxs(Y, { role: "meta", children: ["Updated ", Ct(f.updated_at ?? f.created_at)] })] })] }), f.state === "open" && s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(Z, { type: "button", variant: "outline", size: "sm", leadingIcon: I("check"), disabled: !!X, onClick: () => void he("Approve", () => e.approveReview(n, l)), "data-testid": "review-approve-btn", children: "Approve" }), s.jsx(Z, { type: "button", variant: "outline", size: "sm", leadingIcon: I("shield-alert"), disabled: !!X, onClick: () => void he("Request changes", () => e.requestChangesReview(n, l)), "data-testid": "review-request-changes-btn", children: "Request changes" }), s.jsx(Z, { type: "button", variant: "primary", size: "sm", leadingIcon: I("merge"), disabled: !!X, onClick: () => void he("Merge", () => e.mergeReview(n, l)), "data-testid": "review-merge-btn", children: "Merge" }), s.jsx(Z, { type: "button", variant: "danger", size: "sm", leadingIcon: I("x"), disabled: !!X, onClick: () => void he("Close", () => e.closeReview(n, l)), children: "Close" })] })] }) }), M && s.jsx(Gt, { tone: M.kind === "err" ? "danger" : "default", icon: M.kind === "ok" ? I("check") : void 0, children: M.text }), s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", borderBottom: "1px solid var(--dp-border)" }, children: [s.jsxs(yg, { label: "Review sections", value: m, ids: ["conversation", "files"], onChange: (G) => h(G), children: [s.jsx("span", { "data-testid": "review-tab-conversation", role: "none", style: { display: "inline-flex" }, children: s.jsx(ku, { selected: m === "conversation", chip: S.length, onSelect: () => h("conversation"), children: s.jsxs("span", { className: "dp-row", style: { gap: 5 }, children: [s.jsx(le, { name: "comment", size: 13 }), " Conversation"] }) }) }), s.jsx("span", { "data-testid": "review-tab-files", role: "none", style: { display: "inline-flex" }, children: s.jsx(ku, { selected: m === "files", chip: y.length, onSelect: () => h("files"), children: "Files changed" }) })] }), m === "files" && x.length > 0 && s.jsxs("div", { className: "dp-row", style: { gap: 6, paddingBottom: 4 }, children: [s.jsx(Y, { role: "meta", children: "Snapshots:" }), s.jsx("span", { "data-testid": "review-snapshot-from", style: { display: "inline-flex" }, children: s.jsx(qn, { size: "sm", className: "dp-mono", label: "Compare from snapshot", value: N || "__base__", onChange: (G) => _(G === "__base__" ? "" : G), options: [
    { value: "__base__", label: `Base (${Ze(f.base_rev)})` },
    ...x.map((G) => ({
      value: G.head_rev,
      label: `v${G.seq} (${Ze(G.head_rev)})`
    }))
  ] }) }), s.jsx(Y, { role: "meta", children: "→" }), s.jsx("span", { "data-testid": "review-snapshot-to", style: { display: "inline-flex" }, children: s.jsx(qn, { size: "sm", className: "dp-mono", label: "Compare to snapshot", value: R || "__latest__", onChange: (G) => H(G === "__latest__" ? "" : G), options: [
    { value: "__latest__", label: `Latest (${Ze(f.head_rev)})` },
    ...x.map((G) => ({
      value: G.head_rev,
      label: `v${G.seq} (${Ze(G.head_rev)})`
    }))
  ] }) })] })] }), m === "conversation" ? s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [f.body && s.jsx(ne, { title: "Description", children: s.jsx(pi, { markdown: f.body, client: e, repoId: n, rev: f.head_rev }) }), J.map((G) => s.jsx(ne, { title: gn(G.author), actions: s.jsx(Y, { role: "meta", children: Ct(G.created_at) }), children: s.jsx(pi, { markdown: G.body, client: e, repoId: n, rev: f.head_rev }) }, G.comment_id)), s.jsx(ne, { children: s.jsxs("form", { onSubmit: (G) => void se(G), style: { display: "flex", flexDirection: "column", gap: 8 }, children: [s.jsx(Ss, { placeholder: "Leave a review comment (GFM Markdown supported)...", value: D, onChange: (G) => ee(G.target.value), rows: 4, "data-testid": "review-comment-input" }), s.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: s.jsx(Z, { type: "submit", variant: "primary", size: "sm", disabled: !!X, "data-testid": "review-comment-submit", children: "Comment" }) })] }) })] }) : s.jsx(Ud, { client: e, repoId: n, baseRev: N || f.base_rev, headRev: R || f.head_rev, changes: y, locks: i, viewedScopeKey: `review:${f.review_id}:${R || f.head_rev}`, comments: S, annotations: w, hunkJumpSignal: o, canComment: f.state === "open", canApplySuggestion: f.state === "open", onAddComment: async (G) => {
    await e.addReviewComment(n, l, { ...G, snapshot_rev: f.head_rev }), await K();
  }, onResolveThread: async (G, ce) => {
    await e.resolveReviewComment(n, l, G, ce), await K();
  }, onApplySuggestion: async (G) => {
    await he("Apply Suggestion", () => e.applySuggestion(n, l, { comment_id: G, expected_head_rev: f.head_rev }));
  }, onAnnotationFeedback: async (G, ce) => {
    G.run_id && await e.submitAnnotationFeedback(n, G.run_id, {
      rule_id: G.rule_id,
      path: G.path,
      line: G.start_line,
      verdict: ce
    });
  }, onOpenFile: c, onOpenInUnrealDiff: u })] }) : s.jsx(Yn, { message: M?.text ?? "Review not found." });
}
function W2({ client: e, repoId: t, branches: n, baseId: l, headId: a, locks: i, hunkJumpSignal: o, onChangeCompare: r, onOpenFile: c, onOpenInUnrealDiff: u }) {
  const [d, m] = v.useState(l || n[0]?.branch_id || ""), [h, f] = v.useState(a || n[1]?.branch_id || n[0]?.branch_id || ""), [g, S] = v.useState(null), [z, y] = v.useState(!1), [p, x] = v.useState(null);
  v.useEffect(() => {
    l && m(l), a && f(a);
  }, [l, a]), v.useEffect(() => {
    if (!d || !h)
      return;
    let w = !1;
    return y(!0), x(null), e.compare(t, d, h, "patch").then((T) => {
      w || S(T);
    }).catch((T) => {
      w || x(String(T));
    }).finally(() => {
      w || y(!1);
    }), () => {
      w = !0;
    };
  }, [e, t, d, h]);
  const b = v.useMemo(() => n.map((w) => ({ value: w.branch_id, label: `${w.name} (${Ze(w.tip)})` })), [n]);
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsx(ne, { showHeader: !1, children: s.jsx("div", { style: { padding: 10 }, children: s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(le, { name: "compare", size: 15 }), s.jsx("strong", { children: "Compare" }), s.jsx(qn, { size: "sm", className: "dp-mono", label: "Base branch or revision", options: b, value: d, onChange: (w) => {
    m(w), r(w, h);
  } }), s.jsx(Y, { role: "meta", children: "..." }), s.jsx(qn, { size: "sm", className: "dp-mono", label: "Head branch or revision", options: b, value: h, onChange: (w) => {
    f(w), r(d, w);
  } }), g && s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsxs(q, { tone: "success", className: "dp-mono", children: [g.ahead_by, " ahead"] }), s.jsxs(q, { className: "dp-mono", children: [g.behind_by, " behind"] }), g.merge_base && s.jsxs(Y, { role: "meta", className: "dp-mono", children: ["base ", Ze(g.merge_base)] })] })] }) }) }), p && s.jsx(Yn, { message: p }), z ? s.jsx(wt, { label: "Computing Merkle comparison..." }) : g ? s.jsxs(s.Fragment, { children: [g.commits.length > 0 && s.jsx(ne, { title: `Commits (${g.commits.length})`, children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsx(Un, { children: s.jsx(Hn, { children: g.commits.map((w) => s.jsxs(ze, { children: [s.jsx(P, { className: "dp-mono", style: { width: 110 }, children: Ze(w.rev) }), s.jsx(P, { children: w.message || s.jsx(Y, { role: "meta", children: "(no message)" }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: gn(w.author) }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: Ct(w.committed_at) }) })] }, w.rev)) }) }) }) }), s.jsx(Ud, { client: e, repoId: t, baseRev: g.merge_base ?? g.base, headRev: g.head, changes: g.changes, locks: i, viewedScopeKey: `cmp:${t}:${g.base}:${g.head}`, hunkJumpSignal: o, onOpenFile: c, onOpenInUnrealDiff: u })] }) : null] });
}
function P2({ mode: e, client: t, repoId: n, branches: l, defaultBranch: a = "main", onRefreshBranches: i, onOpenBranchTree: o, onCompareBranch: r, onSwitchMode: c }) {
  const [u, d] = v.useState([]), [m, h] = v.useState(""), [f, g] = v.useState(l[0]?.tip ?? ""), [S, z] = v.useState(""), [y, p] = v.useState(!1), [x, b] = v.useState(null), w = l.find((D) => D.name === a) ?? l[0];
  v.useEffect(() => {
    !f && l[0]?.tip && g(l[0].tip);
  }, [l, f]);
  const T = v.useCallback(async () => {
    try {
      const D = await t.listTags(n);
      d(D.tags);
    } catch {
      d([]);
    }
  }, [t, n]);
  v.useEffect(() => {
    e === "tags" && T();
  }, [e, T]);
  const N = async (D) => {
    if (D.preventDefault(), !(!m.trim() || !f)) {
      p(!0), b(null);
      try {
        await t.createBranch(n, { name: m.trim(), from_rev: f }), h(""), await i(), b({ kind: "ok", text: `Created branch ${m.trim()}.` });
      } catch (ee) {
        b({ kind: "err", text: String(ee) });
      } finally {
        p(!1);
      }
    }
  }, _ = async (D) => {
    p(!0), b(null);
    try {
      await t.deleteBranch(n, D.branch_id), await i(), b({ kind: "ok", text: `Deleted branch ${D.name}.` });
    } catch (ee) {
      b({ kind: "err", text: String(ee) });
    } finally {
      p(!1);
    }
  }, R = async (D) => {
    if (D.preventDefault(), !(!m.trim() || !f)) {
      p(!0), b(null);
      try {
        await t.createTag(n, { name: m.trim(), target_rev: f, message: S.trim() || void 0 }), h(""), z(""), await T(), b({ kind: "ok", text: `Created immutable tag ${m.trim()}.` });
      } catch (ee) {
        b({ kind: "err", text: String(ee) });
      } finally {
        p(!1);
      }
    }
  }, H = async (D) => {
    p(!0), b(null);
    try {
      await t.deleteTag(n, D), await T(), b({ kind: "ok", text: `Deleted tag ${D}.` });
    } catch (ee) {
      b({ kind: "err", text: String(ee) });
    } finally {
      p(!1);
    }
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsxs(Z, { type: "button", variant: e === "branches" ? "primary" : "outline", size: "sm", leadingIcon: I("branch"), onClick: () => c("branches"), children: ["Branches (", l.length, ")"] }), s.jsxs(Z, { type: "button", variant: e === "tags" ? "primary" : "outline", size: "sm", leadingIcon: I("tag"), onClick: () => c("tags"), children: ["Tags (", u.length, ")"] })] }), x && s.jsx(Gt, { tone: x.kind === "err" ? "danger" : "default", icon: x.kind === "ok" ? I("check") : void 0, children: x.text }), e === "branches" ? s.jsxs(s.Fragment, { children: [s.jsx(ne, { children: s.jsx("form", { onSubmit: (D) => void N(D), children: s.jsxs("div", { className: "dp-row", children: [s.jsx("div", { style: { display: "grid", flex: "1 1 200px", minWidth: 0 }, children: s.jsx(ht, { type: "text", size: "sm", placeholder: "New branch name (e.g. feat/asset-diff)", value: m, onChange: (D) => h(D.target.value), required: !0 }) }), s.jsx(qn, { size: "sm", className: "dp-mono", label: "Source revision", value: f, onChange: g, options: l.map((D) => ({
    value: D.tip,
    label: `from ${D.name} (${Ze(D.tip)})`
  })) }), s.jsx(Z, { type: "submit", variant: "primary", size: "sm", leadingIcon: I("plus"), disabled: y, children: "Create branch" })] }) }) }), s.jsx(ne, { children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Branch" }), s.jsx(ue, { children: "Tip" }), s.jsx(ue, { children: "Protection" }), s.jsx(ue, { children: "Actions" })] }) }), s.jsx(Hn, { children: l.map((D) => s.jsxs(ze, { children: [s.jsxs(P, { children: [s.jsx("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { padding: 0 }, onClick: () => o(D.tip), children: D.name }), D.name === a && s.jsx("span", { style: { marginLeft: 6 }, children: s.jsx(q, { tone: "info", children: "default" }) })] }), s.jsx(P, { children: s.jsx(Y, { role: "meta", className: "dp-mono", children: Ze(D.tip) }) }), s.jsx(P, { children: D.protected ? s.jsxs(q, { tone: "success", children: [s.jsx(le, { name: "shield", size: 11 }), " Protected"] }) : s.jsx(Y, { role: "meta", children: "—" }) }), s.jsx(P, { children: s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [w && w.branch_id !== D.branch_id && s.jsx(Z, { type: "button", variant: "outline", size: "xs", leadingIcon: I("compare"), onClick: () => r(w.branch_id, D.branch_id), children: "Compare" }), !D.protected && D.name !== a && s.jsx(Z, { type: "button", variant: "danger", size: "xs", leadingIcon: I("trash"), disabled: y, onClick: () => void _(D), children: "Delete" })] }) })] }, D.branch_id)) })] }) }) })] }) : s.jsxs(s.Fragment, { children: [s.jsx(ne, { children: s.jsxs("form", { onSubmit: (D) => void R(D), style: { display: "flex", flexDirection: "column", gap: 8 }, children: [s.jsxs("div", { className: "dp-row", children: [s.jsx("div", { style: { display: "grid", flex: "1 1 180px", minWidth: 0 }, children: s.jsx(ht, { type: "text", size: "sm", className: "dp-mono", placeholder: "Tag name (e.g. v1.0.0-r1)", value: m, onChange: (D) => h(D.target.value), required: !0 }) }), s.jsx(qn, { size: "sm", className: "dp-mono", label: "Target revision", value: f, onChange: g, options: l.map((D) => ({
    value: D.tip,
    label: `${D.name} (${Ze(D.tip)})`
  })) }), s.jsx(Z, { type: "submit", variant: "primary", size: "sm", leadingIcon: I("plus"), disabled: y, children: "Create tag" })] }), s.jsx(ht, { type: "text", size: "sm", placeholder: "Annotation message (optional)", value: S, onChange: (D) => z(D.target.value) })] }) }), s.jsx(ne, { children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Tag" }), s.jsx(ue, { children: "Revision" }), s.jsx(ue, { children: "Message" }), s.jsx(ue, { children: "Created" }), s.jsx(ue, { children: "Action" })] }) }), s.jsx(Hn, { children: u.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(mt, { icon: s.jsx(le, { name: "tag", size: 14 }), title: "No tags yet." }) }) }) : u.map((D) => s.jsxs(ze, { children: [s.jsx(P, { className: "dp-mono", children: s.jsx("strong", { children: D.name }) }), s.jsx(P, { children: s.jsx(Z, { type: "button", variant: "outline", size: "xs", className: "dp-mono", onClick: () => o(D.target_rev), children: Ze(D.target_rev) }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: D.message || "—" }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", children: Ct(D.created_at) }) }), s.jsx(P, { children: s.jsx(Z, { type: "button", variant: "danger", size: "xs", leadingIcon: I("trash"), disabled: y, onClick: () => void H(D.name), children: "Delete" }) })] }, D.name)) })] }) }) })] })] });
}
function e5({ client: e, repoId: t, selectedReleaseId: n }) {
  const [l, a] = v.useState([]), [i, o] = v.useState([]), [r, c] = v.useState(!1), [u, d] = v.useState(""), [m, h] = v.useState(""), [f, g] = v.useState(""), [S, z] = v.useState(!1), [y, p] = v.useState(""), [x, b] = v.useState(null), w = v.useCallback(async () => {
    try {
      const [_, R] = await Promise.all([
        e.listReleases(t).catch(() => ({ repo_id: t, releases: [] })),
        e.listTags(t).catch(() => ({ repo_id: t, tags: [] }))
      ]);
      a(_.releases), o(R.tags), !u && R.tags[0] && d(R.tags[0].name);
    } catch (_) {
      b({ kind: "err", text: String(_) });
    }
  }, [e, t, u]);
  v.useEffect(() => {
    w();
  }, [w]);
  const T = async (_) => {
    if (_.preventDefault(), !(!u || !m.trim())) {
      b(null);
      try {
        await e.createRelease(t, {
          tag_name: u,
          title: m.trim(),
          notes: f.trim() || void 0,
          prerelease: S,
          gate_run_id: y.trim() || void 0
        }), c(!1), h(""), g(""), p(""), b({ kind: "ok", text: `Published release for tag ${u}.` }), await w();
      } catch (R) {
        b({ kind: "err", text: String(R) });
      }
    }
  }, N = n ? l.filter((_) => _.release_id === n) : l;
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Releases" }), s.jsx(q, { className: "dp-mono", children: l.length })] }), s.jsx(Z, { type: "button", variant: "primary", size: "sm", leadingIcon: I("plus"), onClick: () => c((_) => !_), children: "Draft release" })] }), x && s.jsx(Gt, { tone: x.kind === "err" ? "danger" : "default", icon: x.kind === "ok" ? I("check") : void 0, children: x.text }), r && s.jsx(ne, { title: "Publish Release", children: s.jsxs("form", { onSubmit: (_) => void T(_), style: { display: "flex", flexDirection: "column", gap: 8 }, children: [s.jsxs("div", { className: "dp-row", children: [s.jsx(qn, { size: "sm", className: "dp-mono", label: "Tag name", placeholder: "Select tag...", value: u, onChange: d, options: i.map((_) => ({ value: _.name, label: _.name })) }), s.jsx("div", { style: { display: "grid", flex: "1 1 240px", minWidth: 0 }, children: s.jsx(ht, { type: "text", size: "sm", placeholder: "Release title (e.g. R1 Early Access)", value: m, onChange: (_) => h(_.target.value), required: !0 }) }), s.jsx(ht, { type: "text", size: "sm", className: "dp-mono", placeholder: "Gate Run ID (optional)", value: y, onChange: (_) => p(_.target.value) }), s.jsx(Ya, { checked: S, onCheckedChange: z, label: "Pre-release" })] }), s.jsx(Ss, { placeholder: "Release notes (GFM Markdown)...", value: f, onChange: (_) => g(_.target.value), rows: 4 }), s.jsxs("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: [s.jsx(Z, { type: "button", variant: "outline", size: "sm", onClick: () => c(!1), children: "Cancel" }), s.jsx(Z, { type: "submit", variant: "primary", size: "sm", children: "Publish release" })] })] }) }), N.length === 0 ? s.jsx(ne, { children: s.jsx(mt, { icon: s.jsx(le, { name: "package", size: 14 }), title: "No releases published yet.", hint: "Create an annotated tag first, then attach a release." }) }) : N.map((_) => s.jsx(ne, { title: s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(le, { name: "package", size: 14 }), s.jsx("strong", { children: _.title }), s.jsxs(q, { className: "dp-mono", children: [s.jsx(le, { name: "tag", size: 11 }), " ", _.tag_name] }), _.prerelease && s.jsx(q, { tone: "warning", children: "Pre-release" }), _.gate_run_id && s.jsxs(q, { tone: "success", className: "dp-mono", children: ["Gate: ", _.gate_run_id] })] }), actions: s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(Y, { role: "meta", children: Ct(_.created_at) }), s.jsx(Z, { type: "button", variant: "danger", size: "xs", leadingIcon: I("trash"), onClick: () => void e.deleteRelease(t, _.release_id).then(w), children: "Delete" })] }), children: s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [_.notes ? s.jsx(pi, { markdown: _.notes }) : s.jsx(Y, { role: "meta", children: "No release notes." }), _.assets && _.assets.length > 0 && s.jsx(ti, { title: "Assets", badge: s.jsx(q, { children: _.assets.length }), collapsible: !1, children: _.assets.map((R) => s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", padding: "4px 0", borderTop: "1px solid var(--dp-border)" }, children: [s.jsx("span", { className: "dp-mono", children: R.name }), s.jsx(Y, { role: "meta", className: "dp-mono", children: We(R.size_bytes) })] }, R.name)) })] }) }, _.release_id))] });
}
function Ih({ client: e, workspaceId: t, repoId: n, initialQuery: l, onUpdateQuery: a, onOpenHit: i }) {
  const [o, r] = v.useState(l), [c, u] = v.useState(""), [d, m] = v.useState(""), [h, f] = v.useState(null), [g, S] = v.useState(!1), [z, y] = v.useState(null);
  v.useEffect(() => {
    r(l);
  }, [l]), v.useEffect(() => {
    const x = l.trim();
    if (!x) {
      f(null);
      return;
    }
    let b = !1;
    return S(!0), y(null), (n ? e.searchRepo(n, { q: x, path: c || void 0, ext: d || void 0, limit: 100 }) : e.searchWorkspace(t, { q: x, limit: 100 })).then((T) => {
      b || f(T);
    }).catch((T) => {
      b || y(String(T));
    }).finally(() => {
      b || S(!1);
    }), () => {
      b = !0;
    };
  }, [e, t, n, l, c, d]);
  const p = (x) => {
    x.preventDefault(), a(o.trim());
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [s.jsx(ne, { showHeader: !1, children: s.jsx("form", { onSubmit: p, style: { padding: 10 }, children: s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx("div", { style: { flex: "2 1 280px" }, children: s.jsx(ht, { type: "search", size: "sm", className: "dp-mono", leadingIcon: I("search"), "aria-label": "Search query", placeholder: n ? "Search code, symbols, regex (/re/), or .uasset metadata..." : "Search across authorized workspace repositories...", value: o, onChange: (x) => r(x.target.value), "data-testid": "search-query-input" }) }), n && s.jsxs(s.Fragment, { children: [s.jsx("div", { style: { flex: "1 1 140px" }, children: s.jsx(ht, { type: "text", size: "sm", className: "dp-mono", "aria-label": "Path filter", placeholder: "path: (e.g. src/)", value: c, onChange: (x) => u(x.target.value) }) }), s.jsx("div", { style: { width: 90 }, children: s.jsx(ht, { type: "text", size: "sm", className: "dp-mono", "aria-label": "Extension filter", placeholder: "ext: rs", value: d, onChange: (x) => m(x.target.value) }) })] }), s.jsx(Z, { type: "submit", variant: "primary", size: "sm", "data-testid": "search-submit-btn", children: "Search" })] }) }) }), z && s.jsx(Yn, { message: z }), h && h.index_status === "building" && s.jsx(Gt, { icon: I("alert"), children: "Search index is warming incrementally in the background — partial results shown. Re-run in a moment for full coverage." }), g ? s.jsx(wt, { label: "Searching index..." }) : h ? s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [s.jsxs("span", { children: [s.jsx("strong", { children: h.total }), " result", h.total === 1 ? "" : "s", " for ", s.jsxs("span", { className: "dp-mono", children: ['"', h.query, '"'] })] }), s.jsxs(Y, { role: "meta", className: "dp-mono", children: [h.took_ms, " ms · index: ", h.index_status] })] }), h.hits.length === 0 ? s.jsx(mt, { title: "No matching code, symbols, or assets found.", icon: s.jsx(le, { name: "search", size: 14 }) }) : h.hits.map((x, b) => s.jsx(ne, { title: s.jsxs("button", { type: "button", className: "dp-crumb-btn dp-mono", style: { display: "inline-flex", alignItems: "center", gap: 6, padding: 0, maxWidth: "none", textTransform: "none" }, onClick: () => i(x), children: [s.jsx(le, { name: "file-code", size: 13 }), x.repo_name ? `${x.repo_name} / ` : "", x.path, x.line ? `:${x.line}` : ""] }), actions: s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [s.jsx(q, { children: x.kind }), x.symbol && s.jsx(q, { tone: "info", className: "dp-mono", children: x.symbol }), x.asset_class && s.jsx(q, { tone: "success", children: x.asset_class })] }), children: x.snippet && s.jsx("pre", { className: "dp-mono", style: { margin: 0, padding: "8px 10px", background: "var(--dp-well)", overflowX: "auto", fontSize: 12 }, children: x.snippet }) }, `${x.repo_id}:${x.path}:${x.line ?? b}`))] }) : s.jsx(mt, { title: "Search code, symbols, and assets", hint: s.jsxs(s.Fragment, { children: ["Enter a query above. Supports literal tokens, ", s.jsx("span", { className: "dp-mono", children: "/regex/" }), ", symbol definitions, and Unreal ", s.jsx("span", { className: "dp-mono", children: ".uasset" }), " dependency names."] }), icon: s.jsx(le, { name: "search", size: 14 }) })] });
}
function Wh(e, t) {
  return t <= 1 ? 0.9 : 0.9 - e / (t - 1) * 0.7;
}
function t5(e) {
  return {
    display: "inline-block",
    width: 8,
    height: 8,
    borderRadius: "var(--dp-r-mark)",
    background: `color-mix(in srgb, var(--xeno-text) ${Math.round(e * 100)}%, transparent)`,
    flexShrink: 0
  };
}
function lr({ slices: e, title: t }) {
  const n = e;
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [s.jsx(Y, { role: "caption", children: t }), e.length === 0 ? s.jsx(Y, { role: "meta", children: "No composition data yet." }) : s.jsxs(s.Fragment, { children: [s.jsx(K1, { label: t, segments: n.map((l, a) => ({
    key: l.name,
    value: Math.max(1, l.pct),
    opacity: Wh(a, n.length),
    label: `${l.name}: ${l.pct.toFixed(1)}% (${We(l.bytes)})`
  })) }), s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 2 }, children: n.slice(0, 6).map((l, a) => s.jsx(as, { name: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx("span", { "aria-hidden": "true", style: t5(Wh(a, n.length)) }), s.jsx("span", { children: l.name })] }), value: `${l.pct.toFixed(1)}%` }, l.name)) })] })] });
}
const n5 = [
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" }
];
function Ph({ client: e, workspaceId: t, repoId: n, window: l, onWindowChange: a, onOpenRepo: i }) {
  const [o, r] = v.useState(null), [c, u] = v.useState(null), [d, m] = v.useState(!0), [h, f] = v.useState(null);
  return v.useEffect(() => {
    let g = !1;
    return m(!0), f(null), (n ? e.getRepoInsights(n, l) : e.getWorkspaceInsights(t, l)).then((z) => {
      g || (n ? r(z) : u(z));
    }).catch((z) => {
      g || f(String(z));
    }).finally(() => {
      g || m(!1);
    }), () => {
      g = !0;
    };
  }, [e, t, n, l]), s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "insights-view", children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: n ? "Repository Insights" : "Workspace Insights" }), s.jsx(mg, { size: "xs", "aria-label": "Insights window", value: l, options: n5, onValueChange: (g) => a(g) })] }), h && s.jsx(Yn, { message: h }), d ? s.jsx(wt, { label: "Computing storage, pulse, and review telemetry..." }) : n && o ? s.jsxs(s.Fragment, { children: [s.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 10 }, children: [s.jsx(Sn, { label: "Logical Size / Files", value: s.jsx("span", { className: "dp-mono", children: We(o.logical_bytes) }), sub: s.jsxs("span", { className: "dp-mono", children: [o.file_count.toLocaleString(), " files"] }) }), s.jsx(Sn, { label: "R2 Deduplicated Chunks", value: s.jsx("span", { className: "dp-mono", children: o.dedup_chunk_count.toLocaleString() }), sub: s.jsxs("span", { className: "dp-mono", children: ["DO SQLite: ", o.do_sqlite_pct.toFixed(2), "% of 10 GB"] }) }), s.jsx(Sn, { label: "Review Latency (p50 / p95)", value: s.jsxs("span", { className: "dp-mono", children: [Eu(o.review_latency_p50_ms), " / ", Eu(o.review_latency_p95_ms)] }), sub: `${o.open_reviews} open · ${o.merged_reviews} merged` }), s.jsx(Sn, { label: "Exclusive Locks", value: s.jsx("span", { className: "dp-mono", children: o.active_locks }), sub: o.stale_locks.length > 0 ? s.jsxs(q, { tone: "warning", children: [o.stale_locks.length, " stale (> 24h)"] }) : `${o.stale_locks.length} stale (> 24h)` })] }), s.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 10 }, children: [s.jsx(ne, { showHeader: !1, children: s.jsx("div", { style: { padding: 12 }, children: s.jsx(lr, { slices: o.languages, title: "Language Composition" }) }) }), s.jsx(ne, { showHeader: !1, children: s.jsx("div", { style: { padding: 12 }, children: s.jsx(lr, { slices: o.assets, title: "Asset Type Breakdown" }) }) })] }), s.jsx(ne, { title: `Activity Pulse (${l})`, children: o.pulse.length === 0 ? s.jsx(mt, { title: "No push/review events in this window.", icon: s.jsx(le, { name: "insights", size: 14 }) }) : s.jsx("div", { style: { display: "flex", alignItems: "flex-end", gap: 4, height: 110, padding: "12px 10px 10px" }, children: (() => {
    const g = Math.max(1, ...o.pulse.map((S) => S.pushes + S.reviews_merged + S.reviews_opened));
    return o.pulse.map((S) => {
      const z = S.pushes + S.reviews_merged + S.reviews_opened, y = Math.max(4, Math.round(z / g * 90));
      return s.jsx("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }, title: `${S.day}: ${S.pushes} pushes, ${S.reviews_opened} reviews opened, ${S.reviews_merged} merged`, children: s.jsx("div", { style: {
        width: "100%",
        maxWidth: 20,
        height: y,
        background: "color-mix(in srgb, var(--xeno-text) 70%, transparent)",
        borderRadius: "var(--dp-r-mark)"
      } }) }, S.day);
    });
  })() }) }), s.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }, children: [s.jsx(ne, { title: "Top Contributors", children: s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6, padding: 10 }, children: o.top_contributors.length === 0 ? s.jsx(Y, { role: "meta", children: "No recorded activity." }) : o.top_contributors.map((g) => s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsx("span", { className: "dp-mono", children: g.actor }), s.jsxs(q, { className: "dp-mono", children: [g.events, " events"] })] }, g.actor)) }) }), s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx("span", { style: { color: "var(--dp-warn)", display: "inline-flex" }, children: s.jsx(le, { name: "lock", size: 13 }) }), "Stale Locks (> 24h)"] }), children: s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6, padding: 10 }, children: o.stale_locks.length === 0 ? s.jsx(Y, { role: "meta", children: "Zero stale locks." }) : o.stale_locks.map((g) => s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [s.jsx("span", { className: "dp-mono", children: g.path }), s.jsxs(Y, { role: "meta", children: [gn(g.owner), " · ", Ct(g.locked_at)] })] }, g.path)) }) }), s.jsx(ne, { title: s.jsxs("span", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(le, { name: "alert", size: 13 }), " Tricorder Rule Noise"] }), children: s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6, padding: 10 }, children: o.rule_noise.length === 0 ? s.jsx(Y, { role: "meta", children: "No annotation feedback recorded yet." }) : o.rule_noise.map((g) => s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [s.jsx("span", { className: "dp-mono", children: g.rule_id }), s.jsxs(q, { tone: g.noise_pct >= 25 ? "warning" : "success", children: [g.noise_pct.toFixed(0), "% noise (", g.please_fix, " fix / ", g.not_useful, " noisy)"] })] }, g.rule_id)) }) })] })] }) : c ? s.jsxs(s.Fragment, { children: [s.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }, children: [s.jsx(Sn, { label: "Workspace Logical Size", icon: s.jsx(le, { name: "storage", size: 11 }), value: s.jsx("span", { className: "dp-mono", children: We(c.total_logical_bytes) }), sub: `${c.repo_count} repositories` }), s.jsx(Sn, { label: "Deduplicated Chunks / DO", icon: s.jsx(le, { name: "database", size: 11 }), value: s.jsx("span", { className: "dp-mono", children: c.dedup_chunk_count.toLocaleString() }), sub: c.do_sqlite_pct >= 50 ? s.jsxs(q, { tone: "warning", className: "dp-mono", children: ["DO SQLite: ", c.do_sqlite_pct.toFixed(2), "%"] }) : s.jsxs("span", { className: "dp-mono", children: ["DO SQLite: ", c.do_sqlite_pct.toFixed(2), "%"] }) }), s.jsx(Sn, { label: "Open Reviews / Locks", value: s.jsxs("span", { className: "dp-mono", children: [c.open_reviews, " / ", c.active_locks] }), sub: `${c.stale_lock_count} stale locks` })] }), s.jsx(ne, { title: "Repositories Breakdown", children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Repository" }), s.jsx(ue, { children: "Files" }), s.jsx(ue, { children: "Logical Size" }), s.jsx(ue, { children: "Open Reviews" }), s.jsx(ue, { children: "Active Locks" })] }) }), s.jsx(Hn, { children: c.repos.map((g) => s.jsxs(ze, { style: { cursor: "pointer" }, onClick: () => i?.(g.repo_id), children: [s.jsx(P, { children: s.jsx("strong", { children: g.name }) }), s.jsx(P, { className: "dp-mono", children: g.file_count.toLocaleString() }), s.jsx(P, { className: "dp-mono", children: We(g.logical_bytes) }), s.jsx(P, { className: "dp-mono", children: g.open_reviews }), s.jsx(P, { className: "dp-mono", children: g.active_locks })] }, g.repo_id)) })] }) }) })] }) : null] });
}
function l5({ client: e, repoId: t }) {
  const [n, l] = v.useState([]), [a, i] = v.useState("main"), [o, r] = v.useState(1), [c, u] = v.useState(!0), [d, m] = v.useState(!0), [h, f] = v.useState(!0), [g, S] = v.useState(!0), [z, y] = v.useState("**/*.uasset, **/*.umap"), [p, x] = v.useState(!1), [b, w] = v.useState(null), T = v.useCallback(async () => {
    try {
      const _ = await e.listRulesets(t);
      l(_.rulesets);
    } catch (_) {
      w({ kind: "err", text: String(_) });
    }
  }, [e, t]);
  v.useEffect(() => {
    T();
  }, [T]);
  const N = async (_) => {
    if (_.preventDefault(), !!a.trim()) {
      x(!0), w(null);
      try {
        const R = z.split(/[,\r\n]+/).map((H) => H.trim()).filter(Boolean);
        await e.createRuleset(t, {
          pattern: a.trim(),
          require_approvals: Math.max(0, Number(o) || 0),
          require_codeowners: c,
          require_gate_checks: d,
          require_audit_pass: h,
          block_force_push: g,
          exclusive_lock_globs: R
        }), w({ kind: "ok", text: `Saved branch ruleset for "${a.trim()}".` }), await T();
      } catch (R) {
        w({ kind: "err", text: String(R) });
      } finally {
        x(!1);
      }
    }
  };
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "rulesets-view", children: [s.jsxs("div", { className: "dp-row", style: { gap: 8 }, children: [s.jsx(le, { name: "shield", size: 15 }), s.jsx("h2", { style: { margin: 0, fontSize: 15 }, children: "Branch Protection Rulesets" })] }), s.jsx(Y, { role: "meta", children: "Enforced fail-closed at both the REST API (review merge, branch delete) and the Lore gRPC `depot-server` push/delete hooks." }), b && s.jsx(Gt, { tone: b.kind === "err" ? "danger" : "default", icon: b.kind === "ok" ? I("check") : void 0, children: b.text }), s.jsx(ne, { title: "Add Ruleset", children: s.jsxs("form", { onSubmit: (_) => void N(_), style: { display: "flex", flexDirection: "column", gap: 10 }, children: [s.jsxs("div", { className: "dp-row", children: [s.jsxs("label", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(Y, { role: "meta", children: "Branch glob:" }), s.jsx(ht, { type: "text", size: "sm", className: "dp-mono", value: a, onChange: (_) => i(_.target.value), required: !0, "data-testid": "ruleset-pattern-input" })] }), s.jsxs("label", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(Y, { role: "meta", children: "Min approvals:" }), s.jsx("div", { style: { width: 72 }, children: s.jsx(ht, { type: "number", size: "sm", min: 0, max: 10, className: "dp-mono", value: o, onChange: (_) => r(Number(_.target.value)) }) })] })] }), s.jsxs("div", { className: "dp-row", style: { gap: 14 }, children: [s.jsx(Ya, { checked: g, onCheckedChange: S, label: "Block force push" }), s.jsx(Ya, { checked: c, onCheckedChange: u, label: "Require CODEOWNERS" }), s.jsx(Ya, { checked: d, onCheckedChange: m, label: "Require Gate CI pass" }), s.jsx(Ya, { checked: h, onCheckedChange: f, label: "Require Audit pass" })] }), s.jsxs("label", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsx(Y, { role: "meta", children: "Exclusive lock globs (comma-separated, enforced on push):" }), s.jsx(ht, { type: "text", size: "sm", className: "dp-mono", value: z, onChange: (_) => y(_.target.value) })] }), s.jsx("div", { className: "dp-row", style: { justifyContent: "flex-end" }, children: s.jsx(Z, { type: "submit", variant: "primary", size: "sm", leadingIcon: I("plus"), disabled: p, "data-testid": "ruleset-save-btn", children: "Save ruleset" }) })] }) }), s.jsx(ne, { title: `Active Rulesets (${n.length})`, children: s.jsx("div", { style: { width: "100%", overflowX: "auto" }, children: s.jsxs(Un, { children: [s.jsx(cl, { children: s.jsxs(ze, { children: [s.jsx(ue, { children: "Pattern" }), s.jsx(ue, { children: "Approvals" }), s.jsx(ue, { children: "Guards" }), s.jsx(ue, { children: "Lock Globs" }), s.jsx(ue, { children: "Action" })] }) }), s.jsx(Hn, { children: n.length === 0 ? s.jsx(ze, { children: s.jsx(P, { colSpan: 5, children: s.jsx(mt, { icon: s.jsx(le, { name: "shield", size: 14 }), title: "No rulesets configured yet." }) }) }) : n.map((_) => s.jsxs(ze, { children: [s.jsx(P, { className: "dp-mono", children: s.jsx("strong", { children: _.pattern }) }), s.jsx(P, { className: "dp-mono", children: _.require_approvals }), s.jsx(P, { children: s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [_.block_force_push && s.jsx(q, { tone: "success", children: "no-force-push" }), _.require_codeowners && s.jsx(q, { tone: "info", children: "CODEOWNERS" }), _.require_gate_checks && s.jsx(q, { children: "Gate CI" }), _.require_audit_pass && s.jsx(q, { children: "Audit" })] }) }), s.jsx(P, { children: s.jsx(Y, { role: "meta", className: "dp-mono", children: _.exclusive_lock_globs.length > 0 ? _.exclusive_lock_globs.join(", ") : "—" }) }), s.jsx(P, { children: s.jsx(Z, { type: "button", variant: "danger", size: "xs", leadingIcon: I("trash"), onClick: () => void e.deleteRuleset(t, _.ruleset_id).then(T), children: "Delete" }) })] }, _.ruleset_id)) })] }) }) })] });
}
function e0(e, t) {
  return e === "passed" ? "success" : e === "failed" ? "error" : t;
}
function Jn({ title: e, children: t }) {
  return s.jsx(ti, { title: e, collapsible: !1, children: s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6, padding: "4px 8px" }, children: t }) });
}
function a5({ mode: e, repo: t, insights: n, locks: l, latestCheck: a, blobPath: i, symbols: o = [], reviewDetail: r, linkedTasks: c = [], onJumpSymbolLine: u, onQuickLock: d, onQuickUnlock: m, onOpenExternal: h }) {
  if (e === "review" && r) {
    const f = r.participants ?? [], g = r.merge_blockers ?? [];
    return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "right-rail-review", children: [s.jsx(Jn, { title: "Reviewers & CODEOWNERS", children: f.length === 0 ? s.jsx(Y, { role: "meta", children: "No reviewers assigned yet." }) : f.map((S) => s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [s.jsx("span", { className: "dp-mono", children: S.actor_id }), s.jsxs(q, { tone: S.state === "approved" ? "success" : S.state === "changes_requested" ? "error" : "neutral", children: [S.role === "codeowner" ? "OWNER · " : "", S.state] })] }, S.actor_id)) }), s.jsxs(Jn, { title: "Merge Gate Checklist", children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [s.jsx("span", { children: "Gate CI" }), s.jsx(q, { tone: e0(r.checks, "neutral"), children: r.checks ?? "none" })] }), s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [s.jsx("span", { children: "Unresolved threads" }), s.jsx(q, { tone: (r.unresolved_threads ?? 0) === 0 ? "success" : "warning", children: r.unresolved_threads ?? 0 })] }), g.length > 0 ? g.map((S) => s.jsxs("div", { className: "dp-row", style: { gap: 6, color: "var(--dp-warn)", fontSize: 11.5 }, children: [s.jsx(le, { name: "shield-alert", size: 12 }), " ", s.jsx("span", { children: S })] }, S)) : s.jsxs("div", { className: "dp-row", style: { gap: 6, color: "var(--dp-ok)", fontSize: 12 }, children: [s.jsx(le, { name: "check", size: 13 }), " Ready to fast-forward merge"] })] }), s.jsx(Jn, { title: "Linked XENO Tasks", children: c.length === 0 ? s.jsx(Y, { role: "meta", children: "Mention `T-123` in the review title or body to link tasks." }) : c.map((S) => s.jsx("div", { "data-testid": `linked-task-${S.key}`, children: s.jsx(ne, { showHeader: !1, children: s.jsxs("div", { style: { padding: 8 }, children: [s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between" }, children: [s.jsx(q, { tone: "info", className: "dp-mono", children: S.key }), s.jsx(q, { children: S.status })] }), s.jsx("div", { style: { fontSize: 12, marginTop: 4 }, children: S.title }), S.url && s.jsx("div", { style: { marginTop: 4 }, children: s.jsx(Z, { type: "button", variant: "ghost", size: "xs", leadingIcon: I("external"), onClick: () => h ? h(S.url) : window.open(S.url, "_blank", "noopener,noreferrer"), children: "Open in XENO Tasks" }) })] }) }) }, S.key)) })] });
  }
  if (e === "blob" && i) {
    const f = l.find((g) => g.path === i);
    return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "right-rail-blob", children: [s.jsx(Jn, { title: "File Lock", children: f ? s.jsxs(s.Fragment, { children: [s.jsx("div", { children: s.jsx(q, { tone: "warning", children: s.jsxs("span", { className: "dp-row", style: { gap: 4 }, children: [s.jsx(le, { name: "lock", size: 11 }), " Locked by ", gn(f.owner)] }) }) }), m && s.jsx("div", { children: s.jsx(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("unlock"), onClick: () => m(i), children: "Release lock" }) })] }) : s.jsxs(s.Fragment, { children: [s.jsx(Y, { role: "meta", children: "Unlocked" }), d && s.jsx("div", { children: s.jsx(Z, { type: "button", variant: "secondary", size: "xs", leadingIcon: I("lock"), onClick: () => d(i), children: "Lock file" }) })] }) }), s.jsx(Jn, { title: `Symbol Outline (${o.length})`, children: o.length === 0 ? s.jsx(Y, { role: "meta", children: "No symbols indexed for this file." }) : s.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 2, maxHeight: 360, overflowY: "auto" }, children: o.map((g) => s.jsxs("button", { type: "button", className: "dp-tree-row", style: { height: 24, paddingLeft: 4 }, onClick: () => u?.(g.line), children: [s.jsx(q, { className: "dp-mono", children: g.kind }), s.jsx("span", { className: "dp-mono", style: { fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", flex: 1 }, children: g.name }), s.jsxs(Y, { role: "meta", className: "dp-mono", children: [":", g.line] })] }, `${g.line}:${g.name}`)) }) })] });
  }
  return s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, "data-testid": "right-rail-repo", children: [s.jsxs(Jn, { title: "About", children: [s.jsx("div", { style: { fontSize: 12.5 }, children: t?.description || "XENO Depot repository backed by Lore chunked storage." }), t && s.jsxs("div", { className: "dp-row", style: { gap: 6 }, children: [s.jsx(q, { className: "dp-mono", children: t.default_branch || "main" }), t.size_bytes !== void 0 && s.jsx(q, { className: "dp-mono", children: We(t.size_bytes) })] })] }), s.jsx("div", { style: { padding: "0 8px" }, children: s.jsx(lr, { slices: n?.languages ?? [], title: "Languages" }) }), n && n.assets.length > 0 && s.jsx("div", { style: { padding: "0 8px" }, children: s.jsx(lr, { slices: n.assets, title: "Assets" }) }), s.jsx(Jn, { title: "Storage & Dedup", children: n ? s.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [s.jsx(as, { name: "Logical", value: `${We(n.logical_bytes)} (${n.file_count.toLocaleString()} files)` }), s.jsx(as, { name: "R2 chunks", value: n.dedup_chunk_count.toLocaleString() }), s.jsx(as, { name: "DO SQLite", value: `${n.do_sqlite_pct.toFixed(2)}%` })] }) : s.jsx(Y, { role: "meta", children: "Telemetry loads automatically." }) }), s.jsx(Jn, { title: "Latest Gate CI", children: a ? s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 12 }, children: [s.jsx("span", { className: "dp-mono", children: a.run_id.slice(0, 12) }), s.jsx(q, { tone: e0(a.status, "warning"), children: a.status })] }) : s.jsx(Y, { role: "meta", children: "No checks on current tip." }) }), s.jsx(Jn, { title: `Active Locks (${l.length})`, children: l.length === 0 ? s.jsx(Y, { role: "meta", children: "No active file locks." }) : l.slice(0, 5).map((f) => s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", fontSize: 11.5 }, children: [s.jsx("span", { className: "dp-mono", style: { overflow: "hidden", textOverflow: "ellipsis" }, children: f.path }), s.jsx(Y, { role: "meta", children: gn(f.owner) })] }, f.path)) })] });
}
function i5(e) {
  if (!e)
    return !1;
  const t = e.tagName.toLowerCase();
  return t === "input" || t === "textarea" || t === "select" ? !0 : !!e.isContentEditable;
}
function s5({ host: e }) {
  const [t, n] = v.useState(() => e.getRoute()), [l, a] = v.useState(() => e.theme()), [i, o] = v.useState(() => typeof window > "u" ? !0 : window.innerWidth > 860), [r, c] = v.useState(() => typeof window > "u" ? !0 : window.innerWidth > 1280), [u, d] = v.useState(!1), [m, h] = v.useState(!1), [f, g] = v.useState(!1), [S, z] = v.useState(!1), [y, p] = v.useState(null), [x, b] = v.useState(null), [w, T] = v.useState([]), [N, _] = v.useState(!1), [R, H] = v.useState(null), [D, ee] = v.useState("all"), [X, re] = v.useState(null), [M, C] = v.useState([]), [L, B] = v.useState([]), [K, J] = v.useState(0), [he, se] = v.useState(null), [G, ce] = v.useState(null), [we, Ke] = v.useState([]), [Q, Re] = v.useState(null), [ie, Pe] = v.useState([]);
  v.useEffect(() => {
    const j = e.onRouteChange((te) => n(te)), k = e.onThemeChange((te) => a(te)), U = () => {
      window.innerWidth <= 860 && o(!1), window.innerWidth <= 1280 && c(!1);
    };
    return window.addEventListener("resize", U), () => {
      window.removeEventListener("resize", U), j(), k(), jg();
    };
  }, [e]);
  const O = v.useMemo(() => cg(t, e.defaultWorkspaceId), [t, e.defaultWorkspaceId]), Fe = O.ws, W = "repoId" in O ? O.repoId : void 0, V = v.useMemo(() => ug(Fe, W), [Fe, W]), Yt = v.useCallback((j, k) => {
    b({ kind: j, text: k });
  }, []), Ye = v.useCallback(async () => {
    _(!0), H(null);
    try {
      const j = await e.client.listRepos(Fe, { limit: 200 });
      T(j.repos);
    } catch (j) {
      H(String(j));
    } finally {
      _(!1);
    }
  }, [e.client, Fe]);
  v.useEffect(() => {
    Ye();
  }, [Ye]);
  const Xn = v.useCallback(async (j) => {
    try {
      const [k, U, te, ae] = await Promise.all([
        e.client.getRepo(j),
        e.client.listBranches(j).catch(() => ({ repo_id: j, branches: [] })),
        e.client.listLocks(j).catch(() => ({ repo_id: j, locks: [] })),
        e.client.listReviews(j, "open").catch(() => ({ reviews: [] }))
      ]);
      re(k), C(U.branches), B(te.locks), J(ae.reviews.length);
      const Se = U.branches.find((fe) => fe.name === (k.default_branch || "main")) ?? U.branches[0];
      Se?.tip ? e.client.listChecks(j, Se.tip).then((fe) => se(fe.runs[0] ?? null)).catch(() => se(null)) : se(null), e.client.getRepoInsights(j, "30d").then((fe) => ce(fe)).catch(() => ce(null));
    } catch (k) {
      Yt("err", String(k));
    }
  }, [e.client, Yt]);
  v.useEffect(() => {
    if (!W) {
      re(null), C([]), B([]), ce(null), se(null);
      return;
    }
    Xn(W);
  }, [W, Xn]);
  const et = v.useMemo(() => {
    if (M.length === 0)
      return null;
    if (O.kind === "tree" || O.kind === "blob") {
      const j = M.find((k) => k.tip === O.rev);
      if (j)
        return j;
    }
    return M.find((j) => j.name === (X?.default_branch || "main")) ?? M[0];
  }, [M, O, X]), ye = v.useMemo(() => O.kind === "tree" || O.kind === "blob" || O.kind === "rev-detail" || O.kind === "checks" ? O.rev : et?.tip ?? "", [O, et]), Oe = v.useCallback(() => {
    if (!W || !ye)
      return;
    const j = O.kind === "blob" ? V.blob(ye, O.path, O.lineStart, O.lineEnd) : O.kind === "tree" ? V.tree(ye, O.path) : V.tree(ye, "");
    e.navigate(j, { replace: !0 });
    const k = typeof window < "u" && e.kind === "web" ? `${window.location.origin}${j}` : j;
    navigator.clipboard?.writeText(k).catch(() => {
    }), Yt("ok", `Canonical permalink locked & copied (${Ze(ye)})`);
  }, [W, ye, O, V, e, Yt]), _e = v.useCallback(() => {
    const j = ["dark", "light", "high-contrast"], k = j[(j.indexOf(l) + 1) % j.length];
    a(k), e.setTheme?.(k);
  }, [l, e]);
  v.useEffect(() => {
    const j = (k) => {
      if ((k.metaKey || k.ctrlKey) && k.key.toLowerCase() === "k") {
        k.preventDefault(), k.stopPropagation(), d((U) => !U), h(!1), g(!1);
        return;
      }
      if (!(k.metaKey || k.ctrlKey || k.altKey) && !i5(document.activeElement)) {
        if (k.key === "Escape") {
          d(!1), h(!1), g(!1);
          return;
        }
        if (k.key === "?") {
          k.preventDefault(), k.stopPropagation(), g((U) => !U);
          return;
        }
        if (k.key === "[") {
          k.preventDefault(), o((U) => !U);
          return;
        }
        if (k.key === "]") {
          k.preventDefault(), c((U) => !U);
          return;
        }
        if (k.key === "t" && W && ye) {
          k.preventDefault(), h(!0);
          return;
        }
        if (k.key === "/") {
          k.preventDefault(), e.navigate(W ? V.search("") : V.wsSearch(""));
          return;
        }
        if (k.key === "y" && W && ye) {
          k.preventDefault(), Oe();
          return;
        }
        if (k.key === "b" && O.kind === "blob") {
          k.preventDefault(), z((U) => !U);
          return;
        }
        if (k.key === "n") {
          p({ dir: "next", nonce: Date.now() });
          return;
        }
        k.key === "p" && p({ dir: "prev", nonce: Date.now() });
      }
    };
    return window.addEventListener("keydown", j, !0), () => window.removeEventListener("keydown", j, !0);
  }, [W, ye, O.kind, e, V, Oe]);
  const pt = v.useMemo(() => {
    const j = [
      { id: "go-repos", section: "Navigate", label: "All Repositories", run: () => e.navigate(V.repos()) },
      { id: "go-ws-search", section: "Navigate", label: "Workspace Code & Asset Search", shortcut: "/", run: () => e.navigate(V.wsSearch("")) },
      { id: "go-ws-insights", section: "Navigate", label: "Workspace Insights & Storage Telemetry", run: () => e.navigate(V.wsInsights()) },
      { id: "toggle-left", section: "View", label: "Toggle Left File Tree Rail", shortcut: "[", run: () => o((k) => !k) },
      { id: "toggle-right", section: "View", label: "Toggle Right Inspector Rail", shortcut: "]", run: () => c((k) => !k) },
      { id: "cycle-theme", section: "Theme", label: `Switch Theme (current: ${l})`, run: _e },
      { id: "show-keys", section: "Help", label: "Keyboard Shortcuts Reference", shortcut: "?", run: () => g(!0) }
    ];
    if (W) {
      j.push({ id: "find-file", section: "Repo", label: "Fuzzy File Finder", shortcut: "t", run: () => h(!0) }, { id: "repo-code", section: "Repo", label: "Code & File Tree", run: () => e.navigate(V.repoHome()) }, { id: "repo-revs", section: "Repo", label: "Revisions History", run: () => e.navigate(V.revs()) }, { id: "repo-reviews", section: "Repo", label: "Reviews", run: () => e.navigate(V.reviews()) }, { id: "repo-locks", section: "Repo", label: "Exclusive Locks", run: () => e.navigate(V.locks()) }, { id: "repo-branches", section: "Repo", label: "Branches & Tags", run: () => e.navigate(V.branches()) }, { id: "repo-releases", section: "Repo", label: "Releases", run: () => e.navigate(V.releases()) }, { id: "repo-insights", section: "Repo", label: "Repository Insights", run: () => e.navigate(V.insights()) }, { id: "repo-rulesets", section: "Repo", label: "Branch Protection Rulesets", run: () => e.navigate(V.rulesets()) });
      for (const k of M)
        j.push({
          id: `branch-${k.branch_id}`,
          section: "Branch",
          label: k.name,
          detail: Ze(k.tip),
          run: () => e.navigate(V.tree(k.tip, ""))
        });
    }
    for (const k of w)
      j.push({
        id: `repo-${k.repo_id}`,
        section: "Repository",
        label: k.name,
        detail: k.default_branch,
        run: () => e.navigate(V.repoHome(k.repo_id))
      });
    return j;
  }, [e, V, l, _e, W, M, w]), ln = v.useMemo(() => O.kind === "repo-home" || O.kind === "tree" || O.kind === "blob" ? "files" : O.kind === "revs" || O.kind === "rev-detail" ? "history" : O.kind === "reviews" || O.kind === "review-detail" ? "reviews" : O.kind === "locks" ? "locks" : O.kind === "checks" ? "checks" : O.kind === "branches" || O.kind === "tags" || O.kind === "compare" ? "branches" : O.kind === "releases" ? "releases" : O.kind === "insights" ? "insights" : O.kind === "rulesets" ? "rulesets" : O.kind === "search" ? "search" : "files", [O.kind]), zn = async (j) => {
    if (!W)
      return;
    await e.client.acquireLocks(W, [j]);
    const k = await e.client.listLocks(W);
    B(k.locks), Yt("ok", `Locked ${j}`);
  }, Ds = async (j, k) => {
    if (!W)
      return;
    await e.client.releaseLocks(W, [j], { force: k });
    const U = await e.client.listLocks(W);
    B(U.locks), Yt("ok", `Released lock on ${j}`);
  }, Nr = O.kind === "review-detail" ? "review" : O.kind === "blob" ? "blob" : "repo", _i = !!W && !e.localModeActive, $s = v.useMemo(() => {
    if (!X)
      return [];
    const j = [
      { id: "files", testId: "tab-files", icon: "code", label: "Code" },
      { id: "history", testId: "tab-history", icon: "history", label: "Revisions" },
      { id: "reviews", testId: "tab-reviews", icon: "review", label: "Reviews", chip: K },
      { id: "locks", testId: "tab-locks", icon: "lock", label: "Locks", chip: L.length },
      { id: "checks", testId: "tab-checks", icon: "shield-check", label: "Checks" },
      { id: "branches", testId: "tab-branches", icon: "branch", label: "Branches & Tags", chip: M.length }
    ];
    return M.length >= 2 && j.push({ id: "compare", testId: "tab-compare", icon: "compare", label: "Compare" }), j.push({ id: "releases", testId: "tab-releases", icon: "package", label: "Releases" }, { id: "insights", testId: "tab-insights", icon: "insights", label: "Insights" }, { id: "rulesets", testId: "tab-rulesets", icon: "settings", label: "Rulesets" }), j;
  }, [X, K, L.length, M.length]), zi = O.kind === "compare" && M.length >= 2 ? "compare" : ln, $ = v.useCallback((j) => {
    X && (j === "files" ? e.navigate(V.repoHome(X.repo_id)) : j === "history" ? e.navigate(V.revs()) : j === "reviews" ? e.navigate(V.reviews("open")) : j === "locks" ? e.navigate(V.locks()) : j === "checks" ? e.navigate(V.checks(ye || "HEAD")) : j === "branches" ? e.navigate(V.branches()) : j === "compare" && M.length >= 2 ? e.navigate(V.compare(M[0].branch_id, M[1].branch_id)) : j === "releases" ? e.navigate(V.releases()) : j === "insights" ? e.navigate(V.insights()) : j === "rulesets" && e.navigate(V.rulesets()));
  }, [X, e, V, ye, M]);
  return s.jsxs("div", { className: "dp-root xeno", "data-theme": l, "data-testid": "depot-shell", children: [s.jsxs("header", { className: "dp-topbar", children: [s.jsxs("div", { className: "dp-topbar-left", children: [s.jsx(Va, { icon: I("panel-left"), variant: "ghost", size: "sm", iconSize: 14, "aria-label": "Toggle left rail", onClick: () => o((j) => !j), title: "Toggle Left Rail ([)" }), s.jsx("button", { type: "button", className: "dp-brand", onClick: () => {
    e.onToggleLocalMode?.(!1), e.navigate(V.repos());
  }, children: "XENO DEPOT" }), X && s.jsxs(s.Fragment, { children: [s.jsx("span", { className: "dp-crumb-sep", children: "/" }), s.jsx("button", { type: "button", className: "dp-crumb-btn", "data-testid": "active-repo-name", onClick: () => {
    e.onToggleLocalMode?.(!1), e.navigate(V.repoHome(X.repo_id));
  }, children: X.name }), M.length > 0 && s.jsx(qn, { size: "sm", label: "Active branch", className: "dp-mono dp-hide-mobile", value: et?.tip ?? "", onChange: (j) => {
    j && e.navigate(V.tree(j, ""));
  }, options: M.map((j) => ({
    value: j.tip,
    label: `${j.name}${j.protected ? " (protected)" : ""}`
  })) })] })] }), s.jsxs("div", { className: "dp-topbar-right", children: [e.localPanelSlot && s.jsxs("div", { className: "dp-row", style: { gap: 4 }, children: [s.jsx(Z, { type: "button", size: "sm", variant: e.localModeActive ? "quiet" : "primary", "data-testid": "mode-cloud", onClick: () => e.onToggleLocalMode?.(!1), children: "Cloud" }), s.jsx(Z, { type: "button", size: "sm", variant: e.localModeActive ? "primary" : "quiet", leadingIcon: I("storage"), "data-testid": "mode-local", onClick: () => e.onToggleLocalMode?.(!0), children: "Local" })] }), X && e.onCloneRequested && !e.localModeActive && s.jsx(Z, { type: "button", variant: "primary", size: "sm", leadingIcon: I("download"), "data-testid": "clone-btn", onClick: () => e.onCloneRequested?.(X), children: "Clone local" }), s.jsxs(Z, { type: "button", variant: "quiet", size: "sm", className: "dp-hide-mobile", leadingIcon: I("search"), onClick: () => e.navigate(W ? V.search("") : V.wsSearch("")), title: "Search code & assets (/)", children: ["Search ", s.jsx("span", { className: "dp-kbd", children: "/" })] }), s.jsx(Z, { type: "button", variant: "quiet", size: "sm", onClick: () => d(!0), "data-testid": "open-command-palette-btn", title: "Command Palette (Cmd/Ctrl+K)", children: s.jsx("span", { className: "dp-kbd", children: "⌘K" }) }), s.jsx(Va, { icon: I(l === "light" ? "sun" : "contrast"), variant: "ghost", size: "sm", iconSize: 13, onClick: _e, "aria-label": `Theme: ${l}`, title: `Switch theme (current: ${l})`, "data-testid": "theme-cycle-btn" }), s.jsx(Va, { icon: I("keyboard"), variant: "ghost", size: "sm", iconSize: 13, className: "dp-hide-mobile", onClick: () => g(!0), "aria-label": "Keyboard shortcuts", title: "Keyboard shortcuts (?)" }), _i && s.jsx(Va, { icon: I("panel-right"), variant: "ghost", size: "sm", iconSize: 14, "aria-label": "Toggle right inspector rail", onClick: () => c((j) => !j), title: "Toggle Right Rail (])" }), e.extraTopBarRight] })] }), X && !e.localModeActive && s.jsx("nav", { className: "dp-subnav", "aria-label": "Repository sections", children: s.jsx(yg, { label: "Repository navigation", value: zi, ids: $s.map((j) => j.id), onChange: $, children: $s.map((j) => s.jsx(ku, { selected: zi === j.id, chip: j.chip, onSelect: () => $(j.id), children: s.jsxs("span", { "data-testid": j.testId, style: { display: "inline-flex", alignItems: "center", gap: 5 }, children: [s.jsx(le, { name: j.icon, size: 13 }), j.label] }) }, j.id)) }) }), e.localModeActive && e.localPanelSlot ? s.jsx("main", { className: "dp-main", style: { flex: 1 }, children: e.localPanelSlot }) : s.jsxs("div", { className: "dp-grid", "data-left": i ? "open" : "closed", "data-right": _i && r ? "open" : "closed", children: [i && s.jsx("aside", { className: "dp-rail-left", "aria-label": W ? "File tree navigation" : "Workspace navigation", children: W && ye ? s.jsx(y2, { client: e.client, repoId: W, rev: ye, activePath: O.kind === "tree" || O.kind === "blob" ? O.path : "", locks: L, onOpenDir: (j) => e.navigate(V.tree(ye, j)), onOpenFile: (j) => e.navigate(V.blob(ye, j)), onOpenQuickFinder: () => h(!0) }) : s.jsxs("div", { style: { padding: 10, display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }, children: [s.jsx(Y, { role: "caption", children: "Workspace Views" }), s.jsxs("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "repos" && D === "all", style: { paddingLeft: 8 }, onClick: () => {
    ee("all"), e.navigate(V.repos());
  }, children: ["All Repositories (", w.length, ")"] }), s.jsx("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "repos" && D === "volumes", style: { paddingLeft: 8 }, onClick: () => {
    ee("volumes"), e.navigate(V.repos());
  }, children: "Volumes / Large Assets" }), s.jsx("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "ws-search", style: { paddingLeft: 8 }, onClick: () => e.navigate(V.wsSearch("")), children: "Workspace Search" }), s.jsx("button", { type: "button", className: "dp-tree-row", "aria-selected": O.kind === "ws-insights", style: { paddingLeft: 8 }, onClick: () => e.navigate(V.wsInsights()), children: "Workspace Insights" }), s.jsx("div", { style: { marginTop: 8 }, children: s.jsx(Y, { role: "caption", children: "Quick Jump" }) }), w.slice(0, 20).map((j) => s.jsx("button", { type: "button", className: "dp-tree-row", style: { paddingLeft: 8 }, onClick: () => e.navigate(V.repoHome(j.repo_id)), children: j.name }, j.repo_id))] }) }), s.jsxs("main", { className: "dp-main", children: [x && s.jsx(Gt, { tone: x.kind === "err" ? "danger" : "default", icon: x.kind === "ok" ? I("check") : void 0, "data-testid": "status-banner", children: s.jsxs("div", { className: "dp-row", style: { justifyContent: "space-between", width: "100%" }, children: [s.jsx("span", { children: x.text }), s.jsx(Z, { type: "button", size: "sm", variant: "ghost", onClick: () => b(null), children: "Dismiss" })] }) }), O.kind === "repos" && s.jsx(_2, { workspaceId: Fe, repos: w, loading: N, error: R, filter: D, onFilterChange: ee, onOpenRepo: (j) => e.navigate(V.repoHome(j.repo_id)), onCreateRepo: async (j) => {
    const k = await e.client.createRepo(Fe, j);
    await Ye(), e.navigate(V.repoHome(k.repo_id));
  }, onOpenWorkspaceSearch: (j) => e.navigate(V.wsSearch(j)), onOpenWorkspaceInsights: () => e.navigate(V.wsInsights()) }), O.kind === "ws-search" && s.jsx(Ih, { client: e.client, workspaceId: Fe, initialQuery: O.q, onUpdateQuery: (j) => e.navigate(V.wsSearch(j)), onOpenHit: (j) => e.navigate(V.blob(j.rev, j.path, j.line, j.line, j.repo_id)) }), O.kind === "ws-insights" && s.jsx(Ph, { client: e.client, workspaceId: Fe, window: O.window, onWindowChange: (j) => e.navigate(V.wsInsights(j)), onOpenRepo: (j) => e.navigate(V.repoHome(j)) }), (O.kind === "repo-home" || O.kind === "tree" || O.kind === "blob") && W && (ye ? s.jsx(D2, { client: e.client, repoId: W, rev: ye, mode: O.kind === "blob" ? "blob" : "tree", currentPath: O.kind === "tree" || O.kind === "blob" ? O.path : "", lineStart: O.kind === "blob" ? O.lineStart : void 0, lineEnd: O.kind === "blob" ? O.lineEnd : void 0, locks: L, showBlame: S, onToggleBlame: () => z((j) => !j), onOpenDir: (j) => e.navigate(V.tree(ye, j)), onOpenFile: (j) => e.navigate(V.blob(ye, j)), onSelectLines: (j, k) => {
    O.kind === "blob" && e.navigate(V.blob(ye, O.path, j, k), { replace: !0 });
  }, onCopyPermalink: Oe, onNavigateRev: (j) => e.navigate(V.revDetail(j)), onSymbolsChange: Ke, onOpenInUnrealDiff: e.openInUnrealDiff }) : s.jsx(ne, { children: s.jsx(mt, { icon: s.jsx(le, { name: "repo", size: 16 }), title: "Repository has no commits yet", hint: s.jsxs(s.Fragment, { children: ["Clone or push an initial revision with ", s.jsx("span", { className: "dp-mono", children: "xeno-depot push" }), "."] }) }) })), O.kind === "revs" && W && s.jsx(Q2, { client: e.client, repoId: W, branch: O.branch, onOpenRev: (j) => e.navigate(V.revDetail(j)), onOpenChecks: (j) => e.navigate(V.checks(j)) }), O.kind === "rev-detail" && W && s.jsx(Z2, { client: e.client, repoId: W, rev: O.rev, locks: L, hunkJumpSignal: y, onOpenChecks: (j) => e.navigate(V.checks(j)), onOpenFile: (j) => e.navigate(V.blob(O.rev, j)), onOpenInUnrealDiff: e.openInUnrealDiff }), O.kind === "checks" && W && s.jsx(K2, { client: e.client, repoId: W, rev: O.rev === "HEAD" ? ye : O.rev, onAnnotationFeedback: async (j, k, U) => {
    await e.client.submitAnnotationFeedback(W, j, {
      rule_id: k.rule_id,
      path: k.path,
      line: k.start_line,
      verdict: U
    }), Yt("ok", `Feedback recorded (${U})`);
  } }), O.kind === "locks" && W && s.jsx(F2, { locks: L, loading: !1, onAcquire: zn, onRelease: Ds }), O.kind === "reviews" && W && s.jsx(J2, { client: e.client, repoId: W, branches: M, initialState: O.state, onOpenReview: (j) => e.navigate(V.reviewDetail(j)) }), O.kind === "review-detail" && W && s.jsx(I2, { client: e.client, workspaceId: Fe, repoId: W, reviewId: O.reviewId, initialTab: O.tab, locks: L, hunkJumpSignal: y, resolveTaskSummaries: e.resolveTaskSummaries, onOpenFile: (j) => e.navigate(V.blob(Q?.head_rev || ye, j)), onOpenInUnrealDiff: e.openInUnrealDiff, onReviewLoaded: (j, k) => {
    Re(j), Pe(k);
  } }), O.kind === "compare" && W && s.jsx(W2, { client: e.client, repoId: W, branches: M, baseId: O.base, headId: O.head, locks: L, hunkJumpSignal: y, onChangeCompare: (j, k) => e.navigate(V.compare(j, k), { replace: !0 }), onOpenFile: (j) => e.navigate(V.blob(ye, j)), onOpenInUnrealDiff: e.openInUnrealDiff }), (O.kind === "branches" || O.kind === "tags") && W && s.jsx(P2, { mode: O.kind, client: e.client, repoId: W, branches: M, defaultBranch: X?.default_branch, onRefreshBranches: async () => {
    const j = await e.client.listBranches(W);
    C(j.branches);
  }, onOpenBranchTree: (j) => e.navigate(V.tree(j, "")), onCompareBranch: (j, k) => e.navigate(V.compare(j, k)), onSwitchMode: (j) => e.navigate(j === "branches" ? V.branches() : V.tags()) }), O.kind === "releases" && W && s.jsx(e5, { client: e.client, repoId: W, selectedReleaseId: O.releaseId }), O.kind === "search" && W && s.jsx(Ih, { client: e.client, workspaceId: Fe, repoId: W, initialQuery: O.q, onUpdateQuery: (j) => e.navigate(V.search(j)), onOpenHit: (j) => e.navigate(V.blob(j.rev, j.path, j.line, j.line)) }), O.kind === "insights" && W && s.jsx(Ph, { client: e.client, workspaceId: Fe, repoId: W, window: O.window, onWindowChange: (j) => e.navigate(V.insights(j)) }), O.kind === "rulesets" && W && s.jsx(l5, { client: e.client, repoId: W }), O.kind === "not-found" && s.jsx("div", { "data-testid": "depot-not-found", children: s.jsx(ne, { children: s.jsx(mt, { icon: s.jsx(le, { name: "alert", size: 16 }), title: "Not found", hint: "The requested repository or path does not exist or you do not have access.", action: s.jsx(Z, { type: "button", variant: "primary", size: "sm", onClick: () => e.navigate(V.repos()), children: "Back to Repositories" }) }) }) })] }), _i && r && s.jsx("aside", { className: "dp-rail-right", "aria-label": "Repository telemetry and inspector", children: s.jsx(a5, { mode: Nr, repo: X, insights: G, locks: L, latestCheck: he, blobPath: O.kind === "blob" ? O.path : void 0, symbols: we, reviewDetail: Q, linkedTasks: ie, onJumpSymbolLine: (j) => {
    O.kind === "blob" && e.navigate(V.blob(O.rev, O.path, j, j), { replace: !0 });
  }, onQuickLock: (j) => void zn(j), onQuickUnlock: (j) => void Ds(j), onOpenExternal: e.openExternal }) })] }), s.jsx(b2, { open: u, commands: pt, onClose: () => d(!1) }), W && ye && s.jsx(j2, { open: m, client: e.client, repoId: W, rev: ye, onSelectPath: (j) => e.navigate(V.blob(ye, j)), onClose: () => h(!1) }), s.jsx(S2, { open: f, onClose: () => g(!1) })] });
}
function o5(e, t) {
  let n = Dy.createRoot(e);
  return n.render(nl.createElement(s5, { host: t })), {
    unmount() {
      n && (n.unmount(), n = null), jg();
    }
  };
}
const r5 = {
  mount: o5,
  createSdkUiClient: By,
  parseDepotRoute: cg,
  depotRoutes: ug,
  version: "0.1.0"
};
typeof window < "u" && (window.XenoDepotUi = r5);
export {
  q as B,
  Y as T,
  By as a,
  r5 as b,
  qb as c,
  ug as d,
  o5 as m,
  cg as p
};
