// 旧手机的网页组件缺几个新功能，在这里补上
Object.hasOwn ||= (o, k) => Object.prototype.hasOwnProperty.call(o, k);
Array.prototype.at ||= function (i) { return this[i < 0 ? this.length + i : i]; };
Array.prototype.findLastIndex ||= function (f) { for (let i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return i; return -1; };
