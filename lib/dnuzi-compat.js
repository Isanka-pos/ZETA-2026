// lib/dnuzi-compat.js
// Compatibility layer for @dnuzi/baileys.
//
// Several plugins (SINHALA-SUB, PAST-PAPER1, ...) were written for void-baileys and send
//   sock.sendMessage(jid, { text|caption, footer, interactiveButtons: [{ name, buttonParamsJson }] })
// @dnuzi/baileys uses the shorter
//   sock.sendMessage(jid, { text|caption, footer, nativeFlow: [{ text, id | url | copy | call | sections }] })
// This wrapper converts the old shape to the new one on the fly, so no plugin has to change.
// It must be installed BEFORE lib/buttonsoff.js (buttonsoff stays the outermost wrapper and keeps
// seeing `interactiveButtons`, so ".buttons off" keeps working).

function parseParams(raw) {
    if (!raw) return {};
    if (typeof raw === 'object') return raw;
    try { return JSON.parse(raw); } catch (_) { return {}; }
}

function convertButton(b) {
    if (!b || typeof b !== 'object') return null;

    // already in dnuzi shape
    if (b.text && !b.name) return b;

    const p = parseParams(b.buttonParamsJson);
    const label = String(p.display_text || p.title || '').trim();

    switch (b.name) {
        case 'quick_reply':
            return label ? { text: label, id: String(p.id || label) } : null;

        case 'cta_url':
            return label && (p.url || p.merchant_url)
                ? { text: label, url: String(p.url || p.merchant_url) }
                : null;

        case 'cta_copy':
            return label && p.copy_code ? { text: label, copy: String(p.copy_code) } : null;

        case 'cta_call':
            return label && p.phone_number ? { text: label, call: String(p.phone_number) } : null;

        case 'single_select': {
            const sections = (p.sections || [])
                .map(sec => ({
                    title: String(sec.title || ''),
                    rows: (sec.rows || [])
                        .filter(r => r && (r.title || r.id))
                        .map(r => {
                            const row = { title: String(r.title || r.id), id: String(r.id || r.title) };
                            if (r.description) row.description = String(r.description);
                            return row;
                        })
                }))
                .filter(sec => sec.rows.length);
            return sections.length ? { text: String(p.title || 'Select'), sections } : null;
        }

        default:
            return null;
    }
}

function convertContent(content) {
    if (!content || !Array.isArray(content.interactiveButtons) || content.nativeFlow) return content;

    const { interactiveButtons, headerType, ...rest } = content;
    const nativeFlow = interactiveButtons.map(convertButton).filter(Boolean);

    // nothing convertible → send as a plain message instead of failing
    if (!nativeFlow.length) return rest;
    return { ...rest, nativeFlow };
}

function install(sock) {
    if (!sock || typeof sock.sendMessage !== 'function' || sock.__dnuziCompat) return sock;
    const orig = sock.sendMessage.bind(sock);
    sock.sendMessage = (jid, content, options) => orig(jid, convertContent(content), options);
    sock.__dnuziCompat = true;
    return sock;
}

module.exports = { install, convertContent, convertButton };
