import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
// import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as cloudfront_origins from "aws-cdk-lib/aws-cloudfront-origins";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Pipeline } from "./constructs/pipeline";

export class AwsServerlessStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props?: cdk.StackProps) {
        super(scope, id, props);

        const backendLambda = new NodejsFunction(this, "BackendLambda", {
            entry: "../hono/src/index.ts",
            handler: "handler",
            runtime: lambda.Runtime.NODEJS_22_X,
        });

        const userPool = new cognito.UserPool(this, "UserPool", {
            selfSignUpEnabled: false,
            signInAliases: { email: true },
        });
        new cognito.UserPoolClient(
            this,
            "UserPoolClient",
            {
                userPool,
            }
        );

        const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
            this,
            "CognitoAuthorizer",
            {
                cognitoUserPools: [userPool],
            }
        );
        const api = new apigateway.RestApi(this, "BackendApi", {
            restApiName: "Backend Service",
            defaultCorsPreflightOptions: {
                allowOrigins: apigateway.Cors.ALL_ORIGINS,
                allowMethods: apigateway.Cors.ALL_METHODS,
            },
        });
        const lambdaIntegration = new apigateway.LambdaIntegration(
            backendLambda
        );
        const items = api.root.addResource("items");
        items.addMethod("GET", lambdaIntegration, {
            authorizer,
            authorizationType: apigateway.AuthorizationType.COGNITO,
        });

        const frontendBucket = new s3.Bucket(this, "FrontendBucket", {
            websiteIndexDocument: "index.html",
            publicReadAccess: false,
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            autoDeleteObjects: true,

        });
        
        const distribution = new cloudfront.Distribution(
            this,
            "FrontendDistribution",
            {
                defaultBehavior: {
                    origin: new cloudfront_origins.S3StaticWebsiteOrigin(
                        frontendBucket
                    ),
                    viewerProtocolPolicy:
                        cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                },
            }
        );

        new cdk.CfnOutput(this, "ApiUrl", {
            value: api.url,
            description: "The URL of the API Gateway",
        });
        new cdk.CfnOutput(this, "FrontendUrl", {
            value: `https://${distribution.distributionDomainName}`,
            description:
                "The URL of the CloudFront distribution for the frontend",
        });
        new cdk.CfnOutput(this, "UserPoolId", {
            value: userPool.userPoolId,
            description: "The ID of the Cognito User Pool",
        });
    }
}
