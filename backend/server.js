const express = require('express');
const axios = require('axios');
const cors = require('cors');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin.startsWith('http://localhost:')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(cookieParser());
app.use(express.json());

// API bases
const H5_API = 'https://h5-api.aoneroom.com/wefeed-h5api-bff';
const PLAY_API = 'https://movie-box.co/wefeed-h5api-bff';

// Browser-like headers
const getHeaders = (referer = 'https://movie-box.co/') => ({
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
  'Accept': 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
  'Referer': referer,
  'Origin': 'https://movie-box.co',
});

// Video headers (full spoof)
const videoHeaders = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
  'Accept': '*/*',
  'Accept-Encoding': 'identity',
  'Accept-Language': 'en-US,en;q=0.9',
  'Referer': 'https://movie-box.co/',
  'Origin': 'https://movie-box.co',
  'Connection': 'keep-alive',
  'Sec-Fetch-Dest': 'video',
  'Sec-Fetch-Mode': 'no-cors',
  'Sec-Fetch-Site': 'cross-site',
  'Range': 'bytes=0-',
};

// ==================== API ROUTES ====================

// Home
app.get('/api/home', async (req, res) => {
  try {
    const { data } = await axios.get(`${H5_API}/home?host=movie-box.co`, { headers: getHeaders() });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Trending
app.get('/api/trending', async (req, res) => {
  try {
    const { page = '0', perPage = '18' } = req.query;
    const { data } = await axios.get(`${H5_API}/subject/trending`, {
      params: { page, perPage },
      headers: getHeaders()
    });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Search
app.post('/api/search', async (req, res) => {
  try {
    const { data } = await axios.post(`${H5_API}/subject/search`, req.body, { headers: getHeaders() });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Search suggestions
app.post('/api/search-suggest', async (req, res) => {
  try {
    const { data } = await axios.post(`${H5_API}/subject/search-suggest`, req.body, { headers: getHeaders() });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Detail
app.get('/api/detail', async (req, res) => {
  try {
    const { subjectId } = req.query;
    const { data } = await axios.get(`${H5_API}/detail`, {
      params: { subjectId, lang: 'en' },
      headers: getHeaders()
    });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Play (with auth cookies forwarded)
app.get('/api/play', async (req, res) => {
  try {
    const { subjectId, se = '1', ep = '1', detailPath = '' } = req.query;

    // Forward browser cookies
    const cookies = {
      token: req.cookies.token || '',
      mb_token: req.cookies.mb_token || '',
      i18n_lang: req.cookies.i18n_lang || 'en',
    };

    const cookieHeader = Object.entries(cookies)
      .map(([key, val]) => `${key}=${val}`)
      .join('; ');

    const { data } = await axios.get(`${PLAY_API}/subject/play`, {
      params: { subjectId, se, ep, detailPath },
      headers: {
        ...getHeaders(`https://movie-box.co/movies/${detailPath}?id=${subjectId}`),
        'x-client-info': '{"timezone":"Asia/Calcutta"}',
        'x-source': 'web',
        'Cookie': cookieHeader,
      },
    });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Video Proxy
app.get('/proxy-video', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).send('Missing url');

    console.log('📺 Proxying:', url.substring(0, 100));

    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Encoding': 'identity',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://movie-box.co/',
        'Origin': 'https://movie-box.co',
        'Connection': 'keep-alive',
        'Sec-Fetch-Dest': 'video',
        'Sec-Fetch-Mode': 'no-cors',
        'Sec-Fetch-Site': 'cross-site',
        'Pragma': 'no-cache',
        'Cache-Control': 'no-cache',
      },
      responseType: 'stream',
      timeout: 30000,
    });

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Cache-Control', 'no-cache');

    response.data.pipe(res);

    response.data.on('error', (err) => {
      console.error('Stream error:', err);
      res.end();
    });

  } catch (e) {
    console.error('Proxy error:', e.message);
    res.status(500).send(e.message);
  }
});

// Background Download Setup
const fs = require('fs');
const path = require('path');
const DOWNLOAD_FOLDER = path.join(__dirname, 'downloaded_videos');
if (!fs.existsSync(DOWNLOAD_FOLDER)) {
  fs.mkdirSync(DOWNLOAD_FOLDER, { recursive: true });
}

const downloads = {};

// Start Download
app.get('/api/start-download', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'Missing url' });

    const downloadId = Math.random().toString(36).substring(2, 10);
    const filepath = path.join(DOWNLOAD_FOLDER, `video_${downloadId}.mp4`);

    downloads[downloadId] = {
      path: filepath,
      total: 0,
      downloaded: 0,
      complete: false,
      error: null
    };

    // Run download in background
    (async () => {
      try {
        const response = await axios({
          method: 'get',
          url: url,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
            'Referer': 'https://movie-box.co/',
            'Origin': 'https://movie-box.co',
          },
          responseType: 'stream',
          timeout: 120000,
        });

        const totalLength = parseInt(response.headers['content-length'] || '0', 10);
        downloads[downloadId].total = totalLength;

        const writer = fs.createWriteStream(filepath);
        response.data.pipe(writer);

        response.data.on('data', (chunk) => {
          downloads[downloadId].downloaded += chunk.length;
        });

        writer.on('finish', () => {
          downloads[downloadId].complete = true;
        });

        writer.on('error', (err) => {
          downloads[downloadId].error = err.message;
        });

      } catch (err) {
        downloads[downloadId].error = err.message;
      }
    })();

    res.json({ success: true, downloadId });

  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Download Progress
app.get('/api/download-progress', (req, res) => {
  const { downloadId } = req.query;
  if (!downloadId || !downloads[downloadId]) {
    return res.status(400).json({ error: 'Invalid download ID' });
  }

  const info = downloads[downloadId];
  if (info.error) {
    return res.json({ error: info.error });
  }
  if (info.complete) {
    return res.json({ complete: true, percent: 100 });
  }

  const percent = info.total > 0 ? Math.round((info.downloaded / info.total) * 100) : 0;
  res.json({ complete: false, percent });
});

// Serve Local Video
app.get('/api/local-video', (req, res) => {
  const { downloadId } = req.query;
  if (!downloadId || !downloads[downloadId]) {
    return res.status(404).send('Invalid download ID');
  }

  const filepath = downloads[downloadId].path;
  if (!fs.existsSync(filepath)) {
    return res.status(404).send('File not found');
  }

  res.sendFile(filepath, {
    headers: {
      'Content-Type': 'video/mp4',
    }
  });
});

app.listen(PORT, () => {
  console.log(`🎬 Backend running on http://localhost:${PORT}`);
});