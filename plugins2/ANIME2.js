// plugins/animeheaven_am.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== FANCY TEXT STYLES =====
// ============================================
const fancy = {
    bold: (text) => {
        const map = {
            'A': '𝐀', 'B': '𝐁', 'C': '𝐂', 'D': '𝐃', 'E': '𝐄', 'F': '𝐅', 'G': '𝐆',
            'H': '𝐇', 'I': '𝐈', 'J': '𝐉', 'K': '𝐊', 'L': '𝐋', 'M': '𝐌', 'N': '𝐍',
            'O': '𝐎', 'P': '𝐏', 'Q': '𝐐', 'R': '𝐑', 'S': '𝐒', 'T': '𝐓', 'U': '𝐔',
            'V': '𝐕', 'W': '𝐖', 'X': '𝐗', 'Y': '𝐘', 'Z': '𝐙',
            'a': '𝐚', 'b': '𝐛', 'c': '𝐜', 'd': '𝐝', 'e': '𝐞', 'f': '𝐟', 'g': '𝐠',
            'h': '𝐡', 'i': '𝐢', 'j': '𝐣', 'k': '𝐤', 'l': '𝐥', 'm': '𝐦', 'n': '𝐧',
            'o': '𝐨', 'p': '𝐩', 'q': '𝐪', 'r': '𝐫', 's': '𝐬', 't': '𝐭', 'u': '𝐮',
            'v': '𝐯', 'w': '𝐰', 'x': '𝐱', 'y': '𝐲', 'z': '𝐳'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    italic: (text) => {
        const map = {
            'A': '𝐴', 'B': '𝐵', 'C': '𝐶', 'D': '𝐷', 'E': '𝐸', 'F': '𝐹', 'G': '𝐺',
            'H': '𝐻', 'I': '𝐼', 'J': '𝐽', 'K': '𝐾', 'L': '𝐿', 'M': '𝑀', 'N': '𝑁',
            'O': '𝑂', 'P': '𝑃', 'Q': '𝑄', 'R': '𝑅', 'S': '𝑆', 'T': '𝑇', 'U': '𝑈',
            'V': '𝑉', 'W': '𝑊', 'X': '𝑋', 'Y': '𝑌', 'Z': '𝑍',
            'a': '𝑎', 'b': '𝑏', 'c': '𝑐', 'd': '𝑑', 'e': '𝑒', 'f': '𝑓', 'g': '𝑔',
            'h': 'ℎ', 'i': '𝑖', 'j': '𝑗', 'k': '𝑘', 'l': '𝑙', 'm': '𝑚', 'n': '𝑛',
            'o': '𝑜', 'p': '𝑝', 'q': '𝑞', 'r': '𝑟', 's': '𝑠', 't': '𝑡', 'u': '𝑢',
            'v': '𝑣', 'w': '𝑤', 'x': '𝑥', 'y': '𝑦', 'z': '𝑧'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    doubleStruck: (text) => {
        const map = {
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾',
            'H': 'ℍ', 'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ',
            'O': '𝕆', 'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌',
            'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ',
            '0': '𝟘', '1': '𝟙', '2': '𝟚', '3': '𝟛', '4': '𝟜',
            '5': '𝟝', '6': '𝟞', '7': '𝟟', '8': '𝟠', '9': '𝟡'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    boldItalic: (text) => {
        const map = {
            'A': '𝑨', 'B': '𝑩', 'C': '𝑪', 'D': '𝑫', 'E': '𝑬', 'F': '𝑭', 'G': '𝑮',
            'H': '𝑯', 'I': '𝑰', 'J': '𝑱', 'K': '𝑲', 'L': '𝑳', 'M': '𝑴', 'N': '𝑵',
            'O': '𝑶', 'P': '𝑷', 'Q': '𝑸', 'R': '𝑹', 'S': '𝑺', 'T': '𝑻', 'U': '𝑼',
            'V': '𝑽', 'W': '𝑾', 'X': '𝑿', 'Y': '𝒀', 'Z': '𝒁',
            'a': '𝒂', 'b': '𝒃', 'c': '𝒄', 'd': '𝒅', 'e': '𝒆', 'f': '𝒇', 'g': '𝒈',
            'h': '𝒉', 'i': '𝒊', 'j': '𝒋', 'k': '𝒌', 'l': '𝒍', 'm': '𝒎', 'n': '𝒏',
            'o': '𝒐', 'p': '𝒑', 'q': '𝒒', 'r': '𝒓', 's': '𝒔', 't': '𝒕', 'u': '𝒖',
            'v': '𝒗', 'w': '𝒘', 'x': '𝒙', 'y': '𝒚', 'z': '𝒛'
        };
        return text.split('').map(char => map[char] || char).join('');
    }
};

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pending = new Map();
const PENDING_TTL_MS = 3 * 60 * 1000;

function setPending(from, state) {
    const old = pending.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    state.timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, state);
}

// ============================================
// ===== ANIMEHEAVEN API FUNCTIONS =====
// ============================================

async function searchAnime(query) {
    try {
        const searchUrl = `https://animeheaven.me/search.php?s=${encodeURIComponent(query)}`;
        const res = await axios.get(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 30000
        });

        const html = res.data;
        const results = [];
        const matches = [...html.matchAll(/<a href=['"](anime\.php\?[^'"]+)['"]>.*?<img class=['"]coverimg['"] src=['"]([^'"]*)['"] alt=['"]([^'"]*)['"]/gi)];
        const seen = new Set();

        for (const m of matches) {
            const url = `https://animeheaven.me/${m[1]}`;
            const title = m[3].trim();
            const thumbnail = m[2] && !m[2].includes('noimage') ? m[2] : null;
            
            if (!seen.has(url)) {
                seen.add(url);
                results.push({ 
                    title, 
                    url,
                    thumbnail: thumbnail ? (thumbnail.startsWith('http') ? thumbnail : `https://animeheaven.me/${thumbnail}`) : null
                });
            }
        }

        return results;
    } catch (error) {
        throw new Error(`Search failed: ${error.message}`);
    }
}

async function getAnimeDetails(animeUrl) {
    try {
        const parsedUrl = new URL(animeUrl);
        let animeId = '';
        for (const key of parsedUrl.searchParams.keys()) {
            if (key !== 'ep' && key !== 'id') {
                animeId = key;
                break;
            }
        }

        const seriesUrl = `https://animeheaven.me/anime.php?${animeId}`;
        const res = await axios.get(seriesUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 30000
        });

        const html = res.data;

        // Extract Title
        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        let title = titleMatch ? titleMatch[1].replace('Anime | AnimeHeaven.Me', '').trim() : "Anime";

        // Extract Description
        const descMatch = html.match(/<div class=['"]infodes c['"]>([\s\S]*?)<\/div>/i);
        let description = descMatch ? descMatch[1].trim() : title;

        // Extract Poster
        const thumbMatch = html.match(/<div class=['"]infoimg['"]><img[^>]+src=['"]([^'"]+)['"]/i) || 
                          html.match(/<meta property=['"]og:image['"] content=['"]([^'"]+)['"]/i);
        let thumbnail = thumbMatch ? thumbMatch[1] : "";
        if (thumbnail && !thumbnail.startsWith('http')) {
            thumbnail = 'https://animeheaven.me/' + thumbnail;
        }

        // Extract Episodes
        const epRegex = /onclick=['"]gatea\(['"]([^'"]+)['"]\)['"][^>]*>[\s\S]*?<div class=['"]watch2 bc\s*['"]>(\d+)<\/div>/gi;
        const episodes = [];
        let epMatch;
        while ((epMatch = epRegex.exec(html)) !== null) {
            episodes.push({
                hash: epMatch[1],
                num: parseInt(epMatch[2])
            });
        }

        if (episodes.length === 0) {
            const fallbackEpRegex = /gatea\(['"]([^'"]+)['"]\)[\s\S]*?Episode\s*<\/div><div class=['"]watch2 bc\s*['"]>(\d+)<\/div>/gi;
            let fMatch;
            while ((fMatch = fallbackEpRegex.exec(html)) !== null) {
                episodes.push({
                    hash: fMatch[1],
                    num: parseInt(fMatch[2])
                });
            }
        }

        episodes.sort((a, b) => a.num - b.num);

        return {
            title,
            description,
            thumbnail,
            episodes,
            animeId
        };
    } catch (error) {
        throw new Error(`Failed to get anime details: ${error.message}`);
    }
}

async function getEpisodeLinks(animeUrl, episodeNum) {
    try {
        const parsedUrl = new URL(animeUrl);
        let animeId = '';
        for (const key of parsedUrl.searchParams.keys()) {
            if (key !== 'ep' && key !== 'id') {
                animeId = key;
                break;
            }
        }

        const seriesUrl = `https://animeheaven.me/anime.php?${animeId}`;
        const res = await axios.get(seriesUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 30000
        });

        const html = res.data;

        // Extract episodes
        const epRegex = /onclick=['"]gatea\(['"]([^'"]+)['"]\)['"][^>]*>[\s\S]*?<div class=['"]watch2 bc\s*['"]>(\d+)<\/div>/gi;
        const episodes = [];
        let epMatch;
        while ((epMatch = epRegex.exec(html)) !== null) {
            episodes.push({
                hash: epMatch[1],
                num: parseInt(epMatch[2])
            });
        }

        // Find target episode
        let targetEpisode = episodes.find(e => e.num === episodeNum);
        if (!targetEpisode) {
            episodes.sort((a, b) => b.num - a.num);
            targetEpisode = episodes[0] || null;
        }

        if (!targetEpisode) {
            throw new Error("No episodes found");
        }

        const hash = targetEpisode.hash;

        // Get gate.php
        const gateRes = await axios.get('https://animeheaven.me/gate.php', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Referer': seriesUrl,
                'Cookie': `key=${hash}`
            },
            timeout: 30000
        });

        const gateHtml = gateRes.data;

        let links = {};
        let count = 1;

        // Parse source tags
        const sourceRegex = /<source\s+src=['"]([^'"]+)['"]/gi;
        let srcMatch;
        while ((srcMatch = sourceRegex.exec(gateHtml)) !== null) {
            let src = srcMatch[1];
            if (src && !src.includes('&error')) {
                if (src.startsWith('//')) {
                    src = 'https:' + src;
                }
                links[`Server ${count}`] = src;
                count++;
            }
        }

        // Parse Download link
        const downloadRegex = /<a\s+href=['"](https?:\/\/[a-z0-9]+\.animeheaven\.me\/video\.mp4\?[^'"]+)['"]/gi;
        let dlMatch = downloadRegex.exec(gateHtml);
        
        if (dlMatch) {
            links[`Direct Download`] = dlMatch[1];
        } else {
            const workingLink = Object.values(links).find(l => l.includes('.animeheaven.me') && !l.includes('&error'));
            if (workingLink) {
                links[`Direct Download`] = workingLink.replace(/&[a-z0-9]+$/, '&d');
            }
        }

        if (Object.keys(links).length === 0) {
            links['Fallback'] = animeUrl;
        }

        return {
            episode: targetEpisode.num,
            links
        };
    } catch (error) {
        throw new Error(`Failed to get episode links: ${error.message}`);
    }
}

// ============================================
// ===== MAIN COMMAND: .am =====
// ============================================

cmd({
    pattern: 'am',
    desc: 'Search & download anime from AnimeHeaven',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Episode selection =====
        if (state?.type === 'episodes' && args.length === 1 && /^\d+$/.test(args[0])) {
            const epNum = parseInt(args[0], 10);
            const episode = state.episodes.find(e => e.num === epNum);
            
            if (!episode) {
                return reply(`❌ ${fancy.bold('Episode not found')}\n💡 ${fancy.italic(`Available: ${state.episodes.map(e => e.num).join(', ')}`)}`);
            }

            const loading = await reply(`🎬 ${fancy.italic('Fetching episode links...')}`);
            
            try {
                const epData = await getEpisodeLinks(state.animeUrl, epNum);
                
                let list = `🎬 ${fancy.bold(state.title)}
📺 ${fancy.doubleStruck(`Episode ${epData.episode}`)}

${fancy.bold('📥 Download Links:')}\n`;

                Object.entries(epData.links).forEach(([key, url], i) => {
                    list += `${fancy.doubleStruck(String(i + 1))}. ${fancy.bold(key)}\n   ${fancy.italic(url.slice(0, 50))}...\n`;
                });

                list += `
💡 ${fancy.italic('Send .am <number> to get video')}
⚡ ${fancy.italic('Powered by ZETA MD')}`;

                // Store links for download
                setPending(from, {
                    type: 'links',
                    title: state.title,
                    episode: epData.episode,
                    links: epData.links,
                    animeUrl: state.animeUrl
                });

                if (state.thumbnail) {
                    try {
                        await conn.sendMessage(from, {
                            image: { url: state.thumbnail },
                            caption: list
                        }, { quoted: mek });
                        return;
                    } catch (_) {}
                }

                await reply(list);

            } catch (error) {
                await reply(`❌ ${fancy.bold('Error')}: ${error.message}`);
            }
            return;
        }

        // ===== Download selection =====
        if (state?.type === 'links' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            const linkKeys = Object.keys(state.links);
            
            if (idx < 0 || idx >= linkKeys.length) {
                return reply(`❌ ${fancy.bold('Invalid selection')}\n💡 ${fancy.italic(`Choose 1-${linkKeys.length}`)}`);
            }

            const key = linkKeys[idx];
            const url = state.links[key];
            
            const loading = await reply(`📥 ${fancy.italic('Preparing download...')}\n${fancy.bold(key)}`);

            try {
                // Send video
                await conn.sendMessage(from, {
                    video: { url: url },
                    caption: `🎬 ${fancy.bold(state.title)}
📺 ${fancy.doubleStruck(`Episode ${state.episode}`)}
📥 ${fancy.bold(key)}

⚡ ${fancy.italic('Powered by ZETA MD')}`,
                    mimetype: 'video/mp4'
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                
                // Clear pending after download
                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                await reply(`❌ ${fancy.bold('Download failed')}\n\`${error.message}\``);
            }
            return;
        }

        // ===== Search result selection =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ ${fancy.bold('Invalid selection')}\n💡 ${fancy.italic(`Choose 1-${state.results.length}`)}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`🎬 ${fancy.italic('Fetching anime details...')}`);
            
            try {
                const details = await getAnimeDetails(selected.url);
                
                if (!details.episodes.length) {
                    return reply(`❌ ${fancy.bold('No episodes found for this anime')}`);
                }

                let list = `🎬 ${fancy.bold(details.title)}

📝 ${fancy.italic(details.description.slice(0, 150))}...

${fancy.bold('📺 Available Episodes:')}\n`;

                // Show first 30 episodes
                const displayEpisodes = details.episodes.slice(0, 30);
                let epLine = '';
                displayEpisodes.forEach((ep) => {
                    epLine += `${fancy.doubleStruck(String(ep.num))} `;
                });
                list += epLine + '\n';

                if (details.episodes.length > 30) {
                    list += `\n${fancy.italic(`+ ${details.episodes.length - 30} more episodes`)}\n`;
                }

                list += `
💡 ${fancy.italic('Use .am <episode_number> to select')}
⏳ ${fancy.italic('3 min timeout')}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

                setPending(from, {
                    type: 'episodes',
                    title: details.title,
                    episodes: details.episodes,
                    thumbnail: details.thumbnail || selected.thumbnail,
                    animeUrl: selected.url
                });

                if (details.thumbnail || selected.thumbnail) {
                    try {
                        await conn.sendMessage(from, {
                            image: { url: details.thumbnail || selected.thumbnail },
                            caption: list
                        }, { quoted: mek });
                        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                        return;
                    } catch (_) {}
                }

                await reply(list);

            } catch (error) {
                await reply(`❌ ${fancy.bold('Error')}: ${error.message}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`🎬 ${fancy.bold('ANIMEHEAVEN')}

${fancy.bold('Usage:')}
${fancy.bold(prefix + 'am <anime name>')}
${fancy.bold(prefix + 'am <number>')}
${fancy.bold(prefix + 'am <episode>')}

${fancy.bold('Examples:')}
${fancy.italic(prefix + 'am naruto')}
${fancy.doubleStruck(prefix + 'am 1')}
${fancy.bold(prefix + 'am 12')}

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 ${fancy.italic('Searching...')}\n📝 ${fancy.bold(query)}`);

        try {
            const results = await searchAnime(query);
            
            if (!results.length) {
                return reply(`❌ ${fancy.bold('No results found')}\n💡 ${fancy.italic('Try different keywords')}`);
            }

            // Store search results
            setPending(from, {
                type: 'search',
                results: results
            });

            let list = `🎬 ${fancy.bold('ANIMEHEAVEN')}

🔎 ${fancy.bold(query)}
📦 ${fancy.doubleStruck(String(results.length))} ${fancy.bold('results')}

`;

            results.slice(0, 10).forEach((item, i) => {
                list += `${fancy.doubleStruck(String(i + 1))}. ${fancy.bold(String(item.title).slice(0, 45))}\n`;
            });

            list += `
👇 ${fancy.bold(prefix + 'am <number>')}
⏳ ${fancy.italic('3 min')}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            if (results[0].thumbnail) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: results[0].thumbnail },
                        caption: list
                    }, { quoted: mek });
                    return;
                } catch (_) {}
            }

            await reply(list);

        } catch (error) {
            console.error('Anime search error:', error);
            await reply(`❌ ${fancy.bold('Search failed')}\n\`${error.message}\``);
        }

    } catch (error) {
        console.error('❌ ANIME ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
