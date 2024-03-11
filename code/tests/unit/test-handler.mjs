'use strict';

import { saveFileLambdaHandler } from '../../dist/app.js';
import { expect } from 'chai';
import { mockClient } from "aws-sdk-client-mock";
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const s3Mock = mockClient(S3Client);

const event = {
    httpMethod: 'POST',
    body: JSON.stringify({ 
        name: 'John Doe',
        email: '',
     }),
};

const context = {};

describe('save-file lambda test', function () {
    beforeEach(() => {
        s3Mock.reset();
      });
    
    it('verifies successful response', async () => {
        s3Mock.on(PutObjectCommand, { $metadata: { httpStatusCode: 200 } });

        const result = await saveFileLambdaHandler(event, context)

        expect(s3Mock.calls(PutObjectCommand)).to.have.length(1);

        expect(result).to.be.an('object');
        expect(result.statusCode).to.equal(200);
        expect(result.body).to.be.an('string');

        let response = JSON.parse(result.body);
        expect(response).to.be.an('object');
        expect(response).to.have.property('identifier').that.is.a('string');
    });
});
