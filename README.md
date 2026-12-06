# Mini framework

A small JavaScript framework with no libraries. It has four parts, each in its own file, loaded as plain `<script>` tags in this order:

```html
<script src="framework/vdom.js"></script>
<script src="framework/VDOMmanager.js"></script>
<script src="framework/router.js"></script>
<script src="framework/eventhandler.js"></script>
```

| File | Class | What it does |
|---|---|---|
| `vdom.js` | `VNode` | Describes an element as an object: tag, attributes, children. `render()` builds the real DOM element. |
| `VDOMmanager.js` | `VDOMManager` | Holds the app state. On every `setState` it renders the app again and updates the real DOM with a diff (`updateElement`). |
| `router.js` | `Router` | Hash routes (`#/`, `#/active`, ...). Runs a function when the URL changes. |
| `eventhandler.js` | `EventRegistry` | Events by id: an element carries `data-on<event>="<id>"`, and the registry calls the function registered under that id. |

## How to run

The TodoMVC example runs from the root of the repo:

- open `index.html` in a browser, or
- run `python3 -m http.server` at the root and open http://localhost:8000

## Creating an element

```js
const title = new VNode("h1", {}, ["todos"]);
document.body.appendChild(title.render());
```

`new VNode(tag, attrs, children)`. You don't usually call `render()` yourself: `VDOMManager` does it (see "Using the state").

## Adding attributes

Attributes go in the second argument:

```js
new VNode("input", {
  class: "new-todo",
  placeholder: "What needs to be done?",
  value: state.input,
  autofocus: "true",
});
```

- Most attributes are set with `setAttribute`.
- `value` and `checked` on an `<input>` are set as properties, so the field always shows the state.
- `key` is not rendered. The diff uses it to tell list items apart.
- `autofocus` focuses the element once it is in the page, even when it appears later (for example the edit field of a todo).

## Nesting elements

Children are VNodes or strings:

```js
new VNode("li", { class: "completed", key: todo.id }, [
  new VNode("div", { class: "view" }, [
    new VNode("input", { class: "toggle", type: "checkbox", checked: todo.completed }),
    new VNode("label", {}, [todo.title]),
    new VNode("button", { class: "destroy" }),
  ]),
]);
```

- `null` and `undefined` children are skipped, so `condition ? node : null` works.
- Numbers must be turned into strings: `[count.toString()]`.

## Creating an event

```js
const eventRegistry = new EventRegistry();
eventRegistry.init();

eventRegistry.register("click", "toggle_all", (e) => {
  setState({ todos: todos.map((t) => ({ ...t, completed: true })) });
});

new VNode("input", {
  class: "toggle-all",
  type: "checkbox",
  "data-onclick": "toggle_all",
});
```

- `register(type, id, fn)` stores the function, and the element gets `data-on<type>="<id>"`. The function receives the browser's event.
- Event types: `click`, `dblclick`, `keydown`, `input`, `change`, `blur`, `scroll`. An unknown type prints a `console.warn`.
- Registering the same id again replaces the function. Use a fixed id for a single element (`"toggle_all"`), and put the item's id in per-item ids (`"toggle_" + todo.id`).
- Never call `addEventListener` in the app: give the element a `data-on...` id instead.

Scroll works on any element with `data-onscroll`. For the page itself there is no element to mark, so page scroll calls the handler registered under the id `"page"`:

```js
eventRegistry.register("scroll", "page", (e) => {
  // the page was scrolled
});
```

Also supported: a function as an `on...` attribute, for example `new VNode("button", { onclick: () => { /* ... */ } }, ["Go"])`. `VNode` attaches it to the element directly. The main way, and the one the TodoMVC uses, is the `data-on*` registry above.

## Using the state

The whole app is one function of the state:

```js
function App(state, setState) {
  eventRegistry.register("click", "add_one", () => {
    setState({ count: state.count + 1 });
  });

  return new VNode("div", {}, [
    new VNode("strong", {}, [state.count.toString()]),
    new VNode("button", { "data-onclick": "add_one" }, ["+1"]),
  ]);
}

const app = new VDOMManager(document.getElementById("app"), App, { count: 0 });
app.mount();
```

- There is one state object, `app.state`, reachable from anywhere in the app.
- `setState(object)` merges the object into the state. `setState(fn)` replaces the state with `fn(state)`.
- After every `setState`, `App` runs again and the diff updates the page.

## Routing

```js
const routes = {
  "/": () => app.setState({ filter: "all" }),
  "/active": () => app.setState({ filter: "active" }),
  "/completed": () => app.setState({ filter: "completed" }),
  "/404": () => app.setState({ filter: "404" }),
};

const router = new Router(routes);
```

Links are plain anchors: `new VNode("a", { href: "#/active" }, ["Active"])`.

- The path is the hash without `#` (an empty hash is `/`).
- The matching function runs on page load and on every hash change, so links, Back/Forward and reloading on a route all work.
- For an unknown path, the router replaces the URL with `#/404` (if a `/404` route exists), so Back doesn't land on the bad URL again.
- Route functions also receive the router's own `(state, setState)`. The TodoMVC doesn't use them: it keeps a single state in `app`.

## Why it works this way

### Virtual DOM diff

`App` returns a whole new tree every time. `updateElement` compares it with the previous tree:

- different type, text, tag or `key` → the node is replaced;
- otherwise the attributes are updated on the existing element, the children are compared by index, and extra old children are removed from the end.

So elements that didn't change stay the same DOM nodes: typing in an input doesn't lose focus, and only what changed is touched. The limit: children are matched by index, so deleting the first item of a list rebuilds the items after it. That's fine for small lists like the TodoMVC.

### Event delegation on `document`

`init()` puts one handler per event type on `document` (`document.onclick`, `document.onkeydown`, ...). When an event happens, `dispatch` walks up from `event.target` to the first element with a `data-on<type>` id that is registered, and calls that function.

- Elements are created and replaced by the diff all the time. With delegation nothing has to be attached to them or removed from them.
- A VNode carries a plain string id rather than a function, so the diff compares simple attributes.

### Why blur and scroll are forwarded with `el.on...`

`blur` and `scroll` don't bubble, so a handler on `document` never sees them for an element. `focusout` bubbles, but browsers have no `document.onfocusout` property.

So when an element has `data-onblur` or `data-onscroll`, `render()` (and the diff, if the attribute is added later) sets `el.onblur` / `el.onscroll`, which forwards the event to the registry (`EventRegistry.active`, set by `init()`). The app still only writes `data-on...`.

## Example

`todo-app.js` at the root is a full TodoMVC built with this framework.
