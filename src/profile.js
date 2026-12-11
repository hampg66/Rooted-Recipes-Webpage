// profile page (must be logged in)
// TODO: save to the database, only localStorage for now
import {api, requireLogin, setupTheme, showMessage} from "./common.js";
import {resized} from "./data.js";
import {uploadPicture} from "./upload.js";

const PICTURE_SIZE = 512;

const form = document.getElementById("profile-form");
const picInput = document.getElementById("pic-input");
const picCircle = document.getElementById("pic-circle");
const removeBtn = document.getElementById("remove-pic");
const saveBtn = form.querySelector("button[type=submit]");
const placeholder = picCircle.innerHTML;

// a new file or its address
let newPicture;

function showPicture(src) {
  picCircle.style.backgroundImage = src ? `url(${JSON.stringify(src)})` : "";
  picCircle.innerHTML = src ? "" : placeholder;
  removeBtn.hidden = !src;
}

function setBusy(busy) {
  for (const el of [saveBtn, picInput, removeBtn]) el.disabled = busy;
}

// crops to a small square so big photos can still be uploaded
async function shrinkPicture(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE_SIZE;
  canvas.height = PICTURE_SIZE;

  const scale = PICTURE_SIZE / Math.min(bitmap.width, bitmap.height);
  const width = bitmap.width * scale;
  const height = bitmap.height * scale;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
  context.drawImage(
    bitmap,
    (PICTURE_SIZE - width) / 2,
    (PICTURE_SIZE - height) / 2,
    width,
    height,
  );
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No picture"))),
      "image/jpeg",
      0.85,
    );
  });
}

picInput.addEventListener("change", async () => {
  const file = picInput.files[0];
  if (!file) return;

  setBusy(true);
  try {
    newPicture = await shrinkPicture(file);
    showPicture(URL.createObjectURL(newPicture));
    showMessage("");
  } catch {
    showMessage("That picture can't be used. Try a JPG or PNG.", true);
  }
  picInput.value = "";
  setBusy(false);
});

removeBtn.addEventListener("click", () => {
  newPicture = null;
  showPicture(null);
});

async function loadProfile() {
  setBusy(true);
  if (!(await requireLogin())) return;

  try {
    const {ok, status, body} = await api("/api/profile");
    if (!ok || !body) throw new Error(`status ${status}`);
    form.elements.username.value = body.username;
    form.elements.name.value = body.display_name;
    form.elements.bio.value = body.bio;
    form.elements.food.value = body.favourite_food;
    showPicture(body.picture && resized(body.picture, 400));
    setBusy(false);
  } catch (error) {
    console.error("Could not load profile:", error);
    showMessage("Could not load your profile. Please try again later.", true);
  }
  delete document.documentElement.dataset.loading;
}

async function sendProfile() {
  try {
    return await api("/api/profile", {
      method: "PUT",
      body: JSON.stringify({
        display_name: form.elements.name.value.trim(),
        bio: form.elements.bio.value.trim(),
        favourite_food: form.elements.food.value.trim(),
        picture: newPicture,
      }),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again later.");
  }
}

async function saveProfile() {
  if (newPicture instanceof Blob) newPicture = await uploadPicture(newPicture);

  const {ok, status, body} = await sendProfile();
  if (ok) return;
  if (status === 401) {
    throw new Error("Please log in again to save your profile.");
  }
  throw new Error(
    body?.error ?? "Could not save your profile. Please try again.",
  );
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  setBusy(true);
  showMessage("Saving...");

  try {
    await saveProfile();
    newPicture = undefined;
    showMessage("Profile updated!");
  } catch (error) {
    showMessage(error.message, true);
  }
  setBusy(false);
});

// previous profile save location
try {
  localStorage.removeItem("profile");
} catch {
  // localStorage might be blocked
}

setupTheme();
loadProfile();
