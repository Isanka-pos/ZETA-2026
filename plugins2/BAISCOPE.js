const { cmd } = require('../command');
const axios = require('axios');

// Base API URL
const API_BASE = 'https://baiscope-lk.vercel.app';

cmd({
    pattern: "baiscope",
    alias: [],
    desc: "Search & get Sri Lankan movies/TV shows from baiscopes.lk",
    category: "utility",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {
    try {
        if (!q) {
            return reply(`🎬 BaiScopes Help

📌 Commands:
• baiscope search <query>
• baiscope info <url>
• baiscope dl <url>
• baiscope trending
• baiscope homepage
• baiscope genre <genre>
• baiscope genres
• baiscope stats

📌 Examples:
baiscope search kathuru
baiscope info https://baiscopes.lk/movie/...
baiscope trending

📌 Quick Search:
baiscope <movie name>`);
        }

        const args = q.split(' ');
        let action = args[0].toLowerCase();
        let query = args.slice(1).join(' ');

        // If first word is not a command, treat as search
        const commands = ['search', 'info', 'dl', 'trending', 'homepage', 'genre', 'genres', 'stats'];
        if (!commands.includes(action)) {
            query = q;
            action = 'search';
        }

        await reply(`⏳ Processing...`);

        let response;
        let result;

        switch(action) {
            case 'search':
                if (!query) return reply('❌ Please provide a search query\n📌 Example: baiscope search kathuru');
                response = await axios.get(`${API_BASE}/search`, { 
                    params: { q: query },
                    timeout: 15000 
                });
                result = response.data;
                
                if (!result.success || !result.results?.length) {
                    return reply('❌ No results found for your search.');
                }

                let searchResults = `🔍 Search Results\n\n`;
                result.results.slice(0, 10).forEach((item, index) => {
                    searchResults += `${index+1}. ${item.title || 'Unknown'}\n`;
                    if (item.url) searchResults += `   📎 ${item.url}\n`;
                    if (item.year) searchResults += `   📅 ${item.year}\n`;
                    if (item.genre) searchResults += `   🏷️ ${item.genre}\n`;
                    searchResults += `\n`;
                });
                searchResults += `📌 Get Info: baiscope info <url>\n`;
                searchResults += `📌 Download: baiscope dl <url>`;
                return reply(searchResults);

            case 'info':
                if (!query) return reply('❌ Please provide a movie URL\n📌 Example: baiscope info https://baiscopes.lk/movie/...');
                response = await axios.get(`${API_BASE}/info`, { 
                    params: { url: query },
                    timeout: 15000 
                });
                result = response.data;
                
                if (!result.success || !result.results) {
                    return reply('❌ Failed to fetch movie information.');
                }

                const info = result.results;
                let infoMsg = `📖 Movie Info\n\n`;
                infoMsg += `🎬 ${info.title || 'Unknown'}\n`;
                if (info.year) infoMsg += `📅 Year: ${info.year}\n`;
                if (info.rating) infoMsg += `⭐ Rating: ${info.rating}\n`;
                if (info.genre) infoMsg += `🏷️ Genre: ${info.genre}\n`;
                if (info.language) infoMsg += `🌐 Language: ${info.language}\n`;
                if (info.description) infoMsg += `📝 Description: ${info.description.substring(0, 150)}...\n`;
                if (info.download_links) {
                    infoMsg += `\n📥 Download Links:\n`;
                    Object.entries(info.download_links).forEach(([quality, link]) => {
                        infoMsg += `   • ${quality}: ${link}\n`;
                    });
                }
                infoMsg += `\n📌 Download: baiscope dl ${query}`;
                return reply(infoMsg);

            case 'dl':
                if (!query) return reply('❌ Please provide a movie URL\n📌 Example: baiscope dl https://baiscopes.lk/movie/...');
                response = await axios.get(`${API_BASE}/dl`, { 
                    params: { url: query },
                    timeout: 20000 
                });
                result = response.data;
                
                if (!result.success || !result.results) {
                    return reply('❌ Failed to fetch download links.');
                }

                const dlLinks = result.results;
                let dlMsg = `📥 Download Links\n\n`;
                Object.entries(dlLinks).forEach(([quality, link]) => {
                    dlMsg += `• ${quality}: ${link}\n`;
                });
                dlMsg += `\n⚡ Powered by BaiScopes API`;
                return reply(dlMsg);

            case 'trending':
                response = await axios.get(`${API_BASE}/trending`, { timeout: 15000 });
                result = response.data;
                
                if (!result.success || !result.results?.length) {
                    return reply('❌ No trending content available.');
                }

                let trendingMsg = `🔥 Trending\n\n`;
                result.results.slice(0, 10).forEach((item, index) => {
                    trendingMsg += `${index+1}. ${item.title || 'Unknown'}\n`;
                    if (item.url) trendingMsg += `   📎 ${item.url}\n`;
                    if (item.views) trendingMsg += `   👁️ ${item.views} views\n`;
                    trendingMsg += `\n`;
                });
                trendingMsg += `📌 Search: baiscope search <query>`;
                return reply(trendingMsg);

            case 'homepage':
                response = await axios.get(`${API_BASE}/homepage`, { timeout: 15000 });
                result = response.data;
                
                if (!result.success || !result.results) {
                    return reply('❌ Failed to fetch homepage content.');
                }

                let homeMsg = `🏠 Homepage\n\n`;
                if (result.results.featured) {
                    homeMsg += `✨ Featured:\n`;
                    result.results.featured.slice(0, 5).forEach(item => {
                        homeMsg += `   • ${item.title || 'Unknown'}\n`;
                    });
                    homeMsg += `\n`;
                }
                if (result.results.latest) {
                    homeMsg += `🆕 Latest:\n`;
                    result.results.latest.slice(0, 5).forEach(item => {
                        homeMsg += `   • ${item.title || 'Unknown'}\n`;
                    });
                }
                homeMsg += `\n🔍 Search: baiscope search <query>\n`;
                homeMsg += `🔥 Trending: baiscope trending`;
                return reply(homeMsg);

            case 'genre':
                if (!query) return reply('❌ Please provide a genre\n📌 Example: baiscope genre action');
                const page = args[2] || 1;
                response = await axios.get(`${API_BASE}/genre/${query}`, { 
                    params: { page: page },
                    timeout: 15000 
                });
                result = response.data;
                
                if (!result.success || !result.results?.length) {
                    return reply(`❌ No content found for genre: ${query}`);
                }

                let genreMsg = `🏷️ Genre: ${query.toUpperCase()}\n\n`;
                result.results.slice(0, 10).forEach((item, index) => {
                    genreMsg += `${index+1}. ${item.title || 'Unknown'}\n`;
                    if (item.url) genreMsg += `   📎 ${item.url}\n`;
                    genreMsg += `\n`;
                });
                genreMsg += `📄 Page ${page}\n`;
                genreMsg += `📌 All Genres: baiscope genres`;
                return reply(genreMsg);

            case 'genres':
                response = await axios.get(`${API_BASE}/genres`, { timeout: 15000 });
                result = response.data;
                
                if (!result.success || !result.results?.length) {
                    return reply('❌ No genres available.');
                }

                let genresMsg = `📋 All Genres\n\n`;
                result.results.forEach((genre, index) => {
                    genresMsg += `${index+1}. ${genre}\n`;
                });
                genresMsg += `\n📌 Browse: baiscope genre <genre>`;
                return reply(genresMsg);

            case 'stats':
                response = await axios.get(`${API_BASE}/stats`, { timeout: 10000 });
                result = response.data;
                
                if (!result.success) {
                    return reply('❌ Failed to fetch statistics.');
                }

                let statsMsg = `📊 API Stats\n\n`;
                statsMsg += `Creator: ${result.creator || 'Unknown'}\n`;
                statsMsg += `API: ${result.name || 'BaiScopes'}\n`;
                statsMsg += `Version: ${result.version || '1.0.0'}\n`;
                if (result.requests) statsMsg += `Requests: ${result.requests}\n`;
                if (result.lastUpdated) statsMsg += `Updated: ${result.lastUpdated}\n`;
                statsMsg += `\n⚡ Powered by BaiScopes API`;
                return reply(statsMsg);

            default:
                return reply(`❌ Unknown action: ${action}\n📌 Available: search, info, dl, trending, homepage, genre, genres, stats`);
        }

    } catch (error) {
        console.error('BaiScopes API Error:', error);
        
        if (error.code === 'ECONNABORTED') {
            return reply('❌ Timeout Error\n\nThe API is taking too long to respond. Please try again later.');
        } else if (error.response) {
            return reply(`❌ API Error\nStatus: ${error.response.status}\nMessage: ${error.response.data?.message || 'Unknown error'}`);
        } else if (error.request) {
            return reply('❌ Network Error\n\nCannot reach the API server. Please check your connection.');
        } else {
            return reply(`❌ Error: ${error.message}\n\n🔄 Please try again later.`);
        }
    }
});
