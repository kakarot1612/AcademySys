// Hierarchical IOS configuration tree.
// node: { text: string, children: node[] }

export function node(text) {
  return { text, children: [] };
}

export function findChild(parent, text) {
  return parent.children.find((c) => c.text === text);
}

export function findChildren(parent, pred) {
  return parent.children.filter((c) => (typeof pred === 'string' ? c.text.startsWith(pred) : pred(c.text)));
}

export function ensureChild(parent, text, sorter) {
  let c = findChild(parent, text);
  if (!c) {
    c = node(text);
    insertSorted(parent, c, sorter);
  }
  return c;
}

export function insertSorted(parent, c, sorter) {
  if (!sorter) {
    parent.children.push(c);
    return;
  }
  const k = sorter(c.text);
  let idx = parent.children.length;
  for (let i = 0; i < parent.children.length; i++) {
    if (sorter(parent.children[i].text) > k) {
      idx = i;
      break;
    }
  }
  parent.children.splice(idx, 0, c);
}

// Set a line inside a section. keyFn(text) -> key; lines with the same key are replaced.
export function setLine(parent, text, keyFn, sorter) {
  const key = keyFn ? keyFn(text) : text;
  const existing = parent.children.findIndex((c) => (keyFn ? keyFn(c.text) : c.text) === key);
  if (existing >= 0) {
    const old = parent.children[existing];
    if (old.text === text) return old;
    const n = { text, children: old.children };
    parent.children.splice(existing, 1, n);
    return n;
  }
  const n = node(text);
  insertSorted(parent, n, sorter);
  return n;
}

// Remove lines equal to text or starting with "text " ; returns count removed
export function removeLine(parent, text) {
  const before = parent.children.length;
  parent.children = parent.children.filter((c) => !(c.text === text || c.text.startsWith(text + ' ')));
  return before - parent.children.length;
}

export function renderTree(children, depth = 0, out = []) {
  for (const c of children) {
    out.push(' '.repeat(depth) + c.text);
    if (c.children.length) renderTree(c.children, depth + 1, out);
  }
  return out;
}

export function cloneTree(n) {
  return { text: n.text, children: n.children.map(cloneTree) };
}

// find all lines (with section path) in the tree
export function walk(children, fn, path = []) {
  for (const c of children) {
    fn(c, path);
    if (c.children.length) walk(c.children, fn, [...path, c.text]);
  }
}
