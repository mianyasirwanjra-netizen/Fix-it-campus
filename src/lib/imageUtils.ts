import { MAX_PHOTO_DATA_URL_LENGTH } from '../types/report';

const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_DIMENSION = 960;

export async function compressImageToDataUrl(file: File): Promise<string> {
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error(
      'That photo is too large (over 15 MB). Please choose a smaller photo or continue without one.',
    );
  }

  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(
      'Please choose an image file (JPG, PNG, or WebP), or continue without a photo.',
    );
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(
          new Error(
            "We couldn't read that photo. Please try a JPG or PNG image, or continue without one.",
          ),
        );
      image.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
    );
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(
        "Your browser couldn't process that photo. You can still submit your report manually without a photo.",
      );
    }

    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    if (dataUrl.length > MAX_PHOTO_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.55);
    }
    if (dataUrl.length > MAX_PHOTO_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.38);
    }

    if (dataUrl.length > MAX_PHOTO_DATA_URL_LENGTH) {
      throw new Error(
        'That photo could not be compressed enough to store. Please try a different photo or continue without one.',
      );
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
