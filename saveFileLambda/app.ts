import { APIGatewayProxyHandler } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
import { Logger, ExtendedError } from 'shared/logging';
import { errorResponse, successResponse } from 'shared/responses';

const envVars = {
  AWS_REGION: process.env.AWS_REGION || 'eu-central-1',
  AWS_BUCKET_NAME: process.env.AWS_BUCKET_NAME,
};

const s3Client = new S3Client({
  region: envVars.AWS_REGION,
});

let logger: Logger;

export const saveFileLambdaHandler: APIGatewayProxyHandler = async (event) => {
  const identifier = crypto.randomUUID();
  logger = new Logger(identifier);

  logger.logInfo('Starting processing request');
  
  const fileContent = event.body;

  if (!fileContent) {
    const message = 'No file content';
    const extendedError = new ExtendedError(message);
    logger.logError(extendedError);
    return errorResponse(400, 'No file content');
  }

  try {
    await uploadFileToS3( `uploadedFiles/${identifier}.csv`, fileContent);

    logger.logInfo('Request processing completed');
    return successResponse(200, { identifier: identifier });
  } catch (errorMessage) {
    const extendedError = new ExtendedError('Error uploading file to S3', {errorMessage});
    logger.logError(extendedError);

    return errorResponse(500, 'Error processing file');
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