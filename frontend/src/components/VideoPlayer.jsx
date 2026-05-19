
import React, { useState, useRef } from 'react';
import { api } from '../api';

export default function VideoPlayer({ subjectId, detailPath, dubSubjectId, dubDetailPath }) {
    const [season, setSeason] = useState(1);
    const [episode, setEpisode] = useState(1);
    const [streams, setStreams] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const playerRef = useRef(null);

    const sid = dubSubjectId || subjectId;
    const dp = dubDetailPath || detailPath;

    const loadStreams = async () => {
        setLoading(true);
        setError('');
        setStreams([]);
        try {
            const data = await api.play(sid, season, episode, dp);
            if (data.streams?.length) {
                setStreams(data.streams);
                // Auto-play best quality
                const best = data.streams.reduce((a, b) =>
                    parseInt(a.resolutions) > parseInt(b.resolutions) ? a : b
                );
                playUrl(best.url);
            } else {
                setError('No streams available for this episode');
            }
        } catch (e) {
            setError('Failed to load streams');
        }
        setLoading(false);
    };

    const playUrl = (url) => {
        if (playerRef.current) {
            playerRef.current.src = api.proxyVideo(url);
            playerRef.current.load();
            playerRef.current.play().catch(() => { });
        }
    };

    return (
        <div className="mt-4">
            <div className="flex gap-2 mb-3">
                <select value={season} onChange={e => setSeason(Number(e.target.value))}
                    className="bg-white/10 rounded px-3 py-1 text-sm">
                    {[1, 2, 3, 4].map(s => <option key={s} value={s}>Season {s}</option>)}
                </select>
                <select value={episode} onChange={e => setEpisode(Number(e.target.value))}
                    className="bg-white/10 rounded px-3 py-1 text-sm">
                    {Array.from({ length: 24 }, (_, i) => i + 1).map(e =>
                        <option key={e} value={e}>Ep {String(e).padStart(2, '0')}</option>
                    )}
                </select>
                <button onClick={loadStreams} disabled={loading}
                    className="bg-purple-600 hover:bg-purple-700 px-4 py-1 rounded text-sm font-bold">
                    {loading ? 'Loading...' : '▶ Watch'}
                </button>
            </div>

            {error && <p className="text-yellow-400 text-sm mb-2">{error}</p>}

            {streams.length > 0 && (
                <div className="flex gap-2 mb-3">
                    {streams.map((s, i) => (
                        <button key={i} onClick={() => playUrl(s.url)}
                            className={`px-3 py-1 rounded text-sm ${s.resolutions === '1080' ? 'bg-green-600' : 'bg-white/10 hover:bg-white/20'}`}>
                            {s.resolutions}P
                        </button>
                    ))}
                </div>
            )}

            <video ref={playerRef} controls className="w-full rounded-xl mt-3" />
        </div>
    );
}