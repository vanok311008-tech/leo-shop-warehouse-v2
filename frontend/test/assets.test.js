import { describe, expect, test } from 'bun:test';
import { createAssetResolver } from '../src/infrastructure/assets.js';

describe('asset urls', () => {
  test('keeps relative paths when the API shares the origin of the page', () => {
    const resolve = createAssetResolver('/api');
    expect(resolve('/uploads/a.jpg')).toBe('/uploads/a.jpg');
  });

  test('points uploaded photos to the API origin', () => {
    const resolve = createAssetResolver('https://api.example.com/api');

    expect(resolve('/uploads/catalog/a%20b.jpg')).toBe('https://api.example.com/uploads/catalog/a%20b.jpg');
  });

  test('leaves external addresses and empty values alone', () => {
    const resolve = createAssetResolver('https://api.example.com/api');

    expect(resolve('https://placehold.co/400x400')).toBe('https://placehold.co/400x400');
    expect(resolve(undefined)).toBeUndefined();
  });
});
