/** A picture made small in the browser: the middle square, 256 by 256, as a JPEG (~10-30 KB). */
export async function squarePicture(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = side ? canvas.getContext("2d") : null;
    if (!ctx) throw new Error("Couldn't read that picture. Try another.");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that picture. Try another."))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}
