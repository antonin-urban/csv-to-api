import { APIGatewayProxyHandler } from 'aws-lambda';

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
import { parse } from 'csv-parse';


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
    return { statusCode: 400, body: 'No file content.' };
  }

  try {
    const decodedData = await validateAndEncodeData(fileContent);
    await uploadFileToS3( `${identifier}.csv`, decodedData);
    return {
      statusCode: 200,
      body: JSON.stringify({ identifier: identifier })
    };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: 'Error processing file.' };
  }
};

async function uploadFileToS3(fileName: string, fileData: string) {
  const params = {
    Bucket: envVars.AWS_BUCKET_NAME,
    Key: fileName, 
    Body: fileData 
  };

  const command = new PutObjectCommand(params);
  await s3Client.send(command);
}

async function validateAndEncodeData(fileData: string): Promise<string> {
  const base64Match = fileData.match(/"base64":\s*"([^"]*)"/);

  if (!base64Match || base64Match.length < 2) {
    throw new Error('Invalid JSON format. Missing "base64" property or the value is empty.');
  }

  const base64Data = base64Match[1];

  // Decode the base64 data
  const decodedData = Buffer.from(base64Data, 'base64').toString('utf-8');


  parse(decodedData, {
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

    console.log('Result', filteredData);
    console.log('Result row length', filteredData.length);
    console.log('Result column length', Object.keys(filteredData[0]).length);
  });

  return decodedData;
}