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
