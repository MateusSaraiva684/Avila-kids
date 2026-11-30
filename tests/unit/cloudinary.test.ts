import { describe, it, expect, vi } from 'vitest'
import { cloudinaryRequest, cloudinarySignature, validateCloudinaryResource, verifyUploadSignature } from '../../server/services/cloudinary'
import { imageSources, optimizedImage } from '../../shared/utils/product-image'
const env = { CLOUDINARY_CLOUD_NAME: 'test', CLOUDINARY_API_KEY: 'local-key', CLOUDINARY_API_SECRET: 'local-secret' }
const publicId = 'avila-kids/products/90f6bd36-558a-4b51-9a84-89db44d3baaa'
const resource = { public_id: publicId, asset_id: 'local-asset', version: 123, resource_type: 'image', type: 'upload', width: 1600, height: 1200, bytes: 1234, format: 'webp', secure_url: `https://res.cloudinary.com/test/image/upload/v123/${publicId}.webp` }
describe('signed Cloudinary boundary', () => {
  it('matches independently computed official SHA-1 example and rejects tampering', async () => {
    // Cloudinary docs example: public_id=sample_image&timestamp=1315060510, secret abcd.
    const { createHash } = await import('node:crypto')
    expect(await cloudinarySignature({ timestamp: '1315060510', public_id: 'sample_image' }, 'abcd', 'SHA-1')).toBe(createHash('sha1').update('public_id=sample_image&timestamp=1315060510abcd').digest('hex'))
    for (const algorithm of ['SHA-1', 'SHA-256'] as const) {
      const signature = await cloudinarySignature({ public_id: publicId, version: '123' }, env.CLOUDINARY_API_SECRET, algorithm)
      await verifyUploadSignature(publicId, 123, signature, env.CLOUDINARY_API_SECRET)
      await expect(verifyUploadSignature(publicId, 124, signature, env.CLOUDINARY_API_SECRET)).rejects.toThrow()
    }
    await expect(verifyUploadSignature(publicId, 123, 'invalid', env.CLOUDINARY_API_SECRET)).rejects.toThrow()
  })
  it('validates authoritative metadata, delivery URL, formats and limits', () => {
    expect(validateCloudinaryResource(resource, publicId, 123, 'test').width).toBe(1600)
    for (const patch of [{ width: 1601 }, { height: 0 }, { bytes: 5242881 }, { bytes: 0 }, { format: 'svg' }, { type: 'fetch' }, { resource_type: 'raw' }, { version: 124 }, { public_id: 'outside-store' }, { secure_url: 'https://attacker.invalid/photo.webp' }, { pages: 2 }, { asset_id: '' }]) expect(() => validateCloudinaryResource({ ...resource, ...patch }, publicId, 123, 'test')).toThrow()
  })
  it('sanitizes upstream errors and fails closed for absent credentials', async () => {
    await expect(cloudinaryRequest({}, 'config')).rejects.toThrow()
    await expect(cloudinaryRequest(env, 'config', undefined, false, vi.fn().mockRejectedValue(new Error('private details')))).rejects.toThrow('Cloudinary indisponível')
    await expect(cloudinaryRequest(env, 'config', undefined, false, vi.fn().mockResolvedValue(new Response('secret details', { status: 401 })))).rejects.toThrow('Cloudinary recusou')
    await expect(cloudinaryRequest(env, 'config', undefined, false, vi.fn().mockResolvedValue(new Response('', { status: 429 })))).rejects.toThrow('Limite')
    expect(await cloudinaryRequest(env, 'resources/image/upload/missing', undefined, true, vi.fn().mockResolvedValue(new Response('', { status: 404 })))).toBeNull()
  })
  it('limits delivery derivatives and preserves legacy URLs', () => {
    expect(optimizedImage(resource.secure_url, 320)).toContain('/c_limit,w_320,f_auto,q_auto/v123/')
    expect(imageSources(resource.secure_url)?.split(', https:')).toHaveLength(3)
    expect(optimizedImage('https://other.example/image.jpg')).toBe('https://other.example/image.jpg')
    expect(imageSources('/images/legacy.jpg')).toBeUndefined()
  })
})
