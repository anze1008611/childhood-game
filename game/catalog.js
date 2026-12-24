// 所有材料。cost 为 0 的开局就有；ink 是画在瓶子上的颜色。
export const ITEMS = [
  { id: 'plain', kind: 'clay', name: '粗陶泥', cost: 0, wet: '#8f7462', fired: '#dcc3a0' },
  { id: 'white', kind: 'clay', name: '白瓷泥', cost: 200, wet: '#b9b3a8', fired: '#f4f3ee' },
  { id: 'purple', kind: 'clay', name: '紫砂泥', cost: 380, wet: '#5f3a34', fired: '#80402f' },

  { id: 'cobalt', kind: 'color', name: '钴蓝', cost: 0, ink: '#1d3f94' },
  { id: 'ochre', kind: 'color', name: '赭石', cost: 0, ink: '#8a4a24' },
  { id: 'moon', kind: 'color', name: '月白', cost: 0, ink: '#dfeaec' },
  { id: 'celadon', kind: 'color', name: '青瓷绿', cost: 60, ink: '#7fae96' },
  { id: 'persimmon', kind: 'color', name: '柿红', cost: 100, ink: '#c5442a' },
  { id: 'yellow', kind: 'color', name: '鹅黄', cost: 150, ink: '#e9bf45' },
  { id: 'rouge', kind: 'color', name: '胭脂', cost: 240, ink: '#b3365f' },
  { id: 'black', kind: 'color', name: '乌金', cost: 340, ink: '#17161a' },
  { id: 'gold', kind: 'color', name: '描金', cost: 700, ink: '#e0a83a', metal: true },

  { id: 'lines', kind: 'pattern', name: '弦纹', cost: 0 },
  { id: 'wave', kind: 'pattern', name: '水波', cost: 80 },
  { id: 'lotus', kind: 'pattern', name: '莲瓣', cost: 170 },
  { id: 'fret', kind: 'pattern', name: '回纹', cost: 300 },
  { id: 'plum', kind: 'pattern', name: '梅花', cost: 480 },
];
export const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
