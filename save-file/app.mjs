/**
 *
 * Event doc: https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-lambda-proxy-integrations.html#api-gateway-simple-proxy-for-lambda-input-format
 * @param {Object} event - API Gateway Lambda Proxy Input Format
 *
 * Context doc: https://docs.aws.amazon.com/lambda/latest/dg/nodejs-prog-model-context.html 
 * @param {Object} context
 *
 * Return doc: https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-lambda-proxy-integrations.html
 * @returns {Object} object - API Gateway Lambda Proxy Output Format
 * 
 */

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { fromIni } from '@aws-sdk/credential-provider-ini';
import * as crypto from 'crypto';


const envVars = {
  AWS_REGION: process.env.AWS_REGION || 'eu-central-1',
  AWS_PROFILE: process.env.AWS_PROFILE || 'CLI',
  AWS_BUCKET: process.env.AWS_BUCKET || '5ff4496d',
};

const s3Client = new S3Client({
  credentials: fromIni({ profile: envVars.AWS_PROFILE }),
  region: envVars.AWS_REGION,
});



export const lambdaHandler = async (event) => {
     const identifier = crypto.randomBytes(32).toString('hex');
     const fileContent = Buffer.from(event.body, 'base64');

     try {
      await uploadFileToS3(envVars.AWS_BUCKET, `${identifier}.csv`, fileContent);
         return {
          statusCode: 200,
          body: JSON.stringify({ identifier: identifier })
        };
      
     } catch (err) {
         return { statusCode: 500, body: 'Error uploading file.' };
     }
  };
  

  async function uploadFileToS3(bucketName, fileName, fileData) {
    const params = {
        Bucket: bucketName,
        Key: fileName, 
        Body: fileData 
    };

    const command = new PutObjectCommand(params);

    try {
        const data = await s3Client.send(command);
        console.log('Soubor úspěšně nahrán do S3.', data);
    } catch (err) {
        console.error('Chyba při nahrávání souboru do S3:', err);
    }
}

  
  