import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import TrendingGrid from './components/TrendingGrid';
import SearchResults from './components/SearchResults';
import DetailPage from './components/DetailPage';
import { api } from './api';

export default function App() {
    const [banners, setBanners] = useState([]);
    const [trending, setTrending] = useState([]);
    const [trendingPage, setTrendingPage] = useState(0);
    const [searchResults, setSearchResults] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [detailData, setDetailData] = useState(null);

    useEffect(() => {
        loadHome();
        loadTrending(0, true);
    }, []);

    const loadHome = async () => {
        try {
            const data = await api.home();
            const items = data.operatingList?.find(o => o.type === 'BANNER')?.banner?.items || [];
            setBanners(items);
        } catch (e) { console.error(e); }
    };

    const loadTrending = async (page, reset = false) => {
        try {
            const data = await api.trending(page);
            setTrending(prev => reset ? data.subjectList : [...prev, ...data.subjectList]);
            setTrendingPage(page + 1);
        } catch (e) { console.error(e); }
    };

    const handleSearch = async (query) => {
        setSearchQuery(query);
        try {
            const data = await api.search(query);
            setSearchResults(data.items || []);
        } catch (e) { setSearchResults([]); }
    };

    const openDetail = async (subject) => {
        setSelectedSubject(subject);
        try {
            const data = await api.detail(subject.subjectId);
            setDetailData(data);
        } catch (e) { setDetailData(null); }
    };

    const closeDetail = () => {
        setSelectedSubject(null);
        setDetailData(null);
    };

    return (
        <div className="min-h-screen bg-[#0a0416] text-white">
            <Header onSearch={handleSearch} />

            {selectedSubject ? (
                <DetailPage
                    subject={selectedSubject}
                    detail={detailData}
                    onBack={closeDetail}
                />
            ) : searchResults ? (
                <SearchResults
                    query={searchQuery}
                    results={searchResults}
                    onSelect={openDetail}
                    onBack={() => setSearchResults(null)}
                />
            ) : (
                <main className="max-w-7xl mx-auto px-4 pt-24 pb-16">
                    {/* Banners */}
                    <section className="mb-10">
                        <h2 className="text-lg font-bold mb-4">🎯 Featured</h2>
                        <div className="flex gap-4 overflow-x-auto pb-4" style={{ scrollbarWidth: 'none' }}>
                            {banners.slice(0, 6).map((b, i) => (
                                <div key={i} className="flex-shrink-0 w-72 cursor-pointer hover:scale-105 transition"
                                    onClick={() => openDetail(b.subject)}>
                                    <div className="aspect-video rounded-xl overflow-hidden bg-gray-800">
                                        <img src={b.image?.url} alt="" className="w-full h-full object-cover" />
                                    </div>
                                    <p className="text-sm mt-2 truncate">{b.title}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Trending */}
                    <TrendingGrid
                        items={trending}
                        onSelect={openDetail}
                        onLoadMore={() => loadTrending(trendingPage)}
                    />
                </main>
            )}
        </div>
    );
}
