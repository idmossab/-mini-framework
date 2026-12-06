class VDOMManager {
  constructor(body, renderFn, initialState = {}) {
    this.body = body;
    this.oldVNode = null;
    this.renderFn = renderFn;
    this.state = initialState;
  }

  setState(newState) {
    console.log("setState called");
    if (typeof newState === 'function') {
      this.state = newState(this.state);
    } else {
      this.state = { ...this.state, ...newState };
    }
  
    const newVNode = this.renderFn(this.state, this.setState.bind(this));
    updateElement(this.body, newVNode, this.oldVNode);
    this.oldVNode = newVNode;
  }



  mount() {
    this.oldVNode = this.renderFn(this.state, this.setState.bind(this));
    this.body.appendChild(this.oldVNode.render());
  }

  store(newVNode) {
    updateElement(this.body, newVNode, this.oldVNode);
    this.oldVNode = newVNode;
  }
}

function updateElement(parent, newVNode, oldVNode, index = 0) {
  if (!parent || parent.nodeType !== Node.ELEMENT_NODE) return;

  const existingEl = parent.childNodes[index];

  function createDOMNode(vnode) {
    if (!vnode) return null;
    if (typeof vnode === 'string') {
      console.log(` createDOMNode: text -> "${vnode}"`);
      return document.createTextNode(vnode);
    }
    console.log(` createDOMNode: element -> <${vnode.tag}>`);
    return vnode.render();
  }

  if (!oldVNode && newVNode) {
    console.log(` Appending new node at index ${index}`);
    const newEl = createDOMNode(newVNode);
    if (newEl) parent.appendChild(newEl);
    return;
  }

  if (!newVNode && oldVNode) {
    console.log(`Removing node at index ${index}`);
    if (existingEl) parent.removeChild(existingEl);
    return;
  }

  if (changed(newVNode, oldVNode)) {
    console.log(` Replacing node at index ${index}`);
    const newEl = createDOMNode(newVNode);
    if (newEl && existingEl) parent.replaceChild(newEl, existingEl);
    return;
  }

  if (newVNode && oldVNode && newVNode.tag) {
    if (!existingEl) return;
    updateAttributes(existingEl, newVNode.attrs, oldVNode.attrs);

    // render() skips null children, so skip them here too to keep DOM indexes aligned
    const newChildren = newVNode.children.filter((c) => c != null);
    const oldChildren = oldVNode.children.filter((c) => c != null);

    // shortcut: children are matched by index (a different key replaces the node), upgrade to keyed moves if long lists get reordered
    for (let i = 0; i < newChildren.length; i++) {
      updateElement(existingEl, newChildren[i], oldChildren[i], i);
    }
    // Remove extra old children from the end, so indexes don't shift
    for (let i = oldChildren.length - 1; i >= newChildren.length; i--) {
      updateElement(existingEl, null, oldChildren[i], i);
    }
  }
}

// Only a different type, text, tag or key needs a new DOM node; attributes and children are patched in place
function changed(node1, node2) {
  if (typeof node1 !== typeof node2) return true;
  if (typeof node1 === 'string') return node1 !== node2;
  return node1.tag !== node2.tag || node1.attrs?.key !== node2.attrs?.key;
}

// Same rules as VNode.render(): on* = listener, value/checked = properties, key is not rendered
function updateAttributes(el, newAttrs = {}, oldAttrs = {}) {
  for (const [key, value] of Object.entries(oldAttrs)) {
    if (key in newAttrs) continue;
    if (key.startsWith("on") && typeof value === "function") {
      el.removeEventListener(key.slice(2).toLowerCase(), value);
    } else {
      el.removeAttribute(key);
    }
  }

  for (const [key, value] of Object.entries(newAttrs)) {
    const old = oldAttrs[key];
    if (key === "key") continue;
    // value/checked are compared with the live element, the user may have changed it
    if (key === "value" && el.tagName === "INPUT") {
      if (el.value !== value) el.value = value;
    } else if (key === "checked" && el.tagName === "INPUT") {
      el.checked = Boolean(value);
    } else if (value === old) {
      continue;
    } else if (key.startsWith("on") && typeof value === "function") {
      if (typeof old === "function") el.removeEventListener(key.slice(2).toLowerCase(), old);
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      el.setAttribute(key, value);
      // Same as VNode.render(): blur doesn't bubble, the element forwards it to the registry
      if (key === "data-onblur") el.onblur = (e) => EventRegistry.active.dispatch("blur", e);
    }
  }
}
