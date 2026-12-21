import { API_BASE_URL, apiRequest } from './api';

export const mediaService = {
  getConfig: () => apiRequest('/media/config', { cacheTtlMs: 60000 }),

  async uploadFile(file, purpose, token) {
    if (!file) throw new Error('No file selected.');

    const sig = await apiRequest('/media/upload-signature', {
      method: 'POST',
      token,
      body: {
        purpose,
        contentType: file.type || '',
        fileSize: file.size || 0,
      },
    });

    if (sig?.provider === 'cloudinary') {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', sig.apiKey);
      formData.append('timestamp', String(sig.timestamp));
      formData.append('signature', sig.signature);
      formData.append('folder', sig.folder);

      const res = await fetch(sig.uploadUrl, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.secure_url) {
        throw new Error(data?.error?.message || 'Cloudinary upload failed.');
      }

      return {
        url: data.secure_url,
        storageKey: data.public_id || '',
        storageProvider: 'CLOUDINARY',
        fileName: file.name,
        contentType: file.type || '',
        fileSize: file.size || data.bytes || 0,
        durationSeconds: data.duration ? Math.round(Number(data.duration)) : null,
      };
    }

    // Local fallback
    const localForm = new FormData();
    localForm.append('file', file);
    const localPath = sig?.uploadUrl || `/media/upload-local?purpose=${encodeURIComponent(purpose)}`;
    const localRes = await fetch(`${API_BASE_URL}${localPath}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: localForm,
    });
    const localData = await localRes.json().catch(() => ({}));
    if (!localRes.ok || !localData?.url) {
      throw new Error(localData?.message || 'Media upload failed.');
    }
    return {
      url: localData.url,
      storageKey: localData.storageKey || '',
      storageProvider: localData.storageProvider || 'LOCAL',
      fileName: localData.fileName || file.name,
      contentType: localData.contentType || file.type || '',
      fileSize: localData.fileSize || file.size || 0,
      durationSeconds: null,
    };
  },
};
