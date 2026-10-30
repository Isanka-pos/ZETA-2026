// lib/buttonsoff.js — ONE switch to turn OFF buttons in EVERY plugin
// ─────────────────────────────────────────────────────────────────────────────
//  pair.js calls install(sock, isOff) once per session socket. After that,
//  every sock.sendMessage / sock.relayMessage that carries buttons is rewritten
//  into a normal text (or image caption) message while the user's ALL_BUTTONS
//  setting is OFF:
//
//     body text
//
//     ⌨️ Commands:
//     ▸ 📜 All Commands ➜ .allmenu
//     📋 Categories
//     ▸ 📥 Download & Search — 12 commands ➜ .cat1
//
//  Handled shapes (so no plugin needs to be edited):
//   • sendMessage: legacy `buttons`, list (`sections` + `buttonText`),
//                  `templateButtons`, `interactiveButtons`
//   • relayMessage: interactiveMessage (nativeFlow quick_reply / single_select /
//                  cta_url / cta_copy / cta_call), buttonsMessage, listMessage,
//                  templateMessage — also inside viewOnce / ephemeral wrappers
//  Anything else (HTML game richResponse, normal text/media, polls …) is untouched.
//  Rewriting never throws: on any problem the ORIGINAL message is sent unchanged.
// ─────────────────────────────────────────────────────────────────────────────

const MAX_ROWS = 80;
const clipLine = (s, n = 200) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const isArr = (a) => Array.isArray(a) && a.length > 0;

// ───────────── text builders ─────────────
function cmdLine(label, id) {
    label = clipLine(label, 60); id = clipLine(id, 120);
    if (!label && !id) return '';
    if (!id || id === label) return `▸ ${label}`;
    if (!label) return `▸ ${id}`;
    return `▸ ${label} ➜ ${id}`;
}
function listLines(title, sections) {
    const out = [];
    let rows = 0;
    for (const sec of sections || []) {
        const secTitle = clipLine(sec && sec.title, 60);
        const list = (sec && sec.rows) || [];
        if (!list.length) continue;
        out.push(`📋 *${secTitle || clipLine(title, 60) || 'Options'}*`);
        for (const r of list) {
            if (rows++ >= MAX_ROWS) break;
            const label = clipLine(r.title || r.header, 60);
            const desc = clipLine(r.description, 60);
            const id = r.id || r.rowId || '';
            out.push(cmdLine(desc ? `${label} — ${desc}` : label, id));
        }
    }
    return out;
}
// "👇 Tap the buttons below…" hints make no sense in text mode → drop them
// (but keep hints that tell the user to reply / type something)
const TAP_HINT = /\n*👇[^\n]*(?<![a-z])(tap|buttons?|below)(?![a-z])[^\n]*$/i;
const stripTapHint = (b) => { b = String(b || ''); return TAP_HINT.test(b) && !/(?<![a-z])(reply|type|send)(?![a-z])/i.test(b.match(TAP_HINT)[0]) ? b.replace(TAP_HINT, '') : b; };

function compose(parts) {
    const { head, lines, footer } = parts;
    const body = stripTapHint(parts.body);
    let text = [head, body].filter(Boolean).join('\n\n');
    const l = (lines || []).filter(Boolean);
    if (l.length) text += `${text ? '\n\n' : ''}⌨️ *Commands:*\n${l.join('\n')}`;
    if (footer) text += `${text ? '\n\n' : ''}${footer}`;
    return text.trim();
}

// ───────────── native-flow buttons ({ name, buttonParamsJson }) ─────────────
function nativeLines(buttons) {
    const lines = [];
    for (const b of buttons || []) {
        if (!b) continue;
        let p = {};
        try { p = typeof b.buttonParamsJson === 'string' ? JSON.parse(b.buttonParamsJson || '{}') : (b.buttonParamsJson || {}); } catch (_) {}
        switch (b.name) {
            case 'quick_reply': lines.push(cmdLine(p.display_text, p.id)); break;
            case 'single_select': lines.push(...listLines(p.title, p.sections)); break;
            case 'cta_url': lines.push(cmdLine(p.display_text, p.url || p.merchant_url)); break;
            case 'cta_copy': lines.push(cmdLine(p.display_text, p.copy_code)); break;
            case 'cta_call': lines.push(cmdLine(p.display_text, p.phone_number)); break;
            default: if (p.display_text) lines.push(cmdLine(p.display_text, p.id || p.url)); break;
        }
    }
    return lines;
}

// ───────────── sendMessage(jid, content) rewriting ─────────────
const MEDIA_KEYS = ['image', 'video', 'document', 'sticker'];

function degradeContent(c) {
    if (!c || typeof c !== 'object') return null;
    const legacy = isArr(c.buttons);
    const list = isArr(c.sections) && (c.buttonText !== undefined || c.title !== undefined);
    const tpl = isArr(c.templateButtons);
    const nat = isArr(c.interactiveButtons);
    if (!legacy && !list && !tpl && !nat) return null;

    const lines = [];
    if (legacy) {
        for (const b of c.buttons) {
            if (!b) continue;
            const label = (b.buttonText && b.buttonText.displayText) || b.displayText || b.text || '';
            if (b.type === 2 && b.url) lines.push(cmdLine(label, b.url));
            else lines.push(cmdLine(label, b.buttonId || b.id));
        }
    }
    if (list) lines.push(...listLines(c.buttonText, c.sections));
    if (tpl) {
        for (const t of c.templateButtons) {
            if (t.quickReplyButton) lines.push(cmdLine(t.quickReplyButton.displayText, t.quickReplyButton.id));
            else if (t.urlButton) lines.push(cmdLine(t.urlButton.displayText, t.urlButton.url));
            else if (t.callButton) lines.push(cmdLine(t.callButton.displayText, t.callButton.phoneNumber));
        }
    }
    if (nat) lines.push(...nativeLines(c.interactiveButtons));

    const hasMedia = MEDIA_KEYS.some((k) => c[k] !== undefined);
    const body = hasMedia ? (c.caption || c.text || '') : (c.text || c.caption || '');
    const head = list && c.title && !String(body).includes(c.title) ? `*${c.title}*` : '';
    const text = compose({ head, body, lines, footer: c.footer });

    const out = { ...c };
    for (const k of ['buttons', 'sections', 'buttonText', 'templateButtons', 'interactiveButtons', 'headerType', 'footer', 'viewOnce']) delete out[k];
    if (list) delete out.title;
    if (hasMedia) { out.caption = text; delete out.text; }
    else { out.text = text; delete out.caption; }
    return out;
}

// ───────────── relayMessage(jid, message) rewriting ─────────────
const WRAPPERS = ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'ephemeralMessage', 'documentWithCaptionMessage'];
function unwrap(msg) {
    let cur = msg;
    for (let i = 0; i < 5 && cur; i++) {
        const w = WRAPPERS.find((k) => cur[k] && cur[k].message);
        if (!w) break;
        cur = cur[w].message;
    }
    return cur;
}
const asMedia = (m) => (m && typeof m === 'object' ? Object.assign({}, m) : null);

function degradeRelay(message) {
    const inner = unwrap(message);
    if (!inner || typeof inner !== 'object') return null;

    // interactiveMessage (nativeFlow)
    const im = inner.interactiveMessage;
    if (im) {
        const nf = im.nativeFlowMessage;
        const header = im.header || {};
        const text = compose({
            head: header.title ? `*${header.title}*` : '',
            body: im.body && im.body.text,
            lines: nativeLines(nf && nf.buttons),
            footer: im.footer && im.footer.text
        });
        const ctx = im.contextInfo || undefined;
        const media = asMedia(header.imageMessage) && { key: 'imageMessage', val: asMedia(header.imageMessage) }
            || asMedia(header.videoMessage) && { key: 'videoMessage', val: asMedia(header.videoMessage) }
            || asMedia(header.documentMessage) && { key: 'documentMessage', val: asMedia(header.documentMessage) };
        if (media) { media.val.caption = text; if (ctx) media.val.contextInfo = ctx; return { [media.key]: media.val }; }
        return { extendedTextMessage: { text, ...(ctx ? { contextInfo: ctx } : {}) } };
    }

    // buttonsMessage (legacy)
    const bm = inner.buttonsMessage;
    if (bm) {
        const lines = (bm.buttons || []).map((b) => cmdLine(b.buttonText && b.buttonText.displayText, b.buttonId));
        const text = compose({ body: bm.contentText || bm.text, lines, footer: bm.footerText });
        const ctx = bm.contextInfo || undefined;
        const media = asMedia(bm.imageMessage) && { key: 'imageMessage', val: asMedia(bm.imageMessage) }
            || asMedia(bm.videoMessage) && { key: 'videoMessage', val: asMedia(bm.videoMessage) }
            || asMedia(bm.documentMessage) && { key: 'documentMessage', val: asMedia(bm.documentMessage) };
        if (media) { media.val.caption = text; if (ctx) media.val.contextInfo = ctx; return { [media.key]: media.val }; }
        return { extendedTextMessage: { text, ...(ctx ? { contextInfo: ctx } : {}) } };
    }

    // listMessage (legacy)
    const lm = inner.listMessage;
    if (lm) {
        const text = compose({ head: lm.title ? `*${lm.title}*` : '', body: lm.description, lines: listLines(lm.buttonText, lm.sections), footer: lm.footerText });
        return { extendedTextMessage: { text, ...(lm.contextInfo ? { contextInfo: lm.contextInfo } : {}) } };
    }

    // templateMessage (legacy hydrated template)
    const tm = inner.templateMessage && (inner.templateMessage.hydratedTemplate || inner.templateMessage.hydratedFourRowTemplate);
    if (tm) {
        const lines = (tm.hydratedButtons || []).map((t) =>
            t.quickReplyButton ? cmdLine(t.quickReplyButton.displayText, t.quickReplyButton.id)
                : t.urlButton ? cmdLine(t.urlButton.displayText, t.urlButton.url)
                    : t.callButton ? cmdLine(t.callButton.displayText, t.callButton.phoneNumber) : '');
        const text = compose({ body: tm.hydratedContentText, lines, footer: tm.hydratedFooterText });
        const ctx = inner.templateMessage.contextInfo || undefined;
        return { extendedTextMessage: { text, ...(ctx ? { contextInfo: ctx } : {}) } };
    }
    return null;
}

// ───────────── install on a socket ─────────────
// isOff: async () => boolean   (true = user turned ALL_BUTTONS OFF)
function install(sock, isOff) {
    if (!sock || sock.__buttonsOffInstalled) return sock;
    sock.__buttonsOffInstalled = true;

    const origSend = sock.sendMessage.bind(sock);
    const origRelay = sock.relayMessage.bind(sock);
    const off = async () => { try { return !!(await isOff()); } catch (_) { return false; } };

    sock.sendMessage = async (jid, content, options) => {
        let d = null;
        try { d = degradeContent(content); } catch (_) { d = null; }
        if (d && await off()) content = d;
        return origSend(jid, content, options);
    };
    sock.relayMessage = async (jid, message, options) => {
        let d = null;
        try { d = degradeRelay(message); } catch (_) { d = null; }
        if (d && await off()) message = d;
        return origRelay(jid, message, options);
    };
    return sock;
}

module.exports = { install, degradeContent, degradeRelay };
