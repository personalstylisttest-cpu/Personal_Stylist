# Apply Mask Edge Function

This Supabase Edge Function applies grayscale masks to original images to extract color crops.

## Deployment

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Login to Supabase
supabase login

# Link to your project
supabase link --project-ref your-project-ref

# Deploy the function
supabase functions deploy apply-mask

# Set environment variables (optional, if not using service role key from dashboard)
supabase secrets set SUPABASE_URL=your_supabase_url
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

## Usage

### API Endpoint

After deployment, your function will be available at:
```
https://your-project.supabase.co/functions/v1/apply-mask
```

### Request

```bash
POST https://your-project.supabase.co/functions/v1/apply-mask
Headers:
  Authorization: Bearer YOUR_ANON_KEY
  Content-Type: application/json

Body:
{
  "original_image_url": "https://example.com/original.jpg",
  "mask_url": "https://picwish.com/masks/mask.png",
  "part_name": "tops"
}
```

### Response

```json
{
  "success": true,
  "color_crop_url": "https://your-project.supabase.co/storage/v1/object/public/wardrobe-photos/color-crops/1234567890-tops.jpg",
  "part_name": "tops"
}
```

## Storage Bucket

Make sure you have a Supabase Storage bucket named `wardrobe-photos`. If using a different bucket, update the function code.

To create the bucket:
1. Go to Supabase Dashboard → Storage
2. Create new bucket: `wardrobe-photos`
3. Set as public (or configure RLS policies)

## Troubleshooting

### Error: "Failed to get canvas context"
- Deno runtime may not support OffscreenCanvas
- Consider using alternative image processing approach

### Error: "Upload error"
- Check Supabase Storage bucket exists
- Verify storage bucket permissions
- Check service role key has storage access

### Alternative: Use Node.js Backend

If Edge Functions don't work well with image processing, see `backend-apply-mask/` directory for a Node.js alternative.














