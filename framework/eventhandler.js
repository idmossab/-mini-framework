class EventRegistry {
  constructor() {
    this.handlers = {};
    this.supportedEvents = ["click", "keydown", "scroll", "dblclick", "input", "change", "blur"];
    for (const type of this.supportedEvents) {
      this.handlers[type] = {};
    }
  }

  register(type, id, fn) {
    if (!this.handlers[type]) {
      console.warn(`Unsupported event type: ${type}`);
      return;
    }
    this.handlers[type][id] = fn;
  }

  dispatch(type, event) {
    let target = event.target;
    while (target && target !== document) {
      const handlerId = target.getAttribute(`data-on${type}`);
      if (handlerId && this.handlers[type][handlerId]) {
        this.handlers[type][handlerId](event);
        break;
      }
      target = target.parentElement;
    }
  }

  init() {
    const self = this;
    EventRegistry.active = this; // vdom.js forwards blur (which doesn't bubble) to it
    document.onclick = (e) => self.dispatch("click", e);
    document.ondblclick = (e) => self.dispatch("dblclick", e);
    document.onkeydown = (e) => self.dispatch("keydown", e);
    document.onscroll = (e) => self.handlers.scroll["page"]?.(e);
    document.oninput = (e) => self.dispatch("input", e);
    document.onchange = (e) => self.dispatch("change", e);
    document.onblur = (e) => self.dispatch("blur", e);
  }
}