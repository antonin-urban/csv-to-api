import { APIGatewayProxyResult } from 'aws-lambda';

export function errorResponse(statusCode: number, errorName: string, longDescription?: string): APIGatewayProxyResult {
  return { statusCode, body: JSON.stringify({ error: errorName, message: longDescription? longDescription : undefined }) };
}

export function successResponse(statusCode: number, body?: Record<string, unknown>): APIGatewayProxyResult {
  return { statusCode, body: body? JSON.stringify(body): '' };
}
    