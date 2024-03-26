# CSV to API
This is a simple POC application that transforms a CSV file into a DynamoDB table and exposes it through a basic GET API. The application utilizes various AWS services such as S3, DynamoDB, Lambda, and API Gateway. Lambdas are implemented in Node.js using TypeScript.

The application deploys the resources to AWS using a CloudFormation template. The template is responsible for creating and configuring the Lambdas with associated policies, API Gateway, and CloudWatch logs.

Additionally, the application uses layers to minimize the size of the lambda functions.

While this application serves as a proof of concept to showcase the capabilities of AWS services, it is not production-ready. Some of the limitations of this application include:
- very basic request validations
- very basic error handling
- some performance issues
- very basic functionality (f.e. GET filters)
- no unit or integration tests
- no local development environment
- basic API Gateway configuration

However, this application can be a good starting point for a more complex application that uses the same architecture.

## Architecture
You can find the PlantUML sequence diagram in the `docs` folder. This diagram shows the sequence of the application components. There are three main components/lambda functions:
- saveFileLambda - uploads the CSV file to S3 bucket via API Gateway and returns the identifier
- processFileLambda - transforms the CSV file into DynamoDB table, deletes the file from S3
- getItemsLambda - gets the items from DynamoDB table via API Gateway using the identifier and optional filters

## Code structure
- `docs/` - contains PlantUML diagram of the application
- `lambdas/` - contains the source code of the lambda functions
- `layers/` - contains layers for the lambda functions (used for custom node_modules to reduce the size of the lambda function)
- `shared/` - contains shared code between the lambda functions, content is copied to the lambda functions during the build process
- `testFiles/` - contains test CSV files for the application
- `template.yaml` - contains the CloudFormation template for the application

## AWS components used for the application
- S3 bucket - used to store the CSV files
- DynamoDB table - used to store the transformed CSV files
- Lambda functions - used to process the CSV files
- API Gateway - used to expose the GET API
- CloudWatch - used to log the application

## How to run
To run the application you need to have an AWS account and AWS CLI configured. You also need to have S3 bucket created. Almost all of the configuration is done in the `template.yaml` file, the only thing you need to do manually is create the trigger for the `processFileLambda` function on a file creation in the `uploadedFiles` folder.

Steps to run the application:
1. install the dependencies
```yarn install```
2. build the application
```yarn build```
3. deploy the application using the SAM CLI - you going to need to provide region, S3 bucket name and stack name
4. create the trigger for the `processFileLambda` function on file creating in folder `uploadedFiles` - you can do it manually in the AWS console or using the AWS CLI

This should be enough to run the application. There should be two API endpoints created by the API Gateway:
- `POST /files` - to upload the CSV file and getting the identifier
- `GET /files/{identifier}` - to get the items from the DynamoDB table

## Testing
You can use the test CSV files from the `testFiles` folder.

Test file `testFileFilters.csv` contains duplicate values for some columns to test the filtering functionality.
### GET EP filter
Each value must be in a separate object in the array. Example:
```{
  "filters": [
    {
      "FirstName": "Eva"
    },
    {
      "FavoriteColor": "Green"
    },
    {
      "FavoriteNumber": "5"
    }
  ]
}
```
Filter is very basic and only supports exact matches. Multiple filters are combined with AND operator.