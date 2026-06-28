import { makeWASocket, useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import * as fs from 'fs';
import * as path from 'path';

// Resolve sessions directory — override with SESSIONS_DIR env var on AWS
const SESSIONS_DIR = process.env.SESSIONS_DIR || path.join(process.cwd(), 'sessions');
const LOG_FILE     = path.join(SESSIONS_DIR, '..', 'wa.log');

export let latestQr: string | null = null;
let sock: any = null;
let connected = false;

function appendLog(msg: string) {
    try {
        fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${msg}\n`);
    } catch (e) {}
}

export async function connectToWhatsApp() {
    appendLog('Starting connectToWhatsApp...');
    try {
        // eslint-disable-next-line react-hooks/rules-of-hooks
        const { state, saveCreds } = await useMultiFileAuthState(SESSIONS_DIR);

        sock = makeWASocket({
            auth: state,
            printQRInTerminal: true,  // QR appears in terminal on first run
            logger: pino({ level: 'silent' }) as any,
            browser: ['Restaurant App', 'Chrome', '1.0.0']
        });

        // Save credentials whenever they update
        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', (update: any) => {
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                latestQr = qr;
                appendLog(`QR received: ${qr ? qr.substring(0, 30) + '...' : 'null'}`);
            }

            if (connection === 'open') {
                connected = true;
                latestQr = null; // Clear QR when connected
                console.log('✅ WhatsApp connected!');
                appendLog('Connection open! WhatsApp connected.');
            }

            if (connection === 'close') {
                connected = false;
                const reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
                appendLog(`Connection closed. Reason status code: ${reason}. Error: ${lastDisconnect?.error?.message || lastDisconnect?.error}`);

                // Auto-reconnect unless logged out
                if (reason !== DisconnectReason.loggedOut) {
                    console.log('🔄 Reconnecting...');
                    appendLog('Auto-reconnecting because connection closed but not logged out.');
                    connectToWhatsApp();
                } else {
                    console.log('❌ Logged out. Delete /sessions and restart.');
                    appendLog('Logged out. Please delete /sessions and restart.');
                }
            }
        });
    } catch (error: any) {
        console.error('❌ Failed to initialize WhatsApp socket:', error);
        appendLog(`Failed to initialize WhatsApp socket: ${error?.message || error}`);
        connected = false;
    }
}

// ── Send text message ──────────────────────────────────────────────
export async function sendText(phone: string, message: string) {
    if (!connected) throw new Error('WhatsApp is not connected. Please scan the QR code first.');
    const jid = `91${phone.replace(/\D/g, '')}@s.whatsapp.net`;
    await sock.sendMessage(jid, { text: message });
}

// ── Send PDF file ──────────────────────────────────────────────────
export async function sendPDF(phone: string, filePath: string, caption?: string) {
    if (!connected) throw new Error('WhatsApp is not connected. Please scan the QR code first.');
    const jid = `91${phone.replace(/\D/g, '')}@s.whatsapp.net`;
    const fileBuffer = fs.readFileSync(filePath);

    await sock.sendMessage(jid, {
        document: fileBuffer,
        mimetype: 'application/pdf',
        fileName: path.basename(filePath),
        caption: caption || ''
    });
}

// ── Send both text + PDF (for your restaurant bill) ────────────────
export async function sendBill(phone: string, textMessage: string, pdfPath: string) {
    await sendText(phone, textMessage);
    await sendPDF(phone, pdfPath, `Bill_${path.basename(pdfPath)}`);
}

export function isConnected() {
    return connected;
}
