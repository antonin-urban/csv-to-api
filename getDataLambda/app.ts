import { AttributeValue, DynamoDBClient, ScanCommand, ScanCommandInput } from '@aws-sdk/client-dynamodb';
import { APIGatewayProxyEvent, APIGatewayProxyHandler } from 'aws-lambda';
import { DB_PK_NAME } from 'shared/globalProps';
import { ExtendedError, Logger } from 'shared/logging';
import { errorResponse, successResponse } from 'shared/responses';
interface RequestParams {
  identifier: string;
  filters?: {
    [key: string]: string;
  }[];
}

const envVars = {
  AWS_REGION: process.env.AWS_REGION || 'eu-central-1',
};

const dynamodbClient = new DynamoDBClient({  region: envVars.AWS_REGION, });

let logger: Logger;

export const getDataLambdaHandler: APIGatewayProxyHandler = async (event) => {
  let requestParams = {} as RequestParams;

  try{
    requestParams = validateRequestAndExtractParams(event);
  } catch (error) {
    const extendedError = error as ExtendedError; 
    console.error('Error validating request', error);
    return errorResponse(422, 'Invalid request', extendedError.message);
  }

  logger = new Logger(requestParams.identifier);
  logger.logInfo('Starting processing request', {requestParams});

  try {
    const data = await getAndTransformDataFromDB(requestParams);
    logger.logInfo('Request processing completed');
    return successResponse(200, data);
  } catch (error) {
    const extendedError = error as ExtendedError;
    logger.logError(extendedError);
    return errorResponse(500, 'Error processing request', extendedError.message);
  }
};

function validateRequestAndExtractParams(event: APIGatewayProxyEvent): RequestParams {
  const params: RequestParams = { identifier: '' };

  if (!event.queryStringParameters || !event.queryStringParameters.identifier) {
    throw new ExtendedError('Missing identifier in query string', { queryStringParameters: event.queryStringParameters });  
  }

  params.identifier = event.queryStringParameters.identifier;

  if (event.body) {
    const body = JSON.parse(event.body);
    if (!body.filters) {
      throw new ExtendedError('Found request body but missing filters parameter', { body });
    }
    
    if (!Array.isArray(body.filters)) {
      throw new ExtendedError('Filters parameter must be an array', { body });
    }

    params.filters = body.filters;
  }

  return params;
}

async function getAndTransformDataFromDB(requestParams: RequestParams) {
  const { identifier: tableName, filters } = requestParams;

  const transformData = (data: Record<string, Record<string,unknown>>[]) => {
    return data.map(item => {
      const newItem: Record<string, unknown> = {};

      for (const [key, value] of Object.entries(item)) {
        if(key === DB_PK_NAME)
        {
          // Skip the PK, as it is not a property for user to see
          continue;
        }
        const propKey = Object.keys(value)[0]; // get the property key
        const propValue = value[propKey]; // get the property value from the nested object
        newItem[key] = propValue;
      }

      return newItem;
    });
  };

  let scanTableParams: ScanCommandInput;

  if(!filters || !filters.length || filters.length === 0)
  {
    // There are no filters, so we can just scan the table for all items
    logger.logInfo('No filters found');

    scanTableParams = {
      TableName: tableName, 
    };
  }
  else {
    // There are filters, so we need to build a query
    logger.logInfo('Filters found', { filters });

    const filterExpression = filters.map((filter) => {
      const index = filters.indexOf(filter) + 1;
      return `#att${index} = :value${index}`;
    }).join(' AND ');

    const expressionAttributeNames = filters.reduce((acc, filter, index) => {  
      const key = Object.keys(filter)[0];
      acc[`#att${index + 1}`] = key;
      return acc;
    }, {} as Record<string, string>);

    const expressionAttributeValues = filters.reduce((acc, filter, index) => {
      acc[`:value${index + 1}`] = { S: filter[Object.keys(filter)[0]] };
      return acc;
    }, {} as Record<string, AttributeValue>);

    scanTableParams = {
      TableName: tableName,
      FilterExpression: filterExpression,
      ExpressionAttributeNames: expressionAttributeNames,
      ExpressionAttributeValues: expressionAttributeValues,
    };
  }

  const getDataCommand = new ScanCommand(scanTableParams);
  const rawData = await dynamodbClient.send(getDataCommand);
  return transformData((rawData.Items as unknown) as Record<string, Record<string,unknown>>[]);
}