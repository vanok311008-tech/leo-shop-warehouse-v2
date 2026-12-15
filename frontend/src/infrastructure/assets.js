import { API_URL } from './config.js';

export function createAssetResolver(apiUrl) {
  const origin = /^https?:\/\//.test(apiUrl) ? new URL(apiUrl).origin : '';
  return (url) => (origin && typeof url === 'string' && url.startsWith('/uploads/') ? `${origin}${url}` : url);
}

const resolveAssetUrl = createAssetResolver(API_URL);

export const withAssetUrls = (products) =>
  products.map((product) => (product.images ? { ...product, images: product.images.map(resolveAssetUrl) } : product));
