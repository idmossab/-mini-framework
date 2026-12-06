# ANALYSIS — mini-framework + TodoMVC

Audit date: 2026-12-06. Statuses marked "(fix N)" were re-tested after that fix.

**How it was tested.** The repo root was served with `python3 -m http.server` and opened in headless Chrome. Clicks and keystrokes were real, sent through the DevTools protocol.
1. First, `index.html` was opened as it is today, the way an auditor would see it.
2. Then, because that page is blank, the correct files were loaded into the same page in the right order: `framework/*.js`, then `todo-app.js` and `style.css`. All the behavior tests below ran on that page.

> The project brief itself was never provided (only a placeholder). The checks follow the 8 points and the extra observations from the request.

## Status table

| # | Requirement | Status | Proof (file) | Note |
|---|---|---|---|---|
| 1a | Elements created from objects (tag, attrs, children) | DONE | `framework/vdom.js:1-34` | `new VNode(tag, attrs, children)`, `render()` builds the real element. |
| 1b | Nesting, attributes, events in the element API | DONE | `framework/vdom.js:11-30` | Children can be VNodes or strings. `value`/`checked` are set as properties. `on*` functions are supported. |
| 1c | Updates reach the real DOM through a diff | DONE (fix 2) | `framework/VDOMmanager.js` | Re-tested: changing one text only touches that text; `<h1>` and unchanged nodes are kept. Attributes are updated in place. |
| 1d | Diff with an unchanged tree | DONE (fix 2) | `framework/VDOMmanager.js` | Re-tested: an identical tree leaves the DOM and its nodes as they were. |
| 1e | Stable handler ids | DONE (fix 3) | `todo-app.js:19-22, 257` | Fixed names (`new_todo_keydown`, `new_todo_input`, `toggle_all`, `clear_completed`). Re-tested: the attributes stay the same across renders. |
| 1f | Keyed list diff | DONE (fix 2) | `framework/VDOMmanager.js` | Replaced with index matching. A different `key` replaces the node. Re-tested: removing items 2 and 3 of 4 leaves the right ones. |
| 2a | Routing: URL changes with user actions, state follows | DONE | `framework/router.js`, `todo-app.js:303-325` | Tested: clicking All/Active/Completed sets `#/`, `#/active`, `#/completed`, and the list and `a.selected` follow. |
| 2b | Back/forward and reload on a route | DONE | `framework/router.js:9-10` | Tested: Back and Forward restore the filter. Reloading on `#/active` or `#/completed` opens the right filter. Todos are not kept across a reload (no localStorage). |
| 2c | Unknown route / 404 | DONE (fix 9) | `todo-app.js:9-15`, `/404` route, `framework/router.js:28` | Re-tested: `#/nope` shows the 404 page rendered by `App`; going to `#/`, Back, or reloading brings the app back with its todos. |
| 3 | One global state reachable everywhere; change → re-render | DONE (fix 10) | `framework/VDOMmanager.js:9-20`, `todo-app.js:269-283` | Re-tested: `app.state` is the only state; routes and events all go through `app.setState`, and the view follows. |
| 4a | Framework event API used by the app | DONE | `framework/eventhandler.js`, `todo-app.js` | The app registers handlers with `eventRegistry.register` and `data-on*`. No `addEventListener` or `onclick` is used in `todo-app.js`. |
| 4b | No direct DOM access in the app | DONE (fix 5, 9) | `todo-app.js` | No `querySelector`, `innerHTML` or registry internals left. The only DOM call is `document.getElementById("app")` to get the mount point. |
| 4c | Click latency | DONE (fix 6) | `framework/eventhandler.js` (`init`) | Re-tested: clicks are dispatched right away; double-click uses the native `dblclick` event. |
| 4d | `blur` events | DONE (fix 5) | `framework/vdom.js:20-21`, `framework/VDOMmanager.js:122-123` | `blur` doesn't bubble, so elements with `data-onblur` get `el.onblur`, which forwards to the registry (`EventRegistry.active`). No `addEventListener` in `eventhandler.js`. |
| 4e | Handler cleanup | PARTIAL (fix 3, 5) | `todo-app.js` | Re-tested: the count stays flat, and "outside click" handlers are gone. Still left: handlers of deleted todos stay in the registry (small, harmless). |
| 4f | `scroll` events | DONE (fix 15) | `framework/vdom.js`, `framework/VDOMmanager.js`, `framework/eventhandler.js` | Re-tested: an element with `data-onscroll` calls its handler when scrolled, also when the attribute is added later by the diff. Page scroll: calls the handler registered as `"page"`. |
| 5a | HTML structure / classes / ids | DONE (fix 1, 11) | `index.html`, `todo-app.js:72-202` | Matches the official TodoMVC: `todoapp`, `new-todo`, `toggle-all`, `todo-list`, `li.completed/.editing`, `view`, `toggle`, `destroy`, `edit`, `footer`, `todo-count` + `<strong>`, `filters` with `a.selected`, `<footer class="info">`, title "TodoMVC" (fix 1). Re-tested: `toggle-all` and `ul.todo-list` stay when the current filter is empty (fix 11). |
| 5b | "1 item left" / "2 items left" | DONE | `todo-app.js:237-240` | Tested: "1 item left", "2 items left", "0 items left". |
| 5c | main + footer hidden with no todos | DONE | `todo-app.js:66, 232` | Tested. |
| 5d | Clear completed hidden when nothing is completed | DONE (fix 7) | `todo-app.js:221` | Re-tested: hidden with 0 completed, shown when one is completed, hidden again after clearing. |
| 5e | Add with Enter (trimmed, empty ignored) | DONE (fix 8) | `todo-app.js:24-37` | Re-tested: one-character todos are added, the state follows the box after erasing, "  hello  " is saved as "hello", and empty or spaces-only input is ignored. |
| 5f | Toggle / toggle all / delete | DONE (fix 6) | `todo-app.js:41-48, 90-101` | Re-tested: all three apply immediately. |
| 5g | Double-click to edit | DONE (fix 4) | `framework/vdom.js:23-24` | Re-tested: the edit input gets focus right after the double-click, with the caret at the end, and keeps it while typing. |
| 5h | Enter saves / Escape cancels / empty edit deletes | DONE (fix 4) | `todo-app.js:151-190` | Re-tested without clicking into the box: Enter saves, Escape cancels, an empty edit deletes. |
| 5i | Blur / click outside saves | DONE (fix 5) | `todo-app.js:150-155, 188` | Re-tested: click outside and Tab save, an empty edit plus blur deletes, Escape still cancels, Enter saves once, and double-clicking another todo saves the first. |
| 5j | Filters | DONE | `todo-app.js:241-254` | See 2a. |
| 6 | Documentation with examples + "why" | PARTIAL | `framework/README.md` | It has examples for creating an element, nesting, attributes, `onClick`, the registry, and a "why" section. But lines 15-227 are a different `VDOMManager`/`updateElement`/`reconcileKeyedChildren`/`updateAttributes` pasted into the middle of a sentence. None of that code exists in the repo. The file names in "File Structure" are wrong, "Only changed parts are updated" is false, and there is no "how to run". |
| 7 | Runs from repo root with clear instructions | BROKEN | `index.html` | Tested: the page shows only "fff". 404s for `vdom.js`, `VDOMmanager.js`, `main.js` (wrong paths, and `main.js` doesn't exist). `router.js`, `eventhandler.js`, `todo-app.js` and `style.css` are never loaded. `todo-app.js` ignores `#app` and appends its own `<div>`. There are no run instructions at the root. |
| 8a | Console errors | BROKEN | `index.html` | Three 404s on load (see 7). After loading the right files, there were no exceptions in any test. |
| 8b | Console noise | DONE (fix 12) | `framework/VDOMmanager.js` | Re-tested: no `console.log` output while using the app. The only console call left is the `console.warn` for unsupported event types in `eventhandler.js`. |
| 8c | 404 kills the app | DONE (fix 9) | `todo-app.js` | See 2c. |

## Fixes, in order (each one small and approvable on its own)

1. **`index.html`: make it run from the root.**
   - Load `framework/vdom.js`, `framework/VDOMmanager.js`, `framework/router.js`, `framework/eventhandler.js`, then `todo-app.js`.
   - Link `style.css`, remove "fff", set the title to "TodoMVC", and add `<footer class="info">` after `#app`.
   - In `todo-app.js:296-297`, mount into `document.getElementById("app")` instead of creating a `<div>`, so the info footer stays below the app.
2. **Diff: fix `updateElement` / `changed` in `framework/VDOMmanager.js`.** These three changes depend on each other, so I'd apply and test them together. Smallest version:
   - a. `changed()`: compare only type, text and tag. Drop the children loop (lines 125-133) and the attribute comparison.
   - b. When the tag is the same, update attributes **in place** (set or remove; `value`/`checked` as properties; swap `on*` functions). This is about 12 lines, and it is what README already describes. It keeps focus in inputs.
   - c. Children: compare by index (`oldChildren[i]`), then remove extra DOM children from the end, going backwards. This replaces the broken keyed lookup and string/number removal (lines 74-106). `key` stays a harmless attribute.
3. **Stable handler ids in `todo-app.js`** (`"new_todo_keydown"`, `"new_todo_input"`, `"toggle_all"`, `"clear_completed"` instead of `+ Date.now()`). Handlers then overwrite each other instead of piling up.
4. **Focus for edit input**: in `framework/vdom.js`, when an element has `autofocus`, focus it once it is in the DOM (one line, e.g. `queueMicrotask(() => el.focus())`).
5. **Blur**: in `framework/eventhandler.js:62`, dispatch `"blur"` from `focusout` (which bubbles) instead of `onblur`. In `todo-app.js`, put `data-onblur` on `.edit` with the same save logic as Enter, ignoring it when not editing (so Escape still cancels). Delete the `setTimeout`/outside-click/`querySelector`/`router.getState` block (lines 110-142) and the two cleanup loops (173-177, 184-188).
6. **Click latency**: in `framework/eventhandler.js`, dispatch `click` immediately and wire the native `dblclick` (`document.ondblclick`). The hand-made detection (lines 35-53) is no longer needed.
7. **Clear completed**: `completedCount > 0` (`todo-app.js:255`).
8. **One-character todos**: drop `checkLen` and always `setState({ input: e.target.value })` (`todo-app.js:36-38, 282-284`).
9. **404**: render the 404 as a VNode from `App` when `filter === "404"`, with a link back to `#/`, instead of `document.body.innerHTML` (`todo-app.js:316-324`). Going back to `#/` then restores the app.
10. **One state**: routes call only `app.setState({ filter })`. Remove the Router-state copy and the `app.setState` override (`todo-app.js:304-316, 329-337`). The Router class itself stays unchanged.
11. **Official structure detail**: keep `toggle-all` and `ul.todo-list` whenever `todos.length > 0`, even if the current filter is empty (`todo-app.js:68, 78`).
12. **Remove the `console.log` calls** in `framework/VDOMmanager.js`.
13. **Docs**:
    - In `framework/README.md`: remove the pasted foreign code (lines 15-227), fix the file names, describe the real diff and the `data-on*` registry, and add "how to run": open `index.html`, or `python3 -m http.server` at the root.
    - Optionally add a short root `README.md` that points to it.

14. **Persistence**: save `todos` to `localStorage` on every `setState` and read them back into `initialState`, like the official TodoMVC, so todos survive a reload.
15. **Scroll**: `scroll` doesn't bubble, so elements with `data-onscroll` get `el.onscroll`, which forwards to the registry (same as blur). Page scroll calls the handler registered under the id `"page"`.
