const { giftedid } = require('./id');
const express = require('express');
const fs = require('fs');
const pino = require('pino');
const { Storage } = require('megajs');
const qrcode = require('qrcode-terminal');

const {
    default: Gifted_Tech,
    useMultiFileAuthState,
    delay,
    makeCacheableSignalKeyStore,
    Browsers
} = require('@whiskeysockets/baileys');

const router = express.Router();

// Random Mega file ID
const randomMegaId = (length = 6, numberLength = 4) => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const randomChars = Array.from({ length }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join('');
    const randomNumber = Math.floor(Math.random() * 10 ** numberLength);
    return `${randomChars}${randomNumber}`;
};

// Upload creds to Mega
const uploadCredsToMega = async (credsPath) => {
    if (!fs.existsSync(credsPath)) throw new Error(`File not found: ${credsPath}`);

    const storage = await new Storage({
        email: 'silvatechinc1@keemail.me',
        password: 'Silva@700143167#'
    }).ready;

    console.log('✅ Mega storage initialized');

    const fileSize = fs.statSync(credsPath).size;
    const uploadResult = await storage.upload(
        { name: `${randomMegaId()}.json`, size: fileSize },
        fs.createReadStream(credsPath)
    ).complete;

    const fileNode = storage.files[uploadResult.nodeId];
    const megaUrl = await fileNode.link();
    console.log(`🔗 Session URL: ${megaUrl}`);
    return megaUrl;
};

// Remove file/folder
const removeFile = (filePath) => {
    if (fs.existsSync(filePath)) {
        fs.rmSync(filePath, { recursive: true, force: true });
        console.log(`🗑️ Removed: ${filePath}`);
    }
};

// QR route
router.get('/', async (req, res) => {
    const id = giftedid();

    const GIFTED_QR_CODE = async () => {
        const { state, saveCreds } = await useMultiFileAuthState(`./temp/${id}`);

        try {
            const Gifted = Gifted_Tech({
                auth: {
                    creds: state.creds,
                    keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'fatal' }).child({ level: 'fatal' })),
                },
                printQRInTerminal: false, // We'll handle QR manually
                logger: pino({ level: 'fatal' }).child({ level: 'fatal' }),
                browser: Browsers.macOS('Safari')
            });

            Gifted.ev.on('creds.update', saveCreds);

            // Show QR when generated
            Gifted.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
                if (qr) {
                    console.log('📸 Scan this QR to link your WhatsApp:');
                    qrcode.generate(qr, { small: true }); // Display QR in terminal
                    if (!res.headersSent) res.send({ qr }); // Optional: send QR as raw text to API clients
                }

                if (connection === 'open') {
                    console.log('✅ WhatsApp connected! Preparing Mega upload...');
                    await delay(5000);

                    const filePath = `${__dirname}/temp/${id}/creds.json`;
                    if (!fs.existsSync(filePath)) return console.error(`❌ File not found: ${filePath}`);

                    const megaUrl = await uploadCredsToMega(filePath);
                    const sid = megaUrl.startsWith('https://mega.nz/file/')
                        ? `Silva~${megaUrl.split('https://mega.nz/file/')[1]}`
                        : 'Error: Invalid URL';

                    console.log(`🆔 Session ID: ${sid}`);

                    await Gifted.sendMessage(Gifted.user.id, { text: sid });
                    await delay(100);
                    await Gifted.ws.close();
                    removeFile(`./temp/${id}`);
                } else if (
                    connection === 'close' &&
                    lastDisconnect?.error?.output?.statusCode !== 401
                ) {
                    console.log('🔄 Reconnecting...');
                    await delay(10000);
                    GIFTED_QR_CODE();
                }
            });
        } catch (err) {
            console.error('⚠️ Service Restarted:', err);
            removeFile(`./temp/${id}`);
            if (!res.headersSent) res.json({ code: 'Service is Currently Unavailable' });
        }
    };

    await GIFTED_QR_CODE();
});

module.exports = router;
