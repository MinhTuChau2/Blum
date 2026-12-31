export const downscaleImage = (file, maxWidth = 1024, quality = 0.88) =>
  new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Please choose an image file'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const naturalWidth = img.naturalWidth || img.width;
      const naturalHeight = img.naturalHeight || img.height;

      if (!naturalWidth || !naturalHeight) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not read image dimensions'));
        return;
      }

      if (naturalWidth <= maxWidth) {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
        return;
      }

      const scale = maxWidth / naturalWidth;
      const width = Math.round(naturalWidth * scale);
      const height = Math.round(naturalHeight * scale);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(objectUrl);

      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Could not compress that image'));
            return;
          }
          const baseName = (file.name || 'garment').replace(/\.[^.]+$/, '');
          const extension = outputType === 'image/png' ? 'png' : 'jpg';
          resolve(new File([blob], `${baseName}.${extension}`, { type: outputType }));
        },
        outputType,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not load that image'));
    };

    img.src = objectUrl;
  });
