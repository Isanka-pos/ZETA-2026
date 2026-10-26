'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// GitHub session store
//
// Hama connect karapu number ekakge session (creds + keys) eka PRIVATE GitHub
// repo ekak athule (branch: bot-sessions) save karanawa. Deploy / restart /
// aluth runner ekak awilla bot start wenakota me store eken sessions restore
// wela, aye pair karanna one na.
//
// • 1 session = 1 gzip file  →  sessions/<sessionId>.json.gz
// • Git Data API use karala hama sync ekema "parent nathi" orphan commit ekak
//   widihata force-push karanawa → repo eke history wadila size ekak wadi wenne na.
// • Repo eka PUBLIC nam store eka auto-disable wenawa (private keys leak wenna ba).
//
// Env:
//   GH_SESSION_REPO      owner/repo   (default: GITHUB_REPOSITORY)
//   GH_SESSION_TOKEN     token        (default: GITHUB_TOKEN)  — contents:write
//   GH_SESSION_BRANCH    default "bot-sessions"
//   GH_SYNC_INTERVAL_MS  default 180000 (3 min)
//   GH_API_URL           default https://api.github.com
// ─────────────────────────────────────────────────────────────────────────────
const axios = require('axios');
const zlib = require('zlib');
const fs = require('fs-extra');
const path = require('path');

const REPO = process.env.GH_SESSION_REPO || process.env.GITHUB_REPOSITORY || '';
const TOKEN = process.env.GH_SESSION_TOKEN || process.env.GITHUB_TOKEN || '';
const BRANCH = process.env.GH_SESSION_BRANCH || 'bot-sessions';
const SYNC_MS = parseInt(process.env.GH_SYNC_INTERVAL_MS, 10) || 180000;
const API = process.env.GH_API_URL || 'https://api.github.com';

const http = axios.create({
    baseURL: API,
    timeout: 60000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'zeta-session-store'
    }
});

let enabled = false;
let branchExists = false;
let remote = new Map();      // sessionId -> blob sha currently on GitHub
const dirty = new Map();     // sessionId -> local folder to upload
const removed = new Set();   // sessionIds to delete from GitHub
let timer = null;
let chain = Promise.resolve();
let failStreak = 0;

const log = (...a) => console.log('🐙 GitHub-Store:', ...a);

function isEnabled() { return enabled; }
function list() { return [...remote.keys()]; }

async function loadRemote() {
    remote = new Map();
    branchExists = false;
    try {
        const { data: ref } = await http.get(`/repos/${REPO}/git/ref/heads/${BRANCH}`);
        const { data: commit } = await http.get(`/repos/${REPO}/git/commits/${ref.object.sha}`);
        const { data: tree } = await http.get(`/repos/${REPO}/git/trees/${commit.tree.sha}`, { params: { recursive: 1 } });
        for (const t of tree.tree || []) {
            const m = /^sessions\/(.+)\.json\.gz$/.exec(t.path);
            if (m && t.type === 'blob') remote.set(m[1], t.sha);
        }
        branchExists = true;
    } catch (e) {
        if (!(e.response && (e.response.status === 404 || e.response.status === 409))) throw e;
    }
}

async function init() {
    if (!REPO || !TOKEN) {
        log('off (GH_SESSION_REPO / GH_SESSION_TOKEN set karala na)');
        return false;
    }
    try {
        const { data: repo } = await http.get(`/repos/${REPO}`);
        if (!repo.private) {
            log(`⛔ ${REPO} PUBLIC repo ekak — session keys leak wenna puluwan nisa store eka disable kala. Private repo ekak use karanna (SESSION_REPO secret).`);
            return false;
        }
        await loadRemote();
        enabled = true;
        log(`ready ✅ repo=${REPO} branch=${BRANCH} — ${remote.size} session(s) found`);
        return true;
    } catch (e) {
        enabled = false;
        log('init failed:', e.response ? `${e.response.status} ${JSON.stringify(e.response.data).slice(0, 200)}` : e.message);
        return false;
    }
}

async function fetchSession(sessionId) {
    if (!enabled) return null;
    const sha = remote.get(sessionId);
    if (!sha) return null;
    const { data } = await http.get(`/repos/${REPO}/git/blobs/${sha}`, {
        headers: { Accept: 'application/vnd.github.raw+json' },
        responseType: 'arraybuffer'
    });
    const files = JSON.parse(zlib.gunzipSync(Buffer.from(data)).toString('utf8'));
    return files && typeof files === 'object' ? files : null;
}

async function readFolder(dir) {
    const out = {};
    for (const f of await fs.readdir(dir)) {
        try {
            const p = path.join(dir, f);
            const st = await fs.stat(p);
            if (!st.isFile()) continue;
            out[f] = await fs.readFile(p, 'utf8');
        } catch (e) { /* skip unreadable file */ }
    }
    return out;
}

function schedule(ms) {
    if (timer || !enabled) return;
    timer = setTimeout(() => { timer = null; flush(); }, ms || SYNC_MS);
    if (timer.unref) timer.unref();
}

function markDirty(sessionId, sessionPath) {
    if (!enabled) return;
    removed.delete(sessionId);
    dirty.set(sessionId, sessionPath);
    schedule();
}

function remove(sessionId) {
    if (!enabled) return;
    dirty.delete(sessionId);
    if (remote.has(sessionId)) {
        removed.add(sessionId);
        schedule(15000);
    }
}

async function doFlush() {
    if (!enabled || (!dirty.size && !removed.size)) return;
    const toUpload = [...dirty.entries()];
    const toRemove = [...removed];
    dirty.clear();
    removed.clear();

    try {
        const newShas = new Map();
        for (const [id, dir] of toUpload) {
            if (!(await fs.pathExists(dir))) continue;
            const files = await readFolder(dir);
            if (!files['creds.json']) continue; // half-paired / empty session — upload karanne na
            const gz = zlib.gzipSync(Buffer.from(JSON.stringify(files), 'utf8'), { level: 9 });
            const { data } = await http.post(`/repos/${REPO}/git/blobs`, { content: gz.toString('base64'), encoding: 'base64' });
            newShas.set(id, data.sha);
        }

        const next = new Map(remote);
        for (const [id, sha] of newShas) next.set(id, sha);
        for (const id of toRemove) next.delete(id);

        const unchanged = newShas.size === 0 && toRemove.every(id => !remote.has(id));
        if (unchanged) return;

        const tree = [{ path: 'README.md', mode: '100644', type: 'blob', content: 'ZETA bot session store. PRIVATE — never make this repo public.\n' }];
        for (const [id, sha] of next) tree.push({ path: `sessions/${id}.json.gz`, mode: '100644', type: 'blob', sha });

        const { data: t } = await http.post(`/repos/${REPO}/git/trees`, { tree });
        const { data: c } = await http.post(`/repos/${REPO}/git/commits`, {
            message: `sessions ${new Date().toISOString()} (${next.size})`,
            tree: t.sha,
            parents: []
        });
        if (branchExists) {
            await http.patch(`/repos/${REPO}/git/refs/heads/${BRANCH}`, { sha: c.sha, force: true });
        } else {
            await http.post(`/repos/${REPO}/git/refs`, { ref: `refs/heads/${BRANCH}`, sha: c.sha });
            branchExists = true;
        }
        remote = next;
        failStreak = 0;
        log(`synced ✅ ${newShas.size} updated, ${toRemove.length} removed, ${next.size} total`);
    } catch (e) {
        failStreak++;
        // put work back so the next attempt retries it
        for (const [id, dir] of toUpload) if (!dirty.has(id)) dirty.set(id, dir);
        for (const id of toRemove) removed.add(id);
        log('sync failed:', e.response ? `${e.response.status} ${JSON.stringify(e.response.data).slice(0, 200)}` : e.message);
        schedule(Math.min(SYNC_MS * 2, 30000 * failStreak));
    }
}

// serialised — never two syncs at once
function flush() {
    chain = chain.then(doFlush).catch(() => {});
    return chain;
}

module.exports = { init, isEnabled, list, fetchSession, markDirty, remove, flush };
