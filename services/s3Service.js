const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.S3_BUCKET_NAME;
const REGION = process.env.AWS_REGION;

/**
 * Uploads a PNG buffer to S3 under `images/<key>` and returns the public URL.
 *
 * Prerequisites (set once in the AWS console):
 *   - Block Public Access: OFF for the bucket
 *   - Bucket policy granting `s3:GetObject` to `*` on `arn:aws:s3:::BUCKET/images/*`
 *   - S3 Lifecycle rule: expire objects under `images/` after 48 h
 *
 * @param {Buffer} buffer  PNG image data
 * @param {string} key     S3 object key, e.g. "images/uuid.png"
 * @returns {Promise<string>} Permanent public URL
 */
const uploadImage = async (buffer, key) => {
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: 'image/png',
      // No ACL field — access is controlled via the bucket policy (new S3 default)
    })
  );

  return `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`;
};

module.exports = { uploadImage };
