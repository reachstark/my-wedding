const IMGBB_API_KEY = "0044c0dae6a07b69e71aede8f64d39f3";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_PDF_BYTES = 700 * 1024; // 700 KB (fits safely inside a Firestore doc)

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });

/**
 * Uploads an image file to ImgBB and returns { url, name, type: 'image' }.
 */
export async function uploadImageToImgBB(file) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (JPG, PNG, or WebP).");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image size must be under 10 MB.");
  }

  const body = new FormData();
  body.append("image", file);

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
    {
      method: "POST",
      body,
    },
  );
  const data = await response.json();

  if (!data.success || !data.data?.url) {
    throw new Error(
      "Image upload failed. Please try a different image or check your connection.",
    );
  }

  return {
    url: data.data.url,
    name: file.name,
    type: "image",
  };
}

/**
 * Uploads an invoice attachment:
 * - Images (JPG, PNG, WebP, HEIC) upload to ImgBB (up to 10 MB).
 * - PDF invoices up to 700 KB encode cleanly as a data URL for Firestore storage.
 */
export async function uploadInvoiceAttachment(file) {
  if (!file) throw new Error("No file selected.");

  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error(
        "PDF invoices must be under 700 KB, or upload a photo/screenshot of the invoice (up to 10 MB).",
      );
    }
    const dataUrl = await readFileAsDataUrl(file);
    return {
      url: dataUrl,
      name: file.name,
      type: "pdf",
    };
  }

  if (file.type.startsWith("image/")) {
    return uploadImageToImgBB(file);
  }

  throw new Error(
    "Unsupported file format. Please upload an image (JPG, PNG, WebP) or a PDF under 700 KB.",
  );
}
