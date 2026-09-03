// plugins/ig4.js

const { cmd } = require('../command');
const { igdl } = require("ruhend-scraper");

// Store processed message IDs to prevent duplicates
const processedMessages = new Set();

// Function to extract unique media URLs with simple deduplication
function extractUniqueMedia(mediaData) {
    const uniqueMedia = [];
    const seenUrls = new Set();
    
    for (const media of mediaData) {
        if (!media.url) continue;
        
        // Only check for exact URL duplicates
        if (!seenUrls.has(media.url)) {
            seenUrls.add(media.url);
            uniqueMedia.push(media);
        }
    }
    
    return uniqueMedia;
}

// Function to validate media URL
function isValidMediaUrl(url) {
    if (!url || typeof url !== 'string') return false;
    
    // Accept any URL that looks like media
    return url.includes('cdninstagram.com') || 
           url.includes('instagram') || 
           url.includes('http');
}

// Instagram Download Command
cmd({
    pattern: 'ig4',
    desc: 'Download Instagram Videos/Reels/Photos',
    category: 'download',
    react: '📸',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        // Check if message has already been processed
        if (processedMessages.has(mek.key.id)) {
            return;
        }
        
        // Add message ID to processed set
        processedMessages.add(mek.key.id);
        
        // Clean up old message IDs after 5 minutes
        setTimeout(() => {
            processedMessages.delete(mek.key.id);
        }, 5 * 60 * 1000);

        const text = q;
        
        if (!text) {
            return await reply("❌ *කරුණාකර Instagram Link එකක් ලබාදෙන්න.*\n\n📝 *භාවිතය:* \n.ig4 <Instagram URL>");
        }

        // Check for various Instagram URL formats
        const instagramPatterns = [
            /https?:\/\/(?:www\.)?instagram\.com\//,
            /https?:\/\/(?:www\.)?instagr\.am\//,
            /https?:\/\/(?:www\.)?instagram\.com\/p\//,
            /https?:\/\/(?:www\.)?instagram\.com\/reel\//,
            /https?:\/\/(?:www\.)?instagram\.com\/tv\//
        ];

        const isValidUrl = instagramPatterns.some(pattern => pattern.test(text));
        
        if (!isValidUrl) {
            return await reply("❌ *වලංගු Instagram Link එකක් නොවේ!*\n\nකරුණාකර නිවැරදි Instagram post, reel, හෝ video link එකක් ලබාදෙන්න.");
        }

        await conn.sendMessage(from, {
            react: { text: '🔄', key: mek.key }
        });

        const downloadData = await igdl(text);
        
        if (!downloadData || !downloadData.data || downloadData.data.length === 0) {
            return await reply("❌ *No media found at the provided link.*\n\nThe post might be private or the link is invalid.");
        }

        const mediaData = downloadData.data;
        
        // Simple deduplication - just remove exact URL duplicates
        const uniqueMedia = extractUniqueMedia(mediaData);
        
        // Limit to maximum 20 unique media items
        const mediaToDownload = uniqueMedia.slice(0, 20);
        
        if (mediaToDownload.length === 0) {
            return await reply("❌ *No valid media found to download.*\n\nThis might be a private post or the scraper failed.");
        }

        // Download all media silently without status messages
        for (let i = 0; i < mediaToDownload.length; i++) {
            try {
                const media = mediaToDownload[i];
                const mediaUrl = media.url;

                // Check if URL ends with common video extensions
                const isVideo = /\.(mp4|mov|avi|mkv|webm)$/i.test(mediaUrl) || 
                              media.type === 'video' || 
                              text.includes('/reel/') || 
                              text.includes('/tv/');

                if (isVideo) {
                    await conn.sendMessage(from, {
                        video: { url: mediaUrl },
                        mimetype: "video/mp4",
                        caption: "📸 *Instagram Download*\n\n✨ *Downloaded by ZETA MD*\n\n⚡ *Powered by ZETA MD*"
                    }, { quoted: mek });
                } else {
                    await conn.sendMessage(from, {
                        image: { url: mediaUrl },
                        caption: "📸 *Instagram Download*\n\n✨ *Downloaded by ZETA MD*\n\n⚡ *Powered by ZETA MD*"
                    }, { quoted: mek });
                }
                
                // Add small delay between downloads to prevent rate limiting
                if (i < mediaToDownload.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                
            } catch (mediaError) {
                console.error(`Error downloading media ${i + 1}:`, mediaError);
                // Continue with next media if one fails
            }
        }

    } catch (error) {
        console.error('Error in Instagram command:', error);
        await reply("❌ *An error occurred while processing the Instagram request.*\n\nPlease try again.\n\n⚡ *Powered by ZETA MD*");
    }
});
