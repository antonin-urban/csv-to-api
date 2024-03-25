import { APIGatewayProxyResult } from 'aws-lambda';

export function errorResponse(statusCode: number, errorName: string, longDescription?: string): APIGatewayProxyResult {
  return { statusCode, body: JSON.stringify({ error: errorName, message: longDescription? longDescription : undefined }) };
}

export function successResponse(statusCode: number, body?: Record<string, unknown> | Record<string, unknown>[]): APIGatewayProxyResult {
  let responseBody: string;
  
  if (Array.isArray(body)) {
    responseBody = JSON.stringify(body);
  } else {
    responseBody = body ? JSON.stringify(body) : '';
  }

  return { statusCode, body: responseBody };
}
    