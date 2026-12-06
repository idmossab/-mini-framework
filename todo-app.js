const ENTER_KEY = 13;
const ESCAPE_KEY = 27;
const eventRegistry = new EventRegistry();
eventRegistry.init();

function App(state, setState) {
  const { todos, filter, input, editingId, editText } = state;

  if (filter === "404") {
    return new VNode("div", { class: "not-found" }, [
      new VNode("h1", {}, ["404"]),
      new VNode("p", {}, ["Page Not Found"]),
      new VNode("a", { href: "#/" }, ["Back to todos"]),
    ]);
  }

  const filtered = todos.filter((todo) => {
    if (filter === "active") return !todo.completed;
    if (filter === "completed") return todo.completed;
    return true;
  });

  const activeTodoCount = todos.filter((t) => !t.completed).length;
  const completedCount = todos.length - activeTodoCount;
  const allCompleted = todos.length > 0 && activeTodoCount === 0;

  // Fixed IDs: each render overwrites the previous handler instead of adding a new one
  const inputKeyDownId = "new_todo_keydown";
  const inputOnInputId = "new_todo_input";
  const toggleAllId = "toggle_all";

  eventRegistry.register("keydown", inputKeyDownId, (e) => {
    if (e.keyCode === ENTER_KEY && input.trim()) {
      const newTodo = {
        id: Date.now(),
        title: input.trim(),
        completed: false,
      };
      setState({ todos: [...todos, newTodo], input: "" });
    }
  });

  eventRegistry.register("input", inputOnInputId, (e) => {
    setState({ input: e.target.value });
  });

  eventRegistry.register("click", toggleAllId, (e) => {
    const shouldComplete = !allCompleted;
    const newTodos = todos.map((todo) => ({
      ...todo,
      completed: shouldComplete,
    }));
    setState({ todos: newTodos });
  });

  return new VNode(
    "section",
    { class: "todoapp" },
    [
      new VNode("header", { class: "header" }, [
        new VNode("h1", {}, ["todos"]),
        new VNode("input", {
          class: "new-todo",
          placeholder: "What needs to be done?",
          autofocus: "true",
          value: input,
          "data-onkeydown": inputKeyDownId,
          "data-oninput": inputOnInputId,
        }),
      ]),

      todos.length > 0 
        ? new VNode("section", { class: "main" }, [
            ...(filtered.length > 0 ? [
              new VNode("input", {
                id: "toggle-all",
                class: "toggle-all",
                type: "checkbox",
                checked: allCompleted,
                "data-onclick": toggleAllId,
              }),
              new VNode("label", { for: "toggle-all" }, ["Mark all as complete"]),
            ] : []),
            filtered.length > 0 ? new VNode(
              "ul",
              { class: "todo-list" },
              filtered.map((todo) => {
                const toggleId = "toggle_" + todo.id;
                const destroyId = "destroy_" + todo.id;
                const labelDoubleClickId = "label_dblclick_" + todo.id;
                const editKeyDownId = "edit_keydown_" + todo.id;
                const editInputId = "edit_input_" + todo.id;
                const editBlurId = "edit_blur_" + todo.id;

                const isEditing = editingId === todo.id;

                eventRegistry.register("click", destroyId, (e) => {
                  e.stopPropagation();
                  const newTodos = todos.filter((t) => t.id !== todo.id);
                  setState({ todos: newTodos });
                });

                eventRegistry.register("click", toggleId, (e) => {
                  const newTodos = todos.map((t) =>
                    t.id === todo.id ? { ...t, completed: !t.completed } : t
                  );
                  setState({ todos: newTodos });
                });

                // Double click to edit
                eventRegistry.register("dblclick", labelDoubleClickId, (e) => {
                  setState({ 
                    editingId: todo.id, 
                    editText: todo.title 
                  });
                });

                // Handle edit input
                eventRegistry.register("input", editInputId, (e) => {
                  setState({ editText: e.target.value });
                });

                // Save the edit (Enter or blur); empty text deletes the todo
                const saveEdit = () => {
                  const trimmedText = editText.trim();
                  if (trimmedText) {
                    const newTodos = todos.map((t) =>
                      t.id === todo.id ? { ...t, title: trimmedText } : t
                    );
                    setState({ 
                      todos: newTodos, 
                      editingId: null, 
                      editText: "" 
                    });
                  } else {
                    // Delete todo if text is empty
                    const newTodos = todos.filter((t) => t.id !== todo.id);
                    setState({ 
                      todos: newTodos, 
                      editingId: null, 
                      editText: "" 
                    });
                  }
                };

                // Handle edit keydown (Enter/Escape)
                eventRegistry.register("keydown", editKeyDownId, (e) => {
                  if (e.keyCode === ENTER_KEY) {
                    saveEdit();
                  } else if (e.keyCode === ESCAPE_KEY) {
                    setState({ 
                      editingId: null, 
                      editText: "" 
                    });
                  }
                });

                // Blur saves, unless Enter/Escape already ended the edit (removing the input also blurs it)
                eventRegistry.register("blur", editBlurId, (e) => {
                  if (app.state.editingId === todo.id) saveEdit();
                });

                const liClass = [];
                if (todo.completed) liClass.push("completed");
                if (isEditing) liClass.push("editing");

                return new VNode(
                  "li",
                  {
                    class: liClass.join(" "),
                    key: todo.id,
                  },
                  [
                    new VNode("div", { class: "view" }, [
                      new VNode("input", {
                        class: "toggle",
                        type: "checkbox",
                        checked: todo.completed,
                        "data-onclick": toggleId,
                      }),
                      new VNode("label", {
                        "data-ondblclick": labelDoubleClickId,
                      }, [todo.title]),
                      new VNode("button", {
                        class: "destroy",
                        "data-onclick": destroyId,
                      }),
                    ]),
                    isEditing ? new VNode("input", {
                      class: "edit",
                      value: editText,
                      "data-onkeydown": editKeyDownId,
                      "data-oninput": editInputId,
                      "data-onblur": editBlurId,
                      autofocus: "true",
                    }) : null,
                  ].filter(Boolean)
                );
              })
            ) : null,
          ].filter(Boolean))
        : null,

      todos.length > 0
        ? new VNode(
            "footer",
            { class: "footer" },
            [
              new VNode("span", { class: "todo-count" }, [
                new VNode("strong", {}, [activeTodoCount.toString()]),
                ` item${activeTodoCount !== 1 ? "s" : ""} left`,
              ]),
              new VNode("ul", { class: "filters" }, [
                ...["all", "active", "completed"].map((f) => {
                  return new VNode("li", {}, [
                    new VNode(
                      "a",
                      {
                        class: filter === f ? "selected" : "",
                        href: `#/${f === "all" ? "" : f}`,
                      },
                      [f[0].toUpperCase() + f.slice(1)]
                    ),
                  ]);
                }),
              ]),
              completedCount > 0
                ? (() => {
                    const clearId = "clear_completed";
                    eventRegistry.register("click", clearId, (e) => {
                      e.preventDefault();
                      setState({
                        todos: todos.filter((todo) => !todo.completed),
                      });
                    });

                    return new VNode(
                      "button",
                      {
                        class: "clear-completed",
                        "data-onclick": clearId,
                      },
                      ["Clear completed"]
                    );
                  })()
                : null,
            ].filter(Boolean)
          )
        : null,
    ].filter(Boolean)
  );
}

// Initial state
const initialState = {
  todos: [],
  filter: "all",
  input: "",
  editingId: null,
  editText: "",
};

// App container from index.html
const appContainer = document.getElementById("app");

const app = new VDOMManager(appContainer, App, initialState);
app.mount();

// Route handlers that update the filter
const routes = {
  "/": (state, setState) => {
    setState({ filter: "all" });
    app.setState({ ...app.state, filter: "all" });
  },
  "/active": (state, setState) => {
    setState({ filter: "active" });
    app.setState({ ...app.state, filter: "active" });
  },
  "/completed": (state, setState) => {
    setState({ filter: "completed" });
    app.setState({ ...app.state, filter: "completed" });
  },
  "/404": (state, setState) => {
    setState({ filter: "404" });
    app.setState({ ...app.state, filter: "404" });
  }
};

const router = new Router(routes, initialState);

// Override app's setState to also update router state when needed
const originalSetState = app.setState;
app.setState = (newState) => {
  // Update router state if filter changed
  if (newState.filter && newState.filter !== router.getState().filter) {
    router.setState(newState);
  }
  originalSetState.call(app, newState);
};