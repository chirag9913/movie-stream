import React from 'react';

export default function Card({ item, onClick }) {
    // Determine title and image
    const title = item.title || item.name || '';
    const imageUrl = item.cover?.url || item.coverHorizontalUrl || item.coverVerticalUrl || item.image?.url || '';
    const score = item.score ? Number(item.score).toFixed(1) : null;

    return (
        <div 
            onClick={onClick}
            className="group cursor-pointer bg-white/5 rounded-xl overflow-hidden hover:scale-105 transition duration-300 border border-white/5 hover:border-purple-500/50 shadow-lg"
        >
            <div className="relative aspect-[2/3] bg-gray-800 overflow-hidden">
                {imageUrl ? (
                    <img 
                        src={imageUrl} 
                        alt={title} 
                        className="w-full h-full object-cover group-hover:scale-110 transition duration-500"
                        loading="lazy"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
                        No Image
                    </div>
                )}
                {score && (
                    <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-md px-2 py-0.5 rounded text-xs font-bold text-yellow-400">
                        ⭐ {score}
                    </div>
                )}
            </div>
            <div className="p-3">
                <p className="text-sm font-semibold truncate group-hover:text-purple-400 transition">
                    {title}
                </p>
                {item.tagList?.length > 0 && (
                    <p className="text-xs text-gray-400 mt-1 truncate">
                        {item.tagList.map(tag => tag.name).join(' • ')}
                    </p>
                )}
            </div>
        </div>
    );
}
