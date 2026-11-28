import React, { useState } from 'react';
import { cn } from '../../utils/cn';
import { ErrorState } from '../feedback/ErrorState';

export interface MediaUploadTask {
  id: string;
  fileName: string;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

export interface MediaUploaderProps {
  dropzoneTitle: string;
  dropzoneSubtitle: string;
  uploadProgressTitle: string;
  validationErrorTitle: string;
  validationErrors: string[];
  uploadTasks: MediaUploadTask[];
  onFilesSelected: (files: FileList | File[]) => void;
  onClearErrors: () => void;
  accept?: string;
  multiple?: boolean;
  errorFallbackLabel?: string;
}

export function MediaUploader({
  dropzoneTitle,
  dropzoneSubtitle,
  uploadProgressTitle,
  validationErrorTitle,
  validationErrors,
  uploadTasks,
  onFilesSelected,
  onClearErrors,
  accept,
  multiple = true,
  errorFallbackLabel = 'Error',
}: MediaUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-4">
      {validationErrors.length > 0 && (
        <ErrorState
          title={validationErrorTitle}
          message={validationErrors.join(' ')}
          onDismiss={onClearErrors}
        />
      )}

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'block p-6 rounded-2xl border-2 border-dashed transition-all text-center cursor-pointer focus-within:ring-2 focus-within:ring-primary/50',
          isDragging
            ? 'border-primary bg-primary/10'
            : 'border-outline-variant/35 bg-surface-container-low hover:border-primary/45'
        )}
      >
        <input
          type="file"
          multiple={multiple}
          accept={accept}
          onChange={handleFileInput}
          className="hidden"
        />
        <span
          className="material-symbols-outlined text-[32px] text-primary mb-1"
          aria-hidden="true"
        >
          cloud_upload
        </span>
        <div className="font-headline-sm text-on-surface">{dropzoneTitle}</div>
        <div className="font-body-sm text-on-surface-variant mt-0.5">
          {dropzoneSubtitle}
        </div>
      </label>

      {uploadTasks.length > 0 && (
        <div
          className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 space-y-2.5"
          aria-live="polite"
        >
          <div className="font-label-caps text-[10px] text-primary">
            {uploadProgressTitle}
          </div>
          <div className="space-y-2">
            {uploadTasks.map((task) => (
              <div key={task.id} className="space-y-1">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-on-surface truncate pr-2">{task.fileName}</span>
                  <span
                    className={cn(
                      'font-label-code-sm text-[11px] tabular-nums',
                      task.status === 'done'
                        ? 'text-tertiary'
                        : task.status === 'error'
                          ? 'text-error'
                          : 'text-primary'
                    )}
                  >
                    {task.status === 'error' ? task.error || errorFallbackLabel : `${task.progress}%`}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    className={cn(
                      'h-full transition-all',
                      task.status === 'error'
                        ? 'bg-error'
                        : task.status === 'done'
                          ? 'bg-tertiary'
                          : 'bg-primary'
                    )}
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
