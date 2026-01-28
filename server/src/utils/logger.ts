import fs from 'fs';
import path from 'path';

const LOG_FILE_PATH = path.join(__dirname, '../../sumsub_responses.md');

export const logToMarkdown = (title: string, data: any) => {
    const timestamp = new Date().toISOString();
    const markdownContent = `
## ${title} - ${timestamp}

\`\`\`json
${JSON.stringify(data, null, 2)}
\`\`\`

---
`;
    // Also log to console for real-time visibility
    console.log(`[${title}]`, JSON.stringify(data, null, 2));

    try {
        fs.appendFileSync(LOG_FILE_PATH, markdownContent);
    } catch (error) {
        console.error('Error writing to markdown log:', error);
    }
};

export const logMessage = (message: string) => {
    const timestamp = new Date().toISOString();
    const markdownContent = `
> **Note**: ${message} (${timestamp})

---
`;
    console.log(`[INFO] ${message}`);
    
    try {
        fs.appendFileSync(LOG_FILE_PATH, markdownContent);
    } catch (error) {
        console.error('Error writing to markdown log:', error);
    }
}
