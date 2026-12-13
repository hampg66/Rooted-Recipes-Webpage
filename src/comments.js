// comments on the recipe pages
import {api} from "./common.js";
import {resized} from "./data.js";

let recipeId = null;
let comments = [];
let editingId = null; // the comment being edited

const section = document.getElementById("comments-section");
const heading = document.getElementById("comments-heading");
const form = document.getElementById("comment-form");
const input = document.getElementById("comment-input");
const loginPrompt = document.getElementById("comment-login");
const message = document.getElementById("comment-message");
const list = document.getElementById("comments");

// throws an error with a message
async function send(path, method, content) {
  let reply;
  try {
    reply = await api(path, {
      method,
      body: content === undefined ? undefined : JSON.stringify({content}),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again later.");
  }
  if (reply.ok) return reply.body;
  if (reply.status === 401) throw new Error("Please log in again first.");
  throw new Error(
    reply.body?.error ?? "Something went wrong. Please try again.",
  );
}

async function attempt(button, change) {
  button.disabled = true;
  message.textContent = "";
  try {
    await change();
    renderComments();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

// ---------- Rendering ----------
// uses textContent to avoid HTML injections
function makeElement(tag, className, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

function makeButton(text, className, onClick) {
  const btn = makeElement("button", className, text);
  btn.type = "button";
  btn.addEventListener("click", () => onClick(btn));
  return btn;
}

function formatDate(date) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function makeInitial(comment) {
  return makeElement("span", "avatar", comment.username[0].toUpperCase());
}

function makeAvatar(comment) {
  if (!comment.picture) return makeInitial(comment);
  const img = makeElement("img", "avatar");
  img.alt = "";
  img.onerror = () => img.replaceWith(makeInitial(comment));
  img.src = resized(comment.picture, 100);
  return img;
}

function makeEditor(comment) {
  const editor = makeElement("div", "comment-editor");
  const box = makeElement("textarea", "comment-box");
  box.value = comment.content;
  box.rows = 3;
  box.maxLength = input.maxLength;
  box.setAttribute("aria-label", "Edit your comment");

  const actions = makeElement("div", "comment-actions");
  actions.append(
    makeButton("Save", "btn-green", (btn) =>
      attempt(btn, async () => {
        const updated = await send(
          `/api/comments/${comment.id}`,
          "PUT",
          box.value.trim(),
        );
        comments = comments.map((c) => (c.id === comment.id ? updated : c));
        editingId = null;
      }),
    ),
    makeButton("Cancel", "btn-grey", () => {
      editingId = null;
      message.textContent = "";
      renderComments();
    }),
  );
  editor.append(box, actions);
  return editor;
}

function makeComment(comment) {
  const li = makeElement("li", "comment");
  const top = makeElement("p", "comment-top");
  const edited = comment.edited ? " (edited)" : "";
  top.append(
    makeElement("b", "", comment.username),
    ` · ${formatDate(comment.created_at)}${edited}`,
  );
  const avatar = makeAvatar(comment);
  avatar.setAttribute("aria-hidden", "true");
  const header = makeElement("div", "comment-header");
  header.append(avatar, top);
  li.append(header);

  if (editingId === comment.id) {
    li.append(makeEditor(comment));
    return li;
  }

  li.append(makeElement("p", "comment-text", comment.content));
  if (!comment.is_owner) return li;

  const actions = makeElement("div", "comment-actions");
  actions.append(
    makeButton("Edit", "comment-btn", () => {
      editingId = comment.id;
      renderComments();
      list.querySelector(".comment-box").focus();
    }),
    makeButton("Delete", "comment-btn", (btn) => {
      if (!confirm("Delete this comment? This can't be undone.")) return;
      attempt(btn, async () => {
        await send(`/api/comments/${comment.id}`, "DELETE");
        comments = comments.filter((c) => c.id !== comment.id);
      });
    }),
  );
  li.append(actions);
  return li;
}

function renderComments() {
  heading.textContent = `Comments (${comments.length})`;
  document.getElementById("no-comments").hidden = comments.length > 0;
  list.replaceChildren(...comments.map(makeComment));
}

// ---------- Adding a comment ----------
form.addEventListener("submit", (e) => {
  e.preventDefault();
  attempt(e.submitter, async () => {
    const content = input.value.trim();
    const added = await send(
      `/api/recipes/${recipeId}/comments`,
      "POST",
      content,
    );
    comments.unshift(added);
    form.reset();
  });
});

// only logged-in users can add comments
export function showCommentForm(loggedIn) {
  form.hidden = !loggedIn;
  loginPrompt.hidden = loggedIn;
}

export async function loadComments(id) {
  recipeId = encodeURIComponent(id);
  section.hidden = false;
  try {
    comments = await send(`/api/recipes/${recipeId}/comments`, "GET");
    renderComments();
  } catch {
    message.textContent = "Could not load the comments.";
  }
}
