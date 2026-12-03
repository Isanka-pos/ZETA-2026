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
// Override with env BUTTON_MODE=nativeFlow | own | passthrough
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
    if (env === 'own') return 'own';
    // @itsliaaa/baileys: uses `nativeFlow` (no interactiveButtons support) AND adds the <biz> node itself
    // for raw relayMessage(interactiveMessage). Treating it as nativeFlow converts old plugins AND
    // stops us injecting a 2nd (incomplete) biz node, which is what made .menu / .settings buttons vanish.
    // Every OTHER build (hashu, whiskeysockets, void, ...) -> 'own': we build the native-flow interactiveMessage
    // ourselves and relay it with the <biz> node, so buttons do not depend on the library's button support.
    return /dnuzi|itsliaaa/i.test(libInfo().name) ? 'nativeFlow' : 'own';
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


// ── OWN button sender (library independent) ────────────────────────────────────
// Normalises EVERY button shape plugins use into native-flow buttons [{ name, buttonParamsJson }]:
//   interactiveButtons (void style) | nativeFlow (dnuzi style) | buttons (legacy) | sections+buttonText (legacy list)
//   | templateButtons (legacy template)
// then relays  viewOnce > interactiveMessage > nativeFlowMessage  with the <biz> node WhatsApp requires.
function nf(name, obj) { return { name, buttonParamsJson: JSON.stringify(obj) }; }

function rowsOf(sections) {
    return (sections || []).map(sec => ({
        title: String(sec.title || ''),
        rows: (sec.rows || []).filter(r => r && (r.title || r.id || r.rowId)).map(r => ({
            header: String(r.header || ''),
            title: String(r.title || r.id || r.rowId),
            description: String(r.description || ''),
            id: String(r.id || r.rowId || r.title)
        }))
    })).filter(sec => sec.rows.length);
}

function toNativeButtons(c) {
    const out = [];
    // 1) interactiveButtons (void style, already native) + dnuzi style `nativeFlow`
    for (const b of (c.interactiveButtons || [])) {
        if (!b) continue;
        if (b.name && b.buttonParamsJson) { out.push({ name: b.name, buttonParamsJson: typeof b.buttonParamsJson === 'string' ? b.buttonParamsJson : JSON.stringify(b.buttonParamsJson) }); continue; }
        if (b.text) pushDnuzi(out, b);
    }
    for (const b of (c.nativeFlow || [])) { if (b && b.text) pushDnuzi(out, b); else if (b && b.name && b.buttonParamsJson) out.push(b); }
    // 2) legacy quick-reply buttons
    for (const b of (c.buttons || [])) {
        if (!b) continue;
        if (b.name && b.buttonParamsJson) { out.push(b); continue; }
        const label = (b.buttonText && b.buttonText.displayText) || b.text || b.displayText;
        const id = b.buttonId || b.id || label;
        if (label) out.push(nf('quick_reply', { display_text: String(label), id: String(id) }));
    }
    // 3) legacy list message
    if (Array.isArray(c.sections) && c.sections.length) {
        const sections = rowsOf(c.sections);
        if (sections.length) out.push(nf('single_select', { title: String(c.buttonText || c.title || 'Select'), sections }));
    }
    // 4) legacy template buttons
    for (const t of (c.templateButtons || [])) {
        if (!t) continue;
        if (t.quickReplyButton) out.push(nf('quick_reply', { display_text: String(t.quickReplyButton.displayText || ''), id: String(t.quickReplyButton.id || t.quickReplyButton.displayText || '') }));
        else if (t.urlButton) out.push(nf('cta_url', { display_text: String(t.urlButton.displayText || ''), url: String(t.urlButton.url || ''), merchant_url: String(t.urlButton.url || '') }));
        else if (t.callButton) out.push(nf('cta_call', { display_text: String(t.callButton.displayText || ''), phone_number: String(t.callButton.phoneNumber || '') }));
    }
    return out;
}

function pushDnuzi(out, b) {
    const label = String(b.text || '');
    if (b.sections) { const sections = rowsOf(b.sections); if (sections.length) out.push(nf('single_select', { title: label || 'Select', sections })); }
    else if (b.url) out.push(nf('cta_url', { display_text: label, url: String(b.url), merchant_url: String(b.url) }));
    else if (b.copy) out.push(nf('cta_copy', { display_text: label, copy_code: String(b.copy) }));
    else if (b.call) out.push(nf('cta_call', { display_text: label, phone_number: String(b.call) }));
    else out.push(nf('quick_reply', { display_text: label, id: String(b.id || label) }));
}

const BIZ_NODE = () => ({
    tag: 'biz', attrs: {},
    content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }]
});

function bk() { return require('@whiskeysockets/baileys'); }

async function sendOwn(sock, jid, content, options = {}) {
    const lib = bk();
    const { generateWAMessageFromContent, prepareWAMessageMedia, proto } = lib;
    const buttons = toNativeButtons(content);
    if (!buttons.length) throw new Error('no convertible buttons');

    const bodyText = String(content.text || content.caption || '');
    const interactive = {
        body: { text: bodyText },
        nativeFlowMessage: { buttons, messageParamsJson: '' }
    };
    if (content.footer) interactive.footer = { text: String(content.footer) };

    // header: media or empty title
    const mediaKey = ['image', 'video', 'document'].find(k => content[k]);
    if (mediaKey) {
        const media = await prepareWAMessageMedia({ [mediaKey]: content[mediaKey], ...(content.mimetype ? { mimetype: content.mimetype } : {}), ...(content.fileName ? { fileName: content.fileName } : {}) }, { upload: sock.waUploadToServer });
        interactive.header = { title: '', subtitle: '', hasMediaAttachment: true, ...media };
    } else {
        interactive.header = { title: String(content.title || ''), subtitle: '', hasMediaAttachment: false };
    }

    // context: mentions + quoted
    const ctx = { ...(content.contextInfo || {}) };
    if (Array.isArray(content.mentions) && content.mentions.length) ctx.mentionedJid = content.mentions;
    const q = options && options.quoted;
    if (q && q.key && q.message) {
        ctx.stanzaId = q.key.id;
        ctx.participant = q.key.participant || q.key.remoteJid;
        ctx.quotedMessage = q.message;
    }
    if (Object.keys(ctx).length) interactive.contextInfo = ctx;

    const message = {
        viewOnceMessage: {
            message: {
                messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
                interactiveMessage: proto.Message.InteractiveMessage.create(interactive)
            }
        }
    };
    const waMsg = generateWAMessageFromContent(jid, message, { userJid: sock.user && sock.user.id, timestamp: new Date() });

    const nodes = [BIZ_NODE()];
    const j = String(jid);
    if (!j.endsWith('@g.us') && /@(s\.whatsapp\.net|lid)$/.test(j)) nodes.push({ tag: 'bot', attrs: { biz_bot: '1' } });
    await sock.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id, additionalNodes: nodes });
    return waMsg;
}

// ── PRIVATE CHAT (inbox) FIX — ported from the ASTA bot (lib/bizfix.js) ────────────────────────
// In a private chat WhatsApp ACCEPTS a native-flow SELECT list but the phone silently drops it.
// ASTA's working mode ("zanta"): turn the list into a classic buttonsMessage (inside viewOnce) and send
// it with the <biz> + <bot> nodes. Groups keep the native list. Disable with env BTN_PRIVATE=native.
const isPrivateJid = (j) => typeof j === 'string' && !j.endsWith('@g.us') && !j.endsWith('@newsletter') && !j.endsWith('@broadcast') && j !== 'status@broadcast';

function readList(message) {
    const inner = (message && message.viewOnceMessage && message.viewOnceMessage.message)
        || (message && message.viewOnceMessageV2 && message.viewOnceMessageV2.message) || message;
    const im = inner && inner.interactiveMessage;
    const buttons = (im && im.nativeFlowMessage && im.nativeFlowMessage.buttons) || [];
    const sel = buttons.find((b) => b && b.name === 'single_select');
    if (!sel) return null;
    let p = {};
    try { p = JSON.parse(sel.buttonParamsJson || '{}'); } catch (_) {}
    if (!Array.isArray(p.sections)) return null;
    return { inner, im, sections: p.sections, ctas: buttons.filter((b) => b !== sel) };
}

function toClassicButtons(message) {
    const l = readList(message);
    if (!l) return message;
    const { im } = l;
    const rows = l.sections.flatMap((sec) => sec.rows || []).slice(0, 10);
    if (!rows.length) return message;
    const ctaLines = l.ctas.map((b) => {
        try { const p = JSON.parse(b.buttonParamsJson || '{}'); return p.url ? `${p.display_text || 'Link'}: ${p.url}` : p.copy_code ? `${p.display_text || 'Code'}: ${p.copy_code}` : ''; }
        catch (_) { return ''; }
    }).filter(Boolean).join('\n');
    const body = [im.body && im.body.text || '', ctaLines].filter((x) => x && x.trim()).join('\n\n') || ' ';
    const img = im.header && im.header.imageMessage;
    const buttonsMessage = {
        contentText: body,
        footerText: (im.footer && im.footer.text) || '',
        headerType: img ? 4 : 1,
        buttons: rows.map((r) => ({ buttonId: String(r.id), buttonText: { displayText: String(r.title || r.id) }, type: 1 })),
        ...(img ? { imageMessage: img } : {}),
        ...(im.contextInfo ? { contextInfo: im.contextInfo } : {})
    };
    const { proto } = bk();
    return proto.Message.fromObject({
        viewOnceMessage: { message: {
            messageContextInfo: (l.inner && l.inner.messageContextInfo) || { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
            buttonsMessage
        } }
    });
}

// ── DELIVERY GUARD (ported idea from ASTA lib/btnguard.js) ─────────────────────
// In a private chat WhatsApp can ACCEPT a button message while the phone silently drops it.
// If no delivery ack arrives within BTN_GUARD_MS (default 15s) the same card is sent again as plain text.
// Disable with env BTN_GUARD=off.
function watchDelivery(sock, jid, waMsg, content, options) {
    try {
        if (String(process.env.BTN_GUARD || '').toLowerCase() === 'off') return;
        if (!isPrivateJid(String(jid)) || !sock.ev || typeof sock.ev.on !== 'function') return;
        const me = sock.user && String(sock.user.id || '').split(':')[0].split('@')[0];
        if (me && String(jid).split('@')[0] === me) return;               // own chat: no ack possible
        const id = waMsg && waMsg.key && waMsg.key.id;
        if (!id) return;
        const wait = Math.max(4000, parseInt(process.env.BTN_GUARD_MS, 10) || 15000);
        let done = false;
        const onUpd = (updates) => {
            for (const u of updates || []) {
                if (u && u.key && u.key.id === id && u.update && Number(u.update.status) >= 3) { finish(); }
            }
        };
        const finish = () => { done = true; clearTimeout(t); try { sock.ev.off('messages.update', onUpd); } catch (_) {} };
        const t = setTimeout(async () => {
            if (done) return;
            finish();
            console.warn(`⚠️ [buttons] no delivery ack for ${jid} in ${wait}ms -> resending as text`);
            try { await sock.sendMessage(jid, toPlain(content), options); } catch (_) {}
        }, wait);
        if (t.unref) t.unref();
        sock.ev.on('messages.update', onUpd);
    } catch (_) { /* never break a send */ }
}

function install(sock) {
    if (!sock || typeof sock.sendMessage !== 'function' || sock.__dnuziCompat) return sock;
    const orig = sock.sendMessage.bind(sock);
    const mode = buttonMode();
    sock.sendMessage = async (jid, content, options) => {
        const wantsButtons = hasButtons(content);
        // mode 'own' -> we build + relay the interactive message ourselves (works on any baileys build)
        if (wantsButtons && mode === 'own') {
            try {
                const sent = await sendOwn(sock, jid, content, options);
                if (String(process.env.BTN_DEBUG || '') === '1') console.log(`[buttons] own sender -> ${jid} ok (${sent && sent.key && sent.key.id})`);
                watchDelivery(sock, jid, sent, content, options);
                return sent;
            } catch (err) {
                console.warn('⚠️ Own button sender failed, sending as text:', err && err.message);
                return await orig(jid, toPlain(content), options);
            }
        }
        const send = mode === 'nativeFlow' ? convertContent(content) : content;
        try {
            return await orig(jid, send, options);
        } catch (err) {
            if (!wantsButtons) throw err;
            // library path failed -> 2nd chance with our own sender, then plain text (plugin never crashes)
            console.warn('⚠️ Library button send failed (' + (err && err.message) + '), trying own sender');
            try { return await sendOwn(sock, jid, content, options); }
            catch (err2) {
                console.warn('⚠️ Own sender failed too, sending as text:', err2 && err2.message);
                return await orig(jid, toPlain(content), options);
            }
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
                if (isPrivateJid(String(jid)) && String(process.env.BTN_PRIVATE || '').toLowerCase() !== 'native' && hasNativeFlow(message) && readList(message)) {
                    message = toClassicButtons(message);               // inbox: list -> classic buttons (ASTA "zanta" mode)
                    const have0 = Array.isArray(options.additionalNodes) ? options.additionalNodes : [];
                    const nodes0 = have0.filter((n) => n && n.tag !== 'biz' && n.tag !== 'bot');
                    nodes0.push(BIZ_NODE(), { tag: 'bot', attrs: { biz_bot: '1' } });
                    return origRelay(jid, message, { ...options, additionalNodes: nodes0 });
                }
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

module.exports = { install, watchDelivery, toClassicButtons, sendOwn, toNativeButtons, convertContent, convertButton, libInfo, buttonMode, hasNativeFlow };
