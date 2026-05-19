import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import Artplayer from 'artplayer';

// Helper to determine the default season and episode code
const getDefaultSeasonAndEpisode = (detailObj, subjectObj) => {
    const isMovie = subjectObj?.subjectType === 1;
    const seasonsList = detailObj?.resource?.seasons || [];
    
    let defaultSe = 1;
    let defaultEp = 1;

    if (seasonsList.length > 0) {
        // If seasons list exists, pick the first season's 'se' code (which can be 0 or 1)
        defaultSe = seasonsList[0].se;
        defaultEp = 1;
    } else {
        // If no seasons list (e.g. Movie)
        if (isMovie) {
            // Movies often default to season 0 or metadata's season value
            defaultSe = subjectObj?.season !== undefined ? subjectObj.season : 0;
            defaultEp = 1;
        } else {
            // TV Series fallback
            defaultSe = subjectObj?.season !== undefined ? subjectObj.season : 1;
            defaultEp = 1;
        }
    }
    return { se: defaultSe, ep: defaultEp };
};

export default function DetailPage({ subject, detail, onBack }) {
    if (!subject) return null;

    // Active details (can switch when user changes dub track)
    const [activeSubject, setActiveSubject] = useState(subject);
    const [activeDetail, setActiveDetail] = useState(detail);
    const [currentSeason, setCurrentSeason] = useState(1);
    const [currentEpisode, setCurrentEpisode] = useState(1);
    const [currentDub, setCurrentDub] = useState(null);
    const [streams, setStreams] = useState([]);
    const [loadingStreams, setLoadingStreams] = useState(false);
    const [streamError, setStreamError] = useState('');
    const [activeStreamUrl, setActiveStreamUrl] = useState('');
    const [activeStreamIndex, setActiveStreamIndex] = useState(-1);

    // Download flow states
    const [downloadPercent, setDownloadPercent] = useState(0);
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadStatus, setDownloadStatus] = useState('');
    const downloadPollRef = useRef(null);

    // Player UI language setting
    const [playerLang, setPlayerLang] = useState('en');

    // Artplayer refs
    const artContainerRef = useRef(null);
    const playerInstanceRef = useRef(null);

    // Get available dubs/languages from loaded detail data or fallback to subject
    const dubs = activeDetail?.subject?.dubs || activeSubject?.dubs || subject?.dubs || [];

    // 1. Sync state when component mounts / subject or detail changes
    useEffect(() => {
        const actualSubject = detail?.subject || subject;
        setActiveSubject(actualSubject);
        setActiveDetail(detail);

        const { se, ep } = getDefaultSeasonAndEpisode(detail, actualSubject);
        setCurrentSeason(se);
        setCurrentEpisode(ep);

        setStreams([]);
        setActiveStreamUrl('');
        setActiveStreamIndex(-1);
        setStreamError('');
        setDownloadPercent(0);
        setIsDownloading(false);
        setDownloadStatus('');

        const dubList = actualSubject.dubs || [];
        if (dubList.length > 0) {
            const orig = dubList.find(d => d.original) || dubList[0];
            const initialDub = {
                subjectId: orig.subjectId,
                detailPath: orig.detailPath || '',
                lanName: orig.lanName
            };
            setCurrentDub(initialDub);
            // Immediately start loading streams for this dub on mount
            loadStreamsForDub(orig.subjectId, se, ep, orig.detailPath || '');
        } else {
            const initialDub = {
                subjectId: actualSubject.subjectId,
                detailPath: actualSubject.detailPath || '',
                lanName: 'Default'
            };
            setCurrentDub(initialDub);
            // Immediately start loading streams for this dub on mount
            loadStreamsForDub(actualSubject.subjectId, se, ep, actualSubject.detailPath || '');
        }

        return () => {
            if (downloadPollRef.current) clearInterval(downloadPollRef.current);
            if (playerInstanceRef.current && playerInstanceRef.current.destroy) {
                playerInstanceRef.current.destroy(false);
                playerInstanceRef.current = null;
            }
        };
    }, [subject, detail]);

    // 2. Initialize / Update Artplayer instance when activeStreamUrl or playerLang changes
    useEffect(() => {
        if (!artContainerRef.current) return;

        // Clean up any existing player instance
        if (playerInstanceRef.current && playerInstanceRef.current.destroy) {
            playerInstanceRef.current.destroy(false);
            playerInstanceRef.current = null;
        }

        if (!activeStreamUrl) return;

        // Clean container just in case
        const container = artContainerRef.current;
        container.innerHTML = '';

        // Initialize Artplayer with VLC-style features and dynamic localization
        const art = new Artplayer({
            container: container,
            url: activeStreamUrl,
            autoplay: true,
            autoSize: false,
            autoMini: true,
            setting: true,       // Settings panel
            playbackRate: true,  // Playback speed rate menu
            aspectRatio: true,   // Aspect ratio switching
            fullscreen: true,    // Native fullscreen
            fullscreenWeb: true, // Browser full window screen
            miniProgressBar: true,
            pip: true,
            screenshot: true,
            theme: '#8b5cf6',    // Purple accent color
            moreVideoAttr: {
                crossOrigin: 'anonymous',
                controlsList: 'nodownload'
            },
            lang: playerLang,
            i18n: {
                'es': {
                    'Play': 'Reproducir',
                    'Pause': 'Pausa',
                    'Volume': 'Volumen',
                    'Mute': 'Silenciar',
                    'Aspect Ratio': 'Aspecto',
                    'Playback Speed': 'Velocidad',
                    'Fullscreen': 'Pantalla Completa',
                    'Web Fullscreen': 'Pantalla Completa Web',
                    'Setting': 'Ajustes',
                    'Screenshot': 'Captura de pantalla',
                },
                'fr': {
                    'Play': 'Lire',
                    'Pause': 'Pause',
                    'Volume': 'Volume',
                    'Mute': 'Muet',
                    'Aspect Ratio': 'Format',
                    'Playback Speed': 'Vitesse',
                    'Fullscreen': 'Plein Écran',
                    'Setting': 'Paramètres',
                },
                'hi': {
                    'Play': 'चलाएं',
                    'Pause': 'रोकें',
                    'Volume': 'आवाज',
                    'Mute': 'म्यूट',
                    'Setting': 'सेटिंग',
                },
                'zh-cn': {
                    'Play': '播放',
                    'Pause': '暂停',
                    'Volume': '音量',
                    'Mute': '静音',
                    'Aspect Ratio': '画面比例',
                    'Playback Speed': '播放速度',
                    'Setting': '设置',
                }
            }
        });

        playerInstanceRef.current = art;

        return () => {
            if (playerInstanceRef.current && playerInstanceRef.current.destroy) {
                playerInstanceRef.current.destroy(false);
                playerInstanceRef.current = null;
            }
        };
    }, [activeStreamUrl, playerLang]);

    // Synchronous stream loader to avoid state race conditions
    const loadStreamsForDub = async (sid, season, episode, detailPath) => {
        setLoadingStreams(true);
        setStreamError('');
        setStreams([]);
        setActiveStreamUrl('');
        setActiveStreamIndex(-1);
        setDownloadPercent(0);
        setIsDownloading(false);
        setDownloadStatus('');
        if (downloadPollRef.current) clearInterval(downloadPollRef.current);

        try {
            const data = await api.play(sid, season, episode, detailPath || '');
            const ss = data.streams || [];
            if (ss.length === 0) {
                setStreamError('⚠️ No streams available. Try another option.');
                setLoadingStreams(false);
                return;
            }
            setStreams(ss);

            // Auto-select and play best quality
            const best = ss.reduce((a, b) =>
                parseInt(a.resolutions) > parseInt(b.resolutions) ? a : b
            );
            const idx = ss.indexOf(best);
            setActiveStreamIndex(idx);

            // Play stream immediately via proxy
            const proxyUrl = api.proxyVideo(best.url);
            setActiveStreamUrl(proxyUrl);
            setDownloadStatus('Streaming via proxy...');
        } catch (e) {
            setStreamError('Error loading streams: ' + e.message);
        }
        setLoadingStreams(false);
    };

    // Playback Option 1: Stream via Proxy
    const handleStreamPlayback = () => {
        if (activeStreamIndex < 0 || streams.length === 0) return;
        const selectedStream = streams[activeStreamIndex];
        
        setDownloadStatus('Streaming via proxy...');
        setIsDownloading(false);
        if (downloadPollRef.current) clearInterval(downloadPollRef.current);
        
        setActiveStreamUrl(api.proxyVideo(selectedStream.url));
    };

    // Playback Option 2: Download locally and play
    const handleDownloadPlayback = async () => {
        if (activeStreamIndex < 0 || streams.length === 0) return;
        const selectedStream = streams[activeStreamIndex];

        setIsDownloading(true);
        setDownloadPercent(0);
        setDownloadStatus('Initializing download on server...');
        setActiveStreamUrl('');
        if (downloadPollRef.current) clearInterval(downloadPollRef.current);

        try {
            const data = await api.startDownload(selectedStream.url);
            if (!data.success) throw new Error(data.error || 'Failed to start download');

            const dlId = data.downloadId;
            setDownloadStatus('Downloading to server... 0%');

            downloadPollRef.current = setInterval(async () => {
                try {
                    const prog = await api.downloadProgress(dlId);
                    if (prog.error) {
                        clearInterval(downloadPollRef.current);
                        setDownloadStatus(`❌ Download failed: ${prog.error}`);
                        setIsDownloading(false);
                    } else if (prog.complete) {
                        clearInterval(downloadPollRef.current);
                        setDownloadPercent(100);
                        setDownloadStatus('✅ Download complete! Starting player...');
                        
                        setTimeout(() => {
                            setActiveStreamUrl(api.localVideo(dlId));
                            setDownloadStatus('✅ Playing local file (Referer bypassed)');
                            setIsDownloading(false);
                        }, 800);
                    } else {
                        setDownloadPercent(prog.percent || 0);
                        setDownloadStatus(`⬇ Downloading to server... ${prog.percent || 0}%`);
                    }
                } catch (err) {
                    clearInterval(downloadPollRef.current);
                    setDownloadStatus(`❌ Connection error: ${err.message}`);
                    setIsDownloading(false);
                }
            }, 1000);

        } catch (err) {
            setDownloadStatus(`❌ ${err.message}`);
            setIsDownloading(false);
        }
    };

    // Trigger dub/language switches instantly and synchronously
    const handleDubChange = async (dub) => {
        setLoadingStreams(true);
        setStreamError('');
        try {
            const data = await api.detail(dub.subjectId);
            setActiveDetail(data);
            const actualSub = data.subject || activeSubject;
            if (data.subject) {
                setActiveSubject(data.subject);
            }
            
            setCurrentDub({
                subjectId: dub.subjectId,
                detailPath: dub.detailPath || '',
                lanName: dub.lanName
            });

            // Derive initial season/episode for this selected language
            const { se, ep } = getDefaultSeasonAndEpisode(data, actualSub);
            setCurrentSeason(se);
            setCurrentEpisode(ep);

            // Fetch streams for the selected language
            await loadStreamsForDub(dub.subjectId, se, ep, dub.detailPath || '');
        } catch (e) {
            setStreamError('Failed to load dub: ' + e.message);
        }
        setLoadingStreams(false);
    };

    const handleSeasonSelect = async (se) => {
        setCurrentSeason(se);
        setCurrentEpisode(1);
        const sid = currentDub ? currentDub.subjectId : activeSubject.subjectId;
        const dp = currentDub ? currentDub.detailPath : (activeSubject.detailPath || '');
        await loadStreamsForDub(sid, se, 1, dp);
    };

    const handleEpisodeSelect = async (ep) => {
        setCurrentEpisode(ep);
        const sid = currentDub ? currentDub.subjectId : activeSubject.subjectId;
        const dp = currentDub ? currentDub.detailPath : (activeSubject.detailPath || '');
        await loadStreamsForDub(sid, currentSeason, ep, dp);
    };

    // UI Calculations
    const title = activeDetail?.title || activeSubject.title || activeSubject.name || 'Loading...';
    const introduction = (activeDetail?.description || activeDetail?.introduction || activeSubject.description || activeSubject.postTitle || '').replace(/<br\s*\/?>/g, '\n');
    const score = activeSubject.imdbRatingValue || activeDetail?.subject?.imdbRatingValue || '?';
    const year = activeSubject.releaseDate?.slice(0, 4) || activeDetail?.subject?.releaseDate?.slice(0, 4) || '';
    const subjectTypeLabel = activeSubject.subjectType === 1 ? 'Movie' : 'TV Series';
    const isMovie = activeSubject.subjectType === 1;
    const seasons = activeDetail?.resource?.seasons || [];

    // Seasons items derivation
    let seasonItems = [];
    if (seasons.length > 0) {
        seasonItems = seasons;
    } else {
        const mxSeasons = activeSubject.subjectType === 2 ? 4 : 1;
        seasonItems = Array.from({ length: mxSeasons }, (_, i) => ({ se: i + 1 }));
    }

    // Episodes count derivation
    let currentMaxEp = 13;
    if (seasons.length > 0) {
        const matchedS = seasons.find(s => s.se === currentSeason);
        if (matchedS) currentMaxEp = matchedS.maxEp;
    } else {
        if (isMovie) {
            currentMaxEp = 1;
        }
    }
    const episodeItems = Array.from({ length: currentMaxEp }, (_, i) => i + 1);

    return (
        <div className="max-w-7xl mx-auto px-4 pt-20 pb-16">
            {/* Back Button */}
            <button 
                onClick={onBack}
                className="flex items-center gap-2 text-purple-400 hover:text-purple-300 font-semibold mb-6 transition"
            >
                ← Back to Home
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: Player and Controls */}
                <div className="lg:col-span-2 flex flex-col gap-6">
                    
                    {/* Video Player Box */}
                    <div className="bg-[#140d24] border border-white/10 rounded-2xl p-5 shadow-2xl">
                        
                        {/* Player Header & Language Selector */}
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-md font-bold flex items-center gap-2 text-purple-300">
                                🎬 ArtPlayer (VLC Mode) {streams[activeStreamIndex] && `(${streams[activeStreamIndex].resolutions}P)`}
                            </h3>
                            
                            <div className="flex items-center gap-2">
                                <label className="text-xs text-white/50 uppercase font-semibold">Player Language:</label>
                                <select 
                                    value={playerLang} 
                                    onChange={(e) => setPlayerLang(e.target.value)}
                                    className="bg-[#0f061f] border border-white/20 text-white rounded-lg px-2.5 py-1 text-xs outline-none focus:border-purple-500 transition"
                                >
                                    <option value="en">English</option>
                                    <option value="es">Español</option>
                                    <option value="fr">Français</option>
                                    <option value="hi">हिन्दी</option>
                                    <option value="zh-cn">中文</option>
                                </select>
                            </div>
                        </div>

                        {/* Player Container */}
                        <div className="relative rounded-xl overflow-hidden bg-black border border-white/10 aspect-video shadow-inner">
                            <div ref={artContainerRef} className="w-full h-full" style={{ minHeight: '320px' }} />
                            {!activeStreamUrl && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090412]/80 backdrop-blur-xs gap-3">
                                    {loadingStreams ? (
                                        <div className="text-purple-400 font-medium animate-pulse">Loading streams...</div>
                                    ) : (
                                        <div className="text-white/40 text-sm">Waiting for playback stream...</div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Download Progress Bar */}
                        {(isDownloading || downloadPercent > 0) && (
                            <div className="w-full bg-white/10 h-2 rounded-full mt-4 overflow-hidden">
                                <div 
                                    className="bg-blue-500 h-full transition-all duration-300"
                                    style={{ width: `${downloadPercent}%` }}
                                />
                            </div>
                        )}

                        {/* Action buttons */}
                        {streams.length > 0 && (
                            <div className="mt-5 flex flex-wrap gap-3 items-center justify-between border-t border-white/5 pt-4">
                                <div className="flex gap-2">
                                    <button
                                        onClick={handleStreamPlayback}
                                        disabled={isDownloading}
                                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-semibold px-4 py-2 rounded-lg text-xs transition duration-200"
                                    >
                                        ▶ Stream via Proxy
                                    </button>
                                    <button
                                        onClick={handleDownloadPlayback}
                                        disabled={isDownloading}
                                        className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-semibold px-4 py-2 rounded-lg text-xs transition duration-200"
                                    >
                                        ⬇ Download & Play
                                    </button>
                                </div>

                                {downloadStatus && (
                                    <span className="text-xs font-semibold text-purple-300 animate-pulse bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
                                        {downloadStatus}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Stream Quality Selector */}
                    {streams.length > 0 && (
                        <div className="bg-[#140d24] border border-white/10 rounded-2xl p-5 shadow-2xl">
                            <h4 className="text-xs text-white/50 uppercase font-semibold mb-3">Available Video Quality:</h4>
                            <div className="flex flex-wrap gap-2">
                                {streams.map((s, idx) => {
                                    const isSelected = activeStreamIndex === idx;
                                    return (
                                        <button
                                            key={idx}
                                            onClick={() => {
                                                setActiveStreamIndex(idx);
                                                setActiveStreamUrl(api.proxyVideo(s.url));
                                                setDownloadStatus('Streaming via proxy...');
                                            }}
                                            className={`px-4 py-2 rounded-lg text-sm transition ${isSelected ? 'bg-green-600 text-white font-medium' : 'bg-white/5 hover:bg-white/10 text-white/70'}`}
                                        >
                                            {s.resolutions}P ({(s.size / 1024 / 1024).toFixed(0)}MB)
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Seasons & Episodes list (ONLY for TV Series!) */}
                    {!isMovie && (
                        <div className="bg-[#140d24] border border-white/10 rounded-2xl p-5 shadow-2xl flex flex-col gap-5">
                            {/* Seasons Selection */}
                            <div>
                                <h4 className="text-xs text-white/50 uppercase font-semibold mb-3">Seasons:</h4>
                                <div className="flex flex-wrap gap-2">
                                    {seasonItems.map((s, idx) => {
                                        const isSelected = currentSeason === s.se;
                                        return (
                                            <button
                                                key={idx}
                                                onClick={() => handleSeasonSelect(s.se)}
                                                className={`px-3 py-1.5 rounded-lg text-sm transition ${isSelected ? 'bg-purple-600 text-white font-medium' : 'bg-white/5 hover:bg-white/10 text-white/70'}`}
                                            >
                                                S{s.se} {s.maxEp && <span className="text-white/40 text-xs">({s.maxEp} eps)</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Episodes Selection */}
                            <div>
                                <h4 className="text-xs text-white/50 uppercase font-semibold mb-3">Episodes:</h4>
                                <div className="flex flex-wrap gap-2 max-h-52 overflow-y-auto pr-2" style={{ scrollbarWidth: 'thin' }}>
                                    {episodeItems.map((ep) => {
                                        const isSelected = currentEpisode === ep;
                                        // Look up available resolution for this episode inside details seasons resource
                                        const epRes = activeDetail?.resource?.seasons
                                            ?.find(s => s.se === currentSeason)
                                            ?.resolutions?.find(r => r.epNum === ep)
                                            ?.resolution;

                                        return (
                                            <button
                                                key={ep}
                                                onClick={() => handleEpisodeSelect(ep)}
                                                className={`px-3 py-1.5 rounded-lg text-sm transition ${isSelected ? 'bg-purple-600 text-white font-medium' : 'bg-white/5 hover:bg-white/10 text-white/70'}`}
                                            >
                                                Ep{String(ep).padStart(2, '0')} {epRes && <span className="text-[10px] opacity-60 ml-1">[{epRes}P]</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Stream Error Message */}
                    {streamError && (
                        <p className="text-yellow-400 text-sm py-3 px-4 bg-yellow-400/10 border border-yellow-400/20 rounded-xl">
                            {streamError}
                        </p>
                    )}
                </div>

                {/* Right Column: Title Info & Details */}
                <div className="flex flex-col gap-6">
                    {/* Main Details Panel */}
                    <div className="bg-[#140d24] border border-white/10 rounded-2xl p-5 shadow-2xl">
                        <div className="flex justify-center mb-5">
                            <img 
                                src={activeDetail?.cover?.url || activeSubject.cover?.url || ''} 
                                alt={title} 
                                className="w-48 rounded-xl shadow-2xl object-cover border border-white/10 hover:scale-103 transition duration-300"
                            />
                        </div>

                        <h2 className="text-xl font-bold text-center lg:text-left">{title}</h2>
                        
                        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mt-3">
                            <span className="bg-yellow-500 text-black text-xs px-2.5 py-0.5 rounded-full font-bold">
                                ⭐ {score}
                            </span>
                            {year && <span className="text-white/60 text-xs">{year}</span>}
                            <span className="bg-white/10 text-white/80 text-xs px-2.5 py-0.5 rounded-full">
                                {subjectTypeLabel}
                            </span>
                        </div>

                        {/* Genres */}
                        {(activeSubject.genre || activeDetail?.genre) && (
                            <div className="flex flex-wrap justify-center lg:justify-start gap-1 mt-4">
                                {(activeSubject.genre || activeDetail?.genre).split(',').map((g, idx) => (
                                    <span key={idx} className="bg-white/5 border border-white/10 px-2.5 py-0.5 rounded-full text-xs text-purple-300">
                                        {g.trim()}
                                    </span>
                                ))}
                            </div>
                        )}

                        {/* Audio / Dubbing language */}
                        {dubs.length > 0 && (
                            <div className="mt-5 border-t border-white/5 pt-4">
                                <span className="text-xs text-white/50 uppercase font-semibold block mb-2">Available Languages:</span>
                                <div className="flex flex-wrap gap-2">
                                    {dubs.map((d, idx) => {
                                        const isSelected = currentDub?.subjectId === d.subjectId;
                                        return (
                                            <button
                                                key={idx}
                                                onClick={() => handleDubChange(d)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${isSelected ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/20' : 'bg-white/5 hover:bg-white/10 text-white/70'}`}
                                            >
                                                {d.lanName}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Description */}
                        <div className="mt-5 border-t border-white/5 pt-4">
                            <span className="text-xs text-white/50 uppercase font-semibold block mb-2">Overview:</span>
                            <p className="text-white/70 text-sm leading-relaxed whitespace-pre-line max-h-60 overflow-y-auto pr-2" style={{ scrollbarWidth: 'thin' }}>
                                {introduction || 'No overview description available.'}
                            </p>
                        </div>

                        {/* Resource Info */}
                        {activeDetail?.resource && (
                            <div className="text-white/30 text-[10px] mt-4 border-t border-white/5 pt-3">
                                Source: {activeDetail.resource.source || 'Unknown'} · Provider: {activeDetail.resource.uploadBy || 'System'}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
