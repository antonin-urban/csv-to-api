import { APIGatewayProxyHandler } from 'aws-lambda';

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';


const envVars = {
  AWS_REGION: process.env.AWS_REGION || 'eu-central-1',
  AWS_BUCKET_NAME: process.env.AWS_BUCKET_NAME,
};

const s3Client = new S3Client({
  region: envVars.AWS_REGION,
});

export const saveFileLambdaHandler: APIGatewayProxyHandler = async (event) => {
  const identifier = crypto.randomUUID();
  const fileContent = event.body;

  if (!fileContent) {
    return { statusCode: 400, body: 'No file content.' };
  }
     
  try {
    await uploadFileToS3( `${identifier}.csv`, fileContent);
    return {
      statusCode: 200,
      body: JSON.stringify({ identifier: identifier })
    };
      
  } catch (err) {
    return { statusCode: 500, body: 'Error uploading file.' };
  }
};

async function uploadFileToS3(fileName: string, fileData: string) {
  const params = {
    Bucket: envVars.AWS_BUCKET_NAME,
    Key: fileName, 
    Body: fileData 
  };

  const command = new PutObjectCommand(params);

  try {
    const data = await s3Client.send(command);
    console.log('Soubor úspěšně nahrán do S3:', data);
  } catch (err) {
    console.error('Chyba při nahrávání souboru do S3:', err);
    throw err;
  }
}