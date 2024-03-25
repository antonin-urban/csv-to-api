import { DeleteObjectCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { S3Event, S3Handler } from 'aws-lambda';
import { BillingMode, CreateTableCommand, DynamoDBClient, KeyType, ProjectionType, ScalarAttributeType, BatchWriteItemCommand, WriteRequest, DescribeTableCommand, TableStatus } from '@aws-sdk/client-dynamodb';
import path from 'path';
import { parse } from '/opt/node_modules/csv-parse';
import * as crypto from 'crypto';
import { ExtendedError, Logger } from 'shared/logging';
import { DB_PK_NAME } from 'shared/globalProps';

const TABLE_CREATION_POLLING_INTERVAL = 1000;
const TABLE_CREATION_POLLING_RETRIES = 40;

const envVars = {
  AWS_REGION: process.env.AWS_REGION || 'eu-central-1',
};

const s3Client = new S3Client({
  region: envVars.AWS_REGION,
});
const dynamodbClient = new DynamoDBClient({  region: envVars.AWS_REGION, });

type ParsedObject = Record<string, never>;
interface TransformedData {
  headers: string[];
  objects: ParsedObject[];
}

let logger: Logger;

export const processFileLambdaHandler: S3Handler = async (event: S3Event) => {
  try{
    const bucketName = event.Records[0].s3.bucket.name;
    const filePath = event.Records[0].s3.object.key;
    const identifier = path.basename(filePath, path.extname(filePath));

    logger = new Logger(identifier);
    logger.logInfo('Starting processing file');

    const file = await getFileFromBucket(filePath, bucketName);

    await deleteFileFromBucket(filePath, bucketName);

    const transformedParsedData = await parseAndTransformData(file);

    await createDynamoDBTable(identifier, transformedParsedData);

    await putDataToDB(identifier, transformedParsedData);

    logger.logInfo('File processing completed');
  }
  catch (error: unknown) {
    const extendedError = error as ExtendedError;
    logger.logError(extendedError);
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
    logger.logInfo('File loaded from bucket');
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
    logger.logInfo('File deleted in bucket');
  }
  else {
    throw new ExtendedError('Could not delete file', {
      fileName,
      result,
    });
  }
}

async function parseAndTransformData(file: string): Promise<TransformedData> {
  const headers = file.split('\n')[0].split(',').map(header => header.trim()).filter(header => header !== '');
  logger.logInfo('Found headers', { headers });

  const parseFileInnerFunction = async (file: string) => {
    const records = [];
    const parser = parse(file,{
      delimiter: ',',
      columns: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
      relaxColumnCount: true,
      rtrim: true,
      ltrim: true,
      trim: true,
    });
    for await (const record of parser) {
      records.push(record);
    }
    return records;
  };

  let parsedResult = [];
  try {
    parsedResult = (await parseFileInnerFunction(file)) as ParsedObject[];
  } catch (error) {
    throw new ExtendedError('Could not parse data', {
      file,
      error,
    });
  }

  const filteredObjects = parsedResult.map(obj =>
    Object.fromEntries(Object.entries(obj).filter(([key, value]) => value !== '' && value !== undefined && value !== null && key !== '' && key !== undefined && key !== null)
    ));

  if(filteredObjects.length === 0){
    throw new ExtendedError('No data parsed', {
      file,
    });
  }

  logger.logInfo(`Parsed rows: ${filteredObjects.length}`);

  return {
    headers,
    objects: filteredObjects,
  };
}

async function createDynamoDBTable(tableName: string, data: TransformedData): Promise<void> {
  try {
    const createTableCommand = new CreateTableCommand({
      TableName: tableName,
      KeySchema: [
        { AttributeName: DB_PK_NAME, KeyType: KeyType.HASH },  // PK to be used as partition key
      ],
      AttributeDefinitions: [
        { AttributeName: DB_PK_NAME, AttributeType: ScalarAttributeType.S },
        ...data.headers.map(header => ({ AttributeName: header, AttributeType: ScalarAttributeType.S})),
      ],
      GlobalSecondaryIndexes: [
        ...data.headers.map(header => ({
          IndexName: 'GSI_' + header,
          KeySchema: [
            {
              AttributeName: header,
              KeyType: KeyType.HASH,
            }
          ],
          Projection: {
            ProjectionType: ProjectionType.ALL,
          },
        })),
      ],
      BillingMode: BillingMode.PAY_PER_REQUEST,
    });

    await dynamodbClient.send(createTableCommand); 

    // We need function to check table status
    const checkTableStatus = async (tableName: string) => {
      try {
        const describeTableCommand = new DescribeTableCommand({ TableName: tableName });
        const result = await dynamodbClient.send(describeTableCommand);
            
        if (result.Table?.TableStatus === TableStatus.ACTIVE) {
          return true;
        } else {
          return false; 
        }
      } catch (error) {
        throw new ExtendedError('Could not check table status', {error});
      }
    };

    /**
     * Wait for the table to be created since we are using async command to create the table
     * This is not ideal, in production there should be another lambda to fill the table with data after the table is created
     * Since this is just a simple POC, we are polling the table status there
     */
    let retries = 0;
    while (retries < TABLE_CREATION_POLLING_RETRIES) {
      if (await checkTableStatus(tableName)) {
        break;
      }
      await new Promise(resolve => setTimeout(resolve, TABLE_CREATION_POLLING_INTERVAL));
      retries++;

      if (retries === TABLE_CREATION_POLLING_RETRIES) {
        throw new ExtendedError('Table not created in time');
      }
    }

    logger.logInfo('Table created');
  } catch (error) {
    throw new ExtendedError('Could not create table', {
      data,
      error,
    });
  }
}

async function putDataToDB(tableName: string, data: TransformedData): Promise<void> {
  try {
    const itemsToPut: WriteRequest[] = data.objects.map(item => ({
      PutRequest: {
        Item: {
          [DB_PK_NAME]: { S: crypto.randomUUID() },
          ...Object.fromEntries(Object.entries(item).map(([key, value]) => [key, { S: value }])),
        }
      }
    }));

    const batchWriteItemCommand = new BatchWriteItemCommand({
      RequestItems: {
        [tableName]: itemsToPut
      }
    });

    await dynamodbClient.send(batchWriteItemCommand); 
    logger.logInfo('Table filled with data');
  } catch (error) {
    throw new ExtendedError('Could not fill table with data', {
      error,
    });
  }
}

