#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { AwsServerlessStack } from "../lib/aws-serverless-stack";

const app = new cdk.App();
new AwsServerlessStack(app, "AwsServerlessStack", {
    env: {
        account: process.env.CDK_DEFAULT_ACCOUNT,
        region: process.env.CDK_DEFAULT_REGION,
    },
});
