if (!Array.prototype.map) Array.prototype.map = function (f, t) { var o = []; for (var i = 0; i < this.length; i++) o.push(f.call(t, this[i], i, this)); return o; };
if (!Array.prototype.filter) Array.prototype.filter = function (f, t) { var o = []; for (var i = 0; i < this.length; i++) if (f.call(t, this[i], i, this)) o.push(this[i]); return o; };
if (!Array.prototype.forEach) Array.prototype.forEach = function (f, t) { for (var i = 0; i < this.length; i++) f.call(t, this[i], i, this); };
if (!Array.prototype.indexOf) Array.prototype.indexOf = function (x) { for (var i = 0; i < this.length; i++) if (this[i] === x) return i; return -1; };
if (!Array.prototype.some) Array.prototype.some = function (f, t) { for (var i = 0; i < this.length; i++) if (f.call(t, this[i], i, this)) return true; return false; };
if (!Array.prototype.every) Array.prototype.every = function (f, t) { for (var i = 0; i < this.length; i++) if (!f.call(t, this[i], i, this)) return false; return true; };
if (!Array.prototype.find) Array.prototype.find = function (f, t) { for (var i = 0; i < this.length; i++) if (f.call(t, this[i], i, this)) return this[i]; return undefined; };
if (!Array.prototype.findIndex) Array.prototype.findIndex = function (f, t) { for (var i = 0; i < this.length; i++) if (f.call(t, this[i], i, this)) return i; return -1; };
if (!Array.prototype.includes) Array.prototype.includes = function (x) { return this.indexOf(x) >= 0; };
if (!String.prototype.trim) String.prototype.trim = function () { return this.replace(/^[\s\uFEFF\xA0]+|[\s\uFEFF\xA0]+$/g, ''); };
if (!String.prototype.startsWith) String.prototype.startsWith = function (x) { return this.substr(0, x.length) === x; };
if (!String.prototype.endsWith) String.prototype.endsWith = function (x) { return this.length >= x.length && this.substr(this.length - x.length) === x; };
if (!String.prototype.includes) String.prototype.includes = function (x) { return this.indexOf(x) >= 0; };
if (!Object.create) Object.create = function () { return {}; };
if (!Object.keys) Object.keys = function (o) { var k = []; for (var p in o) if (Object.prototype.hasOwnProperty.call(o, p)) k.push(p); return k; };
if (!Array.isArray) Array.isArray = function (x) { return Object.prototype.toString.call(x) === '[object Array]'; };
function strOf(v) { if (v === null) return 'null'; if (v === undefined) return 'undefined'; if (typeof v === 'string') return '"' + v + '"'; if (typeof v !== 'object') return String(v); if (Array.isArray(v)) return '[' + v.map(strOf).join(', ') + ']'; return '{' + Object.keys(v).map(function (k) { return k + ': ' + strOf(v[k]); }).join(', ') + '}'; }
// (dash) JSON for the old engine
if (typeof JSON === 'undefined') {
    var JSON = {
        parse: function (s) { if (!/^\s*[\[{"\d\-tfn]/.test(String(s))) { throw new Error('bad JSON'); } return eval('(' + s + ')'); },
        stringify: function (v) {
            if (v === null || v === undefined) { return 'null'; }
            if (typeof v === 'string') { return '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/[\u0000-\u001f]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }) + '"'; }
            if (typeof v !== 'object') { return String(v); }
            if (Array.isArray(v)) { return '[' + v.map(function (x) { return JSON.stringify(x); }).join(',') + ']'; }
            return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined && typeof v[k] !== 'function'; }).map(function (k) { return JSON.stringify(k) + ':' + JSON.stringify(v[k]); }).join(',') + '}';
        }
    };
}
