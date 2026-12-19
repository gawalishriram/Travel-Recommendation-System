/**
 * Compresses & converts large JPEG/PNG uploads to crisp WebP in-browser before uploading.
 * Falls back cleanly to the original file if WebP encoding isn't supported or produces a larger file.
 */
export async function optimizeImageFile(file, maxDimension = 1600, quality = 0.84) {
  if (!file || typeof window === 'undefined' || !file.type?.startsWith('image/')) {
    return file;
  }
  // Skip tiny images (< 120 KB)
  if (file.size < 120 * 1024 && file.type === 'image/webp') {
    return file;
  }

  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
  } catch {
    return file;
  }
}

export async function optimizeImageFiles(files) {
  return Promise.all((files || []).map((f) => optimizeImageFile(f)));
}
