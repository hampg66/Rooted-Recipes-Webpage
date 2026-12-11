// uploads pictures to Cloudinary

const CLOUD_NAME = "ydpwb2qg";
const UPLOAD_PRESET = "rooted_recipes_upload";
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PICTURE_SIZE = 5 * 1024 * 1024;

export async function uploadPicture(file) {
  if (!PICTURE_TYPES.includes(file.type)) {
    throw new Error("Please choose a JPG, PNG or WebP picture.");
  }
  if (file.size > MAX_PICTURE_SIZE) {
    throw new Error("Pictures must be smaller than 5 MB.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      {method: "POST", body: formData},
    );
    const data = await response.json();
    if (!response.ok || !data.secure_url) {
      throw new Error(data.error?.message ?? `status ${response.status}`);
    }
    return data.secure_url;
  } catch (error) {
    console.error("Could not upload picture:", error);
    throw new Error("Could not upload the picture. Please try again.", {
      cause: error,
    });
  }
}
