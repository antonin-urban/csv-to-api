import { DeleteObjectCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { S3Event, S3Handler } from 'aws-lambda';
import { ExtendedError } from './helpers/errorClass';
import path from 'path';
import { parse } from '/opt/node_modules/csv-parse';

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

    await parseData(file);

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

async function parseData(file: string): Promise<void> {
  parse(file, {
    delimiter: ';',
    columns: true,
    skip_empty_lines: true,
    skip_records_with_empty_values: true,
    relaxColumnCount: true,
    rtrim: true,
    ltrim: true,
    trim: true,
  }, (error, result: Record<string, never>[]) => {
    if (error) {
      throw error;
    }

    // Filter out empty values and keys
    const filteredData = result.map(obj =>
      Object.fromEntries(Object.entries(obj).filter(([key, value]) => value !== '' && value !== undefined && value !== null && key !== '' && key !== undefined && key !== null)
      ));

    console.log('Parsed result ', filteredData);
    console.log('Parsed result row length', filteredData.length);
    console.log('Parsed result column length', Object.keys(filteredData[0]).length);
  });
}

