import React from 'react';

interface HoverImagePreviewProps {
  imageUrl: string;
}

export default function HoverImagePreview({ imageUrl }: HoverImagePreviewProps) {
  if (!imageUrl) return null;
  return (
    <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 z-[100] hidden group-hover/img:block pointer-events-none">
      <div className="bg-white dark:bg-slate-900 shadow-2xl p-2 rounded-xl border border-slate-200 dark:border-slate-800 animate-fade-in shadow-indigo-900/10">
        <img 
          src={imageUrl} 
          className="max-w-[240px] max-h-[240px] object-contain rounded-lg" 
          referrerPolicy="no-referrer"
          alt="Preview"
        />
      </div>
    </div>
  );
}
