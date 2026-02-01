/**
 * Supabase Edge Function: Apply Mask to Image
 * 
 * This function applies a grayscale mask to the original image to extract color crops.
 * 
 * POST /apply-mask
 * Body: { original_image_url: string, mask_url: string, part_name?: string }
 * 
 * Returns: { success: boolean, color_crop_url?: string, error?: string }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  try {
    const { original_image_url, mask_url, part_name } = await req.json()

    if (!original_image_url || !mask_url) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing original_image_url or mask_url' }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      )
    }


    // Fetch both images
    const [originalResponse, maskResponse] = await Promise.all([
      fetch(original_image_url),
      fetch(mask_url)
    ])

    if (!originalResponse.ok || !maskResponse.ok) {
      throw new Error('Failed to fetch images')
    }

    // Convert to ArrayBuffers
    const originalBuffer = await originalResponse.arrayBuffer()
    const maskBuffer = await maskResponse.arrayBuffer()

    // Apply mask using Canvas API (available in Deno via web APIs)
    const colorCropBlob = await applyMaskWithCanvas(
      originalBuffer,
      maskBuffer
    )

    // Upload to Supabase Storage
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Generate unique filename
    const fileName = `color-crops/${Date.now()}-${part_name || 'item'}.jpg`
    
    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabaseClient.storage
      .from('wardrobe-photos') // Adjust bucket name if needed
      .upload(fileName, colorCropBlob, {
        contentType: 'image/jpeg',
        upsert: false
      })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      throw uploadError
    }

    // Get public URL
    const { data: urlData } = supabaseClient.storage
      .from('wardrobe-photos')
      .getPublicUrl(fileName)

    const colorCropUrl = urlData.publicUrl


    return new Response(
      JSON.stringify({
        success: true,
        color_crop_url: colorCropUrl,
        part_name: part_name || 'unknown'
      }),
      { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('❌ Mask application failed:', error)
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )
  }
})

/**
 * Apply mask to original image using Canvas API
 * Note: This is a simplified version. For production, consider using a more robust image processing library
 */
async function applyMaskWithCanvas(
  originalBuffer: ArrayBuffer,
  maskBuffer: ArrayBuffer
): Promise<Blob> {
  // Create image objects
  const originalImg = await createImageFromBuffer(originalBuffer)
  const maskImg = await createImageFromBuffer(maskBuffer)

  // Create canvas
  const canvas = new OffscreenCanvas(originalImg.width, originalImg.height)
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    throw new Error('Failed to get canvas context')
  }

  // Draw original image
  ctx.drawImage(originalImg, 0, 0)

  // Create temporary canvas for mask
  const maskCanvas = new OffscreenCanvas(maskImg.width, maskImg.height)
  const maskCtx = maskCanvas.getContext('2d')
  if (!maskCtx) {
    throw new Error('Failed to get mask canvas context')
  }

  maskCtx.drawImage(maskImg, 0, 0)

  // Get image data
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const maskData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height)

  // Apply mask: where mask is white, keep original; where black, make transparent
  for (let i = 0; i < imageData.data.length; i += 4) {
    const maskValue = maskData.data[i] // Grayscale, so R=G=B
    const alpha = maskValue / 255 // Normalize to 0-1

    // Apply alpha channel from mask
    imageData.data[i + 3] = Math.round(imageData.data[i + 3] * alpha)
  }

  // Put modified image data back
  ctx.putImageData(imageData, 0, 0)

  // Convert canvas to blob
  return await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 })
}

/**
 * Create Image object from ArrayBuffer
 */
function createImageFromBuffer(buffer: ArrayBuffer): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([buffer])
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = reject
    img.src = url
  })
}














