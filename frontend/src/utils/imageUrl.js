/**
 * Returns an optimized image URL for Cloudinary-hosted assets.
 *
 * If the URL is a Cloudinary secure_url, inserts transformation parameters
 * (width, auto-format, auto-quality) so thumbnails don't download full-res images.
 * Non-Cloudinary URLs pass through unchanged.
 *
 * @param {string} url - Original image URL
 * @param {number} width - Desired width in pixels (default 600)
 * @returns {string} Optimized URL
 */
export const getImageUrl = (url, width = 600) => {
  if (!url || typeof url !== 'string') return url;

  // Cloudinary secure URLs look like:
  // https://res.cloudinary.com/<cloud_name>/image/upload/v1234567890/folder/file.jpg
  const cloudinaryMatch = url.match(/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//);
  if (!cloudinaryMatch) return url;

  // Insert transformations after /upload/
  // Original: .../image/upload/v1234567890/folder/file.jpg
  // Optimized: .../image/upload/w_600,f_auto,q_auto/v1234567890/folder/file.jpg
  return url.replace(
    /\/image\/upload\//,
    `/image/upload/w_${width},f_auto,q_auto/`
  );
};
