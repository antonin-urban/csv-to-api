import { APIGatewayProxyHandler } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
import { errorResponse, successResponse } from './helpers/responses';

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

  if (!fileContent) {
    return errorResponse(400, 'No file content');
  }

  try {
    await uploadFileToS3( `uploadedFiles/${identifier}.csv`, fileContent);

    return successResponse(200, { identifier: identifier });
  } catch (errorMessage: unknown) {
    console.error(errorMessage);

    return errorResponse(500, 'Error processing file', errorMessage as string);
  }
};

async function uploadFileToS3(fileName: string, fileContent: string) {
  const params = {
    Bucket: envVars.AWS_BUCKET_NAME,
    Key: fileName, 
    Body: fileContent 
  };

  const command = new PutObjectCommand(params);
  await s3Client.send(command);
}