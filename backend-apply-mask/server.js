/**
 * Node.js Backend Service: Apply Mask to Image
 * 
 * This service applies grayscale masks to original images to extract color crops.
 * 
 * Requirements:
 * npm install express sharp axios cors
 * 
 * Usage:
 * node server.js
 * 
 * Environment Variables:
 * PORT=3001 (optional, defaults to 3001)
 * STORAGE_TYPE=supabase|s3|local
 * SUPABASE_URL=your_supabase_url (if using Supabase storage)
 * SUPABASE_SERVICE_KEY=your_service_key
 * S3_BUCKET=your_bucket (if using S3)
 */

const express = require('express');
const sharp = require('sharp');
const axios = require('axios');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

/**
 * GET /apply-mask - Show usage information
 */
app.get('/apply-mask', (req, res) => {
  res.json({
    endpoint: '/apply-mask',
    method: 'POST',
    description: 'Apply a grayscale mask to an original image to extract color crops',
    usage: {
      method: 'POST',
      url: '/apply-mask',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        original_image_url: 'string (required) - URL of the original image',
        mask_url: 'string (required) - URL of the grayscale mask image',
        part_name: 'string (optional) - Name of the clothing part (e.g., "top", "bottom", "shoes", "accessories")'
      }
    },
    example: {
      original_image_url: 'https://example.com/original.jpg',
      mask_url: 'https://example.com/mask.png',
      part_name: 'top'
    },
    response: {
      success: true,
      color_crop_url: 'http://localhost:3001/uploads/color-crops/1234567890-top.png',
      part_name: 'top'
    }
  });
});

/**
 * Apply mask to original image
 * POST /apply-mask
 */
app.post('/apply-mask', async (req, res) => {
  try {
    const { original_image_url, mask_url, part_name } = req.body;

    if (!original_image_url || !mask_url) {
      return res.status(400).json({
        success: false,
        error: 'Missing original_image_url or mask_url'
      });
    }

    // Extract part_name from request body (ensure it's not hardcoded)
    const partName = part_name || 'unknown';

    // Fetch both images with proper headers to avoid 403 errors
    const axiosConfig = {
      responseType: 'arraybuffer',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.google.com/',
        'Accept-Encoding': 'gzip, deflate, br'
      },
      timeout: 30000, // 30 second timeout
      maxRedirects: 5,
      validateStatus: function (status) {
        return status >= 200 && status < 400; // Accept 2xx and 3xx status codes
      }
    };

    let originalResponse, maskResponse;
    
    try {
      [originalResponse, maskResponse] = await Promise.all([
        axios.get(original_image_url, axiosConfig),
        axios.get(mask_url, axiosConfig)
      ]);
    } catch (error) {
      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error(`❌ HTTP Error ${error.response.status}: ${error.response.statusText}`);
        console.error(`   URL: ${error.config?.url}`);
        return res.status(error.response.status).json({
          success: false,
          error: `Failed to fetch image: ${error.response.status} ${error.response.statusText}`,
          url: error.config?.url,
          details: error.response.status === 403 
            ? 'Access forbidden. The image URL may require authentication or has expired signatures.'
            : `Server returned status ${error.response.status}`
        });
      } else if (error.request) {
        // The request was made but no response was received
        console.error('❌ No response received:', error.message);
        return res.status(500).json({
          success: false,
          error: 'No response received from image server',
          details: error.message
        });
      } else {
        // Something happened in setting up the request
        console.error('❌ Request setup error:', error.message);
        return res.status(500).json({
          success: false,
          error: 'Failed to setup request',
          details: error.message
        });
      }
    }

    // Validate responses
    if (!originalResponse || originalResponse.status < 200 || originalResponse.status >= 400) {
      return res.status(originalResponse?.status || 500).json({
        success: false,
        error: `Failed to fetch original image: ${originalResponse?.status || 'Unknown error'}`,
        url: original_image_url
      });
    }

    if (!maskResponse || maskResponse.status < 200 || maskResponse.status >= 400) {
      return res.status(maskResponse?.status || 500).json({
        success: false,
        error: `Failed to fetch mask image: ${maskResponse?.status || 'Unknown error'}`,
        url: mask_url
      });
    }

    // Convert to Buffers
    const originalBuffer = Buffer.from(originalResponse.data);
    const maskBuffer = Buffer.from(maskResponse.data);

    // Apply mask using sharp
    const colorCropBuffer = await applyMask(originalBuffer, maskBuffer);

    // Upload to storage
    const storageType = process.env.STORAGE_TYPE || 'local';
    let colorCropUrl;

    switch (storageType) {
      case 'supabase':
        colorCropUrl = await uploadToSupabase(colorCropBuffer, partName);
        break;
      case 's3':
        colorCropUrl = await uploadToS3(colorCropBuffer, partName);
        break;
      case 'local':
      default:
        colorCropUrl = await uploadLocal(colorCropBuffer, partName);
        break;
    }

    res.json({
      success: true,
      color_crop_url: colorCropUrl,
      part_name: partName // Use the extracted partName variable
    });

  } catch (error) {
    console.error('❌ Mask application failed:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Unknown error'
    });
  }
});

/**
 * Apply mask to original image using sharp
 * Extracts only the masked region from the original image
 */
async function applyMask(originalBuffer, maskBuffer) {
  try {
    // Load original image
    const original = sharp(originalBuffer);
    const originalMetadata = await original.metadata();

    // Load mask and resize to match original if needed
    const mask = sharp(maskBuffer);
    const maskMetadata = await mask.metadata();
    // Step 1: Resize and convert mask to grayscale
    const resizedMask = mask
      .resize(originalMetadata.width, originalMetadata.height, {
        fit: 'fill'
      })
      .greyscale(); // Convert to grayscale

    // Step 2: Get mask buffer as raw data
    const maskRaw = await resizedMask
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Step 3: Load original image as RGBA
    const originalRGBA = await original
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Step 4: Apply mask to original image pixel by pixel
    // Where mask is white (255), keep original pixel; where black (0), make transparent
    const resultPixels = Buffer.alloc(originalRGBA.data.length);
    
    for (let i = 0; i < originalRGBA.data.length; i += 4) {
      const maskIndex = Math.floor(i / 4);
      const maskValue = maskRaw.data[maskIndex]; // Grayscale value (0-255)
      
      // Copy RGB from original
      resultPixels[i] = originalRGBA.data[i];     // R
      resultPixels[i + 1] = originalRGBA.data[i + 1]; // G
      resultPixels[i + 2] = originalRGBA.data[i + 2]; // B
      
      // Set alpha based on mask: white (255) = opaque, black (0) = transparent
      resultPixels[i + 3] = maskValue; // Alpha channel
    }

    // Step 5: Create final image from processed pixels
    const colorCropBuffer = await sharp(resultPixels, {
      raw: {
        width: originalMetadata.width,
        height: originalMetadata.height,
        channels: 4 // RGBA
      }
    })
      .png() // Use PNG to preserve transparency
      .toBuffer();

    return colorCropBuffer;

  } catch (error) {
    console.error('Sharp mask application error:', error);
    throw new Error(`Failed to apply mask: ${error.message}`);
  }
}

/**
 * Upload to Supabase Storage
 */
async function uploadToSupabase(buffer, partName) {
  const { createClient } = require('@supabase/supabase-js');
  
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase credentials not configured');
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  const fileName = `color-crops/${Date.now()}-${partName || 'item'}.png`;
  
  const { data, error } = await supabase.storage
    .from('wardrobe-photos')
      .upload(fileName, buffer, {
        contentType: 'image/png',
        upsert: false
      });

  if (error) throw error;

  const { data: urlData } = supabase.storage
    .from('wardrobe-photos')
    .getPublicUrl(fileName);

  return urlData.publicUrl;
}

/**
 * Upload to local filesystem (for development)
 */
async function uploadLocal(buffer, partName) {
  const uploadDir = path.join(__dirname, 'uploads', 'color-crops');
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const fileName = `${Date.now()}-${partName || 'item'}.png`;
  const filePath = path.join(uploadDir, fileName);
  
  fs.writeFileSync(filePath, buffer);

  // Return public URL (adjust based on your server setup)
  const baseUrl = process.env.BASE_URL || `http://localhost:${PORT}`;
  return `${baseUrl}/uploads/color-crops/${fileName}`;
}

/**
 * Serve uploaded files (for local storage)
 */
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

/**
 * Root endpoint - API information
 */
app.get('/', (req, res) => {
  res.json({
    service: 'Mask Application Service',
    status: 'running',
    version: '1.0.0',
    endpoints: {
      health: 'GET /health',
      applyMaskInfo: 'GET /apply-mask (shows usage information)',
      applyMask: 'POST /apply-mask (applies mask to image)',
      uploads: 'GET /uploads/*'
    },
    usage: {
      applyMask: {
        method: 'POST',
        url: '/apply-mask',
        body: {
          original_image_url: 'string (required)',
          mask_url: 'string (required)',
          part_name: 'string (optional: top, bottom, shoes, accessories)'
        }
      }
    }
  });
});

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'mask-application' });
});

/**
 * Handle Chrome DevTools connection attempts (harmless, just return 200)
 */
app.get('/.well-known/*', (req, res) => {
  res.status(200).json({ message: 'Service is running' });
});

/**
 * Catch-all for unknown routes
 */
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    availableEndpoints: [
      'GET /',
      'GET /health',
      'GET /apply-mask (usage info)',
      'POST /apply-mask (apply mask)',
      'GET /uploads/*'
    ]
  });
});

// Start server
app.listen(PORT, () => {
});



