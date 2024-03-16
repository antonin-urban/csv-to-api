import { APIGatewayProxyHandler } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
import { errorResponse, successResponse } from '../layer/responses';



const envVars = {
  AWS_REGION: process.env.AWS_REGION || 'eu-central-1',
  AWS_BUCKET_NAME: process.env.AWS_BUCKET_NAME,
};

const s3Client = new S3Client({
  region: envVars.AWS_REGION,
});


export const saveFileLambdaHandler: APIGatewayProxyHandler = async (event) => {
  const identifier = crypto.randomUUID();
  console.log('File identifier ', identifier);

  const fileContent = event.body;

  console.log('File content ', fileContent);
  if (!fileContent) {
    return errorResponse(400, 'No file content');
  }

  const binaryData = Buffer.from(fileContent, 'base64');

  try {
    await checkFileFormat(binaryData);
    await uploadFileToS3( `uploadedFiles/${identifier}.csv`, binaryData);

    return successResponse(200, { identifier: identifier });
  } catch (errorMessage: unknown) {
    console.error(errorMessage);

    return errorResponse(500, 'Error processing file', errorMessage as string);
  }
};

async function uploadFileToS3(fileName: string, fileData: Buffer) {
  const params = {
    Bucket: envVars.AWS_BUCKET_NAME,
    Key: fileName, 
    Body: fileData 
  };

  const command = new PutObjectCommand(params);
  await s3Client.send(command);
}

async function checkFileFormat(buffer: Buffer) {
  const firstChars = buffer.toString('utf-8',0, 1000);
  if (!firstChars.includes(',')) {
    throw 'Invalid file format: file must be a CSV in utf-8 format and first line must contain headers.';
  }
}