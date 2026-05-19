
const API_BASE = 'http://localhost:5000';

export async function fetchAPI(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const config = {
        credentials: 'include',
        ...options,
    };

    const res = await fetch(url, config);
    const data = await res.json();

    if (data.code !== 0) throw new Error(data.message || 'API error');
    return data.data;
}

export const api = {
    home: () => fetchAPI('/api/home'),
    trending: (page = 0) => fetchAPI(`/api/trending?page=${page}&perPage=18`),
    search: (keyword, page = 0) => fetchAPI('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword, page: String(page), perPage: 18, subjectType: 0 }),
    }),
    searchSuggest: (keyword) => fetchAPI('/api/search-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword, perPage: 8 }),
    }),
    detail: (subjectId) => fetchAPI(`/api/detail?subjectId=${subjectId}&lang=en`),
    play: (subjectId, se, ep, detailPath) => fetchAPI(`/api/play?subjectId=${subjectId}&se=${se}&ep=${ep}&detailPath=${detailPath}`),
    proxyVideo: (url) => `${API_BASE}/proxy-video?url=${encodeURIComponent(url)}`,
    startDownload: (url) => fetchAPI(`/api/start-download?url=${encodeURIComponent(url)}`),
    downloadProgress: (downloadId) => fetchAPI(`/api/download-progress?downloadId=${downloadId}`),
    localVideo: (downloadId) => `${API_BASE}/api/local-video?downloadId=${downloadId}`,
};