import axios from 'axios';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { logToMarkdown, logMessage } from '../utils/logger';

const SUMSUB_BASE_URL = 'https://api.sumsub.com';

// Helper to sign requests
const signRequest = (method: string, url: string, body: any) => {
    const ts = Math.floor(Date.now() / 1000);
    const signature = crypto
        .createHmac('sha256', process.env.SUMSUB_SECRET_KEY!)
        .update(ts + method + url + (body ? JSON.stringify(body) : ''))
        .digest('hex');

    return {
        'X-App-Token': process.env.SUMSUB_APP_TOKEN!,
        'X-App-Access-Sig': signature,
        'X-App-Access-Ts': ts,
        'Content-Type': 'application/json'
    };
};

export const createAccessToken = async (externalUserId: string, levelName: string) => {
    const method = 'POST';
    const safeExternalUserId = encodeURIComponent(externalUserId);
    const safeLevelName = encodeURIComponent(levelName);

    // Note: We are not passing country here as a parameter to the token generation itself, 
    // but the frontend will use the country to configure the SDK. 
    // If you wanted to use completely different levels for different countries, you would map country -> levelName here.

    const url = `/resources/accessTokens?userId=${safeExternalUserId}&levelName=${safeLevelName}&ttlInSecs=3600`;
    const body = undefined;

    try {
        const headers = signRequest(method, url, body);
        const config = {
            method,
            url: SUMSUB_BASE_URL + url,
            headers,
            data: body
        };

        const response = await axios(config);
        logToMarkdown('Create Access Token Response', response.data);
        return response.data;
    } catch (error: any) {
        logToMarkdown('Create Access Token Error', error.response ? error.response.data : error.message);
        throw error;
    }
};

export const getApplicantsList = async (limit: number = 20) => {
    // Use search endpoint which is more robust
    const method = 'POST';
    const url = `/resources/applicants/-/search`;
    const body = { limit, OFFSET: 0 };

    try {
        const headers = signRequest(method, url, body);
        const response = await axios({
            method,
            url: SUMSUB_BASE_URL + url,
            headers,
            data: body
        });
        return response.data;
    } catch (error: any) {
        const errorMsg = error.response ? JSON.stringify(error.response.data) : error.message;
        logToMarkdown('Get Applicants List Error', errorMsg);
        console.error('Error fetching applicants:', errorMsg);
        throw error;
    }
};

export const getApplicantData = async (applicantId: string) => {
    const method = 'GET';
    const url = `/resources/applicants/${applicantId}/one`;
    const body = undefined;

    try {
        const headers = signRequest(method, url, body);
        const response = await axios({
            method,
            url: SUMSUB_BASE_URL + url,
            headers
        });
        return response.data;
    } catch (error: any) {
        const errorMsg = error.response ? JSON.stringify(error.response.data) : error.message;
        console.error(`Error fetching applicant ${applicantId}:`, errorMsg);
        // logToMarkdown to help debug
        logToMarkdown(`Error fetching applicant data ${applicantId}`, errorMsg);
        throw error;
    }
};

export const getApplicantByExternalId = async (externalUserId: string) => {
    const method = 'GET';
    // Note the specific Sumsub syntax for externalUserId
    const url = `/resources/applicants/-;externalUserId=${encodeURIComponent(externalUserId)}/one`;
    const body = undefined;

    try {
        const headers = signRequest(method, url, body);
        const response = await axios({
            method,
            url: SUMSUB_BASE_URL + url,
            headers
        });
        return response.data;
    } catch (error: any) {
        const errorMsg = error.response ? JSON.stringify(error.response.data) : error.message;
        console.error(`Error fetching applicant by externalUserId ${externalUserId}:`, errorMsg);
        throw error;
    }
};

// Function to download image via Inspection API (as requested by user with correct IDs)
export const downloadInspectionImage = async (inspectionId: string, imageId: string): Promise<Buffer> => {
    const method = 'GET';
    // Endpoint: /resources/inspections/{inspectionId}/resources/{imageId}
    const url = `/resources/inspections/${inspectionId}/resources/${imageId}`;
    const body = undefined;

    try {
        console.log(`[DEBUG] Requesting image from: ${SUMSUB_BASE_URL + url}`);
        const headers = signRequest(method, url, body);
        const response = await axios({
            method,
            url: SUMSUB_BASE_URL + url,
            headers,
            responseType: 'arraybuffer'
        });
        console.log(`[DEBUG] Image download response status: ${response.status}`);
        return response.data;
    } catch (error: any) {
        console.error(`Error downloading inspection image ${imageId}:`, error.message);
        if (error.response) {
            console.error(`[DEBUG] Error Status: ${error.response.status}`);
            try {
                const errorBody = Buffer.from(error.response.data).toString('utf8');
                console.error(`[DEBUG] Error Body:`, errorBody);
            } catch (e) { /* ignore */ }
        }
        throw error;
    }
};

export const getApplicantStatus = async (applicantId: string) => {
    const method = 'GET';
    const url = `/resources/applicants/${applicantId}/requiredIdDocsStatus`;
    const body = undefined;

    try {
        const headers = signRequest(method, url, body);
        const response = await axios({
            method,
            url: SUMSUB_BASE_URL + url,
            headers
        });
        return response.data;
    } catch (error: any) {
        const errorMsg = error.response ? JSON.stringify(error.response.data) : error.message;
        console.error(`Error fetching applicant status ${applicantId}:`, errorMsg);
        logToMarkdown(`Error fetching applicant status ${applicantId}`, errorMsg);
        return null; // Return null so we don't crash the whole process
    }
};

// Function to simulate S3 upload (by saving to local disk)
export const processApplicantImages = async (applicantId: string) => {
    try {
        logToMarkdown('Processing Images', { applicantId, status: 'Started' });
        const applicant = await getApplicantData(applicantId);
        logToMarkdown('Full Applicant Data', applicant); // Log full data for debugging

        // Fetch and log specific status endpoint which contains image IDs
        const applicantStatus = await getApplicantStatus(applicantId);
        if (applicantStatus) {
            logToMarkdown('Applicant Status Response (/requiredIdDocsStatus)', applicantStatus);
        }

        const inspectionId = applicant.inspectionId;

        if (!inspectionId) {
            console.error(`No inspectionId found for applicant ${applicantId}`);
            logToMarkdown('Process Images Error', 'No inspectionId found');
            return;
        }

        const images: string[] = [];

        // Parsing logic for requiredIdDocsStatus to find imageIds
        if (applicantStatus) {
            console.log('[DEBUG] Parsing applicant status for images...');
            // Recursive function to find 'imageId' keys
            const findImageIds = (obj: any) => {
                if (!obj) return;
                if (typeof obj === 'object') {
                    if (obj.imageId) {
                        images.push(obj.imageId);
                    }
                    if (obj.imageIds && Array.isArray(obj.imageIds)) {
                        images.push(...obj.imageIds);
                    }
                    // Recursively check all properties
                    Object.values(obj).forEach(val => findImageIds(val));
                } else if (Array.isArray(obj)) {
                    obj.forEach(item => findImageIds(item));
                }
            };
            findImageIds(applicantStatus);
        }

        // Also keep checking info.idDocs just in case
        if (applicant.info && applicant.info.idDocs) {
            console.log('[DEBUG] info.idDocs found:', JSON.stringify(applicant.info.idDocs, null, 2));
            applicant.info.idDocs.forEach((doc: any) => {
                if (doc.imageIds && Array.isArray(doc.imageIds)) {
                    images.push(...doc.imageIds);
                }
                if (doc.imageId) {
                    images.push(doc.imageId);
                }
            });
        }

        // NOTE: We REMOVED the agreement.items check because those recordIds are NOT images
        // and were causing 404 errors.

        // Remove duplicates just in case
        const uniqueImages = [...new Set(images)];
        const imagesToProcess = uniqueImages;

        if (imagesToProcess.length === 0) {
            logMessage(`No images found for applicant ${applicantId}.`);
            logToMarkdown('Processing Images', { applicantId, status: 'No images found' });
            return;
        }

        logMessage(`Found ${imagesToProcess.length} images for applicant ${applicantId} (Inspection: ${inspectionId}). Downloading...`);
        console.log(`[DEBUG] Image IDs found: ${imagesToProcess.join(', ')}`);

        // Ensure downloads directory exists
        const downloadDir = path.join(__dirname, '../../downloads');
        if (!fs.existsSync(downloadDir)) {
            fs.mkdirSync(downloadDir, { recursive: true });
        }

        for (const imageId of imagesToProcess) {
            try {
                console.log(`[DEBUG] Downloading image ${imageId} via Inspection API...`);
                // Use the inspection-based download with the inspectionId
                const imageBuffer = await downloadInspectionImage(inspectionId, imageId);
                const fileName = `${applicantId}_${imageId}.jpg`;
                const filePath = path.join(downloadDir, fileName);

                fs.writeFileSync(filePath, imageBuffer);

                logToMarkdown(`[Image Saved]`, {
                    applicantId,
                    inspectionId,
                    imageId,
                    localPath: filePath,
                    sizeBytes: imageBuffer.length
                });
                console.log(`[SUCCESS] Saved image to ${filePath}`);
                logMessage(`Successfully saved image ${imageId} to ${filePath}`);

            } catch (err: any) {
                console.error(`[ERROR] Failed to download image ${imageId}`, err.message);
                logToMarkdown('Image Download Error', { imageId, error: err.message });
            }
        }

    } catch (error: any) {
        console.error('Error processing images:', error);
        logToMarkdown('Process Images Error', error.message);
    }
};
