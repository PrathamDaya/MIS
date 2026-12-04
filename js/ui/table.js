function nodeKey(node) {
  if (node.nodeType !== 1) return "";
  for (const key of ["id", "data-id", "data-b", "data-v", "data-f", "data-dock", "data-col-filter"])
    if (node.hasAttribute(key)) return key + ":" + node.getAttribute(key);
  return "";
}

function sameNode(a, b) {
  return a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName);
}

function morphNode(a, b) {
  if (!sameNode(a, b)) return b;
  if (a.nodeType === 3 || a.nodeType === 8) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return a;
  }
  const attrs = new Map([...b.attributes].map((attribute) => [attribute.name, attribute.value]));
  for (const attribute of [...a.attributes]) if (!attrs.has(attribute.name)) a.removeAttribute(attribute.name);
  for (const [key, value] of attrs) if (a.getAttribute(key) !== value) a.setAttribute(key, value);
  morphChildren(a, b);
  if (a instanceof HTMLInputElement) {
    if (a.type === "checkbox" || a.type === "radio") a.checked = b.checked;
    else if (a !== document.activeElement) a.value = b.value;
  }
  if (a instanceof HTMLTextAreaElement && a !== document.activeElement) a.value = b.value;
  if (a instanceof HTMLSelectElement) a.value = b.value;
  return a;
}

function morphChildren(a, b) {
  const old = [...a.childNodes],
    fresh = [...b.childNodes],
    used = new Set(),
    keyed = new Map();
  old.forEach((node) => {
    const key = nodeKey(node);
    if (key) keyed.set(key, node);
  });
  const next = [];
  for (const node of fresh) {
    const key = nodeKey(node);
    let match = key ? keyed.get(key) : null;
    if (match && (!sameNode(match, node) || used.has(match))) match = null;
    if (!match && !key) match = old.find((candidate) => !used.has(candidate) && !nodeKey(candidate) && sameNode(candidate, node));
    if (match) {
      used.add(match);
      next.push(morphNode(match, node));
    } else next.push(node);
  }
  for (const node of old) if (!used.has(node) && node.parentNode === a) node.remove();
  for (let index = 0; index < next.length; index++) {
    const at = a.childNodes[index];
    if (at !== next[index]) a.insertBefore(next[index], at || null);
  }
}

export function updateView(host, html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  morphChildren(host, template.content);
}

export function updateRows(tbody, rows, renderRow) {
  const html = rows.map(renderRow).join("");
  updateView(tbody, html);
}
