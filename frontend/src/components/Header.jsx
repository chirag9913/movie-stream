import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';

export default function Header({ onSearch }) {
    const [query, setQuery] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const suggestionRef = useRef(null);
    const debounceTimer = useRef(null);

    // Handle clicking outside to close suggestions
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (suggestionRef.current && !suggestionRef.current.contains(event.target)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Handle suggestion fetch
    const handleInputChange = (val) => {
        setQuery(val);
        
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        
        if (val.trim().length < 1) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        debounceTimer.current = setTimeout(async () => {
            try {
                const data = await api.searchSuggest(val.trim());
                if (data && data.items && data.items.length > 0) {
                    setSuggestions(data.items);
                    setShowSuggestions(true);
                } else {
                    setSuggestions([]);
                    setShowSuggestions(false);
                }
            } catch (e) {
                setSuggestions([]);
                setShowSuggestions(false);
            }
        }, 300);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (query.trim()) {
            onSearch(query.trim());
            setShowSuggestions(false);
        }
    };

    const handleSuggestionClick = (suggestion) => {
        setQuery(suggestion);
        onSearch(suggestion);
        setShowSuggestions(false);
    };

    return (
        <header className="fixed top-0 left-0 right-0 h-16 bg-[#0a0416]/95 backdrop-blur-md border-b border-white/10 z-50 flex items-center justify-between px-6">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => window.location.reload()}>
                <span className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
                    🎬 Pixartual
                </span>
            </div>
            
            <div ref={suggestionRef} className="flex-1 max-w-md mx-4 relative">
                <form onSubmit={handleSubmit} className="w-full">
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search..."
                            value={query}
                            onChange={(e) => handleInputChange(e.target.value)}
                            onFocus={() => query.trim().length > 0 && suggestions.length > 0 && setShowSuggestions(true)}
                            className="w-full bg-white/10 text-white px-5 py-2 rounded-full outline-none border border-white/20 focus:border-purple-500 transition text-sm"
                        />
                        <button type="submit" className="absolute right-4 top-2.5 text-gray-400 hover:text-white">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </button>
                    </div>
                </form>

                {showSuggestions && suggestions.length > 0 && (
                    <div className="absolute top-full left-0 w-full mt-2 bg-[#1a1030] rounded-xl shadow-2xl overflow-hidden border border-white/10 z-50 max-h-80 overflow-y-auto">
                        {suggestions.map((item, idx) => (
                            <div
                                key={idx}
                                onClick={() => handleSuggestionClick(item.word)}
                                className="flex items-center gap-3 px-4 py-3 hover:bg-white/10 cursor-pointer text-sm text-gray-200 transition"
                            >
                                🔍 <span className="font-medium">{item.word}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            
            <div className="flex items-center gap-4">
                <span className="text-sm text-gray-400 hidden sm:inline">Premium Entertainment</span>
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 flex items-center justify-center font-bold text-sm">
                    P
                </div>
            </div>
        </header>
    );
}
