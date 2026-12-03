function qr(e) {
  return e && e.__esModule && Object.prototype.hasOwnProperty.call(e, "default") ? e.default : e;
}
var Ur = { exports: {} }, D = {};
/**
 * @license React
 * react.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var sn = Symbol.for("react.transitional.element"), El = Symbol.for("react.portal"), Al = Symbol.for("react.fragment"), Tl = Symbol.for("react.strict_mode"), Il = Symbol.for("react.profiler"), vl = Symbol.for("react.consumer"), Pl = Symbol.for("react.context"), _l = Symbol.for("react.forward_ref"), zl = Symbol.for("react.suspense"), Ll = Symbol.for("react.memo"), Vr = Symbol.for("react.lazy"), Dl = Symbol.for("react.activity"), Rl = Symbol.for("react.view_transition"), Hn = Symbol.iterator;
function Fl(e) {
  return e === null || typeof e != "object" ? null : (e = Hn && e[Hn] || e["@@iterator"], typeof e == "function" ? e : null);
}
var Wr = {
  isMounted: function() {
    return !1;
  },
  enqueueForceUpdate: function() {
  },
  enqueueReplaceState: function() {
  },
  enqueueSetState: function() {
  }
}, Yr = Object.assign, Qr = {};
function Me(e, t, n) {
  this.props = e, this.context = t, this.refs = Qr, this.updater = n || Wr;
}
Me.prototype.isReactComponent = {};
Me.prototype.setState = function(e, t) {
  if (typeof e != "object" && typeof e != "function" && e != null)
    throw Error(
      "takes an object of state variables to update or a function which returns an object of state variables."
    );
  this.updater.enqueueSetState(this, e, t, "setState");
};
Me.prototype.forceUpdate = function(e) {
  this.updater.enqueueForceUpdate(this, e, "forceUpdate");
};
function Xr() {
}
Xr.prototype = Me.prototype;
function cn(e, t, n) {
  this.props = e, this.context = t, this.refs = Qr, this.updater = n || Wr;
}
var fn = cn.prototype = new Xr();
fn.constructor = cn;
Yr(fn, Me.prototype);
fn.isPureReactComponent = !0;
var $n = Array.isArray;
function Vt() {
}
var U = { H: null, A: null, T: null, S: null }, Gr = Object.prototype.hasOwnProperty;
function pn(e, t, n) {
  var r = n.ref;
  return {
    $$typeof: sn,
    type: e,
    key: t,
    ref: r !== void 0 ? r : null,
    props: n
  };
}
function Ol(e, t) {
  return pn(e.type, t, e.props);
}
function hn(e) {
  return typeof e == "object" && e !== null && e.$$typeof === sn;
}
function Ml(e) {
  var t = { "=": "=0", ":": "=2" };
  return "$" + e.replace(/[=:]/g, function(n) {
    return t[n];
  });
}
var qn = /\/+/g;
function vt(e, t) {
  return typeof e == "object" && e !== null && e.key != null ? Ml("" + e.key) : t.toString(36);
}
function Nl(e) {
  switch (e.status) {
    case "fulfilled":
      return e.value;
    case "rejected":
      throw e.reason;
    default:
      switch (typeof e.status == "string" ? e.then(Vt, Vt) : (e.status = "pending", e.then(
        function(t) {
          e.status === "pending" && (e.status = "fulfilled", e.value = t);
        },
        function(t) {
          e.status === "pending" && (e.status = "rejected", e.reason = t);
        }
      )), e.status) {
        case "fulfilled":
          return e.value;
        case "rejected":
          throw e.reason;
      }
  }
  throw e;
}
function Re(e, t, n, r, i) {
  var o = typeof e;
  (o === "undefined" || o === "boolean") && (e = null);
  var l = !1;
  if (e === null) l = !0;
  else
    switch (o) {
      case "bigint":
      case "string":
      case "number":
        l = !0;
        break;
      case "object":
        switch (e.$$typeof) {
          case sn:
          case El:
            l = !0;
            break;
          case Vr:
            return l = e._init, Re(
              l(e._payload),
              t,
              n,
              r,
              i
            );
        }
    }
  if (l)
    return i = i(e), l = r === "" ? "." + vt(e, 0) : r, $n(i) ? (n = "", l != null && (n = l.replace(qn, "$&/") + "/"), Re(i, t, n, "", function(s) {
      return s;
    })) : i != null && (hn(i) && (i = Ol(
      i,
      n + (i.key == null || e && e.key === i.key ? "" : ("" + i.key).replace(
        qn,
        "$&/"
      ) + "/") + l
    )), t.push(i)), 1;
  l = 0;
  var u = r === "" ? "." : r + ":";
  if ($n(e))
    for (var a = 0; a < e.length; a++)
      r = e[a], o = u + vt(r, a), l += Re(
        r,
        t,
        n,
        o,
        i
      );
  else if (a = Fl(e), typeof a == "function")
    for (e = a.call(e), a = 0; !(r = e.next()).done; )
      r = r.value, o = u + vt(r, a++), l += Re(
        r,
        t,
        n,
        o,
        i
      );
  else if (o === "object") {
    if (typeof e.then == "function")
      return Re(
        Nl(e),
        t,
        n,
        r,
        i
      );
    throw t = String(e), Error(
      "Objects are not valid as a React child (found: " + (t === "[object Object]" ? "object with keys {" + Object.keys(e).join(", ") + "}" : t) + "). If you meant to render a collection of children, use an array instead."
    );
  }
  return l;
}
function it(e, t, n) {
  if (e == null) return e;
  var r = [], i = 0;
  return Re(e, r, "", "", function(o) {
    return t.call(n, o, i++);
  }), r;
}
function Bl(e) {
  if (e._status === -1) {
    var t = e._result, n = t();
    n.then(
      function(r) {
        (e._status === 0 || e._status === -1) && (e._status = 1, e._result = r, n.status === void 0 && (n.status = "fulfilled", n.value = r));
      },
      function(r) {
        (e._status === 0 || e._status === -1) && (e._status = 2, e._result = r, n.status === void 0 && (n.status = "rejected", n.reason = r));
      }
    ), e._status === -1 && (e._status = 0, e._result = n);
  }
  if (e._status === 1) return e._result.default;
  throw e._result;
}
var Un = typeof reportError == "function" ? reportError : function(e) {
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
};
function Kr(e) {
  var t = U.T, n = {};
  n.types = t !== null ? t.types : null, U.T = n;
  try {
    var r = e(), i = U.S;
    i !== null && i(n, r), typeof r == "object" && r !== null && typeof r.then == "function" && r.then(Vt, Un);
  } catch (o) {
    Un(o);
  } finally {
    t !== null && n.types !== null && (t.types = n.types), U.T = t;
  }
}
function Jr(e) {
  var t = U.T;
  if (t !== null) {
    var n = t.types;
    n === null ? t.types = [e] : n.indexOf(e) === -1 && n.push(e);
  } else Kr(Jr.bind(null, e));
}
var jl = {
  map: it,
  forEach: function(e, t, n) {
    it(
      e,
      function() {
        t.apply(this, arguments);
      },
      n
    );
  },
  count: function(e) {
    var t = 0;
    return it(e, function() {
      t++;
    }), t;
  },
  toArray: function(e) {
    return it(e, function(t) {
      return t;
    }) || [];
  },
  only: function(e) {
    if (!hn(e))
      throw Error(
        "React.Children.only expected to receive a single React element child."
      );
    return e;
  }
};
D.Activity = Dl;
D.Children = jl;
D.Component = Me;
D.Fragment = Al;
D.Profiler = Il;
D.PureComponent = cn;
D.StrictMode = Tl;
D.Suspense = zl;
D.ViewTransition = Rl;
D.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = U;
D.__COMPILER_RUNTIME = {
  __proto__: null,
  c: function(e) {
    return U.H.useMemoCache(e);
  }
};
D.addTransitionType = Jr;
D.cache = function(e) {
  return function() {
    return e.apply(null, arguments);
  };
};
D.cacheSignal = function() {
  return null;
};
D.cloneElement = function(e, t, n) {
  if (e == null)
    throw Error(
      "The argument must be a React element, but you passed " + e + "."
    );
  var r = Yr({}, e.props), i = e.key;
  if (t != null)
    for (o in t.key !== void 0 && (i = "" + t.key), t)
      !Gr.call(t, o) || o === "key" || o === "__self" || o === "__source" || o === "ref" && t.ref === void 0 || (r[o] = t[o]);
  var o = arguments.length - 2;
  if (o === 1) r.children = n;
  else if (1 < o) {
    for (var l = Array(o), u = 0; u < o; u++)
      l[u] = arguments[u + 2];
    r.children = l;
  }
  return pn(e.type, i, r);
};
D.createContext = function(e) {
  return e = {
    $$typeof: Pl,
    _currentValue: e,
    _currentValue2: e,
    _threadCount: 0,
    Provider: null,
    Consumer: null
  }, e.Provider = e, e.Consumer = {
    $$typeof: vl,
    _context: e
  }, e;
};
D.createElement = function(e, t, n) {
  var r, i = {}, o = null;
  if (t != null)
    for (r in t.key !== void 0 && (o = "" + t.key), t)
      Gr.call(t, r) && r !== "key" && r !== "__self" && r !== "__source" && (i[r] = t[r]);
  var l = arguments.length - 2;
  if (l === 1) i.children = n;
  else if (1 < l) {
    for (var u = Array(l), a = 0; a < l; a++)
      u[a] = arguments[a + 2];
    i.children = u;
  }
  if (e && e.defaultProps)
    for (r in l = e.defaultProps, l)
      i[r] === void 0 && (i[r] = l[r]);
  return pn(e, o, i);
};
D.createRef = function() {
  return { current: null };
};
D.forwardRef = function(e) {
  return { $$typeof: _l, render: e };
};
D.isValidElement = hn;
D.lazy = function(e) {
  return {
    $$typeof: Vr,
    _payload: { _status: -1, _result: e },
    _init: Bl
  };
};
D.memo = function(e, t) {
  return {
    $$typeof: Ll,
    type: e,
    compare: t === void 0 ? null : t
  };
};
D.startTransition = Kr;
D.unstable_useCacheRefresh = function() {
  return U.H.useCacheRefresh();
};
D.use = function(e) {
  return U.H.use(e);
};
D.useActionState = function(e, t, n) {
  return U.H.useActionState(e, t, n);
};
D.useCallback = function(e, t) {
  return U.H.useCallback(e, t);
};
D.useContext = function(e) {
  return U.H.useContext(e);
};
D.useDebugValue = function() {
};
D.useDeferredValue = function(e, t) {
  return U.H.useDeferredValue(e, t);
};
D.useEffect = function(e, t) {
  return U.H.useEffect(e, t);
};
D.useEffectEvent = function(e) {
  return U.H.useEffectEvent(e);
};
D.useId = function() {
  return U.H.useId();
};
D.useImperativeHandle = function(e, t, n) {
  return U.H.useImperativeHandle(e, t, n);
};
D.useInsertionEffect = function(e, t) {
  return U.H.useInsertionEffect(e, t);
};
D.useLayoutEffect = function(e, t) {
  return U.H.useLayoutEffect(e, t);
};
D.useMemo = function(e, t) {
  return U.H.useMemo(e, t);
};
D.useOptimistic = function(e, t) {
  return U.H.useOptimistic(e, t);
};
D.useReducer = function(e, t, n) {
  return U.H.useReducer(e, t, n);
};
D.useRef = function(e) {
  return U.H.useRef(e);
};
D.useState = function(e) {
  return U.H.useState(e);
};
D.useSyncExternalStore = function(e, t, n) {
  return U.H.useSyncExternalStore(
    e,
    t,
    n
  );
};
D.useTransition = function() {
  return U.H.useTransition();
};
D.version = "19.3.1";
Ur.exports = D;
var Hl = Ur.exports;
const Np = /* @__PURE__ */ qr(Hl);
var Zr = { exports: {} }, gt = {};
/**
 * @license React
 * react-jsx-runtime.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var $l = Symbol.for("react.transitional.element"), ql = Symbol.for("react.fragment");
function ei(e, t, n) {
  var r = null;
  if (n !== void 0 && (r = "" + n), t.key !== void 0 && (r = "" + t.key), "key" in t) {
    n = {};
    for (var i in t)
      i !== "key" && (n[i] = t[i]);
  } else n = t;
  return t = n.ref, {
    $$typeof: $l,
    type: e,
    key: r,
    ref: t !== void 0 ? t : null,
    props: n
  };
}
gt.Fragment = ql;
gt.jsx = ei;
gt.jsxs = ei;
Zr.exports = gt;
var Pt = Zr.exports;
function Ul(e, t) {
  const n = {};
  return (e[e.length - 1] === "" ? [...e, ""] : e).join(
    (n.padRight ? " " : "") + "," + (n.padLeft === !1 ? "" : " ")
  ).trim();
}
const Vl = /^[$_\p{ID_Start}][$_\u{200C}\u{200D}\p{ID_Continue}]*$/u, Wl = /^[$_\p{ID_Start}][-$_\u{200C}\u{200D}\p{ID_Continue}]*$/u, Yl = {};
function Vn(e, t) {
  return (Yl.jsx ? Wl : Vl).test(e);
}
const Ql = /[ \t\n\f\r]/g;
function Xl(e) {
  return typeof e == "object" ? e.type === "text" ? Wn(e.value) : !1 : Wn(e);
}
function Wn(e) {
  return e.replace(Ql, "") === "";
}
class Ze {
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
  constructor(t, n, r) {
    this.normal = n, this.property = t, r && (this.space = r);
  }
}
Ze.prototype.normal = {};
Ze.prototype.property = {};
Ze.prototype.space = void 0;
function ti(e, t) {
  const n = {}, r = {};
  for (const i of e)
    Object.assign(n, i.property), Object.assign(r, i.normal);
  return new Ze(n, r, t);
}
function Wt(e) {
  return e.toLowerCase();
}
class re {
  /**
   * @param {string} property
   *   Property.
   * @param {string} attribute
   *   Attribute.
   * @returns
   *   Info.
   */
  constructor(t, n) {
    this.attribute = n, this.property = t;
  }
}
re.prototype.attribute = "";
re.prototype.booleanish = !1;
re.prototype.boolean = !1;
re.prototype.commaOrSpaceSeparated = !1;
re.prototype.commaSeparated = !1;
re.prototype.defined = !1;
re.prototype.mustUseProperty = !1;
re.prototype.number = !1;
re.prototype.overloadedBoolean = !1;
re.prototype.property = "";
re.prototype.spaceSeparated = !1;
re.prototype.space = void 0;
let Gl = 0;
const L = Pe(), Q = Pe(), Yt = Pe(), E = Pe(), $ = Pe(), Ie = Pe(), le = Pe();
function Pe() {
  return 2 ** ++Gl;
}
const Qt = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  boolean: L,
  booleanish: Q,
  commaOrSpaceSeparated: le,
  commaSeparated: Ie,
  number: E,
  overloadedBoolean: Yt,
  spaceSeparated: $
}, Symbol.toStringTag, { value: "Module" })), _t = (
  /** @type {ReadonlyArray<keyof typeof types>} */
  Object.keys(Qt)
);
class mn extends re {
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
  constructor(t, n, r, i) {
    let o = -1;
    if (super(t, n), Yn(this, "space", i), typeof r == "number")
      for (; ++o < _t.length; ) {
        const l = _t[o];
        Yn(this, _t[o], (r & Qt[l]) === Qt[l]);
      }
  }
}
mn.prototype.defined = !0;
function Yn(e, t, n) {
  n && (e[t] = n);
}
function Ne(e) {
  const t = {}, n = {};
  for (const [r, i] of Object.entries(e.properties)) {
    const o = new mn(
      r,
      e.transform(e.attributes || {}, r),
      i,
      e.space
    );
    e.mustUseProperty && e.mustUseProperty.includes(r) && (o.mustUseProperty = !0), t[r] = o, n[Wt(r)] = r, n[Wt(o.attribute)] = r;
  }
  return new Ze(t, n, e.space);
}
const ni = Ne({
  properties: {
    ariaActiveDescendant: null,
    ariaAtomic: Q,
    ariaAutoComplete: null,
    ariaBusy: Q,
    ariaChecked: Q,
    ariaColCount: E,
    ariaColIndex: E,
    ariaColSpan: E,
    ariaControls: $,
    ariaCurrent: null,
    ariaDescribedBy: $,
    ariaDetails: null,
    ariaDisabled: Q,
    ariaDropEffect: $,
    ariaErrorMessage: null,
    ariaExpanded: Q,
    ariaFlowTo: $,
    ariaGrabbed: Q,
    ariaHasPopup: null,
    ariaHidden: Q,
    ariaInvalid: null,
    ariaKeyShortcuts: null,
    ariaLabel: null,
    ariaLabelledBy: $,
    ariaLevel: E,
    ariaLive: null,
    ariaModal: Q,
    ariaMultiLine: Q,
    ariaMultiSelectable: Q,
    ariaOrientation: null,
    ariaOwns: $,
    ariaPlaceholder: null,
    ariaPosInSet: E,
    ariaPressed: Q,
    ariaReadOnly: Q,
    ariaRelevant: null,
    ariaRequired: Q,
    ariaRoleDescription: $,
    ariaRowCount: E,
    ariaRowIndex: E,
    ariaRowSpan: E,
    ariaSelected: Q,
    ariaSetSize: E,
    ariaSort: null,
    ariaValueMax: E,
    ariaValueMin: E,
    ariaValueNow: E,
    ariaValueText: null,
    role: null
  },
  transform(e, t) {
    return t === "role" ? t : "aria-" + t.slice(4).toLowerCase();
  }
});
function ri(e, t) {
  return t in e ? e[t] : t;
}
function ii(e, t) {
  return ri(e, t.toLowerCase());
}
const Kl = Ne({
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
    accept: Ie,
    acceptCharset: $,
    accessKey: $,
    action: null,
    allow: null,
    allowFullScreen: L,
    allowPaymentRequest: L,
    allowUserMedia: L,
    alpha: L,
    alt: null,
    as: null,
    async: L,
    autoCapitalize: null,
    autoComplete: $,
    autoFocus: L,
    autoPlay: L,
    blocking: $,
    capture: null,
    charSet: null,
    checked: L,
    cite: null,
    className: $,
    closedBy: null,
    colorSpace: null,
    cols: E,
    colSpan: E,
    command: null,
    commandFor: null,
    content: null,
    contentEditable: Q,
    controls: L,
    controlsList: $,
    coords: E | Ie,
    crossOrigin: null,
    data: null,
    dateTime: null,
    decoding: null,
    default: L,
    defer: L,
    dir: null,
    dirName: null,
    disabled: L,
    download: Yt,
    draggable: Q,
    encType: null,
    enterKeyHint: null,
    fetchPriority: null,
    form: null,
    formAction: null,
    formEncType: null,
    formMethod: null,
    formNoValidate: L,
    formTarget: null,
    headers: $,
    height: E,
    hidden: Yt,
    high: E,
    href: null,
    hrefLang: null,
    htmlFor: $,
    httpEquiv: $,
    id: null,
    imageSizes: null,
    imageSrcSet: null,
    inert: L,
    inputMode: null,
    integrity: null,
    is: null,
    isMap: L,
    itemId: null,
    itemProp: $,
    itemRef: $,
    itemScope: L,
    itemType: $,
    kind: null,
    label: null,
    lang: null,
    language: null,
    list: null,
    loading: null,
    loop: L,
    low: E,
    manifest: null,
    max: null,
    maxLength: E,
    media: null,
    method: null,
    min: null,
    minLength: E,
    multiple: L,
    muted: L,
    name: null,
    nonce: null,
    noModule: L,
    noValidate: L,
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
    open: L,
    optimum: E,
    pattern: null,
    ping: $,
    placeholder: null,
    playsInline: L,
    popover: null,
    popoverTarget: null,
    popoverTargetAction: null,
    poster: null,
    preload: null,
    readOnly: L,
    referrerPolicy: null,
    rel: $,
    required: L,
    reversed: L,
    rows: E,
    rowSpan: E,
    sandbox: $,
    scope: null,
    scoped: L,
    seamless: L,
    selected: L,
    shadowRootClonable: L,
    shadowRootCustomElementRegistry: L,
    shadowRootDelegatesFocus: L,
    shadowRootMode: null,
    shadowRootSerializable: L,
    shape: null,
    size: E,
    sizes: null,
    slot: null,
    span: E,
    spellCheck: Q,
    src: null,
    srcDoc: null,
    srcLang: null,
    srcSet: null,
    start: E,
    step: null,
    style: null,
    tabIndex: E,
    target: null,
    title: null,
    translate: null,
    type: null,
    typeMustMatch: L,
    useMap: null,
    value: Q,
    width: E,
    wrap: null,
    writingSuggestions: null,
    // Legacy.
    // See: https://html.spec.whatwg.org/#other-elements,-attributes-and-apis
    align: null,
    // Several. Use CSS `text-align` instead,
    aLink: null,
    // `<body>`. Use CSS `a:active {color}` instead
    archive: $,
    // `<object>`. List of URIs to archives
    axis: null,
    // `<td>` and `<th>`. Use `scope` on `<th>`
    background: null,
    // `<body>`. Use CSS `background-image` instead
    bgColor: null,
    // `<body>` and table elements. Use CSS `background-color` instead
    border: E,
    // `<table>`. Use CSS `border-width` instead,
    borderColor: null,
    // `<table>`. Use CSS `border-color` instead,
    bottomMargin: E,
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
    compact: L,
    // Lists. Use CSS to reduce space between items instead
    declare: L,
    // `<object>`
    event: null,
    // `<script>`
    face: null,
    // `<font>`. Use CSS instead
    frame: null,
    // `<table>`
    frameBorder: null,
    // `<iframe>`. Use CSS `border` instead
    hSpace: E,
    // `<img>` and `<object>`
    leftMargin: E,
    // `<body>`
    link: null,
    // `<body>`. Use CSS `a:link {color: *}` instead
    longDesc: null,
    // `<frame>`, `<iframe>`, and `<img>`. Use an `<a>`
    lowSrc: null,
    // `<img>`. Use a `<picture>`
    marginHeight: E,
    // `<body>`
    marginWidth: E,
    // `<body>`
    noResize: L,
    // `<frame>`
    noHref: L,
    // `<area>`. Use no href instead of an explicit `nohref`
    noShade: L,
    // `<hr>`. Use background-color and height instead of borders
    noWrap: L,
    // `<td>` and `<th>`
    object: null,
    // `<applet>`
    profile: null,
    // `<head>`
    prompt: null,
    // `<isindex>`
    rev: null,
    // `<link>`
    rightMargin: E,
    // `<body>`
    rules: null,
    // `<table>`
    scheme: null,
    // `<meta>`
    scrolling: Q,
    // `<frame>`. Use overflow in the child context
    standby: null,
    // `<object>`
    summary: null,
    // `<table>`
    text: null,
    // `<body>`. Use CSS `color` instead
    topMargin: E,
    // `<body>`
    valueType: null,
    // `<param>`
    version: null,
    // `<html>`. Use a doctype.
    vAlign: null,
    // Several. Use CSS `vertical-align` instead
    vLink: null,
    // `<body>`. Use CSS `a:visited {color}` instead
    vSpace: E,
    // `<img>` and `<object>`
    // Non-standard Properties.
    allowTransparency: null,
    autoCorrect: null,
    autoSave: null,
    credentialless: L,
    disablePictureInPicture: L,
    disableRemotePlayback: L,
    exportParts: Ie,
    part: $,
    prefix: null,
    property: null,
    results: E,
    security: null,
    unselectable: null
  },
  space: "html",
  transform: ii
}), Jl = Ne({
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
    about: le,
    accentHeight: E,
    accumulate: null,
    additive: null,
    alignmentBaseline: null,
    alphabetic: E,
    amplitude: E,
    arabicForm: null,
    ascent: E,
    attributeName: null,
    attributeType: null,
    azimuth: E,
    bandwidth: null,
    baselineShift: null,
    baseFrequency: null,
    baseProfile: null,
    bbox: null,
    begin: null,
    bias: E,
    by: null,
    calcMode: null,
    capHeight: E,
    className: $,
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
    descent: E,
    diffuseConstant: E,
    direction: null,
    display: null,
    dur: null,
    divisor: E,
    dominantBaseline: null,
    download: L,
    dx: null,
    dy: null,
    edgeMode: null,
    editable: null,
    elevation: E,
    enableBackground: null,
    end: null,
    event: null,
    exponent: E,
    externalResourcesRequired: null,
    fill: null,
    fillOpacity: E,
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
    g1: Ie,
    g2: Ie,
    glyphName: Ie,
    glyphOrientationHorizontal: null,
    glyphOrientationVertical: null,
    glyphRef: null,
    gradientTransform: null,
    gradientUnits: null,
    handler: null,
    hanging: E,
    hatchContentUnits: null,
    hatchUnits: null,
    height: null,
    href: null,
    hrefLang: null,
    horizAdvX: E,
    horizOriginX: E,
    horizOriginY: E,
    id: null,
    ideographic: E,
    imageRendering: null,
    initialVisibility: null,
    in: null,
    in2: null,
    intercept: E,
    k: E,
    k1: E,
    k2: E,
    k3: E,
    k4: E,
    kernelMatrix: le,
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
    limitingConeAngle: E,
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
    mediaSize: E,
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
    overlinePosition: E,
    overlineThickness: E,
    paintOrder: null,
    panose1: null,
    path: null,
    pathLength: E,
    patternContentUnits: null,
    patternTransform: null,
    patternUnits: null,
    phase: null,
    ping: $,
    pitch: null,
    playbackOrder: null,
    pointerEvents: null,
    points: null,
    pointsAtX: E,
    pointsAtY: E,
    pointsAtZ: E,
    preserveAlpha: null,
    preserveAspectRatio: null,
    primitiveUnits: null,
    propagate: null,
    property: le,
    r: null,
    radius: null,
    referrerPolicy: null,
    refX: null,
    refY: null,
    rel: le,
    rev: le,
    renderingIntent: null,
    repeatCount: null,
    repeatDur: null,
    requiredExtensions: le,
    requiredFeatures: le,
    requiredFonts: le,
    requiredFormats: le,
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
    specularConstant: E,
    specularExponent: E,
    spreadMethod: null,
    spacing: null,
    startOffset: null,
    stdDeviation: null,
    stemh: null,
    stemv: null,
    stitchTiles: null,
    stopColor: null,
    stopOpacity: null,
    strikethroughPosition: E,
    strikethroughThickness: E,
    string: null,
    stroke: null,
    strokeDashArray: le,
    strokeDashOffset: null,
    strokeLineCap: null,
    strokeLineJoin: null,
    strokeMiterLimit: E,
    strokeOpacity: E,
    strokeWidth: null,
    style: null,
    surfaceScale: E,
    syncBehavior: null,
    syncBehaviorDefault: null,
    syncMaster: null,
    syncTolerance: null,
    syncToleranceDefault: null,
    systemLanguage: le,
    tabIndex: E,
    tableValues: null,
    target: null,
    targetX: E,
    targetY: E,
    textAnchor: null,
    textDecoration: null,
    textRendering: null,
    textLength: null,
    timelineBegin: null,
    title: null,
    transformBehavior: null,
    type: null,
    typeOf: le,
    to: null,
    transform: null,
    transformOrigin: null,
    u1: null,
    u2: null,
    underlinePosition: E,
    underlineThickness: E,
    unicode: null,
    unicodeBidi: null,
    unicodeRange: null,
    unitsPerEm: E,
    values: null,
    vAlphabetic: E,
    vMathematical: E,
    vectorEffect: null,
    vHanging: E,
    vIdeographic: E,
    version: null,
    vertAdvY: E,
    vertOriginX: E,
    vertOriginY: E,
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
    xHeight: E,
    y: null,
    y1: null,
    y2: null,
    yChannelSelector: null,
    z: null,
    zoomAndPan: null
  },
  space: "svg",
  transform: ri
}), li = Ne({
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
  transform(e, t) {
    return "xlink:" + t.slice(5).toLowerCase();
  }
}), oi = Ne({
  attributes: { xmlnsxlink: "xmlns:xlink" },
  properties: { xmlnsXLink: null, xmlns: null },
  space: "xmlns",
  transform: ii
}), ui = Ne({
  properties: { xmlBase: null, xmlLang: null, xmlSpace: null },
  space: "xml",
  transform(e, t) {
    return "xml:" + t.slice(3).toLowerCase();
  }
}), Zl = {
  classId: "classID",
  dataType: "datatype",
  itemId: "itemID",
  strokeDashArray: "strokeDasharray",
  strokeDashOffset: "strokeDashoffset",
  strokeLineCap: "strokeLinecap",
  strokeLineJoin: "strokeLinejoin",
  strokeMiterLimit: "strokeMiterlimit",
  typeOf: "typeof",
  xLinkActuate: "xlinkActuate",
  xLinkArcRole: "xlinkArcrole",
  xLinkHref: "xlinkHref",
  xLinkRole: "xlinkRole",
  xLinkShow: "xlinkShow",
  xLinkTitle: "xlinkTitle",
  xLinkType: "xlinkType",
  xmlnsXLink: "xmlnsXlink"
}, eo = /[A-Z]/g, Qn = /-[a-z]/g, to = /^data[-\w.:]+$/i;
function no(e, t) {
  const n = Wt(t);
  let r = t, i = re;
  if (n in e.normal)
    return e.property[e.normal[n]];
  if (n.length > 4 && n.slice(0, 4) === "data" && to.test(t)) {
    if (t.charAt(4) === "-") {
      const o = t.slice(5).replace(Qn, io);
      r = "data" + o.charAt(0).toUpperCase() + o.slice(1);
    } else {
      const o = t.slice(4);
      if (!Qn.test(o)) {
        let l = o.replace(eo, ro);
        l.charAt(0) !== "-" && (l = "-" + l), t = "data" + l;
      }
    }
    i = mn;
  }
  return new i(r, t);
}
function ro(e) {
  return "-" + e.toLowerCase();
}
function io(e) {
  return e.charAt(1).toUpperCase();
}
const lo = ti([ni, Kl, li, oi, ui], "html"), dn = ti([ni, Jl, li, oi, ui], "svg");
function oo(e) {
  return e.join(" ").trim();
}
var Xn = /\/\*(?:[^*]|\*(?!\/))*\*\//g, uo = /\n/g, ao = /^\s*/, so = /^(\*?[-#/*\\\w]+(\[[0-9a-z_-]+\])?)\s*/, co = /^:\s*/, fo = /^((?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|url\((?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|[^)]*)\)|[^};])+)/, po = /^[;\s]*/, ho = `
`, Gn = "/", Kn = "*", Ue = "", mo = "comment", go = "declaration";
function yo(e, t) {
  if (typeof e != "string")
    throw new TypeError("First argument must be a string");
  if (!e) return [];
  t = t || {};
  var n = 1, r = 1;
  function i(m) {
    var k = m.match(uo);
    k && (n += k.length);
    var C = m.lastIndexOf(ho);
    r = ~C ? m.length - C : r + m.length;
  }
  function o() {
    var m = { line: n, column: r };
    return function(k) {
      return k.position = new l(m), s(), k;
    };
  }
  function l(m) {
    this.start = m, this.end = { line: n, column: r }, this.source = t.source;
  }
  l.prototype.content = e;
  function u(m) {
    var k = new Error(
      t.source + ":" + n + ":" + r + ": " + m
    );
    if (k.reason = m, k.filename = t.source, k.line = n, k.column = r, k.source = e, !t.silent) throw k;
  }
  function a(m) {
    var k = m.exec(e);
    if (k) {
      var C = k[0];
      return i(C), e = e.slice(C.length), k;
    }
  }
  function s() {
    a(ao);
  }
  function c(m) {
    for (var k; k = f(); )
      m.push(k);
    return m;
  }
  function f() {
    var m = o();
    if (!(Gn != e.charAt(0) || Kn != e.charAt(1))) {
      for (var k = 2; Ue != e.charAt(k) && (Kn != e.charAt(k) || Gn != e.charAt(k + 1)); )
        ++k;
      if (k += 2, Ue === e.charAt(k - 1))
        return u("End of comment missing");
      var C = e.slice(2, k - 2);
      return r += 2, i(C), e = e.slice(k), r += 2, m({
        type: mo,
        comment: C
      });
    }
  }
  function h() {
    var m = o(), k = a(so);
    if (k) {
      if (f(), !a(co)) return u("property missing ':'");
      var C = a(fo), y = m({
        type: go,
        property: k[0].replace(Xn, Ue).trim(),
        value: C ? C[0].replace(Xn, Ue).trim() : Ue
      });
      return a(po), y;
    }
  }
  function p() {
    var m = [];
    c(m);
    for (var k; k = h(); )
      m.push(k), c(m);
    return m;
  }
  return s(), p();
}
function ko(e, t) {
  let n = null;
  if (!e || typeof e != "string") return n;
  const r = yo(e), i = typeof t == "function";
  return r.forEach((o) => {
    if (o.type !== "declaration") return;
    const { property: l, value: u } = o;
    i ? t(l, u, o) : u && (n = n ?? {}, n[l] = u);
  }), n;
}
const ai = si("end"), gn = si("start");
function si(e) {
  return t;
  function t(n) {
    const r = n && n.position && n.position[e] || {};
    if (typeof r.line == "number" && r.line > 0 && typeof r.column == "number" && r.column > 0)
      return {
        line: r.line,
        column: r.column,
        offset: typeof r.offset == "number" && r.offset > -1 ? r.offset : void 0
      };
  }
}
function ci(e) {
  const t = gn(e), n = ai(e);
  if (t && n)
    return { start: t, end: n };
}
function Ye(e) {
  return !e || typeof e != "object" ? "" : "position" in e || "type" in e ? Jn(e.position) : "start" in e || "end" in e ? Jn(e) : "line" in e || "column" in e ? Xt(e) : "";
}
function Xt(e) {
  return Zn(e && e.line) + ":" + Zn(e && e.column);
}
function Jn(e) {
  return Xt(e && e.start) + "-" + Xt(e && e.end);
}
function Zn(e) {
  return e && typeof e == "number" ? e : 1;
}
class yt extends Error {
  /**
   * Create a message for `reason`.
   *
   * > 🪦 **Note**: also has obsolete signatures.
   *
   * @overload
   * @param {string} reason
   *   Reason for message, should use markdown.
   * @param {Options | null | undefined} [options]
   *   Configuration (optional).
   * @returns
   *   Instance of `VFileMessage`.
   *
   * @overload
   * @param {string} reason
   *   Reason for message, should use markdown.
   * @param {Node | NodeLike | null | undefined} parent
   *   Node or node-like, used for `ancestors` and `place`.
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (optional).
   * @returns
   *   Instance of `VFileMessage`.
   *
   * @overload
   * @param {string} reason
   *   Reason for message, should use markdown.
   * @param {Point | Position | null | undefined} place
   *   Place of message.
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (optional).
   * @returns
   *   Instance of `VFileMessage`.
   *
   * @overload
   * @param {string} reason
   *   Reason for message, should use markdown.
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (optional).
   * @returns
   *   Instance of `VFileMessage`.
   *
   * @overload
   * @param {Error | VFileMessage} cause
   *   Original error cause of the message.
   * @param {Node | NodeLike | null | undefined} parent
   *   Node or node-like, used for `ancestors` and `place`.
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (optional).
   * @returns
   *   Instance of `VFileMessage`.
   *
   * @overload
   * @param {Error | VFileMessage} cause
   *   Original error cause of the message.
   * @param {Point | Position | null | undefined} place
   *   Place of message.
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (optional).
   * @returns
   *   Instance of `VFileMessage`.
   *
   * @overload
   * @param {Error | VFileMessage} cause
   *   Original error cause of the message.
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (optional).
   * @returns
   *   Instance of `VFileMessage`.
   *
   * @param {Error | VFileMessage | string} causeOrReason
   *   Reason for message, should use markdown.
   * @param {Node | NodeLike | Options | Point | Position | string | null | undefined} [optionsOrParentOrPlace]
   *   Configuration (optional).
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (example:
   *   `'my-package:my-rule'` or `'my-rule'`).
   * @returns
   *   Instance of `VFileMessage`.
   */
  // eslint-disable-next-line complexity
  constructor(t, n, r) {
    super(), typeof n == "string" && (r = n, n = void 0);
    let i = "", o = {}, l = !1;
    if (n && ("line" in n && "column" in n ? o = { place: n } : "start" in n && "end" in n ? o = { place: n } : "type" in n ? o = {
      ancestors: [n],
      place: n.position
    } : o = { ...n }), typeof t == "string" ? i = t : !o.cause && t && (l = !0, i = t.message, o.cause = t), !o.ruleId && !o.source && typeof r == "string") {
      const a = r.indexOf(":");
      a === -1 ? o.ruleId = r : (o.source = r.slice(0, a), o.ruleId = r.slice(a + 1));
    }
    if (!o.place && o.ancestors) {
      const a = o.ancestors[o.ancestors.length - 1];
      a && (o.place = a.position);
    }
    const u = o.place && "start" in o.place ? o.place.start : o.place;
    this.ancestors = o.ancestors || void 0, this.cause = o.cause || void 0, this.column = u ? u.column : void 0, this.fatal = void 0, this.file = "", this.message = i, this.line = u ? u.line : void 0, this.name = Ye(o.place) || "1:1", this.place = o.place || void 0, this.reason = this.message, this.ruleId = o.ruleId || void 0, this.source = o.source || void 0, this.stack = l && o.cause && typeof o.cause.stack == "string" ? o.cause.stack : "", this.actual = void 0, this.expected = void 0, this.note = void 0, this.url = void 0;
  }
}
Object.defineProperties(yt.prototype, {
  file: { configurable: !0, enumerable: !0, value: "", writable: !0 },
  name: { configurable: !0, enumerable: !0, value: "", writable: !0 },
  reason: { configurable: !0, enumerable: !0, value: "", writable: !0 },
  message: { configurable: !0, enumerable: !0, value: "", writable: !0 },
  stack: { configurable: !0, enumerable: !0, value: "", writable: !0 },
  column: { configurable: !0, enumerable: !0, writable: !0 },
  line: { configurable: !0, enumerable: !0, writable: !0 },
  ancestors: { configurable: !0, enumerable: !0, writable: !0 },
  cause: { configurable: !0, enumerable: !0, writable: !0 },
  fatal: { configurable: !0, enumerable: !0, writable: !0 },
  place: { configurable: !0, enumerable: !0, writable: !0 },
  ruleId: { configurable: !0, enumerable: !0, writable: !0 },
  source: { configurable: !0, enumerable: !0, writable: !0 }
});
const yn = {}.hasOwnProperty, xo = /* @__PURE__ */ new Map(), bo = /[A-Z]/g, wo = /-([a-z])/g, So = /* @__PURE__ */ new Set(["table", "tbody", "thead", "tfoot", "tr"]), Co = /* @__PURE__ */ new Set(["td", "th"]), fi = "https://github.com/syntax-tree/hast-util-to-jsx-runtime";
function Eo(e, t) {
  if (!t || t.Fragment === void 0)
    throw new TypeError("Expected `Fragment` in options");
  const n = t.filePath || void 0;
  let r;
  if (t.development) {
    if (typeof t.jsxDEV != "function")
      throw new TypeError(
        "Expected `jsxDEV` in options when `development: true`"
      );
    r = Lo(n, t.jsxDEV);
  } else {
    if (typeof t.jsx != "function")
      throw new TypeError("Expected `jsx` in production options");
    if (typeof t.jsxs != "function")
      throw new TypeError("Expected `jsxs` in production options");
    r = zo(n, t.jsx, t.jsxs);
  }
  const i = {
    Fragment: t.Fragment,
    ancestors: [],
    components: t.components || {},
    create: r,
    elementAttributeNameCase: t.elementAttributeNameCase || "react",
    evaluater: t.createEvaluater ? t.createEvaluater() : void 0,
    filePath: n,
    ignoreInvalidStyle: t.ignoreInvalidStyle || !1,
    passKeys: t.passKeys !== !1,
    passNode: t.passNode || !1,
    schema: t.space === "svg" ? dn : lo,
    stylePropertyNameCase: t.stylePropertyNameCase || "dom",
    tableCellAlignToStyle: t.tableCellAlignToStyle !== !1
  }, o = pi(i, e, void 0);
  return o && typeof o != "string" ? o : i.create(
    e,
    i.Fragment,
    { children: o || void 0 },
    void 0
  );
}
function pi(e, t, n) {
  if (t.type === "element")
    return Ao(e, t, n);
  if (t.type === "mdxFlowExpression" || t.type === "mdxTextExpression")
    return To(e, t);
  if (t.type === "mdxJsxFlowElement" || t.type === "mdxJsxTextElement")
    return vo(e, t, n);
  if (t.type === "mdxjsEsm")
    return Io(e, t);
  if (t.type === "root")
    return Po(e, t, n);
  if (t.type === "text")
    return _o(e, t);
}
function Ao(e, t, n) {
  const r = e.schema;
  let i = r;
  t.tagName.toLowerCase() === "svg" && r.space === "html" && (i = dn, e.schema = i), e.ancestors.push(t);
  const o = mi(e, t.tagName, !1), l = Do(e, t);
  let u = xn(e, t);
  return So.has(t.tagName) && (u = u.filter(function(a) {
    return typeof a == "string" ? !Xl(a) : !0;
  })), hi(e, l, o, t), kn(l, u), e.ancestors.pop(), e.schema = r, e.create(t, o, l, n);
}
function To(e, t) {
  if (t.data && t.data.estree && e.evaluater) {
    const r = t.data.estree.body[0];
    return r.type, /** @type {Child | undefined} */
    e.evaluater.evaluateExpression(r.expression);
  }
  Ke(e, t.position);
}
function Io(e, t) {
  if (t.data && t.data.estree && e.evaluater)
    return (
      /** @type {Child | undefined} */
      e.evaluater.evaluateProgram(t.data.estree)
    );
  Ke(e, t.position);
}
function vo(e, t, n) {
  const r = e.schema;
  let i = r;
  t.name === "svg" && r.space === "html" && (i = dn, e.schema = i), e.ancestors.push(t);
  const o = t.name === null ? e.Fragment : mi(e, t.name, !0), l = Ro(e, t), u = xn(e, t);
  return hi(e, l, o, t), kn(l, u), e.ancestors.pop(), e.schema = r, e.create(t, o, l, n);
}
function Po(e, t, n) {
  const r = {};
  return kn(r, xn(e, t)), e.create(t, e.Fragment, r, n);
}
function _o(e, t) {
  return t.value;
}
function hi(e, t, n, r) {
  typeof n != "string" && n !== e.Fragment && e.passNode && (t.node = r);
}
function kn(e, t) {
  if (t.length > 0) {
    const n = t.length > 1 ? t : t[0];
    n && (e.children = n);
  }
}
function zo(e, t, n) {
  return r;
  function r(i, o, l, u) {
    const s = Array.isArray(l.children) ? n : t;
    return u ? s(o, l, u) : s(o, l);
  }
}
function Lo(e, t) {
  return n;
  function n(r, i, o, l) {
    const u = Array.isArray(o.children), a = gn(r);
    return t(
      i,
      o,
      l,
      u,
      {
        columnNumber: a ? a.column - 1 : void 0,
        fileName: e,
        lineNumber: a ? a.line : void 0
      },
      void 0
    );
  }
}
function Do(e, t) {
  const n = {};
  let r, i;
  for (i in t.properties)
    if (i !== "children" && yn.call(t.properties, i)) {
      const o = Fo(e, i, t.properties[i]);
      if (o) {
        const [l, u] = o;
        e.tableCellAlignToStyle && l === "align" && typeof u == "string" && Co.has(t.tagName) ? r = u : n[l] = u;
      }
    }
  if (r) {
    const o = (
      /** @type {Style} */
      n.style || (n.style = {})
    );
    o[e.stylePropertyNameCase === "css" ? "text-align" : "textAlign"] = r;
  }
  return n;
}
function Ro(e, t) {
  const n = {};
  for (const r of t.attributes)
    if (r.type === "mdxJsxExpressionAttribute")
      if (r.data && r.data.estree && e.evaluater) {
        const o = r.data.estree.body[0];
        o.type;
        const l = o.expression;
        l.type;
        const u = l.properties[0];
        u.type, Object.assign(
          n,
          e.evaluater.evaluateExpression(u.argument)
        );
      } else
        Ke(e, t.position);
    else {
      const { name: i } = r;
      let o;
      if (r.value && typeof r.value == "object")
        if (r.value.data && r.value.data.estree && e.evaluater) {
          const u = r.value.data.estree.body[0];
          u.type, o = e.evaluater.evaluateExpression(u.expression);
        } else
          Ke(e, t.position);
      else
        o = r.value === null ? !0 : r.value;
      n[i] = /** @type {Props[keyof Props]} */
      o;
    }
  return n;
}
function xn(e, t) {
  const n = [];
  let r = -1;
  const i = e.passKeys ? /* @__PURE__ */ new Map() : xo;
  for (; ++r < t.children.length; ) {
    const o = t.children[r];
    let l;
    if (e.passKeys) {
      const a = o.type === "element" ? o.tagName : o.type === "mdxJsxFlowElement" || o.type === "mdxJsxTextElement" ? o.name : void 0;
      if (a) {
        const s = i.get(a) || 0;
        l = a + "-" + s, i.set(a, s + 1);
      }
    }
    const u = pi(e, o, l);
    u !== void 0 && n.push(u);
  }
  return n;
}
function Fo(e, t, n) {
  if (n == null || typeof n == "number" && Number.isNaN(n))
    return;
  const r = no(e.schema, t);
  return Array.isArray(n) && (n = r.commaSeparated ? Ul(n) : oo(n)), r.property === "style" ? ["style", typeof n == "object" ? e.stylePropertyNameCase === "dom" ? n : Mo(n) : Oo(e, String(n))] : [
    e.elementAttributeNameCase === "react" && r.space ? Zl[r.property] || r.property : r.attribute,
    n
  ];
}
function Oo(e, t) {
  const n = {};
  try {
    ko(t, function(r, i) {
      if (r && i) {
        let o = r;
        o.slice(0, 2) !== "--" && (o = o.toLowerCase(), e.stylePropertyNameCase === "dom" && (o.slice(0, 4) === "-ms-" && (o = o.slice(1)), o = o.replace(wo, jo))), n[o] = i;
      }
    });
  } catch (r) {
    if (e.ignoreInvalidStyle)
      return {};
    const i = (
      /** @type {Error} */
      r
    ), o = new yt("Cannot parse `style` attribute", {
      ancestors: e.ancestors,
      cause: i,
      ruleId: "style",
      source: "hast-util-to-jsx-runtime"
    });
    throw o.file = e.filePath || void 0, o.url = fi + "#cannot-parse-style-attribute", o;
  }
  return n;
}
function mi(e, t, n) {
  let r;
  if (!n)
    r = { type: "Literal", value: t };
  else if (t.includes(".")) {
    const i = t.split(".");
    let o = -1, l;
    for (; ++o < i.length; ) {
      const u = Vn(i[o]) ? { type: "Identifier", name: i[o] } : { type: "Literal", value: i[o] };
      l = l ? {
        type: "MemberExpression",
        object: l,
        property: u,
        computed: !!(o && u.type === "Literal"),
        optional: !1
      } : u;
    }
    r = l;
  } else
    r = Vn(t) && !/^[a-z]/.test(t) ? { type: "Identifier", name: t } : { type: "Literal", value: t };
  if (r.type === "Literal") {
    const i = (
      /** @type {string | number} */
      r.value
    );
    return yn.call(e.components, i) ? e.components[i] : i;
  }
  if (e.evaluater)
    return e.evaluater.evaluateExpression(r);
  Ke(e);
}
function Ke(e, t) {
  const n = new yt(
    "Cannot handle MDX estrees without `createEvaluater`",
    {
      ancestors: e.ancestors,
      place: t,
      ruleId: "mdx-estree",
      source: "hast-util-to-jsx-runtime"
    }
  );
  throw n.file = e.filePath || void 0, n.url = fi + "#cannot-handle-mdx-estrees-without-createevaluater", n;
}
function Mo(e) {
  const t = {};
  let n;
  for (n in e)
    yn.call(e, n) && (t[No(n)] = e[n]);
  return t;
}
function No(e) {
  if (e.slice(0, 2) === "--") return e;
  let t = e.replace(bo, Bo);
  return t.slice(0, 3) === "ms-" && (t = "-" + t), t;
}
function Bo(e) {
  return "-" + e.toLowerCase();
}
function jo(e, t) {
  return t.toUpperCase();
}
const zt = {
  action: ["form"],
  cite: ["blockquote", "del", "ins", "q"],
  data: ["object"],
  formAction: ["button", "input"],
  href: ["a", "area", "base", "link"],
  icon: ["menuitem"],
  itemId: null,
  manifest: ["html"],
  ping: ["a", "area"],
  poster: ["video"],
  src: [
    "audio",
    "embed",
    "iframe",
    "img",
    "input",
    "script",
    "source",
    "track",
    "video"
  ]
}, Ho = {};
function kt(e, t) {
  const n = Ho, r = typeof n.includeImageAlt == "boolean" ? n.includeImageAlt : !0, i = typeof n.includeHtml == "boolean" ? n.includeHtml : !0;
  return di(e, r, i);
}
function di(e, t, n) {
  if ($o(e)) {
    if ("value" in e)
      return e.type === "html" && !n ? "" : e.value;
    if (t && "alt" in e && e.alt)
      return e.alt;
    if ("children" in e)
      return er(e.children, t, n);
  }
  return Array.isArray(e) ? er(e, t, n) : "";
}
function er(e, t, n) {
  const r = [];
  let i = -1;
  for (; ++i < e.length; )
    r[i] = di(e[i], t, n);
  return r.join("");
}
function $o(e) {
  return !!(e && typeof e == "object");
}
const tr = document.createElement("i");
function bn(e) {
  const t = "&" + e + ";";
  tr.innerHTML = t;
  const n = tr.textContent;
  return n.charCodeAt(n.length - 1) === 59 && e !== "semi" || n === t ? !1 : n;
}
function ce(e, t, n, r) {
  const i = e.length;
  let o = 0, l;
  if (t < 0 ? t = -t > i ? 0 : i + t : t = t > i ? i : t, n = n > 0 ? n : 0, r.length < 1e4)
    l = Array.from(r), l.unshift(t, n), e.splice(...l);
  else
    for (n && e.splice(t, n); o < r.length; )
      l = r.slice(o, o + 1e4), l.unshift(t, 0), e.splice(...l), o += 1e4, t += 1e4;
}
function oe(e, t) {
  return e.length > 0 ? (ce(e, e.length, 0, t), e) : t;
}
const nr = {}.hasOwnProperty;
function gi(e) {
  const t = {};
  let n = -1;
  for (; ++n < e.length; )
    qo(t, e[n]);
  return t;
}
function qo(e, t) {
  let n;
  for (n in t) {
    const i = (nr.call(e, n) ? e[n] : void 0) || (e[n] = {}), o = t[n];
    let l;
    if (o)
      for (l in o) {
        nr.call(i, l) || (i[l] = []);
        const u = o[l];
        Uo(
          // @ts-expect-error Looks like a list.
          i[l],
          Array.isArray(u) ? u : u ? [u] : []
        );
      }
  }
}
function Uo(e, t) {
  let n = -1;
  const r = [];
  for (; ++n < t.length; )
    (t[n].add === "after" ? e : r).push(t[n]);
  ce(e, 0, 0, r);
}
function yi(e, t) {
  const n = Number.parseInt(e, t);
  return (
    // C0 except for HT, LF, FF, CR, space.
    n < 9 || n === 11 || n > 13 && n < 32 || // Control character (DEL) of C0, and C1 controls.
    n > 126 && n < 160 || // Lone high surrogates and low surrogates.
    n > 55295 && n < 57344 || // Noncharacters.
    n > 64975 && n < 65008 || /* eslint-disable no-bitwise */
    (n & 65535) === 65535 || (n & 65535) === 65534 || /* eslint-enable no-bitwise */
    // Out of range
    n > 1114111 ? "�" : String.fromCodePoint(n)
  );
}
function fe(e) {
  return e.replace(/[\t\n\r ]+/g, " ").replace(/^ | $/g, "").toLowerCase().toUpperCase();
}
const K = Ce(/[A-Za-z]/), J = Ce(/[\dA-Za-z]/), Vo = Ce(/[#-'*+\--9=?A-Z^-~]/);
function pt(e) {
  return (
    // Special whitespace codes (which have negative values), C0 and Control
    // character DEL
    e !== null && (e < 32 || e === 127)
  );
}
const Gt = Ce(/\d/), Wo = Ce(/[\dA-Fa-f]/), ki = Ce(/[!-/:-@[-`{-~]/);
function P(e) {
  return e !== null && e < -2;
}
function q(e) {
  return e !== null && (e < 0 || e === 32);
}
function M(e) {
  return e === -2 || e === -1 || e === 32;
}
const et = Ce(/\p{P}|\p{S}/u), ve = Ce(/\s/);
function Ce(e) {
  return t;
  function t(n) {
    return n !== null && n > -1 && e.test(String.fromCharCode(n));
  }
}
function Be(e) {
  const t = [];
  let n = -1, r = 0, i = 0;
  for (; ++n < e.length; ) {
    const o = e.charCodeAt(n);
    let l = "";
    if (o === 37 && J(e.charCodeAt(n + 1)) && J(e.charCodeAt(n + 2)))
      i = 2;
    else if (o < 128)
      /[!#$&-;=?-Z_a-z~]/.test(String.fromCharCode(o)) || (l = String.fromCharCode(o));
    else if (o > 55295 && o < 57344) {
      const u = e.charCodeAt(n + 1);
      o < 56320 && u > 56319 && u < 57344 ? (l = String.fromCharCode(o, u), i = 1) : l = "�";
    } else
      l = String.fromCharCode(o);
    l && (t.push(e.slice(r, n), encodeURIComponent(l)), r = n + i + 1, l = ""), i && (n += i, i = 0);
  }
  return t.join("") + e.slice(r);
}
function j(e, t, n, r) {
  const i = r ? r - 1 : 1 / 0;
  let o = 0;
  return l;
  function l(a) {
    return M(a) ? (e.enter(n), u(a)) : t(a);
  }
  function u(a) {
    return M(a) && o++ < i ? (e.consume(a), u) : (e.exit(n), t(a));
  }
}
function xi(e, t, n, r, i, o) {
  let l = 0;
  return u;
  function u(c) {
    return M(c) ? (e.enter(r), a(c)) : s(c);
  }
  function a(c) {
    return M(c) && l < o ? (e.consume(c), l++, a) : (e.exit(r), s(c));
  }
  function s(c) {
    return l >= i ? t(c) : n(c);
  }
}
const Yo = {
  tokenize: Qo
};
function Qo(e) {
  const t = e.attempt(this.parser.constructs.contentInitial, r, i);
  let n;
  return t;
  function r(u) {
    if (u === null) {
      e.consume(u);
      return;
    }
    return e.enter("lineEnding"), e.consume(u), e.exit("lineEnding"), j(e, t, "linePrefix");
  }
  function i(u) {
    return e.enter("paragraph"), o(u);
  }
  function o(u) {
    const a = e.enter("chunkText", {
      contentType: "text",
      previous: n
    });
    return n && (n.next = a), n = a, l(u);
  }
  function l(u) {
    if (u === null) {
      e.exit("chunkText"), e.exit("paragraph"), e.consume(u);
      return;
    }
    return P(u) ? (e.consume(u), e.exit("chunkText"), o) : (e.consume(u), l);
  }
}
let ht = class {
  /**
   * Create a new edit map.
   *
   * @returns
   *   New instance.
   */
  constructor() {
    this.index = /* @__PURE__ */ new Map(), this.map = [];
  }
  /**
   * Create an edit: a remove and/or add at a certain place.
   *
   * @param {number} index
   *   Index at which to apply the edit.
   * @param {number} remove
   *   Count of items to remove at the index.
   * @param {Array<Event>} add
   *   Items to add at the index.
   * @returns {undefined}
   *   Nothing.
   */
  add(t, n, r) {
    rr(this, t, n, r, !1);
  }
  /**
   * Create an edit: but insert `add` before existing additions, instead of
   * after them.
   *
   * @param {number} index
   *   Index at which to apply the edit.
   * @param {number} remove
   *   Count of items to remove at the index.
   * @param {Array<Event>} add
   *   Items to add at the index.
   * @returns {undefined}
   *   Nothing.
   */
  addBefore(t, n, r) {
    rr(this, t, n, r, !0);
  }
  /**
   * Done, change the events.
   *
   * @param {Array<Event>} events
   *   List of events to apply the edits to.
   * @returns {undefined}
   *   Nothing.
   */
  consume(t) {
    if (this.map.sort(function(o, l) {
      return o[0] - l[0];
    }), this.map.length === 0)
      return;
    let n = this.map.length;
    const r = [];
    for (; n > 0; )
      n -= 1, r.push(t.slice(this.map[n][0] + this.map[n][1]), this.map[n][2]), t.length = this.map[n][0];
    r.push(t.slice()), t.length = 0;
    let i = r.pop();
    for (; i; ) {
      for (const o of i)
        t.push(o);
      i = r.pop();
    }
    this.map.length = 0, this.index.clear();
  }
};
function rr(e, t, n, r, i) {
  if (n === 0 && r.length === 0)
    return;
  const o = e.index.get(t);
  if (o) {
    o[1] += n, i ? (r.push(...o[2]), o[2] = r) : o[2].push(...r);
    return;
  }
  const l = [t, n, r];
  e.map.push(l), e.index.set(t, l);
}
const Xo = {
  tokenize: Go
}, ir = {
  tokenize: Ko
};
function Go(e) {
  const t = this, n = [];
  let r = 0, i, o, l;
  return u;
  function u(w) {
    if (r < n.length) {
      const v = n[r];
      return t.containerState = v[1], e.attempt(v[0].continuation, a, s)(w);
    }
    return s(w);
  }
  function a(w) {
    if (r++, t.containerState._closeFlow) {
      t.containerState._closeFlow = void 0, i && A();
      const v = t.events.length;
      let F = v, S;
      for (; F--; )
        if (t.events[F][0] === "exit" && t.events[F][1].type === "chunkFlow") {
          S = t.events[F][1].end;
          break;
        }
      y(r);
      let z = v;
      for (; z < t.events.length; )
        t.events[z][1].end = {
          ...S
        }, z++;
      const N = new ht();
      return N.add(F + 1, 0, t.events.slice(v)), N.add(v, z - v, []), N.consume(t.events), s(w);
    }
    return u(w);
  }
  function s(w) {
    if (r === n.length) {
      if (!i)
        return h(w);
      if (i.currentConstruct && i.currentConstruct.concrete)
        return m(w);
      t.interrupt = !!(i.currentConstruct && !i._gfmTableDynamicInterruptHack);
    }
    return t.containerState = {}, e.check(ir, c, f)(w);
  }
  function c(w) {
    return i && A(), y(r), h(w);
  }
  function f(w) {
    return t.parser.lazy[t.now().line] = r !== n.length, l = t.now().offset, m(w);
  }
  function h(w) {
    return t.containerState = {}, e.attempt(ir, p, m)(w);
  }
  function p(w) {
    return r++, n.push([t.currentConstruct, t.containerState]), h(w);
  }
  function m(w) {
    if (w === null) {
      i && A(), y(0), e.consume(w);
      return;
    }
    return i = i || t.parser.flow(t.now()), e.enter("chunkFlow", {
      _tokenizer: i,
      contentType: "flow",
      previous: o
    }), k(w);
  }
  function k(w) {
    if (w === null) {
      C(e.exit("chunkFlow"), !0), y(0), e.consume(w);
      return;
    }
    return P(w) ? (e.consume(w), C(e.exit("chunkFlow")), r = 0, t.interrupt = void 0, u) : (e.consume(w), k);
  }
  function C(w, v) {
    const F = t.sliceStream(w);
    if (v && F.push(null), w.previous = o, o && (o.next = w), o = w, i.defineSkip(w.start), i.write(F), t.parser.lazy[w.start.line]) {
      let S = i.events.length;
      for (; S--; )
        if (
          // The token starts before the line ending…
          i.events[S][1].start.offset < l && // …and either is not ended yet…
          (!i.events[S][1].end || // …or ends after it.
          i.events[S][1].end.offset > l)
        )
          return;
      const z = t.events.length;
      let N = z, Y, x;
      for (; N--; )
        if (t.events[N][0] === "exit" && t.events[N][1].type === "chunkFlow") {
          if (Y) {
            x = t.events[N][1].end;
            break;
          }
          Y = !0;
        }
      for (y(r), S = z; S < t.events.length; )
        t.events[S][1].end = {
          ...x
        }, S++;
      const I = new ht();
      I.add(N + 1, 0, t.events.slice(z)), I.add(z, S - z, []), I.consume(t.events);
    }
  }
  function y(w) {
    let v = n.length;
    for (; v-- > w; ) {
      const F = n[v];
      t.containerState = F[1], F[0].exit.call(t, e);
    }
    n.length = w;
  }
  function A() {
    i.write([null]), o = void 0, i = void 0, t.containerState._closeFlow = void 0;
  }
}
function Ko(e, t, n) {
  return j(e, e.attempt(this.parser.constructs.document, t, n), "linePrefix", this.parser.constructs.disable.null.includes("codeIndented") ? void 0 : 4);
}
function Se(e) {
  if (e === null || q(e) || ve(e))
    return 1;
  if (et(e))
    return 2;
}
function xt(e, t, n) {
  const r = [];
  let i = -1;
  for (; ++i < e.length; ) {
    const o = e[i].resolveAll;
    o && !r.includes(o) && (t = o(t, n), r.push(o));
  }
  return t;
}
const Kt = {
  name: "attention",
  resolveAll: Jo,
  tokenize: Zo
};
function Jo(e, t) {
  let n = -1, r;
  for (; ++n < e.length; )
    if (e[n][0] === "enter" && e[n][1].type === "attentionSequence" && e[n][1]._close) {
      let i = n;
      for (; i--; )
        if (e[i][0] === "exit" && e[i][1].type === "attentionSequence" && e[i][1]._open && // If the markers are the same:
        t.sliceSerialize(e[i][1]).charCodeAt(0) === t.sliceSerialize(e[n][1]).charCodeAt(0)) {
          if ((e[i][1]._close || e[n][1]._open) && (e[n][1].end.offset - e[n][1].start.offset) % 3 && !((e[i][1].end.offset - e[i][1].start.offset + e[n][1].end.offset - e[n][1].start.offset) % 3))
            continue;
          const o = e[i][1].end.offset - e[i][1].start.offset > 1 && e[n][1].end.offset - e[n][1].start.offset > 1 ? 2 : 1, l = {
            ...e[i][1].end
          }, u = {
            ...e[n][1].start
          };
          lr(l, -o), lr(u, o);
          const a = {
            type: o > 1 ? "strongSequence" : "emphasisSequence",
            start: l,
            end: {
              ...e[i][1].end
            }
          }, s = {
            type: o > 1 ? "strongSequence" : "emphasisSequence",
            start: {
              ...e[n][1].start
            },
            end: u
          }, c = {
            type: o > 1 ? "strongText" : "emphasisText",
            start: {
              ...e[i][1].end
            },
            end: {
              ...e[n][1].start
            }
          }, f = {
            type: o > 1 ? "strong" : "emphasis",
            start: {
              ...a.start
            },
            end: {
              ...s.end
            }
          };
          e[i][1].end = {
            ...a.start
          }, e[n][1].start = {
            ...s.end
          }, r = [], e[i][1].end.offset - e[i][1].start.offset && (r = oe(r, [["enter", e[i][1], t], ["exit", e[i][1], t]])), r = oe(r, [["enter", f, t], ["enter", a, t], ["exit", a, t], ["enter", c, t]]), r = oe(r, xt(t.parser.constructs.insideSpan.null, e.slice(i + 1, n), t)), r = oe(r, [["exit", c, t], ["enter", s, t], ["exit", s, t], ["exit", f, t]]);
          let h = 0;
          e[n][1].end.offset - e[n][1].start.offset && (h = 2, r = oe(r, [["enter", e[n][1], t], ["exit", e[n][1], t]])), ce(e, i - 1, n - i + 3, r), n = i + r.length - h - 2;
          break;
        }
    }
  for (n = -1; ++n < e.length; )
    e[n][1].type === "attentionSequence" && (e[n][1].type = "data");
  return e;
}
function Zo(e, t) {
  const n = this.parser.constructs.attentionMarkers.null, r = this.previous, i = Se(r);
  let o;
  return l;
  function l(a) {
    return o = a, e.enter("attentionSequence"), u(a);
  }
  function u(a) {
    if (a === o)
      return e.consume(a), u;
    const s = e.exit("attentionSequence"), c = Se(a), f = !c || c === 2 && i || n.includes(a) && a !== 42 && a !== 95, h = !i || i === 2 && c || n.includes(r) && r !== 42 && r !== 95;
    return s._open = !!(o === 42 ? f : f && (i || !h)), s._close = !!(o === 42 ? h : h && (c || !f)), t(a);
  }
}
function lr(e, t) {
  e.column += t, e.offset += t, e._bufferIndex += t;
}
const eu = {
  name: "autolink",
  tokenize: tu
};
function tu(e, t, n) {
  let r = 0;
  return i;
  function i(p) {
    return e.enter("autolink"), e.enter("autolinkMarker"), e.consume(p), e.exit("autolinkMarker"), e.enter("autolinkProtocol"), o;
  }
  function o(p) {
    return K(p) ? (e.consume(p), l) : p === 64 ? n(p) : s(p);
  }
  function l(p) {
    return p === 43 || p === 45 || p === 46 || J(p) ? (r = 1, u(p)) : s(p);
  }
  function u(p) {
    return p === 58 ? (e.consume(p), r = 0, a) : (p === 43 || p === 45 || p === 46 || J(p)) && r++ < 32 ? (e.consume(p), u) : (r = 0, s(p));
  }
  function a(p) {
    return p === 62 ? (e.exit("autolinkProtocol"), e.enter("autolinkMarker"), e.consume(p), e.exit("autolinkMarker"), e.exit("autolink"), t) : p === null || p === 32 || p === 60 || pt(p) ? n(p) : (e.consume(p), a);
  }
  function s(p) {
    return p === 64 ? (e.consume(p), c) : Vo(p) ? (e.consume(p), s) : n(p);
  }
  function c(p) {
    return J(p) ? f(p) : n(p);
  }
  function f(p) {
    return p === 46 ? (e.consume(p), r = 0, c) : p === 62 ? (e.exit("autolinkProtocol").type = "autolinkEmail", e.enter("autolinkMarker"), e.consume(p), e.exit("autolinkMarker"), e.exit("autolink"), t) : h(p);
  }
  function h(p) {
    if ((p === 45 || J(p)) && r++ < 63) {
      const m = p === 45 ? h : f;
      return e.consume(p), m;
    }
    return n(p);
  }
}
const tt = {
  partial: !0,
  tokenize: nu
};
function nu(e, t, n) {
  return r;
  function r(o) {
    return M(o) ? j(e, i, "linePrefix")(o) : i(o);
  }
  function i(o) {
    return o === null || P(o) ? t(o) : n(o);
  }
}
const bi = {
  continuation: {
    tokenize: iu
  },
  exit: lu,
  name: "blockQuote",
  tokenize: ru
};
function ru(e, t, n) {
  const r = this;
  return i;
  function i(l) {
    if (l === 62) {
      const u = r.containerState;
      return u.open || (e.enter("blockQuote", {
        _container: !0
      }), u.open = !0), e.enter("blockQuotePrefix"), e.enter("blockQuoteMarker"), e.consume(l), e.exit("blockQuoteMarker"), o;
    }
    return n(l);
  }
  function o(l) {
    return M(l) ? (e.enter("blockQuotePrefixWhitespace"), e.consume(l), e.exit("blockQuotePrefixWhitespace"), e.exit("blockQuotePrefix"), t) : (e.exit("blockQuotePrefix"), t(l));
  }
}
function iu(e, t, n) {
  const r = this;
  return i;
  function i(l) {
    return M(l) ? j(e, o, "linePrefix", r.parser.constructs.disable.null.includes("codeIndented") ? void 0 : 4)(l) : o(l);
  }
  function o(l) {
    return e.attempt(bi, t, n)(l);
  }
}
function lu(e) {
  e.exit("blockQuote");
}
const wi = {
  name: "characterEscape",
  tokenize: ou
};
function ou(e, t, n) {
  return r;
  function r(o) {
    return e.enter("characterEscape"), e.enter("escapeMarker"), e.consume(o), e.exit("escapeMarker"), i;
  }
  function i(o) {
    return ki(o) ? (e.enter("characterEscapeValue"), e.consume(o), e.exit("characterEscapeValue"), e.exit("characterEscape"), t) : n(o);
  }
}
const Si = {
  name: "characterReference",
  tokenize: uu
};
function uu(e, t, n) {
  const r = this;
  let i = 0, o, l;
  return u;
  function u(f) {
    return e.enter("characterReference"), e.enter("characterReferenceMarker"), e.consume(f), e.exit("characterReferenceMarker"), a;
  }
  function a(f) {
    return f === 35 ? (e.enter("characterReferenceMarkerNumeric"), e.consume(f), e.exit("characterReferenceMarkerNumeric"), s) : (e.enter("characterReferenceValue"), o = 31, l = J, c(f));
  }
  function s(f) {
    return f === 88 || f === 120 ? (e.enter("characterReferenceMarkerHexadecimal"), e.consume(f), e.exit("characterReferenceMarkerHexadecimal"), e.enter("characterReferenceValue"), o = 6, l = Wo, c) : (e.enter("characterReferenceValue"), o = 7, l = Gt, c(f));
  }
  function c(f) {
    if (f === 59 && i) {
      const h = e.exit("characterReferenceValue");
      return l === J && !bn(r.sliceSerialize(h)) ? n(f) : (e.enter("characterReferenceMarker"), e.consume(f), e.exit("characterReferenceMarker"), e.exit("characterReference"), t);
    }
    return l(f) && i++ < o ? (e.consume(f), c) : n(f);
  }
}
const Jt = {
  partial: !0,
  tokenize: au
};
function au(e, t, n) {
  const r = this;
  return i;
  function i(l) {
    return l === null ? n(l) : (e.enter("lineEnding"), e.consume(l), e.exit("lineEnding"), o);
  }
  function o(l) {
    return r.parser.lazy[r.now().line] ? n(l) : t(l);
  }
}
const or = {
  concrete: !0,
  name: "codeFenced",
  tokenize: su
};
function su(e, t, n) {
  const r = this, i = {
    partial: !0,
    tokenize: F
  };
  let o = 0, l = 0, u;
  return a;
  function a(S) {
    return s(S);
  }
  function s(S) {
    const z = r.events[r.events.length - 1];
    return o = z && z[1].type === "linePrefix" ? z[2].sliceSerialize(z[1], !0).length : 0, u = S, e.enter("codeFenced"), e.enter("codeFencedFence"), e.enter("codeFencedFenceSequence"), c(S);
  }
  function c(S) {
    return S === u ? (l++, e.consume(S), c) : l < 3 ? n(S) : (e.exit("codeFencedFenceSequence"), M(S) ? j(e, f, "whitespace")(S) : f(S));
  }
  function f(S) {
    return S === null || P(S) ? (e.exit("codeFencedFence"), r.interrupt ? t(S) : e.check(Jt, k, v)(S)) : (e.enter("codeFencedFenceInfo"), e.enter("chunkString", {
      contentType: "string"
    }), h(S));
  }
  function h(S) {
    return S === null || P(S) ? (e.exit("chunkString"), e.exit("codeFencedFenceInfo"), f(S)) : M(S) ? (e.exit("chunkString"), e.exit("codeFencedFenceInfo"), j(e, p, "whitespace")(S)) : S === 96 && S === u ? n(S) : (e.consume(S), h);
  }
  function p(S) {
    return S === null || P(S) ? f(S) : (e.enter("codeFencedFenceMeta"), e.enter("chunkString", {
      contentType: "string"
    }), m(S));
  }
  function m(S) {
    return S === null || P(S) ? (e.exit("chunkString"), e.exit("codeFencedFenceMeta"), f(S)) : S === 96 && S === u ? n(S) : (e.consume(S), m);
  }
  function k(S) {
    return e.attempt(i, v, C)(S);
  }
  function C(S) {
    return e.enter("lineEnding"), e.consume(S), e.exit("lineEnding"), y;
  }
  function y(S) {
    return o > 0 && M(S) ? j(e, A, "linePrefix", o + 1)(S) : A(S);
  }
  function A(S) {
    return S === null || P(S) ? e.check(Jt, k, v)(S) : (e.enter("codeFlowValue"), w(S));
  }
  function w(S) {
    return S === null || P(S) ? (e.exit("codeFlowValue"), A(S)) : (e.consume(S), w);
  }
  function v(S) {
    return e.exit("codeFenced"), t(S);
  }
  function F(S, z, N) {
    let Y = 0;
    return x;
    function x(B) {
      return S.enter("lineEnding"), S.consume(B), S.exit("lineEnding"), I;
    }
    function I(B) {
      return S.enter("codeFencedFence"), M(B) ? j(S, _, "linePrefix", r.parser.constructs.disable.null.includes("codeIndented") ? void 0 : 4)(B) : _(B);
    }
    function _(B) {
      return B === u ? (S.enter("codeFencedFenceSequence"), H(B)) : N(B);
    }
    function H(B) {
      return B === u ? (Y++, S.consume(B), H) : Y >= l ? (S.exit("codeFencedFenceSequence"), M(B) ? j(S, W, "whitespace")(B) : W(B)) : N(B);
    }
    function W(B) {
      return B === null || P(B) ? (S.exit("codeFencedFence"), z(B)) : N(B);
    }
  }
}
const Lt = {
  name: "codeIndented",
  tokenize: fu
}, cu = {
  partial: !0,
  tokenize: pu
};
function fu(e, t, n) {
  return r;
  function r(u) {
    return e.enter("codeIndented"), xi(e, i, n, "linePrefix", 4, 4)(u);
  }
  function i(u) {
    return u === null ? l(u) : P(u) ? e.attempt(cu, i, l)(u) : (e.enter("codeFlowValue"), o(u));
  }
  function o(u) {
    return u === null || P(u) ? (e.exit("codeFlowValue"), i(u)) : (e.consume(u), o);
  }
  function l(u) {
    return e.exit("codeIndented"), t(u);
  }
}
function pu(e, t, n) {
  const r = this;
  return i;
  function i(l) {
    return r.parser.lazy[r.now().line] ? n(l) : P(l) ? (e.enter("lineEnding"), e.consume(l), e.exit("lineEnding"), i) : xi(e, t, o, "linePrefix", 4, 4)(l);
  }
  function o(l) {
    return P(l) ? i(l) : n(l);
  }
}
const hu = {
  name: "codeText",
  previous: du,
  resolve: mu,
  tokenize: gu
};
function mu(e) {
  let t = e.length - 4, n = 3, r, i;
  if ((e[n][1].type === "lineEnding" || e[n][1].type === "space") && (e[t][1].type === "lineEnding" || e[t][1].type === "space")) {
    for (r = n; ++r < t; )
      if (e[r][1].type === "codeTextData") {
        e[n][1].type = "codeTextPadding", e[t][1].type = "codeTextPadding", n += 2, t -= 2;
        break;
      }
  }
  for (r = n - 1, t++; ++r <= t; )
    i === void 0 ? r !== t && e[r][1].type !== "lineEnding" && (i = r) : (r === t || e[r][1].type === "lineEnding") && (e[i][1].type = "codeTextData", r !== i + 2 && (e[i][1].end = e[r - 1][1].end, e.splice(i + 2, r - i - 2), t -= r - i - 2, r = i + 2), i = void 0);
  return e;
}
function du(e) {
  return e !== 96 || this.events[this.events.length - 1][1].type === "characterEscape";
}
function gu(e, t, n) {
  let r = 0, i, o;
  return l;
  function l(f) {
    return e.enter("codeText"), e.enter("codeTextSequence"), u(f);
  }
  function u(f) {
    return f === 96 ? (e.consume(f), r++, u) : (e.exit("codeTextSequence"), a(f));
  }
  function a(f) {
    return f === null ? n(f) : f === 32 ? (e.enter("space"), e.consume(f), e.exit("space"), a) : f === 96 ? (o = e.enter("codeTextSequence"), i = 0, c(f)) : P(f) ? (e.enter("lineEnding"), e.consume(f), e.exit("lineEnding"), a) : (e.enter("codeTextData"), s(f));
  }
  function s(f) {
    return f === null || f === 32 || f === 96 || P(f) ? (e.exit("codeTextData"), a(f)) : (e.consume(f), s);
  }
  function c(f) {
    return f === 96 ? (e.consume(f), i++, c) : i === r ? (e.exit("codeTextSequence"), e.exit("codeText"), t(f)) : (o.type = "codeTextData", s(f));
  }
}
class yu {
  /**
   * @param {ReadonlyArray<T> | null | undefined} [initial]
   *   Initial items (optional).
   * @returns
   *   Splice buffer.
   */
  constructor(t) {
    this.left = t ? [...t] : [], this.right = [];
  }
  /**
   * Array access;
   * does not move the cursor.
   *
   * @param {number} index
   *   Index.
   * @return {T}
   *   Item.
   */
  get(t) {
    if (t < 0 || t >= this.left.length + this.right.length)
      throw new RangeError("Cannot access index `" + t + "` in a splice buffer of size `" + (this.left.length + this.right.length) + "`");
    return t < this.left.length ? this.left[t] : this.right[this.right.length - t + this.left.length - 1];
  }
  /**
   * The length of the splice buffer, one greater than the largest index in the
   * array.
   */
  get length() {
    return this.left.length + this.right.length;
  }
  /**
   * Remove and return `list[0]`;
   * moves the cursor to `0`.
   *
   * @returns {T | undefined}
   *   Item, optional.
   */
  shift() {
    return this.setCursor(0), this.right.pop();
  }
  /**
   * Slice the buffer to get an array;
   * does not move the cursor.
   *
   * @param {number} start
   *   Start.
   * @param {number | null | undefined} [end]
   *   End (optional).
   * @returns {Array<T>}
   *   Array of items.
   */
  slice(t, n) {
    const r = n ?? Number.POSITIVE_INFINITY;
    return r < this.left.length ? this.left.slice(t, r) : t > this.left.length ? this.right.slice(this.right.length - r + this.left.length, this.right.length - t + this.left.length).reverse() : this.left.slice(t).concat(this.right.slice(this.right.length - r + this.left.length).reverse());
  }
  /**
   * Mimics the behavior of Array.prototype.splice() except for the change of
   * interface necessary to avoid segfaults when patching in very large arrays.
   *
   * This operation moves cursor is moved to `start` and results in the cursor
   * placed after any inserted items.
   *
   * @param {number} start
   *   Start;
   *   zero-based index at which to start changing the array;
   *   negative numbers count backwards from the end of the array and values
   *   that are out-of bounds are clamped to the appropriate end of the array.
   * @param {number | null | undefined} [deleteCount=0]
   *   Delete count (default: `0`);
   *   maximum number of elements to delete, starting from start.
   * @param {Array<T> | null | undefined} [items=[]]
   *   Items to include in place of the deleted items (default: `[]`).
   * @return {Array<T>}
   *   Any removed items.
   */
  splice(t, n, r) {
    const i = n || 0;
    this.setCursor(Math.trunc(t));
    const o = this.right.splice(this.right.length - i, Number.POSITIVE_INFINITY);
    return r && Ve(this.left, r), o.reverse();
  }
  /**
   * Remove and return the highest-numbered item in the array, so
   * `list[list.length - 1]`;
   * Moves the cursor to `length`.
   *
   * @returns {T | undefined}
   *   Item, optional.
   */
  pop() {
    return this.setCursor(Number.POSITIVE_INFINITY), this.left.pop();
  }
  /**
   * Inserts a single item to the high-numbered side of the array;
   * moves the cursor to `length`.
   *
   * @param {T} item
   *   Item.
   * @returns {undefined}
   *   Nothing.
   */
  push(t) {
    this.setCursor(Number.POSITIVE_INFINITY), this.left.push(t);
  }
  /**
   * Inserts many items to the high-numbered side of the array.
   * Moves the cursor to `length`.
   *
   * @param {Array<T>} items
   *   Items.
   * @returns {undefined}
   *   Nothing.
   */
  pushMany(t) {
    this.setCursor(Number.POSITIVE_INFINITY), Ve(this.left, t);
  }
  /**
   * Inserts a single item to the low-numbered side of the array;
   * Moves the cursor to `0`.
   *
   * @param {T} item
   *   Item.
   * @returns {undefined}
   *   Nothing.
   */
  unshift(t) {
    this.setCursor(0), this.right.push(t);
  }
  /**
   * Inserts many items to the low-numbered side of the array;
   * moves the cursor to `0`.
   *
   * @param {Array<T>} items
   *   Items.
   * @returns {undefined}
   *   Nothing.
   */
  unshiftMany(t) {
    this.setCursor(0), Ve(this.right, t.reverse());
  }
  /**
   * Move the cursor to a specific position in the array. Requires
   * time proportional to the distance moved.
   *
   * If `n < 0`, the cursor will end up at the beginning.
   * If `n > length`, the cursor will end up at the end.
   *
   * @param {number} n
   *   Position.
   * @return {undefined}
   *   Nothing.
   */
  setCursor(t) {
    if (!(t === this.left.length || t > this.left.length && this.right.length === 0 || t < 0 && this.left.length === 0))
      if (t < this.left.length) {
        const n = this.left.splice(t, Number.POSITIVE_INFINITY);
        Ve(this.right, n.reverse());
      } else {
        const n = this.right.splice(this.left.length + this.right.length - t, Number.POSITIVE_INFINITY);
        Ve(this.left, n.reverse());
      }
  }
}
function Ve(e, t) {
  let n = 0;
  if (t.length < 1e4)
    e.push(...t);
  else
    for (; n < t.length; )
      e.push(...t.slice(n, n + 1e4)), n += 1e4;
}
function Ci(e) {
  const t = {};
  let n = -1, r, i, o, l, u, a, s;
  const c = new yu(e);
  for (; ++n < c.length; ) {
    for (; n in t; )
      n = t[n];
    if (r = c.get(n), n && r[1].type === "chunkFlow" && c.get(n - 1)[1].type === "listItemPrefix" && (a = r[1]._tokenizer.events, o = 0, o < a.length && a[o][1].type === "lineEndingBlank" && (o += 2), o < a.length && a[o][1].type === "content"))
      for (; ++o < a.length && a[o][1].type !== "content"; )
        a[o][1].type === "chunkText" && (a[o][1]._isInFirstContentOfListItem = !0, o++);
    if (r[0] === "enter")
      r[1].contentType && (Object.assign(t, ku(c, n)), n = t[n], s = !0);
    else if (r[1]._container) {
      for (o = n, i = void 0; o--; )
        if (l = c.get(o), l[1].type === "lineEnding" || l[1].type === "lineEndingBlank")
          l[0] === "enter" && (i && (c.get(i)[1].type = "lineEndingBlank"), l[1].type = "lineEnding", i = o);
        else if (!(l[1].type === "linePrefix" || l[1].type === "listItemIndent")) break;
      i && (r[1].end = {
        ...c.get(i)[1].start
      }, u = c.slice(i, n), u.unshift(r), c.splice(i, n - i + 1, u));
    }
  }
  return ce(e, 0, Number.POSITIVE_INFINITY, c.slice(0)), !s;
}
function ku(e, t) {
  const n = e.get(t)[1], r = e.get(t)[2];
  let i = t - 1;
  const o = [];
  let l = n._tokenizer;
  l || (l = r.parser[n.contentType](n.start), n._contentTypeTextTrailing && (l._contentTypeTextTrailing = !0));
  const u = l.events, a = [], s = {};
  let c, f, h = -1, p = n, m = 0, k = 0;
  const C = [k];
  for (; p; ) {
    for (; e.get(++i)[1] !== p; )
      ;
    o.push(i), p._tokenizer || (c = r.sliceStream(p), p.next || c.push(null), f && l.defineSkip(p.start), p._isInFirstContentOfListItem && (l._gfmTasklistFirstContentOfListItem = !0), l.write(c), p._isInFirstContentOfListItem && (l._gfmTasklistFirstContentOfListItem = void 0)), f = p, p = p.next;
  }
  for (p = n; ++h < u.length; )
    // Find a void token that includes a break.
    u[h][0] === "exit" && u[h - 1][0] === "enter" && u[h][1].type === u[h - 1][1].type && u[h][1].start.line !== u[h][1].end.line && (k = h + 1, C.push(k), p._tokenizer = void 0, p.previous = void 0, p = p.next);
  for (l.events = [], p ? (p._tokenizer = void 0, p.previous = void 0) : C.pop(), h = C.length; h--; ) {
    const y = u.slice(C[h], C[h + 1]), A = o.pop();
    a.push([A, A + y.length - 1]), e.splice(A, 2, y);
  }
  for (a.reverse(), h = -1; ++h < a.length; )
    s[m + a[h][0]] = m + a[h][1], m += a[h][1] - a[h][0] - 1;
  return s;
}
const xu = {
  resolve: wu,
  tokenize: Su
}, bu = {
  partial: !0,
  tokenize: Cu
};
function wu(e) {
  return Ci(e), e;
}
function Su(e, t) {
  let n;
  return r;
  function r(u) {
    return e.enter("content"), n = e.enter("chunkContent", {
      contentType: "content"
    }), i(u);
  }
  function i(u) {
    return u === null ? o(u) : P(u) ? e.check(bu, l, o)(u) : (e.consume(u), i);
  }
  function o(u) {
    return e.exit("chunkContent"), e.exit("content"), t(u);
  }
  function l(u) {
    return e.consume(u), e.exit("chunkContent"), n.next = e.enter("chunkContent", {
      contentType: "content",
      previous: n
    }), n = n.next, i;
  }
}
function Cu(e, t, n) {
  const r = this;
  return i;
  function i(l) {
    return e.exit("chunkContent"), e.enter("lineEnding"), e.consume(l), e.exit("lineEnding"), j(e, o, "linePrefix");
  }
  function o(l) {
    if (l === null || P(l))
      return n(l);
    const u = r.events[r.events.length - 1];
    return !r.parser.constructs.disable.null.includes("codeIndented") && u && u[1].type === "linePrefix" && u[2].sliceSerialize(u[1], !0).length >= 4 ? t(l) : e.interrupt(r.parser.constructs.flow, n, t)(l);
  }
}
function Ei(e, t, n, r, i, o, l, u, a) {
  const s = a || Number.POSITIVE_INFINITY;
  let c = 0;
  return f;
  function f(y) {
    return y === 60 ? (e.enter(r), e.enter(i), e.enter(o), e.consume(y), e.exit(o), h) : y === null || y === 32 || y === 41 || pt(y) ? n(y) : (e.enter(r), e.enter(l), e.enter(u), e.enter("chunkString", {
      contentType: "string"
    }), k(y));
  }
  function h(y) {
    return y === 62 ? (e.enter(o), e.consume(y), e.exit(o), e.exit(i), e.exit(r), t) : (e.enter(u), e.enter("chunkString", {
      contentType: "string"
    }), p(y));
  }
  function p(y) {
    return y === 62 ? (e.exit("chunkString"), e.exit(u), h(y)) : y === null || y === 60 || P(y) ? n(y) : (e.consume(y), y === 92 ? m : p);
  }
  function m(y) {
    return y === 60 || y === 62 || y === 92 ? (e.consume(y), p) : p(y);
  }
  function k(y) {
    return !c && (y === null || y === 41 || q(y)) ? (e.exit("chunkString"), e.exit(u), e.exit(l), e.exit(r), t(y)) : c < s && y === 40 ? (e.consume(y), c++, k) : y === 41 ? (e.consume(y), c--, k) : y === null || y === 32 || y === 40 || pt(y) ? n(y) : (e.consume(y), y === 92 ? C : k);
  }
  function C(y) {
    return y === 40 || y === 41 || y === 92 ? (e.consume(y), k) : k(y);
  }
}
function Ai(e, t, n, r, i, o) {
  const l = this;
  let u = 0, a;
  return s;
  function s(p) {
    return e.enter(r), e.enter(i), e.consume(p), e.exit(i), e.enter(o), c;
  }
  function c(p) {
    return u > 999 || p === null || p === 91 || p === 93 && !a || // To do: remove in the future once we’ve switched from
    // `micromark-extension-footnote` to `micromark-extension-gfm-footnote`,
    // which doesn’t need this.
    // Hidden footnotes hook.
    /* c8 ignore next 3 */
    p === 94 && !u && "_hiddenFootnoteSupport" in l.parser.constructs ? n(p) : p === 93 ? (e.exit(o), e.enter(i), e.consume(p), e.exit(i), e.exit(r), t) : P(p) ? (e.enter("lineEnding"), e.consume(p), e.exit("lineEnding"), c) : (e.enter("chunkString", {
      contentType: "string"
    }), f(p));
  }
  function f(p) {
    return p === null || p === 91 || p === 93 || P(p) || u++ > 999 ? (e.exit("chunkString"), c(p)) : (e.consume(p), a || (a = !M(p)), p === 92 ? h : f);
  }
  function h(p) {
    return p === 91 || p === 92 || p === 93 ? (e.consume(p), u++, f) : f(p);
  }
}
function Ti(e, t, n, r, i, o) {
  let l;
  return u;
  function u(h) {
    return h === 34 || h === 39 || h === 40 ? (e.enter(r), e.enter(i), e.consume(h), e.exit(i), l = h === 40 ? 41 : h, a) : n(h);
  }
  function a(h) {
    return h === l ? (e.enter(i), e.consume(h), e.exit(i), e.exit(r), t) : (e.enter(o), s(h));
  }
  function s(h) {
    return h === l ? (e.exit(o), a(l)) : h === null ? n(h) : P(h) ? (e.enter("lineEnding"), e.consume(h), e.exit("lineEnding"), j(e, s, "linePrefix")) : (e.enter("chunkString", {
      contentType: "string"
    }), c(h));
  }
  function c(h) {
    return h === l || h === null || P(h) ? (e.exit("chunkString"), s(h)) : (e.consume(h), h === 92 ? f : c);
  }
  function f(h) {
    return h === l || h === 92 ? (e.consume(h), c) : c(h);
  }
}
function Qe(e, t) {
  let n;
  return r;
  function r(i) {
    return P(i) ? (e.enter("lineEnding"), e.consume(i), e.exit("lineEnding"), n = !0, r) : M(i) ? j(e, r, n ? "linePrefix" : "lineSuffix")(i) : t(i);
  }
}
const Eu = {
  name: "definition",
  tokenize: Tu
}, Au = {
  partial: !0,
  tokenize: Iu
};
function Tu(e, t, n) {
  const r = this;
  let i;
  return o;
  function o(p) {
    return e.enter("definition"), l(p);
  }
  function l(p) {
    return Ai.call(
      r,
      e,
      u,
      // Note: we don’t need to reset the way `markdown-rs` does.
      n,
      "definitionLabel",
      "definitionLabelMarker",
      "definitionLabelString"
    )(p);
  }
  function u(p) {
    return i = fe(r.sliceSerialize(r.events[r.events.length - 1][1]).slice(1, -1)), p === 58 ? (e.enter("definitionMarker"), e.consume(p), e.exit("definitionMarker"), a) : n(p);
  }
  function a(p) {
    return q(p) ? Qe(e, s)(p) : s(p);
  }
  function s(p) {
    return Ei(
      e,
      c,
      // Note: we don’t need to reset the way `markdown-rs` does.
      n,
      "definitionDestination",
      "definitionDestinationLiteral",
      "definitionDestinationLiteralMarker",
      "definitionDestinationRaw",
      "definitionDestinationString"
    )(p);
  }
  function c(p) {
    return e.attempt(Au, f, f)(p);
  }
  function f(p) {
    return M(p) ? j(e, h, "whitespace")(p) : h(p);
  }
  function h(p) {
    return p === null || P(p) ? (e.exit("definition"), r.parser.defined.push(i), t(p)) : n(p);
  }
}
function Iu(e, t, n) {
  return r;
  function r(u) {
    return q(u) ? Qe(e, i)(u) : n(u);
  }
  function i(u) {
    return Ti(e, o, n, "definitionTitle", "definitionTitleMarker", "definitionTitleString")(u);
  }
  function o(u) {
    return M(u) ? j(e, l, "whitespace")(u) : l(u);
  }
  function l(u) {
    return u === null || P(u) ? t(u) : n(u);
  }
}
const vu = {
  name: "hardBreakEscape",
  tokenize: Pu
};
function Pu(e, t, n) {
  return r;
  function r(o) {
    return e.enter("hardBreakEscape"), e.consume(o), i;
  }
  function i(o) {
    return P(o) ? (e.exit("hardBreakEscape"), t(o)) : n(o);
  }
}
const _u = {
  name: "headingAtx",
  resolve: zu,
  tokenize: Lu
};
function zu(e, t) {
  let n = e.length - 2, r = 3;
  if (e[r][1].type === "whitespace" && (r += 2), n - 2 > r && e[n][1].type === "whitespace" && (n -= 2), e[n][1].type === "atxHeadingSequence" && (r === n - 1 || n - 4 > r && e[n - 2][1].type === "whitespace") && (n -= r + 1 === n ? 2 : 4), n > r) {
    const i = {
      type: "atxHeadingText",
      start: e[r][1].start,
      end: e[n][1].end
    }, o = {
      type: "chunkText",
      start: e[r][1].start,
      end: e[n][1].end,
      contentType: "text"
    };
    ce(e, r, n - r + 1, [["enter", i, t], ["enter", o, t], ["exit", o, t], ["exit", i, t]]);
  }
  return e;
}
function Lu(e, t, n) {
  let r = 0;
  return i;
  function i(c) {
    return e.enter("atxHeading"), o(c);
  }
  function o(c) {
    return e.enter("atxHeadingSequence"), l(c);
  }
  function l(c) {
    return c === 35 && r++ < 6 ? (e.consume(c), l) : c === null || q(c) ? (e.exit("atxHeadingSequence"), u(c)) : n(c);
  }
  function u(c) {
    return c === 35 ? (e.enter("atxHeadingSequence"), a(c)) : c === null || P(c) ? (e.exit("atxHeading"), t(c)) : M(c) ? j(e, u, "whitespace")(c) : (e.enter("atxHeadingText"), s(c));
  }
  function a(c) {
    return c === 35 ? (e.consume(c), a) : (e.exit("atxHeadingSequence"), u(c));
  }
  function s(c) {
    return c === null || c === 35 || q(c) ? (e.exit("atxHeadingText"), u(c)) : (e.consume(c), s);
  }
}
const Ii = [
  "address",
  "article",
  "aside",
  "base",
  "basefont",
  "blockquote",
  "body",
  "caption",
  "center",
  "col",
  "colgroup",
  "dd",
  "details",
  "dialog",
  "dir",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "frame",
  "frameset",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "hr",
  "html",
  "iframe",
  "legend",
  "li",
  "link",
  "main",
  "menu",
  "menuitem",
  "nav",
  "noframes",
  "ol",
  "optgroup",
  "option",
  "p",
  "param",
  "search",
  "section",
  "summary",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "title",
  "tr",
  "track",
  "ul"
], Zt = ["pre", "script", "style", "textarea"], Du = {
  concrete: !0,
  name: "htmlFlow",
  resolveTo: Fu,
  tokenize: Ou
}, Ru = {
  partial: !0,
  tokenize: Mu
};
function Fu(e) {
  let t = e.length;
  for (; t-- && !(e[t][0] === "enter" && e[t][1].type === "htmlFlow"); )
    ;
  return t > 1 && e[t - 2][1].type === "linePrefix" && (e[t][1].start = e[t - 2][1].start, e[t + 1][1].start = e[t - 2][1].start, e.splice(t - 2, 2)), e;
}
function Ou(e, t, n) {
  const r = this;
  let i, o, l, u, a;
  return s;
  function s(g) {
    return c(g);
  }
  function c(g) {
    return e.enter("htmlFlow"), e.enter("htmlFlowData"), e.consume(g), f;
  }
  function f(g) {
    return g === 33 ? (e.consume(g), h) : g === 47 ? (e.consume(g), o = !0, k) : g === 63 ? (e.consume(g), i = 3, r.interrupt ? t : d) : K(g) ? (e.consume(g), l = String.fromCharCode(g), C) : n(g);
  }
  function h(g) {
    return g === 45 ? (e.consume(g), i = 2, p) : g === 91 ? (e.consume(g), i = 5, u = 0, m) : K(g) ? (e.consume(g), i = 4, r.interrupt ? t : d) : n(g);
  }
  function p(g) {
    return g === 45 ? (e.consume(g), r.interrupt ? t : d) : n(g);
  }
  function m(g) {
    const se = "CDATA[";
    return g === se.charCodeAt(u++) ? (e.consume(g), u === se.length ? r.interrupt ? t : _ : m) : n(g);
  }
  function k(g) {
    return K(g) ? (e.consume(g), l = String.fromCharCode(g), C) : n(g);
  }
  function C(g) {
    if (g === null || g === 47 || g === 62 || q(g)) {
      const se = g === 47, _e = l.toLowerCase();
      return !se && !o && Zt.includes(_e) ? (i = 1, r.interrupt ? t(g) : _(g)) : Ii.includes(l.toLowerCase()) ? (i = 6, se ? (e.consume(g), y) : r.interrupt ? t(g) : _(g)) : (i = 7, r.interrupt && !r.parser.lazy[r.now().line] ? n(g) : o ? A(g) : w(g));
    }
    return g === 45 || J(g) ? (e.consume(g), l += String.fromCharCode(g), C) : n(g);
  }
  function y(g) {
    return g === 62 ? (e.consume(g), r.interrupt ? t : _) : n(g);
  }
  function A(g) {
    return M(g) ? (e.consume(g), A) : x(g);
  }
  function w(g) {
    return g === 47 ? (e.consume(g), x) : g === 58 || g === 95 || K(g) ? (e.consume(g), v) : M(g) ? (e.consume(g), w) : x(g);
  }
  function v(g) {
    return g === 45 || g === 46 || g === 58 || g === 95 || J(g) ? (e.consume(g), v) : F(g);
  }
  function F(g) {
    return g === 61 ? (e.consume(g), S) : M(g) ? (e.consume(g), F) : w(g);
  }
  function S(g) {
    return g === null || g === 60 || g === 61 || g === 62 || g === 96 ? n(g) : g === 34 || g === 39 ? (e.consume(g), a = g, z) : M(g) ? (e.consume(g), S) : N(g);
  }
  function z(g) {
    return g === a ? (e.consume(g), a = null, Y) : g === null || P(g) ? n(g) : (e.consume(g), z);
  }
  function N(g) {
    return g === null || g === 34 || g === 39 || g === 47 || g === 60 || g === 61 || g === 62 || g === 96 || q(g) ? F(g) : (e.consume(g), N);
  }
  function Y(g) {
    return g === 47 || g === 62 || M(g) ? w(g) : n(g);
  }
  function x(g) {
    return g === 62 ? (e.consume(g), I) : n(g);
  }
  function I(g) {
    return g === null || P(g) ? _(g) : M(g) ? (e.consume(g), I) : n(g);
  }
  function _(g) {
    return g === 45 && i === 2 ? (e.consume(g), Z) : g === 60 && i === 1 ? (e.consume(g), G) : g === 62 && i === 4 ? (e.consume(g), ae) : g === 63 && i === 3 ? (e.consume(g), d) : g === 93 && i === 5 ? (e.consume(g), de) : P(g) && (i === 6 || i === 7) ? (e.exit("htmlFlowData"), e.check(Ru, ge, H)(g)) : g === null || P(g) ? (e.exit("htmlFlowData"), H(g)) : (e.consume(g), _);
  }
  function H(g) {
    return e.check(Jt, W, ge)(g);
  }
  function W(g) {
    return e.enter("lineEnding"), e.consume(g), e.exit("lineEnding"), B;
  }
  function B(g) {
    return g === null || P(g) ? H(g) : (e.enter("htmlFlowData"), _(g));
  }
  function Z(g) {
    return g === 45 ? (e.consume(g), d) : _(g);
  }
  function G(g) {
    return g === 47 ? (e.consume(g), l = "", ue) : _(g);
  }
  function ue(g) {
    if (g === 62) {
      const se = l.toLowerCase();
      return Zt.includes(se) ? (e.consume(g), ae) : _(g);
    }
    return K(g) && l.length < 8 ? (e.consume(g), l += String.fromCharCode(g), ue) : _(g);
  }
  function de(g) {
    return g === 93 ? (e.consume(g), d) : _(g);
  }
  function d(g) {
    return g === 62 ? (e.consume(g), ae) : g === 45 && i === 2 ? (e.consume(g), d) : _(g);
  }
  function ae(g) {
    return g === null || P(g) ? (e.exit("htmlFlowData"), ge(g)) : (e.consume(g), ae);
  }
  function ge(g) {
    return e.exit("htmlFlow"), t(g);
  }
}
function Mu(e, t, n) {
  return r;
  function r(i) {
    return e.enter("lineEnding"), e.consume(i), e.exit("lineEnding"), e.attempt(tt, t, n);
  }
}
const Nu = {
  name: "htmlText",
  tokenize: Bu
};
function Bu(e, t, n) {
  const r = this;
  let i, o, l;
  return u;
  function u(d) {
    return e.enter("htmlText"), e.enter("htmlTextData"), e.consume(d), a;
  }
  function a(d) {
    return d === 33 ? (e.consume(d), s) : d === 47 ? (e.consume(d), F) : d === 63 ? (e.consume(d), w) : K(d) ? (e.consume(d), N) : n(d);
  }
  function s(d) {
    return d === 45 ? (e.consume(d), c) : d === 91 ? (e.consume(d), o = 0, m) : K(d) ? (e.consume(d), A) : n(d);
  }
  function c(d) {
    return d === 45 ? (e.consume(d), p) : n(d);
  }
  function f(d) {
    return d === null ? n(d) : d === 45 ? (e.consume(d), h) : P(d) ? (l = f, G(d)) : (e.consume(d), f);
  }
  function h(d) {
    return d === 45 ? (e.consume(d), p) : f(d);
  }
  function p(d) {
    return d === 62 ? Z(d) : d === 45 ? h(d) : f(d);
  }
  function m(d) {
    const ae = "CDATA[";
    return d === ae.charCodeAt(o++) ? (e.consume(d), o === ae.length ? k : m) : n(d);
  }
  function k(d) {
    return d === null ? n(d) : d === 93 ? (e.consume(d), C) : P(d) ? (l = k, G(d)) : (e.consume(d), k);
  }
  function C(d) {
    return d === 93 ? (e.consume(d), y) : k(d);
  }
  function y(d) {
    return d === 62 ? Z(d) : d === 93 ? (e.consume(d), y) : k(d);
  }
  function A(d) {
    return d === null || d === 62 ? Z(d) : P(d) ? (l = A, G(d)) : (e.consume(d), A);
  }
  function w(d) {
    return d === null ? n(d) : d === 63 ? (e.consume(d), v) : P(d) ? (l = w, G(d)) : (e.consume(d), w);
  }
  function v(d) {
    return d === 62 ? Z(d) : w(d);
  }
  function F(d) {
    return K(d) ? (e.consume(d), S) : n(d);
  }
  function S(d) {
    return d === 45 || J(d) ? (e.consume(d), S) : z(d);
  }
  function z(d) {
    return P(d) ? (l = z, G(d)) : M(d) ? (e.consume(d), z) : Z(d);
  }
  function N(d) {
    return d === 45 || J(d) ? (e.consume(d), N) : d === 47 || d === 62 || q(d) ? Y(d) : n(d);
  }
  function Y(d) {
    return d === 47 ? (e.consume(d), Z) : d === 58 || d === 95 || K(d) ? (e.consume(d), x) : P(d) ? (l = Y, G(d)) : M(d) ? (e.consume(d), Y) : Z(d);
  }
  function x(d) {
    return d === 45 || d === 46 || d === 58 || d === 95 || J(d) ? (e.consume(d), x) : I(d);
  }
  function I(d) {
    return d === 61 ? (e.consume(d), _) : P(d) ? (l = I, G(d)) : M(d) ? (e.consume(d), I) : Y(d);
  }
  function _(d) {
    return d === null || d === 60 || d === 61 || d === 62 || d === 96 ? n(d) : d === 34 || d === 39 ? (e.consume(d), i = d, H) : P(d) ? (l = _, G(d)) : M(d) ? (e.consume(d), _) : (e.consume(d), W);
  }
  function H(d) {
    return d === i ? (e.consume(d), i = void 0, B) : d === null ? n(d) : P(d) ? (l = H, G(d)) : (e.consume(d), H);
  }
  function W(d) {
    return d === null || d === 34 || d === 39 || d === 60 || d === 61 || d === 96 ? n(d) : d === 47 || d === 62 || q(d) ? Y(d) : (e.consume(d), W);
  }
  function B(d) {
    return d === 47 || d === 62 || q(d) ? Y(d) : n(d);
  }
  function Z(d) {
    return d === 62 ? (e.consume(d), e.exit("htmlTextData"), e.exit("htmlText"), t) : n(d);
  }
  function G(d) {
    return e.exit("htmlTextData"), e.enter("lineEnding"), e.consume(d), e.exit("lineEnding"), ue;
  }
  function ue(d) {
    return M(d) ? j(e, de, "linePrefix", r.parser.constructs.disable.null.includes("codeIndented") ? void 0 : 4)(d) : de(d);
  }
  function de(d) {
    return e.enter("htmlTextData"), l(d);
  }
}
const wn = {
  name: "labelEnd",
  resolveAll: qu,
  resolveTo: Uu,
  tokenize: Vu
}, ju = {
  tokenize: Wu
}, Hu = {
  tokenize: Yu
}, $u = {
  tokenize: Qu
};
function qu(e) {
  let t = -1;
  const n = [];
  for (; ++t < e.length; ) {
    const r = e[t][1];
    if (n.push(e[t]), r.type === "labelImage" || r.type === "labelLink" || r.type === "labelEnd") {
      const i = r.type === "labelImage" ? 4 : 2;
      r.type = "data", t += i;
    }
  }
  return e.length !== n.length && ce(e, 0, e.length, n), e;
}
function Uu(e, t) {
  let n = e.length, r = 0, i, o, l;
  for (; n--; ) {
    const c = e[n][1];
    if (i) {
      if (c.type === "link" || c.type === "labelLink" && c._inactive)
        break;
      e[n][0] === "enter" && c.type === "labelLink" && (c._inactive = !0);
    } else if (o) {
      if (e[n][0] === "enter" && (c.type === "labelImage" || c.type === "labelLink") && !c._balanced && (i = n, c.type !== "labelLink")) {
        r = 2;
        break;
      }
    } else c.type === "labelEnd" && (o = n);
  }
  const u = {
    type: e[i][1].type === "labelLink" ? "link" : "image",
    start: {
      ...e[i][1].start
    },
    end: {
      ...e[e.length - 1][1].end
    }
  }, a = {
    type: "label",
    start: {
      ...e[i][1].start
    },
    end: {
      ...e[o][1].end
    }
  }, s = {
    type: "labelText",
    start: {
      ...e[i + r + 2][1].end
    },
    end: {
      ...e[o - 2][1].start
    }
  };
  return l = [["enter", u, t], ["enter", a, t]], l = oe(l, e.slice(i + 1, i + r + 3)), l = oe(l, [["enter", s, t]]), l = oe(l, xt(t.parser.constructs.insideSpan.null, e.slice(i + r + 4, o - 3), t)), l = oe(l, [["exit", s, t], e[o - 2], e[o - 1], ["exit", a, t]]), l = oe(l, e.slice(o + 1)), l = oe(l, [["exit", u, t]]), ce(e, i, e.length, l), e;
}
function Vu(e, t, n) {
  const r = this, i = r._labelStarts;
  let o, l;
  if (i) {
    for (; i.length > 0 && i[i.length - 1]._balanced; )
      i.pop();
    o = i[i.length - 1];
  }
  return u;
  function u(h) {
    return o ? o._inactive ? f(h) : (l = r.parser.defined.includes(fe(r.sliceSerialize({
      start: o.end,
      end: r.now()
    }))), e.enter("labelEnd"), e.enter("labelMarker"), e.consume(h), e.exit("labelMarker"), e.exit("labelEnd"), a) : n(h);
  }
  function a(h) {
    return h === 40 ? e.attempt(ju, c, l ? c : f)(h) : h === 91 ? e.attempt(Hu, c, l ? s : f)(h) : l ? c(h) : f(h);
  }
  function s(h) {
    return e.attempt($u, c, f)(h);
  }
  function c(h) {
    return i.pop(), t(h);
  }
  function f(h) {
    return o._balanced = !0, n(h);
  }
}
function Wu(e, t, n) {
  return r;
  function r(f) {
    return e.enter("resource"), e.enter("resourceMarker"), e.consume(f), e.exit("resourceMarker"), i;
  }
  function i(f) {
    return q(f) ? Qe(e, o)(f) : o(f);
  }
  function o(f) {
    return f === 41 ? c(f) : Ei(e, l, u, "resourceDestination", "resourceDestinationLiteral", "resourceDestinationLiteralMarker", "resourceDestinationRaw", "resourceDestinationString", 32)(f);
  }
  function l(f) {
    return q(f) ? Qe(e, a)(f) : c(f);
  }
  function u(f) {
    return n(f);
  }
  function a(f) {
    return f === 34 || f === 39 || f === 40 ? Ti(e, s, n, "resourceTitle", "resourceTitleMarker", "resourceTitleString")(f) : c(f);
  }
  function s(f) {
    return q(f) ? Qe(e, c)(f) : c(f);
  }
  function c(f) {
    return f === 41 ? (e.enter("resourceMarker"), e.consume(f), e.exit("resourceMarker"), e.exit("resource"), t) : n(f);
  }
}
function Yu(e, t, n) {
  const r = this;
  return i;
  function i(u) {
    return Ai.call(r, e, o, l, "reference", "referenceMarker", "referenceString")(u);
  }
  function o(u) {
    return r.parser.defined.includes(fe(r.sliceSerialize(r.events[r.events.length - 1][1]).slice(1, -1))) ? t(u) : n(u);
  }
  function l(u) {
    return n(u);
  }
}
function Qu(e, t, n) {
  return r;
  function r(o) {
    return e.enter("reference"), e.enter("referenceMarker"), e.consume(o), e.exit("referenceMarker"), i;
  }
  function i(o) {
    return o === 93 ? (e.enter("referenceMarker"), e.consume(o), e.exit("referenceMarker"), e.exit("reference"), t) : n(o);
  }
}
const Xu = {
  name: "labelStartImage",
  resolveAll: wn.resolveAll,
  tokenize: Gu
};
function Gu(e, t, n) {
  const r = this;
  let i;
  return o;
  function o(a) {
    return e.enter("labelImage"), e.enter("labelImageMarker"), e.consume(a), e.exit("labelImageMarker"), l;
  }
  function l(a) {
    return a === 91 ? (e.enter("labelMarker"), e.consume(a), e.exit("labelMarker"), i = e.exit("labelImage"), u) : n(a);
  }
  function u(a) {
    return a === 94 && "_hiddenFootnoteSupport" in r.parser.constructs ? n(a) : (r._labelStarts = r._labelStarts || [], r._labelStarts.push(i), t(a));
  }
}
const Ku = {
  name: "labelStartLink",
  resolveAll: wn.resolveAll,
  tokenize: Ju
};
function Ju(e, t, n) {
  const r = this;
  let i;
  return o;
  function o(u) {
    return e.enter("labelLink"), e.enter("labelMarker"), e.consume(u), e.exit("labelMarker"), i = e.exit("labelLink"), l;
  }
  function l(u) {
    return u === 94 && "_hiddenFootnoteSupport" in r.parser.constructs ? n(u) : (r._labelStarts = r._labelStarts || [], r._labelStarts.push(i), t(u));
  }
}
const Dt = {
  name: "lineEnding",
  tokenize: Zu
};
function Zu(e, t) {
  return n;
  function n(r) {
    return e.enter("lineEnding"), e.consume(r), e.exit("lineEnding"), j(e, t, "linePrefix");
  }
}
const ct = {
  name: "thematicBreak",
  tokenize: ea
};
function ea(e, t, n) {
  let r = 0, i;
  return o;
  function o(s) {
    return e.enter("thematicBreak"), l(s);
  }
  function l(s) {
    return i = s, u(s);
  }
  function u(s) {
    return s === i ? (e.enter("thematicBreakSequence"), a(s)) : r >= 3 && (s === null || P(s)) ? (e.exit("thematicBreak"), t(s)) : n(s);
  }
  function a(s) {
    return s === i ? (e.consume(s), r++, a) : (e.exit("thematicBreakSequence"), M(s) ? j(e, u, "whitespace")(s) : u(s));
  }
}
const ne = {
  continuation: {
    tokenize: ia
  },
  exit: oa,
  name: "list",
  tokenize: ra
}, ta = {
  partial: !0,
  tokenize: ua
}, na = {
  partial: !0,
  tokenize: la
};
function ra(e, t, n) {
  const r = this, i = r.events[r.events.length - 1];
  let o = i && i[1].type === "linePrefix" ? i[2].sliceSerialize(i[1], !0).length : 0, l = 0;
  return u;
  function u(p) {
    const m = r.containerState.type || (p === 42 || p === 43 || p === 45 ? "listUnordered" : "listOrdered");
    if (m === "listUnordered" ? !r.containerState.marker || p === r.containerState.marker : Gt(p)) {
      if (r.containerState.type || (r.containerState.type = m, e.enter(m, {
        _container: !0
      })), m === "listUnordered")
        return e.enter("listItemPrefix"), p === 42 || p === 45 ? e.check(ct, n, s)(p) : s(p);
      if (!r.interrupt || p === 49)
        return e.enter("listItemPrefix"), e.enter("listItemValue"), a(p);
    }
    return n(p);
  }
  function a(p) {
    return Gt(p) && ++l < 10 ? (e.consume(p), a) : (!r.interrupt || l < 2) && (r.containerState.marker ? p === r.containerState.marker : p === 41 || p === 46) ? (e.exit("listItemValue"), s(p)) : n(p);
  }
  function s(p) {
    return e.enter("listItemMarker"), e.consume(p), e.exit("listItemMarker"), r.containerState.marker = r.containerState.marker || p, e.check(
      tt,
      // Can’t be empty when interrupting.
      r.interrupt ? n : c,
      e.attempt(ta, h, f)
    );
  }
  function c(p) {
    return r.containerState.initialBlankLine = !0, o++, h(p);
  }
  function f(p) {
    return M(p) ? (e.enter("listItemPrefixWhitespace"), e.consume(p), e.exit("listItemPrefixWhitespace"), h) : n(p);
  }
  function h(p) {
    return r.containerState.size = o + r.sliceSerialize(e.exit("listItemPrefix"), !0).length, t(p);
  }
}
function ia(e, t, n) {
  const r = this;
  return r.containerState._closeFlow = void 0, e.check(tt, i, o);
  function i(u) {
    return r.containerState.furtherBlankLines = r.containerState.furtherBlankLines || r.containerState.initialBlankLine, j(e, t, "listItemIndent", r.containerState.size + 1)(u);
  }
  function o(u) {
    return r.containerState.furtherBlankLines || !M(u) ? (r.containerState.furtherBlankLines = void 0, r.containerState.initialBlankLine = void 0, l(u)) : (r.containerState.furtherBlankLines = void 0, r.containerState.initialBlankLine = void 0, e.attempt(na, t, l)(u));
  }
  function l(u) {
    return r.containerState._closeFlow = !0, r.interrupt = void 0, j(e, e.attempt(ne, t, n), "linePrefix", r.parser.constructs.disable.null.includes("codeIndented") ? void 0 : 4)(u);
  }
}
function la(e, t, n) {
  const r = this;
  return j(e, i, "listItemIndent", r.containerState.size + 1);
  function i(o) {
    const l = r.events[r.events.length - 1];
    return l && l[1].type === "listItemIndent" && l[2].sliceSerialize(l[1], !0).length === r.containerState.size ? t(o) : n(o);
  }
}
function oa(e) {
  e.exit(this.containerState.type);
}
function ua(e, t, n) {
  const r = this;
  return j(e, i, "listItemPrefixWhitespace", r.parser.constructs.disable.null.includes("codeIndented") ? void 0 : 5);
  function i(o) {
    const l = r.events[r.events.length - 1];
    return !M(o) && l && l[1].type === "listItemPrefixWhitespace" ? t(o) : n(o);
  }
}
const ur = {
  name: "setextUnderline",
  resolveTo: aa,
  tokenize: sa
};
function aa(e, t) {
  const n = new ht();
  let r = e.length, i, o, l;
  for (; r--; )
    if (e[r][0] === "enter") {
      if (e[r][1].type === "content") {
        i = r;
        break;
      }
      e[r][1].type === "paragraph" && (o = r);
    } else
      e[r][1].type === "content" && n.add(r, 1, []), !l && e[r][1].type === "definition" && (l = r);
  const u = {
    type: "setextHeading",
    start: {
      ...e[i][1].start
    },
    end: {
      ...e[e.length - 1][1].end
    }
  };
  return e[o][1].type = "setextHeadingText", l ? (n.add(o, 0, [["enter", u, t]]), n.add(l + 1, 0, [["exit", e[i][1], t]]), e[i][1].end = {
    ...e[l][1].end
  }) : e[i][1] = u, n.add(e.length, 0, [["exit", u, t]]), n.consume(e), e;
}
function sa(e, t, n) {
  const r = this;
  let i;
  return o;
  function o(s) {
    let c = r.events.length, f;
    for (; c--; )
      if (r.events[c][1].type !== "lineEnding" && r.events[c][1].type !== "linePrefix" && r.events[c][1].type !== "content") {
        f = r.events[c][1].type === "paragraph";
        break;
      }
    return !r.parser.lazy[r.now().line] && (r.interrupt || f) ? (e.enter("setextHeadingLine"), i = s, l(s)) : n(s);
  }
  function l(s) {
    return e.enter("setextHeadingLineSequence"), u(s);
  }
  function u(s) {
    return s === i ? (e.consume(s), u) : (e.exit("setextHeadingLineSequence"), M(s) ? j(e, a, "lineSuffix")(s) : a(s));
  }
  function a(s) {
    return s === null || P(s) ? (e.exit("setextHeadingLine"), t(s)) : n(s);
  }
}
const ca = {
  tokenize: fa
};
function fa(e) {
  const t = this, n = e.attempt(
    // Try to parse a blank line.
    tt,
    r,
    // Try to parse initial flow (essentially, only code).
    e.attempt(this.parser.constructs.flowInitial, i, j(e, e.attempt(this.parser.constructs.flow, i, e.attempt(xu, i)), "linePrefix"))
  );
  return n;
  function r(o) {
    if (o === null) {
      e.consume(o);
      return;
    }
    return e.enter("lineEndingBlank"), e.consume(o), e.exit("lineEndingBlank"), t.currentConstruct = void 0, n;
  }
  function i(o) {
    if (o === null) {
      e.consume(o);
      return;
    }
    return e.enter("lineEnding"), e.consume(o), e.exit("lineEnding"), t.currentConstruct = void 0, n;
  }
}
const pa = {
  resolveAll: Pi()
}, ha = vi("string"), ma = vi("text");
function vi(e) {
  return {
    resolveAll: Pi(e === "text" ? da : void 0),
    tokenize: t
  };
  function t(n) {
    const r = this, i = this.parser.constructs[e], o = n.attempt(i, l, u);
    return l;
    function l(c) {
      return s(c) ? o(c) : u(c);
    }
    function u(c) {
      if (c === null) {
        n.consume(c);
        return;
      }
      return n.enter("data"), n.consume(c), a;
    }
    function a(c) {
      return s(c) ? (n.exit("data"), o(c)) : (n.consume(c), a);
    }
    function s(c) {
      if (c === null)
        return !0;
      const f = i[c];
      let h = -1;
      if (f)
        for (; ++h < f.length; ) {
          const p = f[h];
          if (!p.previous || p.previous.call(r, r.previous))
            return !0;
        }
      return !1;
    }
  }
}
function Pi(e) {
  return t;
  function t(n, r) {
    let i = -1, o;
    for (; ++i <= n.length; )
      o === void 0 ? n[i] && n[i][1].type === "data" && (o = i, i++) : (!n[i] || n[i][1].type !== "data") && (i !== o + 2 && (n[o][1].end = n[i - 1][1].end, n.splice(o + 2, i - o - 2), i = o + 2), o = void 0);
    return e ? e(n, r) : n;
  }
}
function da(e, t) {
  const n = new ht();
  let r = 0;
  for (; ++r <= e.length; )
    if ((r === e.length || e[r][1].type === "lineEnding") && e[r - 1][1].type === "data") {
      const i = e[r - 1][1], o = t.sliceStream(i);
      let l = o.length, u = -1, a = 0, s;
      for (; l--; ) {
        const c = o[l];
        if (typeof c == "string") {
          for (u = c.length; c.charCodeAt(u - 1) === 32; )
            a++, u--;
          if (u)
            break;
          u = -1;
        } else if (c === -2)
          s = !0, a++;
        else if (c !== -1) {
          l++;
          break;
        }
      }
      if (t._contentTypeTextTrailing && r === e.length && (a = 0), a) {
        const c = {
          type: r === e.length || s || a < 2 ? "lineSuffix" : "hardBreakTrailing",
          start: {
            _bufferIndex: l ? u : i.start._bufferIndex + u,
            _index: i.start._index + l,
            line: i.end.line,
            column: i.end.column - a,
            offset: i.end.offset - a
          },
          end: {
            ...i.end
          }
        };
        i.end = {
          ...c.start
        }, i.start.offset === i.end.offset ? Object.assign(i, c) : n.add(r, 0, [["enter", c, t], ["exit", c, t]]);
      }
      r++;
    }
  return n.consume(e), e;
}
const ga = {
  42: ne,
  43: ne,
  45: ne,
  48: ne,
  49: ne,
  50: ne,
  51: ne,
  52: ne,
  53: ne,
  54: ne,
  55: ne,
  56: ne,
  57: ne,
  62: bi
}, ya = {
  91: Eu
}, ka = {
  [-2]: Lt,
  [-1]: Lt,
  32: Lt
}, xa = {
  35: _u,
  42: ct,
  45: [ur, ct],
  60: Du,
  61: ur,
  95: ct,
  96: or,
  126: or
}, ba = {
  38: Si,
  92: wi
}, wa = {
  [-5]: Dt,
  [-4]: Dt,
  [-3]: Dt,
  33: Xu,
  38: Si,
  42: Kt,
  60: [eu, Nu],
  91: Ku,
  92: [vu, wi],
  93: wn,
  95: Kt,
  96: hu
}, Sa = {
  null: [Kt, pa]
}, Ca = {
  null: [42, 95]
}, Ea = {
  null: []
}, Aa = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  attentionMarkers: Ca,
  contentInitial: ya,
  disable: Ea,
  document: ga,
  flow: xa,
  flowInitial: ka,
  insideSpan: Sa,
  string: ba,
  text: wa
}, Symbol.toStringTag, { value: "Module" }));
function Ta(e, t, n) {
  let r = {
    _bufferIndex: -1,
    _index: 0,
    line: n && n.line || 1,
    column: n && n.column || 1,
    offset: n && n.offset || 0
  };
  const i = {}, o = [];
  let l = [], u = [];
  const a = {
    attempt: z(F),
    check: z(S),
    consume: A,
    enter: w,
    exit: v,
    interrupt: z(S, {
      interrupt: !0
    })
  }, s = {
    code: null,
    containerState: {},
    defineSkip: k,
    events: [],
    now: m,
    parser: e,
    previous: null,
    sliceSerialize: h,
    sliceStream: p,
    write: f
  };
  let c = t.tokenize.call(s, a);
  return t.resolveAll && o.push(t), s;
  function f(I) {
    return l = oe(l, I), C(), l[l.length - 1] !== null ? [] : (N(t, 0), s.events = xt(o, s.events, s), s.events);
  }
  function h(I, _) {
    return va(p(I), _);
  }
  function p(I) {
    return Ia(l, I);
  }
  function m() {
    const {
      _bufferIndex: I,
      _index: _,
      line: H,
      column: W,
      offset: B
    } = r;
    return {
      _bufferIndex: I,
      _index: _,
      line: H,
      column: W,
      offset: B
    };
  }
  function k(I) {
    i[I.line] = I.column, x();
  }
  function C() {
    for (; r._index < l.length; ) {
      const I = l[r._index];
      if (typeof I == "string") {
        const _ = r._index;
        for (r._bufferIndex < 0 && (r._bufferIndex = 0); r._index === _ && r._bufferIndex < I.length; )
          y(I.charCodeAt(r._bufferIndex));
      } else
        y(I);
    }
  }
  function y(I) {
    c = c(I);
  }
  function A(I) {
    P(I) ? (r.line++, r.column = 1, r.offset += I === -3 ? 2 : 1, x()) : I !== -1 && (r.column++, r.offset++), r._bufferIndex < 0 ? r._index++ : (r._bufferIndex++, r._bufferIndex === // Points w/ non-negative `_bufferIndex` reference
    // strings.
    /** @type {string} */
    l[r._index].length && (r._bufferIndex = -1, r._index++)), s.previous = I;
  }
  function w(I, _) {
    const H = _ || {};
    return H.type = I, H.start = m(), s.events.push(["enter", H, s]), u.push(H), H;
  }
  function v(I) {
    const _ = u.pop();
    return _.end = m(), s.events.push(["exit", _, s]), _;
  }
  function F(I, _) {
    N(I, _.from);
  }
  function S(I, _) {
    _.restore();
  }
  function z(I, _) {
    return H;
    function H(W, B, Z) {
      let G, ue, de, d;
      return Array.isArray(W) ? (
        /* c8 ignore next 1 */
        ge(W)
      ) : "tokenize" in W ? (
        // Looks like a construct.
        ge([
          /** @type {Construct} */
          W
        ])
      ) : ae(W);
      function ae(X) {
        return je;
        function je(xe) {
          const ze = xe !== null && X[xe], Le = xe !== null && X.null, Tt = [
            // To do: add more extension tests.
            /* c8 ignore next 2 */
            ...Array.isArray(ze) ? ze : ze ? [ze] : [],
            ...Array.isArray(Le) ? Le : Le ? [Le] : []
          ];
          return ge(Tt)(xe);
        }
      }
      function ge(X) {
        return G = X, ue = 0, X.length === 0 ? Z : g(X[ue]);
      }
      function g(X) {
        return je;
        function je(xe) {
          return d = Y(), de = X, X.partial || (s.currentConstruct = X), X.name && s.parser.constructs.disable.null.includes(X.name) ? _e() : X.tokenize.call(
            // If we do have fields, create an object w/ `context` as its
            // prototype.
            // This allows a “live binding”, which is needed for `interrupt`.
            _ ? Object.assign(Object.create(s), _) : s,
            a,
            se,
            _e
          )(xe);
        }
      }
      function se(X) {
        return I(de, d), B;
      }
      function _e(X) {
        return d.restore(), ++ue < G.length ? g(G[ue]) : Z;
      }
    }
  }
  function N(I, _) {
    I.resolveAll && !o.includes(I) && o.push(I), I.resolve && ce(s.events, _, s.events.length - _, I.resolve(s.events.slice(_), s)), I.resolveTo && (s.events = I.resolveTo(s.events, s));
  }
  function Y() {
    const I = m(), _ = s.previous, H = s.currentConstruct, W = s.events.length, B = Array.from(u);
    return {
      from: W,
      restore: Z
    };
    function Z() {
      r = I, s.previous = _, s.currentConstruct = H, s.events.length = W, u = B, x();
    }
  }
  function x() {
    r.line in i && r.column < 2 && (r.column = i[r.line], r.offset += i[r.line] - 1);
  }
}
function Ia(e, t) {
  const n = t.start._index, r = t.start._bufferIndex, i = t.end._index, o = t.end._bufferIndex;
  let l;
  if (n === i)
    l = [e[n].slice(r, o)];
  else {
    if (l = e.slice(n, i), r > -1) {
      const u = l[0];
      typeof u == "string" ? l[0] = u.slice(r) : l.shift();
    }
    o > 0 && l.push(e[i].slice(0, o));
  }
  return l;
}
function va(e, t) {
  let n = -1;
  const r = [];
  let i;
  for (; ++n < e.length; ) {
    const o = e[n];
    let l;
    if (typeof o == "string")
      l = o;
    else
      switch (o) {
        case -5: {
          l = "\r";
          break;
        }
        case -4: {
          l = `
`;
          break;
        }
        case -3: {
          l = `\r
`;
          break;
        }
        case -2: {
          l = t ? " " : "	";
          break;
        }
        case -1: {
          if (!t && i)
            continue;
          l = " ";
          break;
        }
        default:
          l = String.fromCharCode(o);
      }
    i = o === -2, r.push(l);
  }
  return r.join("");
}
function Pa(e) {
  const r = {
    constructs: (
      /** @type {FullNormalizedExtension} */
      gi([Aa, ...(e || {}).extensions || []])
    ),
    content: i(Yo),
    defined: [],
    document: i(Xo),
    flow: i(ca),
    lazy: {},
    string: i(ha),
    text: i(ma)
  };
  return r;
  function i(o) {
    return l;
    function l(u) {
      return Ta(r, o, u);
    }
  }
}
function _a(e) {
  for (; !Ci(e); )
    ;
  return e;
}
const ar = /[\0\t\n\r]/g;
function za() {
  let e = 1, t = "", n = !0, r;
  return i;
  function i(o, l, u) {
    o = t + (typeof o == "string" ? o.toString() : new TextDecoder(l || void 0).decode(o));
    const a = [];
    let s = 0;
    for (t = "", n && (o.charCodeAt(0) === 65279 && s++, n = void 0); s < o.length; ) {
      ar.lastIndex = s;
      const c = ar.exec(o), f = c && c.index !== void 0 ? c.index : o.length, h = o.charCodeAt(f);
      if (!c) {
        t = o.slice(s);
        break;
      }
      if (h === 10 && s === f && r)
        a.push(-3), r = void 0;
      else
        switch (r && (a.push(-5), r = void 0), s < f && (a.push(o.slice(s, f)), e += f - s), h) {
          case 0: {
            a.push(65533), e++;
            break;
          }
          case 9: {
            const p = Math.ceil(e / 4) * 4;
            for (a.push(-2); e++ < p; )
              a.push(-1);
            break;
          }
          case 10: {
            a.push(-4), e = 1;
            break;
          }
          default:
            r = !0, e = 1;
        }
      s = f + 1;
    }
    return u && (r && a.push(-5), t && a.push(t), a.push(null)), a;
  }
}
const La = /\\([!-/:-@[-`{-~])|&(#(?:\d{1,7}|x[\da-f]{1,6})|[\da-z]{1,31});/gi;
function Da(e) {
  return e.replace(La, Ra);
}
function Ra(e, t, n) {
  if (t)
    return t;
  if (n.charCodeAt(0) === 35) {
    const i = n.charCodeAt(1), o = i === 120 || i === 88;
    return yi(n.slice(o ? 2 : 1), o ? 16 : 10);
  }
  return bn(n) || e;
}
const _i = {}.hasOwnProperty;
function Fa(e, t, n) {
  return t && typeof t == "object" && (n = t, t = void 0), Oa(n)(_a(Pa(n).document().write(za()(e, t, !0))));
}
function Oa(e) {
  const t = {
    afterExit: [],
    beforeEnter: [],
    transforms: [],
    canContainEols: ["emphasis", "fragment", "heading", "paragraph", "strong"],
    enter: {
      autolink: l(Nn),
      autolinkProtocol: x,
      autolinkEmail: x,
      atxHeading: l(Fn),
      blockQuote: l(Tt),
      characterEscape: x,
      characterReference: x,
      codeFenced: l(Rn),
      codeFencedFenceInfo: u,
      codeFencedFenceMeta: u,
      codeIndented: l(Rn, u),
      codeText: l(dl, u),
      codeTextData: x,
      data: x,
      codeFlowValue: x,
      definition: l(gl),
      definitionDestinationString: u,
      definitionLabelString: u,
      definitionTitleString: u,
      emphasis: l(yl),
      hardBreakEscape: l(On),
      hardBreakTrailing: l(On),
      htmlFlow: l(Mn, u),
      htmlFlowData: x,
      htmlText: l(Mn, u),
      htmlTextData: x,
      image: l(kl),
      label: u,
      link: l(Nn),
      listItem: l(xl),
      listItemValue: p,
      listOrdered: l(Bn, h),
      listUnordered: l(Bn),
      paragraph: l(bl),
      reference: se,
      referenceString: u,
      resourceDestinationString: u,
      resourceTitleString: u,
      setextHeading: l(Fn),
      strong: l(wl),
      thematicBreak: l(Cl)
    },
    exit: {
      atxHeading: s(),
      atxHeadingSequence: S,
      autolink: s(),
      autolinkEmail: Le,
      autolinkProtocol: ze,
      blockQuote: s(),
      characterEscapeValue: I,
      characterReferenceMarkerHexadecimal: X,
      characterReferenceMarkerNumeric: X,
      characterReferenceValue: je,
      characterReference: xe,
      codeFenced: s(y),
      codeFencedFence: C,
      codeFencedFenceInfo: m,
      codeFencedFenceMeta: k,
      codeFlowValue: I,
      codeIndented: s(A),
      codeText: s(Z),
      codeTextData: I,
      data: I,
      definition: s(),
      definitionDestinationString: F,
      definitionLabelString: w,
      definitionTitleString: v,
      emphasis: s(),
      hardBreakEscape: s(H),
      hardBreakTrailing: s(H),
      htmlFlow: s(W),
      htmlFlowData: I,
      htmlText: s(B),
      htmlTextData: I,
      image: s(ue),
      label: d,
      labelText: de,
      lineEnding: _,
      link: s(G),
      listItem: s(),
      listOrdered: s(),
      listUnordered: s(),
      paragraph: s(),
      referenceString: _e,
      resourceDestinationString: ae,
      resourceTitleString: ge,
      resource: g,
      setextHeading: s(Y),
      setextHeadingLineSequence: N,
      setextHeadingText: z,
      strong: s(),
      thematicBreak: s()
    }
  };
  zi(t, (e || {}).mdastExtensions || []);
  const n = {};
  return r;
  function r(b) {
    let T = {
      type: "root",
      children: [],
      position: void 0
    };
    const R = {
      stack: [T],
      tokenStack: [],
      config: t,
      enter: a,
      exit: c,
      buffer: u,
      resume: f,
      data: n
    }, O = [], ee = [];
    let V = -1;
    for (; ++V < b.length; )
      if (ee.push(b[V]), b[V][1].type === "listOrdered" || b[V][1].type === "listUnordered")
        if (b[V][0] === "enter")
          O.push(ee.length - 1);
        else {
          const te = O.pop();
          o(ee, te);
        }
    for (b = ee, V = -1; ++V < b.length; ) {
      const te = t[b[V][0]];
      b[V][0] === "enter" && t.beforeEnter.length > 0 && i(t.beforeEnter, {
        ...R,
        sliceSerialize: b[V][2].sliceSerialize
      }, b[V][1]), _i.call(te, b[V][1].type) && te[b[V][1].type].call({
        ...R,
        sliceSerialize: b[V][2].sliceSerialize
      }, b[V][1]), b[V][0] === "exit" && t.afterExit.length > 0 && i(t.afterExit, {
        ...R,
        sliceSerialize: b[V][2].sliceSerialize
      }, b[V][1]);
    }
    if (R.tokenStack.length > 0) {
      const te = R.tokenStack[R.tokenStack.length - 1];
      (te[1] || sr).call(R, void 0, te[0]);
    }
    for (T.position = {
      start: be(b.length > 0 ? b[0][1].start : {
        line: 1,
        column: 1,
        offset: 0
      }),
      end: be(b.length > 0 ? b[b.length - 2][1].end : {
        line: 1,
        column: 1,
        offset: 0
      })
    }, V = -1; ++V < t.transforms.length; )
      T = t.transforms[V](T) || T;
    return T;
  }
  function i(b, T, R) {
    let O = -1;
    for (; ++O < b.length; )
      b[O].call(T, R);
  }
  function o(b, T) {
    const R = b.length - 1;
    let O = T - 1, ee = -1, V = !1, te, pe, He, $e;
    const qe = [];
    for (; ++O <= R; ) {
      const ie = b[O];
      switch (ie[1].type) {
        case "listUnordered":
        case "listOrdered":
        case "blockQuote": {
          ie[0] === "enter" ? ee++ : ee--, $e = void 0;
          break;
        }
        case "lineEndingBlank": {
          ie[0] === "enter" && (te && !$e && !ee && !He && (He = O), $e = void 0);
          break;
        }
        case "linePrefix":
        case "listItemValue":
        case "listItemMarker":
        case "listItemPrefix":
        case "listItemPrefixWhitespace":
          break;
        default:
          $e = void 0;
      }
      if (!ee && ie[0] === "enter" && ie[1].type === "listItemPrefix" || ee === -1 && ie[0] === "exit" && (ie[1].type === "listUnordered" || ie[1].type === "listOrdered")) {
        if (te) {
          let De = O;
          for (pe = void 0; De--; ) {
            const ye = b[De];
            if (ye[1].type === "lineEnding" || ye[1].type === "lineEndingBlank") {
              if (ye[0] === "exit") continue;
              pe && (b[pe][1].type = "lineEndingBlank", V = !0), ye[1].type = "lineEnding", pe = De;
            } else if (!(ye[1].type === "linePrefix" || ye[1].type === "blockQuotePrefix" || ye[1].type === "blockQuotePrefixWhitespace" || ye[1].type === "blockQuoteMarker" || ye[1].type === "listItemIndent")) break;
          }
          He && (!pe || He < pe) && (te._spread = !0), te.end = Object.assign({}, pe ? b[pe][1].start : ie[1].end), qe.push({
            at: pe || O,
            event: ["exit", te, ie[2]]
          });
        }
        if (ie[1].type === "listItemPrefix") {
          const De = {
            type: "listItem",
            _spread: !1,
            start: Object.assign({}, ie[1].start),
            // @ts-expect-error: we’ll add `end` in a second.
            end: void 0
          };
          te = De, qe.push({
            at: O,
            event: ["enter", De, ie[2]]
          }), He = void 0, $e = !0;
        }
      }
    }
    const jn = b.splice(T);
    let It = 0;
    for (O = -1; ++O < jn.length; ) {
      for (; It < qe.length && qe[It].at === T + O; )
        b.push(qe[It++].event);
      b.push(jn[O]);
    }
    b[T][1]._spread = V;
  }
  function l(b, T) {
    return R;
    function R(O) {
      a.call(this, b(O), O), T && T.call(this, O);
    }
  }
  function u() {
    this.stack.push({
      type: "fragment",
      children: []
    });
  }
  function a(b, T, R) {
    this.stack[this.stack.length - 1].children.push(b), this.stack.push(b), this.tokenStack.push([T, R || void 0]), b.position = {
      start: be(T.start),
      // @ts-expect-error: `end` will be patched later.
      end: void 0
    };
  }
  function s(b) {
    return T;
    function T(R) {
      b && b.call(this, R), c.call(this, R);
    }
  }
  function c(b, T) {
    const R = this.stack.pop(), O = this.tokenStack.pop();
    if (!O)
      throw new Error("Cannot close `" + b.type + "` (" + Ye({
        start: b.start,
        end: b.end
      }) + "): it’s not open");
    O[0].type !== b.type && (T ? T.call(this, b, O[0]) : (O[1] || sr).call(this, b, O[0])), R.position.end = be(b.end);
  }
  function f() {
    return kt(this.stack.pop());
  }
  function h() {
    this.data.expectingFirstListItemValue = !0;
  }
  function p(b) {
    if (this.data.expectingFirstListItemValue) {
      const T = this.stack[this.stack.length - 2];
      T.start = Number.parseInt(this.sliceSerialize(b), 10), this.data.expectingFirstListItemValue = void 0;
    }
  }
  function m() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.lang = b;
  }
  function k() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.meta = b;
  }
  function C() {
    this.data.flowCodeInside || (this.buffer(), this.data.flowCodeInside = !0);
  }
  function y() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.value = b.replace(/^(\r?\n|\r)|(\r?\n|\r)$/g, ""), this.data.flowCodeInside = void 0;
  }
  function A() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.value = b.replace(/(\r?\n|\r)$/g, "");
  }
  function w(b) {
    const T = this.resume(), R = this.stack[this.stack.length - 1];
    R.label = T, R.identifier = fe(this.sliceSerialize(b)).toLowerCase();
  }
  function v() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.title = b;
  }
  function F() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.url = b;
  }
  function S(b) {
    const T = this.stack[this.stack.length - 1];
    if (!T.depth) {
      const R = this.sliceSerialize(b).length;
      T.depth = R;
    }
  }
  function z() {
    this.data.setextHeadingSlurpLineEnding = !0;
  }
  function N(b) {
    const T = this.stack[this.stack.length - 1];
    T.depth = this.sliceSerialize(b).codePointAt(0) === 61 ? 1 : 2;
  }
  function Y() {
    this.data.setextHeadingSlurpLineEnding = void 0;
  }
  function x(b) {
    const R = this.stack[this.stack.length - 1].children;
    let O = R[R.length - 1];
    (!O || O.type !== "text") && (O = Sl(), O.position = {
      start: be(b.start),
      // @ts-expect-error: we’ll add `end` later.
      end: void 0
    }, R.push(O)), this.stack.push(O);
  }
  function I(b) {
    const T = this.stack.pop();
    T.value += this.sliceSerialize(b), T.position.end = be(b.end);
  }
  function _(b) {
    const T = this.stack[this.stack.length - 1];
    if (this.data.atHardBreak) {
      const R = T.children[T.children.length - 1];
      R.position.end = be(b.end), this.data.atHardBreak = void 0;
      return;
    }
    !this.data.setextHeadingSlurpLineEnding && t.canContainEols.includes(T.type) && (x.call(this, b), I.call(this, b));
  }
  function H() {
    this.data.atHardBreak = !0;
  }
  function W() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.value = b;
  }
  function B() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.value = b;
  }
  function Z() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.value = b;
  }
  function G() {
    const b = this.stack[this.stack.length - 1];
    if (this.data.inReference) {
      const T = this.data.referenceType || "shortcut";
      b.type += "Reference", b.referenceType = T, delete b.url, delete b.title;
    } else
      delete b.identifier, delete b.label;
    this.data.referenceType = void 0;
  }
  function ue() {
    const b = this.stack[this.stack.length - 1];
    if (this.data.inReference) {
      const T = this.data.referenceType || "shortcut";
      b.type += "Reference", b.referenceType = T, delete b.url, delete b.title;
    } else
      delete b.identifier, delete b.label;
    this.data.referenceType = void 0;
  }
  function de(b) {
    const T = this.sliceSerialize(b), R = this.stack[this.stack.length - 2];
    R.label = Da(T), R.identifier = fe(T).toLowerCase();
  }
  function d() {
    const b = this.stack[this.stack.length - 1], T = this.resume(), R = this.stack[this.stack.length - 1];
    if (this.data.inReference = !0, R.type === "link") {
      const O = b.children;
      R.children = O;
    } else
      R.alt = T;
  }
  function ae() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.url = b;
  }
  function ge() {
    const b = this.resume(), T = this.stack[this.stack.length - 1];
    T.title = b;
  }
  function g() {
    this.data.inReference = void 0;
  }
  function se() {
    this.data.referenceType = "collapsed";
  }
  function _e(b) {
    const T = this.resume(), R = this.stack[this.stack.length - 1];
    R.label = T, R.identifier = fe(this.sliceSerialize(b)).toLowerCase(), this.data.referenceType = "full";
  }
  function X(b) {
    this.data.characterReferenceType = b.type;
  }
  function je(b) {
    const T = this.sliceSerialize(b), R = this.data.characterReferenceType;
    let O;
    R ? (O = yi(T, R === "characterReferenceMarkerNumeric" ? 10 : 16), this.data.characterReferenceType = void 0) : O = bn(T);
    const ee = this.stack[this.stack.length - 1];
    ee.value += O;
  }
  function xe(b) {
    const T = this.stack.pop();
    T.position.end = be(b.end);
  }
  function ze(b) {
    I.call(this, b);
    const T = this.stack[this.stack.length - 1];
    T.url = this.sliceSerialize(b);
  }
  function Le(b) {
    I.call(this, b);
    const T = this.stack[this.stack.length - 1];
    T.url = "mailto:" + this.sliceSerialize(b);
  }
  function Tt() {
    return {
      type: "blockquote",
      children: [],
      position: void 0
    };
  }
  function Rn() {
    return {
      type: "code",
      lang: null,
      meta: null,
      value: "",
      position: void 0
    };
  }
  function dl() {
    return {
      type: "inlineCode",
      value: "",
      position: void 0
    };
  }
  function gl() {
    return {
      type: "definition",
      identifier: "",
      label: null,
      title: null,
      url: "",
      position: void 0
    };
  }
  function yl() {
    return {
      type: "emphasis",
      children: [],
      position: void 0
    };
  }
  function Fn() {
    return {
      type: "heading",
      // @ts-expect-error `depth` will be set later.
      depth: 0,
      children: [],
      position: void 0
    };
  }
  function On() {
    return {
      type: "break",
      position: void 0
    };
  }
  function Mn() {
    return {
      type: "html",
      value: "",
      position: void 0
    };
  }
  function kl() {
    return {
      type: "image",
      title: null,
      url: "",
      alt: null,
      position: void 0
    };
  }
  function Nn() {
    return {
      type: "link",
      title: null,
      url: "",
      children: [],
      position: void 0
    };
  }
  function Bn(b) {
    return {
      type: "list",
      ordered: b.type === "listOrdered",
      start: null,
      spread: b._spread,
      children: [],
      position: void 0
    };
  }
  function xl(b) {
    return {
      type: "listItem",
      spread: b._spread,
      checked: null,
      children: [],
      position: void 0
    };
  }
  function bl() {
    return {
      type: "paragraph",
      children: [],
      position: void 0
    };
  }
  function wl() {
    return {
      type: "strong",
      children: [],
      position: void 0
    };
  }
  function Sl() {
    return {
      type: "text",
      value: "",
      position: void 0
    };
  }
  function Cl() {
    return {
      type: "thematicBreak",
      position: void 0
    };
  }
}
function be(e) {
  return {
    line: e.line,
    column: e.column,
    offset: e.offset
  };
}
function zi(e, t) {
  let n = -1;
  for (; ++n < t.length; ) {
    const r = t[n];
    Array.isArray(r) ? zi(e, r) : Ma(e, r);
  }
}
function Ma(e, t) {
  let n;
  for (n in t)
    if (_i.call(t, n))
      switch (n) {
        case "canContainEols": {
          const r = t[n];
          r && e[n].push(...r);
          break;
        }
        case "transforms": {
          const r = t[n];
          r && e[n].push(...r);
          break;
        }
        case "afterExit":
        case "beforeEnter": {
          const r = t[n];
          r && e[n].push(r);
          break;
        }
        case "enter":
        case "exit": {
          const r = t[n];
          r && Object.assign(e[n], r);
          break;
        }
      }
}
function sr(e, t) {
  throw e ? new Error("Cannot close `" + e.type + "` (" + Ye({
    start: e.start,
    end: e.end
  }) + "): a different token (`" + t.type + "`, " + Ye({
    start: t.start,
    end: t.end
  }) + ") is open") : new Error("Cannot close document, a token (`" + t.type + "`, " + Ye({
    start: t.start,
    end: t.end
  }) + ") is still open");
}
function Na(e) {
  const t = this;
  t.parser = n;
  function n(r) {
    return Fa(r, {
      ...t.data("settings"),
      ...e,
      // Note: these options are not in the readme.
      // The goal is for them to be set by plugins on `data` instead of being
      // passed by users.
      extensions: t.data("micromarkExtensions") || [],
      mdastExtensions: t.data("fromMarkdownExtensions") || []
    });
  }
}
function Ba(e, t) {
  const n = {
    type: "element",
    tagName: "blockquote",
    properties: {},
    children: e.wrap(e.all(t), !0)
  };
  return e.patch(t, n), e.applyData(t, n);
}
function ja(e, t) {
  const n = { type: "element", tagName: "br", properties: {}, children: [] };
  return e.patch(t, n), [e.applyData(t, n), { type: "text", value: `
` }];
}
function Ha(e, t) {
  const n = t.value ? t.value + `
` : "", r = {}, i = t.lang ? t.lang.split(/\s+/) : [];
  i.length > 0 && (r.className = ["language-" + i[0]]);
  let o = {
    type: "element",
    tagName: "code",
    properties: r,
    children: [{ type: "text", value: n }]
  };
  return t.meta && (o.data = { meta: t.meta }), e.patch(t, o), o = e.applyData(t, o), o = { type: "element", tagName: "pre", properties: {}, children: [o] }, e.patch(t, o), o;
}
function $a(e, t) {
  const n = {
    type: "element",
    tagName: "del",
    properties: {},
    children: e.all(t)
  };
  return e.patch(t, n), e.applyData(t, n);
}
function qa(e, t) {
  const n = {
    type: "element",
    tagName: "em",
    properties: {},
    children: e.all(t)
  };
  return e.patch(t, n), e.applyData(t, n);
}
function Ua(e, t) {
  const n = typeof e.options.clobberPrefix == "string" ? e.options.clobberPrefix : "user-content-", r = String(t.identifier).toUpperCase(), i = Be(r.toLowerCase()), o = e.footnoteOrder.indexOf(r);
  let l, u = e.footnoteCounts.get(r);
  u === void 0 ? (u = 0, e.footnoteOrder.push(r), l = e.footnoteOrder.length) : l = o + 1, u += 1, e.footnoteCounts.set(r, u);
  const a = {
    type: "element",
    tagName: "a",
    properties: {
      href: "#" + n + "fn-" + i,
      id: n + "fnref-" + i + (u > 1 ? "-" + u : ""),
      dataFootnoteRef: !0,
      ariaDescribedBy: ["footnote-label"]
    },
    children: [{ type: "text", value: String(l) }]
  };
  e.patch(t, a);
  const s = {
    type: "element",
    tagName: "sup",
    properties: {},
    children: [a]
  };
  return e.patch(t, s), e.applyData(t, s);
}
function Va(e, t) {
  const n = {
    type: "element",
    tagName: "h" + t.depth,
    properties: {},
    children: e.all(t)
  };
  return e.patch(t, n), e.applyData(t, n);
}
function Wa(e, t) {
  if (e.options.allowDangerousHtml) {
    const n = { type: "raw", value: t.value };
    return e.patch(t, n), e.applyData(t, n);
  }
}
function Li(e, t) {
  const n = t.referenceType;
  let r = "]";
  if (n === "collapsed" ? r += "[]" : n === "full" && (r += "[" + (t.label || t.identifier) + "]"), t.type === "imageReference")
    return [{ type: "text", value: "![" + t.alt + r }];
  const i = e.all(t), o = i[0];
  o && o.type === "text" ? o.value = "[" + o.value : i.unshift({ type: "text", value: "[" });
  const l = i[i.length - 1];
  return l && l.type === "text" ? l.value += r : i.push({ type: "text", value: r }), i;
}
function Ya(e, t) {
  const n = String(t.identifier).toUpperCase(), r = e.definitionById.get(n);
  if (!r)
    return Li(e, t);
  const i = { src: Be(r.url || "") };
  t.alt !== null && t.alt !== void 0 && (i.alt = t.alt), r.title !== null && r.title !== void 0 && (i.title = r.title);
  const o = { type: "element", tagName: "img", properties: i, children: [] };
  return e.patch(t, o), e.applyData(t, o);
}
function Qa(e, t) {
  const n = { src: Be(t.url) };
  t.alt !== null && t.alt !== void 0 && (n.alt = t.alt), t.title !== null && t.title !== void 0 && (n.title = t.title);
  const r = { type: "element", tagName: "img", properties: n, children: [] };
  return e.patch(t, r), e.applyData(t, r);
}
function Xa(e, t) {
  const n = { type: "text", value: t.value.replace(/\r?\n|\r/g, " ") };
  e.patch(t, n);
  const r = {
    type: "element",
    tagName: "code",
    properties: {},
    children: [n]
  };
  return e.patch(t, r), e.applyData(t, r);
}
function Ga(e, t) {
  const n = String(t.identifier).toUpperCase(), r = e.definitionById.get(n);
  if (!r)
    return Li(e, t);
  const i = { href: Be(r.url || "") };
  r.title !== null && r.title !== void 0 && (i.title = r.title);
  const o = {
    type: "element",
    tagName: "a",
    properties: i,
    children: e.all(t)
  };
  return e.patch(t, o), e.applyData(t, o);
}
function Ka(e, t) {
  const n = { href: Be(t.url) };
  t.title !== null && t.title !== void 0 && (n.title = t.title);
  const r = {
    type: "element",
    tagName: "a",
    properties: n,
    children: e.all(t)
  };
  return e.patch(t, r), e.applyData(t, r);
}
function Ja(e, t, n) {
  const r = e.all(t), i = n ? Za(n) : Di(t), o = {}, l = [];
  if (typeof t.checked == "boolean") {
    const c = r[0];
    let f;
    c && c.type === "element" && c.tagName === "p" ? f = c : (f = { type: "element", tagName: "p", properties: {}, children: [] }, r.unshift(f)), f.children.length > 0 && f.children.unshift({ type: "text", value: " " }), f.children.unshift({
      type: "element",
      tagName: "input",
      properties: { type: "checkbox", checked: t.checked, disabled: !0 },
      children: []
    }), o.className = ["task-list-item"];
  }
  let u = -1;
  for (; ++u < r.length; ) {
    const c = r[u];
    (i || u !== 0 || c.type !== "element" || c.tagName !== "p") && l.push({ type: "text", value: `
` }), c.type === "element" && c.tagName === "p" && !i ? l.push(...c.children) : l.push(c);
  }
  const a = r[r.length - 1];
  a && (i || a.type !== "element" || a.tagName !== "p") && l.push({ type: "text", value: `
` });
  const s = { type: "element", tagName: "li", properties: o, children: l };
  return e.patch(t, s), e.applyData(t, s);
}
function Za(e) {
  let t = !1;
  if (e.type === "list") {
    t = e.spread || !1;
    const { children: n } = e;
    let r = -1;
    for (; !t && ++r < n.length; )
      t = Di(n[r]);
  }
  return t;
}
function Di(e) {
  const { spread: t } = e;
  return t ?? e.children.length > 1;
}
function es(e, t) {
  const n = {}, r = e.all(t);
  let i = -1;
  for (typeof t.start == "number" && t.start !== 1 && (n.start = t.start); ++i < r.length; ) {
    const l = r[i];
    if (l.type === "element" && l.tagName === "li" && l.properties && Array.isArray(l.properties.className) && l.properties.className.includes("task-list-item")) {
      n.className = ["contains-task-list"];
      break;
    }
  }
  const o = {
    type: "element",
    tagName: t.ordered ? "ol" : "ul",
    properties: n,
    children: e.wrap(r, !0)
  };
  return e.patch(t, o), e.applyData(t, o);
}
function ts(e, t) {
  const n = {
    type: "element",
    tagName: "p",
    properties: {},
    children: e.all(t)
  };
  return e.patch(t, n), e.applyData(t, n);
}
function ns(e, t) {
  const n = { type: "root", children: e.wrap(e.all(t)) };
  return e.patch(t, n), e.applyData(t, n);
}
function rs(e, t) {
  const n = {
    type: "element",
    tagName: "strong",
    properties: {},
    children: e.all(t)
  };
  return e.patch(t, n), e.applyData(t, n);
}
function is(e, t) {
  const n = e.all(t), r = n.shift(), i = [];
  if (r) {
    const l = {
      type: "element",
      tagName: "thead",
      properties: {},
      children: e.wrap([r], !0)
    };
    e.patch(t.children[0], l), i.push(l);
  }
  if (n.length > 0) {
    const l = {
      type: "element",
      tagName: "tbody",
      properties: {},
      children: e.wrap(n, !0)
    }, u = gn(t.children[1]), a = ai(t.children[t.children.length - 1]);
    u && a && (l.position = { start: u, end: a }), i.push(l);
  }
  const o = {
    type: "element",
    tagName: "table",
    properties: {},
    children: e.wrap(i, !0)
  };
  return e.patch(t, o), e.applyData(t, o);
}
function ls(e, t, n) {
  const r = n ? n.children : void 0, o = (r ? r.indexOf(t) : 1) === 0 ? "th" : "td", l = n && n.type === "table" ? n.align : void 0, u = l ? l.length : t.children.length;
  let a = -1;
  const s = [];
  for (; ++a < u; ) {
    const f = t.children[a], h = {}, p = l ? l[a] : void 0;
    p && (h.align = p);
    let m = { type: "element", tagName: o, properties: h, children: [] };
    f && (m.children = e.all(f), e.patch(f, m), m = e.applyData(f, m)), s.push(m);
  }
  const c = {
    type: "element",
    tagName: "tr",
    properties: {},
    children: e.wrap(s, !0)
  };
  return e.patch(t, c), e.applyData(t, c);
}
function os(e, t) {
  const n = {
    type: "element",
    tagName: "td",
    // Assume body cell.
    properties: {},
    children: e.all(t)
  };
  return e.patch(t, n), e.applyData(t, n);
}
const cr = 9, fr = 32;
function us(e) {
  const t = String(e), n = /\r?\n|\r/g;
  let r = n.exec(t), i = 0;
  const o = [];
  for (; r; )
    o.push(
      pr(t.slice(i, r.index), i > 0, !0),
      r[0]
    ), i = r.index + r[0].length, r = n.exec(t);
  return o.push(pr(t.slice(i), i > 0, !1)), o.join("");
}
function pr(e, t, n) {
  let r = 0, i = e.length;
  if (t) {
    let o = e.codePointAt(r);
    for (; o === cr || o === fr; )
      r++, o = e.codePointAt(r);
  }
  if (n) {
    let o = e.codePointAt(i - 1);
    for (; o === cr || o === fr; )
      i--, o = e.codePointAt(i - 1);
  }
  return i > r ? e.slice(r, i) : "";
}
function as(e, t) {
  const n = { type: "text", value: us(String(t.value)) };
  return e.patch(t, n), e.applyData(t, n);
}
function ss(e, t) {
  const n = {
    type: "element",
    tagName: "hr",
    properties: {},
    children: []
  };
  return e.patch(t, n), e.applyData(t, n);
}
const cs = {
  blockquote: Ba,
  break: ja,
  code: Ha,
  delete: $a,
  emphasis: qa,
  footnoteReference: Ua,
  heading: Va,
  html: Wa,
  imageReference: Ya,
  image: Qa,
  inlineCode: Xa,
  linkReference: Ga,
  link: Ka,
  listItem: Ja,
  list: es,
  paragraph: ts,
  // @ts-expect-error: root is different, but hard to type.
  root: ns,
  strong: rs,
  table: is,
  tableCell: os,
  tableRow: ls,
  text: as,
  thematicBreak: ss,
  toml: lt,
  yaml: lt,
  definition: lt,
  footnoteDefinition: lt
};
function lt() {
}
const Ri = -1, bt = 0, Xe = 1, mt = 2, Sn = 3, Cn = 4, En = 5, An = 6, Fi = 7, Oi = 8, { defineProperty: fs } = Object, Mi = typeof self == "object" ? self : globalThis, hr = (e, t) => {
  switch (e) {
    case "Function":
    case "SharedWorker":
    case "Worker":
    case "eval":
    case "setInterval":
    case "setTimeout":
      throw new TypeError("unable to deserialize " + e);
  }
  return new Mi[e](t);
}, ps = (e, t) => {
  const n = (i, o) => (e.set(o, i), i), r = (i) => {
    if (e.has(i))
      return e.get(i);
    const [o, l] = t[i];
    switch (o) {
      case bt:
      case Ri:
        return n(l, i);
      case Xe: {
        const u = n([], i);
        for (const a of l)
          u.push(r(a));
        return u;
      }
      case mt: {
        const u = n({}, i);
        for (const [a, s] of l) {
          const c = r(a), f = r(s);
          c === "__proto__" ? fs(u, c, {
            value: f,
            configurable: !0,
            enumerable: !0,
            writable: !0
          }) : u[c] = f;
        }
        return u;
      }
      case Sn:
        return n(new Date(l), i);
      case Cn: {
        const { source: u, flags: a } = l;
        return n(new RegExp(u, a), i);
      }
      case En: {
        const u = n(/* @__PURE__ */ new Map(), i);
        for (const [a, s] of l)
          u.set(r(a), r(s));
        return u;
      }
      case An: {
        const u = n(/* @__PURE__ */ new Set(), i);
        for (const a of l)
          u.add(r(a));
        return u;
      }
      case Fi: {
        const { name: u, message: a } = l;
        return n(
          typeof Mi[u] == "function" ? hr(u, a) : new Error(a),
          i
        );
      }
      case Oi:
        return n(BigInt(l), i);
      case "BigInt":
        return n(Object(BigInt(l)), i);
      case "ArrayBuffer":
        return n(new Uint8Array(l).buffer, l);
      case "DataView": {
        const { buffer: u } = new Uint8Array(l);
        return n(new DataView(u), l);
      }
      case "-0":
        return -0;
    }
    return n(hr(o, l), i);
  };
  return r;
}, mr = (e) => ps(/* @__PURE__ */ new Map(), e)(0), Te = "", { toString: hs } = {}, { keys: ms, is: ds } = Object, We = (e) => {
  const t = typeof e;
  if (t !== "object" || !e)
    return [bt, t];
  const n = hs.call(e).slice(8, -1);
  switch (n) {
    case "Array":
      return [Xe, Te];
    case "Object":
      return [mt, Te];
    case "Date":
      return [Sn, Te];
    case "RegExp":
      return [Cn, Te];
    case "Map":
      return [En, Te];
    case "Set":
      return [An, Te];
    case "DataView":
      return [Xe, n];
  }
  return n.includes("Array") ? [Xe, n] : e instanceof Error ? [Fi, e.name || "Error"] : [mt, n];
}, ot = ([e, t]) => e === bt && (t === "function" || t === "symbol"), gs = (e, t, n, r) => {
  const i = (l, u) => {
    const a = r.push(l) - 1;
    return n.set(u, a), a;
  }, o = (l) => {
    if (n.has(l))
      return n.get(l);
    let [u, a] = We(l);
    switch (u) {
      case bt: {
        let c = l;
        switch (a) {
          case "bigint":
            u = Oi, c = l.toString();
            break;
          case "number":
            if (!l && ds(l, -0))
              return r.push(["-0"]) - 1;
            break;
          case "function":
          case "symbol":
            if (e)
              throw new TypeError("unable to serialize " + a);
            c = null;
            break;
          case "undefined":
            return i([Ri], l);
        }
        return i([u, c], l);
      }
      case Xe: {
        if (a) {
          let h = l;
          return a === "DataView" ? h = new Uint8Array(l.buffer) : a === "ArrayBuffer" && (h = new Uint8Array(l)), i([a, [...h]], l);
        }
        const c = [], f = i([u, c], l);
        for (const h of l)
          c.push(o(h));
        return f;
      }
      case mt: {
        if (a)
          switch (a) {
            case "BigInt":
              return i([a, l.toString()], l);
            case "Boolean":
            case "Number":
            case "String":
              return i([a, l.valueOf()], l);
          }
        if (t && "toJSON" in l)
          return o(l.toJSON());
        const c = [], f = i([u, c], l);
        for (const h of ms(l))
          (e || !ot(We(l[h]))) && c.push([o(h), o(l[h])]);
        return f;
      }
      case Sn:
        return i([u, isNaN(l.getTime()) ? Te : l.toISOString()], l);
      case Cn: {
        const { source: c, flags: f } = l;
        return i([u, { source: c, flags: f }], l);
      }
      case En: {
        const c = [], f = i([u, c], l);
        for (const [h, p] of l)
          (e || !(ot(We(h)) || ot(We(p)))) && c.push([o(h), o(p)]);
        return f;
      }
      case An: {
        const c = [], f = i([u, c], l);
        for (const h of l)
          (e || !ot(We(h))) && c.push(o(h));
        return f;
      }
    }
    const { message: s } = l;
    return i([u, { name: a, message: s }], l);
  };
  return o;
}, dr = (e, { json: t, lossy: n } = {}) => {
  const r = [];
  return gs(!(t || n), !!t, /* @__PURE__ */ new Map(), r)(e), r;
}, Je = typeof structuredClone == "function" ? (
  /* c8 ignore start */
  (e, t) => t && ("json" in t || "lossy" in t) ? mr(dr(e, t)) : structuredClone(e)
) : (e, t) => mr(dr(e, t));
function ys(e, t) {
  const n = [{ type: "text", value: "↩" }];
  return t > 1 && n.push({
    type: "element",
    tagName: "sup",
    properties: {},
    children: [{ type: "text", value: String(t) }]
  }), n;
}
function ks(e, t) {
  return "Back to reference " + (e + 1) + (t > 1 ? "-" + t : "");
}
function xs(e) {
  const t = typeof e.options.clobberPrefix == "string" ? e.options.clobberPrefix : "user-content-", n = e.options.footnoteBackContent || ys, r = e.options.footnoteBackLabel || ks, i = e.options.footnoteLabel || "Footnotes", o = e.options.footnoteLabelTagName || "h2", l = e.options.footnoteLabelProperties || {
    className: ["sr-only"]
  }, u = [], a = [];
  let s = -1;
  for (; ++s < e.footnoteOrder.length; ) {
    const c = e.footnoteById.get(
      e.footnoteOrder[s]
    );
    c && (u[s] = e.all(c));
  }
  for (s = -1; ++s < e.footnoteOrder.length; ) {
    const c = e.footnoteById.get(
      e.footnoteOrder[s]
    );
    if (!c)
      continue;
    const f = u[s], h = String(c.identifier).toUpperCase(), p = Be(h.toLowerCase());
    let m = 0;
    const k = [], C = e.footnoteCounts.get(h);
    for (; C !== void 0 && ++m <= C; ) {
      k.length > 0 && k.push({ type: "text", value: " " });
      let w = typeof n == "string" ? n : n(s, m);
      typeof w == "string" && (w = { type: "text", value: w }), k.push({
        type: "element",
        tagName: "a",
        properties: {
          href: "#" + t + "fnref-" + p + (m > 1 ? "-" + m : ""),
          dataFootnoteBackref: "",
          ariaLabel: typeof r == "string" ? r : r(s, m),
          className: ["data-footnote-backref"]
        },
        children: Array.isArray(w) ? w : [w]
      });
    }
    const y = f[f.length - 1];
    if (y && y.type === "element" && y.tagName === "p") {
      const w = y.children[y.children.length - 1];
      w && w.type === "text" ? w.value += " " : y.children.push({ type: "text", value: " " }), y.children.push(...k);
    } else
      f.push(...k);
    const A = {
      type: "element",
      tagName: "li",
      properties: { id: t + "fn-" + p },
      children: e.wrap(f, !0)
    };
    e.patch(c, A), a.push(A);
  }
  if (a.length !== 0)
    return {
      type: "element",
      tagName: "section",
      properties: { dataFootnotes: !0, className: ["footnotes"] },
      children: [
        {
          type: "element",
          tagName: o,
          properties: {
            ...Je(l),
            id: "footnote-label"
          },
          children: [{ type: "text", value: i }]
        },
        { type: "text", value: `
` },
        {
          type: "element",
          tagName: "ol",
          properties: {},
          children: e.wrap(a, !0)
        },
        { type: "text", value: `
` }
      ]
    };
}
const wt = (
  // Note: overloads in JSDoc can’t yet use different `@template`s.
  /**
   * @type {(
   *   (<Condition extends string>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & {type: Condition}) &
   *   (<Condition extends Props>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & Condition) &
   *   (<Condition extends TestFunction>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & Predicate<Condition, Node>) &
   *   ((test?: null | undefined) => (node?: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node) &
   *   ((test?: Test) => Check)
   * )}
   */
  /**
   * @param {Test} [test]
   * @returns {Check}
   */
  function(e) {
    if (e == null)
      return Cs;
    if (typeof e == "function")
      return St(e);
    if (typeof e == "object")
      return Array.isArray(e) ? bs(e) : (
        // Cast because `ReadonlyArray` goes into the above but `isArray`
        // narrows to `Array`.
        ws(
          /** @type {Props} */
          e
        )
      );
    if (typeof e == "string")
      return Ss(e);
    throw new Error("Expected function, string, or object as test");
  }
);
function bs(e) {
  const t = [];
  let n = -1;
  for (; ++n < e.length; )
    t[n] = wt(e[n]);
  return St(r);
  function r(...i) {
    let o = -1;
    for (; ++o < t.length; )
      if (t[o].apply(this, i)) return !0;
    return !1;
  }
}
function ws(e) {
  const t = (
    /** @type {Record<string, unknown>} */
    e
  );
  return St(n);
  function n(r) {
    const i = (
      /** @type {Record<string, unknown>} */
      /** @type {unknown} */
      r
    );
    let o;
    for (o in e)
      if (i[o] !== t[o]) return !1;
    return !0;
  }
}
function Ss(e) {
  return St(t);
  function t(n) {
    return n && n.type === e;
  }
}
function St(e) {
  return t;
  function t(n, r, i) {
    return !!(Es(n) && e.call(
      this,
      n,
      typeof r == "number" ? r : void 0,
      i || void 0
    ));
  }
}
function Cs() {
  return !0;
}
function Es(e) {
  return e !== null && typeof e == "object" && "type" in e;
}
const Ni = [], As = !0, Ge = !1, en = "skip";
function tn(e, t, n, r) {
  if (!e || typeof e != "object")
    throw new Error("Unexpected value `" + e + "` for `tree`, expected node");
  let i = !0, o, l, u, a;
  if (typeof n == "function" || n && typeof n == "object" ? (o = /** @type {Test} */
  t, l = n, r && (i = !1)) : (l = /** @type {Visitors | Visitor} */
  t, n && (i = !1)), typeof l == "function")
    u = l;
  else if (l && typeof l == "object") {
    if (!(l.enter === null || l.enter === void 0)) if (typeof l.enter == "function")
      u = l.enter;
    else
      throw new Error(
        "Unexpected value `" + l.enter + "` for `visitors.enter`, expected optional visitor"
      );
    if (typeof l.exit == "function")
      a = l.exit;
    else
      throw new Error(
        "Unexpected value `" + l.exit + "` for `visitors.exit`, expected visitor (pass a visitor directly if you only want an enter visitor)"
      );
  } else
    throw new Error(
      "Unexpected value `" + l + "` for `enter` or `visitors`, expected visitor or object with visitors"
    );
  const s = wt(o), c = i ? 1 : -1;
  f(e, void 0, [])();
  function f(h, p, m) {
    const k = (
      /** @type {Record<string, unknown>} */
      h && typeof h == "object" ? h : {}
    );
    if (typeof k.type == "string") {
      const y = (
        // `hast`
        typeof k.tagName == "string" ? k.tagName : (
          // `xast`
          typeof k.name == "string" ? k.name : void 0
        )
      );
      Object.defineProperty(C, "name", {
        value: "node (" + (h.type + (y ? "<" + y + ">" : "")) + ")"
      });
    }
    return C;
    function C() {
      const y = !o || s(h, p, m[m.length - 1] || void 0);
      let A = Ni;
      if (u && y && (A = gr(u(h, m, p)), A[0] === Ge))
        return A;
      if ("children" in h && h.children) {
        const w = (
          /** @type {UnistParent} */
          h
        );
        if (w.children && A[0] !== en) {
          let v = (i ? -1 : w.children.length) + c;
          const F = [...m, w];
          for (; v > -1 && v < w.children.length; ) {
            const S = w.children[v], z = f(S, v, F)();
            if (z[0] === Ge)
              return z;
            v = typeof z[1] == "number" ? z[1] : v + c;
          }
        }
      }
      if (a && y) {
        const w = gr(a(h, m, p));
        if (w[0] === en)
          throw new Error(
            "Unexpected value `" + w[0] + "` from `exit`, expected `CONTINUE`, `EXIT`, index, or nothing"
          );
        if (w[0] === Ge || typeof w[1] == "number")
          return w;
      }
      return A;
    }
  }
}
function gr(e) {
  return Array.isArray(e) ? e : typeof e == "number" ? [As, e] : e == null ? Ni : [e];
}
function Ct(e, t, n, r) {
  let i, o, l;
  o = /** @type {Visitor | Visitors} */
  t, l = n, typeof o == "function" ? tn(e, i, nn(o), l) : tn(e, i, Ts(o), l);
}
function Ts(e) {
  return !e || typeof e != "object" ? e : {
    enter: typeof e.enter == "function" ? nn(e.enter) : e.enter,
    exit: typeof e.exit == "function" ? nn(e.exit) : e.exit
  };
}
function nn(e) {
  return t;
  function t(n, r, i) {
    return e(n, i, r[r.length - 1]);
  }
}
const rn = {}.hasOwnProperty, Is = {};
function vs(e, t) {
  const n = t || Is, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map(), l = { ...cs, ...n.handlers }, u = {
    all: s,
    applyData: _s,
    definitionById: r,
    footnoteById: i,
    footnoteCounts: o,
    footnoteOrder: [],
    handlers: l,
    one: a,
    options: n,
    patch: Ps,
    wrap: Ls
  };
  return Ct(e, function(c) {
    if (c.type === "definition" || c.type === "footnoteDefinition") {
      const f = String(c.identifier).toUpperCase();
      c.type === "definition" ? r.has(f) || r.set(f, c) : i.has(f) || i.set(f, c);
    }
  }), u;
  function a(c, f) {
    const { type: h } = c, p = u.handlers[h];
    if (rn.call(u.handlers, h) && p)
      return p(u, c, f);
    if (u.options.passThrough && u.options.passThrough.includes(h)) {
      if ("children" in c) {
        const { children: k, ...C } = c;
        return { ...Je(C), children: u.all(c) };
      }
      return Je(c);
    }
    return (u.options.unknownHandler || zs)(u, c, f);
  }
  function s(c) {
    const f = [];
    if ("children" in c) {
      const h = c.children;
      let p = -1;
      for (; ++p < h.length; ) {
        const m = u.one(h[p], c);
        if (m) {
          if (p && h[p - 1].type === "break" && (!Array.isArray(m) && m.type === "text" && (m.value = yr(m.value)), !Array.isArray(m) && m.type === "element")) {
            const k = m.children[0];
            k && k.type === "text" && (k.value = yr(k.value));
          }
          Array.isArray(m) ? f.push(...m) : f.push(m);
        }
      }
    }
    return f;
  }
}
function Ps(e, t) {
  e.position && (t.position = ci(e));
}
function _s(e, t) {
  let n = t;
  if (e && e.data) {
    const { hChildren: r, hName: i, hProperties: o } = e.data;
    if (typeof i == "string")
      if (n.type === "element")
        n.tagName = i;
      else {
        const l = "children" in n ? n.children : [n];
        n = { type: "element", tagName: i, properties: {}, children: l };
      }
    n.type === "element" && o && Object.assign(n.properties, Je(o)), "children" in n && n.children && r !== null && r !== void 0 && (n.children = r);
  }
  return n;
}
function zs(e, t) {
  const n = t.data || {}, r = "value" in t && !(rn.call(n, "hProperties") || rn.call(n, "hChildren")) ? { type: "text", value: t.value } : {
    type: "element",
    tagName: "div",
    properties: {},
    children: e.all(t)
  };
  return e.patch(t, r), e.applyData(t, r);
}
function Ls(e, t) {
  const n = [];
  let r = -1;
  for (t && n.push({ type: "text", value: `
` }); ++r < e.length; )
    r && n.push({ type: "text", value: `
` }), n.push(e[r]);
  return t && e.length > 0 && n.push({ type: "text", value: `
` }), n;
}
function yr(e) {
  let t = 0, n = e.charCodeAt(t);
  for (; n === 9 || n === 32; )
    t++, n = e.charCodeAt(t);
  return e.slice(t);
}
function kr(e, t) {
  const n = vs(e, t), r = n.one(e, void 0), i = xs(n), o = Array.isArray(r) ? { type: "root", children: r } : r || { type: "root", children: [] };
  return i && o.children.push({ type: "text", value: `
` }, i), o;
}
function Ds(e, t) {
  return e && "run" in e ? async function(n, r) {
    const i = (
      /** @type {HastRoot} */
      kr(n, { file: r, ...t })
    );
    await e.run(i, r);
  } : function(n, r) {
    return (
      /** @type {HastRoot} */
      kr(n, { file: r, ...e || t })
    );
  };
}
function xr(e) {
  if (e)
    throw e;
}
var ft = Object.prototype.hasOwnProperty, Bi = Object.prototype.toString, br = Object.defineProperty, wr = Object.getOwnPropertyDescriptor, Sr = function(t) {
  return typeof Array.isArray == "function" ? Array.isArray(t) : Bi.call(t) === "[object Array]";
}, Cr = function(t) {
  if (!t || Bi.call(t) !== "[object Object]")
    return !1;
  var n = ft.call(t, "constructor"), r = t.constructor && t.constructor.prototype && ft.call(t.constructor.prototype, "isPrototypeOf");
  if (t.constructor && !n && !r)
    return !1;
  var i;
  for (i in t)
    ;
  return typeof i > "u" || ft.call(t, i);
}, Er = function(t, n) {
  br && n.name === "__proto__" ? br(t, n.name, {
    enumerable: !0,
    configurable: !0,
    value: n.newValue,
    writable: !0
  }) : t[n.name] = n.newValue;
}, Ar = function(t, n) {
  if (n === "__proto__")
    if (ft.call(t, n)) {
      if (wr)
        return wr(t, n).value;
    } else return;
  return t[n];
}, Rs = function e() {
  var t, n, r, i, o, l, u = arguments[0], a = 1, s = arguments.length, c = !1;
  for (typeof u == "boolean" && (c = u, u = arguments[1] || {}, a = 2), (u == null || typeof u != "object" && typeof u != "function") && (u = {}); a < s; ++a)
    if (t = arguments[a], t != null)
      for (n in t)
        r = Ar(u, n), i = Ar(t, n), u !== i && (c && i && (Cr(i) || (o = Sr(i))) ? (o ? (o = !1, l = r && Sr(r) ? r : []) : l = r && Cr(r) ? r : {}, Er(u, { name: n, newValue: e(c, l, i) })) : typeof i < "u" && Er(u, { name: n, newValue: i }));
  return u;
};
const Rt = /* @__PURE__ */ qr(Rs);
function ln(e) {
  if (typeof e != "object" || e === null)
    return !1;
  const t = Object.getPrototypeOf(e);
  return (t === null || t === Object.prototype || Object.getPrototypeOf(t) === null) && !(Symbol.toStringTag in e) && !(Symbol.iterator in e);
}
function Fs() {
  const e = [], t = { run: n, use: r };
  return t;
  function n(...i) {
    let o = -1;
    const l = i.pop();
    if (typeof l != "function")
      throw new TypeError("Expected function as last argument, not " + l);
    u(null, ...i);
    function u(a, ...s) {
      const c = e[++o];
      let f = -1;
      if (a) {
        l(a);
        return;
      }
      for (; ++f < i.length; )
        (s[f] === null || s[f] === void 0) && (s[f] = i[f]);
      i = s, c ? Os(c, u)(...s) : l(null, ...s);
    }
  }
  function r(i) {
    if (typeof i != "function")
      throw new TypeError(
        "Expected `middelware` to be a function, not " + i
      );
    return e.push(i), t;
  }
}
function Os(e, t) {
  let n;
  return r;
  function r(...l) {
    const u = e.length > l.length;
    let a;
    u && l.push(i);
    try {
      a = e.apply(this, l);
    } catch (s) {
      const c = (
        /** @type {Error} */
        s
      );
      if (u && n)
        throw c;
      return i(c);
    }
    u || (a && a.then && typeof a.then == "function" ? a.then(o, i) : a instanceof Error ? i(a) : o(a));
  }
  function i(l, ...u) {
    n || (n = !0, t(l, ...u));
  }
  function o(l) {
    i(null, l);
  }
}
const he = { basename: Ms, dirname: Ns, extname: Bs, join: js, sep: "/" };
function Ms(e, t) {
  if (t !== void 0 && typeof t != "string")
    throw new TypeError('"ext" argument must be a string');
  nt(e);
  let n = 0, r = -1, i = e.length, o;
  if (t === void 0 || t.length === 0 || t.length > e.length) {
    for (; i--; )
      if (e.codePointAt(i) === 47) {
        if (o) {
          n = i + 1;
          break;
        }
      } else r < 0 && (o = !0, r = i + 1);
    return r < 0 ? "" : e.slice(n, r);
  }
  if (t === e)
    return "";
  let l = -1, u = t.length - 1;
  for (; i--; )
    if (e.codePointAt(i) === 47) {
      if (o) {
        n = i + 1;
        break;
      }
    } else
      l < 0 && (o = !0, l = i + 1), u > -1 && (e.codePointAt(i) === t.codePointAt(u--) ? u < 0 && (r = i) : (u = -1, r = l));
  return n === r ? r = l : r < 0 && (r = e.length), e.slice(n, r);
}
function Ns(e) {
  if (nt(e), e.length === 0)
    return ".";
  let t = -1, n = e.length, r;
  for (; --n; )
    if (e.codePointAt(n) === 47) {
      if (r) {
        t = n;
        break;
      }
    } else r || (r = !0);
  return t < 0 ? e.codePointAt(0) === 47 ? "/" : "." : t === 1 && e.codePointAt(0) === 47 ? "//" : e.slice(0, t);
}
function Bs(e) {
  nt(e);
  let t = e.length, n = -1, r = 0, i = -1, o = 0, l;
  for (; t--; ) {
    const u = e.codePointAt(t);
    if (u === 47) {
      if (l) {
        r = t + 1;
        break;
      }
      continue;
    }
    n < 0 && (l = !0, n = t + 1), u === 46 ? i < 0 ? i = t : o !== 1 && (o = 1) : i > -1 && (o = -1);
  }
  return i < 0 || n < 0 || // We saw a non-dot character immediately before the dot.
  o === 0 || // The (right-most) trimmed path component is exactly `..`.
  o === 1 && i === n - 1 && i === r + 1 ? "" : e.slice(i, n);
}
function js(...e) {
  let t = -1, n;
  for (; ++t < e.length; )
    nt(e[t]), e[t] && (n = n === void 0 ? e[t] : n + "/" + e[t]);
  return n === void 0 ? "." : Hs(n);
}
function Hs(e) {
  nt(e);
  const t = e.codePointAt(0) === 47;
  let n = $s(e, !t);
  return n.length === 0 && !t && (n = "."), n.length > 0 && e.codePointAt(e.length - 1) === 47 && (n += "/"), t ? "/" + n : n;
}
function $s(e, t) {
  let n = "", r = 0, i = -1, o = 0, l = -1, u, a;
  for (; ++l <= e.length; ) {
    if (l < e.length)
      u = e.codePointAt(l);
    else {
      if (u === 47)
        break;
      u = 47;
    }
    if (u === 47) {
      if (!(i === l - 1 || o === 1)) if (i !== l - 1 && o === 2) {
        if (n.length < 2 || r !== 2 || n.codePointAt(n.length - 1) !== 46 || n.codePointAt(n.length - 2) !== 46) {
          if (n.length > 2) {
            if (a = n.lastIndexOf("/"), a !== n.length - 1) {
              a < 0 ? (n = "", r = 0) : (n = n.slice(0, a), r = n.length - 1 - n.lastIndexOf("/")), i = l, o = 0;
              continue;
            }
          } else if (n.length > 0) {
            n = "", r = 0, i = l, o = 0;
            continue;
          }
        }
        t && (n = n.length > 0 ? n + "/.." : "..", r = 2);
      } else
        n.length > 0 ? n += "/" + e.slice(i + 1, l) : n = e.slice(i + 1, l), r = l - i - 1;
      i = l, o = 0;
    } else u === 46 && o > -1 ? o++ : o = -1;
  }
  return n;
}
function nt(e) {
  if (typeof e != "string")
    throw new TypeError(
      "Path must be a string. Received " + JSON.stringify(e)
    );
}
const qs = { cwd: Us };
function Us() {
  return "/";
}
function on(e) {
  return !!(e !== null && typeof e == "object" && "href" in e && e.href && "protocol" in e && e.protocol && // @ts-expect-error: indexing is fine.
  e.auth === void 0);
}
function Vs(e) {
  if (typeof e == "string")
    e = new URL(e);
  else if (!on(e)) {
    const t = new TypeError(
      'The "path" argument must be of type string or an instance of URL. Received `' + e + "`"
    );
    throw t.code = "ERR_INVALID_ARG_TYPE", t;
  }
  if (e.protocol !== "file:") {
    const t = new TypeError("The URL must be of scheme file");
    throw t.code = "ERR_INVALID_URL_SCHEME", t;
  }
  return Ws(e);
}
function Ws(e) {
  if (e.hostname !== "") {
    const r = new TypeError(
      'File URL host must be "localhost" or empty on darwin'
    );
    throw r.code = "ERR_INVALID_FILE_URL_HOST", r;
  }
  const t = e.pathname;
  let n = -1;
  for (; ++n < t.length; )
    if (t.codePointAt(n) === 37 && t.codePointAt(n + 1) === 50) {
      const r = t.codePointAt(n + 2);
      if (r === 70 || r === 102) {
        const i = new TypeError(
          "File URL path must not include encoded / characters"
        );
        throw i.code = "ERR_INVALID_FILE_URL_PATH", i;
      }
    }
  return decodeURIComponent(t);
}
const Ft = (
  /** @type {const} */
  [
    "history",
    "path",
    "basename",
    "stem",
    "extname",
    "dirname"
  ]
);
class ji {
  /**
   * Create a new virtual file.
   *
   * `options` is treated as:
   *
   * *   `string` or `Uint8Array` — `{value: options}`
   * *   `URL` — `{path: options}`
   * *   `VFile` — shallow copies its data over to the new file
   * *   `object` — all fields are shallow copied over to the new file
   *
   * Path related fields are set in the following order (least specific to
   * most specific): `history`, `path`, `basename`, `stem`, `extname`,
   * `dirname`.
   *
   * You cannot set `dirname` or `extname` without setting either `history`,
   * `path`, `basename`, or `stem` too.
   *
   * @param {Compatible | null | undefined} [value]
   *   File value.
   * @returns
   *   New instance.
   */
  constructor(t) {
    let n;
    t ? on(t) ? n = { path: t } : typeof t == "string" || Ys(t) ? n = { value: t } : n = t : n = {}, this.cwd = "cwd" in n ? "" : qs.cwd(), this.data = {}, this.history = [], this.messages = [], this.value, this.map, this.result, this.stored;
    let r = -1;
    for (; ++r < Ft.length; ) {
      const o = Ft[r];
      o in n && n[o] !== void 0 && n[o] !== null && (this[o] = o === "history" ? [...n[o]] : n[o]);
    }
    let i;
    for (i in n)
      Ft.includes(i) || (this[i] = n[i]);
  }
  /**
   * Get the basename (including extname) (example: `'index.min.js'`).
   *
   * @returns {string | undefined}
   *   Basename.
   */
  get basename() {
    return typeof this.path == "string" ? he.basename(this.path) : void 0;
  }
  /**
   * Set basename (including extname) (`'index.min.js'`).
   *
   * Cannot contain path separators (`'/'` on unix, macOS, and browsers, `'\'`
   * on windows).
   * Cannot be nullified (use `file.path = file.dirname` instead).
   *
   * @param {string} basename
   *   Basename.
   * @returns {undefined}
   *   Nothing.
   */
  set basename(t) {
    Mt(t, "basename"), Ot(t, "basename"), this.path = he.join(this.dirname || "", t);
  }
  /**
   * Get the parent path (example: `'~'`).
   *
   * @returns {string | undefined}
   *   Dirname.
   */
  get dirname() {
    return typeof this.path == "string" ? he.dirname(this.path) : void 0;
  }
  /**
   * Set the parent path (example: `'~'`).
   *
   * Cannot be set if there’s no `path` yet.
   *
   * @param {string | undefined} dirname
   *   Dirname.
   * @returns {undefined}
   *   Nothing.
   */
  set dirname(t) {
    Tr(this.basename, "dirname"), this.path = he.join(t || "", this.basename);
  }
  /**
   * Get the extname (including dot) (example: `'.js'`).
   *
   * @returns {string | undefined}
   *   Extname.
   */
  get extname() {
    return typeof this.path == "string" ? he.extname(this.path) : void 0;
  }
  /**
   * Set the extname (including dot) (example: `'.js'`).
   *
   * Cannot contain path separators (`'/'` on unix, macOS, and browsers, `'\'`
   * on windows).
   * Cannot be set if there’s no `path` yet.
   *
   * @param {string | undefined} extname
   *   Extname.
   * @returns {undefined}
   *   Nothing.
   */
  set extname(t) {
    if (Ot(t, "extname"), Tr(this.dirname, "extname"), t) {
      if (t.codePointAt(0) !== 46)
        throw new Error("`extname` must start with `.`");
      if (t.includes(".", 1))
        throw new Error("`extname` cannot contain multiple dots");
    }
    this.path = he.join(this.dirname, this.stem + (t || ""));
  }
  /**
   * Get the full path (example: `'~/index.min.js'`).
   *
   * @returns {string}
   *   Path.
   */
  get path() {
    return this.history[this.history.length - 1];
  }
  /**
   * Set the full path (example: `'~/index.min.js'`).
   *
   * Cannot be nullified.
   * You can set a file URL (a `URL` object with a `file:` protocol) which will
   * be turned into a path with `url.fileURLToPath`.
   *
   * @param {URL | string} path
   *   Path.
   * @returns {undefined}
   *   Nothing.
   */
  set path(t) {
    on(t) && (t = Vs(t)), Mt(t, "path"), this.path !== t && this.history.push(t);
  }
  /**
   * Get the stem (basename w/o extname) (example: `'index.min'`).
   *
   * @returns {string | undefined}
   *   Stem.
   */
  get stem() {
    return typeof this.path == "string" ? he.basename(this.path, this.extname) : void 0;
  }
  /**
   * Set the stem (basename w/o extname) (example: `'index.min'`).
   *
   * Cannot contain path separators (`'/'` on unix, macOS, and browsers, `'\'`
   * on windows).
   * Cannot be nullified (use `file.path = file.dirname` instead).
   *
   * @param {string} stem
   *   Stem.
   * @returns {undefined}
   *   Nothing.
   */
  set stem(t) {
    Mt(t, "stem"), Ot(t, "stem"), this.path = he.join(this.dirname || "", t + (this.extname || ""));
  }
  // Normal prototypal methods.
  /**
   * Create a fatal message for `reason` associated with the file.
   *
   * The `fatal` field of the message is set to `true` (error; file not usable)
   * and the `file` field is set to the current file path.
   * The message is added to the `messages` field on `file`.
   *
   * > 🪦 **Note**: also has obsolete signatures.
   *
   * @overload
   * @param {string} reason
   * @param {MessageOptions | null | undefined} [options]
   * @returns {never}
   *
   * @overload
   * @param {string} reason
   * @param {Node | NodeLike | null | undefined} parent
   * @param {string | null | undefined} [origin]
   * @returns {never}
   *
   * @overload
   * @param {string} reason
   * @param {Point | Position | null | undefined} place
   * @param {string | null | undefined} [origin]
   * @returns {never}
   *
   * @overload
   * @param {string} reason
   * @param {string | null | undefined} [origin]
   * @returns {never}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {Node | NodeLike | null | undefined} parent
   * @param {string | null | undefined} [origin]
   * @returns {never}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {Point | Position | null | undefined} place
   * @param {string | null | undefined} [origin]
   * @returns {never}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {string | null | undefined} [origin]
   * @returns {never}
   *
   * @param {Error | VFileMessage | string} causeOrReason
   *   Reason for message, should use markdown.
   * @param {Node | NodeLike | MessageOptions | Point | Position | string | null | undefined} [optionsOrParentOrPlace]
   *   Configuration (optional).
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (example:
   *   `'my-package:my-rule'` or `'my-rule'`).
   * @returns {never}
   *   Never.
   * @throws {VFileMessage}
   *   Message.
   */
  fail(t, n, r) {
    const i = this.message(t, n, r);
    throw i.fatal = !0, i;
  }
  /**
   * Create an info message for `reason` associated with the file.
   *
   * The `fatal` field of the message is set to `undefined` (info; change
   * likely not needed) and the `file` field is set to the current file path.
   * The message is added to the `messages` field on `file`.
   *
   * > 🪦 **Note**: also has obsolete signatures.
   *
   * @overload
   * @param {string} reason
   * @param {MessageOptions | null | undefined} [options]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {string} reason
   * @param {Node | NodeLike | null | undefined} parent
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {string} reason
   * @param {Point | Position | null | undefined} place
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {string} reason
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {Node | NodeLike | null | undefined} parent
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {Point | Position | null | undefined} place
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @param {Error | VFileMessage | string} causeOrReason
   *   Reason for message, should use markdown.
   * @param {Node | NodeLike | MessageOptions | Point | Position | string | null | undefined} [optionsOrParentOrPlace]
   *   Configuration (optional).
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (example:
   *   `'my-package:my-rule'` or `'my-rule'`).
   * @returns {VFileMessage}
   *   Message.
   */
  info(t, n, r) {
    const i = this.message(t, n, r);
    return i.fatal = void 0, i;
  }
  /**
   * Create a message for `reason` associated with the file.
   *
   * The `fatal` field of the message is set to `false` (warning; change may be
   * needed) and the `file` field is set to the current file path.
   * The message is added to the `messages` field on `file`.
   *
   * > 🪦 **Note**: also has obsolete signatures.
   *
   * @overload
   * @param {string} reason
   * @param {MessageOptions | null | undefined} [options]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {string} reason
   * @param {Node | NodeLike | null | undefined} parent
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {string} reason
   * @param {Point | Position | null | undefined} place
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {string} reason
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {Node | NodeLike | null | undefined} parent
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {Point | Position | null | undefined} place
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @overload
   * @param {Error | VFileMessage} cause
   * @param {string | null | undefined} [origin]
   * @returns {VFileMessage}
   *
   * @param {Error | VFileMessage | string} causeOrReason
   *   Reason for message, should use markdown.
   * @param {Node | NodeLike | MessageOptions | Point | Position | string | null | undefined} [optionsOrParentOrPlace]
   *   Configuration (optional).
   * @param {string | null | undefined} [origin]
   *   Place in code where the message originates (example:
   *   `'my-package:my-rule'` or `'my-rule'`).
   * @returns {VFileMessage}
   *   Message.
   */
  message(t, n, r) {
    const i = new yt(
      // @ts-expect-error: the overloads are fine.
      t,
      n,
      r
    );
    return this.path && (i.name = this.path + ":" + i.name, i.file = this.path), i.fatal = !1, this.messages.push(i), i;
  }
  /**
   * Serialize the file.
   *
   * > **Note**: which encodings are supported depends on the engine.
   * > For info on Node.js, see:
   * > <https://nodejs.org/api/util.html#whatwg-supported-encodings>.
   *
   * @param {string | null | undefined} [encoding='utf8']
   *   Character encoding to understand `value` as when it’s a `Uint8Array`
   *   (default: `'utf-8'`).
   * @returns {string}
   *   Serialized file.
   */
  toString(t) {
    return this.value === void 0 ? "" : typeof this.value == "string" ? this.value : new TextDecoder(t || void 0).decode(this.value);
  }
}
function Ot(e, t) {
  if (e && e.includes(he.sep))
    throw new Error(
      "`" + t + "` cannot be a path: did not expect `" + he.sep + "`"
    );
}
function Mt(e, t) {
  if (!e)
    throw new Error("`" + t + "` cannot be empty");
}
function Tr(e, t) {
  if (!e)
    throw new Error("Setting `" + t + "` requires `path` to be set too");
}
function Ys(e) {
  return !!(e && typeof e == "object" && "byteLength" in e && "byteOffset" in e);
}
const Qs = (
  /**
   * @type {new <Parameters extends Array<unknown>, Result>(property: string | symbol) => (...parameters: Parameters) => Result}
   */
  /** @type {unknown} */
  /**
   * @this {Function}
   * @param {string | symbol} property
   * @returns {(...parameters: Array<unknown>) => unknown}
   */
  function(e) {
    const r = (
      /** @type {Record<string | symbol, Function>} */
      // Prototypes do exist.
      // type-coverage:ignore-next-line
      this.constructor.prototype
    ), i = r[e], o = function() {
      return i.apply(o, arguments);
    };
    return Object.setPrototypeOf(o, r), o;
  }
), Xs = {}.hasOwnProperty;
class Tn extends Qs {
  /**
   * Create a processor.
   */
  constructor() {
    super("copy"), this.Compiler = void 0, this.Parser = void 0, this.attachers = [], this.compiler = void 0, this.freezeIndex = -1, this.frozen = void 0, this.namespace = {}, this.parser = void 0, this.transformers = Fs();
  }
  /**
   * Copy a processor.
   *
   * @deprecated
   *   This is a private internal method and should not be used.
   * @returns {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>}
   *   New *unfrozen* processor ({@linkcode Processor}) that is
   *   configured to work the same as its ancestor.
   *   When the descendant processor is configured in the future it does not
   *   affect the ancestral processor.
   */
  copy() {
    const t = (
      /** @type {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>} */
      new Tn()
    );
    let n = -1;
    for (; ++n < this.attachers.length; ) {
      const r = this.attachers[n];
      t.use(...r);
    }
    return t.data(Rt(!0, {}, this.namespace)), t;
  }
  /**
   * Configure the processor with info available to all plugins.
   * Information is stored in an object.
   *
   * Typically, options can be given to a specific plugin, but sometimes it
   * makes sense to have information shared with several plugins.
   * For example, a list of HTML elements that are self-closing, which is
   * needed during all phases.
   *
   * > **Note**: setting information cannot occur on *frozen* processors.
   * > Call the processor first to create a new unfrozen processor.
   *
   * > **Note**: to register custom data in TypeScript, augment the
   * > {@linkcode Data} interface.
   *
   * @example
   *   This example show how to get and set info:
   *
   *   ```js
   *   import {unified} from 'unified'
   *
   *   const processor = unified().data('alpha', 'bravo')
   *
   *   processor.data('alpha') // => 'bravo'
   *
   *   processor.data() // => {alpha: 'bravo'}
   *
   *   processor.data({charlie: 'delta'})
   *
   *   processor.data() // => {charlie: 'delta'}
   *   ```
   *
   * @template {keyof Data} Key
   *
   * @overload
   * @returns {Data}
   *
   * @overload
   * @param {Data} dataset
   * @returns {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>}
   *
   * @overload
   * @param {Key} key
   * @returns {Data[Key]}
   *
   * @overload
   * @param {Key} key
   * @param {Data[Key]} value
   * @returns {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>}
   *
   * @param {Data | Key} [key]
   *   Key to get or set, or entire dataset to set, or nothing to get the
   *   entire dataset (optional).
   * @param {Data[Key]} [value]
   *   Value to set (optional).
   * @returns {unknown}
   *   The current processor when setting, the value at `key` when getting, or
   *   the entire dataset when getting without key.
   */
  data(t, n) {
    return typeof t == "string" ? arguments.length === 2 ? (jt("data", this.frozen), this.namespace[t] = n, this) : Xs.call(this.namespace, t) && this.namespace[t] || void 0 : t ? (jt("data", this.frozen), this.namespace = t, this) : this.namespace;
  }
  /**
   * Freeze a processor.
   *
   * Frozen processors are meant to be extended and not to be configured
   * directly.
   *
   * When a processor is frozen it cannot be unfrozen.
   * New processors working the same way can be created by calling the
   * processor.
   *
   * It’s possible to freeze processors explicitly by calling `.freeze()`.
   * Processors freeze automatically when `.parse()`, `.run()`, `.runSync()`,
   * `.stringify()`, `.process()`, or `.processSync()` are called.
   *
   * @returns {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>}
   *   The current processor.
   */
  freeze() {
    if (this.frozen)
      return this;
    const t = (
      /** @type {Processor} */
      /** @type {unknown} */
      this
    );
    for (; ++this.freezeIndex < this.attachers.length; ) {
      const [n, ...r] = this.attachers[this.freezeIndex];
      if (r[0] === !1)
        continue;
      r[0] === !0 && (r[0] = void 0);
      const i = n.call(t, ...r);
      typeof i == "function" && this.transformers.use(i);
    }
    return this.frozen = !0, this.freezeIndex = Number.POSITIVE_INFINITY, this;
  }
  /**
   * Parse text to a syntax tree.
   *
   * > **Note**: `parse` freezes the processor if not already *frozen*.
   *
   * > **Note**: `parse` performs the parse phase, not the run phase or other
   * > phases.
   *
   * @param {Compatible | undefined} [file]
   *   file to parse (optional); typically `string` or `VFile`; any value
   *   accepted as `x` in `new VFile(x)`.
   * @returns {ParseTree extends undefined ? Node : ParseTree}
   *   Syntax tree representing `file`.
   */
  parse(t) {
    this.freeze();
    const n = ut(t), r = this.parser || this.Parser;
    return Nt("parse", r), r(String(n), n);
  }
  /**
   * Process the given file as configured on the processor.
   *
   * > **Note**: `process` freezes the processor if not already *frozen*.
   *
   * > **Note**: `process` performs the parse, run, and stringify phases.
   *
   * @overload
   * @param {Compatible | undefined} file
   * @param {ProcessCallback<VFileWithOutput<CompileResult>>} done
   * @returns {undefined}
   *
   * @overload
   * @param {Compatible | undefined} [file]
   * @returns {Promise<VFileWithOutput<CompileResult>>}
   *
   * @param {Compatible | undefined} [file]
   *   File (optional); typically `string` or `VFile`]; any value accepted as
   *   `x` in `new VFile(x)`.
   * @param {ProcessCallback<VFileWithOutput<CompileResult>> | undefined} [done]
   *   Callback (optional).
   * @returns {Promise<VFile> | undefined}
   *   Nothing if `done` is given.
   *   Otherwise a promise, rejected with a fatal error or resolved with the
   *   processed file.
   *
   *   The parsed, transformed, and compiled value is available at
   *   `file.value` (see note).
   *
   *   > **Note**: unified typically compiles by serializing: most
   *   > compilers return `string` (or `Uint8Array`).
   *   > Some compilers, such as the one configured with
   *   > [`rehype-react`][rehype-react], return other values (in this case, a
   *   > React tree).
   *   > If you’re using a compiler that doesn’t serialize, expect different
   *   > result values.
   *   >
   *   > To register custom results in TypeScript, add them to
   *   > {@linkcode CompileResultMap}.
   *
   *   [rehype-react]: https://github.com/rehypejs/rehype-react
   */
  process(t, n) {
    const r = this;
    return this.freeze(), Nt("process", this.parser || this.Parser), Bt("process", this.compiler || this.Compiler), n ? i(void 0, n) : new Promise(i);
    function i(o, l) {
      const u = ut(t), a = (
        /** @type {HeadTree extends undefined ? Node : HeadTree} */
        /** @type {unknown} */
        r.parse(u)
      );
      r.run(a, u, function(c, f, h) {
        if (c || !f || !h)
          return s(c);
        const p = (
          /** @type {CompileTree extends undefined ? Node : CompileTree} */
          /** @type {unknown} */
          f
        ), m = r.stringify(p, h);
        Js(m) ? h.value = m : h.result = m, s(
          c,
          /** @type {VFileWithOutput<CompileResult>} */
          h
        );
      });
      function s(c, f) {
        c || !f ? l(c) : o ? o(f) : n(void 0, f);
      }
    }
  }
  /**
   * Process the given file as configured on the processor.
   *
   * An error is thrown if asynchronous transforms are configured.
   *
   * > **Note**: `processSync` freezes the processor if not already *frozen*.
   *
   * > **Note**: `processSync` performs the parse, run, and stringify phases.
   *
   * @param {Compatible | undefined} [file]
   *   File (optional); typically `string` or `VFile`; any value accepted as
   *   `x` in `new VFile(x)`.
   * @returns {VFileWithOutput<CompileResult>}
   *   The processed file.
   *
   *   The parsed, transformed, and compiled value is available at
   *   `file.value` (see note).
   *
   *   > **Note**: unified typically compiles by serializing: most
   *   > compilers return `string` (or `Uint8Array`).
   *   > Some compilers, such as the one configured with
   *   > [`rehype-react`][rehype-react], return other values (in this case, a
   *   > React tree).
   *   > If you’re using a compiler that doesn’t serialize, expect different
   *   > result values.
   *   >
   *   > To register custom results in TypeScript, add them to
   *   > {@linkcode CompileResultMap}.
   *
   *   [rehype-react]: https://github.com/rehypejs/rehype-react
   */
  processSync(t) {
    let n = !1, r;
    return this.freeze(), Nt("processSync", this.parser || this.Parser), Bt("processSync", this.compiler || this.Compiler), this.process(t, i), vr("processSync", "process", n), r;
    function i(o, l) {
      n = !0, xr(o), r = l;
    }
  }
  /**
   * Run *transformers* on a syntax tree.
   *
   * > **Note**: `run` freezes the processor if not already *frozen*.
   *
   * > **Note**: `run` performs the run phase, not other phases.
   *
   * @overload
   * @param {HeadTree extends undefined ? Node : HeadTree} tree
   * @param {RunCallback<TailTree extends undefined ? Node : TailTree>} done
   * @returns {undefined}
   *
   * @overload
   * @param {HeadTree extends undefined ? Node : HeadTree} tree
   * @param {Compatible | undefined} file
   * @param {RunCallback<TailTree extends undefined ? Node : TailTree>} done
   * @returns {undefined}
   *
   * @overload
   * @param {HeadTree extends undefined ? Node : HeadTree} tree
   * @param {Compatible | undefined} [file]
   * @returns {Promise<TailTree extends undefined ? Node : TailTree>}
   *
   * @param {HeadTree extends undefined ? Node : HeadTree} tree
   *   Tree to transform and inspect.
   * @param {(
   *   RunCallback<TailTree extends undefined ? Node : TailTree> |
   *   Compatible
   * )} [file]
   *   File associated with `node` (optional); any value accepted as `x` in
   *   `new VFile(x)`.
   * @param {RunCallback<TailTree extends undefined ? Node : TailTree>} [done]
   *   Callback (optional).
   * @returns {Promise<TailTree extends undefined ? Node : TailTree> | undefined}
   *   Nothing if `done` is given.
   *   Otherwise, a promise rejected with a fatal error or resolved with the
   *   transformed tree.
   */
  run(t, n, r) {
    Ir(t), this.freeze();
    const i = this.transformers;
    return !r && typeof n == "function" && (r = n, n = void 0), r ? o(void 0, r) : new Promise(o);
    function o(l, u) {
      const a = ut(n);
      i.run(t, a, s);
      function s(c, f, h) {
        const p = (
          /** @type {TailTree extends undefined ? Node : TailTree} */
          f || t
        );
        c ? u(c) : l ? l(p) : r(void 0, p, h);
      }
    }
  }
  /**
   * Run *transformers* on a syntax tree.
   *
   * An error is thrown if asynchronous transforms are configured.
   *
   * > **Note**: `runSync` freezes the processor if not already *frozen*.
   *
   * > **Note**: `runSync` performs the run phase, not other phases.
   *
   * @param {HeadTree extends undefined ? Node : HeadTree} tree
   *   Tree to transform and inspect.
   * @param {Compatible | undefined} [file]
   *   File associated with `node` (optional); any value accepted as `x` in
   *   `new VFile(x)`.
   * @returns {TailTree extends undefined ? Node : TailTree}
   *   Transformed tree.
   */
  runSync(t, n) {
    let r = !1, i;
    return this.run(t, n, o), vr("runSync", "run", r), i;
    function o(l, u) {
      xr(l), i = u, r = !0;
    }
  }
  /**
   * Compile a syntax tree.
   *
   * > **Note**: `stringify` freezes the processor if not already *frozen*.
   *
   * > **Note**: `stringify` performs the stringify phase, not the run phase
   * > or other phases.
   *
   * @param {CompileTree extends undefined ? Node : CompileTree} tree
   *   Tree to compile.
   * @param {Compatible | undefined} [file]
   *   File associated with `node` (optional); any value accepted as `x` in
   *   `new VFile(x)`.
   * @returns {CompileResult extends undefined ? Value : CompileResult}
   *   Textual representation of the tree (see note).
   *
   *   > **Note**: unified typically compiles by serializing: most compilers
   *   > return `string` (or `Uint8Array`).
   *   > Some compilers, such as the one configured with
   *   > [`rehype-react`][rehype-react], return other values (in this case, a
   *   > React tree).
   *   > If you’re using a compiler that doesn’t serialize, expect different
   *   > result values.
   *   >
   *   > To register custom results in TypeScript, add them to
   *   > {@linkcode CompileResultMap}.
   *
   *   [rehype-react]: https://github.com/rehypejs/rehype-react
   */
  stringify(t, n) {
    this.freeze();
    const r = ut(n), i = this.compiler || this.Compiler;
    return Bt("stringify", i), Ir(t), i(t, r);
  }
  /**
   * Configure the processor to use a plugin, a list of usable values, or a
   * preset.
   *
   * If the processor is already using a plugin, the previous plugin
   * configuration is changed based on the options that are passed in.
   * In other words, the plugin is not added a second time.
   *
   * > **Note**: `use` cannot be called on *frozen* processors.
   * > Call the processor first to create a new unfrozen processor.
   *
   * @example
   *   There are many ways to pass plugins to `.use()`.
   *   This example gives an overview:
   *
   *   ```js
   *   import {unified} from 'unified'
   *
   *   unified()
   *     // Plugin with options:
   *     .use(pluginA, {x: true, y: true})
   *     // Passing the same plugin again merges configuration (to `{x: true, y: false, z: true}`):
   *     .use(pluginA, {y: false, z: true})
   *     // Plugins:
   *     .use([pluginB, pluginC])
   *     // Two plugins, the second with options:
   *     .use([pluginD, [pluginE, {}]])
   *     // Preset with plugins and settings:
   *     .use({plugins: [pluginF, [pluginG, {}]], settings: {position: false}})
   *     // Settings only:
   *     .use({settings: {position: false}})
   *   ```
   *
   * @template {Array<unknown>} [Parameters=[]]
   * @template {Node | string | undefined} [Input=undefined]
   * @template [Output=Input]
   *
   * @overload
   * @param {Preset | null | undefined} [preset]
   * @returns {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>}
   *
   * @overload
   * @param {PluggableList} list
   * @returns {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>}
   *
   * @overload
   * @param {Plugin<Parameters, Input, Output>} plugin
   * @param {...(Parameters | [boolean])} parameters
   * @returns {UsePlugin<ParseTree, HeadTree, TailTree, CompileTree, CompileResult, Input, Output>}
   *
   * @param {PluggableList | Plugin | Preset | null | undefined} value
   *   Usable value.
   * @param {...unknown} parameters
   *   Parameters, when a plugin is given as a usable value.
   * @returns {Processor<ParseTree, HeadTree, TailTree, CompileTree, CompileResult>}
   *   Current processor.
   */
  use(t, ...n) {
    const r = this.attachers, i = this.namespace;
    if (jt("use", this.frozen), t != null) if (typeof t == "function")
      a(t, n);
    else if (typeof t == "object")
      Array.isArray(t) ? u(t) : l(t);
    else
      throw new TypeError("Expected usable value, not `" + t + "`");
    return this;
    function o(s) {
      if (typeof s == "function")
        a(s, []);
      else if (typeof s == "object")
        if (Array.isArray(s)) {
          const [c, ...f] = (
            /** @type {PluginTuple<Array<unknown>>} */
            s
          );
          a(c, f);
        } else
          l(s);
      else
        throw new TypeError("Expected usable value, not `" + s + "`");
    }
    function l(s) {
      if (!("plugins" in s) && !("settings" in s))
        throw new Error(
          "Expected usable value but received an empty preset, which is probably a mistake: presets typically come with `plugins` and sometimes with `settings`, but this has neither"
        );
      u(s.plugins), s.settings && (i.settings = Rt(!0, i.settings, s.settings));
    }
    function u(s) {
      let c = -1;
      if (s != null) if (Array.isArray(s))
        for (; ++c < s.length; ) {
          const f = s[c];
          o(f);
        }
      else
        throw new TypeError("Expected a list of plugins, not `" + s + "`");
    }
    function a(s, c) {
      let f = -1, h = -1;
      for (; ++f < r.length; )
        if (r[f][0] === s) {
          h = f;
          break;
        }
      if (h === -1)
        r.push([s, ...c]);
      else if (c.length > 0) {
        let [p, ...m] = c;
        const k = r[h][1];
        ln(k) && ln(p) && (p = Rt(!0, k, p)), r[h] = [s, p, ...m];
      }
    }
  }
}
const Gs = new Tn().freeze();
function Nt(e, t) {
  if (typeof t != "function")
    throw new TypeError("Cannot `" + e + "` without `parser`");
}
function Bt(e, t) {
  if (typeof t != "function")
    throw new TypeError("Cannot `" + e + "` without `compiler`");
}
function jt(e, t) {
  if (t)
    throw new Error(
      "Cannot call `" + e + "` on a frozen processor.\nCreate a new processor first, by calling it: use `processor()` instead of `processor`."
    );
}
function Ir(e) {
  if (!ln(e) || typeof e.type != "string")
    throw new TypeError("Expected node, got `" + e + "`");
}
function vr(e, t, n) {
  if (!n)
    throw new Error(
      "`" + e + "` finished async. Use `" + t + "` instead"
    );
}
function ut(e) {
  return Ks(e) ? e : new ji(e);
}
function Ks(e) {
  return !!(e && typeof e == "object" && "message" in e && "messages" in e);
}
function Js(e) {
  return typeof e == "string" || Zs(e);
}
function Zs(e) {
  return !!(e && typeof e == "object" && "byteLength" in e && "byteOffset" in e);
}
const ec = "https://github.com/remarkjs/react-markdown/blob/main/changelog.md", Pr = [], _r = { allowDangerousHtml: !0 }, tc = /^(https?|ircs?|mailto|xmpp)$/i, nc = [
  { from: "astPlugins", id: "remove-buggy-html-in-markdown-parser" },
  { from: "allowDangerousHtml", id: "remove-buggy-html-in-markdown-parser" },
  {
    from: "allowNode",
    id: "replace-allownode-allowedtypes-and-disallowedtypes",
    to: "allowElement"
  },
  {
    from: "allowedTypes",
    id: "replace-allownode-allowedtypes-and-disallowedtypes",
    to: "allowedElements"
  },
  { from: "className", id: "remove-classname" },
  {
    from: "disallowedTypes",
    id: "replace-allownode-allowedtypes-and-disallowedtypes",
    to: "disallowedElements"
  },
  { from: "escapeHtml", id: "remove-buggy-html-in-markdown-parser" },
  { from: "includeElementIndex", id: "#remove-includeelementindex" },
  {
    from: "includeNodeIndex",
    id: "change-includenodeindex-to-includeelementindex"
  },
  { from: "linkTarget", id: "remove-linktarget" },
  { from: "plugins", id: "change-plugins-to-remarkplugins", to: "remarkPlugins" },
  { from: "rawSourcePos", id: "#remove-rawsourcepos" },
  { from: "renderers", id: "change-renderers-to-components", to: "components" },
  { from: "source", id: "change-source-to-children", to: "children" },
  { from: "sourcePos", id: "#remove-sourcepos" },
  { from: "transformImageUri", id: "#add-urltransform", to: "urlTransform" },
  { from: "transformLinkUri", id: "#add-urltransform", to: "urlTransform" }
];
function jp(e) {
  const t = rc(e), n = ic(e);
  return lc(t.runSync(t.parse(n), n), e);
}
function rc(e) {
  const t = e.rehypePlugins || Pr, n = e.remarkPlugins || Pr, r = e.remarkRehypeOptions ? { ...e.remarkRehypeOptions, ..._r } : _r;
  return Gs().use(Na).use(n).use(Ds, r).use(t);
}
function ic(e) {
  const t = e.children || "", n = new ji();
  return typeof t == "string" && (n.value = t), n;
}
function lc(e, t) {
  const n = t.allowedElements, r = t.allowElement, i = t.components, o = t.disallowedElements, l = t.skipHtml, u = t.unwrapDisallowed, a = t.urlTransform || oc;
  for (const c of nc)
    Object.hasOwn(t, c.from) && ("" + c.from + (c.to ? "use `" + c.to + "` instead" : "remove it") + ec + c.id, void 0);
  return Ct(e, s), Eo(e, {
    Fragment: Pt.Fragment,
    components: i,
    ignoreInvalidStyle: !0,
    jsx: Pt.jsx,
    jsxs: Pt.jsxs,
    passKeys: !0,
    passNode: !0
  });
  function s(c, f, h) {
    if (c.type === "raw" && h && typeof f == "number")
      return l ? h.children.splice(f, 1) : h.children[f] = { type: "text", value: c.value }, f;
    if (c.type === "element") {
      let p;
      for (p in zt)
        if (Object.hasOwn(zt, p) && Object.hasOwn(c.properties, p)) {
          const m = c.properties[p], k = zt[p];
          (k === null || k.includes(c.tagName)) && (c.properties[p] = a(String(m || ""), p, c));
        }
    }
    if (c.type === "element") {
      let p = n ? !n.includes(c.tagName) : o ? o.includes(c.tagName) : !1;
      if (!p && r && typeof f == "number" && (p = !r(c, f, h)), p && h && typeof f == "number")
        return u && c.children ? h.children.splice(f, 1, ...c.children) : h.children.splice(f, 1), f;
    }
  }
}
function oc(e) {
  const t = e.indexOf(":"), n = e.indexOf("?"), r = e.indexOf("#"), i = e.indexOf("/");
  return (
    // If there is no protocol, it’s relative.
    t === -1 || // If the first colon is after a `?`, `#`, or `/`, it’s not a protocol.
    i !== -1 && t > i || n !== -1 && t > n || r !== -1 && t > r || // It is a protocol, it should be allowed.
    tc.test(e.slice(0, t)) ? e : ""
  );
}
function zr(e, t) {
  const n = String(e);
  if (typeof t != "string")
    throw new TypeError("Expected character");
  let r = 0, i = n.indexOf(t);
  for (; i !== -1; )
    r++, i = n.indexOf(t, i + t.length);
  return r;
}
function uc(e) {
  if (typeof e != "string")
    throw new TypeError("Expected a string");
  return e.replace(/[|\\{}()[\]^$+*?.]/g, "\\$&").replace(/-/g, "\\x2d");
}
function ac(e, t, n) {
  const i = wt((n || {}).ignore || []), o = sc(t);
  let l = -1;
  for (; ++l < o.length; )
    tn(e, u);
  function u(s, c, f) {
    if (s.type === "text" && typeof f == "number")
      return a(s, c, f);
    if (i(s, f, c[c.length - 1])) return en;
  }
  function a(s, c, f) {
    const h = c[c.length - 1], p = o[l][0], m = o[l][1];
    let k = 0, C = !1, y = [];
    p.lastIndex = 0;
    let A = p.exec(s.value);
    for (; A; ) {
      const v = A.index, F = {
        index: A.index,
        input: A.input,
        stack: [...c, s]
      };
      let S = m(...A, F);
      if (typeof S == "string" && (S = S.length > 0 ? { type: "text", value: S } : void 0), S !== !1) {
        if (k !== v && w({ type: "text", value: s.value.slice(k, v) }), Array.isArray(S))
          for (const z of S) w(z);
        else S && w(S);
        k = v + A[0].length, C = !0;
      }
      if (S === !1 || A[0].length === 0) {
        const z = s.value.codePointAt(v) || 0;
        p.lastIndex = v + (/[uv]/.test(p.flags) && z > 65535 ? 2 : 1);
      }
      if (!p.global)
        break;
      A = p.exec(s.value);
    }
    return C ? (k < s.value.length && w({ type: "text", value: s.value.slice(k) }), h.children.splice(f, 1, ...y)) : y = [s], f + y.length;
    function w(v) {
      const F = y[y.length - 1];
      F && F.type === "text" && v.type === "text" ? F.value += v.value : y.push(v);
    }
  }
}
function sc(e) {
  if (!Array.isArray(e))
    throw new TypeError("Expected find and replace tuple or list of tuples");
  const t = [], n = !e[0] || Array.isArray(e[0]) ? (
    /** @type {FindAndReplaceList} */
    e
  ) : [
    /** @type {FindAndReplaceTuple} */
    e
  ];
  let r = -1;
  for (; ++r < n.length; ) {
    const i = n[r];
    t.push([cc(i[0]), fc(i[1])]);
  }
  return t;
}
function cc(e) {
  return typeof e == "string" ? new RegExp(uc(e), "g") : e;
}
function fc(e) {
  return typeof e == "function" ? e : function() {
    return e;
  };
}
const Ht = "phrasing", $t = ["autolink", "link", "image", "label"];
function pc() {
  return {
    transforms: [xc],
    enter: {
      literalAutolink: mc,
      literalAutolinkEmail: qt,
      literalAutolinkHttp: qt,
      literalAutolinkWww: qt
    },
    exit: {
      literalAutolink: kc,
      literalAutolinkEmail: yc,
      literalAutolinkHttp: dc,
      literalAutolinkWww: gc
    }
  };
}
function hc() {
  return {
    unsafe: [
      {
        character: "@",
        before: "[+\\-.\\w]",
        after: "[\\-.\\w]",
        inConstruct: Ht,
        notInConstruct: $t
      },
      {
        character: ".",
        before: "[Ww]{3}",
        inConstruct: Ht,
        notInConstruct: $t
      },
      {
        character: ":",
        before: "[PSps]",
        after: "\\/",
        inConstruct: Ht,
        notInConstruct: $t
      }
    ]
  };
}
function mc(e) {
  this.enter(
    { type: "link", title: null, url: "", children: [], position: void 0 },
    e
  );
}
function qt(e) {
  this.config.enter.autolinkProtocol.call(this, e);
}
function dc(e) {
  this.config.exit.autolinkProtocol.call(this, e);
}
function gc(e) {
  this.config.exit.data.call(this, e);
  const t = this.stack[this.stack.length - 1];
  t.type, t.url = "http://" + this.sliceSerialize(e);
}
function yc(e) {
  this.config.exit.autolinkEmail.call(this, e);
}
function kc(e) {
  this.exit(e);
}
function xc(e) {
  ac(
    e,
    [
      [
        /(?<![\da-z])(https?:\/\/|www(?=\.))([\w-]*\.[\w\-.]*)([^\t\n\r ]*)/gi,
        bc
      ],
      [
        /(?<![\w+\-.@])xmpp:([\w+\-.]+)@([\w-]+(?:\.[\w-]+)+)(\/(?:[\w\-/]|\.(?=[\dA-Za-z]))*)?/g,
        Cc
      ],
      [/(?<![\w+\-.@])mailto:([\w+\-.]+)@([\w-]+(?:\.[\w-]+)+)/g, Sc],
      [
        /(?<![\w+\-.]|(?:^|[^\d@A-Za-z])(?:mailto|xmpp):)([\w+\-.]+)@([\w-]+(?:\.[\w-]+)+)/g,
        wc
      ]
    ],
    { ignore: ["link", "linkReference"] }
  );
}
function bc(e, t, n, r, i) {
  if (!Tc(i))
    return !1;
  let o = "";
  if (/^w/i.test(t) && (n = t + n, t = "", o = "http://"), et(n.charCodeAt(0)) || !Ec(n))
    return !1;
  const l = Ac(n + r), u = {
    type: "link",
    title: null,
    url: o + t + l[0],
    children: [{ type: "text", value: t + l[0], position: void 0 }],
    position: void 0
  };
  return l[1] ? [u, { type: "text", value: l[1], position: void 0 }] : u;
}
function wc(e, t, n) {
  return /[\d\-_]$/.test(n) ? !1 : {
    type: "link",
    title: null,
    url: "mailto:" + t + "@" + n,
    children: [{ type: "text", value: t + "@" + n, position: void 0 }],
    position: void 0
  };
}
function Sc(e, t, n) {
  if (/[\d\-_]$/.test(n))
    return !1;
  const r = "mailto:" + t + "@" + n;
  return {
    type: "link",
    title: null,
    url: r,
    children: [{ type: "text", value: r, position: void 0 }],
    position: void 0
  };
}
function Cc(e, t, n, r, i) {
  if (/[\d\-_]$/.test(n) || r && (!/[A-Za-z]$/.test(r) || i.input.charAt(i.index + e.length) === "@"))
    return !1;
  const o = "xmpp:" + t + "@" + n + (r || "");
  return {
    type: "link",
    title: null,
    url: o,
    children: [{ type: "text", value: o, position: void 0 }],
    position: void 0
  };
}
function Ec(e) {
  const t = e.split(".");
  return !(t.length < 2 || t[t.length - 1] && (/_/.test(t[t.length - 1]) || !/[\dA-Za-z]/.test(t[t.length - 1])) || t[t.length - 2] && (/_/.test(t[t.length - 2]) || !/[\dA-Za-z]/.test(t[t.length - 2])));
}
function Ac(e) {
  let t = e.length;
  for (; t > 0; ) {
    const l = e.charCodeAt(t - 1);
    if (l === 33 || l === 34 || l === 38 || l === 39 || l === 41 || l === 44 || l === 46 || l === 58 || l === 59 || l === 60 || l === 62 || l === 63 || l === 93 || l === 125)
      t--;
    else
      break;
  }
  if (t === e.length)
    return [e, void 0];
  let n = e.slice(t);
  e = e.slice(0, t);
  let r = n.indexOf(")");
  const i = zr(e, "(");
  let o = zr(e, ")");
  for (; r !== -1 && i > o; )
    e += n.slice(0, r + 1), n = n.slice(r + 1), r = n.indexOf(")"), o++;
  return [e, n];
}
function Tc(e) {
  const t = e.input.charCodeAt(e.index - 1);
  return e.index === 0 || ve(t) || et(t);
}
Hi.peek = Fc;
function Ic() {
  this.buffer();
}
function vc(e) {
  this.enter({ type: "footnoteReference", identifier: "", label: "" }, e);
}
function Pc() {
  this.buffer();
}
function _c(e) {
  this.enter(
    { type: "footnoteDefinition", identifier: "", label: "", children: [] },
    e
  );
}
function zc(e) {
  const t = this.resume(), n = this.stack[this.stack.length - 1];
  n.type, n.identifier = fe(
    this.sliceSerialize(e)
  ).toLowerCase(), n.label = t;
}
function Lc(e) {
  this.exit(e);
}
function Dc(e) {
  const t = this.resume(), n = this.stack[this.stack.length - 1];
  n.type, n.identifier = fe(
    this.sliceSerialize(e)
  ).toLowerCase(), n.label = t;
}
function Rc(e) {
  this.exit(e);
}
function Fc() {
  return "[";
}
function Hi(e, t, n, r) {
  const i = n.createTracker(r);
  let o = i.move("[^");
  const l = n.enter("footnoteReference"), u = n.enter("reference");
  return o += i.move(
    n.safe(n.associationId(e), { after: "]", before: o })
  ), u(), l(), o += i.move("]"), o;
}
function Oc() {
  return {
    enter: {
      gfmFootnoteCallString: Ic,
      gfmFootnoteCall: vc,
      gfmFootnoteDefinitionLabelString: Pc,
      gfmFootnoteDefinition: _c
    },
    exit: {
      gfmFootnoteCallString: zc,
      gfmFootnoteCall: Lc,
      gfmFootnoteDefinitionLabelString: Dc,
      gfmFootnoteDefinition: Rc
    }
  };
}
function Mc(e) {
  let t = !1;
  return e && e.firstLineBlank && (t = !0), {
    handlers: { footnoteDefinition: n, footnoteReference: Hi },
    // This is on by default already.
    unsafe: [{ character: "[", inConstruct: ["label", "phrasing", "reference"] }]
  };
  function n(r, i, o, l) {
    const u = o.createTracker(l);
    let a = u.move("[^");
    const s = o.enter("footnoteDefinition"), c = o.enter("label");
    return a += u.move(
      o.safe(o.associationId(r), { before: a, after: "]" })
    ), c(), a += u.move("]:"), r.children && r.children.length > 0 && (u.shift(4), a += u.move(
      (t ? `
` : " ") + o.indentLines(
        o.containerFlow(r, u.current()),
        t ? $i : Nc
      )
    )), s(), a;
  }
}
function Nc(e, t, n) {
  return t === 0 ? e : $i(e, t, n);
}
function $i(e, t, n) {
  return (n ? "" : "    ") + e;
}
const Bc = [
  "autolink",
  "destinationLiteral",
  "destinationRaw",
  "reference",
  "titleQuote",
  "titleApostrophe"
];
In.attention = Uc;
In.peek = Vc;
function jc() {
  return {
    canContainEols: ["delete"],
    enter: { strikethrough: $c },
    exit: { strikethrough: qc }
  };
}
function Hc() {
  return {
    handlers: { delete: In },
    unsafe: [
      {
        character: "~",
        inConstruct: "phrasing",
        notInConstruct: Bc
      }
    ]
  };
}
function $c(e) {
  this.enter({ type: "delete", children: [], position: void 0 }, e);
}
function qc(e) {
  this.exit(e);
}
function In(e, t, n, r) {
  const i = n.createTracker(r), o = n.stack.includes("strikethrough") ? "~" : "~~", l = n.enter("strikethrough");
  let u = i.move(o);
  return u += n.containerPhrasing(e, {
    ...i.current(),
    before: u,
    after: "~"
  }), u += i.move(o), l(), u;
}
function Uc() {
  return { construct: "strikethrough", markers: ["~"], sizes: [2, 1] };
}
function Vc() {
  return "~";
}
function Wc(e) {
  return e.length;
}
function Yc(e, t) {
  const n = t || {}, r = (n.align || []).concat(), i = n.stringLength || Wc, o = [], l = [], u = [], a = [];
  let s = 0, c = -1;
  for (; ++c < e.length; ) {
    const k = [], C = [];
    let y = -1;
    for (e[c].length > s && (s = e[c].length); ++y < e[c].length; ) {
      const A = Qc(e[c][y]);
      if (n.alignDelimiters !== !1) {
        const w = i(A);
        C[y] = w, (a[y] === void 0 || w > a[y]) && (a[y] = w);
      }
      k.push(A);
    }
    l[c] = k, u[c] = C;
  }
  let f = -1;
  if (typeof r == "object" && "length" in r)
    for (; ++f < s; )
      o[f] = Lr(r[f]);
  else {
    const k = Lr(r);
    for (; ++f < s; )
      o[f] = k;
  }
  f = -1;
  const h = [], p = [];
  for (; ++f < s; ) {
    const k = o[f];
    let C = "", y = "";
    k === 99 ? (C = ":", y = ":") : k === 108 ? C = ":" : k === 114 && (y = ":");
    let A = n.alignDelimiters === !1 ? 1 : Math.max(
      1,
      a[f] - C.length - y.length
    );
    const w = C + "-".repeat(A) + y;
    n.alignDelimiters !== !1 && (A = C.length + A + y.length, A > a[f] && (a[f] = A), p[f] = A), h[f] = w;
  }
  l.splice(1, 0, h), u.splice(1, 0, p), c = -1;
  const m = [];
  for (; ++c < l.length; ) {
    const k = l[c], C = u[c], y = n.fillRows === !1 ? Math.max(1, l[c === 1 ? 0 : c].length) : s;
    f = -1;
    const A = [];
    for (; ++f < y; ) {
      const w = k[f] || "";
      let v = "", F = "";
      if (n.alignDelimiters !== !1) {
        const S = a[f] - (C[f] || 0), z = o[f];
        if (z === 114)
          v = " ".repeat(S);
        else if (z === 99) {
          const N = S / 2;
          S % 2 ? (v = " ".repeat(N + 0.5), F = " ".repeat(N - 0.5)) : (v = " ".repeat(N), F = v);
        } else
          F = " ".repeat(S);
      }
      n.delimiterStart !== !1 && !f && A.push("|"), n.padding !== !1 && // Don’t add the opening space if we’re not aligning and the cell is
      // empty: there will be a closing space.
      !(n.alignDelimiters === !1 && w === "") && (n.delimiterStart !== !1 || f) && A.push(" "), n.alignDelimiters !== !1 && A.push(v), A.push(w), n.alignDelimiters !== !1 && A.push(F), n.padding !== !1 && A.push(" "), (n.delimiterEnd !== !1 || f !== y - 1) && A.push("|");
    }
    m.push(
      n.delimiterEnd === !1 ? A.join("").replace(/ +$/, "") : A.join("")
    );
  }
  return m.join(`
`);
}
function Qc(e) {
  return e == null ? "" : String(e);
}
function Lr(e) {
  const t = typeof e == "string" ? e.codePointAt(0) : 0;
  return t === 67 || t === 99 ? 99 : t === 76 || t === 108 ? 108 : t === 82 || t === 114 ? 114 : 0;
}
const Xc = (
  /** @type {(node?: unknown) => node is Exclude<PhrasingContent, Html>} */
  wt([
    "break",
    "delete",
    "emphasis",
    // To do: next major: removed since footnotes were added to GFM.
    "footnote",
    "footnoteReference",
    "image",
    "imageReference",
    "inlineCode",
    // Enabled by `mdast-util-math`:
    "inlineMath",
    "link",
    "linkReference",
    // Enabled by `mdast-util-mdx`:
    "mdxJsxTextElement",
    // Enabled by `mdast-util-mdx`:
    "mdxTextExpression",
    "strong",
    "text",
    // Enabled by `mdast-util-directive`:
    "textDirective"
  ])
);
function Gc(e, t, n, r) {
  const i = n.enter("blockquote"), o = n.createTracker(r);
  o.move("> "), o.shift(2);
  const l = n.indentLines(
    n.containerFlow(e, o.current()),
    Kc
  );
  return i(), l;
}
function Kc(e, t, n) {
  return ">" + (n ? "" : " ") + e;
}
function Jc(e, t) {
  return Dr(e, t.inConstruct, !0) && !Dr(e, t.notInConstruct, !1);
}
function Dr(e, t, n) {
  if (typeof t == "string" && (t = [t]), !t || t.length === 0)
    return n;
  let r = -1;
  for (; ++r < t.length; )
    if (e.includes(t[r]))
      return !0;
  return !1;
}
function Rr(e, t, n, r) {
  let i = -1;
  for (; ++i < n.unsafe.length; ) {
    const o = n.unsafe[i];
    if (o.character === `
` && !o.before && !o.after && Jc(n.stack, o))
      return /[\t ]/.test(r.before) ? "" : " ";
  }
  return `\\
`;
}
function Zc(e, t) {
  const n = String(e);
  let r = n.indexOf(t), i = r, o = 0, l = 0;
  if (typeof t != "string")
    throw new TypeError("Expected substring");
  for (; r !== -1; )
    r === i ? ++o > l && (l = o) : o = 1, i = r + t.length, r = n.indexOf(t, i);
  return l;
}
function ef(e, t) {
  return !!(t.options.fences === !1 && e.value && // If there’s no info…
  !e.lang && // And there’s a non-whitespace character…
  /[^\n\r ]/.test(e.value) && // And the value doesn’t start or end in a blank…
  !/^[\t ]*(?:[\n\r]|$)|(?:^|[\n\r])[\t ]*$/.test(e.value));
}
function tf(e) {
  const t = e.options.fence || "`";
  if (t !== "`" && t !== "~")
    throw new Error(
      "Cannot serialize code with `" + t + "` for `options.fence`, expected `` ` `` or `~`"
    );
  return t;
}
function nf(e, t, n, r) {
  const i = tf(n), o = e.value || "";
  if (ef(e, n)) {
    const f = n.enter("codeIndented"), h = n.indentLines(o, rf);
    return f(), h;
  }
  const l = n.createTracker(r), u = i.repeat(Math.max(Zc(o, i) + 1, 3)), a = n.enter("codeFenced"), s = i === "`" ? "GraveAccent" : "Tilde";
  let c = l.move(u);
  if (e.lang) {
    const f = n.enter(`codeFencedLang${s}`);
    c += l.move(
      n.safe(e.lang, {
        before: c,
        after: " ",
        encode: ["`"],
        ...l.current()
      })
    ), f();
  }
  if (e.lang && e.meta) {
    const f = n.enter(`codeFencedMeta${s}`);
    c += l.move(" "), c += l.move(
      n.safe(e.meta, {
        before: c,
        after: `
`,
        encode: ["`"],
        ...l.current()
      })
    ), f();
  }
  return c += l.move(`
`), o && (c += l.move(o + `
`)), c += l.move(u), a(), c;
}
function rf(e, t, n) {
  return (n ? "" : "    ") + e;
}
function vn(e) {
  const t = e.options.quote || '"';
  if (t !== '"' && t !== "'")
    throw new Error(
      "Cannot serialize title with `" + t + "` for `options.quote`, expected `\"`, or `'`"
    );
  return t;
}
function lf(e, t, n, r) {
  const i = vn(n), o = i === '"' ? "Quote" : "Apostrophe", l = n.enter("definition");
  let u = n.enter("label");
  const a = n.createTracker(r);
  let s = a.move("[");
  return s += a.move(
    n.safe(n.associationId(e), {
      before: s,
      after: "]",
      ...a.current()
    })
  ), s += a.move("]: "), u(), // If there’s no url, or…
  !e.url || // If there are control characters, whitespace, or a leading `<`.
  /^<|[\0- \u007F]/.test(e.url) ? (u = n.enter("destinationLiteral"), s += a.move("<"), s += a.move(
    n.safe(e.url, { before: s, after: ">", ...a.current() })
  ), s += a.move(">")) : (u = n.enter("destinationRaw"), s += a.move(
    n.safe(e.url, {
      before: s,
      after: e.title ? " " : `
`,
      ...a.current()
    })
  )), u(), e.title && (u = n.enter(`title${o}`), s += a.move(" " + i), s += a.move(
    n.safe(e.title, {
      before: s,
      after: i,
      ...a.current()
    })
  ), s += a.move(i), u()), l(), s;
}
function of(e) {
  const t = e.options.emphasis || "*";
  if (t !== "*" && t !== "_")
    throw new Error(
      "Cannot serialize emphasis with `" + t + "` for `options.emphasis`, expected `*`, or `_`"
    );
  return t;
}
function dt(e) {
  const t = e.codePointAt(0);
  return t === void 0 ? "" : String.fromCodePoint(t);
}
function Oe(e) {
  const t = e.codePointAt(e.length - 2);
  return t !== void 0 && t > 65535 ? e.slice(-2) : e.slice(-1);
}
function qi(e) {
  return "&#x" + e.toString(16).toUpperCase() + ";";
}
function Fr(e, t, n) {
  const r = Se(e), i = Se(t);
  return r === void 0 ? i === void 0 ? (
    // Letter inside:
    // we have to encode *both* letters for `_` as it is looser.
    // it already forms for `*` (and GFMs `~`).
    n === "_" ? { inside: !0, outside: !0 } : { inside: !1, outside: !1 }
  ) : i === 1 ? (
    // Whitespace inside: encode both (letter, whitespace).
    { inside: !0, outside: !0 }
  ) : (
    // Punctuation inside: encode outer (letter)
    { inside: !1, outside: !0 }
  ) : r === 1 ? i === void 0 ? (
    // Letter inside: already forms.
    { inside: !1, outside: !1 }
  ) : i === 1 ? (
    // Whitespace inside: encode both (whitespace).
    { inside: !0, outside: !0 }
  ) : (
    // Punctuation inside: already forms.
    { inside: !1, outside: !1 }
  ) : i === void 0 ? (
    // Letter inside: already forms.
    { inside: !1, outside: !1 }
  ) : i === 1 ? (
    // Whitespace inside: encode inner (whitespace).
    { inside: !0, outside: !1 }
  ) : (
    // Punctuation inside: already forms.
    { inside: !1, outside: !1 }
  );
}
function uf(e) {
  if (e.charCodeAt(0) !== 60) return;
  const t = e.charCodeAt(1);
  if (t === 33) {
    const u = e.charCodeAt(2);
    return u === 45 ? 2 : u === 91 ? 5 : K(u) ? 4 : void 0;
  }
  if (t === 63) return 3;
  const n = t === 47, r = n ? 2 : 1;
  let i = r, o = e.charCodeAt(i);
  if (!K(o)) return;
  for (; o === 45 || J(o); )
    o = e.charCodeAt(++i);
  const l = e.slice(r, i).toLowerCase();
  return !n && o !== 47 && Zt.includes(l) ? 1 : Ii.includes(l) ? 6 : 7;
}
const Ui = /* @__PURE__ */ new Map([
  ["*", !1],
  ["_", !0]
]);
function af(e, t, n) {
  const r = /* @__PURE__ */ new Set();
  for (const o of e) {
    const l = n.get(o);
    if (l && o.attention && t.some((u) => u.attention === o.attention))
      for (const u of l.tokens)
        r.add(u.attention);
  }
  const i = [];
  for (const o of e)
    o.attention && r.delete(o.attention) && i.push(o.attention);
  return i.reverse(), i;
}
function Vi(e, t, n) {
  const r = [], i = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  let l = 0;
  for (; l < e.length; ) {
    if (!e[l].attention) {
      l++;
      continue;
    }
    const u = e[l].value.charAt(0), a = Ui.get(u);
    let s = l + 1;
    for (; s < e.length && e[s].attention && e[s].value.charAt(0) === u; )
      s++;
    const c = l ? e[l - 1].value : t, f = Se(c.charCodeAt(c.length - 1)), h = Se(
      (s < e.length ? e[s].value : n).charCodeAt(0)
    ), p = !h || h === 2 && !!f, m = !f || f === 2 && !!h, k = {
      tokens: e.slice(l, s),
      markers: [],
      start: 0,
      end: 0,
      // Underscores are strict, they cannot open or close inside words.
      open: a ? p && (!!f || !m) : p,
      close: a ? m && (!!h || !p) : m,
      // All builtins can split runs.
      split: a !== void 0
    };
    for (const C of k.tokens) {
      i.set(C, [...k.tokens]), o.set(C, k);
      let y = C.value.length;
      for (; y--; ) k.markers.push(C);
    }
    k.end = k.markers.length, r.push(k), l = s;
  }
  for (cf(r, i), l = -1; ++l < e.length; ) {
    const u = i.get(e[l]);
    if (u) return { attention: af(e, u, o), index: l };
  }
}
function at(e, t) {
  const n = e[t ? 0 : e.length - 1];
  if (!n || n.attention) return;
  const r = t ? dt(n.value) : Oe(n.value), i = qi(
    /** @type {number} */
    r.codePointAt(0)
  );
  if (t)
    n.value = i + n.value.slice(r.length);
  else {
    let o = n.value.slice(0, n.value.length - r.length), l = 0;
    for (; o.charCodeAt(o.length - 1 - l) === 92; )
      l++;
    l % 2 && (o += "\\"), n.value = o + i;
  }
}
function sf(e, t, n, r, i) {
  for (const o of n.attention) {
    const l = t.get(o) || o.sequences[0];
    for (const u of o.sequences) {
      if (u === l) continue;
      const a = new Map(t);
      a.set(o, u);
      const s = Et(e, a, r, i), c = Vi(s, r, i);
      if (!c || c.index > n.index)
        return { chosen: a, mistake: c, tokens: s };
    }
  }
}
function cf(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const r of e) {
    const i = r.tokens[0].value.charAt(0);
    let o = n.get(i);
    o || (o = [], n.set(i, o));
    let l = r.close ? o.length : 0;
    for (; l-- && r.start < r.end; ) {
      const u = o[l], a = u.end - u.start, s = r.end - r.start;
      if (r.split ? (
        // The rule of 3, on the sizes that are left.
        (u.close || r.open) && s % 3 && !((a + s) % 3)
      ) : (
        // Others pair whole runs of the same size.
        a !== u.markers.length || a !== s
      ))
        continue;
      const c = r.split ? a > 1 && s > 1 ? 2 : 1 : s, f = u.markers.slice(u.end - c, u.end), h = r.markers.slice(r.start, r.start + c), p = f[0], m = h[0];
      if (
        // Whole sequences:
        // the markers of a sequence are next to each other,
        // so if the first and last marker are of one sequence of that size,
        // all markers are exactly that sequence.
        p === f[c - 1] && p.value.length === c && m === h[c - 1] && m.value.length === c && // Of the same attention, so its opening and closing sequence.
        p.attention === m.attention
      )
        t.delete(p), t.delete(m);
      else {
        const k = [.../* @__PURE__ */ new Set([...f, ...h])];
        for (const C of k) {
          const y = t.get(C);
          y && y.push(...k);
        }
      }
      u.end -= c, r.start += c, u.start === u.end && o.splice(l, 1), l = o.length;
    }
    r.open && r.start < r.end && o.push(r);
  }
}
function ff(e, t, n) {
  if (t.length === 0)
    throw new Error(
      "Cannot serialize `" + e + "` as attention without markers, expected one or more markers"
    );
  if (n.length === 0)
    throw new Error(
      "Cannot serialize `" + e + "` as attention without sizes, expected one or more sizes"
    );
  for (const i of n)
    if (!Number.isSafeInteger(i) || i < 1)
      throw new Error(
        "Cannot serialize `" + e + "` as attention with `" + i + "` as size, expected positive integer"
      );
  const r = [];
  for (const i of t) {
    if (i.length !== 1)
      throw new Error(
        "Cannot serialize `" + e + "` as attention with `" + i + "` as marker, expected a single ascii character"
      );
    if (!ki(i.charCodeAt(0)))
      throw new Error(
        "Cannot serialize `" + e + "` as attention with `" + i + "` as marker, expected ascii punctuation"
      );
    for (const o of n)
      r.push(i.repeat(o));
  }
  return r;
}
function pf(e, t, n) {
  const r = t.indexStack, i = e.children || [], o = [];
  let l = -1, u = n.before;
  r.push(-1);
  let a = t.createTracker(n);
  for (; ++l < i.length; ) {
    const s = i[l];
    let c;
    if (r[r.length - 1] = l, l + 1 < i.length) {
      let p = t.handle.handlers[i[l + 1].type];
      p && p.peek && (p = p.peek), c = p ? dt(
        p(i[l + 1], e, t, {
          before: "",
          after: "",
          ...a.current()
        })
      ) : "";
    } else
      c = n.after;
    const f = o[o.length - 1];
    typeof f == "string" && (u === "\r" || u === `
`) && s.type === "html" && uf(s.value) !== 7 && (o[o.length - 1] = f.replace(/(\r?\n|\r)$/, " "), u = " ", a = t.createTracker(n), a.move(At(o, n.before, n.after)));
    const h = t.handle.handlers[s.type];
    if (h && h.attention) {
      const p = Pn(
        /** @type {PhrasingParents} */
        s,
        h.attention,
        t,
        a
      );
      if (!p) continue;
      o.push(p), u = Oe(p.sequences[0]);
    } else {
      const p = t.handle(s, e, t, {
        ...a.current(),
        after: c,
        before: u
      });
      if (!p) continue;
      a.move(p), o.push(p), u = Oe(p);
    }
  }
  return r.pop(), o;
}
function Pn(e, t, n, r) {
  const { construct: i, markers: o, sizes: l } = t(e, n), u = ff(e.type, o, l), a = u[0], s = n.enter(i), c = n.createTracker(r.current());
  c.move(a);
  const f = pf(e, n, {
    ...c.current(),
    before: a,
    after: a
  });
  if (s(), f.length !== 0)
    return r.move(a), r.move(At(f, a, a)), r.move(a), { children: f, sequences: u };
}
function Or(e, t, n, r) {
  let i = Et(e, t, n, r), o = Vi(i, n, r);
  for (; o; ) {
    const l = sf(e, t, o, n, r);
    if (!l) return;
    t = l.chosen, i = l.tokens, o = l.mistake;
  }
  return i;
}
function Wi(e, t, n, r) {
  let i = n, o = -1;
  for (; ++o < e.length; ) {
    const l = e[o];
    if (typeof l == "string") {
      i = "";
      continue;
    }
    const u = o === e.length - 1 ? r : "", a = l.sequences.find(function(s) {
      const c = s.charAt(0);
      return c !== i.charAt(0) && c !== u.charAt(0) || e.length === 1 && Ui.has(c) && s.length > n.length;
    }) || l.sequences[0];
    a !== l.sequences[0] && t.set(l, a), Wi(l.children, t, a, a), i = a;
  }
}
function Et(e, t, n, r) {
  const i = [];
  let o, l = Oe(n), u = -1;
  for (; ++u < e.length; ) {
    const a = e[u];
    if (typeof a == "string") {
      const w = { value: a, attention: void 0 };
      o && o === dt(a) && at([w], !0), o = void 0, i.push(w), w.value && (l = Oe(w.value));
      continue;
    }
    const s = t.get(a) || a.sequences[0], c = s.charAt(0), f = e[u + 1], h = l, p = dt(
      f === void 0 ? r : typeof f == "string" ? f : t.get(f) || f.sequences[0]
    ), m = Et(a.children, t, s, s), k = m[0].value, C = Fr(
      h.charCodeAt(h.length - 1),
      k.charCodeAt(0),
      c
    );
    C.inside && at(m, !0);
    const y = Oe(m[m.length - 1].value), A = Fr(
      p.charCodeAt(0),
      y.charCodeAt(y.length - 1),
      c
    );
    A.inside && at(m, !1), C.outside && h !== `
` && h !== "\r" && at(i, !1), A.outside && (o = p), i.push({ value: s, attention: a }, ...m, {
      value: s,
      attention: a
    }), l = s.charAt(s.length - 1);
  }
  return i;
}
function At(e, t, n) {
  const r = /* @__PURE__ */ new Map();
  Wi(e, r, t, n);
  const i = (
    // Start from guesses (based on the preferred sequences).
    (r.size > 0 ? Or(e, r, t, n) : void 0) || // If stuck, start from the preferred sequences instead.
    Or(e, /* @__PURE__ */ new Map(), t, n) || // If stuck again, use the preferred sequences as they are.
    Et(e, /* @__PURE__ */ new Map(), t, n)
  );
  let o = "";
  for (const l of i) o += l.value;
  return o;
}
_n.attention = Yi;
_n.peek = hf;
function _n(e, t, n, r) {
  const i = n.enter("phrasing"), o = Pn(e, Yi, n, n.createTracker(r)), l = o ? At([o], r.before, r.after) : "";
  return i(), l;
}
function Yi(e, t) {
  return {
    construct: "emphasis",
    markers: of(t) === "*" ? ["*", "_"] : ["_", "*"],
    sizes: [1]
  };
}
function hf(e, t, n) {
  return n.options.emphasis || "*";
}
function mf(e, t) {
  let n = !1;
  return Ct(e, function(r) {
    if ("value" in r && /\r?\n|\r/.test(r.value) || r.type === "break")
      return n = !0, Ge;
  }), !!((!e.depth || e.depth < 3) && kt(e) && (t.options.setext || n));
}
function df(e, t, n, r) {
  const i = Math.max(Math.min(6, e.depth || 1), 1), o = n.createTracker(r);
  if (mf(e, n)) {
    const f = n.enter("headingSetext"), h = n.enter("phrasing"), p = n.containerPhrasing(e, {
      ...o.current(),
      before: `
`,
      after: `
`
    });
    return h(), f(), p + `
` + (i === 1 ? "=" : "-").repeat(
      // The whole size…
      p.length - // Minus the position of the character after the last EOL (or
      // 0 if there is none)…
      (Math.max(p.lastIndexOf("\r"), p.lastIndexOf(`
`)) + 1)
    );
  }
  const l = "#".repeat(i), u = n.enter("headingAtx"), a = n.enter("phrasing");
  o.move(l + " ");
  let s = n.containerPhrasing(e, {
    before: "# ",
    after: `
`,
    ...o.current()
  });
  const c = s.charCodeAt(0);
  return (c === 9 || c === 32) && (s = qi(c) + s.slice(1)), s = s ? l + " " + s : l, n.options.closeAtx && (s += " " + l), a(), u(), s;
}
Qi.peek = gf;
function Qi(e) {
  return e.value || "";
}
function gf() {
  return "<";
}
Xi.peek = yf;
function Xi(e, t, n, r) {
  const i = vn(n), o = i === '"' ? "Quote" : "Apostrophe", l = n.enter("image");
  let u = n.enter("label");
  const a = n.createTracker(r);
  let s = a.move("![");
  return s += a.move(
    n.safe(e.alt, { before: s, after: "]", ...a.current() })
  ), s += a.move("]("), u(), // If there’s no url but there is a title…
  !e.url && e.title || // If there are control characters, whitespace, or a leading `<`.
  /^<|[\0- \u007F]/.test(e.url) ? (u = n.enter("destinationLiteral"), s += a.move("<"), s += a.move(
    n.safe(e.url, { before: s, after: ">", ...a.current() })
  ), s += a.move(">")) : (u = n.enter("destinationRaw"), s += a.move(
    n.safe(e.url, {
      before: s,
      after: e.title ? " " : ")",
      ...a.current()
    })
  )), u(), e.title && (u = n.enter(`title${o}`), s += a.move(" " + i), s += a.move(
    n.safe(e.title, {
      before: s,
      after: i,
      ...a.current()
    })
  ), s += a.move(i), u()), s += a.move(")"), l(), s;
}
function yf() {
  return "!";
}
Gi.peek = kf;
function Gi(e, t, n, r) {
  const i = e.referenceType, o = n.enter("imageReference");
  let l = n.enter("label");
  const u = n.createTracker(r);
  let a = u.move("![");
  const s = n.safe(e.alt, {
    before: a,
    after: "]",
    ...u.current()
  });
  a += u.move(s + "]["), l();
  const c = n.stack;
  n.stack = c.filter(function(h) {
    return h !== "phrasing";
  }), l = n.enter("reference");
  const f = n.safe(n.associationId(e), {
    before: a,
    after: "]",
    ...u.current()
  });
  return l(), n.stack = c, o(), i === "full" || !s || s !== f ? a += u.move(f + "]") : i === "shortcut" ? a = a.slice(0, -1) : a += u.move("]"), a;
}
function kf() {
  return "!";
}
Ki.peek = xf;
function Ki(e, t, n) {
  let r = e.value || "", i = "`", o = -1;
  for (; new RegExp("(^|[^`])" + i + "([^`]|$)").test(r); )
    i += "`";
  for (/[^\n\r ]/.test(r) && (/^[\n\r ]/.test(r) && /[\n\r ]$/.test(r) || /^`|`$/.test(r)) && (r = " " + r + " "); ++o < n.unsafe.length; ) {
    const l = n.unsafe[o], u = n.compilePattern(l);
    if (!l.atBreak) continue;
    let a;
    for (; a = u.exec(r); ) {
      let s = a.index;
      r.charCodeAt(s) === 10 && r.charCodeAt(s - 1) === 13 && s--, r = r.slice(0, s) + " " + r.slice(a.index + 1);
    }
  }
  return i + r + i;
}
function xf() {
  return "`";
}
function Ji(e, t) {
  const n = kt(e);
  return !!(!t.options.resourceLink && // If there’s a url…
  e.url && // And there’s no title…
  !e.title && // And the content of `node` is a single text node…
  e.children && e.children.length === 1 && e.children[0].type === "text" && // And if the url is the same as the content…
  (n === e.url || "mailto:" + n === e.url) && // And that starts w/ a protocol…
  /^[a-z][+\-.a-z]+:/i.test(e.url) && // And that doesn’t contain ASCII control codes (character escapes and
  // references don’t work), space, or angle brackets…
  !/[\0- <>\u007F]/.test(e.url));
}
Zi.peek = bf;
function Zi(e, t, n, r) {
  const i = vn(n), o = i === '"' ? "Quote" : "Apostrophe", l = n.createTracker(r);
  if (Ji(e, n)) {
    const m = n.stack;
    n.stack = m.filter(function(y) {
      return y !== "phrasing";
    });
    const k = n.enter("autolink");
    let C = l.move("<");
    return C += l.move(
      n.containerPhrasing(e, {
        before: C,
        after: ">",
        ...l.current()
      })
    ), C += l.move(">"), k(), n.stack = m, C;
  }
  const u = n.enter("link");
  let a = n.enter("label"), s = l.move("[");
  const c = n.containerPhrasing(e, {
    before: s,
    after: "](",
    ...l.current()
  });
  s += l.move(c), a(), s += l.move("](");
  const f = /^<|[\0- \u007F]/.test(e.url), h = r.before.charAt(r.before.length - 1);
  let p = e.title || void 0;
  if (!p && !f && (h === `
` || h === "\r")) {
    let m = 0;
    for (; m < c.length && c.charCodeAt(m) !== 93; )
      m += c.charCodeAt(m) === 92 ? 2 : 1;
    c.charCodeAt(m + 1) === 58 && (p = "");
  }
  return /* If there’s no url but there is a title… */ !e.url && typeof p == "string" || // If there are control characters or whitespace.
  f ? (a = n.enter("destinationLiteral"), s += l.move("<"), s += l.move(
    n.safe(e.url, { before: s, after: ">", ...l.current() })
  ), s += l.move(">")) : (a = n.enter("destinationRaw"), s += l.move(
    n.safe(e.url, {
      before: s,
      after: typeof p == "string" ? " " : ")",
      ...l.current()
    })
  )), a(), typeof p == "string" && (a = n.enter(`title${o}`), s += l.move(" " + i), s += l.move(
    n.safe(p, {
      before: s,
      after: i,
      ...l.current()
    })
  ), s += l.move(i), a()), s += l.move(")"), u(), s;
}
function bf(e, t, n) {
  return Ji(e, n) ? "<" : "[";
}
el.peek = wf;
function el(e, t, n, r) {
  const i = e.referenceType, o = n.enter("linkReference");
  let l = n.enter("label");
  const u = n.createTracker(r);
  let a = u.move("[");
  const s = n.containerPhrasing(e, {
    before: a,
    after: "]",
    ...u.current()
  });
  a += u.move(s + "]["), l();
  const c = n.stack;
  n.stack = c.filter(function(h) {
    return h !== "phrasing";
  }), l = n.enter("reference");
  const f = n.safe(n.associationId(e), {
    before: a,
    after: "]",
    ...u.current()
  });
  return l(), n.stack = c, o(), i === "full" || !s || s !== f ? a += u.move(f + "]") : i === "shortcut" ? a = a.slice(0, -1) : a += u.move("]"), a;
}
function wf() {
  return "[";
}
function zn(e) {
  const t = e.options.bullet || "*";
  if (t !== "*" && t !== "+" && t !== "-")
    throw new Error(
      "Cannot serialize items with `" + t + "` for `options.bullet`, expected `*`, `+`, or `-`"
    );
  return t;
}
function Sf(e) {
  const t = zn(e), n = e.options.bulletOther;
  if (!n)
    return t === "*" ? "-" : "*";
  if (n !== "*" && n !== "+" && n !== "-")
    throw new Error(
      "Cannot serialize items with `" + n + "` for `options.bulletOther`, expected `*`, `+`, or `-`"
    );
  if (n === t)
    throw new Error(
      "Expected `bullet` (`" + t + "`) and `bulletOther` (`" + n + "`) to be different"
    );
  return n;
}
function Cf(e) {
  const t = e.options.bulletOrdered || ".";
  if (t !== "." && t !== ")")
    throw new Error(
      "Cannot serialize items with `" + t + "` for `options.bulletOrdered`, expected `.` or `)`"
    );
  return t;
}
function tl(e) {
  const t = e.options.rule || "*";
  if (t !== "*" && t !== "-" && t !== "_")
    throw new Error(
      "Cannot serialize rules with `" + t + "` for `options.rule`, expected `*`, `-`, or `_`"
    );
  return t;
}
function Ef(e, t, n, r) {
  const i = n.enter("list"), o = n.bulletCurrent;
  let l = e.ordered ? Cf(n) : zn(n);
  const u = e.ordered ? l === "." ? ")" : "." : Sf(n);
  let a = t && n.bulletLastUsed ? l === n.bulletLastUsed : !1;
  if (!e.ordered) {
    const c = e.children ? e.children[0] : void 0;
    if (
      // Bullet could be used as a thematic break marker:
      (l === "*" || l === "-") && // Empty first list item:
      c && (!c.children || !c.children[0]) && // Directly in two other list items:
      n.stack[n.stack.length - 1] === "list" && n.stack[n.stack.length - 2] === "listItem" && n.stack[n.stack.length - 3] === "list" && n.stack[n.stack.length - 4] === "listItem" && // That are each the first child.
      n.indexStack[n.indexStack.length - 1] === 0 && n.indexStack[n.indexStack.length - 2] === 0 && n.indexStack[n.indexStack.length - 3] === 0 && (a = !0), tl(n) === l && c
    ) {
      let f = -1;
      for (; ++f < e.children.length; ) {
        const h = e.children[f];
        if (h && h.type === "listItem" && h.children && h.children[0] && h.children[0].type === "thematicBreak") {
          a = !0;
          break;
        }
      }
    }
  }
  a && (l = u), n.bulletCurrent = l;
  const s = n.containerFlow(e, r);
  return n.bulletLastUsed = l, n.bulletCurrent = o, i(), s;
}
function Af(e) {
  const t = e.options.listItemIndent || "one";
  if (t !== "tab" && t !== "one" && t !== "mixed")
    throw new Error(
      "Cannot serialize items with `" + t + "` for `options.listItemIndent`, expected `tab`, `one`, or `mixed`"
    );
  return t;
}
function Tf(e, t, n, r) {
  const i = Af(n);
  let o = n.bulletCurrent || zn(n);
  t && t.type === "list" && t.ordered && (o = (typeof t.start == "number" && t.start > -1 ? t.start : 1) + (n.options.incrementListMarker === !1 ? 0 : t.children.indexOf(e)) + o);
  let l = o.length + 1;
  (i === "tab" || i === "mixed" && (t && t.type === "list" && t.spread || e.spread)) && (l = Math.ceil(l / 4) * 4);
  const u = n.createTracker(r);
  u.move(o + " ".repeat(l - o.length)), u.shift(l);
  const a = n.enter("listItem"), s = n.indentLines(
    n.containerFlow(e, u.current()),
    c
  );
  return a(), s;
  function c(f, h, p) {
    return h ? (p ? "" : " ".repeat(l)) + f : (p ? o : o + " ".repeat(l - o.length)) + f;
  }
}
function If(e, t, n, r) {
  const i = n.enter("paragraph"), o = n.enter("phrasing"), l = n.containerPhrasing(e, r);
  return o(), i(), l;
}
function vf(e, t, n, r) {
  if (!e.children.some(function(u) {
    return Xc(u);
  })) return n.containerFlow(e, r);
  const o = n.enter("phrasing"), l = n.containerPhrasing(e, r);
  return o(), l;
}
function Pf(e) {
  const t = e.options.strong || "*";
  if (t !== "*" && t !== "_")
    throw new Error(
      "Cannot serialize strong with `" + t + "` for `options.strong`, expected `*`, or `_`"
    );
  return t;
}
Ln.attention = nl;
Ln.peek = _f;
function Ln(e, t, n, r) {
  const i = n.enter("phrasing"), o = Pn(e, nl, n, n.createTracker(r)), l = o ? At([o], r.before, r.after) : "";
  return i(), l;
}
function nl(e, t) {
  return {
    construct: "strong",
    markers: Pf(t) === "*" ? ["*", "_"] : ["_", "*"],
    sizes: [2]
  };
}
function _f(e, t, n) {
  return n.options.strong || "*";
}
function zf(e, t, n, r) {
  const i = t ? t.children : [], o = n.indexStack[n.indexStack.length - 1];
  return n.safe(e.value, {
    ...r,
    afterNode: i[o + 1],
    beforeNode: i[o - 1]
  });
}
function Lf(e) {
  const t = e.options.ruleRepetition || 3;
  if (t < 3)
    throw new Error(
      "Cannot serialize rules with repetition `" + t + "` for `options.ruleRepetition`, expected `3` or more"
    );
  return t;
}
function Df(e, t, n) {
  const r = (tl(n) + (n.options.ruleSpaces ? " " : "")).repeat(Lf(n));
  return n.options.ruleSpaces ? r.slice(0, -1) : r;
}
const un = {
  blockquote: Gc,
  break: Rr,
  code: nf,
  definition: lf,
  emphasis: _n,
  hardBreak: Rr,
  heading: df,
  html: Qi,
  image: Xi,
  imageReference: Gi,
  inlineCode: Ki,
  link: Zi,
  linkReference: el,
  list: Ef,
  listItem: Tf,
  paragraph: If,
  root: vf,
  strong: Ln,
  text: zf,
  thematicBreak: Df
};
function Rf() {
  return {
    enter: {
      table: Ff,
      tableData: Mr,
      tableHeader: Mr,
      tableRow: Mf
    },
    exit: {
      codeText: Nf,
      table: Of,
      tableData: Ut,
      tableHeader: Ut,
      tableRow: Ut
    }
  };
}
function Ff(e) {
  const t = e._align;
  this.enter(
    {
      type: "table",
      align: t.map(function(n) {
        return n === "none" ? null : n;
      }),
      children: [],
      position: void 0
    },
    e
  ), this.data.inTable = !0;
}
function Of(e) {
  this.exit(e), this.data.inTable = void 0;
}
function Mf(e) {
  this.enter({ type: "tableRow", children: [], position: void 0 }, e);
}
function Ut(e) {
  this.exit(e);
}
function Mr(e) {
  this.enter({ type: "tableCell", children: [], position: void 0 }, e);
}
function Nf(e) {
  let t = this.resume();
  this.data.inTable && (t = t.replace(/\\([\\|])/g, Bf));
  const n = this.stack[this.stack.length - 1];
  n.type, n.value = t, this.exit(e);
}
function Bf(e, t) {
  return t === "|" ? t : e;
}
function jf(e) {
  const t = e || {}, {
    tableCellPadding: n,
    tablePipeAlign: r,
    stringLength: i
  } = t, o = n ? " " : "|";
  return {
    handlers: {
      inlineCode: h,
      table: l,
      tableCell: a,
      tableRow: u
    },
    join: [Hf],
    unsafe: [
      { character: "\r", inConstruct: "tableCell" },
      { character: `
`, inConstruct: "tableCell" },
      // A pipe, when followed by a tab or space (padding), or a dash or colon
      // (unpadded delimiter row), could result in a table.
      { atBreak: !0, character: "|", after: "[	 :-]" },
      // A pipe in a cell must be encoded.
      { character: "|", inConstruct: "tableCell" },
      // A colon must be followed by a dash, in which case it could start a
      // delimiter row.
      { atBreak: !0, character: ":", after: "-" },
      // A delimiter row can also start with a dash, when followed by more
      // dashes, a colon, or a pipe.
      // This is a stricter version than the built in check for lists, thematic
      // breaks, and setex heading underlines though:
      // <https://github.com/syntax-tree/mdast-util-to-markdown/blob/51a2038/lib/unsafe.js#L57>
      { atBreak: !0, character: "-", after: "[:|-]" }
    ]
  };
  function l(p, m, k, C) {
    const y = c(p, k, C), A = y[0];
    if (A) {
      let w = p.align ? p.align.length : 0, v = -1;
      if (!w)
        for (; ++v < y.length; )
          y[v].length > w && (w = y[v].length);
      for (; A.length < w; ) A.push("");
    }
    return s(y, p.align);
  }
  function u(p, m, k, C) {
    const y = f(p, k, C), A = s([y]);
    return A.slice(0, A.indexOf(`
`));
  }
  function a(p, m, k, C) {
    const y = k.enter("tableCell"), A = k.enter("phrasing"), w = k.containerPhrasing(p, {
      ...C,
      before: o,
      after: o
    });
    return A(), y(), w;
  }
  function s(p, m) {
    return Yc(p, {
      align: m,
      alignDelimiters: r,
      fillRows: !1,
      padding: n,
      stringLength: i
    });
  }
  function c(p, m, k) {
    const { children: C } = p;
    let y = -1;
    const A = [], w = m.enter("table");
    for (; ++y < C.length; )
      A[y] = f(C[y], m, k);
    return w(), A;
  }
  function f(p, m, k) {
    const { children: C } = p;
    let y = -1;
    const A = [], w = m.enter("tableRow");
    for (; ++y < C.length; )
      A[y] = a(C[y], p, m, k);
    return w(), A;
  }
  function h(p, m, k) {
    const C = un.inlineCode(p, m, k);
    if (!k.stack.includes("tableCell")) return C;
    const y = [];
    let A = 0, w = C.indexOf("|");
    for (; w !== -1; ) {
      let v = w;
      for (; v > A && C.charCodeAt(v - 1) === 92; )
        v--;
      y.push(C.slice(A, w)), (w - v) % 2 === 0 && y.push("\\"), A = w, w = C.indexOf("|", w + 1);
    }
    return y.push(C.slice(A)), y.join("");
  }
}
function Hf(e, t, n, r) {
  if (e.type === "table" && n.type === "listItem" && n.spread === !1 && (t.type === "definition" || t.type === "heading" && $f(t, r) || t.type === "paragraph" || t.type === "table"))
    return 1;
}
function $f(e, t) {
  let n = !1;
  return Ct(e, function(r) {
    if (r.type === "break" || "value" in r && /\r?\n|\r/.test(r.value))
      return n = !0, Ge;
  }), !!((!e.depth || e.depth < 3) && kt(e) && (t.options.setext || n));
}
function qf() {
  return {
    exit: {
      taskListCheckValueChecked: Nr,
      taskListCheckValueUnchecked: Nr,
      paragraph: Vf
    }
  };
}
function Uf() {
  return {
    handlers: { paragraph: Wf },
    join: [Yf]
  };
}
function Nr(e) {
  const t = this.stack[this.stack.length - 2];
  t.type, t.checked = e.type === "taskListCheckValueChecked";
}
function Vf(e) {
  const t = this.stack[this.stack.length - 2];
  if (t && t.type === "listItem" && typeof t.checked == "boolean") {
    const n = this.stack[this.stack.length - 1];
    n.type;
    const r = n.children[0];
    if (r && r.type === "text") {
      const i = t.children;
      let o = -1, l;
      for (; ++o < i.length; ) {
        const u = i[o];
        if (u.type === "paragraph") {
          l = u;
          break;
        }
      }
      l === n && (r.value = r.value.slice(1), r.value.length === 0 ? n.children.shift() : n.position && r.position && typeof r.position.start.offset == "number" && (r.position.start.column++, r.position.start.offset++, n.position.start = { ...r.position.start }));
    }
  }
  this.exit(e);
}
function Wf(e, t, n, r) {
  if (!t || t.type !== "listItem" || rl(t) !== e)
    return un.paragraph(e, t, n, r);
  const i = "[" + (t.checked ? "x" : " ") + "] ", o = n.createTracker(r);
  o.move(i);
  const l = un.paragraph(
    e.children.length > 0 ? e : { type: "paragraph", children: [{ type: "text", value: " " }] },
    t,
    n,
    { ...r, ...o.current() }
  );
  return i + l;
}
function Yf(e, t, n) {
  if (!(e.type === "definition" && n.type === "listItem"))
    return;
  const r = rl(n);
  if (r && n.children.indexOf(e) < n.children.indexOf(r))
    return 0;
}
function rl(e) {
  if (typeof e.checked == "boolean")
    for (const t of e.children) {
      if (t.type === "paragraph")
        return t;
      if (t.type !== "definition")
        return;
    }
}
function Qf() {
  return [
    pc(),
    Oc(),
    jc(),
    Rf(),
    qf()
  ];
}
function Xf(e) {
  return {
    extensions: [
      hc(),
      Mc(e),
      Hc(),
      jf(e),
      Uf()
    ]
  };
}
const Gf = {
  tokenize: np,
  partial: !0
}, il = {
  tokenize: rp,
  partial: !0
}, ll = {
  tokenize: ip,
  partial: !0
}, ol = {
  tokenize: lp,
  partial: !0
}, Kf = {
  tokenize: op,
  partial: !0
}, ul = {
  name: "wwwAutolink",
  tokenize: ep,
  previous: sl
}, al = {
  name: "protocolAutolink",
  tokenize: tp,
  previous: cl
}, ke = {
  name: "emailAutolink",
  tokenize: Zf,
  previous: fl
}, me = {};
function Jf() {
  return {
    text: me
  };
}
let Ee = 48;
for (; Ee < 123; )
  me[Ee] = ke, Ee++, Ee === 58 ? Ee = 65 : Ee === 91 && (Ee = 97);
me[43] = ke;
me[45] = ke;
me[46] = ke;
me[95] = ke;
me[72] = [ke, al];
me[104] = [ke, al];
me[87] = [ke, ul];
me[119] = [ke, ul];
function Zf(e, t, n) {
  const r = this;
  let i, o;
  return l;
  function l(f) {
    return !an(f) || !fl.call(r, r.previous) || Dn(r.events) ? n(f) : (e.enter("literalAutolink"), e.enter("literalAutolinkEmail"), u(f));
  }
  function u(f) {
    return an(f) ? (e.consume(f), u) : f === 64 ? (e.consume(f), a) : n(f);
  }
  function a(f) {
    return f === 46 ? e.check(Kf, c, s)(f) : f === 45 || f === 95 || J(f) ? (o = !0, e.consume(f), a) : c(f);
  }
  function s(f) {
    return e.consume(f), i = !0, a;
  }
  function c(f) {
    return o && i && K(r.previous) ? (e.exit("literalAutolinkEmail"), e.exit("literalAutolink"), t(f)) : n(f);
  }
}
function ep(e, t, n) {
  const r = this;
  return i;
  function i(l) {
    return l !== 87 && l !== 119 || !sl.call(r, r.previous) || Dn(r.events) ? n(l) : (e.enter("literalAutolink"), e.enter("literalAutolinkWww"), e.check(Gf, e.attempt(il, e.attempt(ll, o), n), n)(l));
  }
  function o(l) {
    return e.exit("literalAutolinkWww"), e.exit("literalAutolink"), t(l);
  }
}
function tp(e, t, n) {
  const r = this;
  let i = "", o = !1;
  return l;
  function l(f) {
    return (f === 72 || f === 104) && cl.call(r, r.previous) && !Dn(r.events) ? (e.enter("literalAutolink"), e.enter("literalAutolinkHttp"), i += String.fromCodePoint(f), e.consume(f), u) : n(f);
  }
  function u(f) {
    if (K(f) && i.length < 5)
      return i += String.fromCodePoint(f), e.consume(f), u;
    if (f === 58) {
      const h = i.toLowerCase();
      if (h === "http" || h === "https")
        return e.consume(f), a;
    }
    return n(f);
  }
  function a(f) {
    return f === 47 ? (e.consume(f), o ? s : (o = !0, a)) : n(f);
  }
  function s(f) {
    return f === null || pt(f) || q(f) || ve(f) || et(f) ? n(f) : e.attempt(il, e.attempt(ll, c), n)(f);
  }
  function c(f) {
    return e.exit("literalAutolinkHttp"), e.exit("literalAutolink"), t(f);
  }
}
function np(e, t, n) {
  let r = 0;
  return i;
  function i(l) {
    return (l === 87 || l === 119) && r < 3 ? (r++, e.consume(l), i) : l === 46 && r === 3 ? (e.consume(l), o) : n(l);
  }
  function o(l) {
    return l === null ? n(l) : t(l);
  }
}
function rp(e, t, n) {
  let r, i, o;
  return l;
  function l(s) {
    return s === 46 || s === 95 ? e.check(ol, a, u)(s) : s === null || q(s) || ve(s) || s !== 45 && et(s) ? a(s) : (o = !0, e.consume(s), l);
  }
  function u(s) {
    return s === 95 ? r = !0 : (i = r, r = void 0), e.consume(s), l;
  }
  function a(s) {
    return i || r || !o ? n(s) : t(s);
  }
}
function ip(e, t) {
  let n = 0, r = 0;
  return i;
  function i(l) {
    return l === 40 ? (n++, e.consume(l), i) : l === 41 && r < n ? o(l) : l === 33 || l === 34 || l === 38 || l === 39 || l === 41 || l === 42 || l === 44 || l === 46 || l === 58 || l === 59 || l === 60 || l === 63 || l === 93 || l === 95 || l === 126 ? e.check(ol, t, o)(l) : l === null || q(l) || ve(l) ? t(l) : (e.consume(l), i);
  }
  function o(l) {
    return l === 41 && r++, e.consume(l), i;
  }
}
function lp(e, t, n) {
  return r;
  function r(u) {
    return u === 33 || u === 34 || u === 39 || u === 41 || u === 42 || u === 44 || u === 46 || u === 58 || u === 59 || u === 63 || u === 95 || u === 126 ? (e.consume(u), r) : u === 38 ? (e.consume(u), o) : u === 93 ? (e.consume(u), i) : (
      // `<` is an end.
      u === 60 || // So is whitespace.
      u === null || q(u) || ve(u) ? t(u) : n(u)
    );
  }
  function i(u) {
    return u === null || u === 40 || u === 91 || q(u) || ve(u) ? t(u) : r(u);
  }
  function o(u) {
    return K(u) ? l(u) : n(u);
  }
  function l(u) {
    return u === 59 ? (e.consume(u), r) : K(u) ? (e.consume(u), l) : n(u);
  }
}
function op(e, t, n) {
  return r;
  function r(o) {
    return e.consume(o), i;
  }
  function i(o) {
    return J(o) ? n(o) : t(o);
  }
}
function sl(e) {
  return e === null || e === 40 || e === 42 || e === 95 || e === 91 || e === 93 || e === 126 || q(e);
}
function cl(e) {
  return !K(e);
}
function fl(e) {
  return !(e === 47 || an(e));
}
function an(e) {
  return e === 43 || e === 45 || e === 46 || e === 95 || J(e);
}
function Dn(e) {
  let t = e.length, n = !1;
  for (; t--; ) {
    const r = e[t][1];
    if ((r.type === "labelLink" || r.type === "labelImage") && !r._balanced) {
      n = !0;
      break;
    }
    if (r._gfmAutolinkLiteralWalkedInto) {
      n = !1;
      break;
    }
  }
  return e.length > 0 && !n && (e[e.length - 1][1]._gfmAutolinkLiteralWalkedInto = !0), n;
}
const up = {
  tokenize: dp,
  partial: !0
};
function ap() {
  return {
    document: {
      91: {
        name: "gfmFootnoteDefinition",
        tokenize: pp,
        continuation: {
          tokenize: hp
        },
        exit: mp
      }
    },
    text: {
      91: {
        name: "gfmFootnoteCall",
        tokenize: fp
      },
      93: {
        name: "gfmPotentialFootnoteCall",
        add: "after",
        tokenize: sp,
        resolveTo: cp
      }
    }
  };
}
function sp(e, t, n) {
  const r = this;
  let i = r.events.length;
  const o = r.parser.gfmFootnotes || (r.parser.gfmFootnotes = []);
  let l;
  for (; i--; ) {
    const a = r.events[i][1];
    if (a.type === "labelImage") {
      l = a;
      break;
    }
    if (a.type === "gfmFootnoteCall" || a.type === "labelLink" || a.type === "label" || a.type === "image" || a.type === "link")
      break;
  }
  return u;
  function u(a) {
    if (!l || !l._balanced)
      return n(a);
    const s = fe(r.sliceSerialize({
      start: l.end,
      end: r.now()
    }));
    return s.codePointAt(0) !== 94 || !o.includes(s.slice(1)) ? n(a) : (e.enter("gfmFootnoteCallLabelMarker"), e.consume(a), e.exit("gfmFootnoteCallLabelMarker"), t(a));
  }
}
function cp(e, t) {
  let n = e.length;
  for (; n--; )
    if (e[n][1].type === "labelImage" && e[n][0] === "enter") {
      e[n][1];
      break;
    }
  e[n + 1][1].type = "data", e[n + 3][1].type = "gfmFootnoteCallLabelMarker";
  const r = {
    type: "gfmFootnoteCall",
    start: Object.assign({}, e[n + 3][1].start),
    end: Object.assign({}, e[e.length - 1][1].end)
  }, i = {
    type: "gfmFootnoteCallMarker",
    start: Object.assign({}, e[n + 3][1].end),
    end: Object.assign({}, e[n + 3][1].end)
  };
  i.end.column++, i.end.offset++, i.end._bufferIndex++;
  const o = {
    type: "gfmFootnoteCallString",
    start: Object.assign({}, i.end),
    end: Object.assign({}, e[e.length - 1][1].start)
  }, l = {
    type: "chunkString",
    contentType: "string",
    start: Object.assign({}, o.start),
    end: Object.assign({}, o.end)
  }, u = [
    // Take the `labelImageMarker` (now `data`, the `!`)
    e[n + 1],
    e[n + 2],
    ["enter", r, t],
    // The `[`
    e[n + 3],
    e[n + 4],
    // The `^`.
    ["enter", i, t],
    ["exit", i, t],
    // Everything in between.
    ["enter", o, t],
    ["enter", l, t],
    ["exit", l, t],
    ["exit", o, t],
    // The ending (`]`, properly parsed and labelled).
    e[e.length - 2],
    e[e.length - 1],
    ["exit", r, t]
  ];
  return e.splice(n, e.length - n + 1, ...u), e;
}
function fp(e, t, n) {
  const r = this, i = r.parser.gfmFootnotes || (r.parser.gfmFootnotes = []);
  let o = 0, l;
  return u;
  function u(f) {
    return e.enter("gfmFootnoteCall"), e.enter("gfmFootnoteCallLabelMarker"), e.consume(f), e.exit("gfmFootnoteCallLabelMarker"), a;
  }
  function a(f) {
    return f !== 94 ? n(f) : (e.enter("gfmFootnoteCallMarker"), e.consume(f), e.exit("gfmFootnoteCallMarker"), e.enter("gfmFootnoteCallString"), e.enter("chunkString").contentType = "string", s);
  }
  function s(f) {
    if (
      // Too long.
      o > 999 || // Closing brace with nothing.
      f === 93 && !l || // Space or tab is not supported by GFM for some reason.
      // `\n` and `[` not being supported makes sense.
      f === null || f === 91 || q(f)
    )
      return n(f);
    if (f === 93) {
      e.exit("chunkString");
      const h = e.exit("gfmFootnoteCallString");
      return i.includes(fe(r.sliceSerialize(h))) ? (e.enter("gfmFootnoteCallLabelMarker"), e.consume(f), e.exit("gfmFootnoteCallLabelMarker"), e.exit("gfmFootnoteCall"), t) : n(f);
    }
    return q(f) || (l = !0), o++, e.consume(f), f === 92 ? c : s;
  }
  function c(f) {
    return f === 91 || f === 92 || f === 93 ? (e.consume(f), o++, s) : s(f);
  }
}
function pp(e, t, n) {
  const r = this, i = r.parser.gfmFootnotes || (r.parser.gfmFootnotes = []);
  let o, l = 0, u;
  return a;
  function a(m) {
    return e.enter("gfmFootnoteDefinition")._container = !0, e.enter("gfmFootnoteDefinitionLabel"), e.enter("gfmFootnoteDefinitionLabelMarker"), e.consume(m), e.exit("gfmFootnoteDefinitionLabelMarker"), s;
  }
  function s(m) {
    return m === 94 ? (e.enter("gfmFootnoteDefinitionMarker"), e.consume(m), e.exit("gfmFootnoteDefinitionMarker"), e.enter("gfmFootnoteDefinitionLabelString"), e.enter("chunkString").contentType = "string", c) : n(m);
  }
  function c(m) {
    if (
      // Too long.
      l > 999 || // Closing brace with nothing.
      m === 93 && !u || // Space or tab is not supported by GFM for some reason.
      // `\n` and `[` not being supported makes sense.
      m === null || m === 91 || q(m)
    )
      return n(m);
    if (m === 93) {
      e.exit("chunkString");
      const k = e.exit("gfmFootnoteDefinitionLabelString");
      return o = fe(r.sliceSerialize(k)), e.enter("gfmFootnoteDefinitionLabelMarker"), e.consume(m), e.exit("gfmFootnoteDefinitionLabelMarker"), e.exit("gfmFootnoteDefinitionLabel"), h;
    }
    return q(m) || (u = !0), l++, e.consume(m), m === 92 ? f : c;
  }
  function f(m) {
    return m === 91 || m === 92 || m === 93 ? (e.consume(m), l++, c) : c(m);
  }
  function h(m) {
    return m === 58 ? (e.enter("definitionMarker"), e.consume(m), e.exit("definitionMarker"), i.includes(o) || i.push(o), j(e, p, "gfmFootnoteDefinitionWhitespace")) : n(m);
  }
  function p(m) {
    return t(m);
  }
}
function hp(e, t, n) {
  return e.check(tt, t, e.attempt(up, t, n));
}
function mp(e) {
  e.exit("gfmFootnoteDefinition");
}
function dp(e, t, n) {
  const r = this;
  return j(e, i, "gfmFootnoteDefinitionIndent", 5);
  function i(o) {
    const l = r.events[r.events.length - 1];
    return l && l[1].type === "gfmFootnoteDefinitionIndent" && l[2].sliceSerialize(l[1], !0).length === 4 ? t(o) : n(o);
  }
}
function gp(e) {
  let n = (e || {}).singleTilde;
  const r = {
    name: "strikethrough",
    tokenize: o,
    resolveAll: i
  };
  return n == null && (n = !0), {
    text: {
      126: r
    },
    insideSpan: {
      null: [r]
    },
    attentionMarkers: {
      null: [126]
    }
  };
  function i(l, u) {
    let a = -1;
    for (; ++a < l.length; )
      if (l[a][0] === "enter" && l[a][1].type === "strikethroughSequenceTemporary" && l[a][1]._close) {
        let s = a;
        for (; s--; )
          if (l[s][0] === "exit" && l[s][1].type === "strikethroughSequenceTemporary" && l[s][1]._open && // If the sizes are the same:
          l[a][1].end.offset - l[a][1].start.offset === l[s][1].end.offset - l[s][1].start.offset) {
            l[a][1].type = "strikethroughSequence", l[s][1].type = "strikethroughSequence";
            const c = {
              type: "strikethrough",
              start: Object.assign({}, l[s][1].start),
              end: Object.assign({}, l[a][1].end)
            }, f = {
              type: "strikethroughText",
              start: Object.assign({}, l[s][1].end),
              end: Object.assign({}, l[a][1].start)
            }, h = [["enter", c, u], ["enter", l[s][1], u], ["exit", l[s][1], u], ["enter", f, u]], p = u.parser.constructs.insideSpan.null;
            p && ce(h, h.length, 0, xt(p, l.slice(s + 1, a), u)), ce(h, h.length, 0, [["exit", f, u], ["enter", l[a][1], u], ["exit", l[a][1], u], ["exit", c, u]]), ce(l, s - 1, a - s + 3, h), a = s + h.length - 2;
            break;
          }
      }
    for (a = -1; ++a < l.length; )
      l[a][1].type === "strikethroughSequenceTemporary" && (l[a][1].type = "data");
    return l;
  }
  function o(l, u, a) {
    const s = this.previous, c = this.events;
    let f = 0;
    return h;
    function h(m) {
      return s === 126 && c[c.length - 1][1].type !== "characterEscape" ? a(m) : (l.enter("strikethroughSequenceTemporary"), p(m));
    }
    function p(m) {
      const k = Se(s);
      if (m === 126)
        return f > 1 ? a(m) : (l.consume(m), f++, p);
      if (f < 2 && !n) return a(m);
      const C = l.exit("strikethroughSequenceTemporary"), y = Se(m);
      return C._open = !y || y === 2 && !!k, C._close = !k || k === 2 && !!y, u(m);
    }
  }
}
class yp {
  /**
   * Create a new edit map.
   */
  constructor() {
    this.map = [], this.index = /* @__PURE__ */ new Map();
  }
  /**
   * Create an edit: a remove and/or add at a certain place.
   *
   * @param {number} index
   *   Index at which to apply the edit.
   * @param {number} remove
   *   Count of items to remove at the index.
   * @param {Array<Event>} add
   *   Items to add at the index.
   * @returns {undefined}
   *   Nothing.
   */
  add(t, n, r) {
    kp(this, t, n, r);
  }
  // To do: add this when moving to `micromark`.
  // /**
  //  * Create an edit: but insert `add` before existing additions.
  //  *
  //  * @param {number} index
  //  * @param {number} remove
  //  * @param {Array<Event>} add
  //  * @returns {undefined}
  //  */
  // addBefore(index, remove, add) {
  //   addImplementation(this, index, remove, add, true)
  // }
  /**
   * Done, change the events.
   *
   * @param {Array<Event>} events
   *   List of events to apply the edits to.
   * @returns {undefined}
   *   Nothing.
   */
  consume(t) {
    if (this.map.sort(function(o, l) {
      return o[0] - l[0];
    }), this.map.length === 0)
      return;
    let n = this.map.length;
    const r = [];
    for (; n > 0; )
      n -= 1, r.push(t.slice(this.map[n][0] + this.map[n][1]), this.map[n][2]), t.length = this.map[n][0];
    r.push(t.slice()), t.length = 0;
    let i = r.pop();
    for (; i; ) {
      for (const o of i)
        t.push(o);
      i = r.pop();
    }
    this.map.length = 0, this.index.clear();
  }
}
function kp(e, t, n, r) {
  if (n === 0 && r.length === 0)
    return;
  const i = e.index.get(t);
  if (i) {
    i[1] += n, i[2].push(...r);
    return;
  }
  const o = [t, n, r];
  e.map.push(o), e.index.set(t, o);
}
function xp(e, t) {
  let n = !1;
  const r = [];
  for (; t < e.length; ) {
    const i = e[t];
    if (n) {
      if (i[0] === "enter")
        i[1].type === "tableContent" && r.push(e[t + 1][1].type === "tableDelimiterMarker" ? "left" : "none");
      else if (i[1].type === "tableContent") {
        if (e[t - 1][1].type === "tableDelimiterMarker") {
          const o = r.length - 1;
          r[o] = r[o] === "left" ? "center" : "right";
        }
      } else if (i[1].type === "tableDelimiterRow")
        break;
    } else i[0] === "enter" && i[1].type === "tableDelimiterRow" && (n = !0);
    t += 1;
  }
  return r;
}
function bp() {
  return {
    flow: {
      null: {
        name: "table",
        tokenize: wp,
        resolveAll: Sp
      }
    }
  };
}
function wp(e, t, n) {
  const r = this;
  let i = 0, o = 0, l;
  return u;
  function u(x) {
    let I = r.events.length - 1;
    for (; I > -1; ) {
      const {
        type: W
      } = r.events[I][1];
      if (W === "lineEnding" || // Note: markdown-rs uses `whitespace` instead of `linePrefix`
      W === "linePrefix")
        I--;
      else
        break;
    }
    const _ = I > -1 ? r.events[I][1].type : null, H = _ === "tableHead" || _ === "tableRow" ? S : a;
    return H === S && r.parser.lazy[r.now().line] ? n(x) : H(x);
  }
  function a(x) {
    return e.enter("tableHead"), e.enter("tableRow"), s(x);
  }
  function s(x) {
    return x === 124 || (l = !0, o += 1), c(x);
  }
  function c(x) {
    return x === null ? n(x) : P(x) ? o > 1 ? (o = 0, r.interrupt = !0, e.exit("tableRow"), e.enter("lineEnding"), e.consume(x), e.exit("lineEnding"), p) : n(x) : M(x) ? j(e, c, "whitespace")(x) : (o += 1, l && (l = !1, i += 1), x === 124 ? (e.enter("tableCellDivider"), e.consume(x), e.exit("tableCellDivider"), l = !0, c) : (e.enter("data"), f(x)));
  }
  function f(x) {
    return x === null || x === 124 || q(x) ? (e.exit("data"), c(x)) : (e.consume(x), x === 92 ? h : f);
  }
  function h(x) {
    return x === 92 || x === 124 ? (e.consume(x), f) : f(x);
  }
  function p(x) {
    return r.interrupt = !1, r.parser.lazy[r.now().line] ? n(x) : (e.enter("tableDelimiterRow"), l = !1, M(x) ? j(e, m, "linePrefix", r.parser.constructs.disable.null.includes("codeIndented") ? void 0 : 4)(x) : m(x));
  }
  function m(x) {
    return x === 45 || x === 58 ? C(x) : x === 124 ? (l = !0, e.enter("tableCellDivider"), e.consume(x), e.exit("tableCellDivider"), k) : F(x);
  }
  function k(x) {
    return M(x) ? j(e, C, "whitespace")(x) : C(x);
  }
  function C(x) {
    return x === 58 ? (o += 1, l = !0, e.enter("tableDelimiterMarker"), e.consume(x), e.exit("tableDelimiterMarker"), y) : x === 45 ? (o += 1, y(x)) : x === null || P(x) ? v(x) : F(x);
  }
  function y(x) {
    return x === 45 ? (e.enter("tableDelimiterFiller"), A(x)) : F(x);
  }
  function A(x) {
    return x === 45 ? (e.consume(x), A) : x === 58 ? (l = !0, e.exit("tableDelimiterFiller"), e.enter("tableDelimiterMarker"), e.consume(x), e.exit("tableDelimiterMarker"), w) : (e.exit("tableDelimiterFiller"), w(x));
  }
  function w(x) {
    return M(x) ? j(e, v, "whitespace")(x) : v(x);
  }
  function v(x) {
    return x === 124 ? m(x) : x === null || P(x) ? !l || i !== o ? F(x) : (e.exit("tableDelimiterRow"), e.exit("tableHead"), t(x)) : F(x);
  }
  function F(x) {
    return n(x);
  }
  function S(x) {
    return e.enter("tableRow"), z(x);
  }
  function z(x) {
    return x === 124 ? (e.enter("tableCellDivider"), e.consume(x), e.exit("tableCellDivider"), z) : x === null || P(x) ? (e.exit("tableRow"), t(x)) : M(x) ? j(e, z, "whitespace")(x) : (e.enter("data"), N(x));
  }
  function N(x) {
    return x === null || x === 124 || q(x) ? (e.exit("data"), z(x)) : (e.consume(x), x === 92 ? Y : N);
  }
  function Y(x) {
    return x === 92 || x === 124 ? (e.consume(x), N) : N(x);
  }
}
function Sp(e, t) {
  let n = -1, r = !0, i = 0, o = [0, 0, 0, 0], l = [0, 0, 0, 0], u = !1, a = 0, s, c, f;
  const h = new yp();
  for (; ++n < e.length; ) {
    const p = e[n], m = p[1];
    p[0] === "enter" ? m.type === "tableHead" ? (u = !1, a !== 0 && (Br(h, t, a, s, c), c = void 0, a = 0), s = {
      type: "table",
      start: Object.assign({}, m.start),
      // Note: correct end is set later.
      end: Object.assign({}, m.end)
    }, h.add(n, 0, [["enter", s, t]])) : m.type === "tableRow" || m.type === "tableDelimiterRow" ? (r = !0, f = void 0, o = [0, 0, 0, 0], l = [0, n + 1, 0, 0], u && (u = !1, c = {
      type: "tableBody",
      start: Object.assign({}, m.start),
      // Note: correct end is set later.
      end: Object.assign({}, m.end)
    }, h.add(n, 0, [["enter", c, t]])), i = m.type === "tableDelimiterRow" ? 2 : c ? 3 : 1) : i && (m.type === "data" || m.type === "tableDelimiterMarker" || m.type === "tableDelimiterFiller") ? (r = !1, l[2] === 0 && (o[1] !== 0 && (l[0] = l[1], f = st(h, t, o, i, void 0, f), o = [0, 0, 0, 0]), l[2] = n)) : m.type === "tableCellDivider" && (r ? r = !1 : (o[1] !== 0 && (l[0] = l[1], f = st(h, t, o, i, void 0, f)), o = l, l = [o[1], n, 0, 0])) : m.type === "tableHead" ? (u = !0, a = n) : m.type === "tableRow" || m.type === "tableDelimiterRow" ? (a = n, o[1] !== 0 ? (l[0] = l[1], f = st(h, t, o, i, n, f)) : l[1] !== 0 && (f = st(h, t, l, i, n, f)), i = 0) : i && (m.type === "data" || m.type === "tableDelimiterMarker" || m.type === "tableDelimiterFiller") && (l[3] = n);
  }
  for (a !== 0 && Br(h, t, a, s, c), h.consume(t.events), n = -1; ++n < t.events.length; ) {
    const p = t.events[n];
    p[0] === "enter" && p[1].type === "table" && (p[1]._align = xp(t.events, n));
  }
  return e;
}
function st(e, t, n, r, i, o) {
  const l = r === 1 ? "tableHeader" : r === 2 ? "tableDelimiter" : "tableData", u = "tableContent";
  n[0] !== 0 && (o.end = Object.assign({}, Fe(t.events, n[0])), e.add(n[0], 0, [["exit", o, t]]));
  const a = Fe(t.events, n[1]);
  if (o = {
    type: l,
    start: Object.assign({}, a),
    // Note: correct end is set later.
    end: Object.assign({}, a)
  }, e.add(n[1], 0, [["enter", o, t]]), n[2] !== 0) {
    const s = Fe(t.events, n[2]), c = Fe(t.events, n[3]), f = {
      type: u,
      start: Object.assign({}, s),
      end: Object.assign({}, c)
    };
    if (e.add(n[2], 0, [["enter", f, t]]), r !== 2) {
      const h = t.events[n[2]], p = t.events[n[3]];
      if (h[1].end = Object.assign({}, p[1].end), h[1].type = "chunkText", h[1].contentType = "text", n[3] > n[2] + 1) {
        const m = n[2] + 1, k = n[3] - n[2] - 1;
        e.add(m, k, []);
      }
    }
    e.add(n[3] + 1, 0, [["exit", f, t]]);
  }
  return i !== void 0 && (o.end = Object.assign({}, Fe(t.events, i)), e.add(i, 0, [["exit", o, t]]), o = void 0), o;
}
function Br(e, t, n, r, i) {
  const o = [], l = Fe(t.events, n);
  i && (i.end = Object.assign({}, l), o.push(["exit", i, t])), r.end = Object.assign({}, l), o.push(["exit", r, t]), e.add(n + 1, 0, o);
}
function Fe(e, t) {
  const n = e[t], r = n[0] === "enter" ? "start" : "end";
  return n[1][r];
}
const Cp = {
  name: "tasklistCheck",
  tokenize: Ap
};
function Ep() {
  return {
    text: {
      91: Cp
    }
  };
}
function Ap(e, t, n) {
  const r = this;
  return i;
  function i(a) {
    return (
      // Exit if there’s stuff before.
      r.previous !== null || // Exit if not in the first content that is the first child of a list
      // item.
      !r._gfmTasklistFirstContentOfListItem ? n(a) : (e.enter("taskListCheck"), e.enter("taskListCheckMarker"), e.consume(a), e.exit("taskListCheckMarker"), o)
    );
  }
  function o(a) {
    return q(a) ? (e.enter("taskListCheckValueUnchecked"), e.consume(a), e.exit("taskListCheckValueUnchecked"), l) : a === 88 || a === 120 ? (e.enter("taskListCheckValueChecked"), e.consume(a), e.exit("taskListCheckValueChecked"), l) : n(a);
  }
  function l(a) {
    return a === 93 ? (e.enter("taskListCheckMarker"), e.consume(a), e.exit("taskListCheckMarker"), e.exit("taskListCheck"), u) : n(a);
  }
  function u(a) {
    return P(a) ? t(a) : M(a) ? e.check({
      tokenize: Tp
    }, t, n)(a) : n(a);
  }
}
function Tp(e, t, n) {
  return j(e, r, "whitespace");
  function r(i) {
    return i === null ? n(i) : t(i);
  }
}
function Ip(e) {
  return gi([
    Jf(),
    ap(),
    gp(e),
    bp(),
    Ep()
  ]);
}
const vp = {};
function Hp(e) {
  const t = (
    /** @type {Processor<Root>} */
    this
  ), n = e || vp, r = t.data(), i = r.micromarkExtensions || (r.micromarkExtensions = []), o = r.fromMarkdownExtensions || (r.fromMarkdownExtensions = []), l = r.toMarkdownExtensions || (r.toMarkdownExtensions = []);
  i.push(Ip(n)), o.push(Qf()), l.push(Xf(n));
}
const Ae = ["ariaDescribedBy", "ariaLabel", "ariaLabelledBy"], jr = {
  ancestors: {
    tbody: ["table"],
    td: ["table"],
    th: ["table"],
    thead: ["table"],
    tfoot: ["table"],
    tr: ["table"]
  },
  attributes: {
    a: [
      ...Ae,
      // Note: these 3 are used by GFM footnotes, they do work on all links.
      "dataFootnoteBackref",
      "dataFootnoteRef",
      ["className", "data-footnote-backref"],
      "href"
    ],
    blockquote: ["cite"],
    // Note: this class is not normally allowed by GH, when manually writing
    // `code` as HTML in markdown, they adds it some other way.
    // We can’t do that, so we have to allow it.
    code: [["className", /^language-./]],
    del: ["cite"],
    div: ["itemScope", "itemType"],
    dl: [...Ae],
    // Note: this is used by GFM footnotes.
    h2: [["className", "sr-only"]],
    img: [...Ae, "longDesc", "src"],
    // Note: `input` is not normally allowed by GH, when manually writing
    // it in markdown, they add it from tasklists some other way.
    // We can’t do that, so we have to allow it.
    input: [
      ["disabled", !0],
      ["type", "checkbox"]
    ],
    ins: ["cite"],
    // Note: this class is not normally allowed by GH, when manually writing
    // `li` as HTML in markdown, they adds it some other way.
    // We can’t do that, so we have to allow it.
    li: [["className", "task-list-item"]],
    // Note: this class is not normally allowed by GH, when manually writing
    // `ol` as HTML in markdown, they adds it some other way.
    // We can’t do that, so we have to allow it.
    ol: [...Ae, ["className", "contains-task-list"]],
    q: ["cite"],
    section: ["dataFootnotes", ["className", "footnotes"]],
    source: ["srcSet"],
    summary: [...Ae],
    table: [...Ae],
    // Note: this class is not normally allowed by GH, when manually writing
    // `ol` as HTML in markdown, they adds it some other way.
    // We can’t do that, so we have to allow it.
    ul: [...Ae, ["className", "contains-task-list"]],
    "*": [
      "abbr",
      "accept",
      "acceptCharset",
      "accessKey",
      "action",
      "align",
      "alt",
      "axis",
      "border",
      "cellPadding",
      "cellSpacing",
      "char",
      "charOff",
      "charSet",
      "checked",
      "clear",
      "colSpan",
      "color",
      "cols",
      "compact",
      "coords",
      "dateTime",
      "dir",
      // Note: `disabled` is technically allowed on all elements by GH.
      // But it is useless on everything except `input`.
      // Because `input`s are normally not allowed, but we allow them for
      // checkboxes due to tasklists, we allow `disabled` only there.
      "encType",
      "frame",
      "hSpace",
      "headers",
      "height",
      "hrefLang",
      "htmlFor",
      "id",
      "isMap",
      "itemProp",
      "label",
      "lang",
      "maxLength",
      "media",
      "method",
      "multiple",
      "name",
      "noHref",
      "noShade",
      "noWrap",
      "open",
      "prompt",
      "readOnly",
      "rev",
      "rowSpan",
      "rows",
      "rules",
      "scope",
      "selected",
      "shape",
      "size",
      "span",
      "start",
      "summary",
      "tabIndex",
      "title",
      "useMap",
      "vAlign",
      "value",
      "width"
    ]
  },
  clobber: ["ariaDescribedBy", "ariaLabelledBy", "id", "name"],
  clobberPrefix: "user-content-",
  protocols: {
    cite: ["http", "https"],
    href: ["http", "https", "irc", "ircs", "mailto", "xmpp"],
    longDesc: ["http", "https"],
    src: ["http", "https"]
  },
  required: {
    input: { disabled: !0, type: "checkbox" }
  },
  strip: ["script"],
  tagNames: [
    "a",
    "b",
    "blockquote",
    "br",
    "code",
    "dd",
    "del",
    "details",
    "div",
    "dl",
    "dt",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "i",
    "img",
    // Note: `input` is not normally allowed by GH, when manually writing
    // it in markdown, they add it from tasklists some other way.
    // We can’t do that, so we have to allow it.
    "input",
    "ins",
    "kbd",
    "li",
    "ol",
    "p",
    "picture",
    "pre",
    "q",
    "rp",
    "rt",
    "ruby",
    "s",
    "samp",
    "section",
    "source",
    "span",
    "strike",
    "strong",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "tt",
    "ul",
    "var"
  ]
}, we = {}.hasOwnProperty;
function Pp(e, t) {
  let n = { type: "root", children: [] };
  const r = {
    schema: t ? { ...jr, ...t } : jr,
    stack: []
  }, i = pl(r, e);
  return i && (Array.isArray(i) ? i.length === 1 ? n = i[0] : n.children = i : n = i), n;
}
function pl(e, t) {
  if (t && typeof t == "object") {
    const n = (
      /** @type {Record<string, Readonly<unknown>>} */
      t
    );
    switch (typeof n.type == "string" ? n.type : "") {
      case "comment":
        return _p(e, n);
      case "doctype":
        return zp(e, n);
      case "element":
        return Lp(e, n);
      case "root":
        return Dp(e, n);
      case "text":
        return Rp(e, n);
    }
  }
}
function _p(e, t) {
  if (e.schema.allowComments) {
    const n = typeof t.value == "string" ? t.value : "", r = n.indexOf("-->"), o = { type: "comment", value: r < 0 ? n : n.slice(0, r) };
    return rt(o, t), o;
  }
}
function zp(e, t) {
  if (e.schema.allowDoctypes) {
    const n = { type: "doctype" };
    return rt(n, t), n;
  }
}
function Lp(e, t) {
  const n = typeof t.tagName == "string" ? t.tagName : "";
  e.stack.push(n);
  const r = (
    /** @type {Array<ElementContent>} */
    hl(e, t.children)
  ), i = Fp(e, t.properties);
  e.stack.pop();
  let o = !1;
  if (n && n !== "*" && (!e.schema.tagNames || e.schema.tagNames.includes(n)) && (o = !0, e.schema.ancestors && we.call(e.schema.ancestors, n))) {
    const u = e.schema.ancestors[n];
    let a = -1;
    for (o = !1; ++a < u.length; )
      e.stack.includes(u[a]) && (o = !0);
  }
  if (!o)
    return e.schema.strip && !e.schema.strip.includes(n) ? r : void 0;
  const l = {
    type: "element",
    tagName: n,
    properties: i,
    children: r
  };
  return rt(l, t), l;
}
function Dp(e, t) {
  const r = { type: "root", children: (
    /** @type {Array<RootContent>} */
    hl(e, t.children)
  ) };
  return rt(r, t), r;
}
function Rp(e, t) {
  const r = { type: "text", value: typeof t.value == "string" ? t.value : "" };
  return rt(r, t), r;
}
function hl(e, t) {
  const n = [];
  if (Array.isArray(t)) {
    const r = (
      /** @type {Array<Readonly<unknown>>} */
      t
    );
    let i = -1;
    for (; ++i < r.length; ) {
      const o = pl(e, r[i]);
      o && (Array.isArray(o) ? n.push(...o) : n.push(o));
    }
  }
  return n;
}
function Fp(e, t) {
  const n = e.stack[e.stack.length - 1], r = e.schema.attributes, i = e.schema.required, o = r && we.call(r, n) ? r[n] : void 0, l = r && we.call(r, "*") ? r["*"] : void 0, u = (
    /** @type {Readonly<Record<string, Readonly<unknown>>>} */
    t && typeof t == "object" ? t : {}
  ), a = {};
  let s;
  for (s in u)
    if (we.call(u, s)) {
      const c = u[s];
      let f = Hr(
        e,
        $r(o, s),
        s,
        c
      );
      f == null && (f = Hr(e, $r(l, s), s, c)), f != null && (a[s] = f);
    }
  if (i && we.call(i, n)) {
    const c = i[n];
    for (s in c)
      we.call(c, s) && !we.call(a, s) && (a[s] = c[s]);
  }
  return a;
}
function Hr(e, t, n, r) {
  return t ? Array.isArray(r) ? Op(e, t, n, r) : ml(e, t, n, r) : void 0;
}
function Op(e, t, n, r) {
  let i = -1;
  const o = [];
  for (; ++i < r.length; ) {
    const l = ml(e, t, n, r[i]);
    (typeof l == "number" || typeof l == "string") && o.push(l);
  }
  return o;
}
function ml(e, t, n, r) {
  if (!(typeof r != "boolean" && typeof r != "number" && typeof r != "string") && Mp(e, n, r)) {
    if (typeof t == "object" && t.length > 1) {
      let i = !1, o = 0;
      for (; ++o < t.length; ) {
        const l = t[o];
        if (l && typeof l == "object" && "flags" in l) {
          if (l.test(String(r))) {
            i = !0;
            break;
          }
        } else if (l === r) {
          i = !0;
          break;
        }
      }
      if (!i) return;
    }
    return e.schema.clobber && e.schema.clobberPrefix && e.schema.clobber.includes(n) ? e.schema.clobberPrefix + r : r;
  }
}
function Mp(e, t, n) {
  const r = e.schema.protocols && we.call(e.schema.protocols, t) ? e.schema.protocols[t] : void 0;
  if (!r || r.length === 0)
    return !0;
  const i = String(n), o = i.indexOf(":"), l = i.indexOf("?"), u = i.indexOf("#"), a = i.indexOf("/");
  if (o < 0 || // If the first colon is after a `?`, `#`, or `/`, it’s not a protocol.
  a > -1 && o > a || l > -1 && o > l || u > -1 && o > u)
    return !0;
  let s = -1;
  for (; ++s < r.length; ) {
    const c = r[s];
    if (o === c.length && i.slice(0, c.length) === c)
      return !0;
  }
  return !1;
}
function rt(e, t) {
  const n = ci(
    // @ts-expect-error: looks like a node.
    t
  );
  t.data && (e.data = Je(t.data)), n && (e.position = n);
}
function $r(e, t) {
  let n, r = -1;
  if (e)
    for (; ++r < e.length; ) {
      const i = e[r], o = typeof i == "string" ? i : i[0];
      if (o === t)
        return i;
      o === "data*" && (n = i);
    }
  if (t.length > 4 && t.slice(0, 4).toLowerCase() === "data")
    return n;
}
function $p(e) {
  return function(t) {
    return (
      /** @type {Root} */
      Pp(t, e)
    );
  };
}
export {
  jp as M,
  Np as R,
  $p as a,
  Hp as b,
  jr as d,
  Pt as j,
  Hl as r
};
