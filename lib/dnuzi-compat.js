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

// ── Which baileys build is installed? ───────────────────────────────────────
// package.json aliases @whiskeysockets/baileys -> some fork. We read the REAL package name:
//   @dnuzi/baileys, @itsliaaa/baileys -> need `nativeFlow` (convert interactiveButtons; they add the biz node themselves)
//   anything else (hashu, whiskeysockets, void, ...) -> keep `interactiveButtons` as is
// Override with env BUTTON_MODE=nativeFlow | passthrough
const fs = require('fs');
const path = require('path');

let _info = null;
function libInfo() {
    if (_info) return _info;
    _info = { name: 'unknown', version: '?' };
    try {
        let dir = path.dirname(require.resolve('@whiskeysockets/baileys'));
        for (let i = 0; i < 6; i++) {
            const pj = path.join(dir, 'package.json');
            if (fs.existsSync(pj)) {
                const j = JSON.parse(fs.readFileSync(pj, 'utf8'));
                if (j && j.name) { _info = { name: j.name, version: j.version || '?' }; break; }
            }
            dir = path.dirname(dir);
        }
    } catch (_) {}
    return _info;
}

function buttonMode() {
    const env = String(process.env.BUTTON_MODE || '').toLowerCase();
    if (env === 'nativeflow') return 'nativeFlow';
    if (env === 'passthrough') return 'passthrough';
    // @itsliaaa/baileys: uses `nativeFlow` (no interactiveButtons support) AND adds the <biz> node itself
    // for raw relayMessage(interactiveMessage). Treating it as nativeFlow converts old plugins AND
    // stops us injecting a 2nd (incomplete) biz node, which is what made .menu / .settings buttons vanish.
    return /dnuzi|itsliaaa/i.test(libInfo().name) ? 'nativeFlow' : 'passthrough';
}

// ── plain-text fallback so a plugin never crashes just because buttons failed ──
function collectLabels(c) {
    const out = [];
    if (Array.isArray(c.interactiveButtons)) {
        for (const b of c.interactiveButtons) {
            const p = parseParams(b && b.buttonParamsJson);
            const l = (b && b.text) || p.display_text || p.title;
            if (l) out.push(String(l));
            for (const sec of (p.sections || [])) for (const r of (sec.rows || [])) if (r && r.title) out.push(String(r.title));
        }
    }
    if (Array.isArray(c.nativeFlow)) {
        for (const b of c.nativeFlow) {
            if (b && b.text) out.push(String(b.text));
            for (const sec of ((b && b.sections) || [])) for (const r of (sec.rows || [])) if (r && r.title) out.push(String(r.title));
        }
    }
    if (Array.isArray(c.buttons)) for (const b of c.buttons) { const l = b && ((b.buttonText && b.buttonText.displayText) || b.text); if (l) out.push(String(l)); }
    if (Array.isArray(c.sections)) for (const sec of c.sections) for (const r of (sec.rows || [])) if (r && r.title) out.push(String(r.title));
    return out;
}

function hasButtons(c) {
    return !!c && (Array.isArray(c.interactiveButtons) || Array.isArray(c.nativeFlow) || Array.isArray(c.buttons) || Array.isArray(c.sections) || Array.isArray(c.templateButtons));
}

function toPlain(c) {
    const labels = collectLabels(c);
    const out = { ...c };
    for (const k of ['interactiveButtons', 'nativeFlow', 'buttons', 'sections', 'templateButtons', 'buttonText', 'headerType', 'footer', 'viewOnce']) delete out[k];
    const base = c.text || c.caption || '';
    const body = [base, c.footer ? `\n${c.footer}` : '', labels.length ? '\n\n' + labels.map(l => `▫️ ${l}`).join('\n') : ''].join('').trim();
    if (c.image || c.video || c.document) out.caption = body; else out.text = body;
    return out;
}

function install(sock) {
    if (!sock || typeof sock.sendMessage !== 'function' || sock.__dnuziCompat) return sock;
    const orig = sock.sendMessage.bind(sock);
    const mode = buttonMode();
    sock.sendMessage = async (jid, content, options) => {
        const send = mode === 'nativeFlow' ? convertContent(content) : content;
        try {
            return await orig(jid, send, options);
        } catch (err) {
            // buttons/lists not supported by this build or rejected -> send as normal text instead of failing the plugin
            if (hasButtons(content)) {
                console.warn('⚠️ Button message failed, sending as text:', err && err.message);
                return await orig(jid, toPlain(content), options);
            }
            throw err;
        }
    };
    // ── "You received a message but your version of WhatsApp doesn't support it" fix ──
    // Raw relayMessage(...interactiveMessage.nativeFlowMessage...) (used by lib/buttons.js, MENU, settings, ...)
    // is only rendered by WhatsApp when the stanza carries the <biz><interactive type="native_flow">…</biz> node.
    // @dnuzi / void forks add it themselves; official-based builds (itsliaaa, whiskeysockets, hashu) do NOT for raw relays.
    // So we add it here, once, for every plugin. Disable with env BIZ_NODE=off.
    if (typeof sock.relayMessage === 'function' && mode !== 'nativeFlow' && String(process.env.BIZ_NODE || '').toLowerCase() !== 'off') {
        const origRelay = sock.relayMessage.bind(sock);
        sock.relayMessage = async (jid, message, options = {}) => {
            try {
                if (hasNativeFlow(message)) {
                    const have = Array.isArray(options.additionalNodes) ? options.additionalNodes : [];
                    if (!have.some((n) => n && n.tag === 'biz')) {
                        const nodes = [...have, {
                            tag: 'biz', attrs: {},
                            content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }]
                        }];
                        if (!String(jid).endsWith('@g.us') && /@(s\.whatsapp\.net|lid)$/.test(String(jid)) && !nodes.some((n) => n && n.tag === 'bot')) {
                            nodes.push({ tag: 'bot', attrs: { biz_bot: '1' } });
                        }
                        options = { ...options, additionalNodes: nodes };
                    }
                }
            } catch (_) { /* never block a send because of this */ }
            return origRelay(jid, message, options);
        };
    }
    sock.__dnuziCompat = true;
    return sock;
}

function hasNativeFlow(msg, depth = 0) {
    if (!msg || typeof msg !== 'object' || depth > 6) return false;
    if (msg.interactiveMessage && msg.interactiveMessage.nativeFlowMessage) return true;
    for (const k of ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'ephemeralMessage', 'documentWithCaptionMessage', 'editedMessage']) {
        if (msg[k] && hasNativeFlow(msg[k].message || msg[k], depth + 1)) return true;
    }
    return false;
}

module.exports = { install, convertContent, convertButton, libInfo, buttonMode, hasNativeFlow };
