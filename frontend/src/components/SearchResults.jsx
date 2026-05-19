import React from 'react';
import Card from './Card';

export default function SearchResults({ query, results, onSelect, onBack }) {
    return (
        <main className="max-w-7xl mx-auto px-4 pt-24 pb-16">
            <div className="flex items-center gap-4 mb-6">
                <button 
                    onClick={onBack}
                    className="p-2 bg-white/5 hover:bg-white/10 rounded-full border border-white/10 text-white transition"
                    title="Go Back"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                </button>
                <div>
                    <h2 className="text-xl font-bold">Search Results</h2>
                    <p className="text-sm text-gray-400">Found {results.length} items for "{query}"</p>
                </div>
            </div>

            {results.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                    <p className="text-lg">No results found. Try searching for something else!</p>
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
                    {results.map((item, idx) => (
                        <Card 
                            key={`${item.subjectId || idx}`} 
                            item={item} 
                            onClick={() => onSelect(item)} 
                        />
                    ))}
                </div>
            )}
        </main>
    );
}
