import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createAccessToken, getApplicantsList, processApplicantImages, getApplicantData, getApplicantByExternalId, downloadInspectionImage } from './services/sumsub';
import { logToMarkdown, logMessage } from './utils/logger';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/', (req: Request, res: Response) => {
    res.send('KYC POC Server is running. Webhook endpoint is at /api/kyc/webhook');
});

app.post('/api/kyc/init', async (req: Request, res: Response) => {
    try {
        const { externalUserId, country } = req.body;
        const levelName = process.env.SUMSUB_LEVEL_NAME || 'basic-kyc-level';

        // Note: 'country' parameter is received here. 
        // In a complex AML setup, you might use this to select a specific 'levelName' (e.g. 'KYC_ES' vs 'KYC_MX').
        // For this POC, we use the same level but the frontend will use the country to pre-configure the WebSDK.
        console.log(`Initializing KYC for user ${externalUserId}, Country: ${country}`);

        if (!externalUserId) {
            res.status(400).json({ error: 'externalUserId is required' });
            return;
        }

        const tokenData = await createAccessToken(externalUserId, levelName);
        res.json(tokenData);
    } catch (error) {
        console.error('Error in /api/kyc/init:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

app.post('/api/kyc/webhook', (req: Request, res: Response) => {
    try {
        const payload = req.body;
        const type = payload.type || 'Unknown Event';

        console.log(`[Webhook Received] Type: ${type}`);
        logToMarkdown(`Webhook Event: ${type}`, payload);

        // Check for specific events to trigger actions
        if (type === 'applicantReviewed') {
            const applicantId = payload.applicantId;
            const reviewResult = payload.reviewResult;

            if (reviewResult && reviewResult.reviewAnswer === 'RED') {
                console.log(`[AML/KYC ALERT] Applicant ${applicantId} was REJECTED.`);
                logToMarkdown('AML/KYC ALERT', {
                    applicantId,
                    reviewAnswer: reviewResult.reviewAnswer,
                    rejectLabels: reviewResult.rejectLabels,
                    reviewRejectType: reviewResult.reviewRejectType
                });
            }

            if (applicantId) {
                console.log(`[Webhook] Triggering image download for ${applicantId}`);
                // Run asynchronously so we don't block the webhook response
                processApplicantImages(applicantId).catch(err => console.error('Async image process failed:', err));
            }
        }

        // Always return 200 OK to Sumsub
        res.status(200).send('OK');
    } catch (error) {
        console.error('Error in webhook:', error);
        res.status(500).send('Internal Server Error');
    }
});

app.get('/api/kyc/applicants', async (req: Request, res: Response) => {
    try {
        const data = await getApplicantsList();
        res.json(data);
    } catch (error) {
        console.error('Error fetching applicants:', error);
        res.status(500).json({ error: 'Failed to fetch applicants' });
    }
});

app.get('/api/kyc/applicant/:applicantId', async (req: Request, res: Response) => {
    try {
        const applicantId = req.params.applicantId as string;
        const data = await getApplicantData(applicantId);
        res.json(data);
    } catch (error) {
        console.error('Error fetching applicant:', error);
        res.status(500).json({ error: 'Failed to fetch applicant data' });
    }
});

app.get('/api/kyc/applicant/external/:externalUserId', async (req: Request, res: Response) => {
    try {
        const externalUserId = req.params.externalUserId as string;
        const data = await getApplicantByExternalId(externalUserId);
        res.json(data);
    } catch (error) {
        console.error('Error fetching applicant by external ID:', error);
        res.status(500).json({ error: 'Failed to fetch applicant data' });
    }
});

app.get('/api/kyc/test-images/:applicantId', async (req: Request, res: Response) => {
    try {
        const applicantId = req.params.applicantId as string;
        logMessage(`Manually triggering image download for ${applicantId}`);
        await processApplicantImages(applicantId);
        res.json({ message: 'Image processing triggered. Check server logs and downloads folder.' });
    } catch (error) {
        console.error('Error triggering images:', error);
        res.status(500).json({ error: 'Failed to trigger images' });
    }
});

app.get('/api/kyc/applicant-image/:applicantId/:imageId', async (req: Request, res: Response) => {
    try {
        const applicantId = req.params.applicantId as string;
        const imageId = req.params.imageId as string;

        // We need inspectionId for the new download function
        const applicantData = await getApplicantData(applicantId);
        if (!applicantData.inspectionId) {
            res.status(404).json({ error: 'Inspection ID not found for applicant' });
            return;
        }

        const imageBuffer = await downloadInspectionImage(applicantData.inspectionId, imageId);

        // Return image directly to browser/postman
        res.writeHead(200, {
            'Content-Type': 'image/jpeg',
            'Content-Length': imageBuffer.length
        });
        res.end(imageBuffer);
    } catch (error) {
        console.error('Error fetching applicant image:', error);
        res.status(500).send('Failed to fetch image');
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
