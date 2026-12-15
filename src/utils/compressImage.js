import { storage } from '../firebase';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';

let cachedMimeType = null;

function getPreferredMimeType() {
  if (cachedMimeType) return cachedMimeType;
  try {
    const testCanvas = document.createElement('canvas');
    testCanvas.width = 1;
    testCanvas.height = 1;
    const isWebPSupported = testCanvas.toDataURL('image/webp').startsWith('data:image/webp');
    cachedMimeType = isWebPSupported ? 'image/webp' : 'image/jpeg';
  } catch {
    cachedMimeType = 'image/jpeg';
  }
  return cachedMimeType;
}

function loadCompressedCanvas(fileOrDataUrl, maxWidth) {
  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else if (height > maxWidth) {
        width = Math.round((width * maxWidth) / height);
        height = maxWidth;
      }

      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };

    img.onerror = () => {
      reject(new Error('Failed to load image for compression'));
    };

    if (typeof fileOrDataUrl === 'string') {
      img.src = fileOrDataUrl;
    } else if (fileOrDataUrl instanceof Blob || fileOrDataUrl instanceof File) {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(fileOrDataUrl);
    } else {
      reject(new Error('Invalid input for compression'));
    }
  });
}

export const compressImage = async (fileOrDataUrl, maxWidth = 720, quality = 0.6) => {
  const canvas = await loadCompressedCanvas(fileOrDataUrl, maxWidth);
  const mimeType = getPreferredMimeType();
  return canvas.toDataURL(mimeType, quality);
};

export const compressImageToBlob = async (fileOrDataUrl, maxWidth = 1024, quality = 0.65) => {
  const canvas = await loadCompressedCanvas(fileOrDataUrl, maxWidth);
  const mimeType = getPreferredMimeType();
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode compressed image blob'));
          return;
        }
        resolve({ blob, mimeType, ext });
      },
      mimeType,
      quality
    );
  });
};

/**
 * Compresses an image File/Blob and uploads it to Firebase Storage,
 * falling back to a compressed data URL if Storage upload fails.
 */
export const uploadPhotoFile = async (file, folder = 'uploads') => {
  if (!file) throw new Error('No file provided');
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(`"${file.name || 'File'}" is not an image`);
  }

  const { blob, mimeType, ext } = await compressImageToBlob(file, 1200, 0.72);
  const safeBase = (file.name || 'photo')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 36) || 'photo';
  const cleanFolder = String(folder || 'uploads').replace(/^\/+|\/+$/g, '');
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const path = `${cleanFolder}/${Date.now()}_${randomSuffix}_${safeBase}.${ext}`;

  try {
    const fileRef = storageRef(storage, path);
    const snapshot = await uploadBytes(fileRef, blob, {
      contentType: mimeType,
      cacheControl: 'public,max-age=31536000',
    });
    return await getDownloadURL(snapshot.ref);
  } catch (err) {
    console.warn('Firebase Storage upload failed, falling back to compressed inline image:', err);
    return await compressImage(file, 720, 0.6);
  }
};

/**
 * Uploads up to `maxFiles` image files in parallel and returns uploaded URLs + any failed file messages.
 */
export const uploadPhotoFiles = async (fileList, folder = 'uploads', maxFiles = 5) => {
  const files = Array.from(fileList || []).filter(Boolean).slice(0, maxFiles);
  if (files.length === 0) return { urls: [], errors: [] };

  const settled = await Promise.allSettled(files.map((f) => uploadPhotoFile(f, folder)));
  const urls = [];
  const errors = [];

  settled.forEach((res, idx) => {
    if (res.status === 'fulfilled' && res.value) {
      urls.push(res.value);
    } else {
      errors.push(res.reason?.message || `Failed to upload ${files[idx]?.name || 'photo'}`);
    }
  });

  return { urls, errors };
};

export const isDisplayablePhotoUrl = (url) => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
};
