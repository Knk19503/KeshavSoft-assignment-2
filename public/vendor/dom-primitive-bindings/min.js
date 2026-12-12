// src/v9/register/meta.js
var e = {
	name: "dom-primitive-bindings",
	version: "1.9.0"
}, t = (t) => {
	t && typeof globalThis < "u" && (globalThis.ks ??= {}, globalThis.ks.domPrimitive ??= {}, globalThis.ks.domPrimitive.bindings = {
		meta: e,
		bindEvents: t
	});
}, n = (e) => typeof e == "string" ? document.getElementById(e) || document.querySelector(e) : e && typeof e == "object" && "addEventListener" in e ? e : null, r = (e) => e && n(e) || null, i = ["event", "action"], a = (e) => {
	if (typeof e != "object" || !e || Array.isArray(e)) return !1;
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
}, o = (e) => !a(e) || Object.keys(e).length !== i.length || !i.every((t) => Object.hasOwn(e, t)) ? !1 : i.every((t) => typeof e[t] == "string" && e[t].trim().length > 0), s = (e) => {
	if (!Array.isArray(e)) throw TypeError("bindings must be an array.");
	if (e.length === 0) throw TypeError("bindings must contain at least one binding.");
	return e.forEach((e, t) => {
		if (!o(e)) throw TypeError(`bindings[${t}] must be an object with exactly two non-empty string properties: event and action.`);
	}), e;
}, c = (e) => s(e), l = (e) => {
	if (typeof e != "object" || !e || Array.isArray(e)) return !1;
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
}, u = (e = {}, t = []) => {
	if (!l(e)) throw TypeError("actions must be a plain, flat object.");
	for (let [t, n] of Object.entries(e)) if (typeof n != "function") throw TypeError(`actions.${t} must be a function.`);
	for (let n of t) if (typeof e[n.action] != "function") throw TypeError(`actions.${n.action} must be a function.`);
	return e;
}, d = (e, t, n = {}) => {
	let i = r(e);
	if (!i) return null;
	let a = c(t);
	return {
		container: i,
		bindings: a,
		actions: u(n, a)
	};
}, f = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) {
		let e = t.get(n.event) ?? [];
		e.push(n), t.set(n.event, e);
	}
	return t;
}, p = (e, t = {}) => f(e.map((e) => ({
	...e,
	action: t[e.action]
}))), m = ({ bindings: e, event: t }) => {
	for (let n of e) n.action(t);
}, h = (e, t, n) => {
	e.addEventListener(t, (e) => {
		m({
			bindings: n,
			event: e
		});
	});
}, g = (e, t) => {
	for (let [n, r] of t.entries()) h(e, n, r);
	return e;
}, _ = () => "app", v = () => [{
	event: "click",
	action: "handleClick"
}], y = () => ({ handleClick: () => {} }), b = () => ({
	containerOrId: _(),
	bindings: v(),
	actions: y()
}), x = (e, t = [], n = {}) => d(e, t, n), S = (e, t = [], n = {}) => {
	let r = x(e, t, n);
	if (!r) return null;
	let { container: i, bindings: a } = r;
	return g(i, p(a, r.actions)), i;
};
t(S);
export { S as bindEvents, S as default, x as check, b as sample, y as sampleActions, v as sampleBindings, _ as sampleContainer };
