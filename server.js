const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const crypto = require('crypto');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const port = 5001;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const upload = multer({ storage: multer.memoryStorage() });

// In-memory data stores
const originalAssets = {}; // Maps fingerprint -> original owner email
const history = [];
const complaints = [];

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/upload', upload.single('file'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    try {
        const fileBuffer = req.file.buffer;
        const hashSum = crypto.createHash('sha256');
        hashSum.update(fileBuffer);
        const fingerprint = hashSum.digest('hex');

        const { originalname, size, mimetype } = req.file;
        const uploadTime = new Date().toISOString();

        let isDuplicate = !!originalAssets[fingerprint];
        
        let aiAnalysis = "AI analysis unavailable. Fingerprint verification completed successfully.";

        // Attempt Gemini AI Analysis
        if (process.env.GEMINI_API_KEY) {
            try {
                const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
                const prompt = `A file named '${originalname}' of type '${mimetype}' and size ${size} bytes was uploaded. Based only on this metadata, provide a 1-2 sentence analysis of whether this could be an original or potentially duplicated/stolen digital asset.`;
                const result = await model.generateContent(prompt);
                const response = await result.response;
                aiAnalysis = response.text().trim();
            } catch (aiError) {
                console.error("Gemini AI Error:", aiError);
                aiAnalysis = "AI Error: " + aiError.message;
            }
        }

        const fileRecord = {
            fingerprint,
            filename: originalname,
            size,
            type: mimetype,
            uploadTime,
            isDuplicate,
            email: req.body.email || 'unknown',
            name: req.body.name || 'Unknown User'
        };

        if (!isDuplicate) {
            originalAssets[fingerprint] = req.body.email || 'unknown';
            history.push(fileRecord);
        } else {
            history.push(fileRecord);
        }

        res.json({
            fingerprint,
            isDuplicate,
            aiAnalysis,
            filename: originalname,
            size,
            type: mimetype,
            uploadTime
        });

    } catch (error) {
        console.error("Upload error:", error);
        res.status(500).json({ error: 'Failed to process file' });
    }
});

app.get('/history', (req, res) => {
    const email = req.query.email;
    if (email) {
        res.json(history.filter(record => record.email === email));
    } else {
        res.json([]); // Return nothing if email is not provided to enforce privacy
    }
});

app.delete('/history', (req, res) => {
    const email = req.query.email;
    if (!email) {
        return res.status(400).json({ error: 'Email required' });
    }
    // Remove items backwards to avoid index shifting issues
    for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].email === email) {
            history.splice(i, 1);
        }
    }
    res.json({ success: true, message: 'History cleared' });
});

app.get('/alerts', (req, res) => {
    const email = req.query.email;
    if (!email) {
        return res.json([]);
    }

    // Find attempts by OTHERS to upload THIS user's original assets
    const alerts = history.filter(record => {
        return record.isDuplicate && originalAssets[record.fingerprint] === email;
    });

    res.json(alerts);
});

app.post('/report', (req, res) => {
    const { name, email, subject, fingerprint, description } = req.body;
    complaints.push({ name, email, subject, fingerprint, description, time: new Date().toISOString() });
    res.json({ success: true, message: "Complaint received." });
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.listen(port, () => {
    console.log(`AssetShield AI Server running at http://localhost:${port}`);
});
