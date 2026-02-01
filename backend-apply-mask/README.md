# Mask Application Backend Service

Node.js backend service that applies grayscale masks to original images to generate color crops.

## Quick Start

### 1. Install Dependencies

```bash
cd backend-apply-mask
npm install
```

### 2. Configure Environment

Create `.env` file:

```env
PORT=3001
STORAGE_TYPE=local  # Options: local, supabase, s3

# For Supabase Storage
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key

# For S3 (optional)
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
S3_BUCKET=your-bucket-name
S3_REGION=us-east-1

# Base URL for local storage (adjust based on deployment)
BASE_URL=http://localhost:3001
```

### 3. Start Server

```bash
npm start
```

Or for development with auto-reload:
```bash
npm run dev
```

## API Usage

### Apply Mask

```bash
POST http://localhost:3001/apply-mask
Content-Type: application/json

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
  "color_crop_url": "http://localhost:3001/uploads/color-crops/1234567890-tops.jpg",
  "part_name": "tops"
}
```

## Deployment Options

### Option 1: Deploy to Railway/Render/Fly.io

1. Push code to GitHub
2. Connect to Railway/Render/Fly.io
3. Set environment variables
4. Deploy

### Option 2: Deploy to VPS

```bash
# Install PM2 for process management
npm install -g pm2

# Start service
pm2 start server.js --name mask-service

# Save PM2 configuration
pm2 save
pm2 startup
```

### Option 3: Docker

Create `Dockerfile`:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3001
CMD ["node", "server.js"]
```

Build and run:
```bash
docker build -t mask-service .
docker run -p 3001:3001 --env-file .env mask-service
```

## Storage Types

### Local Storage (Development)
- Files saved to `uploads/color-crops/`
- Accessible via `/uploads/color-crops/filename.jpg`

### Supabase Storage (Recommended)
- Uploads to Supabase Storage bucket
- Returns public URL
- Set `STORAGE_TYPE=supabase` and configure Supabase credentials

### S3 Storage
- Uploads to AWS S3 bucket
- Returns S3 public URL
- Requires AWS credentials

## Integration with React Native App

Update your `.env` file:

```env
EXPO_PUBLIC_MASK_APPLY_BACKEND_URL=https://your-deployed-backend.com
```

Or for local development:
```env
EXPO_PUBLIC_MASK_APPLY_BACKEND_URL=http://localhost:3001
```

The `MaskApplicationService` will automatically use this URL.

## Testing

Test with Postman or curl:

```bash
curl -X POST http://localhost:3001/apply-mask \
  -H "Content-Type: application/json" \
  -d '{
    "original_image_url": "https://example.com/image.jpg",
    "mask_url": "https://picwish.com/mask.png",
    "part_name": "tops"
  }'
```

## Troubleshooting

### Error: "sharp" module not found
- Make sure you ran `npm install`
- On some systems, you may need to install additional dependencies for sharp

### Error: Upload failed
- Check storage credentials (Supabase/S3)
- Verify bucket exists and permissions are correct
- For local storage, ensure `uploads/` directory is writable

### Slow processing
- Mask application can take a few seconds for large images
- Consider adding image size limits or optimization














