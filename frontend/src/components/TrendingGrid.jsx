import React from 'react';
import Card from './Card';

export default function TrendingGrid({ items, onSelect, onLoadMore }) {
    return (
        <section className="mt-8">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                🔥 Trending Now
            </h2>
            
            {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                    <p className="text-lg">No trending items loaded yet.</p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
                        {items.map((item, idx) => (
                            <Card 
                                key={`${item.subjectId || idx}`} 
                                item={item} 
                                onClick={() => onSelect(item)} 
                            />
                        ))}
                    </div>
                    
                    <div className="flex justify-center mt-10">
                        <button 
                            onClick={onLoadMore}
                            className="bg-white/10 hover:bg-white/20 border border-white/10 hover:border-purple-500/50 text-white px-8 py-2.5 rounded-full text-sm font-semibold transition duration-300"
                        >
                            Load More
                        </button>
                    </div>
                </>
            )}
        </section>
    );
}
