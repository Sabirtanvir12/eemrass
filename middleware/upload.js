const multer = require('multer');
const sharp = require('sharp');
const cloudinary = require('cloudinary').v2;
const { v4: uuidv4 } = require('uuid');
const streamifier = require('streamifier');

// Cloudinary Configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPG, PNG, WebP allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_SIZE }
});

/**
 * Uploads a buffer to Cloudinary
 */
async function uploadToCloudinary(buffer, folder = 'eemras/products') {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        format: 'webp',
        unique_filename: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    streamifier.createReadStream(buffer).pipe(uploadStream);
  });
}

async function optimizeAndSave(buffer, originalName) {
  try {
    const optimizedBuffer = await sharp(buffer)
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const result = await uploadToCloudinary(optimizedBuffer);
    return result.secure_url;
  } catch (err) {
    console.error('[Cloudinary Upload Error]', err);
    throw new Error('Failed to upload image to Cloudinary');
  }
}

async function optimizeThumbnail(buffer) {
  try {
    const optimizedBuffer = await sharp(buffer)
      .resize({ width: 600, height: 600, fit: 'cover' })
      .webp({ quality: 78 })
      .toBuffer();

    const result = await uploadToCloudinary(optimizedBuffer, 'eemras/thumbnails');
    return result.secure_url;
  } catch (err) {
    console.error('[Cloudinary Thumbnail Error]', err);
    throw new Error('Failed to upload thumbnail to Cloudinary');
  }
}

async function deleteFile(url) {
  if (!url || !url.includes('cloudinary.com')) return;

  try {
    // Extract public_id from Cloudinary URL
    // Format: https://res.cloudinary.com/cloud_name/image/upload/v12345678/folder/public_id.webp
    const parts = url.split('/');
    const lastPart = parts[parts.length - 1];
    const folderPart = parts[parts.length - 2];
    const publicIdWithExt = folderPart + '/' + lastPart;
    const publicId = publicIdWithExt.split('.')[0];

    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('[Cloudinary Delete Error]', err);
  }
}

module.exports = { upload, optimizeAndSave, optimizeThumbnail, deleteFile };
