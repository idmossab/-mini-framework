# ANALYSIS — mini-framework + TodoMVC

Audit date: 2026-12-06. No code was changed.

**How it was tested.** The repo root was served with `python3 -m http.server` and opened in headless Chrome. Clicks and keystrokes were real, sent through the DevTools protocol.
1. First, `index.html` was opened as it is today, the way an auditor would see it.
2. Then, because that page is blank, the correct files were loaded into the same page in the right order: `framework/*.js`, then `todo-app.js` and `style.css`. All the behavior tests below ran on that page.

> The project brief itself was never provided (only a placeholder). The checks follow the 8 points and the extra observations from the request.

## Status table

| # | Requirement | Status | Proof (file) | Note |
|---|---|---|---|---|
| 1a | Elements created from objects (tag, attrs, children) | DONE | `framework/vdom.js:1-34` | `new VNode(tag, attrs, children)`, `render()` builds the real element. |
| 1b | Nesting, attributes, events in the element API | DONE | `framework/vdom.js:11-30` | Children can be VNodes or strings. `value`/`checked` are set as properties. `on*` functions are supported. |
| 1c | Updates reach the real DOM through a diff | BROKEN | `framework/VDOMmanager.js:35-136` | Tested: any change (even toggling one todo) replaces the **whole** tree, because `changed()` also compares all children recursively and every attribute. |
| 1d | Diff with an unchanged tree | BROKEN | `framework/VDOMmanager.js:96-106` | Tested: `updateElement` with an identical tree **erases the DOM** (`<div><h1>…</h1><p>x</p><ul>…</ul></div>` became `<div><p></p></div>`). Keys from `for…in` are strings, while `newDomChildren` holds numbers. Today this is hidden only by 1e. |
| 1e | Stable handler ids | BROKEN | `todo-app.js:20-22, 257` | Ids use `Date.now()`, so the root's attributes change on every render. That always triggers a full replace, which hides 1d but causes 1c and loses focus. |
| 1f | Keyed list diff | BROKEN | `framework/VDOMmanager.js:78-106` | Removing 2 items at once removes the wrong DOM nodes: indexes shift after the first `removeChild`, and a new child is diffed against the DOM node at the old index. Masked today by the full replace. |
| 2a | Routing: URL changes with user actions, state follows | DONE | `framework/router.js`, `todo-app.js:303-325` | Tested: clicking All/Active/Completed sets `#/`, `#/active`, `#/completed`, and the list and `a.selected` follow. |
| 2b | Back/forward and reload on a route | DONE | `framework/router.js:9-10` | Tested: Back and Forward restore the filter. Reloading on `#/active` or `#/completed` opens the right filter. Todos are not kept across a reload (no localStorage). |
| 2c | Unknown route / 404 | BROKEN | `todo-app.js:316-324` | Tested: `#/nope` redirects to `#/404`, which replaces `document.body.innerHTML`. Going back to `#/` leaves the page empty, and the app never comes back. |
| 3 | One global state reachable everywhere; change → re-render | PARTIAL | `framework/VDOMmanager.js:9-20`, `todo-app.js:327-337` | `app.state`/`app.setState` works and re-renders. The Router keeps a **second copy** of the state, and the app overrides `app.setState` to keep the two in sync. `todo-app.js:117` reads `router.getState().editText`, which is always `""`. |
| 4a | Framework event API used by the app | DONE | `framework/eventhandler.js`, `todo-app.js` | The app registers handlers with `eventRegistry.register` and `data-on*`. No `addEventListener` or `onclick` is used in `todo-app.js`. |
| 4b | No direct DOM access in the app | BROKEN | `todo-app.js:115, 137, 173-188, 318` | `document.querySelector('.edit')`, `document.body.innerHTML = …`, and `delete eventRegistry.handlers.click[...]` reaches into the framework's internals. |
| 4c | Click latency | BROKEN | `framework/eventhandler.js:35-57` | Tested: every click is applied 300 ms late (toggle, destroy, filters, clear), because double-click detection is done by hand. The native `dblclick` is never wired up. |
| 4d | `blur` events | BROKEN | `framework/eventhandler.js:62` | `blur` doesn't bubble, so `document.onblur` never fires for elements. `"blur"` appears in `supportedEvents` but can never be dispatched. |
| 4e | Handler cleanup | BROKEN | `todo-app.js:20-22, 112, 257` | Tested: registered handlers went from 20 to 68 in one short session. Timestamp ids and "outside click" ids are never removed. |
| 5a | HTML structure / classes / ids | PARTIAL | `todo-app.js:50-279` | Matches the official TodoMVC: `todoapp`, `new-todo`, `toggle-all`, `todo-list`, `li.completed/.editing`, `view`, `toggle`, `destroy`, `edit`, `footer`, `todo-count` + `<strong>`, `filters` with `a.selected`. Missing: `<footer class="info">`, and the title is "VDOM Test". Unlike the official app, `toggle-all` and `ul.todo-list` disappear when the current filter is empty. |
| 5b | "1 item left" / "2 items left" | DONE | `todo-app.js:237-240` | Tested: "1 item left", "2 items left", "0 items left". |
| 5c | main + footer hidden with no todos | DONE | `todo-app.js:66, 232` | Tested. |
| 5d | Clear completed hidden when nothing is completed | BROKEN | `todo-app.js:255` | `completedCount >= 0` is always true. Tested: shown with 0 completed. Clicking it works. |
| 5e | Add with Enter (trimmed, empty ignored) | BROKEN | `todo-app.js:24-39, 282-284` | Tested: (1) the input **loses focus after the 2nd character** (full re-render), so Enter goes nowhere until you click back in. (2) One-character todos can't be added (`checkLen`). (3) Erasing down to 1 character leaves the old 2-character value in state, so Enter adds text that isn't in the box. Trim and empty-ignore work when focus is kept. |
| 5f | Toggle / toggle all / delete | PARTIAL | `todo-app.js:41-48, 90-101` | All three work, with a 300 ms delay (4c). |
| 5g | Double-click to edit | PARTIAL | `todo-app.js:104-143, 218-224` | Edit mode opens, but the edit input **is not focused**: `autofocus` only works at page load. Typing in it loses focus after each key (1c). |
| 5h | Enter saves / Escape cancels / empty edit deletes | DONE* | `todo-app.js:151-190` | Tested, all correct, *but only after clicking into the edit box again (5g). |
| 5i | Blur / click outside saves | BROKEN | `todo-app.js:110-142` | Tested: neither saves. The "outside click" handler is registered under an id that no element carries in `data-onclick`, so it never runs. If it did run, it would read `router.getState().editText` (`""`) and delete the todo. |
| 5j | Filters | DONE | `todo-app.js:241-254` | See 2a. |
| 6 | Documentation with examples + "why" | PARTIAL | `framework/README.md` | It has examples for creating an element, nesting, attributes, `onClick`, the registry, and a "why" section. But lines 15-227 are a different `VDOMManager`/`updateElement`/`reconcileKeyedChildren`/`updateAttributes` pasted into the middle of a sentence. None of that code exists in the repo. The file names in "File Structure" are wrong, "Only changed parts are updated" is false, and there is no "how to run". |
| 7 | Runs from repo root with clear instructions | BROKEN | `index.html` | Tested: the page shows only "fff". 404s for `vdom.js`, `VDOMmanager.js`, `main.js` (wrong paths, and `main.js` doesn't exist). `router.js`, `eventhandler.js`, `todo-app.js` and `style.css` are never loaded. `todo-app.js` ignores `#app` and appends its own `<div>`. There are no run instructions at the root. |
| 8a | Console errors | BROKEN | `index.html` | Three 404s on load (see 7). After loading the right files, there were no exceptions in any test. |
| 8b | Console noise | PARTIAL | `framework/VDOMmanager.js:10, 43, 46, 51, 58, 64, 102` | 39 `console.log` lines in one short session. |
| 8c | 404 kills the app | BROKEN | `todo-app.js:318` | See 2c. |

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
