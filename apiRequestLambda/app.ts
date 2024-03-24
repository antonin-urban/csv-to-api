import { APIGatewayProxyHandler } from 'aws-lambda';
import { successResponse } from 'shared/responses';

export const apiRequestLambdaHandler: APIGatewayProxyHandler = async (event) => {
  console.log('Starting processing request', event);

  return successResponse(200, { identifier: '123' });
};



