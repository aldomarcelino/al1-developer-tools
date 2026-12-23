import { inspectImage, imagePdfLimits, type PdfImage } from "./image-pdf";

export const compression = {
  compact: { edge: 1600, quality: 0.7 },
  balanced: { edge: 2400, quality: 0.82 },
  high: { edge: 4096, quality: 0.92 },
};

export async function readImage(file: File) {
  if (!file.size || file.size > imagePdfLimits.fileBytes)
    throw new Error("Choose a nonempty JPG or PNG up to 10 MB.");
  const { format } = inspectImage(new Uint8Array(await file.arrayBuffer()));
  // Use the same orientation for the page layout and the exported bitmap.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = bitmap;
    if (!width || !height || width * height > imagePdfLimits.pixels)
      throw new Error("Decoded image exceeds 16 megapixels.");
    return { file, format, width, height, name: file.name };
  } finally {
    bitmap.close();
  }
}

export type SourceImage = Awaited<ReturnType<typeof readImage>>;

export async function prepareImage(
  image: SourceImage,
  preset: keyof typeof compression
): Promise<PdfImage> {
  const { edge, quality } = compression[preset];
  const scale = Math.min(1, edge / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const bitmap = await createImageBitmap(image.file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  try {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser could not prepare the image.");
    context.fillStyle = "white";
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    const encode = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    let blob = await encode("image/jpeg");
    // Flat artwork and text can be smaller and sharper as lossless PNG.
    if (image.format === "png") {
      const png = await encode("image/png");
      if (png && (!blob || png.size <= blob.size)) blob = png;
    }
    if (!blob) throw new Error("Could not prepare this image.");
    return {
      name: image.name,
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width,
      height,
      layoutWidth: image.width,
      layoutHeight: image.height,
      format: blob.type === "image/jpeg" ? "jpeg" : "png",
    };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}
