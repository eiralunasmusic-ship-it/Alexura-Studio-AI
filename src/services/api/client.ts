export class StudioHttpError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export class StudioApiClient {
  private authToken: string | null = null;

  setAuthToken(token: string | null) {
    this.authToken = token;
  }

  getAuthToken(): string | null {
    return this.authToken;
  }

  async request<T>(url: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (this.authToken) {
      headers.set('Authorization', `Bearer ${this.authToken}`);
    }
    if (
      options.body &&
      !(options.body instanceof ArrayBuffer) &&
      !headers.has('Content-Type')
    ) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new StudioHttpError(
        res.status,
        data.error || `Request failed (${res.status})`,
        data.code
      );
    }
    return data as T;
  }

  uploadBinaryWithProgress<T>(
    url: string,
    file: File,
    projectId: string | undefined,
    onProgress?: (percent: number) => void,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      if (this.authToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${this.authToken}`);
      }
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
      if (projectId) {
        xhr.setRequestHeader('X-Project-Id', projectId);
      }
      if (extraHeaders) {
        for (const [k, v] of Object.entries(extraHeaders)) {
          if (v) xhr.setRequestHeader(k, v);
        }
      }

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress?.(100);
            resolve(parsed as T);
          } else {
            reject(
              new StudioHttpError(
                xhr.status,
                parsed.error || `Upload failed (${xhr.status})`,
                parsed.code
              )
            );
          }
        } catch {
          reject(new StudioHttpError(xhr.status, `Upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new StudioHttpError(0, 'Network error during file upload.'));
      xhr.send(file);
    });
  }

  uploadToSignedUrl<T>(
    signedUrl: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', signedUrl, true);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 95)));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress?.(98);
            resolve(parsed as T);
          } else {
            reject(
              new StudioHttpError(
                xhr.status,
                parsed.error || `Signed upload failed (${xhr.status})`,
                parsed.code
              )
            );
          }
        } catch {
          reject(new StudioHttpError(xhr.status, `Signed upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () =>
        reject(new StudioHttpError(0, 'Network error during signed file upload.'));
      xhr.send(file);
    });
  }

  uploadBlobChunk<T>(
    url: string,
    chunk: Blob,
    onProgress?: (percent: number) => void
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', url, true);
      if (this.authToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${this.authToken}`);
      }
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress?.(100);
            resolve(parsed as T);
          } else {
            reject(
              new StudioHttpError(
                xhr.status,
                parsed.error || `Chunk upload failed (${xhr.status})`,
                parsed.code
              )
            );
          }
        } catch {
          reject(new StudioHttpError(xhr.status, `Chunk upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () =>
        reject(new StudioHttpError(0, 'Network error during chunked file upload.'));
      xhr.send(chunk);
    });
  }
}

export const studioApiClient = new StudioApiClient();
