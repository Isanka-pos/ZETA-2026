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
        // Message ID එක ගන්න - different ways
        const messageId = m?.key?.id || mek?.key?.id || mek?.id || m?.id;
        
        // Check if message has already been processed
        if (messageId && processedMessages.has(messageId)) {
            return;
        }
        
        // Add message ID to processed set
        if (messageId) {
            processedMessages.add(messageId);
            
            // Clean up old message IDs after 5 minutes
            setTimeout(() => {
                processedMessages.delete(messageId);
            }, 5 * 60 * 1000);
        }

        const text = q;
        
        if (!text) {
            return await reply("❌ *කරුණාකර Instagram Link එකක් ලබාදෙන්න.*\n\n📝 *භාවිතය:* \n.ig4 <Instagram URL>\n\n📌 *උදාහරණ:* \n.ig4 https://www.instagram.com/reel/ABC123/");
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

        // React with loading
        try {
            await conn.sendMessage(from, {
                react: { text: '🔄', key: mek?.key || m?.key }
            });
        } catch (reactError) {
            console.log('React error:', reactError.message);
        }

        // Send initial message
        await reply("📥 *Instagram Download කරමින්...*\n\n⏳ *කරුණාකර රැඳී සිටින්න...*");

        let downloadData;
        try {
            downloadData = await igdl(text);
        } catch (scraperError) {
            console.error('Scraper error:', scraperError);
            return await reply("❌ *Download failed!*\n\nScraper service එකේ ගැටලුවක්.\nකරුණාකර නැවත උත්සාහ කරන්න.");
        }
        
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

        // Download all media
        let successCount = 0;
        let failCount = 0;
        
        for (let i = 0; i < mediaToDownload.length; i++) {
            try {
                const media = mediaToDownload[i];
                const mediaUrl = media.url;

                if (!mediaUrl) continue;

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
                    }, { quoted: mek || m });
                } else {
                    await conn.sendMessage(from, {
                        image: { url: mediaUrl },
                        caption: "📸 *Instagram Download*\n\n✨ *Downloaded by ZETA MD*\n\n⚡ *Powered by ZETA MD*"
                    }, { quoted: mek || m });
                }
                
                successCount++;
                
                // Add small delay between downloads
                if (i < mediaToDownload.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                
            } catch (mediaError) {
                console.error(`Error downloading media ${i + 1}:`, mediaError.message);
                failCount++;
                // Continue with next media if one fails
            }
        }

        // Final status message
        if (successCount > 0) {
            await reply(`✅ *Download Complete!*\n\n📊 *Successful:* ${successCount}\n${failCount > 0 ? `❌ *Failed:* ${failCount}\n` : ''}\n⚡ *Powered by ZETA MD*`);
        } else {
            await reply("❌ *All downloads failed!*\n\nකරුණාකර නැවත උත්සාහ කරන්න.");
        }

    } catch (error) {
        console.error('Error in Instagram command:', error);
        
        // Error message එක reply කරන්න
        try {
            await reply("❌ *An error occurred while processing the Instagram request.*\n\n" + 
                       "⚠️ *Error:* " + (error.message || 'Unknown error') + "\n\n" +
                       "කරුණාකර නැවත උත්සාහ කරන්න.\n\n⚡ *Powered by ZETA MD*");
        } catch (replyError) {
            console.error('Reply error:', replyError);
        }
    }
});
