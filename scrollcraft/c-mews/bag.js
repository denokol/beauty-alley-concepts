/* Beauty Alley bag: a tiny shared cart model. Each concept draws its own UI.
   State lives in localStorage per concept (a per-viewer convenience) and
   survives private windows by falling back to memory. */
(function () {
  function Bag(key, products) {
    this.key = 'ba-bag:' + key;
    this.byId = {};
    products.forEach(function (p) { this.byId[p.id] = p; }, this);
    this.lines = {};
    this.subs = [];
    try { this.lines = JSON.parse(localStorage.getItem(this.key) || '{}') || {}; } catch (e) { this.lines = {}; }
    for (var id in this.lines) if (!this.byId[id]) delete this.lines[id];
  }
  Bag.prototype.save = function () {
    try { localStorage.setItem(this.key, JSON.stringify(this.lines)); } catch (e) {}
    var self = this; this.subs.forEach(function (f) { f(self); });
  };
  Bag.prototype.on = function (f) { this.subs.push(f); f(this); };
  Bag.prototype.add = function (id) { this.lines[id] = (this.lines[id] || 0) + 1; this.save(); };
  Bag.prototype.dec = function (id) { if (!this.lines[id]) return; if (--this.lines[id] <= 0) delete this.lines[id]; this.save(); };
  Bag.prototype.remove = function (id) { delete this.lines[id]; this.save(); };
  Bag.prototype.items = function () {
    var out = [];
    for (var id in this.lines) out.push({ p: this.byId[id], qty: this.lines[id] });
    return out;
  };
  Bag.prototype.count = function () { var n = 0; for (var id in this.lines) n += this.lines[id]; return n; };
  Bag.prototype.total = function () { var t = 0; for (var id in this.lines) t += this.byId[id].price * this.lines[id]; return Math.round(t * 100) / 100; };
  Bag.money = function (n) { return '£' + n.toFixed(2); };
  window.BABag = Bag;
})();
