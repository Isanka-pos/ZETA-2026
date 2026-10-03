// plugins/imagine.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_URL = 'https://api.kurox.site/api/v1/ai-image';
const API_KEY = 'kx_8cb4ac8c6a0295197785813b36271647';

// ============================================
// ===== MATHEMATICAL MONOSPACE FONT =====
// ============================================
const mono = (text) => {
    const map = {
        'A': '𝙰', 'B': '𝙱', 'C': '𝙲', 'D': '𝙳', 'E': '𝙴', 'F': '𝙵', 'G': '𝙶',
        'H': '𝙷', 'I': '𝙸', 'J': '𝙹', 'K': '𝙺', 'L': '𝙻', 'M': '𝙼', 'N': '𝙽',
        'O': '𝙾', 'P': '𝙿', 'Q': '𝚀', 'R': '𝚁', 'S': '𝚂', 'T': '𝚃', 'U': '𝚄',
        'V': '𝚅', 'W': '𝚆', 'X': '𝚇', 'Y': '𝚈', 'Z': '𝚉',
        'a': '𝚊', 'b': '𝚋', 'c': '𝚌', 'd': '𝚍', 'e': '𝚎', 'f': '𝚏', 'g': '𝚐',
        'h': '𝚑', 'i': '𝚒', 'j': '𝚓', 'k': '𝚔', 'l': '𝚕', 'm': '𝚖', 'n': '𝚗',
        'o': '𝚘', 'p': '𝚙', 'q': '𝚚', 'r': '𝚛', 's': '𝚜', 't': '𝚝', 'u': '𝚞',
        'v': '𝚟', 'w': '𝚠', 'x': '𝚡', 'y': '𝚢', 'z': '𝚣',
        '0': '𝟶', '1': '𝟷', '2': '𝟸', '3': '𝟹', '4': '𝟺',
        '5': '𝟻', '6': '𝟼', '7': '𝟽', '8': '𝟾', '9': '𝟿'
    };
    return text.split('').map(char => map[char] || char).join('');
};

// ============================================
// ===== HELPERS =====
// ============================================

function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

// Parse flags from message
function parseArgs(args) {
    const options = {
        prompt: '',
        width: 1024,
        height: 1024,
        model: 'flux',
        seed: Math.floor(Math.random() * 1000000)
    };

    const promptParts = [];

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        if (arg === '--width' || arg === '-w') {
            options.width = parseInt(args[++i], 10) || 1024;
        } else if (arg === '--height' || arg === '-h') {
            options.height = parseInt(args[++i], 10) || 1024;
        } else if (arg === '--model' || arg === '-m') {
            options.model = args[++i] || 'flux';
        } else if (arg === '--seed' || arg === '-s') {
            options.seed = parseInt(args[++i], 10) || 42;
        } else {
            promptParts.push(arg);
        }
    }

    options.prompt = promptParts.join(' ').trim();

    // Clamp dimensions
    if (options.width < 256) options.width = 256;
    if (options.width > 2048) options.width = 2048;
    if (options.height < 256) options.height = 256;
    if (options.height > 2048) options.height = 2048;

    return options;
}

// ============================================
// ===== API CALL =====
// ============================================

async function generateImage(options) {
    try {
        const params = new URLSearchParams({
            apiKey: API_KEY,
            prompt: options.prompt,
            width: String(options.width),
            height: String(options.height),
            model: options.model,
            seed: String(options.seed),
            format: 'json'
        });

        const url = `${API_URL}?${params.toString()}`;

        console.log('🎨 Generate URL:', url);

        const res = await axios.get(url, {
            headers: {
                'X-API-KEY': API_KEY,
                'Accept': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 120000,
            validateStatus: () => true
        });

        console.log('📦 Response Status:', res.status);
        console.log('📦 Response Data:', JSON.stringify(res.data, null, 2).substring(0, 500));

        if (res.status !== 200) {
            throw new Error(res.data?.message || `HTTP ${res.status}`);
        }

        return res.data;

    } catch (error) {
        console.error('❌ Generate Error:', error.message);
        if (error.response) {
            throw new Error(`API Error ${error.response.status}: ${error.response.data?.message || error.message}`);
        }
        throw new Error(error.message);
    }
}

// ============================================
// ===== EXTRACT IMAGE URL =====
// ============================================

function extractImageUrl(data) {
    if (!data) return null;

    // Try different possible response structures
    if (typeof data === 'string' && data.startsWith('http')) return data;
    if (data.url) return data.url;
    if (data.image) return data.image;
    if (data.imageUrl) return data.imageUrl;
    if (data.image_url) return data.image_url;
    if (data.data) {
        if (typeof data.data === 'string' && data.data.startsWith('http')) return data.data;
        if (data.data.url) return data.data.url;
        if (data.data.image) return data.data.image;
        if (data.data.imageUrl) return data.data.imageUrl;
        if (data.data.image_url) return data.data.image_url;
        if (Array.isArray(data.data) && data.data[0]) {
            const first = data.data[0];
            if (typeof first === 'string') return first;
            if (first.url) return first.url;
            if (first.image) return first.image;
        }
    }
    if (data.result) {
        if (typeof data.result === 'string' && data.result.startsWith('http')) return data.result;
        if (data.result.url) return data.result.url;
        if (data.result.image) return data.result.image;
        if (data.result.imageUrl) return data.result.imageUrl;
    }
    if (Array.isArray(data) && data[0]) {
        const first = data[0];
        if (typeof first === 'string') return first;
        if (first.url) return first.url;
        if (first.image) return first.image;
    }

    // Try to find any URL in the response
    const str = JSON.stringify(data);
    const urlMatch = str.match(/https?:\/\/[^\s"']+\.(?:jpg|jpeg|png|webp|gif)/i);
    if (urlMatch) return urlMatch[0];

    return null;
}

// ============================================
// ===== MAIN COMMAND: .imagine =====
// ============================================

cmd({
    pattern: 'imagine',
    alias: ['aiimg', 'gen', 'generate'],
    desc: 'Generate AI images with Kurox',
    category: 'ai',
    react: '🎨',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    try {
        const prefix = config.PREFIX || '';

        // ============================================
        // ===== NO ARGS - HELP =====
        // ============================================
        if (args.length === 0) {
            return reply(`${mono('AI IMAGE GENERATOR')} 🎨

${mono('Usage')} :
${mono(`${prefix}imagine <prompt>`)}

${mono('Examples')} :
${mono(`${prefix}imagine futuristic car in tokyo`)}
${mono(`${prefix}imagine cute cat, anime style`)}
${mono(`${prefix}imagine dragon in the sky`)}
${mono(`${prefix}imagine sunset over mountains`)}
${mono(`${prefix}imagine cyberpunk city, neon lights`)}

${mono('Options')} :
${mono('--width <px>')}   Default: 1024
${mono('--height <px>')}  Default: 1024
${mono('--model <name>')} Default: flux
${mono('--seed <number>')} Random

${mono('Advanced Examples')} :
${mono(`${prefix}imagine car --width 1920 --height 1080`)}
${mono(`${prefix}imagine cat --model sdxl --seed 42`)}
${mono(`${prefix}imagine castle --width 512 --height 512`)}

${mono('Models')} :
• ${mono('flux')} (default)
• ${mono('sdxl')}
• ${mono('sd3')}

${mono('Note')} : Generate time 10-30 seconds

${mono('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== PARSE OPTIONS =====
        // ============================================
        const options = parseArgs(args);

        if (!options.prompt || options.prompt.length < 3) {
            return reply(`❌ ${mono('Prompt too short')}

${mono('Please provide a detailed description.')}

${mono('Example')} :
${mono(`${prefix}imagine futuristic car in tokyo`)}`);
        }

        if (options.prompt.length > 500) {
            options.prompt = options.prompt.substring(0, 500);
        }

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`${mono('GENERATING IMAGE')} 🎨

${mono('Prompt')} : ${mono(truncate(options.prompt, 50))}
${mono('Size')} : ${mono(`${options.width}x${options.height}`)}
${mono('Model')} : ${mono(options.model)}
${mono('Seed')} : ${mono(String(options.seed))}

${mono('Please wait... 10-30 seconds')}`);

        // ============================================
        // ===== GENERATE =====
        // ============================================
        try {
            const startTime = Date.now();
            const result = await generateImage(options);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

            const imageUrl = extractImageUrl(result);

            if (!imageUrl) {
                throw new Error('No image URL found in response');
            }

            // ============================================
            // ===== SEND IMAGE =====
            // ============================================
            const caption = `${mono('IMAGE GENERATED')} ✅

${mono('Prompt')} : ${mono(truncate(options.prompt, 60))}
${mono('Size')} : ${mono(`${options.width}x${options.height}`)}
${mono('Model')} : ${mono(options.model)}
${mono('Seed')} : ${mono(String(options.seed))}
${mono('Time')} : ${mono(elapsed + 's')}

${mono('Powered by ZETA MD')}`;

            await conn.sendMessage(from, {
                image: { url: imageUrl },
                caption: caption
            }, { quoted: mek });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await conn.sendMessage(from, { react: { text: '🎨', key: mek.key } }).catch(() => {});

        } catch (error) {
            console.error('❌ Generate Error:', error);

            let errorMsg = `${mono('GENERATION FAILED')} ❌

${mono(truncate(error.message, 100))}

${mono('Tips')} :
• ${mono('Try a different prompt')}
• ${mono('Reduce image size')}
• ${mono('Try again in a moment')}`;

            try {
                await conn.sendMessage(from, {
                    text: errorMsg,
                    edit: loading.key
                });
            } catch (_) {
                await reply(errorMsg);
            }

            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        }

    } catch (error) {
        console.error('❌ IMAGINE ERROR:', error);
        return reply(`❌ ${mono('Error')} : ${mono(error.message)}`);
    }
});

// ============================================
// ===== ALIAS COMMAND: .gen =====
// ============================================

cmd({
    pattern: 'gen',
    desc: 'Quick generate AI image',
    category: 'ai',
    react: '⚡',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        if (args.length === 0) {
            return reply(`⚡ ${mono('Quick Generate')}\n\n${mono('Usage')} : .gen <prompt>\n\n${mono('Example')} : .gen cute cat`);
        }

        const prompt = args.join(' ').trim();

        const loading = await reply(`⚡ ${mono('Generating...')}\n${mono(truncate(prompt, 40))}`);

        const options = {
            prompt,
            width: 1024,
            height: 1024,
            model: 'flux',
            seed: Math.floor(Math.random() * 1000000)
        };

        try {
            const result = await generateImage(options);
            const imageUrl = extractImageUrl(result);

            if (!imageUrl) throw new Error('No image URL');

            await conn.sendMessage(from, {
                image: { url: imageUrl },
                caption: `⚡ ${mono('Generated')}\n\n${mono(truncate(prompt, 60))}\n\n${mono('Powered by ZETA MD')}`
            }, { quoted: mek });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            await reply(`❌ ${mono('Failed')} : ${mono(truncate(error.message, 80))}`);
        }

    } catch (error) {
        console.error('❌ GEN ERROR:', error);
        return reply(`❌ ${mono('Error')} : ${mono(error.message)}`);
    }
});
