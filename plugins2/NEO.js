// plugins/nasa_neo.js

const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: 'neo',
    desc: 'Fetch NASA Near Earth Objects data for a date range',
    category: 'science',
    react: '☄️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, text }) => {
    try {
        const queryArgs = args.join(' ').trim().split(' ');
        const startDate = queryArgs[0];
        const endDate = queryArgs[1];

        if (!startDate || !endDate) {
            const helpText = `☄️ *NASA NEAR EARTH OBJECTS (NEO)* ☄️

*🔹 Usage:*
• \`.neo <start_date> <end_date>\`

*🔹 Example:*
• \`.neo 2023-09-07 2023-09-08\`

*⚡ Powered by ZETA MD*`;
            return reply(helpText);
        }

        const loading = await reply(`*🛰️ Fetching NASA NEO data from ${startDate} to ${endDate}...*`);

        const apiUrl = `https://api.nasa.gov/neo/rest/v1/feed?start_date=${startDate}&end_date=${endDate}&api_key=DEMO_KEY`;
        
        const response = await axios.get(apiUrl, { timeout: 30000 });
        const data = response.data;

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        if (!data || !data.near_earth_objects) {
            return reply(`❌ *No NEO data found for the given date range.*`);
        }

        let message = `☄️ *NASA NEO FEED REPORT* ☄️\n\n`;
        message += `*Element Count:* ${data.element_count}\n\n`;

        for (const date in data.near_earth_objects) {
            message += `📅 *Date: ${date}*\n`;
            const objects = data.near_earth_objects[date];
            
            objects.slice(0, 5).forEach((obj, index) => {
                const name = obj.name;
                const hazardous = obj.is_potentially_hazardous_asteroid ? '⚠️ Yes' : '✅ No';
                const diameterKm = obj.estimated_diameter.kilometers.estimated_diameter_max.toFixed(2);
                
                message += `  *${index + 1}.* ${name}\n`;
                message += `     • Hazardous: ${hazardous}\n`;
                message += `     • Est. Diameter: ${diameterKm} km\n`;
            });
            message += `\n`;
        }

        message += `*⚡ Powered by ZETA MD*`;
        return reply(message);

    } catch (error) {
        console.error('NASA NEO plugin error:', error);
        return reply(`❌ *Failed to fetch NASA data. Please check your date format (YYYY-MM-DD) or try again later.*`);
    }
});

