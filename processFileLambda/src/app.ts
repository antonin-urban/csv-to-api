import { DeleteObjectCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { S3Event, S3Handler } from 'aws-lambda';
import { ExtendedError } from './helpers/errorClass';
import path from 'path';

const envVars = {
  AWS_REGION: process.env.AWS_REGION || 'eu-central-1',
};

const s3Client = new S3Client({
  region: envVars.AWS_REGION,
});




export const processFileLambdaHandler: S3Handler = async (event: S3Event) => {
  try{
    const bucketName = event.Records[0].s3.bucket.name;
    const filePath = event.Records[0].s3.object.key;
    console.log('File path ', filePath);

    const identifier = path.basename(filePath, path.extname(filePath));
    console.log('File identifier ', identifier);

    const file = await getFileFromBucket(filePath, bucketName);
    
    console.log('File content ', file);

    await deleteFileFromBucket(filePath, bucketName);
  }
  catch (error: unknown) {
    const extendedError = error as ExtendedError;
    console.error(extendedError.message, extendedError.context);
    throw error;
  }

  return;
};

async function getFileFromBucket(fileName: string, bucketName: string) {
  const params = {
    Bucket: bucketName,
    Key: fileName
  };

  const command = new GetObjectCommand(params);
  const data = await s3Client.send(command);

  if (data && data.Body) {
    return data.Body.transformToString();
  }
  else {
    throw new ExtendedError('File not found', {
      fileName,
    });
  }
}

async function deleteFileFromBucket(fileName: string, bucketName: string) {
  const params = {
    Bucket: bucketName,
    Key: fileName
  };

  const command = new DeleteObjectCommand(params);
  const result = await s3Client.send(command);

  if (result && result.$metadata && result.$metadata.httpStatusCode === 204){
    console.log('File deleted', fileName);
  }
  else {
    throw new ExtendedError('Could not delete file', {
      fileName,
      result,
    });
  }
}
