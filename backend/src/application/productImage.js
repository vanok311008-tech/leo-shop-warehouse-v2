const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const SIGNATURES = [
  { ext: '.jpg', parts: [[0, [0xff, 0xd8, 0xff]]] },
  { ext: '.png', parts: [[0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]] },
  { ext: '.gif', parts: [[0, [0x47, 0x49, 0x46, 0x38]]] },
  { ext: '.webp', parts: [[0, [0x52, 0x49, 0x46, 0x46]], [8, [0x57, 0x45, 0x42, 0x50]]] },
];

function detectImageExtension(bytes) {
  const match = SIGNATURES.find(({ parts }) =>
    parts.every(([offset, signature]) => signature.every((byte, i) => bytes[offset + i] === byte))
  );
  return match ? match.ext : null;
}

const LOCAL_UPLOAD_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?=\/uploads\/)/;

const toRelativeUploadUrl = (url) => url.replace(LOCAL_UPLOAD_ORIGIN, '');

module.exports = { detectImageExtension, toRelativeUploadUrl, MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES };
