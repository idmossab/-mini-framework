class VNode {
  constructor(tag, attrs = {}, children = []) {
    this.tag = tag.toLowerCase();
    this.attrs = attrs;
    this.children = children;
  }

  render() {
    const el = document.createElement(this.tag);

    for (const [key, value] of Object.entries(this.attrs)) {
      if (key.startsWith("on") && typeof value === "function") {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === "value" && el.tagName === "INPUT") {
        el.value = value;
      } else if (key === "checked" && el.tagName === "INPUT") {
        el.checked = Boolean(value);
      } else if (key !== "key" && key !== "autofocus") {
        el.setAttribute(key, value);
        // blur doesn't bubble to document: the element forwards it to the registry
        if (key === "data-onblur") el.onblur = (e) => EventRegistry.active.dispatch("blur", e);
        if (key === "data-onscroll") el.onscroll = (e) => EventRegistry.active.dispatch("scroll", e);
      }
    }

    // The autofocus attribute only works on page load; focus after the current update has inserted el
    if (this.attrs.autofocus) queueMicrotask(() => el.focus());

    this.children.forEach((child) => {
      if (child === null || child === undefined) return;
      if (typeof child === "string") {
        el.appendChild(document.createTextNode(child));
      } else {
        el.appendChild(child.render());
      }
    });

    return el;
  }
}
