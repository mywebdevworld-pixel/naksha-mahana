// 🔴 Replace these with your Cloudinary credentials
// Go to: cloudinary.com → Dashboard → Cloud name, API Key
// For unsigned uploads, create an unsigned Upload Preset in Settings → Upload
export const CLOUDINARY_CLOUD_NAME = 'dh0hwuj3i';
export const CLOUDINARY_UPLOAD_PRESET = 'naksha_mahana_present';

export const uploadImageToCloudinary = async (imageUri) => {
  const formData = new FormData();
  const filename = imageUri.split('/').pop();
  const fileType = filename.split('.').pop();

  formData.append('file', {
    uri: imageUri,
    name: filename,
    type: `image/${fileType}`,
  });
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', 'naksha_mahana');

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: 'POST', body: formData }
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Cloudinary upload failed: ${err}`);
  }

  const data = await response.json();
  return data.secure_url; // returns the hosted image URL
};
